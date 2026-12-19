<?php

namespace Tests\Feature\Auth;

use App\Models\MasterDataAudit;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Fortify\Features;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_screen_can_be_rendered()
    {
        $this->get(route('login'))->assertOk();
    }

    public function test_users_can_authenticate_using_their_username()
    {
        $user = User::factory()->create();

        $response = $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
        ]);

        $this->assertAuthenticatedAs($user);
        $response->assertRedirect(route('dashboard', absolute: false));
    }

    public function test_email_is_not_accepted_as_a_login_identifier()
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), [
            'username' => $user->email,
            'password' => 'password',
        ]);

        $this->assertGuest();
    }

    public function test_inactive_users_can_not_authenticate()
    {
        $user = User::factory()->inactive()->create();

        $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
        ]);

        $this->assertGuest();
    }

    public function test_users_can_not_authenticate_with_invalid_password()
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
    }

    public function test_users_with_two_factor_enabled_are_redirected_to_two_factor_challenge()
    {
        $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

        Features::twoFactorAuthentication([
            'confirm' => true,
            'confirmPassword' => true,
        ]);

        $user = User::factory()->withTwoFactor()->create();

        $response = $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
        ]);

        $response->assertRedirect(route('two-factor.login'));
        $response->assertSessionHas('login.id', $user->id);
        $this->assertGuest();
    }

    public function test_users_can_logout()
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user)->post(route('logout'));

        $response->assertRedirect(route('home'));
        $this->assertGuest();
    }

    public function test_login_is_rate_limited()
    {
        $user = User::factory()->create();

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->post(route('login.store'), [
                'username' => $user->username,
                'password' => 'wrong-password',
            ]);
        }

        $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'wrong-password',
        ])->assertTooManyRequests();
    }

    public function test_accounts_with_a_temporary_password_can_access_the_dashboard()
    {
        $user = User::factory()->create(['must_change_password' => true]);

        $this->actingAs($user)
            ->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.must_change_password', true),
            );
    }
    public function test_security_headers_are_present_on_responses()
    {
        $response = $this->get(route('login'));

        $response->assertOk();
        $response->assertHeader('X-Content-Type-Options', 'nosniff');
        $response->assertHeader('X-Frame-Options', 'SAMEORIGIN');
        $response->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    }

    public function test_login_and_logout_events_are_recorded_in_audit_logs()
    {
        $user = User::factory()->create();

        $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
        ])->assertRedirect(route('dashboard', absolute: false));

        $this->assertDatabaseHas('master_data_audits', [
            'entity_type' => 'auth',
            'entity_id' => $user->id,
            'user_id' => $user->id,
            'action' => 'login',
        ]);

        $this->actingAs($user)->post(route('logout'))->assertRedirect(route('home'));

        $this->assertDatabaseHas('master_data_audits', [
            'entity_type' => 'auth',
            'entity_id' => $user->id,
            'user_id' => $user->id,
            'action' => 'logout',
        ]);
    }

    public function test_failed_login_events_are_recorded_in_audit_logs()
    {
        $this->post(route('login.store'), [
            'username' => 'nonexistent_user',
            'password' => 'wrong-password',
        ]);

        $this->assertDatabaseHas('master_data_audits', [
            'entity_type' => 'auth',
            'action' => 'login_failed',
        ]);
    }

    public function test_ip_rate_limiting_blocks_automated_spraying()
    {
        // 15 attempts from the same IP using different usernames
        for ($i = 0; $i < 15; $i++) {
            $this->post(route('login.store'), [
                'username' => 'user_'.$i,
                'password' => 'wrong-password',
            ]);
        }

        // The 16th attempt should be blocked by IP throttle
        $this->post(route('login.store'), [
            'username' => 'user_16',
            'password' => 'wrong-password',
        ])->assertTooManyRequests();
    }
    public function test_users_can_authenticate_with_remember_me()
    {
        $user = User::factory()->create();

        $response = $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
            'remember' => 'on',
        ]);

        $this->assertAuthenticatedAs($user);
        $response->assertCookie(Auth::getRecallerName());
        $this->assertNotNull($user->fresh()->remember_token);
    }

    public function test_guest_is_redirected_to_intended_page_after_login()
    {
        $user = User::factory()->create();

        // 1. Guest visits protected documents page
        $response = $this->get(route('documents.index'));
        $response->assertRedirect(route('login'));

        // 2. User logs in
        $loginResponse = $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
        ]);

        // 3. User should be redirected to the intended documents page instead of dashboard
        $this->assertAuthenticatedAs($user);
        $loginResponse->assertRedirect(route('documents.index'));
    }

    public function test_inertia_guest_is_redirected_to_intended_page_after_login()
    {
        $user = User::factory()->create();

        // 1. Inertia visit to protected documents page while unauthenticated
        $response = $this->withHeaders(['X-Inertia' => 'true'])->get(route('documents.index'));
        
        // In Inertia, 409 or 302 redirect with X-Inertia-Location or redirect to login
        // Let's inspect status and headers
        $this->assertTrue(in_array($response->getStatusCode(), [302, 409]));

        // 2. User logs in via Inertia Form post
        $loginResponse = $this->withHeaders(['X-Inertia' => 'true'])->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
        ]);

        $this->assertAuthenticatedAs($user);
        $loginResponse->assertRedirect(route('documents.index'));
    }


    public function test_guest_is_redirected_to_intended_url_with_query_params_after_login()
    {
        $user = User::factory()->create();

        // Guest visits documents page with query string
        $targetUrl = route('documents.index', ['search' => 'surat', 'page' => 2]);
        $response = $this->get($targetUrl);
        $response->assertRedirect(route('login'));

        // Guest logs in
        $loginResponse = $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
        ]);

        $this->assertAuthenticatedAs($user);
        $redirectUrl = $loginResponse->headers->get('Location');
        $this->assertStringStartsWith(route('documents.index'), $redirectUrl);
        $this->assertStringContainsString('search=surat', $redirectUrl);
        $this->assertStringContainsString('page=2', $redirectUrl);
    }


    public function test_intended_url_persists_across_failed_login_attempt()
    {
        $user = User::factory()->create();

        // 1. Guest visits documents page
        $this->get(route('documents.index'))->assertRedirect(route('login'));

        // 2. First attempt with wrong password
        $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'wrong-password',
        ])->assertSessionHasErrors('username');

        // 3. Second attempt with correct password
        $loginResponse = $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
        ]);

        $this->assertAuthenticatedAs($user);
        $loginResponse->assertRedirect(route('documents.index'));
    }


    public function test_user_can_access_protected_pages_via_remember_me_cookie_after_session_cleared()
    {
        $user = User::factory()->create();

        $loginResponse = $this->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
            'remember' => 'on',
        ]);

        $this->assertAuthenticatedAs($user);
        $cookie = $loginResponse->getCookie(Auth::getRecallerName());
        $this->assertNotNull($cookie, 'Recaller cookie must be set');

        // Reset singleton auth guards and clear session to simulate closing the browser
        app('auth')->forgetGuards();
        $this->flushSession();

        // Send request with the recaller cookie
        $response = $this->withCookie($cookie->getName(), $cookie->getValue())
            ->get(route('dashboard'));

        $this->assertAuthenticatedAs($user);
        $response->assertOk();
    }


    public function test_failed_login_shows_indonesian_error_message()
    {
        $user = User::factory()->create();

        $response = $this->from(route('login'))->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'wrong-password',
        ]);

        $this->assertGuest();
        $response->assertSessionHasErrors([
            'username' => 'Nama pengguna atau kata sandi tidak sesuai.',
        ]);
    }

    public function test_inactive_user_sees_specific_login_error_message()
    {
        $user = User::factory()->inactive()->create();

        $response = $this->from(route('login'))->post(route('login.store'), [
            'username' => $user->username,
            'password' => 'password',
        ]);

        $this->assertGuest();
        $response->assertSessionHasErrors([
            'username' => 'Akun Anda dinonaktifkan. Hubungi admin sekolah.',
        ]);
    }
}
