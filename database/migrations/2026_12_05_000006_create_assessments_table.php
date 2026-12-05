<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('assessments')) {
            return;
        }

        Schema::create('assessments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('placement_id')->constrained()->cascadeOnDelete();
            $table->string('component', 20);
            $table->string('name', 100);
            $table->unsignedSmallInteger('weight')->default(0);
            $table->decimal('score', 5, 2)->nullable();
            $table->string('status', 20)->default('draft');
            $table->timestamp('finalized_at')->nullable();
            $table->timestamps();

            $table->unique(['placement_id', 'component']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('assessments');
    }
};
