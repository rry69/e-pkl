<?php

namespace App\Http\Controllers;

use App\Http\Requests\Admin\StoreUserRequest;
use App\Http\Requests\Admin\UpdateUserRequest;
use App\Models\Place;
use App\Models\Role;
use App\Models\User;
use App\Support\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    /**
     * Display staff accounts.
     */
    public function index(): Response
    {
        $users = User::with(['roles', 'place'])
            ->orderBy('name')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
                'email' => $user->email,
                'is_active' => $user->is_active,
                'must_change_password' => $user->must_change_password,
                'role' => $this->roleData($user),
                'place' => $user->place ? ['id' => $user->place->id, 'name' => $user->place->name] : null,
            ]);

        return Inertia::render('users/index', [
            'users' => $users,
            'roles' => $this->roleOptions(),
            'places' => $this->placeOptions(),
        ]);
    }

    /**
     * Show the form for creating a staff account.
     */
    public function create(): Response
    {
        return Inertia::render('users/create', [
            'roles' => $this->roleOptions(),
            'places' => $this->placeOptions(),
        ]);
    }

    /**
     * Store a new staff account.
     */
    public function store(StoreUserRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $password = $data['password_mode'] === 'generate' ? Str::password(12) : $data['password'];

        $user = DB::transaction(function () use ($data, $password): User {
            $user = User::create([
                'name' => $data['name'],
                'username' => $data['username'],
                'email' => $data['email'] ?? null,
                'password' => $password,
                'is_active' => (bool) $data['is_active'],
                'place_id' => $data['role'] === 'pembimbing_lapangan' ? ($data['place_id'] ?? null) : null,
                'must_change_password' => $data['password_mode'] === 'generate',
            ]);

            $user->assignRole($data['role']);

            return $user;
        });

        if ($user->is_active && $user->id !== $request->user()?->id) {
            Notifier::send(
                $user,
                'account_created',
                'Akun baru dibuat',
                "Akun {$user->name} ({$user->username}) telah dibuat. Segera periksa keamanan akun Anda.",
                $user->must_change_password ? '/settings/security' : '/dashboard',
                "account-created:{$user->id}",
                $user->id,
            );
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Akun berhasil dibuat.')]);

        if ($data['password_mode'] === 'generate') {
            $request->session()->flash('generated_password', [
                'username' => $user->username,
                'password' => $password,
            ]);

            Inertia::flash('generated_password', [
                'username' => $user->username,
                'password' => $password,
            ]);
        }

        return to_route('users.index');
    }

    /**
     * Show the form for editing a staff account.
     */
    public function edit(Request $request, User $user): Response
    {
        return Inertia::render('users/edit', [
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'username' => $user->username,
                'email' => $user->email,
                'is_active' => $user->is_active,
                'must_change_password' => $user->must_change_password,
                'role' => $this->roleData($user),
                'place' => $user->place ? ['id' => $user->place->id, 'name' => $user->place->name] : null,
            ],
            'roles' => $this->roleOptions(),
            'places' => $this->placeOptions(),
            'isSelf' => $user->is($request->user()),
        ]);
    }

    /**
     * Update a staff account.
     */
    public function update(UpdateUserRequest $request, User $user): RedirectResponse
    {
        $data = $request->validated();
        $currentRole = $user->getRoleNames()->first();

        if ($user->is($request->user()) && ($data['role'] !== $currentRole || (bool) $data['is_active'] !== $user->is_active)) {
            throw ValidationException::withMessages([
                'role' => __('Anda tidak dapat mengubah peran atau status akun sendiri.'),
            ]);
        }

        $removesActiveAdmin = $user->is_active
            && $currentRole === 'admin'
            && ($data['role'] !== 'admin' || ! $data['is_active']);

        if ($removesActiveAdmin && ! $this->hasOtherActiveAdmin($user)) {
            throw ValidationException::withMessages([
                'role' => __('Minimal harus ada satu admin aktif.'),
            ]);
        }

        DB::transaction(function () use ($user, $data): void {
            $user->update([
                'name' => $data['name'],
                'username' => $data['username'],
                'email' => $data['email'] ?? null,
                'is_active' => (bool) $data['is_active'],
                'place_id' => $data['role'] === 'pembimbing_lapangan' ? ($data['place_id'] ?? null) : null,
            ]);

            $user->syncRoles([$data['role']]);

            if (! $data['is_active']) {
                $this->revokeAccess($user);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Akun diperbarui.')]);

        return to_route('users.index');
    }

    /**
     * Issue a new temporary password for an account.
     */
    public function resetPassword(Request $request, User $user): RedirectResponse
    {
        if ($user->is($request->user())) {
            throw ValidationException::withMessages([
                'password' => __('Gunakan halaman keamanan untuk mengganti password sendiri.'),
            ]);
        }

        $password = Str::password(10, letters: true, numbers: true, symbols: false);

        DB::transaction(function () use ($user, $password): void {
            $user->forceFill([
                'password' => $password,
                'must_change_password' => true,
            ])->save();

            $this->revokeAccess($user);
        });

        if ($user->is_active) {
            Notifier::send(
                $user,
                'password_reset',
                'Password akun direset admin',
                'Password akun Anda telah direset oleh admin. Segera perbarui password setelah login.',
                '/settings/security',
                "password-reset:{$user->id}:".now()->format('YmdHisu'),
                $user->id,
            );
        }

        $request->session()->flash('generated_password', [
            'username' => $user->username,
            'password' => $password,
        ]);

        Inertia::flash('generated_password', [
            'username' => $user->username,
            'password' => $password,
        ]);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Password berhasil direset.',
        ]);

        return back(fallback: route('users.index'));
    }

    /**
     * Delete a user account.
     */
    public function destroy(Request $request, User $user): RedirectResponse
    {
        if ($user->is($request->user())) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Tidak dapat menghapus akun Anda sendiri.')]);

            return back();
        }

        // Akun peserta yang berpenempatan tidak boleh dihapus: relasi
        // penempatan restriktif akan gagal di tengah jalan (FK 500).
        // Nonaktifkan akunnya sebagai gantinya.
        if ($user->student?->placements()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('Tidak dapat menghapus akun peserta yang memiliki penempatan PKL. Nonaktifkan akunnya terlebih dahulu.')]);

            return back();
        }

        $user->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Pengguna berhasil dihapus.')]);

        return to_route('users.index');
    }

    /**
     * @return array{name: string, label: string}|null
     */
    private function roleData(User $user): ?array
    {
        $role = $user->roles->first();

        if (! $role instanceof Role) {
            return null;
        }

        return ['name' => $role->name, 'label' => $role->label ?? $role->name];
    }

    /**
     * @return list<array{name: string, label: string}>
     */
    private function roleOptions(): array
    {
        $options = [];

        foreach (Role::query()->orderBy('label')->get() as $role) {
            $options[] = ['name' => $role->name, 'label' => $role->label ?? $role->name];
        }

        return $options;
    }

    /** @return list<array{id: int, name: string, is_active: bool}> */
    private function placeOptions(): array
    {
        return Place::query()->orderBy('name')->get(['id', 'name', 'is_active'])
            ->map(fn (Place $place) => [
                'id' => $place->id,
                'name' => $place->name,
                'is_active' => $place->is_active,
            ])->all();
    }

    private function hasOtherActiveAdmin(User $user): bool
    {
        return User::role('admin')
            ->where('is_active', true)
            ->where('id', '!=', $user->getKey())
            ->exists();
    }

    private function revokeAccess(User $user): void
    {
        $user->forceFill(['remember_token' => null])->save();

        DB::table(config('session.table', 'sessions'))
            ->where('user_id', $user->id)
            ->delete();
    }
}
