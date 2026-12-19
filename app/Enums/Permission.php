<?php

namespace App\Enums;

enum Permission: string
{
    case DashboardViewAll = 'dashboard.view_all';
    case DashboardViewAssigned = 'dashboard.view_assigned';
    case DashboardViewOwn = 'dashboard.view_own';

    case UsersView = 'users.view';
    case UsersManage = 'users.manage';

    case RolesView = 'roles.view';
    case RolesManage = 'roles.manage';

    case SecurityTwoFactor = 'security.two_factor';

    case AcademicYearsView = 'academic_years.view';
    case AcademicYearsManage = 'academic_years.manage';

    case StudentsView = 'students.view';
    case StudentsManage = 'students.manage';

    case ClassesView = 'classes.view';
    case ClassesManage = 'classes.manage';
    case MajorsView = 'majors.view';
    case MajorsManage = 'majors.manage';

    case PlacesView = 'places.view';
    case PlacesManage = 'places.manage';

    case PlacementsApply = 'placements.apply';
    case PlacementsView = 'placements.view';
    case PlacementsApprove = 'placements.approve';
    case PlacementsManage = 'placements.manage';

    case AttendanceCheck = 'attendance.check';
    case AttendanceView = 'attendance.view';
    case AttendanceDecide = 'attendance.decide';

    case JournalsWrite = 'journals.write';
    case JournalsReview = 'journals.review';
    case JournalsComment = 'journals.comment';

    case MonitoringView = 'monitoring.view';

    case SettingsManage = 'settings.manage';

    case ExportsView = 'exports.view';

    case ReportsView = 'reports.view';

    case JournalTargetsManage = 'journal_targets.manage';

    case AssessmentsManage = 'assessments.manage';
    case AssessmentsField = 'assessments.field';
    case AssessmentsSchool = 'assessments.school';

    case DocumentsView = 'documents.view';
    case DocumentsManage = 'documents.manage';

    case AuditLogsView = 'audit_logs.view';

    public function label(): string
    {
        return match ($this) {
            self::DashboardViewAll => 'Lihat dashboard seluruh sekolah',
            self::DashboardViewAssigned => 'Lihat dashboard binaan',
            self::DashboardViewOwn => 'Lihat dashboard pribadi',
            self::UsersView => 'Lihat pengguna',
            self::UsersManage => 'Kelola pengguna',
            self::RolesView => 'Lihat peran',
            self::RolesManage => 'Kelola peran dan hak akses',
            self::SecurityTwoFactor => 'Kelola 2FA dan passkey',
            self::AcademicYearsView => 'Lihat tahun ajaran',
            self::AcademicYearsManage => 'Kelola tahun ajaran',
            self::StudentsView => 'Lihat data peserta',
            self::StudentsManage => 'Kelola data peserta',
            self::ClassesView => 'Lihat master kelas',
            self::ClassesManage => 'Kelola master kelas',
            self::MajorsView => 'Lihat master jurusan',
            self::MajorsManage => 'Kelola master jurusan',
            self::PlacesView => 'Lihat tempat magang',
            self::PlacesManage => 'Kelola tempat magang',
            self::PlacementsApply => 'Ajukan penempatan',
            self::PlacementsView => 'Lihat penempatan',
            self::PlacementsApprove => 'Setujui penempatan',
            self::PlacementsManage => 'Kelola penempatan',
            self::AttendanceCheck => 'Check-in dan ajukan absensi',
            self::AttendanceView => 'Lihat review absensi',
            self::AttendanceDecide => 'Putuskan izin dan koreksi',
            self::JournalsWrite => 'Tulis jurnal sendiri',
            self::JournalsReview => 'Validasi jurnal binaan',
            self::JournalsComment => 'Komentari jurnal binaan',
            self::MonitoringView => 'Lihat monitoring kehadiran',
            self::SettingsManage => 'Kelola pengaturan operasional',
            self::ExportsView => 'Ekspor rekap absensi dan jurnal',
            self::ReportsView => 'Lihat laporan lanjutan dan arsip tahunan',
            self::JournalTargetsManage => 'Kelola target jurnal penempatan',
            self::AssessmentsManage => 'Kelola seluruh penilaian PKL',
            self::AssessmentsField => 'Beri nilai komponen lapangan',
            self::AssessmentsSchool => 'Beri nilai komponen sekolah',
            self::DocumentsView => 'Lihat dan unduh dokumen PKL',
            self::DocumentsManage => 'Terbitkan dokumen PKL',
            self::AuditLogsView => 'Lihat log aktivitas sistem',
        };
    }

    public function group(): string
    {
        return match ($this) {
            self::DashboardViewAll,
            self::DashboardViewAssigned,
            self::DashboardViewOwn => 'Dashboard',
            self::UsersView,
            self::UsersManage => 'Pengguna',
            self::RolesView,
            self::RolesManage => 'Peran & Hak Akses',
            self::SecurityTwoFactor,
            self::AuditLogsView => 'Keamanan',
            self::AcademicYearsView,
            self::AcademicYearsManage => 'Tahun Ajaran',
            self::StudentsView,
            self::StudentsManage => 'Peserta',
            self::ClassesView,
            self::ClassesManage,
            self::MajorsView,
            self::MajorsManage => 'Data Master',
            self::PlacesView,
            self::PlacesManage => 'Tempat Magang',
            self::PlacementsApply,
            self::PlacementsView,
            self::PlacementsApprove,
            self::PlacementsManage => 'Penempatan',
            self::AttendanceCheck,
            self::AttendanceView,
            self::AttendanceDecide => 'Absensi',
            self::JournalsWrite,
            self::JournalsReview,
            self::JournalsComment => 'Jurnal',
            self::MonitoringView => 'Monitoring',
            self::SettingsManage => 'Pengaturan',
            self::ExportsView,
            self::ReportsView => 'Ekspor & Laporan',
            self::JournalTargetsManage => 'Jurnal',
            self::AssessmentsManage,
            self::AssessmentsField,
            self::AssessmentsSchool => 'Penilaian',
            self::DocumentsView,
            self::DocumentsManage => 'Dokumen PKL',
        };
    }

    /**
     * Grouped catalog used by the role permission matrix.
     *
     * @return array<string, list<array{value: string, label: string}>>
     */
    public static function grouped(): array
    {
        $groups = [];

        foreach (self::cases() as $permission) {
            $groups[$permission->group()][] = [
                'value' => $permission->value,
                'label' => $permission->label(),
            ];
        }

        return $groups;
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }
}
