<?php

namespace Database\Seeders;

use App\Enums\ApprovalStatus;
use App\Enums\AssessmentComponent;
use App\Enums\AssessmentStatus;
use App\Enums\JournalStatus;
use App\Enums\LeaveType;
use App\Enums\PlacementStatus;
use App\Models\AcademicYear;
use App\Models\AcademicYearAudit;
use App\Models\Assessment;
use App\Models\AssessmentAudit;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Classroom;
use App\Models\Journal;
use App\Models\JournalComment;
use App\Models\JournalTarget;
use App\Models\Leave;
use App\Models\Major;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Role;
use App\Models\Setting;
use App\Models\Student;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

/**
 * Data tetap untuk skenario manual Fase 1.5/2A di docs/PANDUAN-PENGUJIAN.md.
 * Jalankan hanya di staging: php artisan db:seed --class=ManualTestSeeder
 */
class ManualTestSeeder extends Seeder
{
    private const PASSWORD = 'Uji12345!';

    public function run(): void
    {
        if (app()->environment('production')) {
            $this->command?->error('ManualTestSeeder tidak boleh dijalankan di production.');

            return;
        }

        foreach (['admin', 'guru', 'pembimbing_lapangan', 'peserta'] as $role) {
            if (! Role::where('name', $role)->exists()) {
                $this->command?->error("Role {$role} belum ada. Jalankan php artisan db:seed --class=RolePermissionSeeder lebih dulu.");

                return;
            }
        }

        // Kembalikan pengaturan operasional ke baseline skenario S1.
        Setting::set('auto_deactivate_previous_academic_year', true);
        Setting::set('pkl_work_days', [1, 2, 3, 4, 5]);
        Setting::set('pkl_work_start', '07:00');
        Setting::set('pkl_work_end', '15:00');
        Setting::set('pkl_late_grace_minutes', 15);
        Setting::set('pkl_max_accuracy_m', 100);
        Setting::set('pkl_default_radius_m', 100);
        Setting::set('pkl_holidays', []);

        $activeYear = AcademicYear::updateOrCreate(
            ['name' => '2026/2027'],
            ['start_date' => '2026-07-01', 'end_date' => '2027-06-30', 'is_active' => true, 'archived_at' => null, 'archived_by' => null],
        );
        $oldYear = AcademicYear::updateOrCreate(
            ['name' => '2025/2026'],
            ['start_date' => '2025-07-01', 'end_date' => '2026-06-30', 'is_active' => false, 'archived_at' => null, 'archived_by' => null],
        );
        AcademicYear::whereKeyNot($activeYear->id)->update(['is_active' => false]);

        $admin = $this->user('uji.admin', 'Admin Uji', 'admin');
        $teacher = $this->user('uji.guru', 'Guru Uji Rina', 'guru');
        $supervisor = $this->user('uji.pembimbing', 'Pembimbing Uji Andi', 'pembimbing_lapangan');
        $supervisor2 = $this->user('uji.pembimbing2', 'Pembimbing Uji Bayu', 'pembimbing_lapangan');
        $ayuUser = $this->user('uji.ayu', 'Ayu Lestari', 'peserta');
        $bimaUser = $this->user('uji.bima', 'Bima Saputra', 'peserta');
        $citraUser = $this->user('uji.citra', 'Citra Dewi', 'peserta');

        $akl = Major::updateOrCreate(['name' => 'Akuntansi dan Keuangan Lembaga'], ['is_active' => true]);
        $tkj = Major::updateOrCreate(['name' => 'Teknik Komputer dan Jaringan'], ['is_active' => true]);
        $dkv = Major::updateOrCreate(['name' => 'Desain Komunikasi Visual'], ['is_active' => true]);

        $xiAkl = Classroom::updateOrCreate(['name' => 'XI AKL'], ['is_active' => true]);
        $xiTkj = Classroom::updateOrCreate(['name' => 'XI TKJ'], ['is_active' => true]);
        $xiDkv = Classroom::updateOrCreate(['name' => 'XI DKV'], ['is_active' => true]);

        $nusantara = Place::updateOrCreate(
            ['name' => 'PT Uji Nusantara'],
            ['address' => 'Jl. Uji No. 1, Jakarta Selatan', 'contact_name' => 'Budi Uji', 'phone' => '021-5550199', 'quota' => 10, 'latitude' => -6.2253000, 'longitude' => 106.8094000, 'radius_m' => 100, 'is_active' => true],
        );
        $kreatif = Place::updateOrCreate(
            ['name' => 'CV Uji Kreatif'],
            ['address' => 'Jl. Uji No. 2, Jakarta Selatan', 'contact_name' => 'Siti Uji', 'phone' => '021-5550198', 'quota' => 10, 'latitude' => -6.2607000, 'longitude' => 106.8136000, 'radius_m' => 100, 'is_active' => true],
        );
        $supervisor->update(['place_id' => $nusantara->id]);
        $supervisor2->update(['place_id' => $kreatif->id]);

        $ayu = $this->student($ayuUser, $activeYear, $xiAkl, $akl, '0099000001', '2627001', 'Ayu Lestari', 'P');
        $bima = $this->student($bimaUser, $activeYear, $xiTkj, $tkj, '0099000002', '2627002', 'Bima Saputra', 'L');
        $citra = $this->student($citraUser, $oldYear, $xiDkv, $dkv, '0099000003', '2526001', 'Citra Dewi', 'P');

        $p1 = Placement::updateOrCreate(
            ['student_id' => $ayu->id, 'academic_year_id' => $activeYear->id],
            ['place_id' => $nusantara->id, 'teacher_id' => $teacher->id, 'supervisor_id' => $supervisor->id, 'status' => PlacementStatus::Aktif, 'start_date' => '2026-07-01', 'end_date' => '2027-06-30'],
        );
        $p2 = Placement::updateOrCreate(
            ['student_id' => $bima->id, 'academic_year_id' => $activeYear->id],
            ['place_id' => $kreatif->id, 'teacher_id' => $teacher->id, 'supervisor_id' => $supervisor2->id, 'status' => PlacementStatus::Aktif, 'start_date' => '2026-07-01', 'end_date' => '2027-06-30'],
        );
        $p3 = Placement::updateOrCreate(
            ['student_id' => $citra->id, 'academic_year_id' => $oldYear->id],
            ['place_id' => $nusantara->id, 'teacher_id' => $teacher->id, 'supervisor_id' => $supervisor->id, 'status' => PlacementStatus::Aktif, 'start_date' => '2025-07-01', 'end_date' => '2025-09-30'],
        );

        // Hapus baris buatan skenario sebelumnya agar seeder bisa diulang dari baseline.
        $placementIds = [$p1->id, $p2->id, $p3->id];
        $journalIds = Journal::whereIn('placement_id', $placementIds)->pluck('id')->all();
        $assessmentIds = Assessment::whereIn('placement_id', $placementIds)->pluck('id')->all();

        JournalComment::whereIn('journal_id', $journalIds)->delete();
        AttendanceCorrection::whereIn('placement_id', $placementIds)->delete();
        Leave::whereIn('placement_id', $placementIds)->delete();
        Journal::whereIn('placement_id', $placementIds)->delete();
        JournalTarget::whereIn('placement_id', $placementIds)->delete();
        AssessmentAudit::whereIn('assessment_id', $assessmentIds)->delete();
        Assessment::whereIn('placement_id', $placementIds)->delete();
        Attendance::whereIn('placement_id', $placementIds)->delete();
        AcademicYearAudit::whereIn('academic_year_id', [$activeYear->id, $oldYear->id])->delete();

        User::where('username', 'like', 'uji.%')->get()
            ->each(fn (User $user) => $user->notifications()->delete());

        $this->attendance($p1, '2026-08-03 06:55:00', 'hadir', 12, 8);
        $this->attendance($p1, '2026-08-04 07:10:00', 'hadir', 20, 10);
        $this->attendance($p1, '2026-08-05 07:20:00', 'terlambat', 25, 12);
        $this->attendance($p1, '2026-08-06 07:05:00', 'luar_radius', 350, 20);
        $this->attendance($p1, '2026-08-07 07:05:00', 'perlu_koreksi', 30, 250);
        $this->attendance($p2, '2026-08-03 06:50:00', 'hadir', 10, 5);
        $this->attendance($p2, '2026-08-04 07:12:00', 'hadir', 15, 6);
        $this->attendance($p3, '2025-07-02 06:58:00', 'hadir', 18, 9);

        $this->journal($p1, '2026-08-03', 'Menginput data pelanggan', 'Mencatat data pelanggan ke aplikasi kantor.', JournalStatus::Menunggu);
        $this->journal($p1, '2026-08-04', 'Merekap laporan harian', 'Merekap laporan penjualan harian.', JournalStatus::Divalidasi, $teacher);
        $this->journal($p1, '2026-08-05', 'Membuat arsip dokumen', 'Mengarsipkan dokumen bulanan.', JournalStatus::Ditolak, $teacher, 'Foto kegiatan belum jelas.');
        $this->journal($p2, '2026-08-04', 'Membuat desain banner', 'Membuat banner promosi ukuran 2x1 meter.', JournalStatus::Divalidasi, $teacher);
        $this->journal($p2, '2026-08-05', 'Revisi desain feed', 'Revisi desain feed Instagram.', JournalStatus::Menunggu);
        $this->journal($p3, '2025-07-03', 'Membuat laporan PKL', 'Menyusun laporan kegiatan PKL.', JournalStatus::Divalidasi, $teacher);
        $this->journal($p3, '2025-07-04', 'Menyusun dokumentasi', 'Menyusun dokumentasi kegiatan PKL.', JournalStatus::Menunggu);

        JournalTarget::updateOrCreate(['placement_id' => $p1->id], ['target' => 10]);
        JournalTarget::updateOrCreate(['placement_id' => $p2->id], ['target' => 0]);

        $this->components($p1);
        $this->components($p2);

        Leave::updateOrCreate(
            ['placement_id' => $p1->id, 'reason' => 'Acara keluarga (data uji)'],
            ['type' => LeaveType::Izin, 'start_date' => '2026-08-10', 'end_date' => '2026-08-10', 'status' => ApprovalStatus::Diajukan, 'attachment_path' => null, 'decided_by' => null, 'decided_at' => null, 'decision_note' => null],
        );

        $today = Carbon::today('Asia/Jakarta')->toDateString();
        Leave::updateOrCreate(
            ['placement_id' => $p2->id, 'reason' => 'Demam (data uji pengingat)'],
            ['type' => LeaveType::Sakit, 'start_date' => $today, 'end_date' => $today, 'status' => ApprovalStatus::Disetujui, 'attachment_path' => null, 'decided_by' => $teacher->id, 'decided_at' => now('Asia/Jakarta'), 'decision_note' => 'Disetujui untuk uji pengingat.'],
        );

        $this->command?->info('Data uji siap. Login: uji.admin / uji.guru / uji.pembimbing / uji.pembimbing2 / uji.ayu / uji.bima / uji.citra, password '.self::PASSWORD);
    }

