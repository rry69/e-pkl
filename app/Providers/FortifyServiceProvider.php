<?php

namespace App\Providers;

use App\Models\MasterDataAudit;
use App\Models\User;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Laravel\Fortify\Fortify;

class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureAuthentication();
        $this->configureViews();
        $this->configureRateLimiting();
        $this->configureAuditListeners();
    }

    /**
     * Authenticate active accounts by username.
     */
    private function configureAuthentication(): void
    {
        Fortify::authenticateUsing(function (Request $request): ?User {
            $user = User::where('username', Str::lower((string) $request->input('username')))->first();

            if (! $user || ! Hash::check((string) $request->input('password'), $user->password)) {
                return null;
            }

            // Dicek setelah kata sandi cocok agar status akun tidak bocor ke penebak.
            if (! $user->is_active) {
                throw ValidationException::withMessages([
                    Fortify::username() => [trans('auth.inactive')],
                ]);
            }

            return $user;
        });
    }

    /**
     * Configure Fortify views.
     */
    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('auth/login', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::twoFactorChallengeView(fn () => Inertia::render('auth/two-factor-challenge'));

        Fortify::confirmPasswordView(fn () => Inertia::render('auth/confirm-password'));
    }

    /**
     * Configure rate limiting.
     */
    private function configureRateLimiting(): void
    {
        RateLimiter::for('two-factor', function (Request $request) {
            return Limit::perMinute(5)->by($request->session()->get('login.id'));
        });

        RateLimiter::for('login', function (Request $request) {
            $username = Str::transliterate(Str::lower((string) $request->input(Fortify::username())));

            return [
                Limit::perMinute(5)->by($username.'|'.$request->ip()),
                Limit::perMinute(15)->by($request->ip()),
            ];
        });

        RateLimiter::for('passkeys', function (Request $request) {
            return Limit::perMinute(10)->by(
                ($request->input('credential.id') ?: $request->session()->getId()).'|'.$request->ip(),
            );
        });
    }

    /**
     * Configure audit logging for authentication events.
     */
    private function configureAuditListeners(): void
    {
        Event::listen(Login::class, function (Login $event): void {
            request()->session()->put('auth.password_confirmed_at', time());

            try {
                MasterDataAudit::record(
                    entityType: 'auth',
                    entityId: $event->user->id,
                    userId: $event->user->id,
                    action: 'login',
                    reason: 'Login berhasil',
                );
            } catch (\Throwable) {
                // Silently ignore if audit record fails
            }
        });

        Event::listen(Failed::class, function (Failed $event): void {
            try {
                $username = isset($event->credentials['username']) ? (string) $event->credentials['username'] : 'unknown';

                MasterDataAudit::record(
                    entityType: 'auth',
                    entityId: $event->user?->id,
                    userId: $event->user?->id,
                    action: 'login_failed',
                    reason: "Percobaan login gagal untuk username: {$username}",
                );
            } catch (\Throwable) {
                // Silently ignore if audit record fails
            }
        });

        Event::listen(Logout::class, function (Logout $event): void {
            if (! $event->user) {
                return;
            }

            try {
                MasterDataAudit::record(
                    entityType: 'auth',
                    entityId: $event->user->id,
                    userId: $event->user->id,
                    action: 'logout',
                    reason: 'User logout',
                );
            } catch (\Throwable) {
                // Silently ignore if audit record fails
            }
        });

        Event::listen(Lockout::class, function (Lockout $event): void {
            try {
                $username = (string) ($event->request->input('username') ?? 'unknown');

                MasterDataAudit::record(
                    entityType: 'auth',
                    entityId: null,
                    userId: null,
                    action: 'lockout',
                    reason: "Rate limit tercapai untuk username: {$username} ({$event->request->ip()})",
                );
            } catch (\Throwable) {
                // Silently ignore if audit record fails
            }
        });
    }
}
