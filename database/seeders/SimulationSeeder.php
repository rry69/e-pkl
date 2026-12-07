<?php

namespace Database\Seeders;

use App\Enums\ApprovalStatus;
use App\Enums\AssessmentComponent;
use App\Enums\AssessmentStatus;
use App\Enums\DocumentType;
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
use App\Models\Document;
use App\Models\DocumentAudit;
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
use App\Support\DocumentService;
use App\Support\Notifier;
use App\Support\PklSettings;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

/**
 * Seeder simulasi lengkap: mengisi seluruh tabel dengan skenario PKL yang sedang berjalan.
 * Jalankan: php artisan db:seed --class=SimulationSeeder
 */
class SimulationSeeder extends Seeder
{
    private const PASSWORD = 'Simulasi123!';

    public function run(): void
    {
        if (app()->environment('production')) {
            $this->command?->error('SimulationSeeder tidak boleh dijalankan di production.');

            return;
        }

        if (! Role::where('name', 'admin')->exists()) {
            $this->call(RolePermissionSeeder::class);
        }

        $this->seedSettings();
        [$year2526, $year2627, $year2728] = $this->seedAcademicYears();
        $majors = $this->seedMajors();
        $classrooms = $this->seedClassrooms();
        $places = $this->seedPlaces();

        $admin = User::where('username', 'harry')->first()
            ?? $this->ensureUser('sim.admin', 'Admin Simulasi', 'admin');

        $teachers = [
            $this->ensureUser('guru.sari', 'Sari Wulandari, S.Kom.', 'guru'),
            $this->ensureUser('guru.budi', 'Budi Hartono, S.Pd.', 'guru'),
            $this->ensureUser('guru.dewi', 'Dewi Kartika, M.Pd.', 'guru'),
        ];

        $supervisors = [
            'PT Nusantara Digital (Demo)' => $this->ensureUser('dudi.andi', 'Andi Wijaya', 'pembimbing_lapangan', $places['PT Nusantara Digital (Demo)']->id),
            'CV Kreatif Media (Demo)' => $this->ensureUser('dudi.siti', 'Siti Nurhaliza', 'pembimbing_lapangan', $places['CV Kreatif Media (Demo)']->id),
            'PT Sinar Logistik (Demo)' => $this->ensureUser('dudi.rudi', 'Rudi Hermawan', 'pembimbing_lapangan', $places['PT Sinar Logistik (Demo)']->id),
            'PT Telkom Akses Jakarta' => $this->ensureUser('dudi.maya', 'Maya Puspita', 'pembimbing_lapangan', $places['PT Telkom Akses Jakarta']->id),
            'KAP Prasetyo & Rekan' => $this->ensureUser('dudi.hendra', 'Hendra Prasetyo, Ak.', 'pembimbing_lapangan', $places['KAP Prasetyo & Rekan']->id),
            'Studio Ruang Visual Indonesia' => $this->ensureUser('dudi.rina', 'Rina Oktaviani', 'pembimbing_lapangan', $places['Studio Ruang Visual Indonesia']->id),
        ];

        $studentSpecs = [
            // Alumni 2025/2026 (selesai & arsip)
            ['nisn' => '0081000001', 'nis' => '2526101', 'name' => 'Aditya Pratama', 'gender' => 'L', 'major' => 'TKJ', 'class' => 'XII TKJ', 'year' => $year2526, 'place' => 'PT Telkom Akses Jakarta', 'teacher' => 0, 'status' => PlacementStatus::Selesai, 'start' => '2025-08-04', 'end' => '2025-11-28'],
            ['nisn' => '0081000002', 'nis' => '2526102', 'name' => 'Nadia Putri Rahayu', 'gender' => 'P', 'major' => 'AKL', 'class' => 'XII AKL', 'year' => $year2526, 'place' => 'KAP Prasetyo & Rekan', 'teacher' => 1, 'status' => PlacementStatus::Selesai, 'start' => '2025-08-04', 'end' => '2025-11-28'],
            ['nisn' => '0081000003', 'nis' => '2526103', 'name' => 'Fajar Ramadhan', 'gender' => 'L', 'major' => 'DKV', 'class' => 'XII DKV', 'year' => $year2526, 'place' => 'Studio Ruang Visual Indonesia', 'teacher' => 2, 'status' => PlacementStatus::Selesai, 'start' => '2025-08-04', 'end' => '2025-11-28'],

            // Gelombang 1 2026/2027 (baru selesai akhir Nov 2026)
            ['nisn' => '0081000004', 'nis' => '2627101', 'name' => 'Rizky Maulana', 'gender' => 'L', 'major' => 'RPL', 'class' => 'XII RPL', 'year' => $year2627, 'place' => 'PT Nusantara Digital (Demo)', 'teacher' => 0, 'status' => PlacementStatus::Selesai, 'start' => '2026-07-06', 'end' => '2026-11-27'],
            ['nisn' => '0081000005', 'nis' => '2627102', 'name' => 'Salsabila Azzahra', 'gender' => 'P', 'major' => 'DKV', 'class' => 'XII DKV', 'year' => $year2627, 'place' => 'CV Kreatif Media (Demo)', 'teacher' => 2, 'status' => PlacementStatus::Selesai, 'start' => '2026-07-06', 'end' => '2026-11-27'],

            // Gelombang 2 2026/2027 (sedang berjalan aktif sekarang!)
            ['nisn' => '0081000006', 'nis' => '2627103', 'name' => 'Dimas Saputra', 'gender' => 'L', 'major' => 'TKJ', 'class' => 'XI TKJ', 'year' => $year2627, 'place' => 'PT Telkom Akses Jakarta', 'teacher' => 0, 'status' => PlacementStatus::Aktif, 'start' => '2026-10-05', 'end' => '2027-02-27'],
            ['nisn' => '0081000007', 'nis' => '2627104', 'name' => 'Putri Maharani', 'gender' => 'P', 'major' => 'AKL', 'class' => 'XI AKL', 'year' => $year2627, 'place' => 'KAP Prasetyo & Rekan', 'teacher' => 1, 'status' => PlacementStatus::Aktif, 'start' => '2026-10-05', 'end' => '2027-02-27'],
            ['nisn' => '0081000008', 'nis' => '2627105', 'name' => 'Bagas Kurniawan', 'gender' => 'L', 'major' => 'RPL', 'class' => 'XI RPL', 'year' => $year2627, 'place' => 'PT Nusantara Digital (Demo)', 'teacher' => 0, 'status' => PlacementStatus::Aktif, 'start' => '2026-10-05', 'end' => '2027-02-27'],
            ['nisn' => '0081000009', 'nis' => '2627106', 'name' => 'Intan Permatasari', 'gender' => 'P', 'major' => 'DKV', 'class' => 'XI DKV', 'year' => $year2627, 'place' => 'Studio Ruang Visual Indonesia', 'teacher' => 2, 'status' => PlacementStatus::Aktif, 'start' => '2026-10-05', 'end' => '2027-02-27'],
            ['nisn' => '0081000010', 'nis' => '2627107', 'name' => 'Arif Hidayat', 'gender' => 'L', 'major' => 'AKL', 'class' => 'XI AKL', 'year' => $year2627, 'place' => 'PT Sinar Logistik (Demo)', 'teacher' => 1, 'status' => PlacementStatus::Aktif, 'start' => '2026-10-05', 'end' => '2027-02-27'],
            ['nisn' => '0081000011', 'nis' => '2627108', 'name' => 'Melati Kusuma', 'gender' => 'P', 'major' => 'RPL', 'class' => 'XI RPL', 'year' => $year2627, 'place' => 'PT Nusantara Digital (Demo)', 'teacher' => 0, 'status' => PlacementStatus::Aktif, 'start' => '2026-10-05', 'end' => '2027-02-27'],
            ['nisn' => '0081000012', 'nis' => '2627109', 'name' => 'Kevin Wijaya', 'gender' => 'L', 'major' => 'DKV', 'class' => 'XI DKV', 'year' => $year2627, 'place' => 'CV Kreatif Media (Demo)', 'teacher' => 2, 'status' => PlacementStatus::Aktif, 'start' => '2026-10-05', 'end' => '2027-02-27'],

            // Pengajuan baru (diajukan) & ditolak
            ['nisn' => '0081000013', 'nis' => '2627110', 'name' => 'Tiara Anggraini', 'gender' => 'P', 'major' => 'TKJ', 'class' => 'XI TKJ', 'year' => $year2627, 'place' => 'PT Telkom Akses Jakarta', 'teacher' => 0, 'status' => PlacementStatus::Diajukan, 'start' => '2027-01-04', 'end' => '2027-04-30'],
            ['nisn' => '0081000014', 'nis' => '2627111', 'name' => 'Galih Prakoso', 'gender' => 'L', 'major' => 'AKL', 'class' => 'XI AKL', 'year' => $year2627, 'place' => 'PT Sinar Logistik (Demo)', 'teacher' => 1, 'status' => PlacementStatus::Diajukan, 'start' => '2027-01-04', 'end' => '2027-04-30'],
            ['nisn' => '0081000015', 'nis' => '2627112', 'name' => 'Naufal Hakim', 'gender' => 'L', 'major' => 'RPL', 'class' => 'XI RPL', 'year' => $year2627, 'place' => 'CV Kreatif Media (Demo)', 'teacher' => 2, 'status' => PlacementStatus::Ditolak, 'start' => '2026-10-05', 'end' => '2027-02-27'],
        ];

        $placements = [];
        $studentUsers = [];

        foreach ($studentSpecs as $idx => $spec) {
            $user = $this->ensureUser($spec['nisn'], $spec['name'], 'peserta');
            $studentUsers[] = $user;

            $student = Student::updateOrCreate(
                ['nisn' => $spec['nisn']],
                [
                    'user_id' => $user->id,
                    'academic_year_id' => $spec['year']->id,
                    'classroom_id' => $classrooms[$spec['class']]->id,
                    'major_id' => $majors[$spec['major']]->id,
                    'nis' => $spec['nis'],
                    'name' => $spec['name'],
                    'gender' => $spec['gender'],
                    'phone' => '0812'.str_pad((string) (8800100 + $idx), 8, '0', STR_PAD_LEFT),
                ],
            );

            $place = $places[$spec['place']];
            $teacher = $teachers[$spec['teacher']];
            $supervisor = $supervisors[$spec['place']];

            $decidedAt = $spec['status'] === PlacementStatus::Diajukan ? null : Carbon::parse($spec['start'])->subDays(10);
            $decisionNote = match ($spec['status']) {
                PlacementStatus::Ditolak => 'Kuota penempatan periode ini di CV Kreatif Media sudah penuh.',
                PlacementStatus::Aktif, PlacementStatus::Selesai => 'Penempatan disetujui sesuai kompetensi keahlian siswa.',
                default => null,
            };

            $placement = Placement::updateOrCreate(
                ['student_id' => $student->id, 'academic_year_id' => $spec['year']->id],
                [
                    'place_id' => $place->id,
                    'teacher_id' => $teacher->id,
                    'supervisor_id' => $supervisor->id,
                    'status' => $spec['status'],
                    'start_date' => $spec['start'],
                    'end_date' => $spec['end'],
                    'note' => 'Pengajuan PKL jurusan '.$spec['major'].' di '.$place->name,
                    'decision_note' => $decisionNote,
                    'decided_by' => $decidedAt !== null ? $admin->id : null,
                    'decided_at' => $decidedAt,
                ],
            );

            $placements[] = [
                'placement' => $placement,
                'spec' => $spec,
                'user' => $user,
                'place' => $place,
                'teacher' => $teacher,
                'supervisor' => $supervisor,
            ];
        }

        // Pastikan tahun 2025/2026 belum terarsip selama proses isi nilai & terbit dokumen.
        $year2526->update(['archived_at' => null, 'archived_by' => null]);

        // Bersihkan child records khusus placement simulasi agar idempotent saat seeder dijalankan ulang.
        $simPlacementIds = collect($placements)->pluck('placement.id')->all();
        $this->resetPlacementChildren($simPlacementIds, array_merge(
            [$admin],
            $teachers,
            array_values($supervisors),
            $studentUsers,
        ));

        foreach ($placements as $i => $item) {
            /** @var Placement $placement */
            $placement = $item['placement'];
            $spec = $item['spec'];
            /** @var Place $place */
            $place = $item['place'];
            /** @var User $teacher */
            $teacher = $item['teacher'];
            /** @var User $supervisor */
            $supervisor = $item['supervisor'];

            if (! in_array($spec['status'], [PlacementStatus::Aktif, PlacementStatus::Selesai], true)) {
                continue;
            }

            $isCompleted = $spec['status'] === PlacementStatus::Selesai;

            // 1. Journal Target
            JournalTarget::create([
                'placement_id' => $placement->id,
                'target' => $isCompleted ? 20 : 24,
            ]);

            // 2. Leaves
            $leaveDates = $this->seedLeaves($placement, $teacher, $i, $isCompleted);

            // 3. Attendances & Attendance Corrections
            $this->seedAttendancesAndCorrections($placement, $place, $teacher, $i, $isCompleted, $leaveDates);

            // 4. Journals & Comments
            $this->seedJournalsAndComments($placement, $spec['major'], $teacher, $supervisor, $i, $isCompleted, $leaveDates);

            // 5. Assessments & Assessment Audits
            $this->seedAssessments($placement, $teacher, $supervisor, $i, $isCompleted);

            // 6. Documents & Document Audits (via DocumentService agar file PDF & hash asli tercipta)
            if ($isCompleted || $i % 2 === 0) {
                $docSp = DocumentService::issue($placement, DocumentType::SuratPengantar, $admin);
                DocumentAudit::create(['document_id' => $docSp->id, 'user_id' => $item['user']->id, 'action' => 'downloaded']);
            }

            if ($isCompleted) {
                $docSk = DocumentService::issue($placement, DocumentType::SuratSelesai, $admin);
                $docSer = DocumentService::issue($placement, DocumentType::Sertifikat, $admin);
                DocumentAudit::create(['document_id' => $docSk->id, 'user_id' => $item['user']->id, 'action' => 'downloaded']);
                DocumentAudit::create(['document_id' => $docSer->id, 'user_id' => $item['user']->id, 'action' => 'downloaded']);
            }
        }

        // Arsipkan tahun ajaran 2025/2026 setelah dokumen & penilaian selesai dibuat, beserta auditnya.
        $year2526->update([
            'archived_at' => Carbon::parse('2026-07-05 10:00:00', 'Asia/Jakarta'),
            'archived_by' => $admin->id,
        ]);

        AcademicYearAudit::whereIn('academic_year_id', [$year2526->id, $year2627->id, $year2728->id])->delete();
        AcademicYearAudit::create(['academic_year_id' => $year2526->id, 'user_id' => $admin->id, 'action' => 'created']);
        AcademicYearAudit::create(['academic_year_id' => $year2526->id, 'user_id' => $admin->id, 'action' => 'activated']);
        AcademicYearAudit::create(['academic_year_id' => $year2526->id, 'user_id' => $admin->id, 'action' => 'archived']);
        AcademicYearAudit::create(['academic_year_id' => $year2627->id, 'user_id' => $admin->id, 'action' => 'created']);
        AcademicYearAudit::create(['academic_year_id' => $year2627->id, 'user_id' => $admin->id, 'action' => 'activated']);
        AcademicYearAudit::create(['academic_year_id' => $year2728->id, 'user_id' => $admin->id, 'action' => 'created']);

        // 7. Notifications
        $this->seedNotifications($admin, $teachers, $supervisors, $placements);

        $this->command?->info('SimulationSeeder selesai! Semua tabel terisi dengan skenario PKL berjalan.');
        $this->command?->info('Password akun simulasi: '.self::PASSWORD.' (guru.sari, dudi.andi, 0081000006, dll.)');
    }

