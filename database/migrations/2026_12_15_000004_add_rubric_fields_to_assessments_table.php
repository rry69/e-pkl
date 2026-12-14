<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('assessments', function (Blueprint $table): void {
            if (! Schema::hasColumn('assessments', 'aspects')) {
                $table->json('aspects')->nullable();
            }
            if (! Schema::hasColumn('assessments', 'note')) {
                $table->text('note')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('assessments', function (Blueprint $table): void {
            if (Schema::hasColumn('assessments', 'aspects')) {
                $table->dropColumn('aspects');
            }
            if (Schema::hasColumn('assessments', 'note')) {
                $table->dropColumn('note');
            }
        });
    }
};
