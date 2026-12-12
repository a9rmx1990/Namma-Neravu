import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogOut, ChevronRight, Map as MapIcon } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { Spinner, EmptyState, ErrorNotice, SampleTag, SearchBox } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useAllNgos, useAllPosts, useAllClaims } from '../../hooks/useFirestore.js';
import { formatDay } from '../../lib/format.js';
import AnalyticsPanel from './AnalyticsPanel.jsx';

export const NGO_STATUSES = ['pending', 'verified', 'rejected', 'suspended'];

/** Admin home: NGOs by status (tabs with counts) + search, then platform analytics. */
export default function NgoReview() {
  const { t, i18n } = useTranslation();
  const { signOut } = useAuth();
  const ngos = useAllNgos();
  const posts = useAllPosts();
  const claims = useAllClaims();
  const [tab, setTab] = useState('pending');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const hit = (n) => !q || [n.name, n.address, areaName(n.area, 'en'), areaName(n.area, 'kn')].some((v) => String(v ?? '').toLowerCase().includes(q));
  const shown = ngos.data.filter((n) => n.status === tab && hit(n)).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
  return (
    <PageShell wide title={t('admin.title')} actions={<>
      <Link to="/ngo/community" className="btn-secondary" aria-label={t('community.open')}><MapIcon className="h-5 w-5" aria-hidden="true" /></Link>
      <button type="button" className="btn-secondary" onClick={signOut} aria-label={t('profile.signOut')}><LogOut className="h-5 w-5" aria-hidden="true" /></button>
    </>}>
      <section aria-labelledby="ngos-h" className="mb-8 flex flex-col gap-3">
        <h2 id="ngos-h" className="sr-only">{t('admin.ngos')}</h2>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('admin.statusFilter')}>
          {NGO_STATUSES.map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={tab === s} onClick={() => setTab(s)}>
              {t(`admin.status.${s}`)} <span className="tabular-nums">({ngos.data.filter((n) => n.status === s).length})</span>
            </button>
          ))}
        </div>
        <SearchBox id="admin-search" label={t('admin.searchLabel')} placeholder={t('admin.searchPlaceholder')} value={query} onChange={setQuery} />
        <ErrorNotice error={ngos.error} />
        {ngos.loading ? <Spinner /> : shown.length === 0 ? <EmptyState title={q ? t('admin.noMatch') : t(`admin.empty.${tab}`)} /> : (
          <ul className="flex flex-col gap-2">
            {shown.map((n) => (
              <li key={n.id}>
                <Link to={`/admin/ngos/${n.id}`} className="card flex min-h-11 items-center gap-3 hover:border-blue">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-bold text-navy">{n.name}{n.sample && <SampleTag />}</p>
                    <p className="text-sm text-muted">
                      {areaName(n.area, i18n.language)}
                      {n.createdAt && ` · ${t('admin.submitted', { day: formatDay(n.resubmittedAt ?? n.createdAt, i18n.language) })}`}
                    </p>
                    {n.reviewNote && ['rejected', 'suspended'].includes(n.status) && <p className="mt-1 text-sm text-ink">{t('admin.reason')}: {n.reviewNote}</p>}
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="platform-h" className="flex flex-col gap-3">
        <h2 id="platform-h" className="text-xl font-bold">{t('admin.platform')}</h2>
        <ErrorNotice error={posts.error ?? claims.error} />
        {posts.loading || claims.loading ? <Spinner /> : <AnalyticsPanel posts={posts.data} claims={claims.data} />}
      </section>
    </PageShell>
  );
}
