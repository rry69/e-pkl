<?php

namespace Tests\Feature;

use App\Models\Journal;
use App\Models\JournalPhotoUpload;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class JournalPhotoUploadTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_peserta_uploads_photo_to_temporary_storage(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $user = $placement->student->user;

        $response = $this->actingAs($user)->post('/journals/photos', [
            'photo' => UploadedFile::fake()->image('kegiatan.jpg'),
        ]);

        $response->assertCreated()->assertJsonStructure(['id', 'name', 'size']);

        $upload = JournalPhotoUpload::findOrFail($response->json('id'));
        $this->assertSame($user->id, $upload->user_id);
        $this->assertSame('kegiatan.jpg', $upload->original_name);
        $this->assertStringStartsWith('journals/tmp/', $upload->path);
        Storage::disk('local')->assertExists($upload->path);
    }

    public function test_upload_rejects_invalid_file_type(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();

        $this->actingAs($placement->student->user)->post('/journals/photos', [
            'photo' => UploadedFile::fake()->create('dokumen.pdf', 10, 'application/pdf'),
        ])->assertSessionHasErrors('photo');

        $this->assertDatabaseCount('journal_photo_uploads', 0);
    }

    public function test_peserta_deletes_own_temporary_upload_only(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $user = $placement->student->user;
        $uploadId = $this->actingAs($user)->post('/journals/photos', [
            'photo' => UploadedFile::fake()->image('hapus.png'),
        ])->json('id');
        $upload = JournalPhotoUpload::findOrFail($uploadId);

        $other = User::factory()->create();
        $other->assignRole('peserta');
        $this->actingAs($other)->delete("/journals/photos/{$uploadId}")->assertForbidden();
        $this->assertDatabaseHas('journal_photo_uploads', ['id' => $uploadId]);

        $this->actingAs($user)->delete("/journals/photos/{$uploadId}")->assertOk();
        $this->assertDatabaseMissing('journal_photo_uploads', ['id' => $uploadId]);
        Storage::disk('local')->assertMissing($upload->path);
    }

    public function test_journal_store_consumes_uploaded_photos_in_order(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $user = $placement->student->user;
        $firstId = $this->upload($user, 'satu.jpg');
        $secondId = $this->upload($user, 'dua.png');
        $firstPath = JournalPhotoUpload::findOrFail($firstId)->path;
        $secondPath = JournalPhotoUpload::findOrFail($secondId)->path;

        $this->actingAs($user)->post('/journals', [
            'date' => today()->toDateString(),
            'title' => 'Dengan foto',
            'description' => 'Kegiatan dengan dokumentasi.',
            'photo_uploads' => [$firstId, $secondId],
        ])->assertRedirect();

        $journal = Journal::where('placement_id', $placement->id)->firstOrFail();
        $this->assertCount(2, $journal->photos);
        $this->assertStringStartsWith('journals/', $journal->photos[0]);
        $this->assertStringNotContainsString('/tmp/', $journal->photos[0]);
        $this->assertStringEndsWith('.jpg', $journal->photos[0]);
        $this->assertStringEndsWith('.png', $journal->photos[1]);
        Storage::disk('local')->assertExists($journal->photos[0]);
        Storage::disk('local')->assertExists($journal->photos[1]);
        Storage::disk('local')->assertMissing($firstPath);
        Storage::disk('local')->assertMissing($secondPath);
        $this->assertDatabaseCount('journal_photo_uploads', 0);
    }

    public function test_journal_store_rejects_another_users_upload(): void
    {
        Storage::fake('local');
        $owner = $this->makePlacement();
        $other = $this->makePlacement();
        $uploadId = $this->upload($owner->student->user, 'milik.jpg');

        $this->actingAs($other->student->user)->post('/journals', [
            'date' => today()->toDateString(),
            'title' => 'Ambil foto orang',
            'description' => 'Seharusnya ditolak.',
            'photo_uploads' => [$uploadId],
        ])->assertSessionHasErrors('photo_uploads.0');

        $this->assertSame(0, Journal::count());
        $this->assertDatabaseHas('journal_photo_uploads', ['id' => $uploadId]);
    }

    private function upload(User $user, string $name): int
    {
        return (int) $this->actingAs($user)->post('/journals/photos', [
            'photo' => UploadedFile::fake()->image($name),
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
