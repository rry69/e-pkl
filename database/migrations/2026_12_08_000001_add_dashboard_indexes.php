<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Composite indexes for the dashboard's status-filtered aggregates and
     * placement scopes (visibleTo teacher/supervisor + active status).
     * Leaves already has (placement_id, status); assessments is covered by
     * its (placement_id, component) unique prefix.
     */
    public function up(): void
    {
        // Guarded so a retry after a partial DDL failure (e.g. a shared-hosting
        // timeout mid-migration; MySQL DDL is not transactional) can resume
        // instead of dying on the first duplicate-key error.
        if (! Schema::hasIndex('attendances', 'attendances_placement_id_check_in_status_index')) {
            Schema::table('attendances', function (Blueprint $table): void {
                $table->index(['placement_id', 'check_in_status']);
            });
        }

        if (! Schema::hasIndex('journals', 'journals_placement_id_status_index')) {
            Schema::table('journals', function (Blueprint $table): void {
                $table->index(['placement_id', 'status']);
            });
        }

        foreach ([
            'placements_status_index' => ['status'],
            'placements_teacher_id_status_index' => ['teacher_id', 'status'],
            'placements_supervisor_id_status_index' => ['supervisor_id', 'status'],
        ] as $index => $columns) {
            if (! Schema::hasIndex('placements', $index)) {
                Schema::table('placements', function (Blueprint $table) use ($columns): void {
                    $table->index($columns);
                });
            }
        }
    }

    public function down(): void
    {
        if (Schema::hasIndex('attendances', 'attendances_placement_id_check_in_status_index')) {
            Schema::table('attendances', function (Blueprint $table): void {
                $table->dropIndex(['placement_id', 'check_in_status']);
            });
        }

        if (Schema::hasIndex('journals', 'journals_placement_id_status_index')) {
            Schema::table('journals', function (Blueprint $table): void {
                $table->dropIndex(['placement_id', 'status']);
            });
        }

        if (Schema::hasIndex('placements', 'placements_status_index')) {
            Schema::table('placements', function (Blueprint $table): void {
                $table->dropIndex('placements_status_index');
            });
        }

        // MySQL may use the composites above as the FK-supporting indexes for
        // teacher_id/supervisor_id, refusing a plain drop (1553). Drop the FK,
        // drop the composite, then restore a single-column index + constraint.
        // Every step is guarded: after an up() following a previous down(), a
        // leftover single-column index may already exist, and an interrupted
        // down() may have dropped the FK without restoring it — a repeated
        // down() must still converge instead of failing on duplicates.
        foreach (['teacher_id', 'supervisor_id'] as $column) {
            $composite = "placements_{$column}_status_index";
            $fkIndex = "placements_{$column}_foreign";

            $hasFk = collect(Schema::getForeignKeys('placements'))
                ->contains(fn (array $fk): bool => $fk['columns'] === [$column]
                    && $fk['foreign_table'] === 'users');

            if ($hasFk) {
                Schema::table('placements', function (Blueprint $table) use ($column): void {
                    $table->dropForeign([$column]);
                });
            }

            if (Schema::hasIndex('placements', $composite)) {
                Schema::table('placements', function (Blueprint $table) use ($composite): void {
                    $table->dropIndex($composite);
                });
            }

            if (! Schema::hasIndex('placements', $fkIndex)) {
                Schema::table('placements', function (Blueprint $table) use ($column, $fkIndex): void {
                    $table->index($column, $fkIndex);
                });
            }

            Schema::table('placements', function (Blueprint $table) use ($column): void {
                $table->foreign($column)->references('id')->on('users')->nullOnDelete();
            });
        }
    }
};
