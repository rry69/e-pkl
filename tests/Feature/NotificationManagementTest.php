<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\JournalStatus;
use App\Models\Journal;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use App\Support\Notifier;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class NotificationManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(Carbon::parse('2026-12-03 09:00:00', 'Asia/Jakarta'));
        $this->seed(RolePermissionSeeder::class);
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    public function test_journal_validation_and_rejection_notify_the_student(): void
    {
        $placement = $this->makePlacement();
        $validated = $this->makeJournal($placement);
        $rejected = $this->makeJournal($placement, ['title' => 'Aktivitas kedua']);

        $this->actingAs($placement->teacher)
            ->patch("/journals/{$validated->id}/validate")
            ->assertRedirect();
        $this->actingAs($placement->teacher)
            ->patch("/journals/{$rejected->id}/reject", ['review_note' => 'Uraikan lebih jelas.'])
            ->assertRedirect();

        $student = $placement->student->user;
        $this->assertNotified($student, 'journal_validated');
        $this->assertNotified($student, 'journal_rejected');
        $this->assertSame(2, $student->unreadNotifications()->count());
    }

    public function test_new_journal_leave_and_correction_submissions_notify_the_reviewer(): void
    {
        $placement = $this->makePlacement();
        $student = $placement->student;

        $this->actingAs($student->user)->post('/journals', [
            'date' => '2026-12-03',
            'title' => 'Aktivitas harian',
            'description' => 'Membantu tugas harian di tempat magang.',
        ])->assertRedirect();
        $this->assertNotified($placement->teacher, 'journal_submitted');
        $this->assertNotified($placement->supervisor, 'journal_submitted');

        $this->actingAs($student->user)->post('/leaves', [
            'type' => 'izin',
            'start_date' => '2026-12-04',
            'end_date' => '2026-12-04',
            'reason' => 'Keperluan keluarga.',
        ])->assertRedirect();
        $this->assertNotified($placement->teacher, 'leave_submitted');

        $this->actingAs($student->user)->post('/attendance/corrections', [
            'date' => '2026-12-02',
            'reason' => 'Tidak sempat check-in karena tugas luar.',
        ])->assertRedirect();
        $this->assertNotified($placement->teacher, 'correction_submitted');
    }

    public function test_leave_and_correction_decisions_notify_the_student(): void
    {
        $placement = $this->makePlacement();
        $student = $placement->student->user;

        $approvedLeave = Leave::factory()->create([
            'placement_id' => $placement->id,
            'start_date' => '2026-12-04',
            'end_date' => '2026-12-04',
            'status' => ApprovalStatus::Diajukan,
        ]);
        $this->actingAs($placement->teacher)
            ->patch("/leaves/{$approvedLeave->id}/approve")
            ->assertRedirect();
        $this->assertNotified($student, 'leave_approved');

        $rejectedLeave = Leave::factory()->create([
            'placement_id' => $placement->id,
            'start_date' => '2026-12-05',
            'end_date' => '2026-12-05',
            'status' => ApprovalStatus::Diajukan,
        ]);
        $this->actingAs($placement->teacher)
            ->patch("/leaves/{$rejectedLeave->id}/reject", ['decision_note' => 'Dokumen kurang.'])
            ->assertRedirect();
        $this->assertNotified($student, 'leave_rejected');

        $correction = $placement->corrections()->create([
            'date' => '2026-12-02',
            'reason' => 'Lupa check-in.',
            'status' => ApprovalStatus::Diajukan,
        ]);
        $this->actingAs($placement->teacher)
            ->patch("/attendance/corrections/{$correction->id}/approve")
            ->assertRedirect();
        $this->assertNotified($student, 'correction_approved');

        $rejectedCorrection = $placement->corrections()->create([
            'date' => '2026-12-01',
            'reason' => 'Salah tanggal.',
            'status' => ApprovalStatus::Diajukan,
        ]);
        $this->actingAs($placement->teacher)
            ->patch("/attendance/corrections/{$rejectedCorrection->id}/reject", ['decision_note' => 'Tidak sesuai.'])
            ->assertRedirect();
        $this->assertNotified($student, 'correction_rejected');
    }

    public function test_notifications_are_scoped_and_support_read_actions(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        Notifier::send($owner, 'test', 'Judul', 'Isi', '/dashboard', 'test:1');
        Notifier::send($owner, 'test', 'Judul kedua', 'Isi kedua', '/dashboard', 'test:2');

        $this->actingAs($owner)
            ->get('/notifications')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('notifications/index')
                ->where('unreadCount', 2)
                ->has('notifications.data', 2)
            );

        $notification = $owner->notifications()->firstOrFail();

        $this->actingAs($other)
            ->patch("/notifications/{$notification->id}/read")
            ->assertNotFound();

        $this->actingAs($owner)
            ->patch("/notifications/{$notification->id}/read")
            ->assertRedirect();
        $this->assertNotNull($notification->fresh()->read_at);

        $this->actingAs($owner)
            ->patch('/notifications/read-all')
            ->assertRedirect();
        $this->assertSame(0, $owner->unreadNotifications()->count());
    }

    public function test_daily_reminder_is_idempotent_and_skips_complete_or_absent_students(): void
    {
        $reminded = $this->makePlacement();

        $withJournal = $this->makePlacement();
        $this->makeJournal($withJournal);

        $onLeave = $this->makePlacement();
        Leave::factory()->create([
            'placement_id' => $onLeave->id,
            'start_date' => '2026-12-03',
            'end_date' => '2026-12-03',
            'status' => ApprovalStatus::Disetujui,
        ]);

        $this->assertSame(0, Artisan::call('pkl:daily-reminders'));
        $this->assertStringContainsString('1 pengingat dikirim.', Artisan::output());
        $this->assertSame(0, Artisan::call('pkl:daily-reminders'));
        $this->assertStringContainsString('0 pengingat dikirim.', Artisan::output());

        $this->assertNotified($reminded->student->user, 'daily_reminder', 1);
        $this->assertNotified($withJournal->student->user, 'daily_reminder', 0);
        $this->assertNotified($onLeave->student->user, 'daily_reminder', 0);
    }

    private function assertNotified(User $user, string $type, int $count = 1): void
    {
        $matches = $user->notifications()
            ->get()
            ->filter(fn ($notification) => ($notification->data['type'] ?? null) === $type);

        $this->assertCount($count, $matches, "Expected {$count} notification(s) of type {$type}.");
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
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
            ...$overrides,
        ]);
    }

    /** @param array<string, mixed> $overrides */
    private function makeJournal(Placement $placement, array $overrides = []): Journal
    {
        return $placement->journals()->create([
            'date' => '2026-12-03',
            'title' => 'Aktivitas harian',
            'description' => 'Membantu tugas harian di tempat magang.',
            'status' => JournalStatus::Menunggu,
            ...$overrides,
        ]);
    }
}
