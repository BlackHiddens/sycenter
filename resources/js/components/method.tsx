import { cn } from '@/lib/utils';
import { AppWindow, CalendarDays, Flame, Hourglass, type LucideIcon, Moon, Sunrise, Zap } from 'lucide-react';

/** Conseils d'organisation (config/method.php), partagés entre la page Méthode et le conseil du moment du tableau. */
export type Moment = { name: string; icon: string; color: string };
export type Advice = { key: string; moment: string; title: string; text: string; action: string | null };

export const momentIcons: Record<string, LucideIcon> = { sunrise: Sunrise, flame: Flame, zap: Zap, hourglass: Hourglass, moon: Moon, calendar: CalendarDays, app: AppWindow };

/** Où mène le bouton d'un conseil, et ce qu'il dit. */
export const adviceAction = (action: string | null): { href: string; label: string } | null => {
    switch (action) {
        case 'focus': return { href: route('tasks.index', { focus: 1 }), label: 'Démarrer' };
        case 'report-day': return { href: route('tasks.report'), label: 'Bilan du jour' };
        case 'report-week': return { href: route('tasks.report', { period: 'week' }), label: 'Bilan de la semaine' };
        case 'notebook': return { href: route('practices.index'), label: 'Ouvrir le carnet' };
        case 'board': return { href: route('tasks.index'), label: 'Au tableau' };
        default: return null;
    }
};

/** Tuile d'un moment : pictogramme blanc sur sa couleur (couleur de repère, pas de texte dessus). */
export function MomentTile({ moment, className }: { moment: Moment; className?: string }) {
    const Icon = momentIcons[moment.icon] ?? Sunrise;
    return (
        <span aria-hidden className={cn('grid size-9 shrink-0 place-items-center rounded-[0.625rem] text-white', className)}
            style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${moment.color} 72%, #fff), ${moment.color})` }}>
            <Icon className="size-[55%]" />
        </span>
    );
}

/**
 * Le conseil qui colle au moment : relances dues, trop de tâches en cours, vendredi après-midi, fin ou début de
 * journée ; sinon un conseil différent chaque heure. `skip` passe au suivant.
 */
export function adviceForNow(advices: Advice[], ctx: { now: Date; doing: number; followUps: number }, skip = 0): Advice | null {
    const by = (key: string) => advices.find((a) => a.key === key) ?? null;
    const h = ctx.now.getHours();
    const pick =
        (ctx.followUps > 0 && by('short-chase')) ||
        (ctx.doing > 3 && by('limit')) ||
        (ctx.now.getDay() === 5 && h >= 14 && by('friday')) ||
        (h >= 16 && by('daily-review')) ||
        (h < 10 && by('start')) ||
        null;
    if (pick && skip === 0) return pick;
    // Hors situation particulière, le conseil change toutes les heures ; « un autre » fait défiler la liste.
    const day = Math.floor((ctx.now.getTime() - new Date(ctx.now.getFullYear(), 0, 0).getTime()) / 864e5);
    const slot = day * 24 + h;
    return advices.length ? advices[(slot * 7 + skip) % advices.length] : null;
}
