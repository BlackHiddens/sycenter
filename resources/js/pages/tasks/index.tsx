import { type Advice, adviceAction, adviceForNow, type Moment, MomentTile } from '@/components/method';
import { categoryColors, type Entry, EntryTile, isCode, Kbd, matches, useCopy, useSlashFocus } from '@/components/notebook';
import { fieldClass, PanelSection, Pill, rowClass } from '@/components/sy';
import TaskFocus, { byUrgency } from '@/components/task-focus';
import { nextIndex, type Step, StepBar, StepPath } from '@/components/task-steps';
import { Attendees, daysSince, hueOf, MEETING, MeetingTile, meetingSpan, type Priority, priorities, sizes, TaskTile, taskHues, taskIcons, WaitingRing, waitingKinds, waitingOf, waitingText } from '@/components/task-visual';
import TasksPanel from '@/components/tasks-panel';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Archive, ArrowRight, BellRing, CalendarDays, Check, ChevronLeft, ChevronRight, Copy, CopyPlus, CornerDownRight, Flame, ListTodo, MapPin, NotebookTabs, PartyPopper, Play, Plus, Repeat, Search, Shuffle, Trash2, Users, X } from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';

type Status = 'todo' | 'doing' | 'waiting' | 'done';
type Task = { id: number; title: string; notes: string | null; status: Status; priority: Priority; tag: string | null; due_date: string | null; completed_at: string | null; recurrence: string | null; steps: Step[] | null;
    icon: string | null; hue: string | null; waiting_for: string | null; waiting_kind: string | null; waiting_since: string | null; follow_up_on: string | null; follow_ups: number;
    kind: string; meeting_at: string | null; meeting_minutes: number | null; location: string | null; attendees: string | null; size: string | null; started_at: string | null };
type Props = { tasks: Task[]; archivedCount: number; activity: { date: string; count: number }[]; streak: number; notebook: Entry[]; moments: Record<string, Moment>; advices: Advice[]; canWrite: boolean };

