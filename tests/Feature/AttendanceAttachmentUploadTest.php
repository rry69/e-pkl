<?php

namespace Tests\Feature;

use App\Models\AttendanceAttachmentUpload;
use App\Models\AttendanceCorrection;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AttendanceAttachmentUploadTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_peserta_uploads_attachment_to_temporary_storage(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $user = $placement->student->user;

        $response = $this->actingAs($user)->post('/attendance/attachments', [
            'attachment' => UploadedFile::fake()->create('surat-dokter.pdf', 10, 'application/pdf'),
        ]);

        $response->assertCreated()->assertJsonStructure(['id', 'name', 'size']);

        $upload = AttendanceAttachmentUpload::findOrFail($response->json('id'));
        $this->assertSame($user->id, $upload->user_id);
        $this->assertSame('surat-dokter.pdf', $upload->original_name);
        $this->assertStringStartsWith('attendance/tmp/', $upload->path);
        Storage::disk('local')->assertExists($upload->path);
    }

    public function test_upload_rejects_invalid_file_type(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();

        $this->actingAs($placement->student->user)->post('/attendance/attachments', [
            'attachment' => UploadedFile::fake()->create('catatan.txt', 10, 'text/plain'),
        ])->assertSessionHasErrors('attachment');

        $this->assertDatabaseCount('attendance_attachment_uploads', 0);
    }

    public function test_peserta_deletes_own_temporary_upload_only(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $user = $placement->student->user;
        $uploadId = $this->upload($user, 'bukti.jpg');
        $upload = AttendanceAttachmentUpload::findOrFail($uploadId);

        $other = $this->makePlacement()->student->user;
        $this->actingAs($other)->delete("/attendance/attachments/{$uploadId}")->assertForbidden();
        $this->assertDatabaseHas('attendance_attachment_uploads', ['id' => $uploadId]);

        $this->actingAs($user)->delete("/attendance/attachments/{$uploadId}")->assertOk();
        $this->assertDatabaseMissing('attendance_attachment_uploads', ['id' => $uploadId]);
        Storage::disk('local')->assertMissing($upload->path);
    }

    public function test_correction_consumes_uploaded_attachment(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $user = $placement->student->user;
        $uploadId = $this->upload($user, 'bukti.pdf');
        $tempPath = AttendanceAttachmentUpload::findOrFail($uploadId)->path;

        $this->actingAs($user)->post('/attendance/corrections', [
            'date' => today()->toDateString(),
            'reason' => 'GPS tidak akurat.',
            'attachment_uploads' => [$uploadId],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $correction = AttendanceCorrection::where('placement_id', $placement->id)->firstOrFail();
        $this->assertNotNull($correction->attachment_path);
        $this->assertStringStartsWith('corrections/', $correction->attachment_path);
        Storage::disk('local')->assertExists($correction->attachment_path);
        Storage::disk('local')->assertMissing($tempPath);
        $this->assertDatabaseCount('attendance_attachment_uploads', 0);
    }

    public function test_leave_consumes_uploaded_attachment(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $user = $placement->student->user;
        $uploadId = $this->upload($user, 'surat.png');
        $tempPath = AttendanceAttachmentUpload::findOrFail($uploadId)->path;

        $this->actingAs($user)->post('/leaves', [
            'type' => 'izin',
            'start_date' => today()->toDateString(),
            'end_date' => today()->toDateString(),
            'reason' => 'Keperluan keluarga.',
            'attachment_uploads' => [$uploadId],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $leave = Leave::where('placement_id', $placement->id)->firstOrFail();
        $this->assertNotNull($leave->attachment_path);
        $this->assertStringStartsWith('leaves/', $leave->attachment_path);
        Storage::disk('local')->assertExists($leave->attachment_path);
        Storage::disk('local')->assertMissing($tempPath);
        $this->assertDatabaseCount('attendance_attachment_uploads', 0);
    }

    public function test_submission_rejects_another_users_upload(): void
    {
        Storage::fake('local');
        $owner = $this->makePlacement();
        $other = $this->makePlacement();
        $uploadId = $this->upload($owner->student->user, 'milik.pdf');

        $this->actingAs($other->student->user)->post('/attendance/corrections', [
            'date' => today()->toDateString(),
            'reason' => 'Ambil lampiran orang.',
            'attachment_uploads' => [$uploadId],
        ])->assertSessionHasErrors('attachment_uploads.0');

        $this->assertDatabaseCount('attendance_corrections', 0);
        $this->assertDatabaseHas('attendance_attachment_uploads', ['id' => $uploadId]);
    }

    public function test_legacy_attachment_file_is_still_supported(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();

        $this->actingAs($placement->student->user)->post('/attendance/corrections', [
            'date' => today()->toDateString(),
            'reason' => 'GPS tidak akurat.',
            'attachment' => UploadedFile::fake()->create('bukti.pdf', 10, 'application/pdf'),
        ])->assertRedirect()->assertSessionHasNoErrors();

        $correction = AttendanceCorrection::where('placement_id', $placement->id)->firstOrFail();
        $this->assertNotNull($correction->attachment_path);
        $this->assertStringStartsWith('corrections/', $correction->attachment_path);
        Storage::disk('local')->assertExists($correction->attachment_path);
    }

    private function upload(User $user, string $name): int
    {
        $file = str_ends_with(strtolower($name), '.pdf')
            ? UploadedFile::fake()->create($name, 10, 'application/pdf')
            : UploadedFile::fake()->image($name);

        return (int) $this->actingAs($user)->post('/attendance/attachments', [
            'attachment' => $file,
        ])->assertCreated()->json('id');
    }

    /** @param array<string, mixed> $overrides */
    private function makePlacement(array $overrides = []): Placement
    {
        $student = Student::factory()->create();
        $student->user->assignRole('peserta');
        $place = Place::factory()->create();
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');

        return $student->placements()->create([
            'place_id' => $place->id,
            'academic_year_id' => $student->academic_year_id,
            'teacher_id' => $teacher->id,
            'supervisor_id' => $supervisor->id,
            'status' => 'aktif',
            'start_date' => today()->subDays(10)->toDateString(),
            'end_date' => today()->addDays(10)->toDateString(),
            ...$overrides,
        ]);
    }
}
