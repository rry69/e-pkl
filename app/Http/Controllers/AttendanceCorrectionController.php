<?php

namespace App\Http\Controllers;

use App\Enums\ApprovalStatus;
use App\Enums\AttendanceStatus;
use App\Http\Requests\Attendance\DecideCorrectionRequest;
use App\Http\Requests\Attendance\StoreCorrectionRequest;
use App\Models\Attendance;
use App\Models\AttendanceCorrection;
use App\Models\Leave;
use App\Models\Placement;
use App\Models\User;
use App\Support\ArchiveGuard;
use App\Support\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class AttendanceCorrectionController extends Controller
{
    public function store(StoreCorrectionRequest $request): RedirectResponse
    {
        $student = $request->user()?->student;
        abort_unless($student !== null, 403, 'Profil siswa tidak ditemukan.');

        $placement = $student->placements()
            ->where('status', 'aktif')
            ->latest()
            ->first();

        abort_unless($placement !== null, 403, 'Tidak ada penempatan aktif.');
        ArchiveGuard::ensureOpen($placement);

        $date = Carbon::parse($request->input('date'), 'Asia/Jakarta')->toDateString();
        $today = Carbon::today('Asia/Jakarta')->toDateString();

        // Date in placement period and not future
        if ($date < $placement->start_date->toDateString() || $date > $placement->end_date->toDateString() || $date > $today) {
            throw ValidationException::withMessages([
                'date' => 'Tanggal koreksi harus berada dalam periode penempatan dan tidak boleh di masa depan.',
            ]);
        }

        // Check running correction on this date
        $existingCorrection = $placement->corrections()
            ->whereDate('date', $date)
            ->where('status', ApprovalStatus::Diajukan)
            ->exists();

        if ($existingCorrection) {
            throw ValidationException::withMessages([
                'date' => 'Sudah ada pengajuan koreksi yang sedang diproses untuk tanggal tersebut.',
            ]);
        }

        // Check running/approved leave on this date
        $overlappingLeave = $placement->leaves()
            ->whereIn('status', [ApprovalStatus::Diajukan, ApprovalStatus::Disetujui])
            ->whereDate('start_date', '<=', $date)
            ->whereDate('end_date', '>=', $date)
            ->exists();

        if ($overlappingLeave) {
            throw ValidationException::withMessages([
                'date' => 'Terdapat pengajuan izin/sakit pada tanggal tersebut.',
            ]);
        }

        // Check existing attendance: only allowed if no attendance or status luar_radius / perlu_koreksi
        $attendance = $placement->attendances()
            ->whereDate('date', $date)
            ->first();

        if ($attendance && in_array($attendance->check_in_status, [AttendanceStatus::Hadir, AttendanceStatus::Terlambat], true)) {
            throw ValidationException::withMessages([
                'date' => 'Koreksi hanya dapat diajukan untuk hari tanpa absensi, luar radius, atau perlu koreksi.',
            ]);
        }

        $attachmentPath = null;
        if ($request->hasFile('attachment')) {
            $attachmentPath = $request->file('attachment')->store('corrections', 'local');
        }

        $correction = AttendanceCorrection::create([
            'placement_id' => $placement->id,
            'attendance_id' => $attendance?->id,
            'date' => $date,
            'reason' => $request->input('reason'),
            'attachment_path' => $attachmentPath,
            'status' => ApprovalStatus::Diajukan,
        ]);

        $dateLabel = Carbon::parse($date)->translatedFormat('d M Y');
        $recipients = array_filter([$placement->teacher, $placement->supervisor]);
        if ($recipients === []) {
            $recipients = User::permission('placements.manage')->where('is_active', true)->get()->all();
        }
        Notifier::sendMany(
            $recipients,
            'correction_submitted',
            'Pengajuan koreksi absensi baru',
            "{$student->name} mengajukan koreksi absensi tanggal {$dateLabel}.",
            '/attendance/review',
            "correction-submitted:{$correction->id}",
            $correction->id,
            $request->user(),
        );

        return back()->with('success', 'Pengajuan koreksi absensi berhasil dikirim.');
    }

    public function approve(DecideCorrectionRequest $request, AttendanceCorrection $correction): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);
        $this->authorizeDecide($user, $correction->placement);
        ArchiveGuard::ensureOpen($correction->placement);

        DB::transaction(function () use ($correction, $user, $request) {
            $locked = AttendanceCorrection::where('id', $correction->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== ApprovalStatus::Diajukan) {
                abort(422, 'Pengajuan koreksi ini sudah diputuskan sebelumnya.');
            }

            $locked->update([
                'status' => ApprovalStatus::Disetujui,
                'decided_by' => $user->id,
                'decided_at' => now(),
                'decision_note' => $request->input('decision_note'),
            ]);

            // updateOrCreate attendance row to Hadir, source = correction, keeping existing check_in_at/check_out_at if any
            $att = Attendance::where('placement_id', $locked->placement_id)
                ->whereDate('date', $locked->date)
                ->first();

            if ($att) {
                $att->update([
                    'check_in_status' => AttendanceStatus::Hadir,
                    'source' => 'correction',
                ]);
            } else {
                Attendance::create([
                    'placement_id' => $locked->placement_id,
                    'date' => $locked->date,
                    'check_in_status' => AttendanceStatus::Hadir,
                    'source' => 'correction',
                ]);
            }
        });

        $student = $correction->placement->student;
        $studentUser = $student->user;
        $dateLabel = $correction->date->translatedFormat('d M Y');
        Notifier::send(
            $studentUser,
            'correction_approved',
            'Koreksi absensi disetujui',
            "Pengajuan koreksi absensi tanggal {$dateLabel} telah disetujui.",
            '/attendance',
            "correction-decided:{$correction->id}:approved",
            $correction->id,
        );
        Notifier::sendMany(
            [$correction->placement->supervisor],
            'correction_approved',
            'Koreksi absensi disetujui',
            "{$student->name} — koreksi absensi tanggal {$dateLabel} telah disetujui.",
            '/attendance/review',
            "correction-decided:{$correction->id}:approved",
            $correction->id,
            $user,
        );

        return back()->with('success', 'Koreksi absensi telah disetujui.');
    }

    public function reject(DecideCorrectionRequest $request, AttendanceCorrection $correction): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);
        $this->authorizeDecide($user, $correction->placement);
        ArchiveGuard::ensureOpen($correction->placement);

        DB::transaction(function () use ($correction, $user, $request) {
            $locked = AttendanceCorrection::where('id', $correction->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== ApprovalStatus::Diajukan) {
                abort(422, 'Pengajuan koreksi ini sudah diputuskan sebelumnya.');
            }

            $locked->update([
                'status' => ApprovalStatus::Ditolak,
                'decided_by' => $user->id,
                'decided_at' => now(),
                'decision_note' => $request->input('decision_note'),
            ]);
        });

        $student = $correction->placement->student;
        $studentUser = $student->user;
        $dateLabel = $correction->date->translatedFormat('d M Y');
        $note = $request->input('decision_note') ? " Catatan: {$request->input('decision_note')}" : '';
        Notifier::send(
            $studentUser,
            'correction_rejected',
            'Koreksi absensi ditolak',
            "Pengajuan koreksi absensi tanggal {$dateLabel} ditolak.{$note}",
            '/attendance',
            "correction-decided:{$correction->id}:rejected",
            $correction->id,
        );
        Notifier::sendMany(
            [$correction->placement->supervisor],
            'correction_rejected',
            'Koreksi absensi ditolak',
            "{$student->name} — koreksi absensi tanggal {$dateLabel} ditolak.{$note}",
            '/attendance/review',
            "correction-decided:{$correction->id}:rejected",
            $correction->id,
            $user,
        );

        return back()->with('success', 'Koreksi absensi telah ditolak.');
    }

    public function attachment(Request $request, AttendanceCorrection $correction): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);

        $this->authorizeViewAttachment($user, $correction->placement);

        if (! $correction->attachment_path || ! Storage::disk('local')->exists($correction->attachment_path)) {
            abort(404, 'File lampiran tidak ditemukan.');
        }

        return Storage::disk('local')->response($correction->attachment_path);
    }

    private function authorizeDecide(User $user, Placement $placement): void
    {
        if ($user->can('placements.manage')) {
            return;
        }

        if ($user->hasRole('guru') && $placement->teacher_id === $user->id) {
            return;
        }

        abort(403, 'Anda tidak berwenang memutuskan pengajuan untuk penempatan ini.');
    }

    private function authorizeViewAttachment(User $user, Placement $placement): void
    {
        if ($user->can('placements.manage')) {
            return;
        }

        if ($placement->student->user_id === $user->id) {
            return;
        }

        if ($placement->teacher_id === $user->id || $placement->supervisor_id === $user->id) {
            return;
        }

        abort(403, 'Tidak memiliki akses ke lampiran ini.');
    }
}
