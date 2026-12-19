<?php

namespace App\Http\Controllers;

use App\Models\MasterDataAudit;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AuditLogController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->can('audit_logs.view'), 403);

        $query = MasterDataAudit::query()->with('user:id,name')->latest();

        if ($search = $request->input('search')) {
            $query->whereHas('user', fn ($q) => $q->where('name', 'like', "%{$search}%"));
        }

        if ($entityType = $request->input('entity_type')) {
            $query->where('entity_type', $entityType);
        }

        if ($action = $request->input('action')) {
            $query->where('action', $action);
        }

        $existingEntityTypes = MasterDataAudit::query()->distinct()->pluck('entity_type')->filter()->all();
        $defaultEntityTypes = ['auth', 'user', 'role', 'place', 'placement', 'major', 'classroom', 'academic_year'];
        $entityTypes = array_values(array_unique(array_merge($defaultEntityTypes, $existingEntityTypes)));
        sort($entityTypes);

        $existingActions = MasterDataAudit::query()->distinct()->pluck('action')->filter()->all();
        $defaultActions = ['create', 'update', 'delete', 'password_reset', 'login', 'login_failed', 'logout', 'lockout', 'approve', 'reject', 'withdraw', 'complete', 'archive', 'reopen', 'settings.update'];
        $actions = array_values(array_unique(array_merge($defaultActions, $existingActions)));
        sort($actions);

        return Inertia::render('audit-logs/index', [
            'auditLogs' => $query->paginate(25)->withQueryString(),
            'filters' => [
                'search' => $request->input('search', ''),
                'entity_type' => $request->input('entity_type', ''),
                'action' => $request->input('action', ''),
            ],
            'entityTypes' => $entityTypes,
            'actions' => $actions,
        ]);
    }
}