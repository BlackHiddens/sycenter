import { fieldClass, Pill } from '@/components/sy';
import { nextIndex, type Step, StepBar } from '@/components/task-steps';
import { daysSince, MeetingTile, meetingSpan, type Priority, sizes, TaskTile, WaitingRing, waitingKinds, waitingOf, waitingText } from '@/components/task-visual';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { AlarmClock, BellRing, Check, Flame, Hourglass, MapPin, PartyPopper, Play, SkipForward, Sun, type LucideIcon, Users } from 'lucide-react';
import { useEffect, useState } from 'react';

export type FocusTask = {
    id: number; title: string; notes: string | null; status: 'todo' | 'doing' | 'waiting' | 'done'; priority: Priority;
    tag: string | null; due_date: string | null; steps: Step[] | null; icon: string | null; hue: string | null;
    waiting_for: string | null; waiting_kind: string | null; waiting_since: string | null; follow_up_on: string | null;
    kind: string; meeting_at: string | null; meeting_minutes: number | null; location: string | null; size: string | null;
};

type Reason = { rank: number; icon: LucideIcon; label: string; tone: 'danger' | 'warning' | 'neutral' };

/**
 * Pourquoi cette tâche passe maintenant. Le rang fixe l'ordre de passage ; null : pas pour aujourd'hui.
 * 0 retard · 1 relance due ou réunion imminente · 2 échéance ou réunion du jour · 3 priorité haute · 4 déjà commencée · 5 le reste.
 */
export function reasonFor(t: FocusTask, today: string): Reason | null {
    if (t.status === 'done') return null;
    if (t.kind === 'meeting') {
        const d = t.meeting_at?.slice(0, 10);
        if (!d || d > today) return null;
        const closing = { rank: 4, icon: Users, label: 'Réunion passée : note la suite et clôture-la', tone: 'neutral' } as const;
        if (d < today) return closing;
        // Aujourd'hui : bientôt (moins d'une heure) ou en cours, elle passe en tête ; plus tard, avec les choses du jour ;
        // finie, il reste à noter ses suites.
        const start = new Date(`${t.meeting_at!.slice(0, 16)}:00`).getTime();
        const end = start + (t.meeting_minutes ?? 60) * 6e4;
        const now = Date.now();
        if (now > end) return closing;
        if (now >= start) return { rank: 1, icon: Users, label: 'Réunion en cours', tone: 'warning' };
        if (start - now <= 36e5) return { rank: 1, icon: Users, label: `Réunion dans ${Math.max(1, Math.round((start - now) / 6e4))} min`, tone: 'warning' };
        return { rank: 2, icon: Users, label: `Réunion à ${meetingSpan(t.meeting_at, null)}`, tone: 'neutral' };
    }
    if (t.status === 'waiting') {
        if (!t.follow_up_on || t.follow_up_on > today) return null;
        const w = waitingOf(t.waiting_kind);
        return { rank: 1, icon: BellRing, label: `${w.chase} : ${waitingText(t.waiting_kind, t.waiting_for)}`, tone: 'warning' };
    }
    if (t.due_date && t.due_date < today) {
        const n = daysSince(t.due_date, today);
        return { rank: 0, icon: AlarmClock, label: `En retard de ${n} jour${n > 1 ? 's' : ''}`, tone: 'danger' };
    }
    if (t.due_date === today) return { rank: 2, icon: Sun, label: "À faire aujourd'hui", tone: 'warning' };
    if (t.priority === 'high') return { rank: 3, icon: Flame, label: t.status === 'doing' ? 'Priorité haute · déjà commencée' : 'Priorité haute', tone: 'danger' };
    if (t.status === 'doing') return { rank: 4, icon: Play, label: 'Déjà commencée', tone: 'neutral' };
    return { rank: 5, icon: Hourglass, label: t.priority === 'low' ? 'Quand tu auras le temps' : 'Ensuite', tone: 'neutral' };
}

const weight: Record<Priority, number> = { high: 0, normal: 1, low: 2 };
/**
 * Ordre d'urgence : la raison d'abord, puis la priorité (une haute passe avant une normale de même rang),
 * puis l'heure de la réunion ou l'échéance la plus proche, puis l'ordre du tableau.
 */
