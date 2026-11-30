import { fieldClass, Pill } from '@/components/sy';
import { type Step, StepBar } from '@/components/task-steps';
import { Attendees, daysSince, MeetingTile, meetingSpan, type Priority, TaskTile, WaitingRing, waitingText } from '@/components/task-visual';
import TasksPanel from '@/components/tasks-panel';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import { Head, Link, router } from '@inertiajs/react';
import {
    BellRing, CalendarClock, Check, ChevronDown, ChevronLeft, ChevronRight, CircleCheckBig, ClipboardCopy, Download, FileText, Footprints, Hourglass, Inbox, type LucideIcon,
    ListChecks, MapPin, MessageSquareText, Play, Plus, Printer, RotateCcw, TrendingUp, Users,
} from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';

type Type = 'created' | 'started' | 'step' | 'waiting' | 'followup' | 'received' | 'done' | 'reopened';
type Ev = { id: number; task_id: number | null; title: string; type: Type; detail: string | null; created_at: string };
type T = {
    id: number; title: string; status: string; tag: string | null; icon: string | null; hue: string | null; steps: Step[] | null; due_date: string | null;
    completed_at: string | null; waiting_for: string | null; waiting_kind: string | null; waiting_since: string | null; follow_up_on: string | null; follow_ups: number;
    kind: string; meeting_at: string | null; meeting_minutes: number | null; location: string | null; attendees: string | null; priority?: Priority;
};
/** Le bilan prêt à partager, calculé par le serveur (le même que le fichier .txt et le PDF). */
type Summary = { title: string; sections: { key: string; title: string; lines: string[] }[]; comments: { day: string; label: string; text: string }[] };
type Props = {
    period: 'day' | 'week'; date: string; from: string; to: string; prev: string; next: string | null;
    events: Ev[]; done: T[]; tasks: T[]; waiting: T[]; meetings: T[]; remaining: T[]; upcoming: T[]; notes: { day: string; note: string }[]; summary: Summary;
    openTasks: number; practiceCount: number; archivedCount: number; canWrite: boolean;
};

/** Chaque fait du journal : son libellé, son pictogramme et sa couleur (jetons du thème). */
const kinds: Record<Type, { label: string; icon: LucideIcon; color: string }> = {
    done: { label: 'Terminée', icon: CircleCheckBig, color: 'var(--success)' },
    step: { label: 'Étape faite', icon: Footprints, color: 'var(--chart-4)' },
    started: { label: 'Démarrée', icon: Play, color: 'var(--chart-3)' },
    followup: { label: 'Relance', icon: BellRing, color: 'var(--warning)' },
    waiting: { label: 'Mise en attente', icon: Hourglass, color: 'var(--chart-5)' },
    received: { label: 'Réponse reçue', icon: Inbox, color: 'var(--chart-2)' },
    created: { label: 'Ajoutée', icon: Plus, color: 'var(--chart-1)' },
    reopened: { label: 'Rouverte', icon: RotateCcw, color: 'var(--muted-foreground)' },
};
const STACK: Type[] = ['done', 'step', 'started', 'followup', 'created'];

