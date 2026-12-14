<?php

namespace App\Support;

use App\Enums\ApprovalStatus;
use App\Enums\AttendanceStatus;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Leave;
use App\Models\Placement;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * Pemisahan dua tanggung jawab:
 * 1) Memvalidasi dan memutuskan pengajuan (koreksi/izin).
 * 2) Menerapkan efek keputusan ke data absensi secara terkontrol.
 *
 * Keduanya berjalan dalam satu transaksi DB: bila penerapan efek absensi
 * gagal, exception me-rollback seluruh transaksi sehingga status pengajuan
 * tidak pernah berubah menjadi "disetujui" tanpa absensi yang benar-benar
 * terbarui. Notifikasi sengaja tetap di controller setelah transaksi commit.
 */
final class AttendanceRequestService
{
    public static function approveCorrection(User $decider, AttendanceCorrection $correction, ?string $decisionNote): AttendanceCorrection
    {
        return DB::transaction(function () use ($decider, $correction, $decisionNote): AttendanceCorrection {
            $locked = AttendanceCorrection::whereKey($correction->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== ApprovalStatus::Diajukan) {
                abort(422, 'Pengajuan koreksi ini sudah diputuskan sebelumnya.');
            }

            // Serialize all decisions for this placement so conflict re-checks are atomic.
            Placement::whereKey($locked->placement_id)->lockForUpdate()->firstOrFail();
            ArchiveGuard::ensureOpen($locked->placement);

            $overlappingLeave = Leave::where('placement_id', $locked->placement_id)
                ->whereIn('status', [ApprovalStatus::Diajukan, ApprovalStatus::Disetujui])
                ->whereDate('start_date', '<=', $locked->date->toDateString())
                ->whereDate('end_date', '>=', $locked->date->toDateString())
                ->exists();

            if ($overlappingLeave) {
                throw ValidationException::withMessages([
                    'date' => 'Terdapat pengajuan izin/sakit pada tanggal tersebut.',
                ]);
            }

            // Efek absensi diterapkan dan diverifikasi SEBELUM pengajuan ditandai
            // disetujui. Bila gagal, exception me-rollback transaksi: pengajuan
            // tetap "diajukan" dan absensi tidak berubah sebagian.
            self::applyApprovedCorrection($locked);

            $locked->update([
                'status' => ApprovalStatus::Disetujui,
                'decided_by' => $decider->id,
                'decided_at' => now(),
                'decision_note' => $decisionNote,
            ]);

            return $locked;
        });
    }

    public static function rejectCorrection(User $decider, AttendanceCorrection $correction, ?string $decisionNote): AttendanceCorrection
    {
        return DB::transaction(function () use ($decider, $correction, $decisionNote): AttendanceCorrection {
            $locked = AttendanceCorrection::whereKey($correction->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== ApprovalStatus::Diajukan) {
                abort(422, 'Pengajuan koreksi ini sudah diputuskan sebelumnya.');
            }

            ArchiveGuard::ensureOpen($locked->placement);

            // Penolakan tidak mengubah data absensi apa pun.
            $locked->update([
                'status' => ApprovalStatus::Ditolak,
                'decided_by' => $decider->id,
                'decided_at' => now(),
                'decision_note' => $decisionNote,
            ]);

            return $locked;
        });
    }

