<?php

namespace Database\Factories;

use App\Models\Journal;
use App\Models\JournalComment;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<JournalComment> */
class JournalCommentFactory extends Factory
{
    protected $model = JournalComment::class;

    public function definition(): array
    {
        return [
            'journal_id' => Journal::factory(),
            'user_id' => User::factory(),
            'body' => 'Terus tingkatkan dokumentasi kegiatan.',
        ];
    }
}
