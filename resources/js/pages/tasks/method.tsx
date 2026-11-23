import { type Advice, adviceAction, type Moment, MomentTile } from '@/components/method';
import { fieldClass, PanelSection, Pill, rowClass } from '@/components/sy';
import TasksPanel from '@/components/tasks-panel';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import AppLayout from '@/layouts/app-layout';
import { cn } from '@/lib/utils';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowRight, Pencil, Plus, Trash2, UserRound } from 'lucide-react';
import { type FormEvent, useState } from 'react';

type Rule = { id: number; moment: string; title: string; body: string | null };
type Props = {
    moments: Record<string, Moment>; advices: Advice[]; rules: Rule[];
    openTasks: number; practiceCount: number; archivedCount: number; canWrite: boolean;
};

export default function Method({ moments, advices, rules, openTasks, practiceCount, archivedCount, canWrite }: Props) {
    const keys = Object.keys(moments);
    const [editing, setEditing] = useState<Rule | 'new' | null>(null);
    const form = useForm({ moment: keys[0], title: '', body: '' });

    const open = (r: Rule | 'new', moment?: string) => {
        form.clearErrors();
        form.setData(r === 'new' ? { moment: moment ?? keys[0], title: '', body: '' } : { moment: r.moment, title: r.title, body: r.body ?? '' });
        setEditing(r);
    };
    const submit = (e: FormEvent) => {
        e.preventDefault();
        const options = { preserveScroll: true, onSuccess: () => setEditing(null) };
        if (editing === 'new') form.post(route('tasks.method.store'), options);
        else if (editing) form.put(route('tasks.method.update', editing.id), options);
    };
    const remove = () => editing && editing !== 'new' && router.delete(route('tasks.method.destroy', editing.id), { preserveScroll: true, onSuccess: () => setEditing(null) });
    const err = (k: 'moment' | 'title' | 'body') => form.errors[k] && <span className="text-danger text-xs font-normal">{form.errors[k]}</span>;

    const panel = (
        <TasksPanel current="method" openTasks={openTasks} practiceCount={practiceCount} archivedCount={archivedCount}>
            <PanelSection label="Moments">
                {keys.map((k) => (
                    <a key={k} href={`#${k}`} className={cn(rowClass, 'font-normal')}>
                        <i className="size-2 shrink-0 rounded-full" style={{ background: moments[k].color }} />
                        <span className="min-w-0 flex-1 truncate">{moments[k].name}</span>
                        <Pill>{advices.filter((a) => a.moment === k).length + rules.filter((r) => r.moment === k).length}</Pill>
                    </a>
                ))}
            </PanelSection>
        </TasksPanel>
    );

    return (
        <AppLayout title="Méthode" panel={panel} panelTitle="Tâches" actions={canWrite && <Button size="sm" onClick={() => open('new')}><Plus /> Ma règle</Button>}>
            <Head title="Méthode" />
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-6">
                {keys.map((k) => {
                    const list = advices.filter((a) => a.moment === k);
                    const mine = rules.filter((r) => r.moment === k);
                    return (
                        <section key={k} id={k} className="grid min-w-0 scroll-mt-4 grid-cols-[minmax(0,1fr)] gap-3" aria-label={moments[k].name}>
                            <div className="flex items-center gap-2.5">
                                <MomentTile moment={moments[k]} className="size-8" />
                                <h2 className="text-base font-semibold">{moments[k].name}</h2>
                                {canWrite && (
                                    <button onClick={() => open('new', k)} className="text-muted-foreground hover:text-foreground hover:bg-accent ml-1 flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs">
                                        <Plus className="size-3.5" />Ma règle
                                    </button>
                                )}
                            </div>
                            <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                {mine.map((r) => (
                                    <article key={`r${r.id}`} className="bg-card grid min-w-0 content-start gap-1.5 rounded-[0.875rem] border border-l-[3px] p-4" style={{ borderLeftColor: moments[k].color }}>
                                        <div className="flex items-start gap-2">
                                            <h3 className="min-w-0 flex-1 text-sm leading-snug font-semibold [overflow-wrap:anywhere]">{r.title}</h3>
                                            {canWrite && <Button variant="ghost" size="sm" className="-mt-1 -mr-1 size-7 p-0" aria-label={`Modifier ${r.title}`} onClick={() => open(r)}><Pencil /></Button>}
                                        </div>
                                        {r.body && <p className="text-muted-foreground text-[0.8125rem] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">{r.body}</p>}
                                        <span className="text-muted-foreground mt-1 flex items-center gap-1 text-xs"><UserRound className="size-3" />Ma règle</span>
                                    </article>
                                ))}
                                {list.map((a) => {
                                    const act = adviceAction(a.action);
                                    return (
                                        <article key={a.key} className="bg-card grid min-w-0 content-start gap-1.5 rounded-[0.875rem] border p-4">
                                            <h3 className="text-sm leading-snug font-semibold">{a.title}</h3>
                                            <p className="text-muted-foreground text-[0.8125rem] leading-relaxed">{a.text}</p>
                                            {act && (
                                                <Link href={act.href} className="text-foreground mt-1 flex w-fit items-center gap-1 text-xs font-medium hover:underline">
                                                    {act.label}<ArrowRight className="size-3" />
                                                </Link>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        </section>
                    );
                })}
            </div>

            <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
                <DialogContent>
                    <form onSubmit={submit} className="grid gap-4">
                        <DialogHeader>
                            <DialogTitle>{editing === 'new' ? 'Ma règle' : 'Modifier ma règle'}</DialogTitle>
                            <DialogDescription>Une habitude que tu veux tenir, rangée au moment où elle sert.</DialogDescription>
                        </DialogHeader>
                        <fieldset className="grid gap-1.5">
                            <legend className="mb-1.5 text-[0.8125rem] font-medium">Moment</legend>
                            <div className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2">
                                {keys.map((k) => (
                                    <label key={k} className={cn('flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2 text-center text-xs font-medium transition-colors', form.data.moment === k ? 'border-foreground/50 bg-accent' : 'hover:bg-accent/60')}>
                                        <input type="radio" name="moment" value={k} checked={form.data.moment === k} onChange={() => form.setData('moment', k)} className="sr-only" />
                                        <MomentTile moment={moments[k]} className="size-8" />{moments[k].name}
                                    </label>
                                ))}
                            </div>
                            {err('moment')}
                        </fieldset>
                        <label className="grid gap-1.5 text-[0.8125rem] font-medium">Règle
                            <input className={fieldClass} required autoFocus maxLength={120} placeholder="Pas de réunion avant 10 h" value={form.data.title} onChange={(e) => form.setData('title', e.target.value)} />
                            <span className="text-muted-foreground text-xs font-normal">Courte, comme un rappel sur un post-it.</span>{err('title')}
                        </label>
                        <label className="grid gap-1.5 text-[0.8125rem] font-medium"><span>Précision <span className="text-muted-foreground font-normal">(facultatif)</span></span>
                            <textarea className={cn(fieldClass, 'h-auto py-2')} rows={3} maxLength={600} placeholder="Pourquoi, ou comment l'appliquer." value={form.data.body} onChange={(e) => form.setData('body', e.target.value)} />
                            {err('body')}
                        </label>
                        <DialogFooter className="sm:justify-between">
                            {editing !== 'new' ? <Button type="button" variant="outline" onClick={remove}><Trash2 /> Supprimer</Button> : <span />}
                            <Button type="submit" disabled={form.processing}>{editing === 'new' ? 'Ajouter' : 'Enregistrer'}</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