const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
const ymd = (iso: string) => day(iso).toLocaleDateString('en-CA');
const time = (iso: string) => day(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const long = (iso: string) => day(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
const short = (iso: string) => day(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;

function Section({ icon: Icon, title, count, children, className }: { icon: LucideIcon; title: string; count?: number; children: ReactNode; className?: string }) {
    return (
        <section className={cn('bg-card grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 rounded-[0.875rem] border p-4 break-inside-avoid', className)} aria-label={title}>
            <h2 className="text-muted-foreground flex items-center gap-1.5 text-[0.6875rem] tracking-wider uppercase">
                <Icon className="size-3.5" />{title}{count !== undefined && <Pill>{count}</Pill>}
            </h2>
            {children}
        </section>
    );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="text-muted-foreground text-sm">{children}</p>;

export default function Report({ period, from, to, prev, next, events, done, tasks, waiting, meetings, remaining, upcoming, notes, summary, openTasks, practiceCount, archivedCount, canWrite }: Props) {
    const week = period === 'week';
    const today = new Date().toLocaleDateString('en-CA');
    const byId = new Map(tasks.concat(done, waiting, remaining, upcoming).map((t) => [t.id, t]));
    const of = (type: Type) => events.filter((e) => e.type === type);
    const doneIds = new Set(done.map((t) => t.id));

    // Avancé : tâches avec une étape faite, démarrées ou débloquées dans la période, sans être terminées.
    const advanced = [...new Set(events.filter((e) => ['step', 'started', 'received'].includes(e.type) && e.task_id && !doneIds.has(e.task_id)).map((e) => e.task_id!))]
        .map((id) => ({ task: byId.get(id), steps: events.filter((e) => e.task_id === id && e.type === 'step').map((e) => e.detail ?? ''), title: events.find((e) => e.task_id === id)!.title }));
    const added = of('created').filter((e) => !e.task_id || !doneIds.has(e.task_id));
    const chased = new Set(of('followup').map((e) => e.task_id));

    const [note, setNote] = useState(notes.find((n) => n.day === from)?.note ?? '');
    const [saved, setSaved] = useState(true);
    useEffect(() => { setNote(notes.find((n) => n.day === from)?.note ?? ''); setSaved(true); }, [from, notes]);
    const saveNote = () => {
        if (saved) return;
        router.put(route('tasks.report.note'), { day: from, note }, { preserveScroll: true, preserveState: true, onSuccess: () => setSaved(true) });
    };

    const heading = week ? `Semaine du ${short(from)} au ${short(to)}` : cap(long(from));
    const [copied, setCopied] = useState(false);
    // Le commentaire du jour en cours de saisie remplace celui du serveur : on copie ce qu'on voit.
    const comments = week ? summary.comments : note.trim() ? [{ day: from, label: '', text: note.trim() }] : [];
    const asText = () => [summary.title, '', ...summary.sections.flatMap((s) => [`${s.title} (${s.lines.length})`, ...s.lines.map((l) => `- ${l}`), '']),
        ...(comments.length ? ['Commentaire', ...comments.map((c) => (week ? `${c.label} : ${c.text}` : c.text))] : [])].join('\n').trim();
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    /** Version mise en forme (titres et puces) pour un mail ou Teams ; le texte brut reste là pour les autres. */
    const asHtml = () => `<h3>${esc(summary.title)}</h3>` + summary.sections.map((s) => `<p><b>${esc(s.title)}</b> (${s.lines.length})</p><ul>${s.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`).join('')
        + (comments.length ? `<p><b>Commentaire</b></p>${comments.map((c) => `<p>${week ? `<i>${esc(c.label)}</i> : ` : ''}${esc(c.text).replace(/\n/g, '<br>')}</p>`).join('')}` : '');
    const copy = () => {
        const done = () => { setCopied(true); setTimeout(() => setCopied(false), 1800); };
        const plain = asText();
        if (typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
            navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([plain], { type: 'text/plain' }), 'text/html': new Blob([asHtml()], { type: 'text/html' }) })])
                .then(done).catch(() => navigator.clipboard.writeText(plain).then(done).catch(() => {}));
        } else navigator.clipboard.writeText(plain).then(done).catch(() => {});
    };
    const exportUrl = (format: 'txt' | 'pdf') => route('tasks.report.export', { period, date: from, format });

    const kpis: [LucideIcon, number, string, string][] = [
        [CircleCheckBig, done.length, done.length > 1 ? 'terminées' : 'terminée', 'var(--success)'],
        [Footprints, of('step').length, of('step').length > 1 ? 'étapes faites' : 'étape faite', 'var(--chart-4)'],
        [BellRing, of('followup').length, of('followup').length > 1 ? 'relances' : 'relance', 'var(--warning)'],
        [Plus, of('created').length, of('created').length > 1 ? 'ajoutées' : 'ajoutée', 'var(--chart-1)'],
    ];

    // Semaine : une colonne par jour, empilée par type de fait. Jour : les faits posés sur la ligne des heures.
    const days = week ? Array.from({ length: 7 }, (_, i) => { const d = day(from); d.setDate(d.getDate() + i); return d.toLocaleDateString('en-CA'); }) : [];
    const perDay = days.map((d) => ({ d, n: Object.fromEntries(STACK.map((k) => [k, events.filter((e) => e.type === k && ymd(e.created_at) === d).length])) as Record<Type, number> }));
    const peak = Math.max(1, ...perDay.map((p) => STACK.reduce((s, k) => s + p.n[k], 0)));
    const START = 7, END = 20;
    const pos = (iso: string) => { const d = day(iso); return Math.min(1, Math.max(0, (d.getHours() + d.getMinutes() / 60 - START) / (END - START))) * 100; };

    const panel = <TasksPanel current="report" openTasks={openTasks} practiceCount={practiceCount} archivedCount={archivedCount} />;
    const nav = (d: string, p = period) => route('tasks.report', { period: p, date: d });

    return (
        <AppLayout title="Bilan" panel={panel} panelTitle="Tâches"
            actions={
                <div className="flex gap-1.5 print:hidden">
                    <Button size="sm" variant="outline" onClick={copy} title="Copier le bilan en liste, pour un mail ou Teams">
                        {copied ? <Check /> : <ClipboardCopy />}<span className="max-sm:sr-only">{copied ? 'Copié' : 'Copier'}</span>
                    </Button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button size="sm" variant="outline"><Download /><span className="max-sm:sr-only">Exporter</span><ChevronDown className="opacity-60" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-56">
                            <DropdownMenuLabel>Le bilan en fichier</DropdownMenuLabel>
                            <DropdownMenuItem asChild><a href={exportUrl('pdf')}><FileText className="mr-2 size-4" />PDF, prêt à envoyer</a></DropdownMenuItem>
                            <DropdownMenuItem asChild><a href={exportUrl('txt')}><FileText className="mr-2 size-4" />Texte (.txt)</a></DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={copy}><ClipboardCopy className="mr-2 size-4" />Copier en liste</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => window.print()}><Printer className="mr-2 size-4" />Imprimer</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            }>
            <Head title={`Bilan · ${heading}`} />
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4">
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                    <div className="bg-muted flex gap-0.5 rounded-lg p-0.5" role="group" aria-label="Période">
                        {(['day', 'week'] as const).map((p) => (
                            <Link key={p} href={nav(p === 'week' ? from : (week ? (to < today ? to : today) : from), p)} aria-current={period === p ? 'page' : undefined}
                                className={cn('flex h-8 items-center rounded-md px-3 text-sm font-medium', period === p ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground')}>
                                {p === 'day' ? 'Jour' : 'Semaine'}
                            </Link>
                        ))}
                    </div>
                    <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" className="size-8 p-0" asChild><Link href={nav(prev)} aria-label="Période précédente"><ChevronLeft /></Link></Button>
                        {next ? <Button variant="ghost" size="sm" className="size-8 p-0" asChild><Link href={nav(next)} aria-label="Période suivante"><ChevronRight /></Link></Button>
                            : <span className="text-muted-foreground/40 grid size-8 place-items-center"><ChevronRight className="size-4" /></span>}
                    </div>
                    {(week ? to < today : from !== today) && <Link href={nav(today)} className="text-muted-foreground hover:text-foreground text-sm">{week ? 'Cette semaine' : "Aujourd'hui"}</Link>}
                </div>

                <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
                    <h2 className="text-2xl font-semibold tracking-tight">{heading}</h2>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {kpis.map(([Icon, n, label, color]) => (
                            <div key={label} className="bg-card flex items-center gap-2.5 rounded-xl border py-2 pr-3.5 pl-2">
                                <span className="grid size-8 place-items-center rounded-lg" style={{ background: `color-mix(in oklab, ${color} 16%, transparent)`, color }}><Icon className="size-4" /></span>
                                <span className="grid leading-tight"><span className="text-lg font-semibold tabular-nums">{n}</span><span className="text-muted-foreground text-xs whitespace-nowrap">{label}</span></span>
                            </div>
                        ))}
                    </div>
                </div>

                <section className="bg-card grid min-w-0 gap-3 rounded-[0.875rem] border p-4 break-inside-avoid" aria-label={week ? 'Activité de la semaine' : 'Fil de la journée'}>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <h2 className="text-muted-foreground flex items-center gap-1.5 text-[0.6875rem] tracking-wider uppercase"><TrendingUp className="size-3.5" />{week ? 'Activité' : 'Fil de la journée'}</h2>
                        <div className="flex flex-wrap gap-x-3 gap-y-1">
                            {STACK.map((k) => <span key={k} className="text-muted-foreground flex items-center gap-1 text-xs"><i className="size-2 rounded-full" style={{ background: kinds[k].color }} />{kinds[k].label}</span>)}
                        </div>
                    </div>
                    {events.length === 0 ? (
                        <Empty>{done.length ? 'Seules les tâches terminées sont connues pour cette période : le journal détaillé a commencé plus tard.' : 'Rien de noté sur cette période.'}</Empty>
                    ) : week ? (
                        <div className="grid grid-cols-7 items-end gap-2">
                            {perDay.map(({ d, n }) => {
                                const total = STACK.reduce((s, k) => s + n[k], 0);
                                return (
                                    <Link key={d} href={nav(d, 'day')} className="group grid justify-items-center gap-1.5" title={`${cap(long(d))} : ${STACK.filter((k) => n[k]).map((k) => `${n[k]} ${kinds[k].label.toLowerCase()}`).join(', ') || 'rien'}`}>
                                        <span className="text-muted-foreground text-xs tabular-nums">{total || ''}</span>
                                        <span className="flex h-28 w-full max-w-10 flex-col-reverse overflow-hidden rounded-md">
                                            {total === 0 && <i className="bg-muted h-1 w-full rounded" />}
                                            {STACK.map((k) => n[k] > 0 && <i key={k} style={{ height: `${(n[k] / peak) * 100}%`, background: kinds[k].color }} />)}
                                        </span>
                                        <span className={cn('text-xs capitalize group-hover:underline', d === today ? 'text-foreground font-semibold' : 'text-muted-foreground')}>{day(d).toLocaleDateString('fr-FR', { weekday: 'short' })}</span>
                                    </Link>
                                );
                            })}
                        </div>
                    ) : (
                        <div className="grid gap-1.5 px-2 pt-2" role="img" aria-label={`${events.length} faits dans la journée`}>
                            <div className="relative h-9">
                                <i className="bg-border absolute top-1/2 right-0 left-0 h-0.5 -translate-y-1/2 rounded" />
                                {events.map((e) => {
                                    const K = kinds[e.type];
                                    return (
                                        <span key={e.id} title={`${time(e.created_at)} · ${K.label} : ${e.title}${e.detail ? ` (${e.detail})` : ''}`}
                                            className="ring-card absolute top-1/2 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-white ring-2"
                                            style={{ left: `${pos(e.created_at)}%`, background: K.color }}>
                                            <K.icon className="size-3" />
                                        </span>
                                    );
                                })}
                            </div>
                            <div className="text-muted-foreground relative h-4 text-[0.6875rem] tabular-nums">
                                {[8, 10, 12, 14, 16, 18].map((h) => <span key={h} className="absolute -translate-x-1/2" style={{ left: `${((h - START) / (END - START)) * 100}%` }}>{h} h</span>)}
                            </div>
                        </div>
                    )}
                </section>

                <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3.5 lg:grid-cols-2">
                    <Section icon={CircleCheckBig} title="Terminé" count={done.length}>
                        {done.length === 0 ? <Empty>Rien de terminé.</Empty> : (
                            <ul className="grid gap-2">
                                {done.map((t) => (
                                    <li key={t.id} className="flex min-w-0 items-center gap-2.5">
                                        <TaskTile icon={t.icon} hue={t.hue} tag={t.tag} title={t.title} className="size-8" />
                                        <span className="min-w-0 flex-1 text-sm font-medium [overflow-wrap:anywhere]">{t.title}</span>
                                        {t.completed_at && <span className="text-muted-foreground shrink-0 text-xs capitalize">{week ? day(t.completed_at).toLocaleDateString('fr-FR', { weekday: 'short' }) : time(t.completed_at)}</span>}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Section>

                    {meetings.length > 0 && (
                        <Section icon={Users} title="Réunions" count={meetings.length}>
                            <ul className="grid gap-2.5">
                                {meetings.map((t) => (
                                    <li key={t.id} className="flex min-w-0 items-center gap-2.5">
                                        <MeetingTile at={t.meeting_at} />
                                        <span className="grid min-w-0 flex-1 gap-0.5">
                                            <span className="text-sm font-medium [overflow-wrap:anywhere]">{t.title}</span>
                                            <span className="text-muted-foreground flex min-w-0 flex-wrap items-center gap-x-2 text-xs">
                                                {meetingSpan(t.meeting_at, t.meeting_minutes)}
                                                {t.location && <span className="flex items-center gap-1"><MapPin className="size-3" />{t.location}</span>}
                                            </span>
                                        </span>
                                        <Attendees names={t.attendees} />
                                    </li>
                                ))}
                            </ul>
                        </Section>
                    )}

                    <Section icon={Footprints} title="Avancé" count={advanced.length}>
                        {advanced.length === 0 ? <Empty>Aucune étape cochée sur une tâche encore ouverte.</Empty> : (
                            <ul className="grid gap-3">
                                {advanced.map(({ task, steps, title }) => (
                                    <li key={title + (task?.id ?? '')} className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 gap-y-1.5">
                                        <TaskTile icon={task?.icon ?? null} hue={task?.hue ?? null} tag={task?.tag ?? null} title={title} className="size-8" />
                                        <span className="grid min-w-0 gap-1.5">
                                            <span className="text-sm font-medium [overflow-wrap:anywhere]">{title}</span>
                                            {(task?.steps?.length ?? 0) > 0 && <StepBar steps={task!.steps!} />}
                                            {steps.length > 0 && <span className="text-muted-foreground text-xs [overflow-wrap:anywhere]">{steps.map((s) => `✓ ${s}`).join('   ')}</span>}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Section>

                    <Section icon={Hourglass} title="En attente" count={waiting.length}>
                        {waiting.length === 0 ? <Empty>Tu n'attends personne.</Empty> : (
                            <ul className="grid gap-2.5">
                                {waiting.map((t) => (
                                    <li key={t.id} className="flex min-w-0 items-center gap-2.5">
                                        <WaitingRing who={t.waiting_for} kind={t.waiting_kind} since={t.waiting_since} followUp={t.follow_up_on} today={today} className="size-9 [&>span]:size-6 [&>span]:text-[0.6rem]" />
                                        <span className="grid min-w-0 flex-1">
                                            <span className="text-sm font-medium [overflow-wrap:anywhere]">{t.title}</span>
                                            <span className="text-muted-foreground text-xs">{`${waitingText(t.waiting_kind, t.waiting_for)} · depuis ${plural(daysSince(t.waiting_since, today), 'jour')}`}</span>
                                        </span>
                                        {chased.has(t.id) && <Pill tone="warning">Relancé</Pill>}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Section>

                    <Section icon={Plus} title="Ajouté" count={added.length}>
                        {added.length === 0 ? <Empty>Aucune nouvelle tâche.</Empty> : (
                            <ul className="grid gap-2">
                                {added.map((e) => {
                                    const t = e.task_id ? byId.get(e.task_id) : undefined;
                                    return (
                                        <li key={e.id} className="flex min-w-0 items-center gap-2.5">
                                            <TaskTile icon={t?.icon ?? null} hue={t?.hue ?? null} tag={t?.tag ?? null} title={e.title} className="size-8" />
                                            <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{e.title}</span>
                                            <span className="text-muted-foreground shrink-0 text-xs capitalize">{week ? day(e.created_at).toLocaleDateString('fr-FR', { weekday: 'short' }) : time(e.created_at)}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </Section>

                    <Section icon={ListChecks} title={week ? 'Reste cette semaine' : 'Reste à faire'} count={remaining.length}>
                        {remaining.length === 0 ? <Empty>{week ? 'Rien en cours ni à échéance cette semaine.' : 'Rien en cours ni à échéance aujourd’hui.'}</Empty> : (
                            <ul className="grid gap-2">
                                {remaining.map((t) => (
                                    <li key={t.id} className="flex min-w-0 items-center gap-2.5">
                                        <TaskTile icon={t.icon} hue={t.hue} tag={t.tag} title={t.title} priority={t.priority} className="size-8" />
                                        <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{t.title}</span>
                                        {t.status === 'doing' && <Pill>En cours</Pill>}
                                        {t.due_date && <Pill tone={t.due_date < today ? 'danger' : t.due_date === today ? 'warning' : 'neutral'}>{t.due_date < today ? `Retard · ${short(t.due_date)}` : short(t.due_date)}</Pill>}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Section>

                    <Section icon={CalendarClock} title={week ? 'La semaine prochaine' : 'Demain'} count={upcoming.length}>
                        {upcoming.length === 0 ? <Empty>{week ? 'Rien de prévu la semaine prochaine.' : 'Rien de prévu demain.'}</Empty> : (
                            <ul className="grid gap-2">
                                {upcoming.map((t) => (
                                    <li key={t.id} className="flex min-w-0 items-center gap-2.5">
                                        {t.kind === 'meeting' ? <MeetingTile at={t.meeting_at} className="w-9 [&>span:first-child]:py-0.5 [&>span:last-child]:py-1 [&>span:last-child]:text-[0.6875rem]" />
                                            : <TaskTile icon={t.icon} hue={t.hue} tag={t.tag} title={t.title} priority={t.priority} className="size-8" />}
                                        <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">{t.title}</span>
                                        {t.kind === 'meeting' && t.meeting_at ? <Pill>{`${week ? `${short(t.meeting_at.slice(0, 10))} · ` : ''}${meetingSpan(t.meeting_at, null)}`}</Pill>
                                            : t.due_date && week ? <Pill>{day(t.due_date).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' })}</Pill> : null}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Section>

                    <Section icon={MessageSquareText} title="Commentaire">
                        {week ? (
                            notes.length === 0 ? <Empty>Aucun commentaire cette semaine. Il s'écrit dans le bilan de chaque jour.</Empty> : (
                                <ul className="grid gap-2.5">
                                    {notes.map((n) => (
                                        <li key={n.day} className="grid gap-0.5">
                                            <Link href={nav(n.day, 'day')} className="text-muted-foreground text-xs hover:underline">{cap(long(n.day))}</Link>
                                            <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-line">{n.note}</p>
                                        </li>
                                    ))}
                                </ul>
                            )
                        ) : canWrite ? (
                            <div className="grid gap-1.5">
                                <textarea className={cn(fieldClass, 'h-auto min-h-24 py-2 print:resize-none print:border-0 print:p-0')} rows={4} maxLength={2000}
                                    placeholder="Ce que tu retiens, un blocage, une décision…" value={note}
                                    onChange={(e) => { setNote(e.target.value); setSaved(false); }} onBlur={saveNote} aria-label="Commentaire de la journée" />
                                <span className="text-muted-foreground text-xs print:hidden">{saved ? 'Repris dans le bilan copié.' : 'Enregistré en quittant le champ.'}</span>
                            </div>
                        ) : note ? <p className="text-sm whitespace-pre-line">{note}</p> : <Empty>Pas de commentaire.</Empty>}
                    </Section>
                </div>
            </div>
        </AppLayout>
    );
}
