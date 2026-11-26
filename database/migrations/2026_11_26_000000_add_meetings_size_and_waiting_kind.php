<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tâches : les réunions (date, durée, lieu, participants), la taille d'une tâche (rapide, demi-journée, gros morceau),
 * ce qu'on attend (une personne, une livraison, une validation, une date…) et le jour où la tâche a été commencée.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $t) {
            $t->string('kind', 10)->default('task');          // task | meeting
            $t->dateTime('meeting_at')->nullable();
            $t->unsignedSmallInteger('meeting_minutes')->nullable();
            $t->string('location', 160)->nullable();          // salle, ou lien de visio
            $t->string('attendees', 200)->nullable();         // participants, séparés par des virgules
            $t->string('size', 8)->nullable();                // quick | half | long
            $t->string('waiting_kind', 12)->nullable();       // person | delivery | validation | date | other
            $t->timestamp('started_at')->nullable();          // passage en cours (pour « en cours depuis »)
        });
    }

    public function down(): void
    {
        Schema::table('tasks', function (Blueprint $t) {
            $t->dropColumn(['kind', 'meeting_at', 'meeting_minutes', 'location', 'attendees', 'size', 'waiting_kind', 'started_at']);
        });
    }
};
