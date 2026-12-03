<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminSettingController extends Controller
{
    public function edit(Request $request): Response
    {
        abort_unless($request->user()?->can('academic_years.manage'), 403);

        return Inertia::render('settings/admin', [
            'settings' => [
                'auto_deactivate' => (bool) Setting::get('auto_deactivate_previous_academic_year', true),
            ],
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->can('academic_years.manage'), 403);

        $validated = $request->validate([
            'auto_deactivate' => ['required', 'boolean'],
        ]);

        Setting::set('auto_deactivate_previous_academic_year', (bool) $validated['auto_deactivate']);

        return redirect()->back()
            ->with('success', 'Pengaturan berhasil disimpan.');
    }
}
