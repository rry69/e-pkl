<?php

namespace App\Http\Controllers;

use App\Enums\Permission as PermissionEnum;
use App\Models\MasterDataAudit;
use App\Models\Role;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class RoleController extends Controller
{
    public const SYSTEM_ROLES = [
        'admin',
        'guru',
        'guru_pembimbing',
        'pembimbing_lapangan',
        'siswa',
        'peserta',
    ];

    private const SENSITIVE_PERMISSIONS = [
        'users.manage',
        'roles.manage',
        'audit_logs.view',
        'settings.manage',
        'students.manage',
        'placements.manage',
        'placements.approve',
        'assessments.manage',
        'documents.manage',
    ];

    /**
     * Display roles and their user counts.
     */
    public function index(Request $request): Response
    {
        $roles = Role::withCount('users')
            ->withCount('permissions')
            ->with('permissions:id,name')
            ->orderBy('name')
            ->get()
            ->map(fn (Role $role) => [
                'id' => $role->id,
                'name' => $role->name,
                'label' => $role->label ?? $role->name,
                'users_count' => $role->users_count,
                'permissions_count' => $role->permissions_count,
                'permissions' => $role->permissions->pluck('name')->all(),
                'is_system' => in_array($role->name, self::SYSTEM_ROLES, true),
            ]);

        return Inertia::render('roles/index', [
            'roles' => $roles,
            'permissionGroups' => PermissionEnum::grouped(),
            'canManageSensitive' => (bool) $request->user()?->hasRole('admin'),
            'sensitivePermissions' => self::SENSITIVE_PERMISSIONS,
        ]);
    }

    /**
     * Show the form for creating a role.
     */
    public function create(Request $request): Response
    {
        return Inertia::render('roles/create', [
            'permissionGroups' => PermissionEnum::grouped(),
            'canManageSensitive' => (bool) $request->user()?->hasRole('admin'),
            'sensitivePermissions' => self::SENSITIVE_PERMISSIONS,
        ]);
    }

    /**
     * Store a new role.
     */
    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $permissions = $this->validatedPermissions($data['permissions']);
        $this->authorizeNonAdminRestrictions($request, null, $permissions);

        $role = DB::transaction(function () use ($data, $permissions): Role {
            $role = Role::create([
                'name' => $data['name'],
                'label' => $data['label'],
                'guard_name' => 'web',
            ]);

            $role->syncPermissions($permissions);

            return $role;
        });

        $actorId = $request->user()?->id;
        MasterDataAudit::record('role', $role->id, $actorId, 'create', [], [
            'name' => $role->name,
            'label' => $role->label,
            'permissions' => $permissions,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Peran berhasil dibuat.')]);

        return to_route('roles.index');
    }

    /**
     * Show the form for editing a role.
     */
    public function edit(Request $request, Role $role): Response
    {
        return Inertia::render('roles/edit', [
            'role' => [
                'id' => $role->id,
                'name' => $role->name,
                'label' => $role->label ?? $role->name,
                'permissions' => $role->permissions()->pluck('name')->all(),
                'is_system' => in_array($role->name, self::SYSTEM_ROLES, true),
                'users_count' => $role->users()->count(),
            ],
            'permissionGroups' => PermissionEnum::grouped(),
            'locked' => $role->name === 'admin',
            'canManageSensitive' => (bool) $request->user()?->hasRole('admin'),
            'sensitivePermissions' => self::SENSITIVE_PERMISSIONS,
        ]);
    }

    /**
     * Update a role label and permissions.
     */
    public function update(Request $request, Role $role): RedirectResponse
    {
        if ($role->name === 'admin') {
            throw ValidationException::withMessages([
                'label' => __('Peran admin terkunci dan tidak dapat diubah.'),
            ]);
        }

        $data = $this->validated($request, $role);
        $permissions = $this->validatedPermissions($data['permissions']);
        $this->authorizeNonAdminRestrictions($request, $role, $permissions);

        $oldValues = [
            'label' => $role->label,
            'permissions' => $role->permissions()->pluck('name')->all(),
        ];

        DB::transaction(function () use ($role, $data, $permissions): void {
            $role->update(['label' => $data['label']]);
            $role->syncPermissions($permissions);
        });

        $actorId = $request->user()?->id;
        MasterDataAudit::record('role', $role->id, $actorId, 'update', $oldValues, [
            'label' => $data['label'],
            'permissions' => $permissions,
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Peran diperbarui.')]);

        return to_route('roles.index');
    }

    /**
     * Delete an unused, non-admin role.
     */
    public function destroy(Request $request, Role $role): RedirectResponse
    {
        if ($role->name === 'admin') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Peran admin tidak dapat dihapus.')]);

            return back();
        }

        if (in_array($role->name, self::SYSTEM_ROLES, true)) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Peran sistem tidak dapat dihapus.')]);

            return back();
        }

        if ($role->users()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Peran masih dipakai oleh pengguna.')]);

            return back();
        }

        if (! $request->user()?->hasRole('admin')
            && $role->permissions()->whereIn('name', self::SENSITIVE_PERMISSIONS)->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Hanya admin yang dapat menghapus peran dengan izin sensitif.')]);

            return back();
        }

        $roleId = $role->id;
        $roleName = $role->name;
        $roleLabel = $role->label;
        $actorId = $request->user()?->id;

        $role->delete();

        MasterDataAudit::record('role', $roleId, $actorId, 'delete', [
            'name' => $roleName,
            'label' => $roleLabel,
        ], []);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Peran dihapus.')]);

        return to_route('roles.index');
    }

    /**
     * @return array{name: string, label: string, permissions: list<string>}
     */
    private function validated(Request $request, ?Role $role = null): array
    {
        $rules = [
            'label' => ['required', 'string', 'max:100'],
            'permissions' => ['array'],
            'permissions.*' => ['string', Rule::in(PermissionEnum::values())],
        ];

        if ($role === null) {
            $rules['name'] = ['required', 'string', 'max:50', 'regex:/^[a-z][a-z0-9_]*$/', Rule::unique('roles', 'name')];
        }

        $data = $request->validate($rules);
        $name = $data['name'] ?? '';

        if ($role !== null) {
            $name = $role->name;
        }

        return [
            'name' => $name,
            'label' => $data['label'],
            'permissions' => array_values($data['permissions'] ?? []),
        ];
    }

    /**
     * @param  list<string>  $permissions
     * @return list<string>
     */
    private function validatedPermissions(array $permissions): array
    {
        return array_values(array_intersect($permissions, PermissionEnum::values()));
    }

    /**
     * Non-admin role managers may only touch custom roles without sensitive permissions.
     *
     * @param  list<string>  $permissions
     */
    private function authorizeNonAdminRestrictions(Request $request, ?Role $role, array $permissions): void
    {
        if ($request->user()?->hasRole('admin')) {
            return;
        }

        if ($role !== null && in_array($role->name, self::SYSTEM_ROLES, true)) {
            throw ValidationException::withMessages([
                'permissions' => __('Hanya admin yang dapat mengubah peran sistem.'),
            ]);
        }

        $hasSensitive = $role !== null
            && $role->permissions()->whereIn('name', self::SENSITIVE_PERMISSIONS)->exists();
        $assignsSensitive = count(array_intersect($permissions, self::SENSITIVE_PERMISSIONS)) > 0;

        if ($hasSensitive || $assignsSensitive) {
            throw ValidationException::withMessages([
                'permissions' => __('Hanya admin yang dapat mengelola peran dengan izin sensitif.'),
            ]);
        }
    }
}