    private function seedSettings(): void
    {
        Setting::set('auto_deactivate_previous_academic_year', true);
        Setting::set('pkl_work_days', [1, 2, 3, 4, 5]);
        Setting::set('pkl_work_start', '07:00');
        Setting::set('pkl_work_end', '15:00');
        Setting::set('pkl_late_grace_minutes', 15);
        Setting::set('pkl_max_accuracy_m', 100);
        Setting::set('pkl_default_radius_m', 100);
        Setting::set('pkl_holidays', ['2026-12-25']);

        Setting::set('document_school_name', 'SMK Negeri 1 Nusantara');
        Setting::set('document_school_address', 'Bidang Keahlian Teknologi & Bisnis — Jl. Pendidikan No. 45, Jakarta Selatan 12430');
        Setting::set('document_school_contact', 'Telp. (021) 7654321 | Email: humas@smkn1nusantara.sch.id | Website: smkn1nusantara.sch.id');
        Setting::set('document_school_city', 'Jakarta Selatan');
        Setting::set('document_signer_name', 'Drs. H. Ahmad Fauzi, M.Pd.');
        Setting::set('document_signer_nip', '19680514 199403 1 007');

        PklSettings::forget();
    }

    /** @return array{0: AcademicYear, 1: AcademicYear, 2: AcademicYear} */
    private function seedAcademicYears(): array
    {
        $year2526 = AcademicYear::updateOrCreate(
            ['name' => '2025/2026'],
            ['start_date' => '2025-07-01', 'end_date' => '2026-06-30', 'is_active' => false],
        );

        $year2627 = AcademicYear::updateOrCreate(
            ['name' => '2026/2027'],
            ['start_date' => '2026-07-01', 'end_date' => '2027-06-30', 'is_active' => true, 'archived_at' => null, 'archived_by' => null],
        );

        $year2728 = AcademicYear::updateOrCreate(
            ['name' => '2027/2028'],
            ['start_date' => '2027-07-01', 'end_date' => '2028-06-30', 'is_active' => false, 'archived_at' => null, 'archived_by' => null],
        );

        AcademicYear::whereKeyNot($year2627->id)->update(['is_active' => false]);

        return [$year2526, $year2627, $year2728];
    }

