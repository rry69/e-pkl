<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('academic_years')) {
            return;
        }

        Schema::table('academic_years', function (Blueprint $table): void {
            if (! Schema::hasColumn('academic_years', 'archived_at')) {
                $table->timestamp('archived_at')->nullable()->after('is_active');
            }

            if (! Schema::hasColumn('academic_years', 'archived_by')) {
                $table->foreignId('archived_by')->nullable()->after('archived_at')
                    ->constrained('users')->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('academic_years')) {
            return;
        }

        Schema::table('academic_years', function (Blueprint $table): void {
            if (Schema::hasColumn('academic_years', 'archived_by')) {
                $table->dropConstrainedForeignId('archived_by');
            }

            if (Schema::hasColumn('academic_years', 'archived_at')) {
                $table->dropColumn('archived_at');
            }
        });
    }
};
