<?php

namespace App\Services;

use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

/**
 * Le bilan d'une journée ou d'une semaine, d'après le journal des tâches. Les données servent l'écran, et le résumé
 * (sections de lignes) sert à l'identique le texte copié, le fichier .txt et le PDF.
 */
class TaskReport
{
    public const TASK = ['id', 'title', 'status', 'priority', 'tag', 'icon', 'hue', 'steps', 'due_date', 'completed_at', 'waiting_for', 'waiting_kind', 'waiting_since',
        'follow_up_on', 'follow_ups', 'kind', 'meeting_at', 'meeting_minutes', 'location', 'attendees', 'size', 'started_at'];

    public function build(User $user, bool $week, Carbon $date): array
    {
        $from = $week ? $date->copy()->startOfWeek() : $date->copy()->startOfDay();
        $to = $week ? $from->copy()->endOfWeek() : $from->copy()->endOfDay();
        $span = $week ? 7 : 1;
        $nextEnd = $to->copy()->addDays($span);

        $events = $user->taskEvents()->whereBetween('created_at', [$from, $to])->orderBy('created_at')
            ->get(['id', 'task_id', 'title', 'type', 'detail', 'created_at']);
        $done = $user->tasks()->where('status', 'done')->whereBetween('completed_at', [$from, $to])->orderBy('completed_at')->get(self::TASK);
        $tasks = $user->tasks()->whereIn('id', $events->pluck('task_id')->filter()->unique())->get(self::TASK);
        $open = $user->tasks()->onBoard()->where('status', '!=', 'done');
        $waiting = (clone $open)->where('status', 'waiting')->orderBy('waiting_since')->get(self::TASK);
        $meetings = $user->tasks()->where('kind', 'meeting')->whereBetween('meeting_at', [$from, $to])->orderBy('meeting_at')->get(self::TASK);
        // Reste à faire sur la période : en cours, en retard, ou à échéance d'ici sa fin (les réunions ont leur section).
        $remaining = (clone $open)->where('status', '!=', 'waiting')->where('kind', '!=', 'meeting')
            ->where(fn ($q) => $q->where('status', 'doing')->orWhere(fn ($q) => $q->whereNotNull('due_date')->whereDate('due_date', '<=', $to->toDateString())))
            ->orderByRaw('due_date is null')->orderBy('due_date')->limit(15)->get(self::TASK);
        // La période suivante seulement : demain, ou la semaine prochaine (échéances et réunions).
        $upcoming = (clone $open)->where('status', '!=', 'waiting')->where(fn ($q) => $q
            ->where(fn ($q) => $q->whereNotNull('due_date')->whereDate('due_date', '>', $to->toDateString())->whereDate('due_date', '<=', $nextEnd->toDateString()))
            ->orWhere(fn ($q) => $q->where('kind', 'meeting')->where('meeting_at', '>', $to)->where('meeting_at', '<=', $nextEnd)))
            ->orderByRaw('coalesce(meeting_at, due_date)')->limit(15)->get(self::TASK);
        $notes = $user->taskDays()->whereDate('day', '>=', $from->toDateString())->whereDate('day', '<=', $to->toDateString())->orderBy('day')->get(['day', 'note']);

        return [
            'period' => $week ? 'week' : 'day',
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'prev' => $from->copy()->subDays($span)->toDateString(),
            'next' => $to->copy()->addDay()->lte(today()->endOfDay()) ? $to->copy()->addDay()->toDateString() : null,
            'events' => $events,
            'done' => $done,
            'tasks' => $tasks,
            'waiting' => $waiting,
            'meetings' => $meetings,
            'remaining' => $remaining,
            'upcoming' => $upcoming,
            'notes' => $notes,
            'summary' => $this->summary($week, $from, $to, $events, $done, $tasks, $waiting, $meetings, $remaining, $upcoming, $notes),
        ];
    }