const columns: { key: Status; label: string; color: string }[] = [
    { key: 'todo', label: 'À faire', color: 'var(--chart-1)' },
    { key: 'doing', label: 'En cours', color: 'var(--chart-3)' },
    { key: 'waiting', label: 'En attente', color: 'var(--chart-4)' },
    { key: 'done', label: 'Terminé', color: 'var(--chart-2)' },
];
const repeats: Record<string, string> = { daily: 'Chaque jour', weekly: 'Chaque semaine', monthly: 'Chaque mois' };
/** Au-delà, on s'éparpille : la colonne En cours le signale. */
const MAX_DOING = 3;
const today = () => new Date().toLocaleDateString('en-CA'); // AAAA-MM-JJ, heure locale
const day = (iso: string) => new Date(`${iso}T00:00:00`);
const shortDate = (iso: string) => day(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const blank = { title: '', notes: '', status: 'todo' as Status, priority: 'normal', tag: '', due_date: '', recurrence: '', steps: [] as Step[], icon: '', hue: '', waiting_for: '', waiting_kind: '', follow_up_on: '',
    kind: 'task', meeting_at: '', meeting_minutes: '', location: '', attendees: '', size: '' };
const durations = [15, 30, 45, 60, 90, 120, 180];
const minutesLabel = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`);
/** Bordure gauche d'une carte : rouge franc pour une priorité haute, rien sinon (la flamme sur l'image dit le reste). */
const edge = (p: Priority) => (p === 'high' ? 'var(--destructive)' : p === 'low' ? 'var(--input)' : 'transparent');
const inDays = (iso: string, n: number) => { const d = day(iso); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
/** Jours d'attente avant relance, comme Task::FOLLOW_UP_DAYS côté serveur. */
const FOLLOW_UP_DAYS = 3;
const card = 'bg-card grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-3 rounded-[0.875rem] border p-4';
const cardTitle = 'text-muted-foreground flex items-center gap-1.5 text-[0.6875rem] tracking-wider uppercase';

/** Même règle que le serveur (Task::statusFromSteps) : l'écran bouge tout de suite, le serveur confirme. */
const statusFromSteps = (current: Status, steps: Step[]): Status => {
    const done = steps.filter((s) => s.done).length;
    if (!steps.length) return current;
    if (done === steps.length) return 'done';
    if (current === 'waiting') return 'waiting';
    if (done > 0) return 'doing';
    return current === 'done' ? 'todo' : current;
};

export default function Tasks({ tasks, archivedCount, activity, streak, notebook, moments, advices, canWrite }: Props) {
    const [items, setItems] = useState(tasks);
    const [tag, setTag] = useState<string | null>(null);
    const [editing, setEditing] = useState<number | 'new' | null>(null);
    const [drag, setDrag] = useState<number | null>(null);
    const [over, setOver] = useState<{ status: Status; before: number | null } | null>(null);
    const [quick, setQuick] = useState('');
    const [lookup, setLookup] = useState('');
    const { copied, copy } = useCopy();
    const lookupRef = useSlashFocus();
    const [focusOpen, setFocusOpen] = useState(false);
    // Passage en attente : on demande d'abord qui on attend.
    const [asking, setAsking] = useState<{ id: number; before: number | null } | null>(null);
    const [whoDraft, setWhoDraft] = useState('');
    const [kindDraft, setKindDraft] = useState('person');
    // Supprimer depuis la carte : un premier clic arme le bouton, un second confirme (3 s pour se décider).
    const [arming, setArming] = useState<number | null>(null);
    useEffect(() => { if (arming === null) return; const t = setTimeout(() => setArming(null), 3000); return () => clearTimeout(t); }, [arming]);
    // « Autre conseil » : fait défiler les conseils de la méthode.
    const [adviceSkip, setAdviceSkip] = useState(0);
    const form = useForm(blank);
    useEffect(() => setItems(tasks), [tasks]);
    // Un conseil de la page Méthode peut ouvrir directement le mode Démarrer (?focus=1).
    useEffect(() => {
        const url = new URL(window.location.href);
        if (url.searchParams.get('focus') !== '1') return;
        setFocusOpen(true);
        url.searchParams.delete('focus');
        window.history.replaceState(window.history.state, '', url.toString());
    }, []);
    // Conseil du moment : choisi d'après l'heure et l'état du tableau, masquable jusqu'au lendemain sur cet appareil.
    const [adviceHidden, setAdviceHidden] = useState(() => { try { return localStorage.getItem('advice-hidden') === new Date().toLocaleDateString('en-CA'); } catch { return false; } });

    const now = today();
    const isLate = (t: Task) => t.status !== 'done' && !!t.due_date && t.due_date < now;
    const count = (s: Status) => items.filter((t) => t.status === s).length;
    const tags = [...new Set(items.map((t) => t.tag).filter(Boolean) as string[])].sort();
    const shown = tag ? items.filter((t) => t.tag === tag) : items;
    const advice = adviceForNow(advices, {
        now: new Date(),
        doing: items.filter((t) => t.status === 'doing').length,
        followUps: items.filter((t) => t.status === 'waiting' && !!t.follow_up_on && t.follow_up_on <= now).length,
    }, adviceSkip);
    const notebookColor = categoryColors(notebook).color;
    // Sans recherche : les fiches les plus copiées. Avec : les meilleures correspondances, déjà triées par usage.
    const found = notebook.filter((e) => matches(e, lookup)).slice(0, 3);
    const progress = items.length ? Math.round((count('done') / items.length) * 100) : 0;
    const open = editing !== null && editing !== 'new' ? items.find((t) => t.id === editing) ?? null : null;
    // À traiter maintenant : les retards d'abord, puis ce qui est commencé, puis le reste du jour et les priorités.
    const focus = byUrgency(items, now).filter((x) => x.r.rank <= 4).slice(0, 5).map((x) => x.t);
    const toFollowUp = (t: Task) => t.status === 'waiting' && !!t.follow_up_on && t.follow_up_on <= now;
    const peak = Math.max(1, ...activity.map((a) => a.count));

    // Les changements s'affichent tout de suite, puis le serveur confirme et renvoie l'état de référence.
    const keep = { preserveScroll: true, preserveState: true };
    const move = (id: number, status: Status, before: number | null, who?: string, kind?: string) => {
        if (id === before) return;
        const task = items.find((t) => t.id === id);
        if (!task) return;
        if (status === 'waiting' && task.status !== 'waiting' && who === undefined) {
            setWhoDraft(task.waiting_for ?? '');
            setKindDraft(task.waiting_kind ?? 'person');
            setAsking({ id, before });
            return;
        }
        const rest = items.filter((t) => t.id !== id);
        const at = before === null ? -1 : rest.findIndex((t) => t.id === before);
        const entering = status === 'waiting' && task.status !== 'waiting';
        const moved = {
            ...task, status,
            ...(entering ? { waiting_for: who || null, waiting_kind: kind ?? 'person', waiting_since: now, follow_up_on: inDays(now, FOLLOW_UP_DAYS) } : {}),
            ...(status !== 'waiting' ? { waiting_since: null, follow_up_on: null } : {}),
        };
        setItems(at === -1 ? [...rest, moved] : [...rest.slice(0, at), moved, ...rest.slice(at)]);
        router.patch(route('tasks.move', id), { status, before, ...(who !== undefined ? { waiting_for: who || null, waiting_kind: kind ?? 'person' } : {}) }, keep);
    };
    const followUp = (t: Task) => {
        setItems(items.map((x) => (x.id === t.id ? { ...x, follow_up_on: inDays(now, FOLLOW_UP_DAYS), follow_ups: x.follow_ups + 1 } : x)));
        router.post(route('tasks.follow-up', t.id), {}, keep);
    };
    const received = (t: Task) => move(t.id, 'doing', null);
    const saveSteps = (id: number, steps: Step[]) => {
        setItems(items.map((t) => (t.id === id ? { ...t, steps, status: statusFromSteps(t.status, steps) } : t)));
        router.put(route('tasks.steps', id), { steps }, keep);
    };
    const checkNext = (t: Task) => {
        const steps = t.steps ?? [];
        const i = nextIndex(steps);
        if (i >= 0) saveSteps(t.id, steps.map((s, j) => (j === i ? { ...s, done: true } : s)));
    };
    const archive = (id: number) => {
        setItems(items.filter((t) => t.id !== id));
        router.post(route('tasks.archive-one', id), {}, keep);
    };
    const destroy = (id: number) => {
        if (arming !== id) { setArming(id); return; }
        setArming(null);
        setItems(items.filter((t) => t.id !== id));
        router.delete(route('tasks.destroy', id), keep);
    };
    const duplicate = (t: Task) => router.post(route('tasks.duplicate', t.id), {}, { ...keep, onSuccess: () => setEditing(null) });
    const archiveDone = () => {
        setItems(items.filter((t) => t.status !== 'done'));
        router.post(route('tasks.archive-done'), {}, keep);
    };
    const drop = () => {
        if (drag !== null && over) move(drag, over.status, over.before);
        setDrag(null);
        setOver(null);
    };
    const addQuick = (e: FormEvent) => {
        e.preventDefault();
        if (!quick.trim()) return;
        router.post(route('tasks.store'), { ...blank, title: quick.trim(), tag: tag ?? '' }, { ...keep, onSuccess: () => setQuick('') });
    };

    const edit = (t: Task | 'new', status: Status = 'todo') => {
        form.clearErrors();
        form.setData(t === 'new' ? { ...blank, status } : {
            title: t.title, notes: t.notes ?? '', status: t.status, priority: t.priority, tag: t.tag ?? '', due_date: t.due_date ?? '', recurrence: t.recurrence ?? '', steps: [],
            icon: t.icon ?? '', hue: t.hue ?? '', waiting_for: t.waiting_for ?? '', waiting_kind: t.waiting_kind ?? '', follow_up_on: t.follow_up_on ?? '',
            kind: t.kind, meeting_at: t.meeting_at ?? '', meeting_minutes: t.meeting_minutes ? String(t.meeting_minutes) : '', location: t.location ?? '', attendees: t.attendees ?? '', size: t.size ?? '',
        });
        setEditing(t === 'new' ? 'new' : t.id);
    };
    const submit = (e: FormEvent) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: () => setEditing(null) };
        if (editing === 'new') form.post(route('tasks.store'), options);
        else if (open) form.put(route('tasks.update', open.id), options);
    };
    const meetingForm = form.data.kind === 'meeting';
    const remove = () => open && router.delete(route('tasks.destroy', open.id), { preserveScroll: true, onSuccess: () => setEditing(null) });

    const checkButton = (t: Task) => (
        <button disabled={!canWrite} onClick={() => move(t.id, t.status === 'done' ? 'todo' : 'done', null)} aria-label={t.status === 'done' ? `Rouvrir ${t.title}` : `Terminer ${t.title}`}
            className={cn('grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors', t.status === 'done' ? 'border-success bg-success text-card' : 'border-input hover:border-success hover:text-success text-transparent')}>
            <Check className="size-3" strokeWidth={3} />
        </button>
    );
    const dueChip = (t: Task) => t.due_date && (
        <Pill tone={isLate(t) ? 'danger' : t.due_date === now && t.status !== 'done' ? 'warning' : 'neutral'}>
            <CalendarDays className="mr-1 inline size-3 align-[-1px]" />{isLate(t) ? `Retard · ${shortDate(t.due_date)}` : t.due_date === now ? "Aujourd'hui" : shortDate(t.due_date)}
        </Pill>
    );
    /** La ligne qui évite d'oublier où on en est : la prochaine étape, à cocher d'un clic. */
    const nextLine = (t: Task) => {
        const steps = t.steps ?? [];
        const i = nextIndex(steps);
        if (t.status === 'done' || i < 0) return null;
        return (
            <button disabled={!canWrite} onClick={() => checkNext(t)} className="group/next hover:bg-accent -mx-1 flex min-w-0 items-start gap-1.5 rounded-md px-1 py-0.5 text-left text-[0.8125rem]"
                aria-label={`Marquer comme faite : ${steps[i].text}`}>
                <CornerDownRight className="text-muted-foreground mt-0.5 size-3.5 shrink-0 group-hover/next:hidden" />
                <Check className="text-success mt-0.5 hidden size-3.5 shrink-0 group-hover/next:block" strokeWidth={3} />
                <span className="min-w-0 [overflow-wrap:anywhere]"><span className="text-muted-foreground tabular-nums">{`${i + 1}/${steps.length} `}</span>{steps[i].text}</span>
            </button>
        );
    };

    const panel = (
        <TasksPanel current="board" openTasks={count('todo') + count('doing') + count('waiting')} practiceCount={notebook.length} archivedCount={archivedCount}>
            <PanelSection label="Avancement" aside={<Pill>{`${count('done')} sur ${items.length}`}</Pill>}>
                <div className="px-1">
                    <p className="text-2xl font-medium tabular-nums">{progress} %</p>
                    <div className="bg-muted mt-2 flex h-1.5 overflow-hidden rounded-full" role="img" aria-label={`${progress} % des tâches terminées`}>
                        {columns.slice().reverse().map((c) => <span key={c.key} style={{ width: `${items.length ? (count(c.key) / items.length) * 100 : 0}%`, background: c.color }} />)}
                    </div>
                    <p className="text-muted-foreground mt-2 text-xs">Terminée depuis 7 jours, une tâche part seule dans l'archive.</p>
                </div>
            </PanelSection>
            {tags.length > 0 && (
                <PanelSection label="Étiquettes" aside={<Pill>{tags.length}</Pill>}>
                    <button className={`${rowClass} ${tag === null ? 'bg-accent' : ''}`} onClick={() => setTag(null)}><span className="flex-1">Toutes</span><Pill>{items.length}</Pill></button>
                    {tags.map((t) => (
                        <button key={t} className={`${rowClass} ${tag === t ? 'bg-accent' : ''}`} onClick={() => setTag(tag === t ? null : t)} aria-pressed={tag === t}>
                            <span className="min-w-0 flex-1 truncate">{t}</span>
                            <Pill>{items.filter((x) => x.tag === t).length}</Pill>
                        </button>
                    ))}
                </PanelSection>
            )}
        </TasksPanel>
    );

    return (
        <AppLayout title="Tableau des tâches" panel={panel} panelTitle="Tâches" actions={<>
            <Button size="sm" onClick={() => setFocusOpen(true)}><Play /> Démarrer</Button>
            {canWrite && <Button size="sm" variant="outline" onClick={() => edit('new')} aria-label="Nouvelle tâche"><Plus /><span className="max-sm:hidden">Nouvelle tâche</span></Button>}
        </>}>
            <Head title="Tâches" />
            {advice && !adviceHidden && (
                <section className="bg-card flex min-w-0 items-center gap-3 rounded-[0.875rem] border py-2.5 pr-2.5 pl-3" aria-label="Conseil du moment">
                    <MomentTile moment={moments[advice.moment]} className="size-9" />
                    <div className="min-w-0 flex-1">
                        <p className="text-sm leading-snug"><span className="font-semibold">{advice.title}.</span> <span className="text-muted-foreground">{advice.text}</span></p>
                    </div>
                    {adviceAction(advice.action) && (
                        advice.action === 'focus'
                            ? <Button size="sm" variant="outline" className="shrink-0 max-sm:hidden" onClick={() => setFocusOpen(true)}><Play /> Démarrer</Button>
                            : <Button size="sm" variant="outline" className="shrink-0 max-sm:hidden" asChild><Link href={adviceAction(advice.action)!.href}>{adviceAction(advice.action)!.label}</Link></Button>
                    )}
                    <button onClick={() => setAdviceSkip(adviceSkip + 1)} aria-label="Un autre conseil" title="Un autre conseil"
                        className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-7 shrink-0 place-items-center rounded-md">
                        <Shuffle className="size-4" />
                    </button>
                    <Button size="sm" variant="ghost" className="text-muted-foreground shrink-0 max-md:hidden" asChild><Link href={route('tasks.method')}>Méthode</Link></Button>
                    <button onClick={() => { setAdviceHidden(true); try { localStorage.setItem('advice-hidden', new Date().toLocaleDateString('en-CA')); } catch { /* sans stockage, masqué jusqu'au rechargement */ } }}
                        aria-label="Masquer le conseil jusqu'à demain" title="Masquer jusqu'à demain" className="text-muted-foreground hover:bg-accent hover:text-foreground grid size-7 shrink-0 place-items-center rounded-md">
                        <X className="size-4" />
                    </button>
                </section>
            )}
            <div className="grid items-start gap-3.5 md:grid-cols-2 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.8fr)_minmax(0,1fr)]">
                <section className={cn(card, 'md:col-span-2 xl:col-span-1')} aria-label="Maintenant">
                    <h2 className={cardTitle}><CalendarDays className="size-3.5" />Maintenant{focus.length > 0 && <Pill tone={focus.some(isLate) ? 'danger' : 'neutral'}>{focus.length}</Pill>}</h2>
                    {focus.length === 0 ? (
                        <div className="flex items-center gap-3 py-1">
                            <span className="bg-success-soft text-success grid size-10 place-items-center rounded-full"><PartyPopper className="size-5" /></span>
                            <p className="text-sm font-medium">Rien d'urgent, rien à relancer.</p>
                        </div>
                    ) : (
                        <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
                            {focus.map((t) => (
                                <li key={t.id} className="grid grid-cols-[minmax(0,1fr)] gap-1">
                                    <div className="flex items-center gap-2.5">
                                        {t.kind === 'meeting'
                                            ? <MeetingTile at={t.meeting_at} className="w-9 text-[0.8em] [&>span:first-child]:py-0.5 [&>span:last-child]:py-1 [&>span:last-child]:text-[0.6875rem]" />
                                            : t.status === 'waiting'
                                                ? <WaitingRing who={t.waiting_for} kind={t.waiting_kind} since={t.waiting_since} followUp={t.follow_up_on} today={now} className="size-8 [&>span]:size-[1.375rem] [&>span]:text-[0.55rem]" />
                                                : <TaskTile icon={t.icon} hue={t.hue} tag={t.tag} title={t.title} priority={t.priority} className="size-8" />}
                                        <button className="min-w-0 flex-1 truncate text-left text-sm font-medium hover:underline" onClick={() => edit(t)}>{t.title}</button>
                                        {t.kind === 'meeting'
                                            ? <Pill>{meetingSpan(t.meeting_at, null)}</Pill>
                                            : t.status === 'waiting' ? <Pill tone="warning"><BellRing className="mr-1 inline size-3 align-[-0.125rem]" />{waitingOf(t.waiting_kind).chase}</Pill> : dueChip(t)}
                                    </div>
                                    {(t.steps?.length ?? 0) > 0 && t.status !== 'waiting' && <div className="grid grid-cols-[minmax(0,1fr)] gap-1 pl-[2.625rem]"><StepBar steps={t.steps!} />{nextLine(t)}</div>}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section className={card} aria-label="Série">
                    <h2 className={cardTitle}><Flame className="size-3.5" />Série</h2>
                    <div className="flex items-end justify-between gap-3">
                        <p className="text-3xl leading-none font-medium tabular-nums">{streak}<span className="text-muted-foreground ml-1.5 text-xs font-normal">{streak > 1 ? 'jours' : 'jour'}</span></p>
                        <div className="flex h-12 items-end gap-1.5" role="img" aria-label={`Tâches terminées sur 7 jours : ${activity.map((a) => a.count).join(', ')}`}>
                            {activity.map((a) => (
                                <div key={a.date} className="grid justify-items-center gap-1" title={`${shortDate(a.date)} : ${a.count}`}>
                                    <span className="w-3 rounded-sm" style={{ height: `${a.count ? 8 + (a.count / peak) * 24 : 3}px`, background: a.count ? 'var(--chart-2)' : 'var(--input)' }} />
                                    <span className={cn('text-[0.625rem] leading-none uppercase', a.date === now ? 'text-foreground font-semibold' : 'text-muted-foreground')}>{day(a.date).toLocaleDateString('fr-FR', { weekday: 'narrow' })}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section className={card} aria-label="Carnet">
                    <h2 className={cardTitle}>
                        <NotebookTabs className="size-3.5" />Carnet
                        {notebook.length > 0 && <Link href={route('practices.index')} className="hover:text-foreground ml-auto flex items-center gap-1 normal-case tracking-normal">Tout voir<ArrowRight className="size-3" /></Link>}
                    </h2>
                    {notebook.length > 0 ? (
                        <>
                            <label className="relative block">
                                <span className="sr-only">Chercher dans le carnet</span>
                                <Search className="text-muted-foreground absolute top-2.5 left-3 size-4" />
                                <input ref={lookupRef} className={`${fieldClass} pr-9 pl-9`} type="search" placeholder="Une commande, un mot…" value={lookup} onChange={(e) => setLookup(e.target.value)} />
                                {!lookup && <Kbd>/</Kbd>}
                            </label>
                            {found.length > 0 ? (
                                <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
                                    {found.map((e) => (
                                        <li key={e.id}>
                                            <button onClick={() => copy(e)} title="Copier" aria-label={`Copier : ${e.title}`} className="hover:bg-muted group flex w-full min-w-0 items-center gap-2.5 rounded-lg p-1 text-left">
                                                <EntryTile entry={e} color={notebookColor(e.category)} className="size-8" />
                                                <span className="grid min-w-0 flex-1">
                                                    <span className="truncate text-sm font-medium">{e.title}</span>
                                                    <span className={cn('text-muted-foreground truncate text-xs', isCode(e) && 'font-mono')}>{e.body.split('\n')[0]}</span>
                                                </span>
                                                <span className={cn('grid size-7 shrink-0 place-items-center rounded-md', copied === e.id ? 'bg-success-soft text-success' : 'text-muted-foreground opacity-60 group-hover:opacity-100')}>
                                                    {copied === e.id ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="text-muted-foreground text-sm">Rien pour « {lookup.trim()} ».</p>
                            )}
                        </>
                    ) : (
                        <div className="flex items-center gap-3">
                            <EntryTile entry={{ category: 'PowerShell', body: '' }} color="var(--chart-1)" className="size-10" />
                            <p className="text-muted-foreground min-w-0 flex-1 text-sm">Les commandes et astuces qu'on oublie, à portée de copie.</p>
                            {canWrite && <Button size="sm" variant="outline" asChild><Link href={route('practices.index')}><Plus /> Noter</Link></Button>}
                        </div>
                    )}
                </section>
            </div>

            <div className="grid items-start gap-3.5 md:grid-cols-2 xl:grid-cols-4">
                {columns.map((col, ci) => {
                    const list = shown.filter((t) => t.status === col.key);
                    const active = over?.status === col.key && drag !== null;
                    const crowded = col.key === 'doing' && list.length > MAX_DOING;
                    return (
                        <section key={col.key} aria-label={col.label} className={cn('bg-muted/50 grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-2 rounded-[0.875rem] border p-2.5 transition-colors', active && 'border-ring bg-accent')}
                            onDragOver={(e) => { if (drag === null) return; e.preventDefault(); if (over?.status !== col.key) setOver({ status: col.key, before: null }); }}
                            onDrop={(e) => { e.preventDefault(); drop(); }}>
                            <header className="flex items-center gap-2 px-1.5 py-1">
                                <i className="size-2 rounded-full" style={{ background: col.color }} />
                                <h2 className="flex-1 text-sm font-semibold">{col.label}</h2>
                                <Pill tone={crowded ? 'warning' : 'neutral'}>{list.length}</Pill>
                                {canWrite && col.key === 'done' && list.length > 0 && <Button variant="ghost" size="sm" className="size-7 p-0" aria-label="Archiver toutes les tâches terminées" title="Tout archiver" onClick={archiveDone}><Archive /></Button>}
                                {canWrite && col.key !== 'done' && <Button variant="ghost" size="sm" className="size-7 p-0" aria-label={`Ajouter une tâche dans ${col.label}`} onClick={() => edit('new', col.key)}><Plus /></Button>}
                            </header>
                            {crowded && <p className="px-1.5"><Pill tone="warning">{`Plus de ${MAX_DOING} en parallèle : termines-en une d'abord`}</Pill></p>}
                            {col.key === 'todo' && canWrite && (
                                <form onSubmit={addQuick}>
                                    <input className={cn(fieldClass, 'bg-card')} aria-label="Ajout rapide d'une tâche" placeholder="Ajouter, puis Entrée" maxLength={160} value={quick} onChange={(e) => setQuick(e.target.value)} />
                                </form>
                            )}
                            {list.map((t) => {
                                const steps = t.steps ?? [];
                                const meeting = t.kind === 'meeting';
                                const w = waitingOf(t.waiting_kind);
                                const since = t.status === 'doing' && t.started_at ? daysSince(t.started_at.slice(0, 10), now) : 0;
                                const SizeIcon = t.size ? sizes[t.size]?.icon : null;
                                return (
                                    <article key={t.id} draggable={canWrite} onDragStart={(e) => { setDrag(t.id); e.dataTransfer.effectAllowed = 'move'; }} onDragEnd={() => { setDrag(null); setOver(null); }}
                                        onDragOver={(e) => { if (drag === null) return; e.preventDefault(); e.stopPropagation(); if (over?.before !== t.id) setOver({ status: col.key, before: t.id }); }}
                                        className={cn('grid grid-cols-[minmax(0,1fr)] gap-2 border shadow-xs', meeting ? 'rounded-2xl p-3.5' : 'bg-card rounded-[0.625rem] border-l-[3px] p-3',
                                            canWrite && 'cursor-grab active:cursor-grabbing', drag === t.id && 'opacity-40', over?.before === t.id && drag !== t.id && 'ring-ring ring-2', t.status === 'done' && meeting && 'opacity-70')}
                                        style={meeting
                                            ? { background: `color-mix(in oklab, ${MEETING} 7%, var(--card))`, borderColor: `color-mix(in oklab, ${MEETING} 22%, var(--border))` }
                                            : { borderLeftColor: edge(t.priority) }}>
                                        <div className="flex items-start gap-2.5">
                                            {meeting
                                                ? <MeetingTile at={t.meeting_at} />
                                                : t.status === 'waiting'
                                                    ? <WaitingRing who={t.waiting_for} kind={t.waiting_kind} since={t.waiting_since} followUp={t.follow_up_on} today={now} />
                                                    : <TaskTile icon={t.icon} hue={t.hue} tag={t.tag} title={t.title} priority={t.priority} className={cn(t.status === 'done' && 'opacity-50')} />}
                                            <button className="min-w-0 flex-1 text-left hover:underline" onClick={() => edit(t)} aria-label={`Ouvrir ${meeting ? 'la réunion' : 'la tâche'} ${t.title}`}>
                                                <span className={cn('block text-sm font-medium [overflow-wrap:anywhere]', t.status === 'done' && 'text-muted-foreground line-through')}>{t.title}</span>
                                                {meeting && (
                                                    <span className="text-muted-foreground mt-0.5 grid gap-0.5 text-xs">
                                                        <span>{meetingSpan(t.meeting_at, t.meeting_minutes)}{t.meeting_at && t.meeting_at.slice(0, 10) !== now ? ` · ${shortDate(t.meeting_at.slice(0, 10))}` : ''}</span>
                                                        {t.location && <span className="flex min-w-0 items-center gap-1"><MapPin className="size-3 shrink-0" /><span className="truncate">{t.location}</span></span>}
                                                    </span>
                                                )}
                                                {t.status === 'waiting' && (
                                                    <span className="text-muted-foreground block text-xs">{`${waitingText(t.waiting_kind, t.waiting_for)} · depuis ${daysSince(t.waiting_since, now)} j${t.follow_ups ? ` · ${t.follow_ups} ${(t.waiting_kind ?? 'person') === 'person' ? 'relance' : 'point'}${t.follow_ups > 1 ? 's' : ''}` : ''}`}</span>
                                                )}
                                                {since > 0 && <span className="text-muted-foreground block text-xs">{`En cours depuis ${since} j`}</span>}
                                            </button>
                                            {t.status !== 'waiting' && <span className="pt-0.5">{checkButton(t)}</span>}
                                        </div>
                                        {meeting && t.attendees && <Attendees names={t.attendees} className="pl-[3.375rem]" />}
                                        {steps.length > 0 && t.status !== 'waiting' && <div className={cn('grid grid-cols-[minmax(0,1fr)] gap-1', meeting ? 'pl-[3.375rem]' : 'pl-[2.875rem]')}><StepBar steps={steps} />{nextLine(t)}</div>}
                                        {t.status === 'waiting' && canWrite && (
                                            <div className="flex flex-wrap gap-1.5 pl-[3.125rem]">
                                                <Button size="sm" variant={toFollowUp(t) ? 'default' : 'outline'} className="h-7 px-2.5 text-xs" onClick={() => followUp(t)}><BellRing /> {toFollowUp(t) ? w.chase : w.chased}</Button>
                                                <Button size="sm" variant="outline" className="h-7 px-2.5 text-xs" onClick={() => received(t)}><Check /> {w.got}</Button>
                                            </div>
                                        )}
                                        <div className={cn('flex flex-wrap items-center gap-1.5', meeting ? 'pl-[3.375rem]' : 'pl-[2.875rem]')}>
                                            {t.priority === 'high' && !meeting && <Pill tone="danger"><Flame className="mr-0.5 inline size-3 align-[-1px]" />Prioritaire</Pill>}
                                            {SizeIcon && <Pill><SizeIcon className="mr-1 inline size-3 align-[-1px]" />{sizes[t.size!].label}</Pill>}
                                            {t.tag && <Pill>{t.tag}</Pill>}
                                            {!meeting && dueChip(t)}
                                            {t.recurrence && <Pill><Repeat className="inline size-3 align-[-1px]" aria-label={repeats[t.recurrence]} /></Pill>}
                                            {canWrite && (
                                                <span className="ml-auto flex items-center">
                                                    {ci > 0 && <Button variant="ghost" size="sm" className="size-6 p-0" aria-label={`Déplacer vers ${columns[ci - 1].label}`} onClick={() => move(t.id, columns[ci - 1].key, null)}><ChevronLeft /></Button>}
                                                    {ci < columns.length - 1 && <Button variant="ghost" size="sm" className="size-6 p-0" aria-label={`Déplacer vers ${columns[ci + 1].label}`} onClick={() => move(t.id, columns[ci + 1].key, null)}><ChevronRight /></Button>}
                                                    {t.status === 'done' && <Button variant="ghost" size="sm" className="size-6 p-0" aria-label={`Archiver ${t.title}`} title="Archiver" onClick={() => archive(t.id)}><Archive /></Button>}
                                                    {arming === t.id
                                                        ? <Button variant="destructive" size="sm" className="h-6 px-2 text-xs" onClick={() => destroy(t.id)}>Supprimer ?</Button>
                                                        : <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive size-6 p-0" aria-label={`Supprimer ${t.title}`} title="Supprimer" onClick={() => destroy(t.id)}><Trash2 /></Button>}
                                                </span>
                                            )}
                                        </div>
                                    </article>
                                );
                            })}
                            {list.length === 0 && col.key !== 'todo' && <p className="text-muted-foreground px-1.5 py-3 text-xs">Vide.</p>}
                        </section>
                    );
                })}
            </div>

            <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
                {/* Grand écran : deux colonnes (étapes à gauche, fiche à droite), chacune défile seule si besoin ; la fenêtre tient dans l'écran.
                    Petit écran : tout s'empile et la fenêtre défile. */}
                <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl lg:max-w-5xl lg:grid-rows-[auto_minmax(0,1fr)] lg:overflow-hidden xl:max-w-6xl">
                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:pr-8">
                    <DialogHeader>
                        <DialogTitle>{editing === 'new' ? (meetingForm ? 'Nouvelle réunion' : 'Nouvelle tâche') : meetingForm ? 'La réunion' : 'La tâche'}</DialogTitle>
                        <DialogDescription>{meetingForm ? 'Quand, où, avec qui. Les étapes servent à la préparer et à noter les suites.' : editing === 'new' ? 'Un titre suffit. Les étapes t\'aideront à ne rien oublier.' : 'Coche les étapes au fur et à mesure : la tâche avance toute seule.'}</DialogDescription>
                    </DialogHeader>
                    {canWrite && (
                        <div className="bg-muted grid grid-cols-2 gap-0.5 rounded-lg p-0.5 lg:w-72" role="radiogroup" aria-label="Type">
                            {([['task', ListTodo, 'Tâche'], ['meeting', Users, 'Réunion']] as const).map(([k, Icon, label]) => (
                                <button type="button" key={k} role="radio" aria-checked={form.data.kind === k} onClick={() => form.setData('kind', k)}
                                    className={cn('flex h-8 items-center justify-center gap-1.5 rounded-md text-sm font-medium', form.data.kind === k ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground')}>
                                    <Icon className="size-4" />{label}
                                </button>
                            ))}
                        </div>
                    )}
                    </div>
                    <div className="grid min-w-0 gap-4 lg:min-h-0 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-6">
                    <section className="grid min-w-0 content-start gap-2 lg:min-h-0 lg:overflow-y-auto lg:pr-1" aria-label="Étapes">
                        <h3 className="flex items-center gap-2 text-[0.8125rem] font-semibold">
                            {meetingForm ? 'Préparer et suites' : 'Étapes'}{(open ? open.steps : form.data.steps)?.length ? <Pill>{`${(open ? open.steps! : form.data.steps).filter((s) => s.done).length}/${(open ? open.steps! : form.data.steps).length}`}</Pill> : null}
                        </h3>
                        {open ? (
                            <StepPath steps={open.steps ?? []} onChange={(s) => saveSteps(open.id, s)} canWrite={canWrite} />
                        ) : (
                            <StepPath steps={form.data.steps} onChange={(s) => form.setData('steps', s)} canWrite={canWrite} />
                        )}
                    </section>
                    <form onSubmit={submit} className="grid min-w-0 content-start gap-4 border-t pt-4 lg:min-h-0 lg:overflow-y-auto lg:border-t-0 lg:border-l lg:pt-0 lg:pr-1 lg:pl-6">
                        <label className="grid gap-1.5 text-[0.8125rem] font-medium">{meetingForm ? 'Sujet' : 'Titre'}<input className={fieldClass} required maxLength={160} autoFocus={editing === 'new'} disabled={!canWrite} placeholder={meetingForm ? 'Comité de suivi GLPI' : undefined} value={form.data.title} onChange={(e) => form.setData('title', e.target.value)} />{form.errors.title && <span className="text-danger text-xs font-normal">{form.errors.title}</span>}</label>
                        {meetingForm ? (
                            <div className="grid gap-3 rounded-2xl border p-3.5 sm:grid-cols-2" style={{ background: `color-mix(in oklab, ${MEETING} 6%, var(--card))`, borderColor: `color-mix(in oklab, ${MEETING} 20%, var(--border))` }}>
                                <label className="grid gap-1.5 text-[0.8125rem] font-medium">Date et heure<input className={fieldClass} type="datetime-local" required disabled={!canWrite} value={form.data.meeting_at} onChange={(e) => form.setData('meeting_at', e.target.value)} />{form.errors.meeting_at && <span className="text-danger text-xs font-normal">{form.errors.meeting_at}</span>}</label>
                                <label className="grid gap-1.5 text-[0.8125rem] font-medium">Durée<select className={fieldClass} disabled={!canWrite} value={form.data.meeting_minutes} onChange={(e) => form.setData('meeting_minutes', e.target.value)}><option value="">Non précisée</option>{durations.map((m) => <option key={m} value={m}>{minutesLabel(m)}</option>)}</select></label>
                                <label className="grid gap-1.5 text-[0.8125rem] font-medium">Lieu ou lien<input className={fieldClass} maxLength={160} placeholder="Salle B, Teams…" disabled={!canWrite} value={form.data.location} onChange={(e) => form.setData('location', e.target.value)} /></label>
                                <label className="grid gap-1.5 text-[0.8125rem] font-medium">Participants<input className={fieldClass} maxLength={200} placeholder="Jean Martin, Sophie Durand…" disabled={!canWrite} value={form.data.attendees} onChange={(e) => form.setData('attendees', e.target.value)} /><span className="text-muted-foreground text-xs font-normal">Séparés par des virgules.</span></label>
                            </div>
                        ) : (
                            <fieldset className="grid gap-2" disabled={!canWrite}>
                                <legend className="mb-1.5 flex items-center gap-2.5 text-[0.8125rem] font-medium">
                                    <TaskTile icon={form.data.icon || null} hue={form.data.hue || null} tag={form.data.tag || null} title={form.data.title || '?'} priority={form.data.priority as Priority} className="size-8" />
                                    Image de la tâche
                                </legend>
                                <div className="grid grid-cols-8 gap-1 lg:grid-cols-12" role="radiogroup" aria-label="Pictogramme">
                                    {Object.entries(taskIcons).map(([key, { icon: Icon, label }]) => (
                                        <button type="button" key={key} role="radio" aria-checked={form.data.icon === key} aria-label={label} title={label}
                                            onClick={() => form.setData('icon', form.data.icon === key ? '' : key)}
                                            className={cn('grid aspect-square place-items-center rounded-md border transition-colors', form.data.icon === key ? 'text-white' : 'text-muted-foreground hover:text-foreground border-transparent bg-muted/60')}
                                            style={form.data.icon === key ? { background: hueOf(form.data.hue || null, form.data.tag || null), borderColor: 'transparent' } : undefined}>
                                            <Icon className="size-4" />
                                        </button>
                                    ))}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Couleur">
                                    {Object.entries(taskHues).map(([key, hex]) => (
                                        <button type="button" key={key} role="radio" aria-checked={form.data.hue === key} aria-label={`Couleur ${key}`}
                                            onClick={() => form.setData('hue', form.data.hue === key ? '' : key)}
                                            className={cn('size-6 rounded-full border-2 border-transparent transition-transform hover:scale-110', form.data.hue === key && 'border-foreground scale-110')} style={{ background: hex }} />
                                    ))}
                                    <span className="text-muted-foreground ml-1 text-xs">Sans choix : couleur de l'étiquette.</span>
                                </div>
                            </fieldset>
                        )}
                        {!meetingForm && (
                            <div className="grid gap-3 sm:grid-cols-2">
                                <fieldset className="grid gap-1.5" disabled={!canWrite}>
                                    <legend className="mb-1.5 text-[0.8125rem] font-medium">Priorité</legend>
                                    <div className="bg-muted grid grid-cols-3 gap-0.5 rounded-lg p-0.5" role="radiogroup" aria-label="Priorité">
                                        {(Object.entries(priorities) as [Priority, (typeof priorities)[Priority]][]).reverse().map(([k, p]) => (
                                            <button type="button" key={k} role="radio" aria-checked={form.data.priority === k} onClick={() => form.setData('priority', k)}
                                                className={cn('flex h-8 items-center justify-center gap-1 rounded-md text-xs font-medium', form.data.priority === k ? 'bg-background shadow-xs' : 'text-muted-foreground hover:text-foreground')}
                                                style={form.data.priority === k && k === 'high' ? { color: p.color } : undefined}>
                                                <p.icon className="size-3.5" />{p.label}
                                            </button>
                                        ))}
                                    </div>
                                </fieldset>
                                <fieldset className="grid gap-1.5" disabled={!canWrite}>
                                    <legend className="mb-1.5 text-[0.8125rem] font-medium">Taille, à la louche</legend>
                                    <div className="bg-muted grid grid-cols-3 gap-0.5 rounded-lg p-0.5" role="radiogroup" aria-label="Taille">
                                        {Object.entries(sizes).map(([k, z]) => (
                                            <button type="button" key={k} role="radio" aria-checked={form.data.size === k} onClick={() => form.setData('size', form.data.size === k ? '' : k)} title={z.label}
                                                className={cn('flex h-8 items-center justify-center gap-1 rounded-md text-xs font-medium', form.data.size === k ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground')}>
                                                <z.icon className="size-3.5 shrink-0" /><span className="truncate">{z.short}</span>
                                            </button>
                                        ))}
                                    </div>
                                </fieldset>
                            </div>
                        )}
                        {form.data.status === 'waiting' && !meetingForm && (
                            <div className="grid gap-2.5">
                                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="J'attends">
                                    {Object.entries(waitingKinds).map(([k, w]) => (
                                        <button type="button" key={k} role="radio" aria-checked={(form.data.waiting_kind || 'person') === k} disabled={!canWrite} onClick={() => form.setData('waiting_kind', k)}
                                            className={cn('flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium', (form.data.waiting_kind || 'person') === k ? 'border-foreground/50 bg-accent' : 'text-muted-foreground hover:bg-accent/60')}>
                                            <w.icon className="size-3.5" />{w.label}
                                        </button>
                                    ))}
                                </div>
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <label className="grid gap-1.5 text-[0.8125rem] font-medium">{waitingOf(form.data.waiting_kind).ask}<input className={fieldClass} maxLength={80} placeholder={waitingOf(form.data.waiting_kind).placeholder} disabled={!canWrite} value={form.data.waiting_for} onChange={(e) => form.setData('waiting_for', e.target.value)} /></label>
                                    <label className="grid gap-1.5 text-[0.8125rem] font-medium">{(form.data.waiting_kind || 'person') === 'person' ? 'Relancer le' : 'Faire le point le'}<input className={fieldClass} type="date" disabled={!canWrite} value={form.data.follow_up_on} onChange={(e) => form.setData('follow_up_on', e.target.value)} /></label>
                                </div>
                            </div>
                        )}
                        <label className="grid gap-1.5 text-[0.8125rem] font-medium">{meetingForm ? 'Notes, ordre du jour' : 'Notes'}<textarea className={`${fieldClass} h-auto py-2`} rows={2} disabled={!canWrite} value={form.data.notes} onChange={(e) => form.setData('notes', e.target.value)} /></label>
                        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                            {editing === 'new' && !meetingForm && <label className="grid gap-1.5 text-[0.8125rem] font-medium">Colonne<select className={fieldClass} value={form.data.status} onChange={(e) => form.setData('status', e.target.value as Status)}>{columns.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select></label>}
                            {!meetingForm && <label className="grid gap-1.5 text-[0.8125rem] font-medium">Échéance<input className={fieldClass} type="date" disabled={!canWrite} value={form.data.due_date} onChange={(e) => form.setData('due_date', e.target.value)} /></label>}
                            <label className="grid gap-1.5 text-[0.8125rem] font-medium">Répétition<select className={fieldClass} disabled={!canWrite} value={form.data.recurrence} onChange={(e) => form.setData('recurrence', e.target.value)}><option value="">Jamais</option>{Object.entries(repeats).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
                            <label className="grid gap-1.5 text-[0.8125rem] font-medium">Étiquette<input className={fieldClass} list="task-tags" maxLength={40} placeholder="Projet, client…" disabled={!canWrite} value={form.data.tag} onChange={(e) => form.setData('tag', e.target.value)} /><datalist id="task-tags">{tags.map((t) => <option key={t} value={t} />)}</datalist></label>
                        </div>
                        {canWrite && (
                            <DialogFooter className="gap-2 sm:justify-between">
                                {open ? (
                                    <span className="flex gap-2">
                                        <Button type="button" variant="outline" onClick={() => { archive(open.id); setEditing(null); }} title="Archiver"><Archive /><span className="max-sm:sr-only">Archiver</span></Button>
                                        <Button type="button" variant="outline" onClick={() => duplicate(open)} title="Refaire la même chose : une copie, étapes décochées"><CopyPlus /><span className="max-sm:sr-only">Dupliquer</span></Button>
                                        <Button type="button" variant="outline" onClick={remove} aria-label="Supprimer" title="Supprimer"><Trash2 /></Button>
                                    </span>
                                ) : <span />}
                                <Button type="submit" disabled={form.processing}>{editing === 'new' ? 'Ajouter' : 'Enregistrer'}</Button>
                            </DialogFooter>
                        )}
                    </form>
                    </div>
                </DialogContent>
            </Dialog>

            <Dialog open={asking !== null} onOpenChange={(o) => !o && setAsking(null)}>
                <DialogContent className="sm:max-w-sm">
                    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (asking) move(asking.id, 'waiting', asking.before, whoDraft.trim(), kindDraft); setAsking(null); }}>
                        <DialogHeader>
                            <DialogTitle>J'attends quoi ?</DialogTitle>
                            <DialogDescription>{`${kindDraft === 'person' ? 'Une relance' : 'Un point'} te sera proposé${kindDraft === 'person' ? 'e' : ''} dans ${FOLLOW_UP_DAYS} jours.`}</DialogDescription>
                        </DialogHeader>
                        <div className="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-1.5" role="radiogroup" aria-label="J'attends">
                            {Object.entries(waitingKinds).map(([k, w]) => (
                                <button type="button" key={k} role="radio" aria-checked={kindDraft === k} onClick={() => setKindDraft(k)}
                                    className={cn('flex flex-col items-center gap-1 rounded-xl border p-2 text-xs font-medium', kindDraft === k ? 'border-foreground/50 bg-accent' : 'text-muted-foreground hover:bg-accent/60')}>
                                    <w.icon className="size-4" />{w.label}
                                </button>
                            ))}
                        </div>
                        <input className={fieldClass} autoFocus maxLength={80} placeholder={`${waitingOf(kindDraft).ask} ${waitingOf(kindDraft).placeholder}`} value={whoDraft} onChange={(e) => setWhoDraft(e.target.value)} aria-label="Ce que j'attends" />
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setAsking(null)}>Annuler</Button>
                            <Button type="submit">Mettre en attente</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <TaskFocus open={focusOpen} onOpenChange={setFocusOpen} tasks={items} today={now} canWrite={canWrite}
                onStep={checkNext} onDone={(t) => move(t.id, 'done', null)} onWait={(t, who, kind) => move(t.id, 'waiting', null, who, kind)}
                onFollowUp={followUp} onReceived={received} />
        </AppLayout>
    );
}
