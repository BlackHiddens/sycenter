import { cn } from '@/lib/utils';
import {
    ArrowDown, BadgeCheck, BarChart3, Bug, CalendarClock, CalendarDays, ClipboardCheck, Clock3, Coffee, Database, FileText, Flame, GraduationCap, Hourglass, KeyRound,
    Lightbulb, type LucideIcon, Mail, MessageSquare, Monitor, Mountain, Package, Phone, RefreshCw, Rocket, Search, Server, Settings, ShieldCheck, TriangleAlert,
    UserRound, Users, Wrench, Zap,
} from 'lucide-react';

/**
 * Identité visuelle d'une tâche : Kevin retient l'image d'un sujet plus que son titre.
 * Chaque tâche a donc un pictogramme et une couleur (choisis, ou déduits de l'étiquette à défaut).
 * Liste alignée sur Task::ICONS et Task::HUES côté serveur.
 */
export const taskIcons: Record<string, { icon: LucideIcon; label: string }> = {
    server: { icon: Server, label: 'Serveur' },
    database: { icon: Database, label: 'Base de données' },
    bug: { icon: Bug, label: 'Anomalie' },
    rocket: { icon: Rocket, label: 'Mise en production' },
    refresh: { icon: RefreshCw, label: 'Mise à jour' },
    shield: { icon: ShieldCheck, label: 'Sécurité' },
    key: { icon: KeyRound, label: 'Accès' },
    mail: { icon: Mail, label: 'E-mail' },
    phone: { icon: Phone, label: 'Appel' },
    users: { icon: Users, label: 'Utilisateurs' },
    calendar: { icon: CalendarDays, label: 'Réunion' },
    file: { icon: FileText, label: 'Document' },
    graduation: { icon: GraduationCap, label: 'Formation' },
    clipboard: { icon: ClipboardCheck, label: 'Recette' },
    wrench: { icon: Wrench, label: 'Paramétrage' },
    settings: { icon: Settings, label: 'Configuration' },
    search: { icon: Search, label: 'Analyse' },
    chart: { icon: BarChart3, label: 'Statistiques' },
    alert: { icon: TriangleAlert, label: 'Incident' },
    lightbulb: { icon: Lightbulb, label: 'Idée' },
    package: { icon: Package, label: 'Livraison' },
    monitor: { icon: Monitor, label: 'Poste de travail' },
    message: { icon: MessageSquare, label: 'Échange' },
    coffee: { icon: Coffee, label: 'Pause' },
};

/** Teintes des tuiles. Assez foncées pour un pictogramme ou une initiale en blanc lisible (4,5:1 au moins). */
export const taskHues: Record<string, string> = {
    blue: '#2563EB',
    violet: '#7C3AED',
    green: '#047857',
    amber: '#B45309',
    rose: '#E11D48',
    slate: '#475569',
};

const hueKeys = Object.keys(taskHues);
/** Sans couleur choisie, la couleur vient de l'étiquette : toutes les tâches d'un même sujet se ressemblent. */
export const hueOf = (hue: string | null, tag: string | null) =>
    taskHues[hue ?? ''] ?? (tag ? taskHues[hueKeys[[...tag].reduce((n, c) => n + c.charCodeAt(0), 0) % hueKeys.length]] : taskHues.slate);

export type Priority = 'low' | 'normal' | 'high';
/** Priorité : seule la haute crie (flamme rouge), la basse se fait discrète. */
export const priorities: Record<Priority, { label: string; icon: LucideIcon; color: string }> = {
    high: { label: 'Haute', icon: Flame, color: 'var(--destructive)' },
    normal: { label: 'Normale', icon: Clock3, color: 'var(--chart-1)' },
    low: { label: 'Basse', icon: ArrowDown, color: 'var(--muted-foreground)' },
};

export function TaskTile({ icon, hue, tag, title, priority, className }: { icon: string | null; hue: string | null; tag: string | null; title: string; priority?: Priority; className?: string }) {
    const Icon = icon ? taskIcons[icon]?.icon : null;
    return (
        <span aria-hidden className={cn('relative grid size-9 shrink-0 place-items-center rounded-[0.625rem] font-semibold text-white shadow-xs', className)} style={{ background: hueOf(hue, tag) }}>
            {Icon ? <Icon className="size-[55%]" strokeWidth={2} /> : <span className="text-[0.95em] leading-none">{(title.trim()[0] ?? '?').toUpperCase()}</span>}
            {priority === 'high' && (
                <span className="bg-destructive ring-card absolute -top-1.5 -right-1.5 grid size-[1.125rem] place-items-center rounded-full text-white ring-2"><Flame className="size-2.5" strokeWidth={2.5} /></span>
            )}
        </span>
    );
}

/** Taille d'une tâche, à la louche : on voit les gros morceaux sans compter les heures. */
export const sizes: Record<string, { label: string; short: string; icon: LucideIcon }> = {
    quick: { label: 'Rapide', short: 'Rapide', icon: Zap },
    half: { label: 'Demi-journée', short: '½ journée', icon: Clock3 },
    long: { label: 'Gros morceau', short: 'Gros', icon: Mountain },
};