export function byUrgency<T extends FocusTask>(list: T[], today: string) {
    return list.map((t, i) => ({ t, i, r: reasonFor(t, today) }))
        .filter((x): x is { t: T; i: number; r: Reason } => x.r !== null)
        .sort((a, b) => a.r.rank - b.r.rank || weight[a.t.priority] - weight[b.t.priority]
            || (a.t.meeting_at ?? a.t.due_date ?? '9').localeCompare(b.t.meeting_at ?? b.t.due_date ?? '9') || a.i - b.i);
}

/** Ordre de passage du mode Démarrer. */
export const focusQueue = (tasks: FocusTask[], today: string) => byUrgency(tasks, today).map((x) => x.t.id);

type Props<T extends FocusTask> = {
    open: boolean; onOpenChange: (open: boolean) => void; tasks: T[]; today: string; canWrite: boolean;
    onStep: (t: T) => void; onDone: (t: T) => void; onWait: (t: T, who: string, kind: string) => void;
    onFollowUp: (t: T) => void; onReceived: (t: T) => void;
};

/** Une seule carte à la fois, grande, avec son image : on ne choisit pas, on fait ou on passe. */
export default function TaskFocus<T extends FocusTask>({ open, onOpenChange, tasks, today, canWrite, onStep, onDone, onWait, onFollowUp, onReceived }: Props<T>) {
    const [queue, setQueue] = useState<number[]>([]);
    const [at, setAt] = useState(0);
    const [outcome, setOutcome] = useState<Record<number, 'done' | 'skip' | 'wait'>>({});
    const [asking, setAsking] = useState(false);
    const [who, setWho] = useState('');
    const [waitKind, setWaitKind] = useState('person');

    // La file est figée à l'ouverture : les cartes ne changent pas d'ordre sous les yeux.
    useEffect(() => {
        if (!open) return;
        setQueue(focusQueue(tasks, today));
        setAt(0);
        setOutcome({});
        setAsking(false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const current = tasks.find((t) => t.id === queue[at]);
    const finished = at >= queue.length;
    const next = (kind: 'done' | 'skip' | 'wait') => {
        setOutcome({ ...outcome, [queue[at]]: kind });
        setAsking(false);
        setWho('');
        setWaitKind('person');
        setAt(at + 1);
    };
    const steps = current?.steps ?? [];
    const ni = nextIndex(steps);
    const reason = current ? reasonFor(current, today) ?? reasonFor({ ...current, status: 'todo' }, today) : null;
    const doneCount = Object.values(outcome).filter((o) => o !== 'skip').length;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-xl" aria-describedby={undefined}>
                <DialogTitle className="sr-only">Démarrer : une tâche à la fois</DialogTitle>
                <div className="flex items-center gap-1.5 border-b px-5 py-3.5 pr-12" aria-label={`Tâche ${Math.min(at + 1, queue.length)} sur ${queue.length}`}>
                    {queue.map((id, i) => (
                        <span key={id} className={cn('h-1.5 flex-1 rounded-full transition-colors',
                            outcome[id] === 'done' ? 'bg-success' : outcome[id] === 'wait' ? 'bg-chart-4' : outcome[id] === 'skip' ? 'bg-input' : i === at ? 'bg-foreground' : 'bg-muted')} />
                    ))}
                </div>

                {finished || !current ? (
                    <div className="grid justify-items-center gap-3 px-6 py-12 text-center">
                        <span className="bg-success-soft text-success grid size-16 place-items-center rounded-full"><PartyPopper className="size-8" /></span>
                        <p className="text-xl font-semibold">{queue.length ? 'Tout est passé en revue' : "Rien d'urgent"}</p>
                        <DialogDescription>{queue.length ? `${doneCount} avancée${doneCount > 1 ? 's' : ''} sur ${queue.length}.` : 'Ni retard, ni relance, ni tâche du jour.'}</DialogDescription>
                        <Button className="mt-2" onClick={() => onOpenChange(false)}>Retour au tableau</Button>
                    </div>
                ) : (
                    <div className="grid gap-5 px-6 pt-7 pb-6">
                        <div className="flex items-center gap-4">
                            {current.kind === 'meeting'
                                ? <MeetingTile at={current.meeting_at} className="w-20 [&>span:last-child]:py-3 [&>span:last-child]:text-xl" />
                                : current.status === 'waiting'
                                    ? <WaitingRing who={current.waiting_for} kind={current.waiting_kind} since={current.waiting_since} followUp={current.follow_up_on} today={today} className="size-20 [&>span]:size-14 [&>span]:text-lg" />
                                    : <TaskTile icon={current.icon} hue={current.hue} tag={current.tag} title={current.title} priority={current.priority} className="size-20 rounded-2xl text-3xl" />}
                            <div className="grid min-w-0 gap-1.5">
                                {reason && (
                                    <span className="w-fit"><Pill tone={reason.tone}><reason.icon className="mr-1 inline size-3 align-[-0.125rem]" />{reason.label}</Pill></span>
                                )}
                                <p className="text-xl leading-snug font-semibold [overflow-wrap:anywhere]">{current.title}</p>
                                <span className="flex flex-wrap gap-1.5">
                                    {current.tag && <Pill>{current.tag}</Pill>}
                                    {current.size && sizes[current.size] && <Pill>{sizes[current.size].label}</Pill>}
                                    {current.kind === 'meeting' && current.location && <Pill><MapPin className="mr-1 inline size-3 align-[-0.125rem]" />{current.location}</Pill>}
                                </span>
                            </div>
                        </div>

                        {steps.length > 0 && ni >= 0 && current.status !== 'waiting' && (
                            <div className="bg-muted/60 grid gap-2.5 rounded-xl p-4">
                                <StepBar steps={steps} />
                                <p className="text-muted-foreground text-xs tracking-wider uppercase">{`Prochaine étape · ${ni + 1}/${steps.length}`}</p>
                                <p className="text-base font-medium [overflow-wrap:anywhere]">{steps[ni].text}</p>
                            </div>
                        )}
                        {current.status === 'waiting' && (
                            <p className="bg-muted/60 rounded-xl p-4 text-sm">
                                {`${(current.waiting_kind ?? 'person') === 'person' ? 'En attente de ' : 'En attente : '}${waitingText(current.waiting_kind, current.waiting_for)}, depuis ${daysSince(current.waiting_since, today)} jour${daysSince(current.waiting_since, today) > 1 ? 's' : ''}.`}
                            </p>
                        )}
                        {current.notes && <p className="text-muted-foreground line-clamp-3 text-sm [overflow-wrap:anywhere] whitespace-pre-line">{current.notes}</p>}

                        {asking ? (
                            <form className="grid gap-2.5" onSubmit={(e) => { e.preventDefault(); onWait(current, who.trim(), waitKind); next('wait'); }}>
                                <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="J'attends">
                                    {Object.entries(waitingKinds).map(([k, w]) => (
                                        <button type="button" key={k} role="radio" aria-checked={waitKind === k} onClick={() => setWaitKind(k)}
                                            className={cn('flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-medium', waitKind === k ? 'border-foreground/50 bg-accent' : 'text-muted-foreground hover:bg-accent/60')}>
                                            <w.icon className="size-3.5" />{w.label}
                                        </button>
                                    ))}
                                </div>
                                <div className="flex gap-2">
                                    <input className={fieldClass} autoFocus maxLength={80} placeholder={`${waitingOf(waitKind).ask} ${waitingOf(waitKind).placeholder}`} value={who} onChange={(e) => setWho(e.target.value)} aria-label="Ce que j'attends" />
                                    <Button type="submit">Valider</Button>
                                </div>
                            </form>
                        ) : (
                            <div className="flex flex-wrap gap-2">
                                {canWrite && current.status === 'waiting' && (
                                    <>
                                        <Button onClick={() => { onFollowUp(current); next('done'); }}><BellRing /> {waitingOf(current.waiting_kind).chased}</Button>
                                        <Button variant="outline" onClick={() => { onReceived(current); next('done'); }}><Check /> {waitingOf(current.waiting_kind).got}</Button>
                                    </>
                                )}
                                {canWrite && current.status !== 'waiting' && (
                                    <>
                                        <Button onClick={() => {
                                            if (steps.length && ni >= 0 && ni < steps.length - 1) { onStep(current); return; }
                                            if (steps.length && ni >= 0) onStep(current); else onDone(current);
                                            next('done');
                                        }}>
                                            <Check /> {steps.length && ni >= 0 && ni < steps.length - 1 ? 'Étape faite' : current.kind === 'meeting' ? 'Réunion tenue' : "C'est fait"}
                                        </Button>
                                        {current.kind !== 'meeting' && <Button variant="outline" onClick={() => setAsking(true)}><Hourglass /> J'attends</Button>}
                                    </>
                                )}
                                <Button variant="ghost" className="ml-auto" onClick={() => next('skip')}><SkipForward /> Plus tard</Button>
                            </div>
                        )}
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}
