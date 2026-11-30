# Sycenter

Plateforme personnelle de Kevin (marque : Sykerio). Un seul espace, plusieurs petites apps derrière un
lanceur d'icônes. En ligne sur https://sykerio.com. Kevin est le seul propriétaire ; lui seul crée des comptes.

## Travailler avec Kevin

- Écrire en français, le tutoyer, être franc : dire quand on n'est pas d'accord ou quand quelque chose n'est pas vérifié.
- Il valide sur le rendu. Il attend une interface très soignée, graphique, avec peu de texte.
- Il ne lit pas le code : expliquer ce que ça change pour lui, pas comment c'est fait.
- Toute l'interface est en français. Les pages de profil et de réinitialisation du mot de passe du kit sont encore en anglais.

## Pile technique

Laravel 12 (PHP 8.3) · Inertia 2 · React 19 + TypeScript · Tailwind 4 · composants shadcn (`resources/js/components/ui`) ·
Dompdf pour les PDF · MySQL en production, SQLite en mémoire pour les tests (PHPUnit, pas Pest).
Base de départ : `laravel/react-starter-kit`. L'ancien starter Metronic / Laravel 10 a été supprimé à la demande de Kevin.

```bash
composer install && npm install && cp .env.example .env && php artisan key:generate
php artisan migrate && php artisan sycenter:owner mail@exemple.fr "Nom"   # compte propriétaire
composer run dev          # serveur + Vite
php artisan test          # 53 tests, tous dans tests/Feature (PlatformTest couvre la plateforme)
npm run contrast          # contraste WCAG des thèmes, doit rester à 100 %
npx tsc --noEmit && vendor/bin/pint
```

## Plateforme

- **Registre d'apps** : `config/apps.php`. Ajouter une app = une entrée (nom, icône, couleur, route) + ses routes sous le
  middleware `app:<clé>` (`EnsureAppAccess`). `active => false` l'affiche en « à venir ».