    /** @return array<string, Major> */
    private function seedMajors(): array
    {
        $map = [
            'TKJ' => 'Teknik Komputer dan Jaringan',
            'AKL' => 'Akuntansi dan Keuangan Lembaga',
            'DKV' => 'Desain Komunikasi Visual',
            'RPL' => 'Rekayasa Perangkat Lunak',
        ];

        $result = [];
        foreach ($map as $code => $name) {
            $result[$code] = Major::firstOrCreate(['name' => $name], ['is_active' => true]);
        }

        return $result;
    }

    /** @return array<string, Classroom> */
    private function seedClassrooms(): array
    {
        $result = [];
        foreach (['TKJ', 'AKL', 'DKV', 'RPL'] as $code) {
            foreach (['X', 'XI', 'XII'] as $level) {
                $name = "{$level} {$code}";
                $result[$name] = Classroom::firstOrCreate(['name' => $name], ['is_active' => true]);
            }
        }

        return $result;
    }

    /** @return array<string, Place> */
    private function seedPlaces(): array
    {
        $specs = [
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
            [
                'name' => 'PT Telkom Akses Jakarta',
                'address' => 'Jl. Letjen S. Parman Kav. 8, Jakarta Barat',
                'contact_name' => 'Maya Puspita',
                'phone' => '021-5550201',
                'quota' => 8,
                'latitude' => -6.1856000,
                'longitude' => 106.7972000,
            ],
            [
                'name' => 'KAP Prasetyo & Rekan',
                'address' => 'Jl. HR Rasuna Said Blok X-2, Kuningan, Jakarta Selatan',
                'contact_name' => 'Hendra Prasetyo',
                'phone' => '021-5550202',
                'quota' => 5,
                'latitude' => -6.2215000,
                'longitude' => 106.8327000,
            ],
            [
                'name' => 'Studio Ruang Visual Indonesia',
                'address' => 'Jl. Senopati No. 28, Kebayoran Baru, Jakarta Selatan',
                'contact_name' => 'Rina Oktaviani',
                'phone' => '021-5550203',
                'quota' => 5,
                'latitude' => -6.2339000,
                'longitude' => 106.8085000,
            ],
        ];

        $places = [];
        foreach ($specs as $spec) {
            $places[$spec['name']] = Place::updateOrCreate(
                ['name' => $spec['name']],
                $spec + ['radius_m' => 100, 'is_active' => true],
            );
        }

        return $places;
    }

