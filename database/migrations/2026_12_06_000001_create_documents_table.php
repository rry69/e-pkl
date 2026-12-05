<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('documents')) {
            return;
        }

        Schema::create('documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('placement_id')->constrained()->cascadeOnDelete();
            $table->foreignId('academic_year_id')->constrained()->cascadeOnDelete();
            $table->string('type', 30);
            $table->string('number', 50)->unique();
            $table->unsignedInteger('sequence');
            $table->unsignedInteger('version');
            $table->timestamp('issued_at');
            $table->foreignId('issued_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('signer_name');
            $table->string('signer_nip')->nullable();
            $table->json('snapshot');
            $table->string('file_path');
            $table->char('file_hash', 64);
            $table->timestamps();

            $table->index(['placement_id', 'type']);
            $table->index(['type', 'academic_year_id', 'sequence']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('documents');
    }
};
