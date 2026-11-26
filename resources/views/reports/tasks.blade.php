{{-- Bilan des tâches en PDF : sobre, neutre (noir, gris, filets fins), pour être envoyé tel quel. Rendu par Dompdf. --}}
<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>{{ $s['title'] }}</title>
<style>
    @page { margin: 20mm 18mm 20mm 18mm; }
    body { font-family: DejaVu Sans, sans-serif; font-size: 9.5pt; color: #27272A; line-height: 1.55; }
    .foot { position: fixed; bottom: -12mm; left: 0; right: 0; border-top: 0.5pt solid #D4D4D8; padding-top: 2mm; font-size: 7.5pt; color: #71717A; }
    .pn:after { content: counter(page); }
    .kind { font-size: 7.5pt; letter-spacing: 2pt; text-transform: uppercase; color: #71717A; }
    h1 { font-size: 19pt; line-height: 1.2; margin: 2mm 0 6mm; color: #18181B; }
    table.kpi { width: 100%; border-collapse: collapse; margin-bottom: 7mm; }
    table.kpi td { width: 25%; border-top: 1pt solid #18181B; padding: 2.5mm 3mm 0 0; vertical-align: top; }
    table.kpi b { display: block; font-size: 16pt; color: #18181B; line-height: 1.1; }
    table.kpi span { font-size: 7.5pt; color: #71717A; letter-spacing: 0.6pt; text-transform: uppercase; }
    h2 { font-size: 8pt; letter-spacing: 1.4pt; text-transform: uppercase; color: #52525B; margin: 6mm 0 2mm; padding-bottom: 1.5mm; border-bottom: 0.5pt solid #D4D4D8; page-break-after: avoid; }
    h2 small { color: #A1A1AA; letter-spacing: 0; }
    ul { margin: 0; padding-left: 4.5mm; }
    li { margin: 0 0 1.2mm; }
    .comment { border-left: 2pt solid #18181B; padding: 0.5mm 0 0.5mm 4mm; margin: 0 0 3mm; white-space: pre-line; }
    .comment small { display: block; color: #71717A; font-size: 7.5pt; margin-bottom: 0.5mm; }
    .empty { color: #71717A; font-style: italic; }
</style>
</head>
<body>
<div class="foot">{{ $author }} · {{ $s['title'] }} <span style="float: right">Page <span class="pn"></span></span></div>
<div class="kind">{{ $week ? 'Bilan de la semaine' : 'Bilan de la journée' }}</div>
<h1>{{ $s['title'] }}</h1>
<table class="kpi"><tr>
    <td><b>{{ $s['counts']['done'] }}</b><span>terminées</span></td>
    <td><b>{{ $s['counts']['steps'] }}</b><span>étapes faites</span></td>
    <td><b>{{ $s['counts']['followups'] }}</b><span>relances</span></td>
    <td><b>{{ $s['counts']['added'] }}</b><span>ajoutées</span></td>
</tr></table>
@forelse ($s['sections'] as $section)
    <h2>{{ $section['title'] }} <small>{{ count($section['lines']) }}</small></h2>
    <ul>@foreach ($section['lines'] as $line)<li>{{ $line }}</li>@endforeach</ul>
@empty
    <p class="empty">Rien de noté sur cette période.</p>
@endforelse
@if ($s['comments'])
    <h2>Commentaire</h2>
    @foreach ($s['comments'] as $c)
        <div class="comment">@if ($week)<small>{{ $c['label'] }}</small>@endif{{ $c['text'] }}</div>
    @endforeach
@endif
</body>
</html>
