<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePasswordChanged
{
    /**
     * Force accounts with an admin-issued password to change it first.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user || ! $user->must_change_password) {
            return $next($request);
        }

        if ($request->routeIs(
            'security.edit',
            'user-password.update',
            'password.confirm',
            'password.confirm.store',
            'password.confirmation',
            'logout',
            'two-factor.*',
            'passkey.*',
        )) {
            return $next($request);
        }

        return redirect()
            ->route('security.edit')
            ->with('status', __('Ganti password awal Anda sebelum melanjutkan.'));
    }
}