    private function ensureUser(string $username, string $name, string $role, ?int $placeId = null): User
    {
        $user = User::updateOrCreate(
            ['username' => $username],
            [
                'name' => $name,
                'email' => $username.'@simulasi.epkl.test',
                'email_verified_at' => now(),
                'password' => self::PASSWORD,
                'is_active' => true,
                'must_change_password' => false,
                'place_id' => $placeId,
            ],
        );

        $user->syncRoles([$role]);

        return $user;
    }

    /**
     * @param  list<int>  $placementIds
     * @param  list<User>  $users
     */
    private function resetPlacementChildren(array $placementIds, array $users): void
    {
        $journalIds = Journal::whereIn('placement_id', $placementIds)->pluck('id')->all();
        $assessmentIds = Assessment::whereIn('placement_id', $placementIds)->pluck('id')->all();
        $documentIds = Document::whereIn('placement_id', $placementIds)->pluck('id')->all();

        JournalComment::whereIn('journal_id', $journalIds)->delete();
        AttendanceCorrection::whereIn('placement_id', $placementIds)->delete();
        Leave::whereIn('placement_id', $placementIds)->delete();
        Journal::whereIn('placement_id', $placementIds)->delete();
        JournalTarget::whereIn('placement_id', $placementIds)->delete();
        AssessmentAudit::whereIn('assessment_id', $assessmentIds)->delete();
        Assessment::whereIn('placement_id', $placementIds)->delete();
        DocumentAudit::whereIn('document_id', $documentIds)->delete();

        Document::whereIn('id', $documentIds)->get()->each(function (Document $doc): void {
            Storage::disk('local')->delete($doc->file_path);
            $doc->delete();
        });

        Attendance::whereIn('placement_id', $placementIds)->delete();

        foreach ($users as $user) {
            $user->notifications()->delete();
        }
    }