    public static function approveLeave(User $decider, Leave $leave, ?string $decisionNote): Leave
    {
        return DB::transaction(function () use ($decider, $leave, $decisionNote): Leave {
            $locked = Leave::whereKey($leave->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== ApprovalStatus::Diajukan) {
                abort(422, 'Pengajuan izin ini sudah diputuskan sebelumnya.');
            }

            // Serialize all decisions for this placement so conflict re-checks below are atomic.
            Placement::whereKey($locked->placement_id)->lockForUpdate()->firstOrFail();
            ArchiveGuard::ensureOpen($locked->placement);

            // Check if attendance exists in range
            $attendanceExists = Attendance::where('placement_id', $locked->placement_id)
                ->whereDate('date', '>=', $locked->start_date->toDateString())
                ->whereDate('date', '<=', $locked->end_date->toDateString())
                ->exists();

            if ($attendanceExists) {
                throw ValidationException::withMessages([
                    'attendance' => 'Terdapat data absensi pada rentang tanggal izin ini. Izin tidak dapat disetujui.',
                ]);
            }

            // Check overlapping other approved or pending leaves
            $overlappingApproved = Leave::where('placement_id', $locked->placement_id)
                ->where('id', '!=', $locked->id)
                ->whereIn('status', [ApprovalStatus::Disetujui, ApprovalStatus::Diajukan])
                ->whereDate('start_date', '<=', $locked->end_date->toDateString())
                ->whereDate('end_date', '>=', $locked->start_date->toDateString())
                ->exists();

            if ($overlappingApproved) {
                throw ValidationException::withMessages([
                    'start_date' => 'Terdapat izin lain yang bertabrakan pada rentang tanggal tersebut.',
                ]);
            }

            // Check overlapping running corrections
            $overlappingCorrection = AttendanceCorrection::where('placement_id', $locked->placement_id)
                ->where('status', ApprovalStatus::Diajukan)
                ->whereDate('date', '>=', $locked->start_date->toDateString())
                ->whereDate('date', '<=', $locked->end_date->toDateString())
                ->exists();

            if ($overlappingCorrection) {
                throw ValidationException::withMessages([
                    'date' => 'Terdapat pengajuan koreksi yang sedang berjalan pada rentang tanggal tersebut.',
                ]);
            }

            // Efek izin tidak menulis baris absensi: status harian Izin/Sakit
            // diturunkan dari baris izin yang disetujui ini (AttendanceDay::resolve).
            // Menandai menjadi disetujui di transaksi yang sama adalah penerapannya.
            $locked->update([
                'status' => ApprovalStatus::Disetujui,
                'decided_by' => $decider->id,
                'decided_at' => now(),
                'decision_note' => $decisionNote,
            ]);

            return $locked;
        });
    }

    public static function rejectLeave(User $decider, Leave $leave, ?string $decisionNote): Leave
    {
        return DB::transaction(function () use ($decider, $leave, $decisionNote): Leave {
            $locked = Leave::whereKey($leave->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== ApprovalStatus::Diajukan) {
                throw ValidationException::withMessages([
                    'status' => 'Pengajuan izin ini sudah diputuskan sebelumnya.',
                ]);
            }

            ArchiveGuard::ensureOpen($locked->placement);

            // Penolakan tidak mengubah data absensi apa pun.
            $locked->update([
                'status' => ApprovalStatus::Ditolak,
                'decided_by' => $decider->id,
                'decided_at' => now(),
                'decision_note' => $decisionNote,
            ]);

            return $locked;
        });
    }

    /**
     * Satu-satunya jalur perubahan data absensi akibat koreksi yang disetujui.
     * Memakai ulang baris absensi yang ada (atau membuat baru), lalu memverifikasi
     * hasil akhirnya benar-benar Hadir dari koreksi sebelum method ini kembali.
     * Kegagalan di sini melempar exception dan me-rollback transaksi keputusan.
     */
    private static function applyApprovedCorrection(AttendanceCorrection $correction): Attendance
    {
        $attendance = Attendance::where('placement_id', $correction->placement_id)
            ->whereDate('date', $correction->date)
            ->lockForUpdate()
            ->first();

        if ($attendance) {
            $attendance->update([
                'check_in_status' => AttendanceStatus::Hadir,
                'source' => 'correction',
            ]);
        } else {
            $attendance = Attendance::create([
                'placement_id' => $correction->placement_id,
                'date' => $correction->date,
                'check_in_status' => AttendanceStatus::Hadir,
                'source' => 'correction',
            ]);
        }

        $verified = Attendance::whereKey($attendance->id)->first();
        if ($verified?->check_in_status !== AttendanceStatus::Hadir || $verified->source !== 'correction') {
            throw new RuntimeException('Perubahan data absensi dari koreksi yang disetujui gagal diterapkan.');
        }

        return $verified;
    }
}
