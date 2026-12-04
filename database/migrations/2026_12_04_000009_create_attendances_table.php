<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendances', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('placement_id')->constrained()->restrictOnDelete();
            $table->date('date');
            $table->timestamp('check_in_at')->nullable();
            $table->decimal('check_in_lat', 10, 7)->nullable();
            $table->decimal('check_in_lng', 10, 7)->nullable();
            $table->unsignedInteger('check_in_distance')->nullable();
            $table->unsignedInteger('check_in_accuracy')->nullable();
            $table->string('check_in_status', 20);
            $table->timestamp('check_out_at')->nullable();
            $table->decimal('check_out_lat', 10, 7)->nullable();
            $table->decimal('check_out_lng', 10, 7)->nullable();
            $table->unsignedInteger('check_out_distance')->nullable();
            $table->unsignedInteger('check_out_accuracy')->nullable();
            $table->string('source', 20)->default('gps');
            $table->text('note')->nullable();
            $table->timestamps();

            $table->unique(['placement_id', 'date']);
            $table->index(['date', 'check_in_status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendances');
    }
};
