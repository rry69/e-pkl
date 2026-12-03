<?php

namespace App\Imports;

use App\Actions\Students\CreateStudent;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\Student;
use App\Models\User;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\ToCollection;
use Maatwebsite\Excel\Concerns\WithHeadingRow;

class StudentsImport implements ToCollection, WithHeadingRow
{
    private int $successCount = 0;

    private int $failedCount = 0;

    /**
     * @var array<int, array{row: int, nisn: ?string, name: ?string, errors: array<int, string>}>
     */
    private array $failures = [];

    /**
     * @var array<string, bool>
     */
    private array $seenNisns = [];

    /**
     * @var array<string, int>
     */
    private array $classroomMap = [];

    /**
     * @var array<string, int>
     */
    private array $majorMap = [];

    public function __construct(
        private int $academicYearId,
        private CreateStudent $createStudentAction
    ) {
        // Pre-cache active classrooms and majors normalized by lowercase trim
        foreach (Classroom::where('is_active', true)->get() as $c) {
            $this->classroomMap[mb_strtolower(trim($c->name))] = $c->id;
        }

        foreach (Major::where('is_active', true)->get() as $m) {
            $this->majorMap[mb_strtolower(trim($m->name))] = $m->id;
        }
    }

    /**
     * @param  Collection<int, Collection<string, mixed>>  $rows
     */
    public function collection(Collection $rows): void
    {
        $rowNumber = 1; // Row 1 is header

        foreach ($rows as $row) {
            $rowNumber++;

            $nisn = trim((string) ($row['nisn'] ?? ''));
            $nis = trim((string) ($row['nis'] ?? ''));
            $name = trim((string) ($row['nama'] ?? $row['nama_lengkap'] ?? ''));
            $gender = strtoupper(trim((string) ($row['jenis_kelamin'] ?? '')));
            $className = trim((string) ($row['kelas'] ?? ''));
            $majorName = trim((string) ($row['jurusan'] ?? ''));
            $phone = trim((string) ($row['no_hp'] ?? $row['telepon'] ?? ''));

            // Skip empty rows
            if ($nisn === '' && $name === '' && $className === '') {
                continue;
            }

            $errors = [];

            if ($nisn === '') {
                $errors[] = 'NISN wajib diisi.';
            } elseif (! preg_match('/^[0-9]+$/', $nisn)) {
                $errors[] = 'NISN hanya boleh berupa angka.';
            } elseif (isset($this->seenNisns[$nisn])) {
                $errors[] = 'NISN duplikat di dalam file import.';
            } elseif (Student::where('nisn', $nisn)->exists() || User::where('username', $nisn)->exists()) {
                $errors[] = 'NISN sudah terdaftar di database.';
            }

            if ($name === '') {
                $errors[] = 'Nama lengkap peserta wajib diisi.';
            }

            if (! in_array($gender, ['L', 'P'], true)) {
                $errors[] = 'Jenis kelamin harus "L" atau "P".';
            }

            $normalizedClass = mb_strtolower($className);
            $classroomId = $this->classroomMap[$normalizedClass] ?? null;
            if ($className === '') {
                $errors[] = 'Kelas wajib diisi.';
            } elseif (! $classroomId) {
                $errors[] = "Kelas '{$className}' tidak ditemukan atau nonaktif.";
            }

            $normalizedMajor = mb_strtolower($majorName);
            $majorId = $this->majorMap[$normalizedMajor] ?? null;
            if ($majorName === '') {
                $errors[] = 'Jurusan wajib diisi.';
            } elseif (! $majorId) {
                $errors[] = "Jurusan '{$majorName}' tidak ditemukan atau nonaktif.";
            }

            if (! empty($errors)) {
                $this->failedCount++;
                $this->failures[] = [
                    'row' => $rowNumber,
                    'nisn' => $nisn !== '' ? $nisn : null,
                    'name' => $name !== '' ? $name : null,
                    'errors' => $errors,
                ];

                continue;
            }

            $this->seenNisns[$nisn] = true;

            try {
                $this->createStudentAction->handle([
                    'name' => $name,
                    'nisn' => $nisn,
                    'nis' => $nis !== '' ? $nis : null,
                    'academic_year_id' => $this->academicYearId,
                    'classroom_id' => $classroomId,
                    'major_id' => $majorId,
                    'gender' => $gender,
                    'phone' => $phone !== '' ? $phone : null,
                    'is_active' => true,
                ]);

                $this->successCount++;
            } catch (\Throwable $e) {
                $this->failedCount++;
                $this->failures[] = [
                    'row' => $rowNumber,
                    'nisn' => $nisn,
                    'name' => $name,
                    'errors' => ['Gagal menyimpan data: '.$e->getMessage()],
                ];
            }
        }
    }

    /**
     * @return array{total_processed: int, success_count: int, failed_count: int, failures: array<int, array{row: int, nisn: ?string, name: ?string, errors: array<int, string>}>}
     */
    public function getResult(): array
    {
        return [
            'total_processed' => $this->successCount + $this->failedCount,
            'success_count' => $this->successCount,
            'failed_count' => $this->failedCount,
            'failures' => $this->failures,
        ];
    }
}
