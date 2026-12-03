<?php

namespace App\Http\Controllers;

use App\Enums\Permission as PermissionEnum;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Show the dashboard with the widest scope the account can access.
     */
    public function __invoke(Request $request): Response
    {
        $user = $request->user();

        $scope = match (true) {
            $user->can(PermissionEnum::DashboardViewAll->value) => 'all',
            $user->can(PermissionEnum::DashboardViewAssigned->value) => 'assigned',
            $user->can(PermissionEnum::DashboardViewOwn->value) => 'own',
            default => null,
        };

        return Inertia::render('dashboard', [
            'scope' => $scope,
        ]);
    }
}
