<?php

namespace App\Http\Controllers;

use App\Http\Requests\Journals\UploadJournalPhotoRequest;
use App\Models\JournalPhotoUpload;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

final class JournalPhotoController extends Controller
{
    public function store(UploadJournalPhotoRequest $request): JsonResponse
    {
        $this->pruneStaleUploads();

        $file = $request->file('photo');
        $path = $file->store('journals/tmp', 'local');

        $upload = JournalPhotoUpload::create([
            'user_id' => $request->user()->id,
            'path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'mime_type' => $file->getMimeType() ?? 'application/octet-stream',
            'size' => (int) $file->getSize(),
        ]);

        return response()->json([
            'id' => $upload->id,
            'name' => $upload->original_name,
            'size' => $upload->size,
        ], 201);
    }

    public function destroy(Request $request, JournalPhotoUpload $journalPhotoUpload): JsonResponse
    {
        abort_unless($journalPhotoUpload->user_id === $request->user()?->id, 403);

        if ($journalPhotoUpload->path && Storage::disk('local')->exists($journalPhotoUpload->path)) {
            Storage::disk('local')->delete($journalPhotoUpload->path);
        }

        $journalPhotoUpload->delete();

        return response()->json(['deleted' => true]);
    }

    private function pruneStaleUploads(): void
    {
        JournalPhotoUpload::query()
            ->where('created_at', '<', now()->subDay())
            ->orderBy('id')
            ->limit(50)
            ->get()
            ->each(function (JournalPhotoUpload $upload): void {
                if ($upload->path && Storage::disk('local')->exists($upload->path)) {
                    Storage::disk('local')->delete($upload->path);
                }

                $upload->delete();
            });
    }
}
