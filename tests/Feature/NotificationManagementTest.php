<?php

namespace Tests\Feature;

use App\Enums\ApprovalStatus;
use App\Enums\JournalStatus;
use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Journal;
use App\Models\Leave;
use App\Models\Major;
use App\Models\NotificationOutbox;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use App\Support\Notifier;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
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
        $this->assertNotified($placement->supervisor, 'leave_submitted');

        $this->actingAs($student->user)->post('/attendance/corrections', [
            'date' => '2026-12-02',
            'reason' => 'Tidak sempat check-in karena tugas luar.',
        ])->assertRedirect();
        $this->assertNotified($placement->teacher, 'correction_submitted');
        $this->assertNotified($placement->supervisor, 'correction_submitted');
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
        $this->assertNotified($placement->supervisor, 'leave_approved');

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
        $this->assertNotified($placement->supervisor, 'leave_rejected');

        $correction = $placement->corrections()->create([
            'date' => '2026-12-02',
            'reason' => 'Lupa check-in.',
            'status' => ApprovalStatus::Diajukan,
        ]);
        $this->actingAs($placement->teacher)
            ->patch("/attendance/corrections/{$correction->id}/approve")
            ->assertRedirect();
        $this->assertNotified($student, 'correction_approved');
        $this->assertNotified($placement->supervisor, 'correction_approved');

        $rejectedCorrection = $placement->corrections()->create([
            'date' => '2026-12-01',
            'reason' => 'Salah tanggal.',
            'status' => ApprovalStatus::Diajukan,
        ]);
        $this->actingAs($placement->teacher)
            ->patch("/attendance/corrections/{$rejectedCorrection->id}/reject", ['decision_note' => 'Tidak sesuai.'])
            ->assertRedirect();
        $this->assertNotified($student, 'correction_rejected');
        $this->assertNotified($placement->supervisor, 'correction_rejected');
    }

    public function test_notifications_are_scoped_and_support_read_actions(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();

        $this->actingAs($owner)->get('/notifications')->assertNotFound();

        for ($i = 1; $i <= 12; $i++) {
            Carbon::setTestNow(Carbon::parse('2026-12-03 09:00:00', 'Asia/Jakarta')->addSeconds($i));
            Notifier::send($owner, 'test', "Judul {$i}", "Isi {$i}", '/dashboard', "test:{$i}");
        }

        $this->actingAs($owner)
            ->get('/settings/profile')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('notifications.unread_count', 12)
                ->has('notifications.recent', 10)
                ->where('notifications.recent.0.title', 'Judul 12')
                ->where('notifications.recent.9.title', 'Judul 3')
            );

        $this->actingAs($other)
            ->get('/settings/profile')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('notifications.unread_count', 0)
                ->has('notifications.recent', 0)
            );

        $notification = $owner->notifications()->latest()->firstOrFail();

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

    public function test_placement_lifecycle_notifies_approvers_student_teacher_and_supervisor_without_self_notify(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $approverTeacher = User::factory()->create();
        $approverTeacher->assignRole('guru');
        $year = AcademicYear::factory()->create([
            'is_active' => true,
            'start_date' => '2026-07-01',
            'end_date' => '2027-06-30',
        ]);
        $student = Student::factory()->create(['academic_year_id' => $year->id]);
        $student->user->assignRole('peserta');
        $place = Place::factory()->create(['quota' => 5]);
        $supervisor = User::factory()->create(['place_id' => $place->id]);
        $supervisor->assignRole('pembimbing_lapangan');

        // Student submits -> approvers notified, student not self-notified
        $this->actingAs($student->user)->post('/my-placement', [
            'place_id' => $place->id,
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
        ])->assertRedirect();

        $placement = Placement::firstOrFail();
        $this->assertNotified($admin, 'placement_submitted');
        $this->assertNotified($approverTeacher, 'placement_submitted');
        $this->assertNotified($student->user, 'placement_submitted', 0);

        // Student withdraws -> approvers notified
        $this->actingAs($student->user)->patch("/my-placement/{$placement->id}/withdraw")->assertRedirect();
        $this->assertNotified($admin, 'placement_withdrawn');
        $this->assertNotified($approverTeacher, 'placement_withdrawn');

        // Admin stores -> teacher + student notified, admin not self-notified
        $this->actingAs($admin)->post('/placements', [
            'student_id' => $student->id,
            'place_id' => $place->id,
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
        ])->assertRedirect();

        $pending = Placement::where('status', 'diajukan')->firstOrFail();
        $this->assertNotified($admin, 'placement_submitted', 1); // still 1 from submit
        $this->assertNotified($approverTeacher, 'placement_submitted', 2);
        $this->assertNotified($student->user, 'placement_submitted', 1);

        // Admin approves -> student + teacher + supervisor notified
        $this->actingAs($admin)->patch("/placements/{$pending->id}/approve", [
            'teacher_id' => $approverTeacher->id,
            'supervisor_id' => $supervisor->id,
        ])->assertRedirect();
        $this->assertNotified($student->user, 'placement_approved');
        $this->assertNotified($approverTeacher, 'placement_assigned');
        $this->assertNotified($supervisor, 'placement_assigned');

        // Admin updates dates -> student + teacher + supervisor notified
        $this->actingAs($admin)->patch("/placements/{$pending->id}", [
            'start_date' => '2026-11-21',
            'end_date' => '2026-12-30',
            'teacher_id' => $approverTeacher->id,
            'supervisor_id' => $supervisor->id,
        ])->assertRedirect();
        $this->assertNotified($student->user, 'placement_updated');
        $this->assertNotified($approverTeacher, 'placement_updated');
        $this->assertNotified($supervisor, 'placement_updated');

        // Teacher completes -> student + supervisor notified, teacher not self-notified
        $this->actingAs($approverTeacher)->patch("/placements/{$pending->id}/complete")->assertRedirect();
        $this->assertNotified($student->user, 'placement_completed');
        $this->assertNotified($supervisor, 'placement_completed');
        $this->assertNotified($approverTeacher, 'placement_completed', 0);

        // Rejection path
        $student2 = Student::factory()->create(['academic_year_id' => $year->id]);
        $student2->user->assignRole('peserta');
        $this->actingAs($student2->user)->post('/my-placement', [
            'place_id' => $place->id,
            'start_date' => '2026-11-20',
            'end_date' => '2026-12-31',
        ])->assertRedirect();
        $rejected = Placement::where('student_id', $student2->id)->firstOrFail();
        $this->actingAs($admin)->patch("/placements/{$rejected->id}/reject", [
            'decision_note' => 'Kuota penuh.',
        ])->assertRedirect();
        $this->assertNotified($student2->user, 'placement_rejected');
    }

    public function test_journal_comment_resubmit_and_leave_fallback_notifications(): void
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $placement = $this->makePlacement();
        $rejectedJournal = $this->makeJournal($placement, ['status' => JournalStatus::Ditolak]);

        $this->actingAs($placement->supervisor)->post("/journals/{$rejectedJournal->id}/comments", [
            'body' => 'Tolong perjelas detail pekerjaannya.',
        ])->assertRedirect();
        $this->assertNotified($placement->student->user, 'journal_commented');

        $this->actingAs($placement->student->user)->patch("/journals/{$rejectedJournal->id}", [
            'date' => '2026-12-03',
            'title' => 'Aktivitas revisi',
            'description' => 'Sudah diperjelas sesuai masukan pembimbing.',
        ])->assertRedirect();
        $this->assertNotified($placement->teacher, 'journal_resubmitted');
        $this->assertNotified($placement->supervisor, 'journal_resubmitted');

        // Fallback when teacher and supervisor are both null
        $orphanPlacement = $this->makePlacement(['teacher_id' => null, 'supervisor_id' => null]);
        $this->actingAs($orphanPlacement->student->user)->post('/leaves', [
            'type' => 'izin',
            'start_date' => '2026-12-04',
            'end_date' => '2026-12-04',
            'reason' => 'Sakit demam.',
        ])->assertRedirect();
        $this->assertNotified($admin, 'leave_submitted');
    }

    public function test_assessment_document_academic_year_and_account_notifications(): void
    {
        Storage::fake('local');

        $admin = User::factory()->create();
        $admin->assignRole('admin');
        $placement = $this->makePlacement();
        $studentUser = $placement->student->user;

        // Assessment draft does not notify; finalize notifies student + counterpart
        $this->actingAs($placement->supervisor)->patch("/placements/{$placement->id}/assessments/lapangan", [
            'score' => 85,
            'status' => 'draft',
        ])->assertRedirect();
        $this->assertNotified($studentUser, 'assessment_finalized', 0);
        $this->assertNotified($placement->teacher, 'assessment_finalized', 0);

        $this->actingAs($placement->supervisor)->patch("/placements/{$placement->id}/assessments/lapangan", [
            'score' => 90,
            'status' => 'final',
        ])->assertRedirect();
        $this->assertNotified($studentUser, 'assessment_finalized', 1);
        $this->assertNotified($placement->teacher, 'assessment_finalized', 1);
        $this->assertNotified($placement->supervisor, 'assessment_finalized', 0);

        // Assessment weights updated notifies teacher + supervisor
        $placement2 = $this->makePlacement();
        $this->actingAs($admin)->patch("/placements/{$placement2->id}/assessment-weights", [
            'lapangan' => 60,
            'sekolah' => 40,
        ])->assertRedirect();
        $this->assertNotified($placement2->teacher, 'assessment_weights_updated');
        $this->assertNotified($placement2->supervisor, 'assessment_weights_updated');

        // Document issued notifies student
        $this->actingAs($admin)->post("/placements/{$placement->id}/documents", [
            'type' => 'surat_pengantar',
        ])->assertRedirect();
        $this->assertNotified($studentUser, 'document_issued');

        // Academic year archive & reopen notify participants
        $year = $placement->academicYear;
        $year->update(['is_active' => false]);
        $this->actingAs($admin)->patch("/academic-years/{$year->id}/archive")->assertRedirect();
        $this->assertNotified($studentUser, 'academic_year_archived');
        $this->assertNotified($placement->teacher, 'academic_year_archived');
        $this->assertNotified($placement->supervisor, 'academic_year_archived');

        $this->actingAs($admin)->patch("/academic-years/{$year->id}/reopen", ['reason' => 'Dibuka kembali untuk koreksi data.'])->assertRedirect();
        $this->assertNotified($studentUser, 'academic_year_reopened');

        // Account created & password reset
        $this->actingAs($admin)->post('/users', [
            'name' => 'Guru Baru',
            'username' => 'guru.baru',
            'email' => 'guru.baru@example.com',
            'role' => 'guru',
            'is_active' => true,
            'password_mode' => 'generate',
        ])->assertRedirect();
        $newStaff = User::where('username', 'guru.baru')->firstOrFail();
        $this->assertNotified($newStaff, 'account_created');

        $this->actingAs($admin)->post("/users/{$newStaff->id}/reset-password")->assertRedirect();
        $this->assertNotified($newStaff, 'password_reset');

        $activeYear = AcademicYear::factory()->create(['is_active' => true]);
        $classroom = Classroom::factory()->create(['is_active' => true]);
        $major = Major::factory()->create(['is_active' => true]);
        $this->actingAs($admin)->post('/students', [
            'name' => 'Siswa Baru',
            'nisn' => '0099887766',
            'gender' => 'L',
            'academic_year_id' => $activeYear->id,
            'classroom_id' => $classroom->id,
            'major_id' => $major->id,
            'is_active' => true,
        ])->assertRedirect();
        $newStudentUser = User::where('username', '0099887766')->firstOrFail();
        $this->assertNotified($newStudentUser, 'account_created');

        $this->actingAs($admin)->post("/students/{$newStudentUser->student->id}/reset-password")->assertRedirect();
        $this->assertNotified($newStudentUser, 'password_reset');
    }

    private function assertNotified(User $user, string $type, int $count = 1): void
    {
        $matches = $user->notifications()
            ->get()
            ->filter(fn ($notification) => ($notification->data['type'] ?? null) === $type);

        $this->assertCount($count, $matches, "Expected {$count} notification(s) of type {$type}.");
    }

    /** @param array<string, mixed> $overrides */
    public function test_inactive_recipient_is_not_notified(): void
    {
        $placement = $this->makePlacement();
        $studentUser = $placement->student->user;
        $studentUser->update(['is_active' => false]);

        $this->actingAs($placement->supervisor)
            ->patch("/placements/{$placement->id}/assessments/lapangan", ['score' => 80, 'status' => 'final'])
            ->assertRedirect();

        $this->assertSame(0, $studentUser->fresh()->notifications()->count());
        $this->assertDatabaseMissing('notification_outbox', ['user_id' => $studentUser->id]);
        $this->assertNotified($placement->teacher, 'assessment_finalized', 1);
    }

    public function test_failed_notification_goes_to_outbox_and_retry_command_delivers_it(): void
    {
        $placement = $this->makePlacement();
        $studentUser = $placement->student->user;

        Schema::drop('notifications');

        $this->assertFalse(Notifier::send(
            $studentUser,
            'assessment_finalized',
            'Nilai Pembimbing Lapangan difinalkan',
            'Isi uji pengiriman ulang.',
            '/dashboard',
            'assessment-finalized:9999',
            9999,
        ));
        $this->assertDatabaseHas('notification_outbox', [
            'user_id' => $studentUser->id,
            'source_key' => 'assessment-finalized:9999',
            'sent_at' => null,
        ]);

        Schema::create('notifications', function (Blueprint $table): void {
            $table->uuid('id')->primary();
            $table->string('type');
            $table->morphs('notifiable');
            $table->text('data');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
        });

        $this->assertSame(0, Artisan::call('pkl:retry-failed-notifications'));
        $this->assertSame(1, $studentUser->fresh()->notifications()->count());
        $this->assertNotNull(NotificationOutbox::first()->sent_at);

        // Terkirim sekali saja: menjalankan ulang perintah tidak menduplikasi.
        $this->assertSame(0, Artisan::call('pkl:retry-failed-notifications'));
        $this->assertSame(1, $studentUser->fresh()->notifications()->count());
    }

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
