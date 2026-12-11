import { useTranslation } from 'react-i18next';
import { Award, Clock, MapPin, Medal, Hourglass } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { areaName, useLocal } from '../../components/PostCard.jsx';
import { StatTile, EmptyState } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useMyClaims } from '../../hooks/useFirestore.js';
import { formatHours, formatDay } from '../../lib/format.js';

/** Badge id → label. `area:x`, `type:x`, `hours:n` (passport.js). */
function useBadgeLabel() {
  const { t, i18n } = useTranslation();
  return (b) => {
    const [kind, val] = b.split(':');
    if (kind === 'area') return t('passport.badge.area', { area: areaName(val, i18n.language) });
    if (kind === 'type') return t('passport.badge.type', { type: t(`postType.${val}`) });
    return t('passport.badge.hours', { count: Number(val) });
  };
}

/** Passport: confirmed hours only (S8), positives only (S12); pending listed separately. */
export default function Passport() {
  const { t, i18n } = useTranslation();
  const local = useLocal();
  const badgeLabel = useBadgeLabel();
  const { profile, user } = useAuth();
  const claims = useMyClaims(user.uid);
  const p = profile.passport ?? { confirmedHours: 0, activities: 0, areas: [], badges: [] };
  const pending = claims.data.filter((c) => ['checked_in', 'checked_out'].includes(c.status));
  return (
    <PageShell title={t('passport.title')}>
      <section className="mb-6 rounded-2xl bg-navy p-5 text-white">
        <p className="text-sm opacity-90">{profile.displayName}</p>
        <p className="font-display text-5xl font-bold">{formatHours(p.confirmedHours)}</p>
        <p className="font-bold">{t('passport.confirmedHours')}</p>
      </section>
      <div className="mb-6 grid grid-cols-2 gap-3">
        <StatTile icon={Clock} value={p.activities} label={t('passport.activities')} />
        <StatTile icon={MapPin} value={p.areas.length} label={t('passport.areas')} />
      </div>
      <section aria-labelledby="badges" className="mb-6">
        <h2 id="badges" className="mb-3 text-xl font-bold">{t('passport.badges')}</h2>
        {p.badges.length === 0 ? <EmptyState icon={Award} title={t('passport.noBadges')} /> : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {p.badges.map((b) => (
              <li key={b} className="flex flex-col items-center gap-2 rounded-2xl border border-orange bg-orange-50 p-4 text-center">
                <Medal className="h-8 w-8 text-navy" aria-hidden="true" />
                <span className="text-sm font-bold text-navy">{badgeLabel(b)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {pending.length > 0 && (
        <section aria-labelledby="pending">
          <h2 id="pending" className="mb-3 text-xl font-bold">{t('passport.pending')}</h2>
          <ul className="flex flex-col gap-2">
            {pending.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-2xl bg-card p-4">
                <Hourglass className="h-5 w-5 shrink-0 text-blue" aria-hidden="true" />
                <span><strong className="block text-navy">{local(c.title)}</strong><span className="text-sm text-muted">{formatDay(c.startAt, i18n.language)} · {t('passport.awaiting')}</span></span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </PageShell>
  );
}
