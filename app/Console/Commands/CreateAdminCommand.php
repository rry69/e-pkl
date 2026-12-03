<?php

namespace App\Console\Commands;

use App\Models\Role;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class CreateAdminCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'pkl:admin';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Buat akun admin pertama atau tambahan secara interaktif';

    /**
     * Execute the console command.
     */
    public function handle(): int
    {
        if (! Role::where('name', 'admin')->where('guard_name', 'web')->exists()) {
            $this->error('Peran admin belum tersedia. Jalankan php artisan db:seed terlebih dahulu.');

            return self::FAILURE;
        }

        $name = trim((string) $this->ask('Nama'));
        $username = Str::lower(trim((string) $this->ask('Username')));
        $email = trim((string) $this->ask('Email (opsional)')) ?: null;
        $password = (string) $this->secret('Password');
        $confirmation = (string) $this->secret('Konfirmasi password');

        $validator = Validator::make([
            'name' => $name,
            'username' => $username,
            'email' => $email,
            'password' => $password,
            'password_confirmation' => $confirmation,
        ], [
            'name' => ['required', 'string', 'max:255'],
            'username' => ['required', 'string', 'max:50', 'regex:/^[a-z0-9._-]+$/', Rule::unique(User::class, 'username')],
            'email' => ['nullable', 'string', 'email', 'max:255', Rule::unique(User::class, 'email')],
            'password' => ['required', 'string', Password::min(8)->letters()->numbers(), 'confirmed'],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $user = User::create([
            'name' => $name,
            'username' => $username,
            'email' => $email,
            'email_verified_at' => now(),
            'password' => $password,
            'is_active' => true,
            'must_change_password' => false,
        ]);

        $user->assignRole('admin');

        $this->info("Akun admin {$user->username} berhasil dibuat.");

        return self::SUCCESS;
    }
}
