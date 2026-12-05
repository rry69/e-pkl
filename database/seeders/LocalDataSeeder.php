<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Place;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Data lokal untuk pengembangan. Tidak dijalankan di production.
 */
class LocalDataSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::firstOrCreate(
            ['username' => 'harry'],
            [
                'name' => 'Harry',
                'email' => null,
                'email_verified_at' => now(),
                'password' => 'harry123',
                'is_active' => true,
                'must_change_password' => false,
            ],
        );

        if (! $admin->hasRole('admin')) {
            $admin->assignRole('admin');
        }

        $startYear = now()->month >= 7 ? now()->year : now()->year - 1;
        $yearName = $startYear.'/'.($startYear + 1);

        $year = AcademicYear::firstOrCreate(
            ['name' => $yearName],
            [
                'start_date' => $startYear.'-07-01',
                'end_date' => ($startYear + 1).'-06-30',
                'is_active' => false,
            ],
        );

        if (! AcademicYear::where('is_active', true)->exists()) {
            $year->update(['is_active' => true]);
        }

        foreach ([
            'Teknik Komputer dan Jaringan',
            'Akuntansi dan Keuangan Lembaga',
            'Desain Komunikasi Visual',
        ] as $major) {
            Major::firstOrCreate(['name' => $major], ['is_active' => true]);
        }

        foreach (['TKJ', 'AKL', 'DKV'] as $code) {
            foreach (['X', 'XI', 'XII'] as $level) {
                Classroom::firstOrCreate(['name' => "{$level} {$code}"], ['is_active' => true]);
            }
        }

        foreach ([
            [
                'name' => 'PT Nusantara Digital (Demo)',
                'address' => 'Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan',
                'contact_name' => 'Budi Santoso',
                'phone' => '021-5550101',
                'quota' => 6,
                'latitude' => -6.2253000,
                'longitude' => 106.8094000,
            ],
            [
                'name' => 'CV Kreatif Media (Demo)',
                'address' => 'Jl. Kemang Raya No. 10, Jakarta Selatan',
                'contact_name' => 'Siti Rahma',
                'phone' => '021-5550102',
                'quota' => 4,
                'latitude' => -6.2607000,
                'longitude' => 106.8136000,
            ],
            [
                'name' => 'PT Sinar Logistik (Demo)',
                'address' => 'Jl. Yos Sudarso No. 5, Jakarta Utara',
                'contact_name' => 'Andi Pratama',
                'phone' => '021-5550103',
                'quota' => 8,
                'latitude' => -6.1352000,
                'longitude' => 106.8820000,
            ],
        ] as $place) {
            Place::firstOrCreate(
                ['name' => $place['name']],
                $place + ['radius_m' => 100, 'is_active' => true],
            );
        }
    }
}
