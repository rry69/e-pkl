<?php

namespace App\Http\Controllers;

use App\Http\Requests\Attendance\UploadAttendanceAttachmentRequest;
use App\Models\AttendanceAttachmentUpload;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

final class AttendanceAttachmentController extends Controller
{
    public function store(UploadAttendanceAttachmentRequest $request): JsonResponse
    {
        $this->pruneStaleUploads();

        $file = $request->file('attachment');
        $path = $file->store('attendance/tmp', 'local');

        $upload = AttendanceAttachmentUpload::create([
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

    public function destroy(Request $request, AttendanceAttachmentUpload $attendanceAttachmentUpload): JsonResponse
    {
        abort_unless($attendanceAttachmentUpload->user_id === $request->user()?->id, 403);

        if ($attendanceAttachmentUpload->path && Storage::disk('local')->exists($attendanceAttachmentUpload->path)) {
            Storage::disk('local')->delete($attendanceAttachmentUpload->path);
        }

        $attendanceAttachmentUpload->delete();

        return response()->json(['deleted' => true]);
    }

    private function pruneStaleUploads(): void
    {
        AttendanceAttachmentUpload::query()
            ->where('created_at', '<', now()->subDay())
            ->orderBy('id')
            ->limit(50)
            ->get()
            ->each(function (AttendanceAttachmentUpload $upload): void {
                if ($upload->path && Storage::disk('local')->exists($upload->path)) {
                    Storage::disk('local')->delete($upload->path);
                }

                $upload->delete();
            });
    }
}
