<?php

use App\Http\Controllers\AcademicYearController;
use App\Http\Controllers\ClassroomController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\MajorController;
use App\Http\Controllers\PlaceController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\StudentController;
use App\Http\Controllers\StudentImportController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\PlacementController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

Route::middleware('auth')->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::get('users', [UserController::class, 'index'])
        ->middleware('permission:users.view')
        ->name('users.index');

    Route::middleware('permission:users.manage')->group(function () {
        Route::get('users/create', [UserController::class, 'create'])->name('users.create');
        Route::post('users', [UserController::class, 'store'])->name('users.store');
        Route::get('users/{user}/edit', [UserController::class, 'edit'])->name('users.edit');
        Route::patch('users/{user}', [UserController::class, 'update'])->name('users.update');
        Route::delete('users/{user}', [UserController::class, 'destroy'])->name('users.destroy');
        Route::post('users/{user}/reset-password', [UserController::class, 'resetPassword'])->name('users.reset-password');
    });

    Route::get('roles', [RoleController::class, 'index'])
        ->middleware('permission:roles.view')
        ->name('roles.index');

    Route::middleware('permission:roles.manage')->group(function () {
        Route::get('roles/create', [RoleController::class, 'create'])->name('roles.create');
        Route::post('roles', [RoleController::class, 'store'])->name('roles.store');
        Route::get('roles/{role}/edit', [RoleController::class, 'edit'])->name('roles.edit');
        Route::patch('roles/{role}', [RoleController::class, 'update'])->name('roles.update');
        Route::delete('roles/{role}', [RoleController::class, 'destroy'])->name('roles.destroy');
    });

    Route::get('academic-years', [AcademicYearController::class, 'index'])
        ->middleware('permission:academic_years.view')
        ->name('academic-years.index');

    Route::middleware('permission:academic_years.manage')->group(function () {
        Route::post('academic-years', [AcademicYearController::class, 'store'])->name('academic-years.store');
        Route::patch('academic-years/settings', [AcademicYearController::class, 'updateSettings'])->name('academic-years.settings');
        Route::patch('academic-years/{academicYear}', [AcademicYearController::class, 'update'])->name('academic-years.update');
        Route::delete('academic-years/{academicYear}', [AcademicYearController::class, 'destroy'])->name('academic-years.destroy');
    });

    Route::middleware('permission:classes.manage')->group(function () {
        Route::get('classrooms', [ClassroomController::class, 'index'])->name('classrooms.index');
        Route::post('classrooms', [ClassroomController::class, 'store'])->name('classrooms.store');
        Route::patch('classrooms/{classroom}', [ClassroomController::class, 'update'])->name('classrooms.update');
        Route::delete('classrooms/{classroom}', [ClassroomController::class, 'destroy'])->name('classrooms.destroy');
    });

    Route::middleware('permission:majors.manage')->group(function () {
        Route::get('majors', [MajorController::class, 'index'])->name('majors.index');
        Route::post('majors', [MajorController::class, 'store'])->name('majors.store');
        Route::patch('majors/{major}', [MajorController::class, 'update'])->name('majors.update');
        Route::delete('majors/{major}', [MajorController::class, 'destroy'])->name('majors.destroy');
    });

    Route::get('places', [PlaceController::class, 'index'])
        ->middleware('permission:places.view')
        ->name('places.index');

    Route::middleware('permission:places.manage')->group(function () {
        Route::post('places', [PlaceController::class, 'store'])->name('places.store');
        Route::patch('places/{place}', [PlaceController::class, 'update'])->name('places.update');
        Route::delete('places/{place}', [PlaceController::class, 'destroy'])->name('places.destroy');
    });

    Route::get('placements', [PlacementController::class, 'index'])
        ->middleware('permission:placements.view')->name('placements.index');
    Route::get('my-placement', [PlacementController::class, 'mine'])
        ->middleware('permission:placements.apply')->name('placements.mine');
    Route::post('placements', [PlacementController::class, 'store'])
        ->middleware('permission:placements.approve')->name('placements.store');
    Route::post('my-placement', [PlacementController::class, 'submit'])
        ->middleware('permission:placements.apply')->name('placements.submit');
    Route::patch('my-placement', function (): never {
        abort(403);
    })->middleware('permission:placements.apply');
    Route::patch('my-placement/{placement}/withdraw', [PlacementController::class, 'withdraw'])
        ->middleware('permission:placements.apply')->name('placements.withdraw');
    Route::patch('placements/{placement}/approve', [PlacementController::class, 'approve'])
        ->middleware('permission:placements.approve')->name('placements.approve');
    Route::patch('placements/{placement}/reject', [PlacementController::class, 'reject'])
        ->middleware('permission:placements.approve')->name('placements.reject');
    Route::patch('placements/{placement}/complete', [PlacementController::class, 'complete'])
        ->middleware('permission:placements.approve')->name('placements.complete');
    Route::patch('placements/{placement}', [PlacementController::class, 'update'])
        ->middleware('permission:placements.manage')->name('placements.update');

    Route::get('students', [StudentController::class, 'index'])
        ->middleware('permission:students.view')
        ->name('students.index');

    Route::middleware('permission:students.manage')->group(function () {
        Route::get('students/import', [StudentImportController::class, 'show'])->name('students.import');
        Route::post('students/import', [StudentImportController::class, 'store'])->name('students.import.store');
        Route::post('students/import/manual', [StudentImportController::class, 'storeManual'])->name('students.import.manual');
        Route::get('students/import/template', [StudentImportController::class, 'downloadTemplate'])->name('students.import.template');
        Route::get('students/create', [StudentController::class, 'create'])->name('students.create');
        Route::post('students', [StudentController::class, 'store'])->name('students.store');
        Route::get('students/{student}/edit', [StudentController::class, 'edit'])->name('students.edit');
        Route::patch('students/{student}', [StudentController::class, 'update'])->name('students.update');
        Route::delete('students/{student}', [StudentController::class, 'destroy'])->name('students.destroy');
        Route::post('students/{student}/reset-password', [StudentController::class, 'resetPassword'])->name('students.reset-password');
    });
});

require __DIR__.'/settings.php';
