<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Support\PklSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminSettingController extends Controller
{
    public function edit(Request $request): Response
    {
        abort_unless($request->user()?->can('settings.manage'), 403);

        return Inertia::render('settings/admin', [
            'settings' => [
                'auto_deactivate' => (bool) Setting::get('auto_deactivate_previous_academic_year', true),
                'work_days' => PklSettings::workDays(),
                'work_start' => PklSettings::workStart(),
                'work_end' => PklSettings::workEnd(),
                'late_grace_minutes' => PklSettings::lateGraceMinutes(),
                'max_accuracy_m' => PklSettings::maxAccuracyMeters(),
                'default_radius_m' => PklSettings::defaultRadiusMeters(),
                'holidays' => PklSettings::holidays(),
            ],
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->can('settings.manage'), 403);

        $validated = $request->validate([
            'auto_deactivate' => ['required', 'boolean'],
            'work_days' => ['required', 'array', 'min:1'],
            'work_days.*' => ['integer', 'between:1,7', 'distinct'],
            'work_start' => ['required', 'date_format:H:i'],
            'work_end' => ['required', 'date_format:H:i', 'after:work_start'],
            'late_grace_minutes' => ['required', 'integer', 'between:0,120'],
            'max_accuracy_m' => ['required', 'integer', 'between:1,10000'],
            'default_radius_m' => ['required', 'integer', 'between:1,10000'],
            'holidays' => ['nullable', 'array'],
            'holidays.*' => ['date_format:Y-m-d'],
        ]);

        Setting::set('auto_deactivate_previous_academic_year', (bool) $validated['auto_deactivate']);
        Setting::set('pkl_work_days', array_map('intval', $validated['work_days']));
        Setting::set('pkl_work_start', $validated['work_start']);
        Setting::set('pkl_work_end', $validated['work_end']);
        Setting::set('pkl_late_grace_minutes', (int) $validated['late_grace_minutes']);
        Setting::set('pkl_max_accuracy_m', (int) $validated['max_accuracy_m']);
        Setting::set('pkl_default_radius_m', (int) $validated['default_radius_m']);
        Setting::set('pkl_holidays', array_values($validated['holidays'] ?? []));

        return redirect()->back()
            ->with('success', 'Pengaturan berhasil disimpan.');
    }
}
