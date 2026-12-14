<?php

namespace App\Http\Middleware;

use App\Enums\Permission as PermissionEnum;
use App\Models\Role;
use App\Models\Setting;
use Illuminate\Http\Request;
use Illuminate\Notifications\DatabaseNotification;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rules\Password;
use Inertia\Middleware;
use Laravel\Fortify\Features;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'flash' => [
                'toast' => fn () => $request->session()->get('toast'),
                'generated_password' => fn () => $request->session()->get('generated_password'),
            ],
            'auth' => [
                'user' => function () use ($request): ?array {
                    $user = $request->user();

                    if (! $user) {
                        return null;
                    }

                    $role = $user->roles->first();

                    return [
                        'id' => $user->id,
                        'name' => $user->name,
                        'username' => $user->username,
                        'email' => $user->email,
                        'avatar' => $user->profile_photo_path
                            ? Storage::disk('public')->url($user->profile_photo_path)
                            : null,
                        'avatar_seed' => $user->avatar_seed,
                        'is_active' => $user->is_active,
                        'must_change_password' => $user->must_change_password,
                        'role' => $role instanceof Role ? [
                            'name' => $role->name,
                            'label' => $role->label ?? $role->name,
                        ] : null,
                        'permissions' => $user->getAllPermissions()->pluck('name')->all(),
                        'is_student' => $user->student !== null,
                    ];
                },
            ],
            'notifications' => function () use ($request): ?array {
                $user = $request->user();

                if ($user === null) {
                    return null;
                }

                return [
                    'unread_count' => $user->unreadNotifications()->count(),
                    'recent' => $user->notifications()
                        ->latest()
                        ->limit(10)
                        ->get()
                        ->map(fn (DatabaseNotification $notification): array => [
                            'id' => $notification->id,
                            'type' => $notification->data['type'] ?? 'info',
                            'title' => $notification->data['title'] ?? 'Notifikasi',
                            'body' => $notification->data['body'] ?? '',
                            'url' => $notification->data['url'] ?? null,
                            'read_at' => $notification->read_at?->toIso8601String(),
                            'created_at_label' => $notification->created_at?->diffForHumans(),
                        ])
                        ->all(),
                ];
            },
            'profileSettings' => function () use ($request): array {
                $user = $request->user();

                if (! $user) {
                    return [];
                }

                $settings = [
                    'admin' => $user->can('settings.manage') ? [
                        'settings' => [
                            'auto_deactivate' => (bool) Setting::get('auto_deactivate_previous_academic_year', true),
                        ],
                    ] : null,
                    'security' => null,
                ];

                $confirmedAt = $request->session()->get('auth.password_confirmed_at');

                if ($user->can(PermissionEnum::SecurityTwoFactor->value)
                    && $confirmedAt
                    && $confirmedAt >= now()->subSeconds(config('auth.password_timeout', 900))->timestamp) {
                    $canManageTwoFactor = Features::canManageTwoFactorAuthentication();
                    $canManagePasskeys = Features::canManagePasskeys();
                    $settings['security'] = [
                        'canManageTwoFactor' => $canManageTwoFactor,
                        'canManagePasskeys' => $canManagePasskeys,
                        'passkeys' => $canManagePasskeys ? $user->passkeys()
                            ->select(['id', 'name', 'credential', 'created_at', 'last_used_at'])
                            ->latest()->get()->map(fn ($passkey) => [
                                'id' => $passkey->id,
                                'name' => $passkey->name,
                                'authenticator' => $passkey->authenticator,
                                'created_at_diff' => $passkey->created_at->diffForHumans(),
                                'last_used_at_diff' => $passkey->last_used_at?->diffForHumans(),
                            ])->values()->all() : [],
                        'mustChangePassword' => $user->must_change_password,
                        'passwordRules' => Password::defaults()->toPasswordRulesString(),
                        'twoFactorEnabled' => $canManageTwoFactor && $user->hasEnabledTwoFactorAuthentication(),
                        'requiresConfirmation' => $canManageTwoFactor && Features::optionEnabled(Features::twoFactorAuthentication(), 'confirm'),
                    ];
                }

                return $settings;
            },
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
