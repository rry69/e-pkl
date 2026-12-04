<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->foreignId('place_id')->nullable()->after('email')
                ->constrained('places')->nullOnDelete();
            $table->index('place_id');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['place_id']);
            $table->dropIndex(['place_id']);
            $table->dropColumn('place_id');
        });
    }
};
