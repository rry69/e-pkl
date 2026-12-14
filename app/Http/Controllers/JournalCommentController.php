<?php

namespace App\Http\Controllers;

use App\Http\Requests\Journals\StoreJournalCommentRequest;
use App\Models\Journal;
use App\Models\JournalAudit;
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

        // Only the supervisor of this placement can comment.
        $canComment = $user->hasRole('pembimbing_lapangan') && $placement->supervisor_id === $user->id;

        abort_unless($canComment, 403, 'Hanya pembimbing lapangan penempatan ini yang dapat memberikan komentar.');

        // Guard against an accidental double submit of the same comment.
        $duplicate = JournalComment::where('journal_id', $journal->id)
            ->where('user_id', $user->id)
            ->where('body', $request->input('body'))
            ->where('created_at', '>=', now()->subSeconds(10))
            ->exists();

        if ($duplicate) {
            return back()->with('success', 'Komentar berhasil ditambahkan.');
        }

        $comment = JournalComment::create([
            'journal_id' => $journal->id,
            'user_id' => $user->id,
            'body' => $request->input('body'),
        ]);

        JournalAudit::create([
            'journal_id' => $journal->id,
            'user_id' => $user->id,
            'action' => 'commented',
            'note' => $comment->body,
        ]);

        $placement->loadMissing('student.user');
        $dateLabel = $journal->date->translatedFormat('d M Y');
        Notifier::sendMany(
            [$placement->student->user],
            'journal_commented',
            'Komentar baru pada jurnal',
            "{$user->name} mengomentari jurnal tanggal {$dateLabel}.",
            "/journals?highlight={$journal->id}",
            "journal-commented:{$comment->id}",
            $journal->id,
            $user,
        );

        return back()->with('success', 'Komentar berhasil ditambahkan.');
    }

    public function update(StoreJournalCommentRequest $request, Journal $journal, JournalComment $comment): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null, 403);
        abort_unless($comment->journal_id === $journal->id, 404);

        $placement = $journal->placement;
        ArchiveGuard::ensureOpen($placement);

        // Only the comment's own author (the supervisor of this placement) may edit it.
        $canEdit = $user->hasRole('pembimbing_lapangan')
            && $placement->supervisor_id === $user->id
            && $comment->user_id === $user->id;

        abort_unless($canEdit, 403, 'Hanya penulis komentar dari penempatan ini yang dapat mengubah komentar.');

        $comment->update(['body' => $request->input('body')]);

        JournalAudit::create([
            'journal_id' => $journal->id,
            'user_id' => $user->id,
            'action' => 'comment_edited',
            'note' => $request->input('body'),
        ]);

        return back()->with('success', 'Komentar berhasil diubah.');
    }
}
