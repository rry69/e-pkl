<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('assessment_audits', 'note')) {
            return;
        }

        Schema::table('assessment_audits', function (Blueprint $table) {
            $table->text('note')->nullable()->after('new_status');
        });
    }

    public function down(): void
    {
        if (! Schema::hasColumn('assessment_audits', 'note')) {
            return;
        }

        Schema::table('assessment_audits', function (Blueprint $table) {
            $table->dropColumn('note');
        });
    }
};