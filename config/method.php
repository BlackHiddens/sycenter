<?php

// Page Méthode de l'app Tâches : conseils d'organisation pour un chargé d'application qui oublie facilement.
// Proposition de Claude, à ajuster avec Kevin. Une courte phrase chacun : on applique, on ne lit pas un livre.
// action : focus (mode Démarrer), report-day / report-week (bilan), notebook (carnet), board (tableau).
return [
    'moments' => [
        'morning' => ['name' => 'Le matin', 'icon' => 'sunrise', 'color' => '#D97706'],
        'priorities' => ['name' => 'Prioriser', 'icon' => 'flame', 'color' => '#DC2626'],
        'during' => ['name' => 'Pendant la journée', 'icon' => 'zap', 'color' => '#2563EB'],
        'waiting' => ['name' => 'Attentes et relances', 'icon' => 'hourglass', 'color' => '#7C3AED'],
        'evening' => ['name' => 'Fin de journée', 'icon' => 'moon', 'color' => '#475569'],
        'week' => ['name' => 'La semaine', 'icon' => 'calendar', 'color' => '#047857'],
        'job' => ['name' => 'Mon métier', 'icon' => 'app', 'color' => '#0E7490'],
    ],

    'advices' => [
        ['key' => 'start', 'moment' => 'morning', 'title' => 'Ne choisis pas, démarre', 'text' => 'Le mode Démarrer te sert la bonne tâche, une à la fois : retards, relances, puis le reste.', 'action' => 'focus'],
        ['key' => 'empty-head', 'moment' => 'morning', 'title' => 'Vide ta tête d’abord', 'text' => 'Cinq minutes : tout ce qui traîne dans ta tête devient une tâche rapide, sans trier. Le tri vient après.', 'action' => 'board'],
        ['key' => 'three', 'moment' => 'morning', 'title' => 'Trois choses, pas plus', 'text' => 'Choisis les trois tâches qui feraient de ta journée une bonne journée. Le reste est du bonus.', 'action' => null],

        ['key' => 'blocks', 'moment' => 'priorities', 'title' => 'Ce qui bloque d’abord', 'text' => 'Urgent n’est pas important : passe d’abord ce qui bloque des utilisateurs ou des collègues.', 'action' => null],
        ['key' => 'slice', 'moment' => 'priorities', 'title' => 'Découpe en étapes', 'text' => 'Une tâche qui fait peur se découpe en étapes de 15 minutes. La première doit être ridiculement facile.', 'action' => null],
        ['key' => 'limit', 'moment' => 'priorities', 'title' => 'Trois en cours, maximum', 'text' => 'Au-delà, tu t’éparpilles. Termine ou mets en attente avant d’en commencer une autre.', 'action' => 'board'],

        ['key' => 'interrupt', 'moment' => 'during', 'title' => 'Une interruption, une tâche', 'text' => 'Un appel, un mail, un collègue au bureau : note-le en tâche rapide tout de suite, puis reprends où tu en étais.', 'action' => 'board'],
        ['key' => 'focus-block', 'moment' => 'during', 'title' => 'Des blocs de concentration', 'text' => '45 minutes sur une seule tâche, messagerie fermée, puis 5 minutes de pause.', 'action' => null],
        ['key' => 'note-it', 'moment' => 'during', 'title' => 'Note la commande qui a marché', 'text' => 'Elle va dans le Carnet tout de suite, pas « plus tard » : plus tard, tu l’auras oubliée.', 'action' => 'notebook'],

        ['key' => 'who-when', 'moment' => 'waiting', 'title' => 'Toujours un quoi et une date', 'text' => 'Quand tu attends une personne, une livraison ou une validation, passe la tâche en attente : quoi, et quand faire le point. Sinon ça s’oublie.', 'action' => 'board'],
        ['key' => 'short-chase', 'moment' => 'waiting', 'title' => 'Une relance courte et datée', 'text' => '« Je reviens vers toi pour X, demandé le 12. As-tu un retour ? » Une ligne suffit.', 'action' => null],

        ['key' => 'daily-review', 'moment' => 'evening', 'title' => 'Bilan de cinq minutes', 'text' => 'Avant de partir, regarde ton bilan du jour : ce qui est fait, ce qui attend, ce qui reste.', 'action' => 'report-day'],
        ['key' => 'prepare', 'moment' => 'evening', 'title' => 'Prépare demain', 'text' => 'Choisis la première tâche de demain et écris sa prochaine étape. Demain matin, tu n’auras qu’à démarrer.', 'action' => 'board'],

        ['key' => 'friday', 'moment' => 'week', 'title' => 'La revue du vendredi', 'text' => 'Archive le terminé, relance ce qui traîne, regarde les échéances de la semaine suivante.', 'action' => 'board'],
        ['key' => 'share', 'moment' => 'week', 'title' => 'Montre ton avancement', 'text' => 'Le bilan de la semaine se copie en un clic pour ton responsable : ton travail devient visible.', 'action' => 'report-week'],

        ['key' => 'trace', 'moment' => 'job', 'title' => 'Trace chaque intervention', 'text' => 'Mise à jour, incident, paramétrage : une tâche avec son image. Dans trois mois, tu sauras ce qui a été fait et quand.', 'action' => null],
        ['key' => 'release', 'moment' => 'job', 'title' => 'Une liste pour chaque mise en production', 'text' => 'Prévenir, sauvegarder, tester, garder le retour arrière prêt : écris-le en étapes une fois, puis « Dupliquer » la tâche à chaque mise en production.', 'action' => 'board'],
        ['key' => 'meeting-out', 'moment' => 'during', 'title' => 'Une réunion se termine par des actions', 'text' => 'Avant de clôturer la réunion, note ses suites en étapes ou en tâches, avec un nom et une date.', 'action' => null],
        ['key' => 'big-first', 'moment' => 'priorities', 'title' => 'Le gros morceau le matin', 'text' => 'Une tâche marquée « gros morceau » passe quand tu es frais ; les tâches rapides remplissent les creux.', 'action' => null],
        ['key' => 'users-first', 'moment' => 'job', 'title' => 'Prévenir avant, pas après', 'text' => 'Une coupure annoncée la veille passe bien ; la même, découverte par les utilisateurs, devient un incident.', 'action' => null],
    ],
];
