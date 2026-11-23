<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Un fait du journal des tâches (démarrée, étape cochée, relance, terminée…), source du bilan. */
class TaskEvent extends Model
{
    public const TYPES = ['created', 'started', 'step', 'waiting', 'followup', 'received', 'done', 'reopened'];

    protected $fillable = ['user_id', 'task_id', 'title', 'type', 'detail'];
}
