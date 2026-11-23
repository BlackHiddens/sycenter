<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Bilan et méthode de l'app Tâches : le journal de ce qui a été fait (pour le bilan du jour ou de la semaine),
 * le commentaire libre d'une journée, et les règles de travail que chacun se donne.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('task_events', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->foreignId('task_id')->nullable()->constrained()->nullOnDelete();
            $t->string('title', 160);           // titre de la tâche au moment du fait (elle peut être renommée ou supprimée)
            $t->string('type', 20);             // created, started, step, waiting, followup, received, done, reopened
            $t->string('detail', 200)->nullable(); // texte de l'étape, personne attendue…
            $t->timestamps();
            $t->index(['user_id', 'created_at']);
        });

        Schema::create('task_days', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->date('day');
            $t->text('note');
            $t->timestamps();
            $t->unique(['user_id', 'day']);
        });

        Schema::create('work_rules', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('moment', 20);
            $t->string('title', 120);
            $t->string('body', 600)->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('work_rules');
        Schema::dropIfExists('task_days');
        Schema::dropIfExists('task_events');
    }
};
