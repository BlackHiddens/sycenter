<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Task extends Model
{
    /** Une tâche terminée quitte le tableau après ce nombre de jours, même sans archivage manuel. */
    public const ARCHIVE_AFTER_DAYS = 7;

    protected $fillable = ['user_id', 'title', 'notes', 'status', 'priority', 'tag', 'due_date', 'position', 'completed_at', 'recurrence', 'steps', 'archived_at', 'icon', 'hue', 'waiting_for', 'waiting_since', 'follow_up_on', 'follow_ups',
        'kind', 'meeting_at', 'meeting_minutes', 'location', 'attendees', 'size', 'waiting_kind', 'started_at'];

    /** Jours d'attente avant de proposer une relance. */
    public const FOLLOW_UP_DAYS = 3;

    public const ICONS = ['server', 'database', 'bug', 'rocket', 'refresh', 'shield', 'key', 'mail', 'phone', 'users', 'calendar', 'file', 'graduation', 'clipboard', 'wrench', 'settings', 'search', 'chart', 'alert', 'lightbulb', 'package', 'monitor', 'message', 'coffee'];

    public const HUES = ['blue', 'violet', 'green', 'amber', 'rose', 'slate'];

    /** Taille d'une tâche, à la louche : pas d'heures à saisir, juste « c'est un gros morceau ». */
    public const SIZES = ['quick', 'half', 'long'];

    /** Ce qu'on attend : une personne se relance, le reste se vérifie. */
    public const WAITING_KINDS = ['person', 'delivery', 'validation', 'date', 'other'];

    /**
     * Journal tenu tout seul, quel que soit le chemin (tableau, Démarrer, Notes, Veille…) : création, changement
     * de colonne, étape cochée, relance. C'est la matière du bilan du jour et de la semaine.
     */
    protected static function booted(): void
    {
        static::created(fn (Task $t) => $t->log('created'));

        static::updated(function (Task $t) {
            if ($t->wasChanged('status')) {
                $from = $t->getOriginal('status');
                $type = match (true) {
                    $t->status === 'done' => 'done',
                    $t->status === 'waiting' => 'waiting',
                    $from === 'done' => 'reopened',
                    $from === 'waiting' => 'received',
                    $t->status === 'doing' => 'started',
                    default => null,
                };
                if ($type) {
                    $t->log($type, $type === 'waiting' ? $t->waiting_for : null);
                }
            }
            if ($t->wasChanged('steps')) {
                $before = collect($t->getOriginal('steps') ?? [])->where('done', true)->pluck('text')->all();
                foreach (collect($t->steps ?? [])->where('done', true) as $step) {
                    if (! in_array($step['text'], $before, true)) {
                        $t->log('step', $step['text']);
                    }
                }
            }
            if ($t->wasChanged('follow_ups') && $t->follow_ups > (int) $t->getOriginal('follow_ups')) {
                $t->log('followup', $t->waiting_for);
            }
        });
    }

    private function log(string $type, ?string $detail = null): void
    {
        TaskEvent::create([
            'user_id' => $this->user_id, 'task_id' => $this->id, 'title' => mb_substr($this->title, 0, 160),
            'type' => $type, 'detail' => $detail !== null ? mb_substr($detail, 0, 200) : null,
        ]);
    }

    protected function casts(): array
    {
        return ['due_date' => 'date:Y-m-d', 'completed_at' => 'datetime', 'archived_at' => 'datetime', 'steps' => 'array', 'waiting_since' => 'date:Y-m-d', 'follow_up_on' => 'date:Y-m-d', 'meeting_at' => 'datetime:Y-m-d\\TH:i', 'started_at' => 'datetime'];
    }

    /** Dans l'archive : rangée à la main, ou terminée depuis plus de ARCHIVE_AFTER_DAYS jours. */
    public function scopeArchived(Builder $query): Builder
    {
        return $query->where(fn ($q) => $q->whereNotNull('archived_at')
            ->orWhere(fn ($q) => $q->where('status', 'done')->where('completed_at', '<', now()->subDays(self::ARCHIVE_AFTER_DAYS))));
    }

    /** Sur le tableau : tout ce qui n'est pas dans l'archive. */
    public function scopeOnBoard(Builder $query): Builder
    {
        return $query->whereNull('archived_at')
            ->where(fn ($q) => $q->where('status', '!=', 'done')->orWhereNull('completed_at')
                ->orWhere('completed_at', '>=', now()->subDays(self::ARCHIVE_AFTER_DAYS)));
    }

    /**
     * État déduit des étapes cochées : toutes faites, la tâche est terminée ; une seule faite, elle est en cours ;
     * aucune faite alors qu'elle était terminée, elle revient à faire. Une tâche en attente le reste tant que
     * tout n'est pas coché : c'est la réponse attendue qui la débloque, pas une étape.
     */
    public static function statusFromSteps(string $current, array $steps): string
    {
        $done = collect($steps)->where('done', true)->count();

        return match (true) {
            $steps === [] => $current,
            $done === count($steps) => 'done',
            $current === 'waiting' => 'waiting',
            $done > 0 => 'doing',
            $current === 'done' => 'todo',
            default => $current,
        };
    }
}
