<?php

namespace App\Support;

use App\Enums\AssessmentComponent;
use App\Enums\DocumentType;
use App\Enums\PlacementStatus;
use App\Models\Assessment;
use App\Models\Document;
use App\Models\DocumentAudit;
use App\Models\Placement;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Spatie\LaravelPdf\PdfBuilder;

final class DocumentService
{
    /** @var array<int, string> */
    private const ROMAN = [
        1 => 'I', 2 => 'II', 3 => 'III', 4 => 'IV', 5 => 'V', 6 => 'VI',
        7 => 'VII', 8 => 'VIII', 9 => 'IX', 10 => 'X', 11 => 'XI', 12 => 'XII',
    ];

    /** @var array<int, string> */
    private const MONTHS_ID = [
        1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April', 5 => 'Mei', 6 => 'Juni',
        7 => 'Juli', 8 => 'Agustus', 9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember',
    ];

    /**
     * School identity used on the letterhead, editable in admin settings.
     * Placeholder defaults come from the proposed school template.
     *
     * @return array{name: string, address: string, contact: string, city: string, signer_name: string, signer_nip: string}
     */
    public static function schoolIdentity(): array
    {
        return [
            'name' => self::setting('document_school_name', '[NAMA SEKOLAH]'),
            'address' => self::setting('document_school_address', '[Bidang / Program Keahlian] — [Alamat Sekolah, Kode Pos]'),
            'contact' => self::setting('document_school_contact', 'Telp. [................] | Email: [................] | Website: [................]'),
            'city' => self::setting('document_school_city', '[Kota]'),
            'signer_name' => self::setting('document_signer_name', '[Nama Penanda Tangan]'),
            'signer_nip' => self::setting('document_signer_nip', '[........................]'),
        ];
    }

    /**
     * Which document types the placement may receive right now.
     *
     * @return array<string, bool> keyed by DocumentType value
     */
    public static function eligibility(Placement $placement): array
    {
        $approved = in_array($placement->status, [PlacementStatus::Aktif, PlacementStatus::Selesai], true);
        $completed = $placement->status === PlacementStatus::Selesai;

        return [
            DocumentType::SuratPengantar->value => $approved,
            DocumentType::SuratSelesai->value => $completed,
            DocumentType::Sertifikat->value => $completed && AssessmentCalculator::forPlacement($placement) !== null,
        ];
    }

    public static function issue(Placement $placement, DocumentType $type, User $user): Document
    {
        ArchiveGuard::ensureOpen($placement);
        self::assertEligible($placement, $type);

        $placement->loadMissing([
            'student.classroom', 'student.major', 'student.academicYear',
            'place', 'teacher', 'supervisor', 'assessments',
        ]);

        // Serialize number allocation per type+year so parallel issuers cannot
        // claim the same sequence; the placement row lock serializes versions.
        $lockKey = "document-number:{$type->value}:".now()->year;

        return Cache::lock($lockKey, 30)->block(15, function () use ($placement, $type, $user): Document {
            return DB::transaction(function () use ($placement, $type, $user): Document {
                Placement::whereKey($placement->id)->lockForUpdate()->first();
                $previousId = $placement->documents()
                    ->where('type', $type->value)
                    ->orderByDesc('version')
                    ->value('id');

                $now = now();
                // Sequence scope matches the year segment in the number, so numbers stay unique.
                $sequence = ((int) Document::where('type', $type->value)
                    ->whereYear('issued_at', $now->year)
                    ->max('sequence')) + 1;
                $number = sprintf(
                    '%03d/PKL-%s/%s/%04d',
                    $sequence,
                    $type->code(),
                    self::ROMAN[(int) $now->format('n')],
                    (int) $now->format('Y'),
                );
                $version = $placement->documents()->where('type', $type->value)->count() + 1;
                $snapshot = self::snapshot($placement, $type, $number, $version, $now);
                $path = "documents/{$placement->id}/{$type->value}-v{$version}.pdf";

                $builder = app(PdfBuilder::class)
                    ->view('documents.'.$type->value, ['snapshot' => $snapshot])
                    ->format('a4')
                    ->disk('local');

                if ($type === DocumentType::Sertifikat) {
                    $builder->landscape()->margins(25, 25, 25, 25);
                } else {
                    $builder->margins(30, 25, 25, 30);
                }

                $builder->save($path);

                $identity = self::schoolIdentity();
                $document = $placement->documents()->create([
                    'academic_year_id' => $placement->academic_year_id,
                    'type' => $type,
                    'number' => $number,
                    'sequence' => $sequence,
                    'version' => $version,
                    'reissued_from_id' => $previousId,
                    'issued_at' => $now,
                    'issued_by' => $user->id,
                    'signer_name' => $identity['signer_name'],
                    'signer_nip' => $identity['signer_nip'],
                    'snapshot' => $snapshot,
                    'file_path' => $path,
                    'file_hash' => hash('sha256', (string) Storage::disk('local')->get($path)),
                ]);

                DocumentAudit::create([
                    'document_id' => $document->id,
                    'user_id' => $user->id,
                    'action' => $previousId === null ? 'issued' : 'reissued',
                ]);

                return $document;
            });
        });
    }

