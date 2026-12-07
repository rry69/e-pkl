<?php

namespace App\Actions\Students;

use App\Models\Student;
use App\Models\User;
use App\Support\Notifier;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class CreateStudent
{
    /**
     * @param  array<string, mixed>  $attributes
     * @return array{student: Student, password: string}
     */
    public function handle(array $attributes): array
    {
        return DB::transaction(function () use ($attributes) {
            $plainPassword = Str::password(10, letters: true, numbers: true, symbols: false);

            $user = User::create([
                'name' => $attributes['name'],
                'username' => $attributes['nisn'],
                'email' => null,
                'password' => Hash::make($plainPassword),
                'is_active' => $attributes['is_active'] ?? true,
                'must_change_password' => true,
            ]);

            $user->assignRole('peserta');

            $student = Student::create([
                'user_id' => $user->id,
                'academic_year_id' => $attributes['academic_year_id'],
                'classroom_id' => $attributes['classroom_id'],
                'major_id' => $attributes['major_id'],
                'nisn' => $attributes['nisn'],
                'nis' => $attributes['nis'] ?? null,
                'name' => $attributes['name'],
                'gender' => $attributes['gender'],
                'phone' => $attributes['phone'] ?? null,
            ]);

            if ($user->is_active) {
                Notifier::send(
                    $user,
                    'account_created',
                    'Akun peserta PKL dibuat',
                    "Akun peserta untuk {$student->name} ({$user->username}) telah dibuat. Segera ganti password sementara Anda.",
                    '/settings/security',
                    "account-created:{$user->id}",
                    $user->id,
                );
            }

            return [
                'student' => $student,
                'password' => $plainPassword,
            ];
        });
    }
}