    /** @return list<string> */
    private function seedLeaves(Placement $placement, User $teacher, int $idx, bool $isCompleted): array
    {
        $leaveDates = [];

        if ($isCompleted) {
            $d = $placement->start_date->copy()->addDays(14);
            while ($d->isWeekend()) {
                $d = $d->addDay();
            }
            $dateStr = $d->toDateString();
            Leave::create([
                'placement_id' => $placement->id,
                'type' => LeaveType::Sakit,
                'start_date' => $dateStr,
                'end_date' => $dateStr,
                'reason' => 'Demam ringan dan istirahat sesuai saran dokter.',
                'status' => ApprovalStatus::Disetujui,
                'decided_by' => $teacher->id,
                'decided_at' => $d->copy()->setTime(9, 15),
                'decision_note' => 'Disetujui, harap jaga kesehatan.',
            ]);
            $leaveDates[] = $dateStr;

            return $leaveDates;
        }

        if ($idx % 3 === 0) {
            $d = Carbon::parse('2026-11-18', 'Asia/Jakarta');
            Leave::create([
                'placement_id' => $placement->id,
                'type' => LeaveType::Sakit,
                'start_date' => $d->toDateString(),
                'end_date' => $d->toDateString(),
                'reason' => 'Sakit flu dan demam.',
                'status' => ApprovalStatus::Disetujui,
                'decided_by' => $teacher->id,
                'decided_at' => $d->copy()->setTime(8, 30),
                'decision_note' => 'Disetujui oleh guru pembimbing.',
            ]);
            $leaveDates[] = $d->toDateString();
        }

        if ($idx === 6) {
            // Izin aktif minggu berjalan (pending review)
            Leave::create([
                'placement_id' => $placement->id,
                'type' => LeaveType::Izin,
                'start_date' => '2026-12-07',
                'end_date' => '2026-12-07',
                'reason' => 'Mengurus perpanjangan KTP dan administrasi sekolah.',
                'status' => ApprovalStatus::Diajukan,
            ]);
        }

        if ($idx === 8) {
            Leave::create([
                'placement_id' => $placement->id,
                'type' => LeaveType::Izin,
                'start_date' => '2026-11-26',
                'end_date' => '2026-11-26',
                'reason' => 'Acara keluarga di luar jam darurat.',
                'status' => ApprovalStatus::Ditolak,
                'decided_by' => $teacher->id,
                'decided_at' => Carbon::parse('2026-11-25 14:00:00', 'Asia/Jakarta'),
                'decision_note' => 'Pengajuan mendadak tanpa surat pengantar orang tua.',
            ]);
        }

        return $leaveDates;
    }

