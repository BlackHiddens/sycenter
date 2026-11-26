<?php

use App\Http\Controllers\DocumentController;
use App\Http\Controllers\MethodController;
use App\Http\Controllers\NoteController;
use App\Http\Controllers\PracticeController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\VeilleController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth'])->group(function () {
    Route::get('/', fn () => Inertia::render('home'))->name('home');
    Route::redirect('dashboard', '/')->name('dashboard');

    Route::middleware('app:docs')->group(function () {
        Route::resource('documents', DocumentController::class)->only(['index', 'store', 'edit', 'update', 'destroy']);
        Route::get('documents/{document}/pdf', [DocumentController::class, 'pdf'])->name('documents.pdf');
    });

    Route::middleware('app:tasks')->group(function () {
        // Avant la ressource : "tasks/archive" ne doit pas être pris pour l'identifiant d'une tâche.
        Route::get('tasks/archive', [TaskController::class, 'archive'])->name('tasks.archive');
        Route::get('tasks/report', [ReportController::class, 'show'])->name('tasks.report');
        Route::put('tasks/report/note', [ReportController::class, 'note'])->name('tasks.report.note');
        Route::get('tasks/report/export', [ReportController::class, 'export'])->name('tasks.report.export');
        Route::get('tasks/method', [MethodController::class, 'index'])->name('tasks.method');
        Route::post('tasks/method', [MethodController::class, 'store'])->name('tasks.method.store');
        Route::put('tasks/method/{rule}', [MethodController::class, 'update'])->name('tasks.method.update');
        Route::delete('tasks/method/{rule}', [MethodController::class, 'destroy'])->name('tasks.method.destroy');
        Route::delete('tasks/archive', [TaskController::class, 'purge'])->name('tasks.purge');
        Route::post('tasks/archive-done', [TaskController::class, 'archiveDone'])->name('tasks.archive-done');
        Route::post('tasks/{task}/archive', [TaskController::class, 'archiveOne'])->name('tasks.archive-one');
        Route::post('tasks/{task}/restore', [TaskController::class, 'restore'])->name('tasks.restore');
        Route::put('tasks/{task}/steps', [TaskController::class, 'steps'])->name('tasks.steps');
        Route::post('tasks/{task}/follow-up', [TaskController::class, 'followUp'])->name('tasks.follow-up');
        Route::post('tasks/{task}/duplicate', [TaskController::class, 'duplicate'])->name('tasks.duplicate');
        Route::resource('tasks', TaskController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::patch('tasks/{task}/move', [TaskController::class, 'move'])->name('tasks.move');
        Route::post('practices/{practice}/used', [PracticeController::class, 'used'])->name('practices.used');
        Route::resource('practices', PracticeController::class)->only(['index', 'store', 'update', 'destroy']);
    });

    Route::middleware('app:notes')->group(function () {
        Route::resource('notes', NoteController::class)->only(['index', 'store', 'edit', 'update', 'destroy']);
        Route::put('notes/{note}/scene', [NoteController::class, 'scene'])->name('notes.scene');
    });

    Route::middleware('app:veille')->group(function () {
        Route::get('veille', [VeilleController::class, 'index'])->name('veille.index');
        Route::post('veille/refresh', [VeilleController::class, 'refresh'])->name('veille.refresh');
        Route::post('veille/sources', [VeilleController::class, 'storeSource'])->name('veille.sources.store');
        Route::put('veille/sources/{source}', [VeilleController::class, 'updateSource'])->name('veille.sources.update');
        Route::delete('veille/sources/{source}', [VeilleController::class, 'destroySource'])->name('veille.sources.destroy');
        Route::post('veille/{item}/save', [VeilleController::class, 'save'])->name('veille.save');
        Route::post('veille/{item}/task', [VeilleController::class, 'toTask'])->name('veille.task');
    });

    Route::middleware('app:access')->group(function () {
        Route::resource('users', UserController::class)->only(['index', 'store', 'update', 'destroy']);
    });
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