    private static function assertEligible(Placement $placement, DocumentType $type): void
    {
        $eligible = self::eligibility($placement)[$type->value];

        if ($eligible) {
            return;
        }

        $message = match ($type) {
            DocumentType::SuratPengantar => 'Surat pengantar hanya dapat diterbitkan untuk penempatan yang disetujui.',
            DocumentType::SuratSelesai => 'Surat keterangan selesai hanya dapat diterbitkan untuk penempatan yang sudah selesai.',
            DocumentType::Sertifikat => $placement->status === PlacementStatus::Selesai
                ? 'Sertifikat hanya dapat diterbitkan setelah kedua komponen penilaian final.'
                : 'Sertifikat hanya dapat diterbitkan untuk penempatan yang sudah selesai.',
        };

        throw ValidationException::withMessages(['type' => $message]);
    }

    /** @return array<string, mixed> */
    private static function snapshot(Placement $placement, DocumentType $type, string $number, int $version, \DateTimeInterface $now): array
    {
        $teacherName = $placement->teacher !== null ? $placement->teacher->name : '-';
        $supervisorName = $placement->supervisor !== null ? $placement->supervisor->name : '-';

        return [
            'school' => self::schoolIdentity(),
            'signer' => [
                'title' => 'Kepala Sekolah',
                'name' => self::setting('document_signer_name', '[Nama Penanda Tangan]'),
                'nip' => self::setting('document_signer_nip', '[........................]'),
            ],
            'student' => [
                'name' => $placement->student->name,
                'nisn' => $placement->student->nisn,
                'nis' => $placement->student->nis ?? '-',
                'classroom' => $placement->student->classroom->name,
                'major' => $placement->student->major->name,
                'academic_year' => $placement->student->academicYear->name,
            ],
            'placement' => [
                'place_name' => $placement->place->name,
                'place_address' => $placement->place->address,
                'start_date' => self::formatIdDate($placement->start_date),
                'end_date' => self::formatIdDate($placement->end_date),
                'teacher_name' => $teacherName,
                'supervisor_name' => $supervisorName,
            ],
            'assessment' => $type === DocumentType::Sertifikat ? self::assessmentSnapshot($placement) : null,
            'document' => [
                'label' => $type->label(),
                'number' => $number,
                'version' => $version,
                'issued_date' => self::formatIdDate($now),
            ],
        ];
    }

    /** @return array<string, mixed>|null */
    private static function assessmentSnapshot(Placement $placement): ?array
    {
        $final = AssessmentCalculator::forPlacement($placement);

        if ($final === null) {
            return null;
        }

        $field = $placement->assessments->first(
            fn (Assessment $assessment): bool => $assessment->component === AssessmentComponent::Lapangan,
        );
        $school = $placement->assessments->first(
            fn (Assessment $assessment): bool => $assessment->component === AssessmentComponent::Sekolah,
        );

        if ($field === null || $school === null) {
            return null;
        }

        return [
            'field_score' => self::formatScore((float) $field->score),
            'field_weight' => $field->weight,
            'school_score' => self::formatScore((float) $school->score),
            'school_weight' => $school->weight,
            'final_score' => self::formatScore($final['display']),
            'final_status' => 'Final',
        ];
    }

    private static function setting(string $key, string $default): string
    {
        $value = Setting::get($key);

        return is_scalar($value) && (string) $value !== '' ? (string) $value : $default;
    }

    private static function formatIdDate(\DateTimeInterface $date): string
    {
        return $date->format('j').' '.self::MONTHS_ID[(int) $date->format('n')].' '.$date->format('Y');
    }

    private static function formatScore(float $value): string
    {
        return rtrim(rtrim(number_format($value, 2, ',', '.'), '0'), ',');
    }
}
