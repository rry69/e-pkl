<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('documents', 'reissued_from_id')) {
            Schema::table('documents', function (Blueprint $table) {
                $table->foreignId('reissued_from_id')->nullable()
                    ->constrained('documents')->nullOnDelete();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('documents', 'reissued_from_id')) {
            Schema::table('documents', function (Blueprint $table) {
                $table->dropForeign(['reissued_from_id']);
                $table->dropColumn('reissued_from_id');
            });
        }
    }
};