    /** Titre, puis sections de lignes courtes, puis commentaires : lisible en texte brut comme en PDF. */
    private function summary(bool $week, Carbon $from, Carbon $to, Collection $events, Collection $done, Collection $tasks, Collection $waiting, Collection $meetings, Collection $remaining, Collection $upcoming, Collection $notes): array
    {
        $fr = fn (Carbon $d, string $f) => $d->copy()->locale('fr')->translatedFormat($f);
        $doneIds = $done->pluck('id')->all();
        $byId = $tasks->keyBy('id');
        $chased = $events->where('type', 'followup')->pluck('task_id')->filter()->all();

        $advanced = $events->filter(fn ($e) => in_array($e->type, ['step', 'started', 'received'], true) && $e->task_id && ! in_array($e->task_id, $doneIds, true))
            ->groupBy('task_id')->map(function ($group, $id) use ($byId, $events) {
                $task = $byId->get($id);
                $steps = collect($task?->steps ?? []);
                $line = $events->firstWhere('task_id', $id)->title;
                if ($steps->isNotEmpty()) {
                    $line .= " ({$steps->where('done', true)->count()}/{$steps->count()} étapes)";
                }
                $checked = $group->where('type', 'step')->pluck('detail')->filter();

                return $checked->isNotEmpty() ? "{$line} : {$checked->implode(', ')}" : $line;
            })->values();

        $since = fn (Task $t) => $t->waiting_since ? (int) $t->waiting_since->diffInDays(today()) : 0;
        $days = fn (int $n) => $n.' jour'.($n > 1 ? 's' : '');
        $meetingLine = function (Task $t) use ($week, $fr) {
            $at = $t->meeting_at ? $fr($t->meeting_at, $week ? 'l H\hi' : 'H\hi').' ' : '';

            return $at.$t->title.($t->location ? " ({$t->location})" : '');
        };

        $sections = [
            ['key' => 'done', 'title' => 'Terminé', 'lines' => $done->where('kind', '!=', 'meeting')->map(fn ($t) => $t->title.($week && $t->completed_at ? ' ('.$fr($t->completed_at, 'l').')' : ''))->values()->all()],
            ['key' => 'meetings', 'title' => 'Réunions', 'lines' => $meetings->map($meetingLine)->values()->all()],
            ['key' => 'advanced', 'title' => 'Avancé', 'lines' => $advanced->all()],
            ['key' => 'waiting', 'title' => 'En attente', 'lines' => $waiting->map(fn ($t) => $t->title.' : '
                .(($t->waiting_kind ?? 'person') === 'person' ? 'attente de '.($t->waiting_for ?: 'retour') : 'attente : '.($t->waiting_for ?: 'déblocage'))
                .' depuis '.$days($since($t)).(in_array($t->id, $chased, true) ? ', relancé' : ''))->values()->all()],
            ['key' => 'added', 'title' => 'Ajouté', 'lines' => $events->where('type', 'created')->filter(fn ($e) => ! in_array($e->task_id, $doneIds, true))->pluck('title')->values()->all()],
            ['key' => 'remaining', 'title' => $week ? 'Reste cette semaine' : 'Reste à faire', 'lines' => $remaining->map(fn ($t) => $t->title.' ('.collect([
                $t->status === 'doing' ? 'en cours' : null,
                $t->due_date ? ($t->due_date->lt(today()) ? 'en retard, ' : '').'échéance '.$fr($t->due_date, 'j M') : null,
            ])->filter()->implode(', ').')')->values()->all()],
            ['key' => 'upcoming', 'title' => $week ? 'La semaine prochaine' : 'Demain', 'lines' => $upcoming->map(fn ($t) => $t->kind === 'meeting' && $t->meeting_at
                ? 'Réunion : '.$t->title.' ('.$fr($t->meeting_at, $week ? 'l j F, H\hi' : 'H\hi').')'
                : $t->title.($week ? ' (échéance '.$fr($t->due_date, 'l j M').')' : ''))->values()->all()],
        ];

        return [
            'title' => $week ? 'Bilan de la semaine du '.$fr($from, 'j F').' au '.$fr($to, 'j F Y') : 'Bilan du '.$fr($from, 'l j F Y'),
            'counts' => [
                'done' => $done->count(), 'steps' => $events->where('type', 'step')->count(),
                'followups' => $events->where('type', 'followup')->count(), 'added' => $events->where('type', 'created')->count(),
            ],
            'sections' => array_values(array_filter($sections, fn ($s) => $s['lines'] !== [])),
            'comments' => $notes->map(fn ($n) => ['day' => $n->day->toDateString(), 'label' => ucfirst($fr($n->day, 'l j F')), 'text' => $n->note])->values()->all(),
        ];
    }

    /** Le bilan en texte brut : pour un mail, une messagerie, ou un fichier .txt. */
    public static function text(array $summary, bool $week): string
    {
        $lines = [$summary['title'], ''];
        foreach ($summary['sections'] as $s) {
            $lines[] = "{$s['title']} (".count($s['lines']).')';
            foreach ($s['lines'] as $l) {
                $lines[] = "- {$l}";
            }
            $lines[] = '';
        }
        if ($summary['comments']) {
            $lines[] = 'Commentaire';
            foreach ($summary['comments'] as $c) {
                $lines[] = $week ? "{$c['label']} : {$c['text']}" : $c['text'];
            }
        }

        return rtrim(implode("\n", $lines))."\n";
    }
}
