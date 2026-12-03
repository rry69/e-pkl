<?php

namespace App\Actions\Students;

use App\Models\Student;
use Illuminate\Support\Facades\DB;

class UpdateStudent
{
    /**
     * @param  array<string, mixed>  $attributes
     */
    public function handle(Student $student, array $attributes): Student
    {
        return DB::transaction(function () use ($student, $attributes) {
            $userUpdates = [
                'name' => $attributes['name'],
            ];

            if (isset($attributes['nisn'])) {
                $userUpdates['username'] = $attributes['nisn'];
            }

            if (isset($attributes['is_active'])) {
                $userUpdates['is_active'] = (bool) $attributes['is_active'];
            }

            $student->user()->update($userUpdates);

            $student->update([
                'academic_year_id' => $attributes['academic_year_id'] ?? $student->academic_year_id,
                'classroom_id' => $attributes['classroom_id'] ?? $student->classroom_id,
                'major_id' => $attributes['major_id'] ?? $student->major_id,
                'nisn' => $attributes['nisn'] ?? $student->nisn,
                'nis' => array_key_exists('nis', $attributes) ? $attributes['nis'] : $student->nis,
                'name' => $attributes['name'],
                'gender' => $attributes['gender'] ?? $student->gender,
                'phone' => array_key_exists('phone', $attributes) ? $attributes['phone'] : $student->phone,
            ]);

            return $student;
        });
    }
}
