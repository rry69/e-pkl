<?php

namespace App\Http\Controllers;

use App\Enums\Permission as PermissionEnum;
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
    /**
     * Display roles and their user counts.
     */
    public function index(): Response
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
            ]);

        return Inertia::render('roles/index', [
            'roles' => $roles,
            'permissionGroups' => PermissionEnum::grouped(),
        ]);
    }

    /**
     * Show the form for creating a role.
     */
    public function create(): Response
    {
        return Inertia::render('roles/create', [
            'permissionGroups' => PermissionEnum::grouped(),
        ]);
    }

    /**
     * Store a new role.
     */
    public function store(Request $request): RedirectResponse
    {
        $data = $this->validated($request);
        $permissions = $this->validatedPermissions($data['permissions']);

        DB::transaction(function () use ($data, $permissions): void {
            $role = Role::create([
                'name' => $data['name'],
                'label' => $data['label'],
                'guard_name' => 'web',
            ]);

            $role->syncPermissions($permissions);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Peran berhasil dibuat.')]);

        return to_route('roles.index');
    }

    /**
     * Show the form for editing a role.
     */
    public function edit(Role $role): Response
    {
        return Inertia::render('roles/edit', [
            'role' => [
                'id' => $role->id,
                'name' => $role->name,
                'label' => $role->label ?? $role->name,
                'permissions' => $role->permissions()->pluck('name')->all(),
            ],
            'permissionGroups' => PermissionEnum::grouped(),
            'locked' => $role->name === 'admin',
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

        DB::transaction(function () use ($role, $data, $permissions): void {
            $role->update(['label' => $data['label']]);
            $role->syncPermissions($permissions);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Peran diperbarui.')]);

        return to_route('roles.index');
    }

    /**
     * Delete an unused, non-admin role.
     */
    public function destroy(Role $role): RedirectResponse
    {
        if ($role->name === 'admin') {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Peran admin tidak dapat dihapus.')]);

            return back();
        }

        if ($role->users()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Peran masih dipakai oleh pengguna.')]);

            return back();
        }

        $role->delete();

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
}
