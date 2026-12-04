<?php

namespace Tests\Feature;

use App\Enums\JournalStatus;
use App\Models\Journal;
use App\Models\JournalComment;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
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
}
