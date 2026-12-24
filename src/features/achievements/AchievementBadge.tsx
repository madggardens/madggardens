import type { AchievementBadge as Badge } from '../../../shared/contracts/achievements';

const colors = {
  Bronce: 'bg-orange-100 text-orange-950',
  Plata: 'bg-slate-200 text-slate-900',
  Oro: 'bg-amber-100 text-amber-950',
  Platino: 'bg-violet-100 text-violet-950',
  Especial: 'bg-emerald-100 text-emerald-950',
};

export function AchievementBadge({ badge }: { badge: Badge }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${colors[badge.level]}`}
    >
      <span className="sr-only">{badge.level}: </span>
      <span aria-hidden="true">✦</span>
      <span>{badge.name}</span>
    </span>
  );
}
