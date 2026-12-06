<?php

use App\Http\Controllers\Settings\AdminSettingController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\SecurityController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Http\Controllers\ConfirmablePasswordController;

Route::middleware(['auth'])->group(function () {
    Route::redirect('settings', '/settings/profile');

    // Modal confirm needs to return to the current page; Fortify only reads url.intended.
    Route::post('settings/confirm-password', function (Request $request) {
        $returnTo = $request->validate(['return_to' => ['required', 'url']])['return_to'];

        abort_unless(parse_url($returnTo, PHP_URL_HOST) === $request->getHost(), 403);

        $request->session()->put('url.intended', $returnTo);

        return app(ConfirmablePasswordController::class)->store($request);
    })->name('settings.password.confirm');

    Route::get('settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('settings/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::post('settings/profile/photo', [ProfileController::class, 'updatePhoto'])->name('profile.photo.update');
    Route::delete('settings/profile/photo', [ProfileController::class, 'destroyPhoto'])->name('profile.photo.destroy');
    Route::post('settings/profile/avatar', [ProfileController::class, 'updateAvatar'])->name('profile.avatar.update');
    Route::delete('settings/profile/avatar', [ProfileController::class, 'destroyAvatar'])->name('profile.avatar.destroy');

    Route::get('settings/security', [SecurityController::class, 'edit'])
        ->middleware(RequirePassword::class)
        ->name('security.edit');

    Route::put('settings/password', [SecurityController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('user-password.update');

    Route::inertia('settings/appearance', 'settings/appearance')->name('appearance.edit');

    Route::get('settings/admin', [AdminSettingController::class, 'edit'])->name('settings.admin');
    Route::patch('settings/admin', [AdminSettingController::class, 'update'])->name('settings.admin.update');
});

Route::get('.well-known/passkey-endpoints', function () {
    return response()->json([
        'enroll' => route('security.edit'),
        'manage' => route('security.edit'),
    ]);
})->name('well-known.passkeys');