- **Droits** (`app/Models/User.php`) : `role` = `owner` | `user` | `viewer`, et `apps` = liste JSON des clés autorisées.
  `canUse(app)` : le propriétaire a tout ; `owner_only` (l'app Accès) lui est réservée. `canWrite()` est faux pour `viewer`,
  qui consulte et télécharge sans rien modifier. Pas de paquet de permissions : c'est volontairement simple.
- **Non référencé** (demande de Kevin) : toute réponse porte `X-Robots-Tag: noindex…` (middleware global `NoIndex`,
  et `public/.htaccess` pour les fichiers statiques), plus la balise meta `robots` dans `app.blade.php`. `robots.txt`
  refuse les robots d'IA mais **laisse passer les moteurs de recherche** : ils doivent pouvoir lire le `noindex` pour
  retirer les anciennes pages du site vitrine. Ne pas le changer en `Disallow: /` général.
- **Pas d'inscription publique** : la route `/register` n'existe pas. Le propriétaire ne peut ni être modifié, ni supprimé,
  ni supprimer son propre compte.
- **Données partagées avec React** (`HandleInertiaRequests`) : `auth.user`, et `apps` (ce que l'utilisateur voit, avec `href`
  nul si l'app est à venir, et `badge` = nombre d'éléments en attente, utilisé par Tâches).
- **Mise en page** (`resources/js/layouts/app-layout.tsx`) : rail d'icônes à gauche (une par app, thème, compte), panneau
  secondaire optionnel propre à l'app (`panel`, `panelTitle`), puis en-tête (`title`, `actions`) et contenu.
  Briques visuelles communes dans `resources/js/components/sy.tsx` (`Pill`, `IconTile`, `PanelSection`, classes de tableau).

## Design

Inspiré du template ReUI « clinic » (shadcn) : palette neutre, cartes à coins de 14 px, la couleur est réservée aux icônes
d'app et aux états. Ne pas copier le code de ce template, seulement son langage visuel.

- **Marque Sycenter** (`components/app-logo-icon.tsx`, `public/images/sycenter-mark.svg`, `favicon.svg/.ico`,
  `apple-touch-icon.png`) : un S carré en trois barres sur tuile anthracite, barre du haut verte. Elle reprend le E à
  trois barres du logo Sykerio. Couleurs de marque fixes, indépendantes du thème. Plus aucune trace du logo Laravel.
- **Connexion** (`layouts/auth/auth-simple-layout.tsx`) : fond de vagues géométriques en dérive lente
  (`components/geo-waves.tsx`, canevas, couleurs du thème, fixe si « moins d'animations »), formulaire sur carte
  translucide.
- **Trois thèmes** dans `resources/css/app.css` : `:root` (clair), `.dark`, `.sykerio`. Choix mémorisé par appareil
  (`use-appearance.tsx`), bouton palette dans le rail.
- **Sykerio** = rail anthracite `#272727` + contenu clair + vert de marque `#00A478` (couleurs du logo,
  `public/images/sykerio.png`). Le vert exact ne passe pas en texte blanc sur fond clair (3,2:1) : sur fond clair on
  utilise `#007A59`. Kevin est au courant.
- **Règle des 100 %** : toute couleur passe par un jeton du thème, et `npm run contrast` (`scripts/contrast.mjs`) doit
  rester à 60/60. Ajouter un jeton = l'ajouter dans les trois thèmes et dans le script. Ne pas coder de couleur en dur
  dans un composant, sauf les couleurs d'icônes d'app (non textuelles).
- Tout écran doit tenir à 400 px de large sans défilement horizontal. Piège récurrent : une grille CSS sans colonne
  explicite s'élargit avec son contenu ; mettre `grid-cols-[minmax(0,1fr)]` et `min-w-0`.
  Pour les textes, utiliser `[overflow-wrap:anywhere]` et non `break-words` : un chemin ou une adresse sans espaces
  (commande, chemin réseau) élargissait sinon la carte au-delà de sa colonne.
- **Petits écrans** (Kevin travaille parfois sur un portable) :
  - *Densité* : la taille de base passe à 15 px sous 1440 px de large et à 14 px entre 768 et 1100 px
    (`app.css`). Tout est en `rem`, donc tout se compacte d'un coup ; **ne pas réintroduire de tailles en `px`** dans
    les classes (seuls les traits de 1 à 3 px). Les seuils `md:`/`xl:` restent calés sur la vraie largeur d'écran.
  - *Panneau de l'app* : colonne de 16 rem repliable à partir de 1400 px (choix mémorisé), tiroir ouvert par un bouton
    dans l'en-tête en dessous (`app-layout.tsx`).
  - *Téléphone* : le rail devient une barre en bas de l'écran ; les apps « à venir » y sont masquées.
  - *Documents* : sous 1280 px, bascule « Saisie / Aperçu » au lieu d'empiler les deux.
  - *Fenêtre d'une tâche* : à partir de 1024 px, deux colonnes (étapes à gauche, fiche à droite) dans une fenêtre
    large (jusqu'à 72 rem) qui tient dans l'écran, chaque colonne défilant seule si besoin. Kevin trouvait la fenêtre
    étroite et le défilement désagréable. En dessous, tout s'empile.

## App Documents

Un document = une ligne `documents` (`type`, `title`, `version`, `status` brouillon/généré, `data` JSON libre).
L'assistant (`resources/js/pages/documents/edit.tsx`) est générique : étape Contexte, étapes du modèle, étape Génération.
Le brouillon est enregistré à chaque changement d'étape ; la validation serveur bloque le passage à l'étape suivante.

Un modèle de document, c'est quatre endroits à garder alignés :

1. `config/documents.php` : nom, couleur, `active`, et `defaults` (contenu initial). Les `defaults` complètent aussi les
   documents créés avant l'ajout d'un champ (`DocumentController::data`), donc **tout nouveau champ doit y figurer**.
2. `DocumentController::rules()` : règles de validation et libellés français par type.
3. `resources/js/pages/documents/forms/<type>.tsx` : étapes, phrase d'introduction par étape, champs, aperçu en direct.
   À déclarer dans `forms` de `edit.tsx`. Composants de champ dans `components/doc-form.tsx` ; chaque champ a un `hint`
   (aide affichée sous le champ : Kevin veut comprendre quoi écrire sans deviner).
4. `resources/views/documents/<type>.blade.php` : le PDF, qui étend `_layout.blade.php` (page de garde, sommaire,
   fiche, en-tête et pied de page). **Les PDF sont neutres** : noir, gris et filets fins, sans logo ni vert Sykerio
   (demande de Kevin : ce sont des documents pour ses clients). Le gabarit et utilise `_h`, `_kv`, `_rows`. Dompdf : pas de flexbox ni de grille, mise en page
   par tableaux et `inline-block` ; police DejaVu Sans.

Page 2 de chaque PDF : sommaire puis **« En bref »** (chiffres clés `$brief` et points d'attention `$attention`,
calculés dans chaque vue de modèle). Pas de fiche qui répète la page de garde : Kevin veut des documents pertinents
sans être indigestes. Exemple réel : le dossier d'architecture de Sycenter lui-même
(`database/examples/sycenter-architecture.json`, déposé dans le compte du propriétaire par
`php artisan sycenter:example-architecture`, sans doublon ; un test vérifie qu'il respecte les règles du formulaire).

Modèles actifs : `network` (architecture réseau, avec schéma de topologie) et `software` (architecture logicielle, avec
schéma en couches). `pra` est déclaré mais inactif. Le contenu des formulaires est une proposition de Claude : Kevin n'a
pas fourni de trame et a demandé de ne pas insister là-dessus pour l'instant. Niveau visé : couvrir tous les aspects
d'un dossier d'architecture sans entrer dans le détail. Sortie PDF seulement ; l'export DOCX n'existe pas.

## App Tâches

Personnelle : chacun ne voit que ses tâches et ses fiches, propriétaire compris. Kevin se décrit comme peu structuré et
oublie les étapes de traitement : l'app doit montrer **où il en est** d'un coup d'œil, par le dessin plus que par le texte.

Kevin est **chargé d'application salarié** : mémoire qui flanche, ne sait plus par quoi commencer, oublie les relances.
Il retient **l'image** d'un sujet, pas son titre : tout doit rester graphique.

- **Image de chaque tâche** (`components/task-visual.tsx`, colonnes `icon`, `hue`) : pictogramme métier (mise à jour,
  incident, recette, formation…) sur une tuile colorée. Sans choix, initiale du titre et couleur de l'étiquette (les
  tâches d'un même sujet se ressemblent). Listes alignées sur `Task::ICONS` / `Task::HUES`. Teintes assez foncées pour
  du blanc dessus.
- **En attente** (4e colonne, statut `waiting`, colonnes `waiting_for`, `waiting_kind`, `waiting_since`, `follow_up_on`,
  `follow_ups`) : passer une tâche en attente demande « j'attends quoi ? » : une personne, une livraison, une validation,
  une date ou autre chose (`Task::WAITING_KINDS`, libellés dans `waitingKinds` de `task-visual.tsx`). L'**anneau** se
  remplit jusqu'à la date de relance (bleu, ambre quand c'est le moment, rouge si très dépassé) et montre les initiales
  d'une personne, sinon le pictogramme du type. Une personne se relance (« Relancer », « Reçu ») ; le reste se vérifie
  (« Vérifier » / « Faire le point », « Arrivé », « Validé », « Débloqué »). Le report vaut `Task::FOLLOW_UP_DAYS` jours.
  Les étapes cochées ne sortent pas de l'attente. Relances dues : dans la pastille et dans « Maintenant ».
- **Démarrer** (`components/task-focus.tsx`) : une seule grande carte à la fois, file figée à l'ouverture
  (`focusQueue`, ordre `byUrgency`, aussi utilisé par « Maintenant ») : retards, relances dues et réunion imminente,
  échéances et réunions du jour, **priorités hautes** (même déjà commencées), tâches entamées, puis le reste ; à rang
  égal, la priorité départage (haute, normale, basse), puis l'heure ou l'échéance. Kevin avait remarqué que la priorité
  ne changeait pas l'ordre : c'est corrigé. Chaque carte dit pourquoi elle passe (`reasonFor`). Gestes : Étape faite /
  C'est fait (Réunion tenue), J'attends, Plus tard.
- **Priorité visible** : flamme rouge sur l'image de la tâche, bordure gauche rouge et pastille « Prioritaire » ;
  une priorité basse a une bordure grise et passe en dernier. Choix par trois boutons dans le formulaire.
- **Taille à la louche** (`size` : rapide, demi-journée, gros morceau ; `Task::SIZES`) au lieu d'heures saisies (Kevin
  n'a ni la discipline ni des estimations justes : avis donné et accepté). « En cours depuis N j » vient de `started_at`,
  posé au passage en cours et effacé au retour à faire.
- **Réunions** (`kind = meeting`, `meeting_at`, `meeting_minutes`, `location`, `attendees`) : carte au design apaisé
  (fond teinté bleu-vert `MEETING`, coins arrondis, bloc d'agenda jour/heure, pastilles des participants), pas
  d'échéance ni de taille. Les étapes servent à préparer et noter les suites. Une réunion répétée garde son heure.
  Le formulaire bascule Tâche / Réunion ; repasser en tâche efface horaire et lieu.
- **Dupliquer** (`tasks.duplicate`) : copie à faire, étapes décochées, pour une procédure qui revient (remplace l'ancien
  import d'une fiche du Carnet en étapes, retiré : Kevin ne comprenait pas cette liste déroulante).
- **Supprimer depuis la carte** : corbeille, premier clic « Supprimer ? », second clic pour confirmer (3 s).
- **Étapes** (`steps`, JSON `[{text, done}]` sur la tâche ; dessin dans `components/task-steps.tsx`) : barre segmentée sur
  chaque carte, et sous la barre la **prochaine étape**, cochable d'un clic. Dans la fenêtre d'une tâche, un parcours
  vertical (pastilles reliées) enregistré à chaque clic par `tasks.steps`.
- **La tâche avance seule** (`Task::statusFromSteps`, recopiée côté React pour l'affichage immédiat) : une étape cochée →
  En cours ; toutes cochées → Terminé ; tout décoché depuis Terminé → À faire. Le formulaire de la tâche n'envoie jamais
  les étapes (`update()` les ignore) pour ne pas écraser ce qui a été coché entre-temps.
- **Tableau** (`tasks/index.tsx`, `TaskController`) : colonnes À faire / En cours / Terminé, glisser-déposer avec ordre
  enregistré (`tasks.move`), flèches et pastille ronde pour la même chose au clavier ou sur mobile, ajout rapide.
  Au-delà de 3 tâches En cours, la colonne affiche un avertissement (`MAX_DOING`).
- **Carte « Maintenant »** : retards, tâches entamées, échéances du jour, priorités hautes, avec leur prochaine étape.
- **Répétition** : une tâche `recurrence` (daily/weekly/monthly) terminée crée la suivante, étapes décochées, et perd sa
  propre répétition (`settle()`), ce qui évite les doublons si on la rouvre.
- **Archive** (`tasks/archive.tsx`) : une tâche y est si `archived_at` est rempli (bouton sur la carte, la fenêtre, ou
  « tout archiver » sur la colonne Terminé) ou si elle est terminée depuis plus de 7 jours (`Task::ARCHIVE_AFTER_DAYS`,
  scopes `archived` / `onBoard`). Depuis l'archive : remettre à faire (étapes décochées), supprimer, ou tout vider.
  Graphique des tâches terminées sur 12 semaines.
- **Série** : jours consécutifs avec au moins une tâche terminée, plus un graphique sur 7 jours.
- **Carnet** (`tasks/practices.tsx`, `PracticeController`, table `practices`, composants dans `components/notebook.tsx`) :
  le carnet de poche de Kevin, **pas un outil de révision** (il l'a précisé) : commandes souvent utilisées mais vite
  oubliées, petites astuces. But unique : retrouver vite et copier en un clic. Une copie appelle `practices.used`
  (`fetch` hors Inertia) qui incrémente `uses` / `last_used_at` ; les plus copiées passent en tête (`scopeHandy`).
  Pictogramme terminal pour une commande (`isCode` : catégorie technique ou contenu qui commence comme une commande),
  ampoule pour une astuce, couleur par catégorie. Recherche sans accents, tous les mots ; touche `/` pour chercher.
  Une carte « Carnet » sur le tableau des tâches cherche et copie sans changer de page (3 résultats).
- **Journal** (`task_events`, tenu par `Task::booted()` quel que soit le chemin : tableau, Démarrer, Notes, Veille) :
  `created`, `started`, `step` (texte de l'étape), `waiting` (qui), `followup`, `received`, `done`, `reopened`. Titre
  recopié (la tâche peut être renommée ou supprimée). L'occurrence suivante d'une tâche répétée n'est pas notée
  (`Task::withoutEvents`). Le journal a démarré le 23/11/2026 : avant, seul `completed_at` est connu.
- **Bilan** (`tasks/report.tsx`, `ReportController`, `?period=day|week&date=`) : chiffres (terminées, étapes,
  relances, ajoutées), fil de la journée (faits posés sur les heures) ou barres empilées par jour pour la semaine,
  puis Terminé, Avancé (barre d'étapes + étapes cochées), En attente, Ajouté, **Reste à faire / Reste cette semaine**
  (en cours, en retard, échéance d'ici la fin de la période) et **Demain / La semaine prochaine** (seulement la période
  suivante : Kevin trouvait étrange de voir les tâches de la semaine annoncées pour la suivante), et un **commentaire libre par
  jour** (`task_days`), plus une section Réunions. Le contenu à partager est calculé une seule fois par
  `App\Services\TaskReport` (prop `summary`) : « Copier » met une liste dans le presse-papiers (HTML avec titres et
  puces pour Outlook ou Teams, texte brut sinon), « Exporter » donne un PDF sobre et neutre
  (`resources/views/reports/tasks.blade.php`, Dompdf) ou un `.txt` (`tasks.report.export?format=pdf|txt`), ou
  l'impression du navigateur (rail, panneau et boutons en `print:hidden`).
- **Méthode** (`tasks/method.tsx`, `MethodController`, `config/method.php`) : conseils d'organisation rangés par moment
  (matin, prioriser, pendant la journée, attentes, fin de journée, semaine, métier), proposés par Claude, chacun avec
  un bouton pour l'appliquer (`?focus=1` ouvre Démarrer sur le tableau). Kevin y ajoute **ses propres règles**
  (`work_rules`). Ce n'est pas le Carnet : le Carnet garde des commandes, la Méthode dit comment s'organiser.
  Sur le tableau, un **conseil du moment** (`adviceForNow` dans `components/method.tsx`) : relances dues, plus de
  3 en cours, vendredi après-midi, après 16 h, avant 10 h, sinon un conseil qui change chaque heure ; bouton « un autre »
  pour faire défiler (Kevin voulait en voir plus souvent de différents) ; masquable jusqu'au lendemain.
- **Pastille** sur le rail et l'accueil : tâches du tableau à échéance atteinte + relances dues.

Fuseau de l'application : Europe/Paris (les séries et échéances en dépendent).

## App Notes

Personnelle. Kevin pense en dessinant avant d'écrire : une note est une **feuille de dessin libre** (Excalidraw 0.18.1,
licence MIT, version figée), et on retrouve une note par son dessin, sa couleur et ses liens plus que par son titre.

- **Éditeur** (`notes/edit.tsx`) : Excalidraw dans la mise en page habituelle, en français, thème clair/sombre suivi.
  Enregistrement automatique une seconde après chaque vraie modification (`notes.scene`, en `fetch` hors Inertia) :
  dessin en JSON, texte extrait (recherche, export) et vignette PNG produite par le navigateur. Une pastille d'état
  dit « Enregistré » / « Non enregistré ». Rôle `viewer` : toile en lecture seule.
- **Modèles de départ** (`notes/templates.ts`, clés dans `config/notes.php`) : carte mentale, processus, matrice 2 × 2,
  comparaison. Ils sont passés dans `initialData` (un `updateScene` trop tôt est écrasé par le chargement initial), puis
  les textes sont **remesurés une fois la police manuscrite chargée** (sinon libellés rognés) et le dessin est cadré.
  Les flèches sont calculées de bord à bord. La police Excalifont n'a pas tous les symboles (pas de « → »).
- **Couleurs = thèmes** (`config/notes.php`) : six couleurs nommées, filtre dans le panneau.
- **Liens entre notes** : un élément du dessin dont le lien pointe vers `/notes/{id}`. Le serveur recalcule la liste
  (`Note::linksIn`, colonne `links`) ; le panneau montre liens sortants et entrants. Un clic sur un tel lien navigue
  dans l'app (`onLinkOpen`).
- **Retrouver** (`notes/index.tsx`) : galerie de vignettes, recherche dans le texte des dessins avec extrait surligné,
  et **carte** (`components/note-map.tsx`) : îlots par couleur, notes reliées par leurs liens, disposition par
  simulation de forces calculée une fois.
- **Intégration** : le texte sélectionné devient une tâche (1re ligne = titre, suivantes = étapes).
- **Export** : PNG, SVG, texte (Markdown), fichier `.excalidraw` réimportable. Pas de PDF pour l'instant.
- **Construction** : `resources/js/pages/notes/edit.tsx` est déclaré comme entrée dans `vite.config.js`, sinon Rollup le
  fond dans un morceau d'Excalidraw et Laravel ne trouve plus la page. Les polices latines d'Excalidraw sont servies
  depuis `public/excalidraw/fonts` (`npm run excalidraw:fonts`, chemin donné par `window.EXCALIDRAW_ASSET_PATH` dans
  `app.blade.php`) ; la police chinoise (13 Mo) est volontairement absente.

## App Veille

Actualités par thème pour le métier de Kevin : **Développement** (son thème principal, affiché en premier),
**Cybersécurité**, **Windows**. Ce sont de vrais flux RSS/Atom : les articles changent avec l'actualité. Cartes avec
image, source, court titre et résumé de quelques lignes ; un clic ouvre l'article dans un nouvel onglet.

- **Chacun ses flux** (`feed_sources`, par utilisateur ; articles dans `feed_items`, supprimés avec leur flux) :
  ajouter, renommer, changer de thème, retirer, depuis le panneau. À la première visite, la liste de départ de
  `config/veille.php` est posée (13 flux) ; ensuite seul l'utilisateur la modifie. 40 flux au plus. Les thèmes, eux,
  sont fixes (`config/veille.php` : nom, couleur, pictogramme).
- **Ajouter un flux** : l'adresse d'un site suffit (`FeedReader::discover` lit la page et suit son
  `<link rel="alternate" type="application/rss+xml">`). Nom et langue repris du flux si non saisis. Doublon refusé.
- **Garde-fou** (`FeedReader::isPublic`) : un flux ne doit jamais faire lire au serveur une adresse interne
  (localhost, réseau privé) ; vérifié à l'ajout, à chaque lecture et à chaque redirection. Réglage
  `VEILLE_BLOCK_PRIVATE`, actif par défaut : ne le couper que sur un poste sans DNS direct (l'environnement cloud
  de Claude sort par un proxy, d'où `VEILLE_BLOCK_PRIVATE=false` dans le `.env` local). Jamais en production.
- **Lecture** : **pas de tâche planifiée** (Kevin n'en veut pas). À l'ouverture de l'app, si un flux a été lu il y a
  plus de 10 min, la page appelle `veille.refresh` en arrière-plan (`fetch`) puis recharge ses articles. Flux lus en
  parallèle (délai de 10 s), une lecture par minute et par personne au plus. Motif d'échec gardé sur le flux
  (`error`, triangle dans le panneau). Articles gardés 30 jours, 15 par flux et par lecture.
  `php artisan sycenter:veille` relit tout et affiche le résultat par flux (contrôle en production via une tâche
  planifiée temporaire, à supprimer aussitôt).
- **Lecture des flux** : RSS 2.0, RSS 1.0 et Atom. Seuls les liens http(s) passent (jamais de `javascript:`), images en
  https seulement. Résumé nettoyé : balises, liens isolés, titre répété en tête, mentions « L'article … est apparu en
  premier sur », coupé à 240 caractères. Dates ramenées au fuseau de l'application.
- **Images** : celles des sites d'actualité, chargées directement par le navigateur (`img-src https:` dans la CSP,
  `referrerPolicy="no-referrer"`). Une petite image (logo) est posée entière sur fond neutre plutôt qu'agrandie ;
  sans image, une affiche rayée aux couleurs du thème avec le nom de la source.
- **Vue « Tout »** : 6 cartes par thème, en alternant les sources (une source bavarde comme Developpez ne prend pas
  tout le thème). Vue d'un thème : articles groupés par jour. Filtre par flux dans le panneau, recherche (`/`).
- **Nouveau** : article arrivé depuis la visite précédente (`users.veille_seen_at`, mis à jour à chaque visite
  complète, mais ni au rechargement qui suit une lecture, ni au retour après l'ajout ou la modification d'un flux).
- **À lire plus tard** (`saved_at` sur l'article, épargné par le ménage des 30 jours) ; **Tâche** crée une tâche
  (étiquette Veille, pictogramme Analyse, couleur du thème, étape « Lire l'article », lien dans la description) si
  l'utilisateur a l'app Tâches. Le rôle `viewer` lit seulement.
- Sources de départ écartées : le blog sécurité de Microsoft (MSRC) refuse les lecteurs automatiques. CERT-FR a
  déménagé sur `cert.cyber.gouv.fr` (vérifié depuis le serveur avec `sycenter:veille --check`, qui teste la liste
  de départ sans rien enregistrer).

## App Accès

`UserController`, réservée au propriétaire : créer un compte (il saisit lui-même le mot de passe, aucun e-mail n'est
envoyé), choisir rôle et apps, retirer un compte. L'envoi d'e-mails n'est pas configuré (`MAIL_MAILER=log`), donc
« mot de passe oublié » ne fonctionne pas en production.

## Déploiement (Hostinger mutualisé)

Compte `u222444226`, site `sykerio.com`, racine `public_html`, PHP 8.3, base MySQL `u222444226_appcenter`
(hôte `127.0.0.1` depuis l'application). Pas de SSH ni de Node sur le serveur : on construit ici et on envoie.
Tout passe par le connecteur Hostinger (`mcp__Hostinger_Connector__search` puis `execute`). Il n'y a **pas** de
déploiement automatique : pousser sur GitHub ne met rien en ligne.

- L'application entière vit dans `public_html` ; le `.htaccess` racine renvoie tout vers `public/` et bloque les fichiers
  cachés. Vérifier après tout changement que `https://sykerio.com/.env` répond 403.
- Le `.env` de production n'existe que sur le serveur et n'est lisible par aucun outil. **Ne jamais** redéployer avec
  `hosting_websites_deploy-static-site-archive` : il écrase tout le dossier, `.env` compris. Cette opération n'a servi
  qu'à la première installation.
- **Mettre à jour** : `npm run build`, puis envoyer fichier par fichier (protocole TUS, URL donnée par
  `hosting_files_generate-upload-url`) tout `public/build/` et les fichiers PHP, vues, config, migrations et routes
  modifiés depuis le dernier déploiement, `public/build/manifest.json` en dernier. `vendor/` n'est à renvoyer que si
  `composer.lock` change (installer avec `--no-dev`, sans les dossiers `.git`).
- **Lancer une commande artisan** (migrations) : créer une tâche planifiée `* * * * *` avec
  `/opt/alt/php83/usr/bin/php /home/u222444226/domains/sykerio.com/public_html/artisan migrate --force --no-interaction`,
  lire sa sortie (`hosting_cron-jobs_output`) après une minute, puis **la supprimer aussitôt**.
- Finir par `hosting_cache_clear` : le CDN Hostinger a déjà servi une vieille page.
- L'environnement cloud « sycenter » autorise les hôtes nécessaires (`sykerio.com`, `srv2121-files.hstgr.io`,
  `codeload.github.com`, `api.github.com`) et les sites des flux de la Veille (pour tester leur lecture ici).
  Sans `codeload` et `api.github.com`, Composer retombe sur des clones git très lents.
- Claude n'a pas le mot de passe du compte de Kevin : impossible de tester connecté en production. Vérifier en local
  dans un navigateur (Playwright), puis en production ce qui est accessible sans connexion, et le dire à Kevin.

## Sécurité

- **En-têtes** (`app/Http/Middleware/SecurityHeaders.php`, global) : HSTS en production, `X-Frame-Options: DENY`,
  `nosniff`, `Referrer-Policy: same-origin`, `Permissions-Policy` fermée, `X-Powered-By` retiré.
- **Politique de contenu (CSP)** : scripts du site seulement, et **chaque script en ligne porte le jeton**
  `Vite::cspNonce()` (`@routes(nonce: …)`, `<script nonce="…">` dans `app.blade.php`). Tout nouveau script en ligne
  doit le porter, sinon il est bloqué. Images : le site, `data:`, `blob:` et toute adresse https (images des
  articles de la Veille). Styles en ligne permis (React, Excalidraw, Inertia). Pas de processus
  d'arrière-plan. Désactivée en mode débogage et avec le serveur Vite (pages d'erreur et rechargement à chaud).
  À l'export SVG d'une note, Excalidraw essaie ses polices de secours sur esm.sh : refusées, messages de console
  inoffensifs, le fichier est correct.
- **Mots de passe** (`AppServiceProvider`) : 12 caractères, lettres et chiffres ; en production, refus des mots de
  passe présents dans des fuites (Have I Been Pwned, k-anonymat).
- **Connexion** : 5 essais par minute par e-mail et adresse IP (kit), cookies `secure`, `httponly`, `samesite=lax`.
  Le lien « mot de passe oublié » est masqué tant que l'envoi d'e-mails n'est pas configuré.
- HTTPS et redirection http → https : gérés par Hostinger (certificat permanent).

## Secrets

Aucun secret dans le dépôt, les messages de commit ou ce fichier. Le mot de passe de la base a transité par une
conversation : Kevin a prévu de le changer dans hPanel ; il faudra alors renvoyer un `.env` complet sur le serveur
(nouvelle `APP_KEY` acceptable : elle ne fait que déconnecter les sessions).

## État et suite

- En ligne : plateforme, Documents (réseau, logiciel), Tâches, Notes, Veille, Accès. Branche de travail `claude/festive-wozniak-usldmb` ;
  `main` contient encore l'ancien Metronic tant que rien n'est fusionné.
- À venir : modèle PRA, export DOCX, traduction des
  pages de profil, envoi d'e-mails.
