<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Le commentaire libre d'une journée, repris dans le bilan. */
class TaskDay extends Model
{
    protected $fillable = ['user_id', 'day', 'note'];

    protected function casts(): array
    {
        return ['day' => 'date:Y-m-d'];
    }
}
