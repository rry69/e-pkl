<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('assessment_weight_audits')) {
            return;
        }

        Schema::create('assessment_weight_audits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('placement_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedSmallInteger('old_lapangan');
            $table->unsignedSmallInteger('old_sekolah');
            $table->unsignedSmallInteger('new_lapangan');
            $table->unsignedSmallInteger('new_sekolah');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('assessment_weight_audits');
    }
};
