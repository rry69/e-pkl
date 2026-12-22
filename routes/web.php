<?php

use App\Http\Controllers\AcademicYearController;
use App\Http\Controllers\AuditLogController;
use App\Http\Controllers\AssessmentController;
use App\Http\Controllers\AttendanceAttachmentController;
use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\AttendanceCorrectionController;
use App\Http\Controllers\ClassroomController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\ExportController;
use App\Http\Controllers\JournalCommentController;
use App\Http\Controllers\JournalController;
use App\Http\Controllers\JournalPhotoController;
use App\Http\Controllers\JournalTargetController;
use App\Http\Controllers\LeaveController;
use App\Http\Controllers\MajorController;
use App\Http\Controllers\MonitoringController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PlaceController;
use App\Http\Controllers\PlacementController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\SavedReportFilterController;
use App\Http\Controllers\StudentController;
use App\Http\Controllers\StudentImportController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/login')->name('home');

Route::middleware('auth')->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');

    Route::patch('notifications/read-all', [NotificationController::class, 'markAllRead'])->name('notifications.read-all');
    Route::patch('notifications/{notification}/read', [NotificationController::class, 'markRead'])->name('notifications.read');

    Route::get('users', [UserController::class, 'index'])
        ->middleware('permission:users.view')
        ->name('users.index');

    Route::middleware('permission:users.manage')->group(function () {
        Route::get('users/create', [UserController::class, 'create'])->name('users.create');
        Route::post('users', [UserController::class, 'store'])->name('users.store');
        Route::get('users/{user}/edit', [UserController::class, 'edit'])->name('users.edit');
        Route::patch('users/{user}', [UserController::class, 'update'])->name('users.update');
        Route::patch('users/{user}/toggle-status', [UserController::class, 'toggleStatus'])->name('users.toggle-status');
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

    Route::get('audit-logs', [AuditLogController::class, 'index'])
        ->middleware('permission:audit_logs.view')
        ->name('audit-logs.index');

    Route::get('academic-years', [AcademicYearController::class, 'index'])
        ->middleware('permission:academic_years.view')
        ->name('academic-years.index');

    Route::middleware('permission:academic_years.manage')->group(function () {
        Route::post('academic-years', [AcademicYearController::class, 'store'])->name('academic-years.store');
        Route::patch('academic-years/settings', [AcademicYearController::class, 'updateSettings'])->name('academic-years.settings');
        Route::patch('academic-years/{academicYear}/archive', [AcademicYearController::class, 'archive'])->name('academic-years.archive');
        Route::patch('academic-years/{academicYear}/reopen', [AcademicYearController::class, 'reopen'])->name('academic-years.reopen');
        Route::patch('academic-years/{academicYear}', [AcademicYearController::class, 'update'])->name('academic-years.update');
        Route::delete('academic-years/{academicYear}', [AcademicYearController::class, 'destroy'])->name('academic-years.destroy');
    });

    Route::get('classrooms', [ClassroomController::class, 'index'])
        ->middleware('permission:classes.view|classes.manage')
        ->name('classrooms.index');

    Route::middleware('permission:classes.manage')->group(function () {
        Route::post('classrooms', [ClassroomController::class, 'store'])->name('classrooms.store');
        Route::patch('classrooms/{classroom}', [ClassroomController::class, 'update'])->name('classrooms.update');
        Route::delete('classrooms/{classroom}', [ClassroomController::class, 'destroy'])->name('classrooms.destroy');
    });

    Route::get('majors', [MajorController::class, 'index'])
        ->middleware('permission:majors.view|majors.manage')
        ->name('majors.index');

    Route::middleware('permission:majors.manage')->group(function () {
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
    Route::patch('placements/{placement}/journal-target', [JournalTargetController::class, 'update'])
        ->middleware('permission:journal_targets.manage')->name('placements.journal-target');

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

    Route::middleware('permission:attendance.check')->group(function () {
        Route::get('attendance', [AttendanceController::class, 'index'])->name('attendance.index');
        Route::post('attendance/check-in', [AttendanceController::class, 'checkIn'])->name('attendance.check-in');
        Route::post('attendance/check-out', [AttendanceController::class, 'checkOut'])->name('attendance.check-out');
        Route::post('attendance/attachments', [AttendanceAttachmentController::class, 'store'])->name('attendance.attachments.store');
        Route::delete('attendance/attachments/{attendanceAttachmentUpload}', [AttendanceAttachmentController::class, 'destroy'])->name('attendance.attachments.destroy');
        Route::post('attendance/corrections', [AttendanceCorrectionController::class, 'store'])->name('attendance.corrections.store');
        Route::post('leaves', [LeaveController::class, 'store'])->name('leaves.store');
    });

    Route::get('attendance/review', [AttendanceController::class, 'review'])
        ->middleware('permission:attendance.decide|attendance.view')
        ->name('attendance.review');

    Route::middleware('permission:attendance.decide')->group(function () {
        Route::patch('attendance/corrections/{correction}/approve', [AttendanceCorrectionController::class, 'approve'])->name('attendance.corrections.approve');
        Route::patch('attendance/corrections/{correction}/reject', [AttendanceCorrectionController::class, 'reject'])->name('attendance.corrections.reject');
        Route::patch('leaves/{leave}/approve', [LeaveController::class, 'approve'])->name('leaves.approve');
        Route::patch('leaves/{leave}/reject', [LeaveController::class, 'reject'])->name('leaves.reject');
    });

    Route::get('attendance/corrections/{correction}/attachment', [AttendanceCorrectionController::class, 'attachment'])->name('attendance.corrections.attachment');
    Route::get('leaves/{leave}/attachment', [LeaveController::class, 'attachment'])->name('leaves.attachment');

    Route::middleware('permission:journals.write')->group(function () {
        Route::get('journals', [JournalController::class, 'index'])->name('journals.index');
        Route::post('journals/photos', [JournalPhotoController::class, 'store'])->name('journals.photos.store');
        Route::delete('journals/photos/{journalPhotoUpload}', [JournalPhotoController::class, 'destroy'])->name('journals.photos.destroy');
        Route::post('journals', [JournalController::class, 'store'])->name('journals.store');
        Route::patch('journals/{journal}', [JournalController::class, 'update'])->name('journals.update');
        Route::delete('journals/{journal}', [JournalController::class, 'destroy'])->name('journals.destroy');
    });

    Route::get('journals/review', [JournalController::class, 'reviewIndex'])
        ->middleware('permission:journals.review|journals.comment')
        ->name('journals.review.index');
    Route::patch('journals/{journal}/validate', [JournalController::class, 'validateJournal'])
        ->middleware('permission:journals.review')->name('journals.validate');
    Route::patch('journals/{journal}/reject', [JournalController::class, 'reject'])
        ->middleware('permission:journals.review')->name('journals.reject');
    Route::post('journals/{journal}/comments', [JournalCommentController::class, 'store'])
        ->middleware('permission:journals.comment')->name('journals.comments.store');
    Route::patch('journals/{journal}/comments/{comment}', [JournalCommentController::class, 'update'])
        ->middleware('permission:journals.comment')->name('journals.comments.update');
    Route::get('journals/{journal}/photos/{index}', [JournalController::class, 'photo'])
        ->whereNumber('index')->name('journals.photo');

    Route::get('exports', [ExportController::class, 'index'])
        ->middleware('permission:reports.view|exports.view')->name('exports.index');
    Route::get('exports/download', [ExportController::class, 'download'])
        ->middleware('permission:exports.view', 'throttle:10,1')->name('exports.download');
    Route::get('exports/download/pdf', [ExportController::class, 'downloadPdf'])
        ->middleware('permission:exports.view', 'throttle:10,1')->name('exports.download.pdf');

    Route::get('reports', [ReportController::class, 'index'])
        ->middleware('permission:reports.view|exports.view')->name('reports.index');

    Route::middleware('permission:reports.view|exports.view')->group(function () {
        Route::post('reports/saved-filters', [SavedReportFilterController::class, 'store'])->name('reports.saved-filters.store');
        Route::delete('reports/saved-filters/{savedReportFilter}', [SavedReportFilterController::class, 'destroy'])->name('reports.saved-filters.destroy');
    });

    Route::middleware('permission:assessments.manage|assessments.field|assessments.school')->group(function () {
        Route::get('assessments', [AssessmentController::class, 'index'])->name('assessments.index');
        Route::get('placements/{placement}/assessment-audits', [AssessmentController::class, 'audits'])
            ->middleware('throttle:120,1')->name('assessments.audits');
        Route::patch('placements/{placement}/assessments/{component}', [AssessmentController::class, 'update'])
            ->middleware('throttle:60,1')->name('assessments.update');
        Route::patch('placements/{placement}/assessments/{component}/correct', [AssessmentController::class, 'correct'])
            ->middleware('permission:assessments.manage', 'throttle:60,1')->name('assessments.correct');
    });
    Route::patch('placements/{placement}/assessment-weights', [AssessmentController::class, 'updateWeights'])
        ->middleware('permission:assessments.manage', 'throttle:60,1')->name('assessments.weights');

    Route::middleware('permission:documents.view')->group(function () {
        Route::get('documents', [DocumentController::class, 'index'])->name('documents.index');
        Route::post('placements/{placement}/documents', [DocumentController::class, 'issue'])
            ->middleware('permission:documents.manage')->name('documents.issue');
        Route::get('documents/{document}/download', [DocumentController::class, 'download'])
            ->middleware('throttle:10,1')->name('documents.download');
    });

    Route::get('monitoring', [MonitoringController::class, 'index'])
        ->middleware('permission:monitoring.view')->name('monitoring.index');
    Route::get('monitoring/{placement}', [MonitoringController::class, 'show'])
        ->middleware('permission:monitoring.view')->name('monitoring.show');
    Route::get('monitoring/{placement}/detail', [MonitoringController::class, 'detail'])
        ->middleware('permission:monitoring.view')->name('monitoring.detail');
});

require __DIR__.'/settings.php';
