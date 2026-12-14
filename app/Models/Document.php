<?php

namespace App\Models;

use App\Enums\DocumentType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * One row per issuance. Reissuing a document creates a new row (new number,
 * next version) and never overwrites the previous one.
 *
 * @property int $id
 * @property int $placement_id
 * @property int $academic_year_id
 * @property DocumentType $type
 * @property string $number
 * @property int $sequence
 * @property int $version
 * @property int|null $reissued_from_id
 * @property Carbon $issued_at
 * @property int|null $issued_by
 * @property string $signer_name
 * @property string|null $signer_nip
 * @property array<string, mixed> $snapshot
 * @property string $file_path
 * @property string $file_hash
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Placement $placement
 * @property-read User|null $issuer
 * @property-read Document|null $reissuedFrom
 * @property-read Collection<int, DocumentAudit> $audits
 */
#[Fillable([
    'placement_id', 'academic_year_id', 'type', 'number', 'sequence', 'version', 'reissued_from_id',
    'issued_at', 'issued_by', 'signer_name', 'signer_nip', 'snapshot', 'file_path', 'file_hash',
])]
class Document extends Model
{
    protected function casts(): array
    {
        return [
            'type' => DocumentType::class,
            'sequence' => 'integer',
            'version' => 'integer',
            'issued_at' => 'datetime',
            'snapshot' => 'array',
        ];
    }

    /** @return BelongsTo<Placement, $this> */
    public function placement(): BelongsTo
    {
        return $this->belongsTo(Placement::class);
    }

    /** @return BelongsTo<User, $this> */
    public function issuer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'issued_by');
    }

    /** @return BelongsTo<Document, $this> */
    public function reissuedFrom(): BelongsTo
    {
        return $this->belongsTo(Document::class, 'reissued_from_id');
    }

    /** @return HasMany<DocumentAudit, $this> */
    public function audits(): HasMany
    {
        return $this->hasMany(DocumentAudit::class);
    }
}
