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
            'rejection_note', 'rejection_by', 'rejection_at',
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
        // The previous rejection stays on record after the student fixes the entry.
        $this->assertSame('Lengkapi deskripsi kegiatan.', $fresh->rejection_note);
        $this->assertSame($placement->teacher_id, $fresh->rejection_by);
        $this->assertNotNull($fresh->rejection_at);

        $this->actingAs($placement->teacher)->patch("/journals/{$journal->id}/validate")->assertRedirect();
        $fresh = $journal->fresh();
        $this->assertSame(JournalStatus::Divalidasi, $fresh->status);
        $this->assertSame('Lengkapi deskripsi kegiatan.', $fresh->rejection_note);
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
        $this->actingAs($admin)->get($url)->assertForbidden();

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
            ->where('journals.data.0.id', $journal->id)
            ->where('journals.data.0.date', $journal->date->toDateString()));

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

        $this->actingAs($placement->student->user)->get('/journals/review')->assertForbidden();
        $this->actingAs($admin)->get('/journals/review')->assertForbidden();
        $this->actingAs($admin)->get('/journals')->assertForbidden();
    }

    public function test_comment_supervisor_binaan_can_write_but_admin_cannot(): void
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
        ])->assertForbidden();

        $this->assertSame(1, $journal->comments()->count());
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

    public function test_comment_supervisor_can_edit_own_comment_but_others_cannot(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);
        $otherSupervisor = User::factory()->create(['place_id' => $placement->place_id]);
        $otherSupervisor->assignRole('pembimbing_lapangan');
        $comment = $journal->comments()->create(['user_id' => $placement->supervisor_id, 'body' => 'Komentar awal.']);
        $url = "/journals/{$journal->id}/comments/{$comment->id}";

        $this->actingAs($otherSupervisor)->patch($url, ['body' => 'Ubah oleh lain.'])->assertForbidden();
        $this->actingAs($placement->teacher)->patch($url, ['body' => 'Ubah oleh guru.'])->assertForbidden();
        $this->actingAs($placement->student->user)->patch($url, ['body' => 'Ubah oleh peserta.'])->assertForbidden();
        $this->actingAs($placement->supervisor)->patch($url, ['body' => 'Komentar revisi.'])->assertRedirect();

        $this->assertSame('Komentar revisi.', $comment->fresh()->body);
    }

    public function test_journal_activity_is_audited_and_notification_links_to_journal(): void
    {
        $this->assertTrue(Schema::hasTable('journal_audits'));

        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);

        $this->actingAs($placement->teacher)->patch("/journals/{$journal->id}/validate")->assertRedirect();
        $this->assertDatabaseHas('journal_audits', [
            'journal_id' => $journal->id,
            'user_id' => $placement->teacher_id,
            'action' => 'validated',
        ]);

        $notification = $placement->student->user->notifications()->latest()->first();
        $this->assertNotNull($notification);
        $this->assertSame("/journals?highlight={$journal->id}", $notification->data['url'] ?? null);

        $this->actingAs($placement->supervisor)->post("/journals/{$journal->id}/comments", ['body' => 'Sudah sesuai prosedur.'])->assertRedirect();
        // An accidental double submit of the same comment must not duplicate it.
        $this->actingAs($placement->supervisor)->post("/journals/{$journal->id}/comments", ['body' => 'Sudah sesuai prosedur.'])->assertRedirect();
        $this->assertSame(1, $journal->comments()->count());

        $comment = $journal->comments()->firstOrFail();
        $this->actingAs($placement->supervisor)->patch("/journals/{$journal->id}/comments/{$comment->id}", ['body' => 'Sudah sesuai prosedur kegiatan.'])->assertRedirect();

        $this->assertSame(
            ['validated', 'commented', 'comment_edited'],
            $journal->audits()->pluck('action')->all(),
        );
    }

    public function test_journal_review_date_range_filter(): void
    {
        $placement = $this->makePlacement();
        $this->makeJournal($placement, ['date' => '2026-01-05']);
        $this->makeJournal($placement, ['date' => '2026-01-20']);

        $this->actingAs($placement->teacher)->get('/journals/review?date_from=2026-01-01&date_to=2026-01-10')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where('journals.total', 1)->where('filters.date_from', '2026-01-01')->where('filters.date_to', '2026-01-10'));

        $this->actingAs($placement->teacher)->get('/journals/review?date_from=2026-01-10')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('journals.total', 1));
    }

    public function test_journal_progress_uses_default_target_when_placement_target_unset(): void
    {
        config(['pkl.journal_target_default' => 7]);

        $placement = $this->makePlacement();
        $this->makeJournal($placement, ['status' => JournalStatus::Divalidasi]);

        $this->actingAs($placement->teacher)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where("progress.{$placement->id}.target", 7)
                ->where("progress.{$placement->id}.validated_count", 1));
    }

    public function test_journal_review_pending_count_scoped_and_archived_disables_review(): void
    {
        $placement = $this->makePlacement();
        $pending = $this->makeJournal($placement, ['title' => 'Menunggu']);
        $this->makeJournal($placement, ['title' => 'Selesai', 'status' => JournalStatus::Divalidasi]);
        $foreign = $this->makePlacement();
        $this->makeJournal($foreign, ['title' => 'Di luar binaan']);

        $this->actingAs($placement->teacher)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where('pendingCount', 1)
                ->where('journals.data', fn ($data) => collect($data)->contains(fn ($j) => $j['id'] === $pending->id && $j['can_review'] === true)));
        $this->actingAs($placement->supervisor)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('journals.data', fn ($data) => collect($data)->contains(fn ($j) => $j['id'] === $pending->id && $j['can_comment'] === true)));

        $placement->academicYear->update(['archived_at' => now()]);

        $this->actingAs($placement->teacher)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where('journals.data', fn ($data) => collect($data)->contains(fn ($j) => $j['id'] === $pending->id && $j['can_review'] === false)));
        $this->actingAs($placement->supervisor)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('journals.data', fn ($data) => collect($data)->contains(fn ($j) => $j['id'] === $pending->id && $j['can_comment'] === false)));

        $this->actingAs($placement->teacher)->patch("/journals/{$pending->id}/validate")->assertStatus(422);
        $this->actingAs($placement->teacher)->patch("/journals/{$pending->id}/reject", ['review_note' => 'Tidak bisa.'])->assertStatus(422);
        $this->assertSame(JournalStatus::Menunggu, $pending->fresh()->status);
    }

    public function test_journal_review_list_ignores_placements_manage_shortcut(): void
    {
        $placement = $this->makePlacement();
        $this->makeJournal($placement);
        $foreign = $this->makePlacement();
        $this->makeJournal($foreign, ['title' => 'Di luar binaan']);

        $placement->teacher->givePermissionTo('placements.manage');

        $this->actingAs($placement->teacher)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where('journals.total', 1)->where('currentUserId', $placement->teacher->id));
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

        $this->actingAs($otherPeserta)->get('/journals')->assertForbidden();
        $this->actingAs(User::factory()->create())->get('/journals/review')->assertForbidden();
        $this->actingAs($otherGuru)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('journals.total', 0));
    }

    public function test_checklist_access_denied_for_peserta_other_guru_and_other_supervisor(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement, ['photos' => ['journals/rahasia.jpg']]);
        Storage::disk('local')->put('journals/rahasia.jpg', 'isi foto');
        $photoUrl = "/journals/{$journal->id}/photos/0";

        // Checklist 2: peserta cannot open the review page at all.
        $this->actingAs($placement->student->user)->get('/journals/review')->assertForbidden();

        $otherGuru = User::factory()->create();
        $otherGuru->assignRole('guru');
        $otherSupervisor = User::factory()->create(['place_id' => $placement->place_id]);
        $otherSupervisor->assignRole('pembimbing_lapangan');

        // Checklist 3, 4, 5: other guru/supervisor (and a guru without binaan)
        // get an empty page (200, no error) and cannot open the photo.
        foreach ([$otherGuru, $otherSupervisor] as $outsider) {
            $this->actingAs($outsider)->get('/journals/review')->assertOk()
                ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                    ->where('journals.total', 0)
                    ->where('journals.data', fn ($data) => collect($data)->isEmpty())
                    ->where('students', fn ($students) => collect($students)->isEmpty()));
            $this->actingAs($outsider)->get($photoUrl)->assertForbidden();
        }
    }

    public function test_checklist_dual_role_sees_union_without_duplicates(): void
    {
        $dual = User::factory()->create();
        $dual->assignRole('guru');
        $dual->assignRole('pembimbing_lapangan');

        $asTeacher = $this->makePlacement(['teacher_id' => $dual->id]);
        $asSupervisor = $this->makePlacement(['supervisor_id' => $dual->id]);
        $both = $this->makePlacement(['teacher_id' => $dual->id, 'supervisor_id' => $dual->id]);

        $j1 = $this->makeJournal($asTeacher, ['title' => 'Sebagai guru']);
        $j2 = $this->makeJournal($asSupervisor, ['title' => 'Sebagai pembimbing']);
        $j3 = $this->makeJournal($both, ['title' => 'Keduanya']);

        $this->actingAs($dual)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where('journals.total', 3)
                ->where('journals.data', function ($data) use ($j1, $j2, $j3) {
                    $ids = collect($data)->pluck('id');

                    return $ids->count() === $ids->unique()->count()
                        && $ids->contains($j1->id) && $ids->contains($j2->id) && $ids->contains($j3->id);
                })
                ->where('journals.data', fn ($data) => collect($data)->contains(
                    fn ($j) => $j['id'] === $j3->id && $j['can_review'] === true && $j['can_comment'] === true,
                )));
    }

    public function test_checklist_review_shows_details_old_comments_and_old_rejection(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement, [
            'title' => 'Aktivitas awal',
            'description' => 'Deskripsi awal kegiatan.',
            'photos' => ['journals/a.jpg'],
        ]);
        Storage::disk('local')->put('journals/a.jpg', 'isi foto');
        $journal->comments()->create(['user_id' => $placement->supervisor_id, 'body' => 'Komentar lama pembimbing.']);

        $this->actingAs($placement->teacher)->patch("/journals/{$journal->id}/reject", [
            'review_note' => 'Foto kurang jelas.',
        ])->assertRedirect();

        // Student fixes and resubmits; the old rejection stays on record.
        $resubmitDate = today()->toDateString();
        $this->actingAs($placement->student->user)->patch("/journals/{$journal->id}", [
            'date' => $resubmitDate,
            'title' => 'Perbaikan kegiatan',
            'description' => 'Deskripsi diperjelas.',
        ])->assertRedirect();

        // Checklist 7 + 9: guru sees content, date, place, photo path, old rejection note.
        $this->actingAs($placement->teacher)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where('journals.data.0.title', 'Perbaikan kegiatan')
                ->where('journals.data.0.description', 'Deskripsi diperjelas.')
                ->where('journals.data.0.date', fn ($d) => \Illuminate\Support\Carbon::parse($d)->timezone('Asia/Jakarta')->toDateString() === $resubmitDate)
                ->where('journals.data.0.placement.place.name', $placement->place->name)
                ->where('journals.data.0.photos', ['journals/a.jpg'])
                ->where('journals.data.0.rejection_note', 'Foto kurang jelas.')
                ->where('journals.data.0.rejecter.name', $placement->teacher->name));
        $this->actingAs($placement->teacher)->get("/journals/{$journal->id}/photos/0")->assertOk();

        // Checklist 8: pembimbing still sees the old comment in the review list.
        $this->actingAs($placement->supervisor)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('journals.data.0.comments.0.body', 'Komentar lama pembimbing.'));
    }

    public function test_checklist_second_validation_rejected_and_comment_after_rejection_allowed(): void
    {
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement);

        $this->actingAs($placement->teacher)->patch("/journals/{$journal->id}/validate")->assertRedirect();
        $this->assertSame(JournalStatus::Divalidasi, $journal->fresh()->status);

        // Checklist 12: validating the same journal a second time is refused.
        $this->actingAs($placement->teacher)->patch("/journals/{$journal->id}/validate")->assertStatus(422);
        $this->assertSame(JournalStatus::Divalidasi, $journal->fresh()->status);

        // Checklist 16: pembimbing may comment on a rejected journal.
        $rejected = $this->makeJournal($placement, ['status' => JournalStatus::Ditolak]);
        $this->actingAs($placement->supervisor)->post("/journals/{$rejected->id}/comments", [
            'body' => 'Perbaiki sesuai catatan guru.',
        ])->assertRedirect();
        $this->assertDatabaseHas('journal_comments', [
            'journal_id' => $rejected->id,
            'user_id' => $placement->supervisor_id,
            'body' => 'Perbaiki sesuai catatan guru.',
        ]);
    }

    public function test_checklist_notifications_carry_date_rejection_note_and_commenter(): void
    {
        $placement = $this->makePlacement();
        $validated = $this->makeJournal($placement);
        $rejected = $this->makeJournal($placement, ['title' => 'Aktivitas kedua']);
        $commented = $this->makeJournal($placement, ['title' => 'Aktivitas ketiga']);

        $this->actingAs($placement->teacher)->patch("/journals/{$validated->id}/validate")->assertRedirect();
        $this->actingAs($placement->teacher)->patch("/journals/{$rejected->id}/reject", [
            'review_note' => 'Uraikan lebih jelas.',
        ])->assertRedirect();
        $this->actingAs($placement->supervisor)->post("/journals/{$commented->id}/comments", [
            'body' => 'Bagus sekali.',
        ])->assertRedirect();

        $studentUser = $placement->student->user;
        $byType = $studentUser->notifications()->get()
            ->mapWithKeys(fn ($n) => [$n->data['type'] => $n->data]);

        // Checklist 19: validation notification reaches the student, dated.
        $this->assertArrayHasKey('journal_validated', $byType);
        $this->assertStringContainsString('telah divalidasi', $byType['journal_validated']['body']);
        $this->assertSame("/journals?highlight={$validated->id}", $byType['journal_validated']['url']);

        // Checklist 20: rejection notification carries the teacher's note.
        $this->assertArrayHasKey('journal_rejected', $byType);
        $this->assertStringContainsString('Uraikan lebih jelas.', $byType['journal_rejected']['body']);

        // Checklist 21: comment notification names the supervisor.
        $this->assertArrayHasKey('journal_commented', $byType);
        $this->assertStringContainsString($placement->supervisor->name, $byType['journal_commented']['body']);
    }

    public function test_checklist_progress_counts_only_validated_journals(): void
    {
        $placement = $this->makePlacement();
        $pending = $this->makeJournal($placement, ['title' => 'Menunggu']);
        $this->makeJournal($placement, ['title' => 'Ditolak', 'status' => JournalStatus::Ditolak]);
        $this->makeJournal($placement, ['title' => 'Tervalidasi', 'status' => JournalStatus::Divalidasi]);

        // Checklist 22: menunggu + ditolak do not add progress; 23: validated does.
        $this->actingAs($placement->teacher)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where("progress.{$placement->id}.validated_count", 1));

        $this->actingAs($placement->teacher)->patch("/journals/{$pending->id}/validate")->assertRedirect();

        $this->actingAs($placement->teacher)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where("progress.{$placement->id}.validated_count", 2));
    }

    public function test_checklist_combined_filters_student_date_and_status(): void
    {
        $placement = $this->makePlacement();
        $otherPlacement = $this->makePlacement(['teacher_id' => $placement->teacher_id]);

        $this->makeJournal($placement, ['title' => 'Cocok', 'date' => '2026-01-05']);
        $this->makeJournal($placement, ['title' => 'Status beda', 'date' => '2026-01-05', 'status' => JournalStatus::Divalidasi]);
        $this->makeJournal($otherPlacement, ['title' => 'Peserta beda', 'date' => '2026-01-05']);
        $this->makeJournal($placement, ['title' => 'Tanggal beda', 'date' => '2026-01-20']);

        // Checklist 24: peserta + tanggal + status applied together.
        $this->actingAs($placement->teacher)
            ->get("/journals/review?student_id={$placement->student_id}&date_from=2026-01-01&date_to=2026-01-10&status=menunggu")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where('journals.total', 1)
                ->where('journals.data.0.title', 'Cocok')
                ->where('filters.student_id', (string) $placement->student_id)
                ->where('filters.status', 'menunggu')
                ->where('filters.date_from', '2026-01-01')
                ->where('filters.date_to', '2026-01-10'));
    }

    public function test_checklist_pagination_ships_all_filtered_rows_for_client_slicing(): void
    {
        $placement = $this->makePlacement();

        for ($i = 0; $i < 21; $i++) {
            $this->makeJournal($placement, ['title' => "Menunggu {$i}"]);
        }
        for ($i = 0; $i < 5; $i++) {
            $this->makeJournal($placement, ['title' => "Tervalidasi {$i}", 'status' => JournalStatus::Divalidasi]);
        }

        // Checklist 25: every filtered row ships once (per_page=20 metadata
        // describes the client slices), so next/prev never re-request.
        $this->actingAs($placement->teacher)->get('/journals/review?status=menunggu&page=2')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('journals/review')
                ->where('journals.total', 21)
                ->where('journals.per_page', 20)
                ->where('journals.last_page', 2)
                ->where('journals.current_page', 1)
                ->where('filters.status', 'menunggu')
                ->where('journals.data', fn ($data) => collect($data)->count() === 21
                    && collect($data)->every(fn ($j) => $j['status'] === 'menunggu')));
    }

    public function test_checklist_archived_actions_rejected_but_viewing_still_allowed(): void
    {
        Storage::fake('local');
        $placement = $this->makePlacement();
        $journal = $this->makeJournal($placement, ['photos' => ['journals/arsip.jpg']]);
        Storage::disk('local')->put('journals/arsip.jpg', 'isi foto');
        $comment = $journal->comments()->create([
            'user_id' => $placement->supervisor_id,
            'body' => 'Komentar sebelum arsip.',
        ]);

        $placement->academicYear->update(['archived_at' => now()]);

        // Checklist 26: guru validate (and reject) on archived journal is refused.
        $this->actingAs($placement->teacher)->patch("/journals/{$journal->id}/validate")->assertStatus(422);
        $this->actingAs($placement->teacher)->patch("/journals/{$journal->id}/reject", [
            'review_note' => 'Coba lagi.',
        ])->assertStatus(422);
        $this->assertSame(JournalStatus::Menunggu, $journal->fresh()->status);

        // Checklist 27: pembimbing comment (and comment edit) on archived journal is refused.
        $this->actingAs($placement->supervisor)->post("/journals/{$journal->id}/comments", [
            'body' => 'Komentar setelah arsip.',
        ])->assertStatus(422);
        $this->actingAs($placement->supervisor)->patch("/journals/{$journal->id}/comments/{$comment->id}", [
            'body' => 'Ubah setelah arsip.',
        ])->assertStatus(422);
        $this->assertSame(1, $journal->comments()->count());

        // Checklist 28: photo and old comments stay viewable for entitled roles.
        $this->actingAs($placement->teacher)->get("/journals/{$journal->id}/photos/0")->assertOk();
        $this->actingAs($placement->supervisor)->get("/journals/{$journal->id}/photos/0")->assertOk();
        $this->actingAs($placement->supervisor)->get('/journals/review')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('journals.data.0.comments.0.body', 'Komentar sebelum arsip.'));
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
