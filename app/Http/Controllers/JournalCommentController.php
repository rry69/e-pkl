<?php

namespace App\Http\Controllers;

use App\Http\Requests\Journals\StoreJournalCommentRequest;
use App\Models\Journal;
use App\Models\JournalComment;
use App\Support\ArchiveGuard;
use App\Support\Notifier;
use Illuminate\Http\RedirectResponse;

final class JournalCommentController extends Controller
{
    public function store(StoreJournalCommentRequest $request, Journal $journal): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);

        $placement = $journal->placement;
        ArchiveGuard::ensureOpen($placement);

        // Only admin or the supervisor of this placement can comment
        $canComment = $user->can('placements.manage')
            || ($user->hasRole('pembimbing_lapangan') && $placement->supervisor_id === $user->id);

        abort_unless($canComment, 403, 'Hanya pembimbing lapangan penempatan ini atau admin yang dapat memberikan komentar.');

        $comment = JournalComment::create([
            'journal_id' => $journal->id,
            'user_id' => $user->id,
            'body' => $request->input('body'),
        ]);

        $placement->loadMissing('student.user');
        $dateLabel = $journal->date->translatedFormat('d M Y');
        Notifier::sendMany(
            [$placement->student->user],
            'journal_commented',
            'Komentar baru pada jurnal',
            "{$user->name} mengomentari jurnal tanggal {$dateLabel}.",
            '/journals',
            "journal-commented:{$comment->id}",
            $journal->id,
            $user,
        );

        return back()->with('success', 'Komentar berhasil ditambahkan.');
    }
}