/** Ce qu'on attend. Une personne se relance ; une livraison, une validation ou une date se vérifient. */
export const waitingKinds: Record<string, { label: string; icon: LucideIcon; ask: string; placeholder: string; chase: string; chased: string; got: string }> = {
    person: { label: 'Une personne', icon: UserRound, ask: 'Qui ?', placeholder: 'Éditeur, collègue, service…', chase: 'Relancer', chased: "J'ai relancé", got: 'Reçu' },
    delivery: { label: 'Une livraison', icon: Package, ask: 'Quoi ?', placeholder: 'Licence, matériel, accès…', chase: 'Vérifier', chased: "J'ai vérifié", got: 'Arrivé' },
    validation: { label: 'Une validation', icon: BadgeCheck, ask: 'Laquelle ?', placeholder: 'Devis, recette, accord…', chase: 'Vérifier', chased: "J'ai vérifié", got: 'Validé' },
    date: { label: 'Une date', icon: CalendarClock, ask: 'Quel moment ?', placeholder: 'Fin de la paie, mise en prod…', chase: 'Faire le point', chased: 'Point fait', got: 'Débloqué' },
    other: { label: 'Autre chose', icon: Hourglass, ask: 'Quoi ?', placeholder: 'Ce qui bloque…', chase: 'Faire le point', chased: 'Point fait', got: 'Débloqué' },
};
export const waitingOf = (kind: string | null | undefined) => waitingKinds[kind ?? 'person'] ?? waitingKinds.person;
/** « Jean · depuis 3 j » pour une personne, « En attente : licence » sinon. */
export const waitingText = (kind: string | null | undefined, what: string | null) =>
    (kind ?? 'person') === 'person' ? (what || 'Quelqu’un') : (what || waitingOf(kind).label);

/** Couleur des réunions : un bleu-vert calme, réservé aux pictogrammes et aux fonds teintés (jamais au texte). */
export const MEETING = '#0F766E';
const hm = (iso: string) => `${Number(iso.slice(11, 13))} h ${iso.slice(14, 16)}`;
/** « 14 h 30 – 15 h 30 » d'après le début et la durée. */
export function meetingSpan(at: string | null, minutes: number | null) {
    if (!at) return '';
    if (!minutes) return hm(at);
    const end = new Date(`${at.slice(0, 16)}:00`);
    end.setMinutes(end.getMinutes() + minutes);
    return `${hm(at)} – ${end.getHours()} h ${String(end.getMinutes()).padStart(2, '0')}`;
}

/** Tuile d'une réunion : un petit bloc d'agenda, jour et heure, sur un fond doux. */
export function MeetingTile({ at, className }: { at: string | null; className?: string }) {
    const d = at ? new Date(`${at.slice(0, 16)}:00`) : null;
    return (
        <span aria-hidden className={cn('grid w-11 shrink-0 overflow-hidden rounded-xl text-center leading-none', className)}
            style={{ background: `color-mix(in oklab, ${MEETING} 16%, var(--card))` }}>
            <span className="py-1 text-[0.625rem] font-semibold tracking-wide text-white uppercase" style={{ background: MEETING }}>
                {d ? d.toLocaleDateString('fr-FR', { weekday: 'short' }).replace('.', '') : <Users className="mx-auto size-3" />}
            </span>
            <span className="text-foreground py-1.5 text-sm font-semibold tabular-nums">{d ? `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}` : '—'}</span>
        </span>
    );
}

/** Pastilles des participants : leurs initiales, comme autour d'une table. */
export function Attendees({ names, className }: { names: string | null; className?: string }) {
    const list = (names ?? '').split(/[,;]/).map((n) => n.trim()).filter(Boolean);
    if (!list.length) return null;
    return (
        <span className={cn('flex items-center', className)} title={list.join(', ')}>
            {list.slice(0, 5).map((n, i) => (
                <span key={i} className="bg-card text-foreground ring-card -ml-1 grid size-6 place-items-center rounded-full text-[0.5625rem] font-semibold ring-2 first:ml-0"
                    style={{ background: `color-mix(in oklab, ${MEETING} 20%, var(--card))` }}>{initials(n)}</span>
            ))}
            {list.length > 5 && <span className="text-muted-foreground ml-1 text-xs">{`+${list.length - 5}`}</span>}
        </span>
    );
}

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
const day = (iso: string) => new Date(`${iso}T00:00:00`).getTime();
export const daysSince = (iso: string | null, today: string) => (iso ? Math.max(0, Math.round((day(today) - day(iso)) / 864e5)) : 0);

/**
 * Anneau d'attente : les initiales de la personne attendue, entourées d'un anneau qui se remplit jusqu'à la date de
 * relance. Bleu en attente, ambre quand il faut relancer, rouge quand la relance a largement dépassé.
 */
export function WaitingRing({ who, kind, since, followUp, today, className }: { who: string | null; kind?: string | null; since: string | null; followUp: string | null; today: string; className?: string }) {
    const span = since && followUp ? Math.max(1, (day(followUp) - day(since)) / 864e5) : 3;
    const elapsed = daysSince(since, today);
    const progress = Math.min(1, elapsed / span);
    const due = !!followUp && followUp <= today;
    const late = due && daysSince(followUp, today) >= span;
    const color = late ? 'var(--destructive)' : due ? 'var(--chart-3)' : 'var(--chart-1)';
    const r = 15;
    const c = 2 * Math.PI * r;
    return (
        <span className={cn('relative grid size-10 shrink-0 place-items-center', className)} role="img" aria-label={`En attente : ${waitingText(kind, who)}, depuis ${elapsed} jour${elapsed > 1 ? 's' : ''}${due ? ', à relancer' : ''}`}>
            <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90">
                <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3" style={{ stroke: 'var(--muted)' }} />
                <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.max(progress, 0.04))} style={{ stroke: color, transition: 'stroke-dashoffset .4s' }} />
            </svg>
            <span className="bg-muted text-foreground grid size-7 place-items-center rounded-full text-[0.65rem] font-semibold">
                {(kind ?? 'person') === 'person' ? initials(who ?? '') : (() => { const Icon = waitingOf(kind).icon; return <Icon className="size-[55%]" />; })()}
            </span>
        </span>
    );
}