    /** @param list<string> $leaveDates */
    private function seedAttendancesAndCorrections(
        Placement $placement,
        Place $place,
        User $teacher,
        int $idx,
        bool $isCompleted,
        array $leaveDates,
    ): void {
        $start = $isCompleted
            ? $placement->start_date->copy()
            : Carbon::parse('2026-11-02', 'Asia/Jakarta');
        $end = $isCompleted
            ? $placement->start_date->copy()->addDays(27)
            : Carbon::parse('2026-12-04', 'Asia/Jakarta');

        $day = $start->copy();
        $step = 0;

        while ($day->lte($end)) {
            if ($day->isWeekend() || in_array($day->toDateString(), $leaveDates, true)) {
                $day = $day->addDay();

                continue;
            }

            $step++;
            $selector = ($step + $idx) % 20;

            $status = 'hadir';
            $checkInHour = 6;
            $checkInMin = 48 + (($step + $idx) % 22);
            if ($checkInMin >= 60) {
                $checkInHour = 7;
                $checkInMin -= 60;
            }
            $distance = 8 + (($step * 7 + $idx) % 42);
            $accuracy = 6 + (($step * 3) % 18);

            if (! $isCompleted && $selector === 5) {
                $status = 'terlambat';
                $checkInHour = 7;
                $checkInMin = 22 + ($idx % 20);
            } elseif (! $isCompleted && $selector === 12) {
                $status = 'luar_radius';
                $distance = 195 + ($idx * 10);
            } elseif (! $isCompleted && $selector === 17) {
                $status = 'perlu_koreksi';
                $accuracy = 185 + ($idx * 12);
            }

            $checkInAt = $day->copy()->setTime($checkInHour, $checkInMin, 15);
            $checkOutAt = $day->copy()->setTime(15, 5 + ($step % 25), 10);

            $attendance = Attendance::create([
                'placement_id' => $placement->id,
                'date' => $day->toDateString(),
                'check_in_at' => $checkInAt,
                'check_in_lat' => (float) $place->latitude + 0.0001,
                'check_in_lng' => (float) $place->longitude + 0.0001,
                'check_in_distance' => $distance,
                'check_in_accuracy' => $accuracy,
                'check_in_status' => $status,
                'check_out_at' => $checkOutAt,
                'check_out_lat' => (float) $place->latitude + 0.0001,
                'check_out_lng' => (float) $place->longitude + 0.0001,
                'check_out_distance' => 14,
                'check_out_accuracy' => 10,
                'source' => 'gps',
            ]);

            if ($status === 'luar_radius') {
                AttendanceCorrection::create([
                    'placement_id' => $placement->id,
                    'attendance_id' => $attendance->id,
                    'date' => $day->toDateString(),
                    'reason' => 'Titik GPS bergeser saat berada di area gedung bagian belakang.',
                    'status' => ApprovalStatus::Disetujui,
                    'decided_by' => $teacher->id,
                    'decided_at' => $day->copy()->setTime(16, 10),
                    'decision_note' => 'Dikonfirmasi oleh pembimbing lapangan hadir di lokasi.',
                ]);
            } elseif ($status === 'perlu_koreksi') {
                AttendanceCorrection::create([
                    'placement_id' => $placement->id,
                    'attendance_id' => $attendance->id,
                    'date' => $day->toDateString(),
                    'reason' => 'Sinyal GPS kurang stabil di ruang server sehingga akurasi rendah.',
                    'status' => $idx % 2 === 0 ? ApprovalStatus::Diajukan : ApprovalStatus::Ditolak,
                    'decided_by' => $idx % 2 === 0 ? null : $teacher->id,
                    'decided_at' => $idx % 2 === 0 ? null : $day->copy()->setTime(16, 30),
                    'decision_note' => $idx % 2 === 0 ? null : 'Mohon ulangi presensi di area lobby sesuai arahan.',
                ]);
            }

            $day = $day->addDay();
        }
    }

    /** @param list<string> $leaveDates */
    private function seedJournalsAndComments(
        Placement $placement,
        string $majorCode,
        User $teacher,
        User $supervisor,
        int $idx,
        bool $isCompleted,
        array $leaveDates,
    ): void {
        $activities = $this->activitiesForMajor($majorCode);
        $start = $isCompleted
            ? $placement->start_date->copy()
            : Carbon::parse('2026-11-02', 'Asia/Jakarta');
        $end = $isCompleted
            ? $placement->start_date->copy()->addDays(27)
            : Carbon::parse('2026-12-04', 'Asia/Jakarta');

        $day = $start->copy();
        $step = 0;

        while ($day->lte($end)) {
            if ($day->isWeekend() || in_array($day->toDateString(), $leaveDates, true)) {
                $day = $day->addDay();

                continue;
            }

            // Sisakan beberapa hari tanpa jurnal pada siswa aktif supaya terlihat realistis.
            if (! $isCompleted && ($step + $idx) % 6 === 4) {
                $step++;
                $day = $day->addDay();

                continue;
            }

            [$title, $description] = $activities[$step % count($activities)];

            $status = JournalStatus::Divalidasi;
            $reviewNote = null;
            $reviewer = $teacher;
            $reviewedAt = $day->copy()->addDay()->setTime(10, 0);

            if (! $isCompleted) {
                if ($day->gte(Carbon::parse('2026-12-02', 'Asia/Jakarta'))) {
                    $status = JournalStatus::Menunggu;
                    $reviewer = null;
                    $reviewedAt = null;
                } elseif (($step + $idx) % 9 === 3) {
                    $status = JournalStatus::Ditolak;
                    $reviewNote = 'Mohon lengkapi detail langkah kerja dan hasil yang dicapai.';
                }
            }

            $journal = Journal::create([
                'placement_id' => $placement->id,
                'date' => $day->toDateString(),
                'title' => $title,
                'description' => $description,
                'status' => $status,
                'review_note' => $reviewNote,
                'reviewed_by' => $reviewer?->id,
                'reviewed_at' => $reviewedAt,
            ]);

            if ($step % 4 === 0) {
                JournalComment::create([
                    'journal_id' => $journal->id,
                    'user_id' => $supervisor->id,
                    'body' => 'Pekerjaan sudah rapi dan sesuai SOP divisi. Pertahankan ketelitiannya.',
                ]);
            } elseif ($status === JournalStatus::Ditolak) {
                JournalComment::create([
                    'journal_id' => $journal->id,
                    'user_id' => $teacher->id,
                    'body' => 'Silakan perbaiki uraian teknisnya sebelum dikirim ulang.',
                ]);
            }

            $step++;
            $day = $day->addDay();
        }
    }

