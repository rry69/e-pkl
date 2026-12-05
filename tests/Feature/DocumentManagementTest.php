<?php

namespace Tests\Feature;

use App\Models\Document;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Student;
use App\Models\User;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DocumentManagementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(RolePermissionSeeder::class);
        Storage::fake('local');
    }

    public function test_admin_can_issue_surat_pengantar_for_active_placement(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();

        $this->actingAs($admin)
            ->post("/placements/{$placement->id}/documents", ['type' => 'surat_pengantar'])
            ->assertRedirect();

        $document = Document::first();
        $this->assertNotNull($document);
        $this->assertMatchesRegularExpression('#^001/PKL-SP/(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)/\d{4}$#', $document->number);
        $this->assertSame(1, $document->sequence);
        $this->assertSame(1, $document->version);
        $this->assertSame('[Nama Penanda Tangan]', $document->signer_name);
        $this->assertSame($placement->student->name, $document->snapshot['student']['name']);
        $this->assertSame($placement->place->name, $document->snapshot['placement']['place_name']);
        $this->assertNull($document->snapshot['assessment']);

        Storage::disk('local')->assertExists($document->file_path);
        $contents = (string) Storage::disk('local')->get($document->file_path);
        $this->assertStringStartsWith('%PDF', $contents);
        $this->assertSame(hash('sha256', $contents), $document->file_hash);

        $this->assertDatabaseHas('document_audits', [
            'document_id' => $document->id,
            'user_id' => $admin->id,
            'action' => 'issued',
        ]);
    }

    public function test_numbering_increments_per_type_and_issue_year(): void
    {
        $admin = $this->makeAdmin();
        $first = $this->makePlacement();
        $second = $this->makePlacement();
        $completed = $this->makePlacement(['status' => 'selesai']);

        $this->actingAs($admin)->post("/placements/{$first->id}/documents", ['type' => 'surat_pengantar'])->assertRedirect();
        $this->actingAs($admin)->post("/placements/{$second->id}/documents", ['type' => 'surat_pengantar'])->assertRedirect();
        $this->actingAs($admin)->post("/placements/{$completed->id}/documents", ['type' => 'surat_selesai'])->assertRedirect();

        $numbers = Document::orderBy('id')->pluck('number')->all();
        $this->assertStringStartsWith('001/PKL-SP/', $numbers[0]);
        $this->assertStringStartsWith('002/PKL-SP/', $numbers[1]);
        $this->assertStringStartsWith('001/PKL-SK/', $numbers[2]);
    }

    public function test_eligibility_per_document_type(): void
    {
        $admin = $this->makeAdmin();

        foreach (['diajukan', 'ditolak', 'ditarik'] as $status) {
            $placement = $this->makePlacement(['status' => $status]);

            $this->actingAs($admin)
                ->post("/placements/{$placement->id}/documents", ['type' => 'surat_pengantar'])
                ->assertSessionHasErrors('type');
        }

        $active = $this->makePlacement();
        $this->actingAs($admin)
            ->post("/placements/{$active->id}/documents", ['type' => 'surat_selesai'])
            ->assertSessionHasErrors('type');
        $this->actingAs($admin)
            ->post("/placements/{$active->id}/documents", ['type' => 'sertifikat'])
            ->assertSessionHasErrors('type');

        $draftFinal = $this->makePlacement(['status' => 'selesai']);
        $this->finalizeAssessments($draftFinal, 80, 90, 'draft');
        $this->actingAs($admin)
            ->post("/placements/{$draftFinal->id}/documents", ['type' => 'sertifikat'])
            ->assertSessionHasErrors('type');

        $completed = $this->makePlacement(['status' => 'selesai']);
        $this->finalizeAssessments($completed);
        $this->actingAs($admin)
            ->post("/placements/{$completed->id}/documents", ['type' => 'sertifikat'])
            ->assertRedirect();

        $certificate = Document::where('type', 'sertifikat')->first();
        $this->assertNotNull($certificate);
        $this->assertSame('84', $certificate->snapshot['assessment']['final_score']);
        $this->assertSame('Final', $certificate->snapshot['assessment']['final_status']);
        $this->assertSame(60, $certificate->snapshot['assessment']['field_weight']);
    }

    public function test_reissue_creates_new_version_and_keeps_old_snapshot(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();

        $this->actingAs($admin)->post("/placements/{$placement->id}/documents", ['type' => 'surat_pengantar'])->assertRedirect();
        $placement->student->update(['name' => 'Nama Baru']);
        $this->actingAs($admin)->post("/placements/{$placement->id}/documents", ['type' => 'surat_pengantar'])->assertRedirect();

        $documents = Document::orderBy('version')->get();
        $this->assertCount(2, $documents);
        $this->assertSame(1, $documents[0]->version);
        $this->assertSame(2, $documents[1]->version);
        $this->assertStringStartsWith('001/PKL-SP/', $documents[0]->number);
        $this->assertStringStartsWith('002/PKL-SP/', $documents[1]->number);
        $this->assertNotSame(
            $documents[1]->snapshot['student']['name'],
            $documents[0]->snapshot['student']['name'],
        );
        $this->assertSame('Nama Baru', $documents[1]->snapshot['student']['name']);
    }

    public function test_visibility_and_permissions(): void
    {
        $admin = $this->makeAdmin();
        $teacher = $this->makeTeacher();
        $otherTeacher = $this->makeTeacher();
        $supervisor = $this->makeSupervisor();

        $placement = $this->makePlacement([
            'teacher_id' => $teacher->id,
            'supervisor_id' => $supervisor->id,
        ]);
        $other = $this->makePlacement(['teacher_id' => $otherTeacher->id]);

        $this->actingAs($teacher)
            ->get('/documents')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('documents/index')
                ->has('rows', 1)
                ->where('rows.0.placement_id', $placement->id)
                ->where('rows.0.eligible.surat_pengantar', true)
                ->where('rows.0.eligible.surat_selesai', false)
            );

        $this->actingAs($teacher)
            ->post("/placements/{$placement->id}/documents", ['type' => 'surat_pengantar'])
            ->assertRedirect();
        $this->actingAs($teacher)
            ->post("/placements/{$other->id}/documents", ['type' => 'surat_pengantar'])
            ->assertForbidden();

        $document = Document::first();
        $this->actingAs($otherTeacher)
            ->get("/documents/{$document->id}/download")
            ->assertForbidden();

        $this->actingAs($supervisor)
            ->post("/placements/{$placement->id}/documents", ['type' => 'surat_selesai'])
            ->assertForbidden();
        $this->actingAs($supervisor)
            ->get("/documents/{$document->id}/download")
            ->assertOk();

        $studentUser = $placement->student->user;
        $studentUser->assignRole('peserta');
        $this->actingAs($studentUser)->get('/documents')->assertForbidden();

        $this->actingAs($admin)->get('/documents')->assertOk();
    }

    public function test_download_records_audit(): void
    {
        $admin = $this->makeAdmin();
        $this->actingAs($admin);
        $placement = $this->makePlacement();
        $this->post("/placements/{$placement->id}/documents", ['type' => 'surat_pengantar'])->assertRedirect();

        $document = Document::first();
        $response = $this->get("/documents/{$document->id}/download");

        $response->assertOk();
        $this->assertStringContainsString('application/pdf', (string) $response->headers->get('content-type'));
        $this->assertDatabaseHas('document_audits', [
            'document_id' => $document->id,
            'user_id' => $admin->id,
            'action' => 'downloaded',
        ]);
    }

    public function test_archived_year_blocks_issuance_but_allows_download(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();
        $this->actingAs($admin)
            ->post("/placements/{$placement->id}/documents", ['type' => 'surat_pengantar'])
            ->assertRedirect();
        $document = Document::first();

        $placement->academicYear->update(['archived_at' => now(), 'archived_by' => $admin->id]);

        $this->post("/placements/{$placement->id}/documents", ['type' => 'surat_pengantar'])
            ->assertStatus(422);
        $this->get("/documents/{$document->id}/download")->assertOk();
    }

    public function test_invalid_type_is_rejected(): void
    {
        $admin = $this->makeAdmin();
        $placement = $this->makePlacement();

        $this->actingAs($admin)
            ->post("/placements/{$placement->id}/documents", ['type' => 'ijazah'])
            ->assertSessionHasErrors('type');
    }

    private function makeAdmin(): User
    {
        $admin = User::factory()->create();
        $admin->assignRole('admin');

        return $admin;
    }

    private function makeTeacher(): User
    {
        $teacher = User::factory()->create();
        $teacher->assignRole('guru');

        return $teacher;
    }

    private function makeSupervisor(): User
    {
        $supervisor = User::factory()->create();
        $supervisor->assignRole('pembimbing_lapangan');

        return $supervisor;
    }

    /** @param array<string, mixed> $overrides */
    private function makePlacement(array $overrides = []): Placement
    {
        $student = Student::factory()->create();
        $place = Place::factory()->create();
        $teacher = $this->makeTeacher();
        $supervisor = $this->makeSupervisor();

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

    private function finalizeAssessments(Placement $placement, float $field = 80, float $school = 90, string $status = 'final'): void
    {
        $placement->assessments()->create([
            'component' => 'lapangan',
            'name' => 'Nilai Lapangan',
            'weight' => 60,
            'score' => $field,
            'status' => $status,
            'finalized_at' => $status === 'final' ? now() : null,
        ]);
        $placement->assessments()->create([
            'component' => 'sekolah',
            'name' => 'Nilai Sekolah',
            'weight' => 40,
            'score' => $school,
            'status' => $status,
            'finalized_at' => $status === 'final' ? now() : null,
        ]);
    }
}
