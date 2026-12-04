<?php

namespace Tests\Feature;

use App\Enums\JournalStatus;
use App\Models\Journal;
use App\Models\JournalComment;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class JournalManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
    }

    public function test_journal_schema_casts_photos_and_relationships(): void
    {
        $this->assertTrue(Schema::hasTable('journals'));
        $this->assertTrue(Schema::hasColumns('journals', [
            'placement_id', 'date', 'title', 'description', 'photos', 'status',
            'review_note', 'reviewed_by', 'reviewed_at', 'created_at', 'updated_at',
        ]));
        $this->assertTrue(Schema::hasTable('journal_comments'));

        $journal = Journal::factory()->create([
            'photos' => ['journals/a.png'],
            'status' => JournalStatus::Divalidasi,
        ]);
        $comment = $journal->comments()->create(['body' => 'Kerja bagus.']);

        $fresh = $journal->fresh();
        $this->assertSame(['journals/a.png'], $fresh->photos);
        $this->assertSame(JournalStatus::Divalidasi, $fresh->status);
        $this->assertTrue($fresh->placement->is($journal->placement));
        $this->assertTrue($comment->journal->is($journal));
        $this->assertTrue($fresh->comments->contains($comment));
        $this->assertInstanceOf(JournalComment::class, $comment);
    }

    public function test_journal_peserta_can_create_two_entries_same_day_with_private_photo(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $user = $placement->student->user;
        $date = today()->toDateString();

        $this->actingAs($user)->post('/journals', [
            'date' => $date, 'title' => 'Pagi', 'description' => 'Membantu administrasi.',
        ])->assertRedirect();

        $this->actingAs($user)->post('/journals', [
            'date' => $date, 'title' => 'Siang', 'description' => 'Menyusun laporan.',
            'photos' => [UploadedFile::fake()->image('foto.jpg')],
        ])->assertRedirect();

        $this->assertSame(2, Journal::where('placement_id', $placement->id)->whereDate('date', $date)->count());
        $journal = Journal::where('placement_id', $placement->id)->where('title', 'Siang')->firstOrFail();
        $this->assertCount(1, $journal->photos);
        $this->assertMatchesRegularExpression('/^journals\/[A-Za-z0-9]+\.jpg$/', $journal->photos[0]);
        Storage::disk('local')->assertExists($journal->photos[0]);
    }

    public function test_journal_store_rejects_outside_period_and_future_date(): void
    {
        $placement = $this->makePlacement();
        $user = $placement->student->user;
        $payload = ['title' => 'Judul', 'description' => 'Deskripsi kegiatan.'];

        $this->actingAs($user)->post('/journals', [...$payload, 'date' => today()->addDay()->toDateString()])
            ->assertSessionHasErrors('date');
        $this->actingAs($user)->post('/journals', [...$payload, 'date' => today()->subDays(11)->toDateString()])
            ->assertSessionHasErrors('date');
        $this->assertSame(0, Journal::count());
    }

    public function test_journal_store_rejects_four_photos_wrong_format_and_oversized_file(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $user = $placement->student->user;
        $payload = ['date' => today()->toDateString(), 'title' => 'Judul', 'description' => 'Deskripsi kegiatan.'];

        $this->actingAs($user)->post('/journals', [...$payload, 'photos' => [
            UploadedFile::fake()->image('satu.jpg'),
            UploadedFile::fake()->image('dua.png'),
            UploadedFile::fake()->image('tiga.jpeg'),
            UploadedFile::fake()->image('empat.jpg'),
        ]])->assertSessionHasErrors('photos');

        $this->actingAs($user)->post('/journals', [...$payload, 'photos' => [
            UploadedFile::fake()->create('dokumen.pdf', 10, 'application/pdf'),
        ]])->assertSessionHasErrors('photos.0');

        $this->actingAs($user)->post('/journals', [...$payload, 'photos' => [
            UploadedFile::fake()->create('besar.jpg', 5121, 'image/jpeg'),
        ]])->assertSessionHasErrors('photos.0');

        $this->assertSame(0, Journal::count());
    }

    public function test_journal_update_rejects_photos_field_with_422(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);

        $this->actingAs($placement->student->user)->patchJson("/journals/{$journal->id}", [
            'date' => today()->toDateString(), 'title' => 'Diubah', 'description' => 'Deskripsi baru.',
            'photos' => ['journals/lama.jpg'],
        ])->assertStatus(422)->assertJsonValidationErrors('photos');
    }

    public function test_journal_rejected_entry_can_be_fixed_and_returns_to_menunggu(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);

        $this->actingAs($placement->teacher)->patch("/journals/{$journal->id}/reject", [
            'review_note' => 'Lengkapi deskripsi kegiatan.',
        ])->assertRedirect();
        $this->assertSame(JournalStatus::Ditolak, $journal->fresh()->status);

        $this->actingAs($placement->student->user)->patch("/journals/{$journal->id}", [
            'date' => today()->subDay()->toDateString(), 'title' => 'Perbaikan', 'description' => 'Deskripsi lengkap.',
        ])->assertRedirect();

        $fresh = $journal->fresh();
        $this->assertSame(JournalStatus::Menunggu, $fresh->status);
        $this->assertSame('Perbaikan', $fresh->title);
        $this->assertSame('Deskripsi lengkap.', $fresh->description);
        $this->assertNull($fresh->review_note);
        $this->assertNull($fresh->reviewed_by);
        $this->assertNull($fresh->reviewed_at);
    }

    public function test_journal_validated_entry_cannot_be_updated_or_deleted(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement, ['status' => JournalStatus::Divalidasi]);
        $user = $placement->student->user;

        $this->actingAs($user)->patch("/journals/{$journal->id}", [
            'date' => today()->toDateString(), 'title' => 'Ubah', 'description' => 'Deskripsi.',
        ])->assertStatus(422);
        $this->actingAs($user)->delete("/journals/{$journal->id}")->assertStatus(422);
        $this->assertDatabaseHas('journals', ['id' => $journal->id]);
    }

    public function test_journal_owner_can_delete_entry_and_its_photos(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement, ['photos' => ['journals/satu.jpg', 'journals/dua.jpg']]);
        Storage::disk('local')->put('journals/satu.jpg', 'a');
        Storage::disk('local')->put('journals/dua.jpg', 'b');

        $this->actingAs($placement->student->user)->delete("/journals/{$journal->id}")->assertRedirect();
        $this->assertDatabaseMissing('journals', ['id' => $journal->id]);
        Storage::disk('local')->assertMissing('journals/satu.jpg');
        Storage::disk('local')->assertMissing('journals/dua.jpg');
    }

    public function test_journal_guru_binaan_validates_but_other_guru_and_supervisor_cannot(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);
        $otherGuru = User::factory()->create();
        $otherGuru->assignRole('guru');

        $this->actingAs($placement->teacher)->patch("/journals/{$journal->id}/validate")->assertRedirect();
        $fresh = $journal->fresh();
        $this->assertSame(JournalStatus::Divalidasi, $fresh->status);
        $this->assertSame($placement->teacher_id, $fresh->reviewed_by);
        $this->assertNotNull($fresh->reviewed_at);

        $second = $this->makeJournal($placement);
        $this->actingAs($otherGuru)->patch("/journals/{$second->id}/validate")->assertForbidden();
        $this->actingAs($placement->supervisor)->patch("/journals/{$second->id}/validate")->assertForbidden();
        $this->assertSame(JournalStatus::Menunggu, $second->fresh()->status);
    }

    public function test_journal_reject_requires_note_sets_audit_and_only_from_menunggu(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);

        $this->actingAs($placement->teacher)->patchJson("/journals/{$journal->id}/reject", [])
            ->assertStatus(422)->assertJsonValidationErrors('review_note');

        $this->actingAs($placement->teacher)->patch("/journals/{$journal->id}/reject", [
            'review_note' => 'Foto kurang jelas.',
        ])->assertRedirect();
        $fresh = $journal->fresh();
        $this->assertSame(JournalStatus::Ditolak, $fresh->status);
        $this->assertSame('Foto kurang jelas.', $fresh->review_note);
        $this->assertSame($placement->teacher_id, $fresh->reviewed_by);
        $this->assertNotNull($fresh->reviewed_at);

        $validated = $this->makeJournal($placement, ['status' => JournalStatus::Divalidasi]);
        $this->actingAs($placement->teacher)->patch("/journals/{$validated->id}/reject", ['review_note' => 'Coba lagi.'])
            ->assertStatus(422);
    }

    public function test_journal_photo_is_private_and_index_must_exist(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement, ['photos' => ['journals/rahasia.jpg']]);
        Storage::disk('local')->put('journals/rahasia.jpg', 'isi foto');
        $url = "/journals/{$journal->id}/photos/0";

        $response = $this->actingAs($placement->student->user)->get($url)->assertOk();
        $this->assertStringContainsString('inline', (string) $response->headers->get('Content-Disposition'));
        $this->actingAs($placement->teacher)->get($url)->assertOk();
        $this->actingAs($placement->supervisor)->get($url)->assertOk();
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $this->actingAs($admin)->get($url)->assertOk();

        $outsider = User::factory()->create();
        $outsider->assignRole('peserta');
        $this->actingAs($outsider)->get($url)->assertForbidden();
        $this->actingAs($placement->student->user)->get("/journals/{$journal->id}/photos/2")->assertNotFound();
    }

    public function test_journal_index_is_read_only_for_selesai_placement(): void
    {
        $placement = $this->makePlacement(['status' => 'selesai']);
        $journal = $this->makeJournal($placement);
        $user = $placement->student->user;

        $this->actingAs($user)->get('/journals')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('journals/index')
            ->where('isReadOnly', true)
            ->where('placement.id', $placement->id)
            ->where('journals.data.0.id', $journal->id));

        $this->actingAs($user)->post('/journals', [
            'date' => today()->toDateString(), 'title' => 'Baru', 'description' => 'Deskripsi.',
        ])->assertForbidden();
        $this->actingAs($user)->patch("/journals/{$journal->id}", [
            'date' => today()->toDateString(), 'title' => 'Ubah', 'description' => 'Deskripsi.',
        ])->assertForbidden();
        $this->actingAs($user)->delete("/journals/{$journal->id}")->assertForbidden();
    }

    public function test_journal_index_shows_comments_read_only_without_attendance(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);
        $journal->comments()->create(['user_id' => $placement->supervisor_id, 'body' => 'Kerja bagus, lanjutkan.']);

        $this->assertSame(0, $placement->attendances()->count());
        $this->actingAs($placement->student->user)->get('/journals')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('canWrite', true)
                ->where('isReadOnly', false)
                ->where('journals.data.0.comments.0.body', 'Kerja bagus, lanjutkan.')
                ->where('journals.data.0.comments.0.commenter.name', $placement->supervisor->name));
    }

    public function test_journal_review_index_filters_and_permissions(): void
    {
        $placement = $this->makePlacement();
        $target = $this->makeJournal($placement, ['title' => 'Target', 'date' => today()->toDateString()]);
        $target->comments()->create(['user_id' => $placement->supervisor_id, 'body' => 'Sudah sesuai format.']);
        $this->makeJournal($placement, ['title' => 'Lain', 'status' => JournalStatus::Divalidasi]);
        $foreign = $this->makePlacement();
        $this->makeJournal($foreign, ['title' => 'Di luar binaan']);
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $this->actingAs($placement->teacher)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where('canReview', true)->where('canComment', false)->where('journals.total', 2));
        $this->actingAs($placement->supervisor)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('canReview', false)->where('canComment', true));

        $this->actingAs($admin)->get('/journals/review?status=menunggu&student_id='.$placement->student_id)->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('journals.total', 1)
                ->where('journals.data.0.id', $target->id)
                ->where('journals.data.0.comments.0.body', 'Sudah sesuai format.'));
        $this->actingAs($admin)->get('/journals/review?date='.today()->addDay()->toDateString())->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('journals.total', 0));
        $this->actingAs($admin)->get('/journals/review?student_id='.$placement->student_id)->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('journals.total', 2));
    }

    public function test_comment_supervisor_binaan_and_admin_can_write(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        $this->actingAs($placement->supervisor)->post("/journals/{$journal->id}/comments", [
            'body' => 'Sudah mengikuti prosedur.',
        ])->assertRedirect();
        $this->actingAs($admin)->post("/journals/{$journal->id}/comments", [
            'body' => 'Terima kasih atas laporannya.',
        ])->assertRedirect();

        $this->assertSame(2, $journal->comments()->count());
    }

    public function test_comment_other_supervisor_guru_and_peserta_cannot_write(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);
        $otherSupervisor = User::factory()->create(['place_id' => $placement->place_id]);
        $otherSupervisor->assignRole('pembimbing_lapangan');

        $this->actingAs($otherSupervisor)->post("/journals/{$journal->id}/comments", ['body' => 'Kom entar.'])
            ->assertForbidden();
        $this->actingAs($placement->teacher)->post("/journals/{$journal->id}/comments", ['body' => 'Kom entar.'])
            ->assertForbidden();
        $this->actingAs($placement->student->user)->post("/journals/{$journal->id}/comments", ['body' => 'Kom entar.'])
            ->assertForbidden();

        $this->assertSame(0, $journal->comments()->count());
    }

    public function test_comment_body_required_between_three_and_five_hundred_characters(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);
        $url = "/journals/{$journal->id}/comments";

        $this->actingAs($placement->supervisor)->postJson($url, ['body' => 'ab'])
            ->assertStatus(422)->assertJsonValidationErrors('body');
        $this->actingAs($placement->supervisor)->postJson($url, ['body' => str_repeat('a', 501)])
            ->assertStatus(422)->assertJsonValidationErrors('body');
        $this->actingAs($placement->supervisor)->post($url, ['body' => 'abc'])->assertRedirect();
    }

    public function test_comment_after_validation_is_visible_to_owner_and_in_review(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement, ['status' => JournalStatus::Divalidasi]);

        $this->actingAs($placement->supervisor)->post("/journals/{$journal->id}/comments", [
            'body' => 'Bagus, lanjutkan.',
        ])->assertRedirect();

        $this->actingAs($placement->student->user)->get('/journals')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('journals.data.0.comments.0.body', 'Bagus, lanjutkan.'));
        $this->actingAs($placement->teacher)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('journals.data.0.comments.0.body', 'Bagus, lanjutkan.'));
    }

    public function test_comment_outside_placement_cannot_be_read(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);
        $journal->comments()->create(['user_id' => $placement->supervisor_id, 'body' => 'Rahasia binaan.']);
        $otherPeserta = User::factory()->create();
        $otherPeserta->assignRole('peserta');
        $otherGuru = User::factory()->create();
        $otherGuru->assignRole('guru');

        $this->actingAs($otherPeserta)->get('/journals')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('placement', null)->where('journals.total', 0));
        $this->actingAs(User::factory()->create())->get('/journals/review')->assertForbidden();
        $this->actingAs($otherGuru)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('journals.total', 0));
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

    /** @param array<string, mixed> $overrides */
    private function makeJournal(Placement $placement, array $overrides = []): Journal
    {
        return $placement->journals()->create([
            'date' => today()->toDateString(),
            'title' => 'Aktivitas harian',
            'description' => 'Membantu tugas harian di tempat magang.',
            ...$overrides,
        ]);
    }
}