    private function user(string $username, string $name, string $role): User
    {
        $user = User::updateOrCreate(
            ['username' => $username],
            ['name' => $name, 'email' => null, 'password' => self::PASSWORD, 'is_active' => true, 'must_change_password' => false],
        );

        $user->syncRoles([$role]);

        return $user;
    }

    private function student(User $user, AcademicYear $year, Classroom $classroom, Major $major, string $nisn, string $nis, string $name, string $gender): Student
    {
        return Student::updateOrCreate(
            ['nisn' => $nisn],
            ['user_id' => $user->id, 'academic_year_id' => $year->id, 'classroom_id' => $classroom->id, 'major_id' => $major->id, 'nis' => $nis, 'name' => $name, 'gender' => $gender, 'phone' => null],
        );
    }

    private function attendance(Placement $placement, string $at, string $status, int $distance, int $accuracy): void
    {
        $checkIn = Carbon::parse($at, 'Asia/Jakarta');

        Attendance::updateOrCreate(
            ['placement_id' => $placement->id, 'date' => $checkIn->toDateString()],
            ['check_in_at' => $checkIn, 'check_in_distance' => $distance, 'check_in_accuracy' => $accuracy, 'check_in_status' => $status, 'source' => 'gps'],
        );
    }

    private function journal(Placement $placement, string $date, string $title, string $description, JournalStatus $status, ?User $reviewer = null, ?string $reviewNote = null): void
    {
        Journal::updateOrCreate(
            ['placement_id' => $placement->id, 'date' => $date],
            [
                'title' => $title,
                'description' => $description,
                'status' => $status,
                'review_note' => $reviewNote,
                'reviewed_by' => $reviewer?->id,
                'reviewed_at' => $reviewer !== null ? Carbon::parse($date, 'Asia/Jakarta')->addDay()->setTime(9, 0) : null,
            ],
        );
    }

    private function components(Placement $placement): void
    {
        foreach (AssessmentComponent::cases() as $component) {
            Assessment::updateOrCreate(
                ['placement_id' => $placement->id, 'component' => $component->value],
                ['name' => $component->defaultName(), 'weight' => $component->defaultWeight(), 'score' => null, 'status' => AssessmentStatus::Draft, 'finalized_at' => null],
            );
        }
    }
}