    private function seedAssessments(
        Placement $placement,
        User $teacher,
        User $supervisor,
        int $idx,
        bool $isCompleted,
    ): void {
        if ($isCompleted) {
            $fieldScore = 84 + (($idx * 3) % 11);
            $schoolScore = 82 + (($idx * 4) % 11);

            $field = Assessment::create([
                'placement_id' => $placement->id,
                'component' => AssessmentComponent::Lapangan,
                'name' => AssessmentComponent::Lapangan->defaultName(),
                'weight' => AssessmentComponent::Lapangan->defaultWeight(),
                'score' => $fieldScore,
                'status' => AssessmentStatus::Final,
                'finalized_at' => $placement->end_date->copy()->setTime(14, 0),
            ]);
            AssessmentAudit::create([
                'assessment_id' => $field->id,
                'user_id' => $supervisor->id,
                'action' => 'created',
                'old_score' => null,
                'new_score' => $fieldScore,
                'old_status' => null,
                'new_status' => AssessmentStatus::Draft->value,
            ]);
            AssessmentAudit::create([
                'assessment_id' => $field->id,
                'user_id' => $supervisor->id,
                'action' => 'finalized',
                'old_score' => $fieldScore,
                'new_score' => $fieldScore,
                'old_status' => AssessmentStatus::Draft->value,
                'new_status' => AssessmentStatus::Final->value,
            ]);

            $school = Assessment::create([
                'placement_id' => $placement->id,
                'component' => AssessmentComponent::Sekolah,
                'name' => AssessmentComponent::Sekolah->defaultName(),
                'weight' => AssessmentComponent::Sekolah->defaultWeight(),
                'score' => $schoolScore,
                'status' => AssessmentStatus::Final,
                'finalized_at' => $placement->end_date->copy()->setTime(15, 30),
            ]);
            AssessmentAudit::create([
                'assessment_id' => $school->id,
                'user_id' => $teacher->id,
                'action' => 'created',
                'old_score' => null,
                'new_score' => $schoolScore,
                'old_status' => null,
                'new_status' => AssessmentStatus::Draft->value,
            ]);
            AssessmentAudit::create([
                'assessment_id' => $school->id,
                'user_id' => $teacher->id,
                'action' => 'finalized',
                'old_score' => $schoolScore,
                'new_score' => $schoolScore,
                'old_status' => AssessmentStatus::Draft->value,
                'new_status' => AssessmentStatus::Final->value,
            ]);

            return;
        }

        // Placement aktif: sebagian nilai draft sudah mulai diisi oleh pembimbing lapangan
        $hasDraftScore = $idx % 2 === 0;
        $fieldScore = $hasDraftScore ? 80 + ($idx % 10) : null;

        $field = Assessment::create([
            'placement_id' => $placement->id,
            'component' => AssessmentComponent::Lapangan,
            'name' => AssessmentComponent::Lapangan->defaultName(),
            'weight' => AssessmentComponent::Lapangan->defaultWeight(),
            'score' => $fieldScore,
            'status' => AssessmentStatus::Draft,
            'finalized_at' => null,
        ]);

        if ($fieldScore !== null) {
            AssessmentAudit::create([
                'assessment_id' => $field->id,
                'user_id' => $supervisor->id,
                'action' => 'updated',
                'old_score' => null,
                'new_score' => $fieldScore,
                'old_status' => AssessmentStatus::Draft->value,
                'new_status' => AssessmentStatus::Draft->value,
            ]);
        }

        Assessment::create([
            'placement_id' => $placement->id,
            'component' => AssessmentComponent::Sekolah,
            'name' => AssessmentComponent::Sekolah->defaultName(),
            'weight' => AssessmentComponent::Sekolah->defaultWeight(),
            'score' => null,
            'status' => AssessmentStatus::Draft,
            'finalized_at' => null,
        ]);
    }

