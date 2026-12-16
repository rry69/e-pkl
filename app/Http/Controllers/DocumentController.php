<?php

namespace App\Http\Controllers;

use App\Enums\DocumentType;
use App\Enums\Permission as PermissionEnum;
use App\Enums\PlacementStatus;
use App\Models\Document;
use App\Models\DocumentAudit;
use App\Models\Placement;
use App\Support\DocumentService;
use App\Support\Notifier;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Enum;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class DocumentController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user !== null && $user->can(PermissionEnum::DocumentsView->value), 403);

        $canManage = $user->can(PermissionEnum::DocumentsManage->value);

        $placements = Placement::visibleTo($user)
            ->whereIn('status', [PlacementStatus::Aktif, PlacementStatus::Selesai])
            ->with([
                'student.classroom', 'student.major', 'student.user', 'place', 'academicYear',
                'documents' => fn ($query) => $query->orderByDesc('version'),
            ])
            ->orderByDesc('start_date')
            ->get();

        $rows = $placements->map(function (Placement $placement): array {
            $archived = $placement->academicYear?->isArchived() === true;
            $eligible = DocumentService::eligibility($placement);

            $documents = [];
            foreach (DocumentType::cases() as $type) {
                $documents[$type->value] = $placement->documents
                    ->where('type', $type)
                    ->map(fn (Document $document): array => [
                        'id' => $document->id,
                        'number' => $document->number,
                        'version' => $document->version,
                        'issued_at' => $document->issued_at->toDateTimeString(),
                    ])
                    ->values()
                    ->all();
            }

            return [
                'placement_id' => $placement->id,
                'student' => [
                    'name' => $placement->student->name,
                    'nisn' => $placement->student->nisn,
                    'classroom' => $placement->student->classroom->name,
                    'major' => $placement->student->major->name,
                    'avatar' => $placement->student->user?->profile_photo_path
                        ? Storage::disk('public')->url($placement->student->user->profile_photo_path)
                        : null,
                ],
                'place' => $placement->place->name,
                'academic_year' => $placement->academicYear?->name,
                'status' => $placement->status->value,
                'status_label' => $placement->status->label(),
                'archived' => $archived,
                'eligible' => collect($eligible)->map(fn (bool $ok): bool => $ok && ! $archived)->all(),
                'documents' => $documents,
            ];
        });

        return Inertia::render('documents/index', [
            'rows' => $rows,
            'canManage' => $canManage,
        ]);
    }

    public function issue(Request $request, Placement $placement): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user !== null && $user->can(PermissionEnum::DocumentsManage->value), 403);
        $this->ensureVisible($request, $placement);

        $data = $request->validate([
            'type' => ['required', new Enum(DocumentType::class)],
        ]);
        $type = DocumentType::from((string) $data['type']);

        $document = DocumentService::issue($placement, $type, $user);

        $placement->loadMissing('student.user');
        $reissue = $document->reissued_from_id !== null;
        $issuedDate = (string) ($document->snapshot['document']['issued_date'] ?? $document->issued_at->format('j F Y'));
        Notifier::sendMany(
            [$placement->student->user],
            'document_issued',
            $reissue ? "{$type->label()} terbit ulang" : "{$type->label()} terbit",
            $reissue
                ? "{$type->label()} versi {$document->version} ({$document->number}) telah diterbitkan ulang pada {$issuedDate}."
                : "{$type->label()} ({$document->number}) telah diterbitkan pada {$issuedDate}.",
            '/my-placement',
            "document-issued:{$document->id}",
            $document->id,
            $user,
        );

        return back()->with('success', "{$type->label()} {$document->number} diterbitkan.");
    }

    public function download(Request $request, Document $document): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user !== null && $user->can(PermissionEnum::DocumentsView->value), 403);
        $this->ensureVisible($request, $document->placement);
        abort_unless(Storage::disk('local')->exists($document->file_path), 404, 'File dokumen tidak ditemukan.');

        $actualHash = hash('sha256', (string) Storage::disk('local')->get($document->file_path));
        if (! hash_equals($document->file_hash, $actualHash)) {
            Log::warning('Integritas file dokumen gagal terverifikasi.', [
                'document_id' => $document->id,
                'user_id' => $user->id,
            ]);
            abort(409, 'File dokumen tidak valid. Hubungi admin untuk pemulihan file.');
        }

        DocumentAudit::create([
            'document_id' => $document->id,
            'user_id' => $user->id,
            'action' => 'downloaded',
        ]);

        $studentName = (string) ($document->snapshot['student']['name'] ?? $document->placement->student->name ?? 'peserta');
        $filename = Str::slug($document->type->label().'-'.$studentName.'-'.str_replace('/', '-', $document->number)).'.pdf';

        return Storage::disk('local')->download($document->file_path, $filename);
    }

    private function ensureVisible(Request $request, Placement $placement): void
    {
        $user = $request->user();
        abort_unless($user !== null, 403);

        $visible = Placement::visibleTo($user)->whereKey($placement->id)->exists();
        abort_unless($visible, 403);
    }
}
