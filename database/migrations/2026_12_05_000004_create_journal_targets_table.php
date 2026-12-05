<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('journal_targets')) {
            return;
        }

        Schema::create('journal_targets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('placement_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedInteger('target')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('journal_targets');
    }
};
