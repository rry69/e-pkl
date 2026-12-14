<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('journals', function (Blueprint $table): void {
            $table->text('rejection_note')->nullable()->after('review_note');
            $table->foreignId('rejection_by')->nullable()->after('reviewed_by')
                ->constrained('users')->nullOnDelete();
            $table->timestamp('rejection_at')->nullable()->after('reviewed_at');
        });
    }

    public function down(): void
    {
        Schema::table('journals', function (Blueprint $table): void {
            $table->dropForeign(['rejection_by']);
            $table->dropColumn(['rejection_note', 'rejection_by', 'rejection_at']);
        });
    }
};
