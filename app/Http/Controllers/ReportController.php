<?php

namespace App\Http\Controllers;

use App\Services\TaskReport;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;

/** Bilan du jour ou de la semaine : ce qui a été fait, d'après le journal des tâches, à relire ou à partager. */
class ReportController extends Controller
{
    public function show(Request $request, TaskReport $report)
    {
        $user = $request->user();

        return Inertia::render('tasks/report', $report->build($user, $this->week($request), $this->date($request)) + [
            'openTasks' => $user->tasks()->onBoard()->where('status', '!=', 'done')->count(),
            'practiceCount' => $user->practices()->count(),
            'archivedCount' => $user->tasks()->archived()->count(),
            'canWrite' => $user->canWrite(),
        ]);
    }

    /** Le bilan en fichier : texte brut (.txt) ou PDF sobre, à envoyer ou à garder. */
    public function export(Request $request, TaskReport $report)
    {
        $week = $this->week($request);
        $data = $report->build($request->user(), $week, $this->date($request));
        $name = 'bilan-'.($week ? 'semaine-' : '').$data['from'];

        if ($request->query('format') === 'pdf') {
            return Pdf::loadView('reports.tasks', ['s' => $data['summary'], 'week' => $week, 'author' => $request->user()->name])->download("{$name}.pdf");
        }

        return response(TaskReport::text($data['summary'], $week), 200, [
            'Content-Type' => 'text/plain; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$name}.txt\"",
        ]);
    }

    /** Le commentaire libre d'une journée ; vide, il disparaît. */
    public function note(Request $request)
    {
        abort_unless($request->user()->canWrite(), 403);
        $v = $request->validate(['day' => 'required|date|before_or_equal:today', 'note' => 'nullable|string|max:2000'], [], ['note' => 'commentaire']);
        $day = Carbon::parse($v['day'])->toDateString();
        $note = trim($v['note'] ?? '');
        $existing = $request->user()->taskDays()->whereDate('day', $day)->first();
        if ($note === '') {
            $existing?->delete();
        } else {
            $existing ? $existing->update(['note' => $note]) : $request->user()->taskDays()->create(['day' => $day, 'note' => $note]);
        }

        return back();
    }

    private function week(Request $request): bool
    {
        return $request->query('period') === 'week';
    }

    private function date(Request $request): Carbon
    {
        try {
            return Carbon::parse((string) $request->query('date', today()->toDateString()))->startOfDay();
        } catch (\Throwable) {
            return today();
        }
    }
}
