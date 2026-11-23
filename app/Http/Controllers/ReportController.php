<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Inertia\Inertia;

/** Bilan du jour ou de la semaine : ce qui a été fait, d'après le journal des tâches, à relire ou à partager. */
class ReportController extends Controller
{
    private const TASK = ['id', 'title', 'status', 'tag', 'icon', 'hue', 'steps', 'due_date', 'completed_at', 'waiting_for', 'waiting_since', 'follow_up_on', 'follow_ups'];

    public function show(Request $request)
    {
        $user = $request->user();
        $week = $request->query('period') === 'week';
        try {
            $date = Carbon::parse((string) $request->query('date', today()->toDateString()))->startOfDay();
        } catch (\Throwable) {
            $date = today();
        }
        $from = $week ? $date->copy()->startOfWeek() : $date->copy();
        $to = $week ? $from->copy()->endOfWeek() : $from->copy()->endOfDay();
        $span = $week ? 7 : 1;

        $events = $user->taskEvents()->whereBetween('created_at', [$from, $to])->orderBy('created_at')
            ->get(['id', 'task_id', 'title', 'type', 'detail', 'created_at']);
        $done = $user->tasks()->where('status', 'done')->whereBetween('completed_at', [$from, $to])->orderBy('completed_at')->get(self::TASK);
        $tasks = $user->tasks()->whereIn('id', $events->pluck('task_id')->filter()->unique())->get(self::TASK);

        // Ce qui reste ouvert, vu depuis la fin de la période : en attente, en cours, et les échéances de la période suivante.
        $open = $user->tasks()->onBoard()->where('status', '!=', 'done');
        $nextEnd = $to->copy()->addDays($span);

        return Inertia::render('tasks/report', [
            'period' => $week ? 'week' : 'day',
            'date' => $from->toDateString(),
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'prev' => $from->copy()->subDays($span)->toDateString(),
            'next' => $to->copy()->addDay()->lte(today()->endOfDay()) ? $to->copy()->addDay()->toDateString() : null,
            'events' => $events,
            'done' => $done,
            'tasks' => $tasks,
            'waiting' => (clone $open)->where('status', 'waiting')->orderBy('waiting_since')->get(self::TASK),
            'upcoming' => (clone $open)->where(fn ($q) => $q->where('status', 'doing')
                ->orWhere(fn ($q) => $q->whereNotNull('due_date')->whereDate('due_date', '<=', $nextEnd->toDateString())))
                ->where('status', '!=', 'waiting')->orderByRaw('due_date is null')->orderBy('due_date')->limit(12)->get(self::TASK),
            'notes' => $user->taskDays()->whereDate('day', '>=', $from->toDateString())->whereDate('day', '<=', $to->toDateString())->orderBy('day')->get(['day', 'note']),
            'openTasks' => $user->tasks()->onBoard()->where('status', '!=', 'done')->count(),
            'practiceCount' => $user->practices()->count(),
            'archivedCount' => $user->tasks()->archived()->count(),
            'canWrite' => $user->canWrite(),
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
}
