<?php

namespace App\Http\Controllers;

use App\Enums\ApprovalStatus;
use App\Http\Requests\Attendance\DecideLeaveRequest;
use App\Http\Requests\Attendance\StoreLeaveRequest;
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

final class LeaveController extends Controller
{
    public function store(StoreLeaveRequest $request): RedirectResponse
    {
        $student = $request->user()?->student;
        abort_unless($student !== null, 403, 'Profil siswa tidak ditemukan.');

        $placement = $student->placements()
            ->where('status', 'aktif')
            ->latest()
            ->first();

        abort_unless($placement !== null, 403, 'Tidak ada penempatan aktif.');
        ArchiveGuard::ensureOpen($placement);

        $startDate = Carbon::parse($request->input('start_date'), 'Asia/Jakarta')->startOfDay();
        $endDate = Carbon::parse($request->input('end_date'), 'Asia/Jakarta')->startOfDay();
        $today = Carbon::today('Asia/Jakarta');

        $maxBackdateDays = (int) config('pkl.max_leave_backdate_days', 7);
        $minAllowedDate = $today->copy()->subDays($maxBackdateDays);

        $maxLeaveDays = (int) config('pkl.max_leave_days', 30);
        $diffDays = $startDate->diffInDays($endDate) + 1;
        if ($diffDays > $maxLeaveDays) {
            throw ValidationException::withMessages([
                'end_date' => "Rentang izin maksimal {$maxLeaveDays} hari.",
            ]);
        }

        if ($startDate->lt($minAllowedDate)) {
            throw ValidationException::withMessages([
                'start_date' => "Pengajuan izin tidak boleh mundur lebih dari {$maxBackdateDays} hari.",
            ]);
        }

        // Period check
        if ($startDate->toDateString() < $placement->start_date->toDateString()
            || $endDate->toDateString() > $placement->end_date->toDateString()) {
            throw ValidationException::withMessages([
                'start_date' => 'Rentang izin harus berada di dalam periode penempatan.',
            ]);
        }

        // Overlapping leave (diajukan or disetujui)
        $overlapLeave = $placement->leaves()
            ->whereIn('status', [ApprovalStatus::Diajukan, ApprovalStatus::Disetujui])
            ->whereDate('start_date', '<=', $endDate->toDateString())
            ->whereDate('end_date', '>=', $startDate->toDateString())
            ->exists();

        if ($overlapLeave) {
            throw ValidationException::withMessages([
                'start_date' => 'Terdapat pengajuan izin/sakit lain yang bertabrakan pada rentang tanggal tersebut.',
            ]);
        }

        // Overlapping running correction
        $overlapCorrection = $placement->corrections()
            ->where('status', ApprovalStatus::Diajukan)
            ->whereDate('date', '>=', $startDate->toDateString())
            ->whereDate('date', '<=', $endDate->toDateString())
            ->exists();

        if ($overlapCorrection) {
            throw ValidationException::withMessages([
                'start_date' => 'Terdapat pengajuan koreksi absensi yang sedang berjalan pada rentang tanggal tersebut.',
            ]);
        }

        $attachmentPath = null;
        if ($request->hasFile('attachment')) {
            $attachmentPath = $request->file('attachment')->store('leaves', 'local');
        }

        $leave = Leave::create([
            'placement_id' => $placement->id,
            'type' => $request->input('type'),
            'start_date' => $startDate->toDateString(),
            'end_date' => $endDate->toDateString(),
            'reason' => $request->input('reason'),
            'attachment_path' => $attachmentPath,
            'status' => ApprovalStatus::Diajukan,
        ]);

        $startLabel = $startDate->translatedFormat('d M Y');
        $endLabel = $endDate->translatedFormat('d M Y');
        $range = $startDate->isSameDay($endDate) ? $startLabel : "{$startLabel} - {$endLabel}";
        $recipients = array_filter([$placement->teacher, $placement->supervisor]);
        if ($recipients === []) {
            $recipients = User::permission('placements.manage')->where('is_active', true)->get()->all();
        }
        Notifier::sendMany(
            $recipients,
            'leave_submitted',
            'Pengajuan izin/sakit baru',
            "{$student->name} mengajukan izin/sakit untuk {$range}.",
            '/attendance/review',
            "leave-submitted:{$leave->id}",
            $leave->id,
            $request->user(),
        );

        return back()->with('success', 'Pengajuan izin/sakit berhasil dikirim.');
    }

