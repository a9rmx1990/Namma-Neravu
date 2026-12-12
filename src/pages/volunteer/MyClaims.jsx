import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ListChecks, ChevronRight } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { TypeBadge, useLocal } from '../../components/PostCard.jsx';
import { Spinner, EmptyState } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useMyClaims } from '../../hooks/useFirestore.js';
import { formatWhen, formatHours } from '../../lib/format.js';

// S12: no-shows and cancellations are not listed; only positive or pending states.
const SECTIONS = [['upcoming', ['booked']], ['waitlisted', ['waitlisted']], ['checkedIn', ['checked_in']], ['awaiting', ['checked_out']], ['completed', ['confirmed']]];

export default function MyClaims() {
  const { t, i18n } = useTranslation();
  const local = useLocal();
  const { user } = useAuth();
  const { data, loading } = useMyClaims(user.uid);
  if (loading) return <PageShell title={t('activities.title')}><Spinner /></PageShell>;
  const sorted = [...data].sort((a, b) => a.startAt - b.startAt);
  const any = sorted.some((c) => SECTIONS.some(([, st]) => st.includes(c.status)));
  return (
    <PageShell title={t('activities.title')}>
      {!any && <EmptyState icon={ListChecks} title={t('activities.empty')}><Link to="/free-now" className="font-bold text-blue underline">{t('freeNow.cta')}</Link></EmptyState>}
      <div className="flex flex-col gap-6">
        {SECTIONS.map(([key, statuses]) => {
          const items = sorted.filter((c) => statuses.includes(c.status));
          if (!items.length) return null;
          return (
            <section key={key} aria-labelledby={`sec-${key}`}>
              <h2 id={`sec-${key}`} className="mb-2 text-lg font-bold">{t(`activities.${key}`)} <span className="text-muted">({items.length})</span></h2>
              <ul className="flex flex-col gap-2">
                {items.map((c) => (
                  <li key={c.id}>
                    <Link to={`/post/${c.postId}`} className="card flex items-center gap-3 hover:shadow-md">
                      <div className="flex flex-1 flex-col gap-1">
                        <TypeBadge type={c.type} />
                        <strong className="text-navy">{local(c.title)}</strong>
                        <span className="text-sm text-muted">{formatWhen(c.startAt, c.endAt, i18n.language)}</span>
                        {c.status === 'confirmed' && <span className="text-sm font-bold text-green-700">{t('activities.hours', { hours: formatHours(c.hours) })}</span>}
                      </div>
                      <ChevronRight className="h-5 w-5 text-muted" aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </PageShell>
  );
}
