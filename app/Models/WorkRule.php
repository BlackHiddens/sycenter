<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Une règle de travail que la personne se donne, rangée par moment (page Méthode). */
class WorkRule extends Model
{
    protected $fillable = ['user_id', 'moment', 'title', 'body'];
}