    /**
     * @param  list<User>  $teachers
     * @param  array<string, User>  $supervisors
     * @param  list<array{placement: Placement, spec: array<string, mixed>, user: User, place: Place, teacher: User, supervisor: User}>  $placements
     */
    private function seedNotifications(User $admin, array $teachers, array $supervisors, array $placements): void
    {
        Notifier::send(
            $admin,
            'placement_submitted',
            'Pengajuan PKL Baru Menunggu Persetujuan',
            'Tiara Anggraini dan Galih Prakoso mengajukan penempatan PKL periode Januari–April 2027.',
            '/placements',
            'sim_admin_pending_placements',
        );

        foreach ($teachers as $i => $teacher) {
            Notifier::send(
                $teacher,
                'journal_submitted',
                'Jurnal baru menunggu validasi',
                'Ada entri jurnal terbaru dari siswa bimbingan yang perlu divalidasi.',
                '/journals/review',
                "sim_teacher_journal_{$i}",
            );
            Notifier::send(
                $teacher,
                'correction_submitted',
                'Pengajuan koreksi absensi baru',
                'Terdapat pengajuan koreksi presensi GPS yang membutuhkan persetujuan Anda.',
                '/attendance/review',
                "sim_teacher_correction_{$i}",
            );
        }

        foreach ($supervisors as $placeName => $supervisor) {
            Notifier::send(
                $supervisor,
                'placement_assigned',
                'Penugasan bimbingan PKL baru',
                "Anda ditugaskan membimbing peserta PKL di {$placeName}.",
                '/monitoring',
                'sim_sup_assess_'.md5($placeName),
            );
        }

        foreach ($placements as $item) {
            $status = $item['spec']['status'];
            $user = $item['user'];
            $placeName = $item['place']->name;

            if ($status === PlacementStatus::Aktif) {
                Notifier::send(
                    $user,
                    'placement_approved',
                    'Penempatan PKL disetujui',
                    "Penempatan PKL Anda di {$placeName} telah aktif. Jangan lupa presensi dan isi jurnal harian.",
                    '/my-placement',
                    "sim_student_active_{$user->id}",
                );
            } elseif ($status === PlacementStatus::Selesai) {
                Notifier::send(
                    $user,
                    'document_issued',
                    'Sertifikat PKL terbit',
                    "Dokumen Surat Keterangan Selesai dan Sertifikat PKL dari {$placeName} telah diterbitkan.",
                    '/my-placement',
                    "sim_student_cert_{$user->id}",
                );
            }
        }
    }

    /** @return list<array{0: string, 1: string}> */
    private function activitiesForMajor(string $majorCode): array
    {
        return match ($majorCode) {
            'TKJ' => [
                ['Konfigurasi Mikrotik & VLAN Kantor', 'Melakukan konfigurasi segmentasi VLAN untuk ruang kerja lantai 2 dan pengujian konektivitas.'],
                ['Crimping Kabel UTP & Troubleshooting LAN', 'Membuat kabel patch cord Cat6 dan memeriksa koneksi port switch yang mengalami packet loss.'],
                ['Pemeliharaan Server & Backup Harian', 'Melakukan pengecekan suhu rack server serta menjalankan backup rutin database operasional.'],
                ['Instalasi Access Point Wi-Fi Divisi', 'Memasang dan mengatur SSID serta pembatasan bandwidth untuk jaringan tamu kantor.'],
                ['Pengecekan Perangkat Workstation', 'Melakukan pembersihan hardware PC, update antivirus, dan instalasi driver printer jaringan.'],
            ],
            'RPL' => [
                ['Pengembangan Endpoint REST API Modul Stok', 'Membuat endpoint CRUD data inventaris barang beserta validasi input menggunakan Laravel.'],
                ['Perbaikan Bug Tampilan Tabel Responsif', 'Memperbaiki layout komponen tabel pada layar mobile agar tidak terpotong saat scroll horizontal.'],
                ['Integrasi Halaman Dashboard & Filter Tanggal', 'Menambahkan filter rentang tanggal dan pagination pada halaman laporan transaksi internal.'],
                ['Penulisan Unit Test & Code Review', 'Membuat skenario pengujian otomatis untuk modul autentikasi dan meninjau PR bersama mentor.'],
                ['Optimasi Query Laporan Bulanan', 'Menambahkan eager loading untuk menghilangkan N+1 query pada halaman rekapitulasi data.'],
            ],
            'AKL' => [
                ['Pencatatan Bukti Kas Masuk dan Keluar', 'Menginput transaksi kas harian ke sistem pembukuan dan mencocokkan nomor voucher fisik.'],
                ['Rekonsiliasi Mutasi Rekening Bank', 'Membandingkan catatan buku besar dengan rekening koran perusahaan untuk periode berjalan.'],
                ['Verifikasi Faktur Pajak & Invoice Vendor', 'Memeriksa kelengkapan dokumen tagihan supplier sebelum diajukan untuk pembayaran.'],
                ['Penyusunan Rekapitulasi Petty Cash', 'Menyusun laporan penggunaan dana kas kecil mingguan beserta lampiran struk belanja.'],
                ['Pengarsipan Dokumen Keuangan Bulanan', 'Mengelompokkan dokumen kuitansi, nota kredit, dan jurnal penyesuaian ke dalam ordner.'],
            ],
            default => [
                ['Desain Konten Feed & Story Instagram', 'Membuat 3 variasi desain promosi kampanye mingguan sesuai pedoman warna brand klien.'],
                ['Editing Foto Produk Katalog', 'Melakukan color grading dan retouching foto produk untuk kebutuhan marketplace perusahaan.'],
                ['Pembuatan Layout Banner & Poster Event', 'Menyusun desain cetak ukuran X-banner dan memastikan resolusi siap cetak 300 DPI.'],
                ['Pembuatan Motion Graphic Pendek', 'Menyunting video reels berdurasi 30 detik beserta teks animasi untuk publikasi sosial media.'],
                ['Revisi Aset Visual & Mockup Kemasan', 'Menyesuaikan tipografi dan tata letak label kemasan berdasarkan masukan tim kreatif.'],
            ],
        };
    }
}
