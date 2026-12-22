<?php

namespace App\Http\Controllers;

use App\Enums\ApprovalStatus;
use App\Http\Requests\Attendance\DecideLeaveRequest;
use App\Http\Requests\Attendance\StoreLeaveRequest;
use App\Models\AttendanceAttachmentUpload;
use App\Models\Leave;
use App\Models\Placement;
use App\Models\User;
use App\Support\ArchiveGuard;
use App\Support\AttendanceRequestService;
use App\Support\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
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

        $uploadId = $request->filled('attachment_uploads.0')
            ? (int) $request->input('attachment_uploads.0')
            : null;
        $attachmentPath = AttendanceAttachmentUpload::consume($uploadId, $student->user_id, 'leaves');
        if ($attachmentPath === null && $request->hasFile('attachment')) {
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

        // Validasi konflik rentang dan keputusan berjalan atomik di service.
        $decided = AttendanceRequestService::approveLeave($user, $leave, $request->input('decision_note'));

        $student = $decided->placement->student;
        $studentUser = $student->user;
        $startLabel = $decided->start_date->translatedFormat('d M Y');
        $endLabel = $decided->end_date->translatedFormat('d M Y');
        $range = $decided->start_date->isSameDay($decided->end_date) ? $startLabel : "{$startLabel} - {$endLabel}";
        Notifier::send(
            $studentUser,
            'leave_approved',
            'Pengajuan izin/sakit disetujui',
            "Pengajuan izin/sakit untuk {$range} telah disetujui.",
            '/attendance',
            "leave-decided:{$decided->id}:approved",
            $decided->id,
        );
        Notifier::sendMany(
            [$decided->placement->supervisor],
            'leave_approved',
            'Pengajuan izin/sakit disetujui',
            "{$student->name} — izin/sakit untuk {$range} telah disetujui.",
            '/attendance/review',
            "leave-decided:{$decided->id}:approved",
            $decided->id,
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

        $decided = AttendanceRequestService::rejectLeave($user, $leave, $request->input('decision_note'));

        $student = $decided->placement->student;
        $studentUser = $student->user;
        $startLabel = $decided->start_date->translatedFormat('d M Y');
        $endLabel = $decided->end_date->translatedFormat('d M Y');
        $range = $decided->start_date->isSameDay($decided->end_date) ? $startLabel : "{$startLabel} - {$endLabel}";
        $note = $request->input('decision_note') ? " Catatan: {$request->input('decision_note')}" : '';
        Notifier::send(
            $studentUser,
            'leave_rejected',
            'Pengajuan izin/sakit ditolak',
            "Pengajuan izin/sakit untuk {$range} ditolak.{$note}",
            '/attendance',
            "leave-decided:{$decided->id}:rejected",
            $decided->id,
        );
        Notifier::sendMany(
            [$decided->placement->supervisor],
            'leave_rejected',
            'Pengajuan izin/sakit ditolak',
            "{$student->name} — izin/sakit untuk {$range} ditolak.{$note}",
            '/attendance/review',
            "leave-decided:{$decided->id}:rejected",
            $decided->id,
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

    private function canDecideSubmission(User $user, Placement $placement): bool
    {
        return $placement->canBeDecidedBy($user);
    }

    private function canViewSubmission(User $user, Placement $placement): bool
    {
        return $user->can('placements.manage')
            || $placement->student->user_id === $user->id
            || $placement->teacher_id === $user->id
            || $placement->supervisor_id === $user->id;
    }

    private function authorizeDecide(User $user, Placement $placement): void
    {
        abort_unless($this->canDecideSubmission($user, $placement), 403, 'Anda tidak berwenang memutuskan pengajuan untuk penempatan ini.');
    }

    private function authorizeViewAttachment(User $user, Placement $placement): void
    {
        abort_unless($this->canViewSubmission($user, $placement), 403, 'Tidak memiliki akses ke lampiran ini.');
    }
}
