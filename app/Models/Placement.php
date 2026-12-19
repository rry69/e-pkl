<?php

namespace App\Models;

use App\Enums\PlacementStatus;
use Database\Factories\PlacementFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $student_id
 * @property int $place_id
 * @property int $academic_year_id
 * @property int|null $teacher_id
 * @property int|null $supervisor_id
 * @property PlacementStatus $status
 * @property Carbon $start_date
 * @property Carbon $end_date
 * @property string|null $note
 * @property string|null $decision_note
 * @property int|null $decided_by
 * @property Carbon|null $decided_at
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Student $student
 * @property-read Place $place
 * @property-read User|null $teacher
 * @property-read User|null $supervisor
 * @property-read User|null $decider
 * @property-read Collection<int, Attendance> $attendances
 * @property-read Collection<int, AttendanceCorrection> $corrections
 * @property-read Collection<int, Leave> $leaves
 * @property-read Collection<int, Journal> $journals
 * @property-read JournalTarget|null $journalTarget
 * @property-read Collection<int, Assessment> $assessments
 * @property-read Collection<int, AssessmentWeightAudit> $weightAudits
 * @property-read \App\Models\AcademicYear|null $academicYear
 * @property-read Collection<int, Document> $documents
 */
#[Fillable([
    'student_id', 'place_id', 'academic_year_id', 'teacher_id', 'supervisor_id',
    'status', 'start_date', 'end_date', 'note', 'decision_note', 'decided_by', 'decided_at',
])]
class Placement extends Model
{
    /** @use HasFactory<PlacementFactory> */
    use HasFactory;

    protected function casts(): array
    {
        return [
            'status' => PlacementStatus::class,
            'start_date' => 'date:Y-m-d',
            'end_date' => 'date:Y-m-d',
            'decided_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<Student, $this> */
    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    /** @return BelongsTo<Place, $this> */
    public function place(): BelongsTo
    {
        return $this->belongsTo(Place::class);
    }

    /** @return BelongsTo<AcademicYear, $this> */
    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class);
    }

    /** @return BelongsTo<User, $this> */
    public function teacher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'teacher_id');
    }

    /** @return BelongsTo<User, $this> */
    public function supervisor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'supervisor_id');
    }

    /** @return BelongsTo<User, $this> */
    public function decider(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }

    public function canBeDecidedBy(User $user): bool
    {
        return $user->can('placements.manage')
            || ($user->hasRole('guru') && $this->teacher_id === $user->id);
    }

    /** @return HasMany<Attendance, $this> */
    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    /** @return HasMany<AttendanceCorrection, $this> */
    public function corrections(): HasMany
    {
        return $this->hasMany(AttendanceCorrection::class);
    }

    /** @return HasMany<Leave, $this> */
    public function leaves(): HasMany
    {
        return $this->hasMany(Leave::class);
    }

    /** @return HasMany<Journal, $this> */
    public function journals(): HasMany
    {
        return $this->hasMany(Journal::class);
    }

    /** @return HasOne<JournalTarget, $this> */
    public function journalTarget(): HasOne
    {
        return $this->hasOne(JournalTarget::class);
    }

    /** @return HasMany<Assessment, $this> */
    public function assessments(): HasMany
    {
        return $this->hasMany(Assessment::class);
    }

    /** @return HasMany<AssessmentWeightAudit, $this> */
    public function weightAudits(): HasMany
    {
        return $this->hasMany(AssessmentWeightAudit::class);
    }

    /** @return HasMany<Document, $this> */
    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    /** @param Builder<Placement> $query */
    public function scopeVisibleTo(Builder $query, User $user): void
    {
        if ($user->can('placements.manage')) {
            return;
        }

        // Visibility follows assignment (teacher_id/supervisor_id), whatever role the user has.
        // Edit rights are checked separately at each endpoint.
        $query->where(function (Builder $query) use ($user): void {
            $query->where('teacher_id', $user->id)
                ->orWhere('supervisor_id', $user->id);
        });
    }
}