    public function approve(DecideLeaveRequest $request, Leave $leave): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);
        $this->authorizeDecide($user, $leave->placement);
        ArchiveGuard::ensureOpen($leave->placement);

        DB::transaction(function () use ($leave, $user, $request) {
            $locked = Leave::where('id', $leave->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== ApprovalStatus::Diajukan) {
                abort(422, 'Pengajuan izin ini sudah diputuskan sebelumnya.');
            }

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

            $locked->update([
                'status' => ApprovalStatus::Disetujui,
                'decided_by' => $user->id,
                'decided_at' => now(),
                'decision_note' => $request->input('decision_note'),
            ]);
        });

        $student = $leave->placement->student;
        $studentUser = $student->user;
        $startLabel = $leave->start_date->translatedFormat('d M Y');
        $endLabel = $leave->end_date->translatedFormat('d M Y');
        $range = $leave->start_date->isSameDay($leave->end_date) ? $startLabel : "{$startLabel} - {$endLabel}";
        Notifier::send(
            $studentUser,
            'leave_approved',
            'Pengajuan izin/sakit disetujui',
            "Pengajuan izin/sakit untuk {$range} telah disetujui.",
            '/attendance',
            "leave-decided:{$leave->id}:approved",
            $leave->id,
        );
        Notifier::sendMany(
            [$leave->placement->supervisor],
            'leave_approved',
            'Pengajuan izin/sakit disetujui',
            "{$student->name} — izin/sakit untuk {$range} telah disetujui.",
            '/attendance/review',
            "leave-decided:{$leave->id}:approved",
            $leave->id,
            $user,
        );

        return back()->with('success', 'Pengajuan izin/sakit telah disetujui.');
    }

    public function reject(DecideLeaveRequest $request, Leave $leave): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);
        $this->authorizeDecide($user, $leave->placement);
        ArchiveGuard::ensureOpen($leave->placement);

        DB::transaction(function () use ($leave, $user, $request) {
            $locked = Leave::where('id', $leave->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== ApprovalStatus::Diajukan) {
                throw ValidationException::withMessages([
                    'status' => 'Pengajuan izin ini sudah diputuskan sebelumnya.',
                ]);
            }

            $locked->update([
                'status' => ApprovalStatus::Ditolak,
                'decided_by' => $user->id,
                'decided_at' => now(),
                'decision_note' => $request->input('decision_note'),
            ]);
        });

        $student = $leave->placement->student;
        $studentUser = $student->user;
        $startLabel = $leave->start_date->translatedFormat('d M Y');
        $endLabel = $leave->end_date->translatedFormat('d M Y');
        $range = $leave->start_date->isSameDay($leave->end_date) ? $startLabel : "{$startLabel} - {$endLabel}";
        $note = $request->input('decision_note') ? " Catatan: {$request->input('decision_note')}" : '';
        Notifier::send(
            $studentUser,
            'leave_rejected',
            'Pengajuan izin/sakit ditolak',
            "Pengajuan izin/sakit untuk {$range} ditolak.{$note}",
            '/attendance',
            "leave-decided:{$leave->id}:rejected",
            $leave->id,
        );
        Notifier::sendMany(
            [$leave->placement->supervisor],
            'leave_rejected',
            'Pengajuan izin/sakit ditolak',
            "{$student->name} — izin/sakit untuk {$range} ditolak.{$note}",
            '/attendance/review',
            "leave-decided:{$leave->id}:rejected",
            $leave->id,
            $user,
        );

        return back()->with('success', 'Pengajuan izin/sakit telah ditolak.');
    }

    public function attachment(Request $request, Leave $leave): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);

        $this->authorizeViewAttachment($user, $leave->placement);

        if (! $leave->attachment_path || ! Storage::disk('local')->exists($leave->attachment_path)) {
            abort(404, 'File lampiran tidak ditemukan.');
        }

        return Storage::disk('local')->response($leave->attachment_path);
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
