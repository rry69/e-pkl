<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ErrorPageTest extends TestCase
{
    public function test_forbidden_error_page_is_rendered(): void
    {
        $this->assertErrorPageIsRendered(403);
    }

    public function test_page_expired_error_page_is_rendered(): void
    {
        $this->assertErrorPageIsRendered(419);
    }

    public function test_too_many_requests_error_page_is_rendered(): void
    {
        $this->assertErrorPageIsRendered(429);
    }

    public function test_server_error_page_is_rendered(): void
    {
        $this->assertErrorPageIsRendered(500);
    }

    public function test_service_unavailable_error_page_is_rendered(): void
    {
        $this->assertErrorPageIsRendered(503);
    }

    public function test_not_found_error_page_is_rendered(): void
    {
        $response = $this->get('/halaman-tidak-ada');

        $response->assertNotFound();
        $response->assertInertia(fn (Assert $page) => $page->component('errors/404'));
    }

    public function test_json_requests_are_not_intercepted(): void
    {
        Route::middleware('web')->get('/_test/errors/403-json', fn () => abort(403));

        $response = $this->getJson('/_test/errors/403-json');

        $response->assertForbidden();
        $response->assertHeaderMissing('X-Inertia');
        $response->assertJsonStructure(['message']);
    }

    private function assertErrorPageIsRendered(int $status): void
    {
        Route::middleware('web')->get("/_test/errors/{$status}", fn () => abort($status));

        $response = $this->get("/_test/errors/{$status}");

        $response->assertStatus($status);
        $response->assertInertia(fn (Assert $page) => $page->component("errors/{$status}"));
    }
}
