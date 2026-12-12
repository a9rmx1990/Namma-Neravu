import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageShell from '../../components/PageShell.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { Spinner, Notice } from '../../components/ui.jsx';
import CommunityMap from '../../components/community-map/CommunityMap.jsx';
import { present, Legend, AreaList, AreaDetails } from '../../components/community-map/AreaPanels.jsx';
import Insights from '../../components/community-map/Insights.jsx';
import { useCall } from '../../hooks/useCall.js';
import { useNeedMap, useVolunteerMap, useMapSnapshot, usePublishedPosts } from '../../hooks/useFirestore.js';
import { formatDay, formatTime } from '../../lib/format.js';
import { REQUEST_CATEGORIES } from '../../../functions/src/lib/validation.js';
import { areaRows, isStale, istDateKey } from '../../../functions/src/lib/communityMap.js';

const VIEWS = ['needs', 'volunteers', 'demand'];
const HEAT = { needs: 'requests', volunteers: 'volunteers', demand: null }; // which people the shading shows
const byId = (docs) => (docs.length ? Object.fromEntries(docs.map((d) => [d.id, d])) : null);
const newest = (docs) => docs.reduce((m, d) => (d.updatedAt > m ? d.updatedAt : m), null);

/** Community Intelligence Map (D-030): area totals of open requests and opted-in volunteers. NGO staff + admin. */
export default function CommunityIntelligence() {
  const { t, i18n } = useTranslation();
  const [now] = useState(() => new Date());
  const needs = useNeedMap();
  const vols = useVolunteerMap();
  const weekAgo = useMapSnapshot(istDateKey(now, -7));
  const [view, setView] = useState('needs');
  const [category, setCategory] = useState('all');
  const [selected, setSelected] = useState(null);
  const [narrate, narrating] = useCall('narrateCommunityMap');
  const navigate = useNavigate();
  const posts = usePublishedPosts();
  const [showPrograms, setShowPrograms] = useState(true);
  const [insight, setInsight] = useState(null); // { key, result }: shown only for the view it was asked for
  if (needs.loading || vols.loading) return <PageShell wide title={t('community.title')}><Spinner /></PageShell>;

  const needMap = byId(needs.data);
  const volMap = byId(vols.data);
  const rows = areaRows(needMap ?? {}, volMap, view === 'needs' ? category : 'all', weekAgo.data);
  const items = rows.map((r) => ({ ...r, name: areaName(r.id, i18n.language), ...present(r, view, t) }));
  const updated = [newest(needs.data), newest(vols.data)].filter(Boolean);
  const oldest = updated.length ? new Date(Math.min(...updated)) : null;
  const row = rows.find((r) => r.id === selected);
  const programs = showPrograms ? posts.data.filter((p) => p.endAt > now && Number.isFinite(p.lat) && Number.isFinite(p.lng)) : [];
  const insightKey = view === 'needs' ? `needs:${category}` : view;
  const askInsight = async () => {
    narrating.reset();
    const result = await narrate({ view, category });
    if (result) setInsight({ key: insightKey, result });
  };
  const notes = [
    !needMap && 'community.missingNeeds',
    !volMap && 'community.missingVolunteers',
    needMap && view !== 'volunteers' && rows.every((r) => !r.requests) && 'community.noNeeds',
    volMap && view !== 'needs' && rows.every((r) => !r.volunteers && !r.suppressed) && 'community.noVolunteers',
  ].filter(Boolean);

  return (
    <PageShell wide title={t('community.title')} back="/ngo/impact">
      <div className="flex flex-col gap-4">
        <p className="text-muted">{t('community.intro')}</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('community.view.label')}>
          {VIEWS.map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={view === v ? 'btn-primary' : 'btn-secondary'}>{t(`community.view.${v}`)}</button>
          ))}
        </div>
        {view === 'needs' && (
          <label className="flex flex-col gap-1 sm:max-w-xs">
            <span className="label">{t('community.category')}</span>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="all">{t('community.allCategories')}</option>
              {REQUEST_CATEGORIES.map((c) => <option key={c} value={c}>{t(`category.${c}`)}</option>)}
            </select>
          </label>
        )}
        {oldest && <p className="text-sm text-muted">{t('community.updated', { when: `${formatDay(oldest, i18n.language)} · ${formatTime(oldest, i18n.language)}` })}</p>}
        {oldest && isStale(oldest, now) && <Notice tone="error">{t('community.stale')}</Notice>}
        {notes.map((k) => <Notice key={k}>{t(k)}</Notice>)}
        {view === 'demand' && <Notice>{t('community.indicative')}</Notice>}
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <div className="flex flex-col gap-3">
            <CommunityMap apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY} mapId={import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID'}
              items={items} selected={selected} onSelect={setSelected} heat={HEAT[view]} programs={programs} onProgram={(id) => navigate(`/post/${id}`)} />
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" className="h-5 w-5 accent-[var(--color-blue)]" checked={showPrograms} onChange={(e) => setShowPrograms(e.target.checked)} />
                {t('community.showPrograms')}
              </label>
              {row && <button type="button" className="btn-secondary" onClick={() => setSelected(null)}>{t('community.showCity')}</button>}
            </div>
            {HEAT[view] && <p className="text-sm text-muted">{t(`community.heatNote.${HEAT[view]}`)}</p>}
            <Legend view={view} />
            <p className="text-sm text-muted">{t('community.aggregateNote')}</p>
          </div>
          <div className="flex flex-col gap-3">
            {needMap && volMap && (
              <Insights key={insightKey} result={insight?.key === insightKey ? insight.result : null} pending={narrating.pending}
                error={narrating.error} onAsk={askInsight} />
            )}
            {row && <AreaDetails row={row} name={areaName(row.id, i18n.language)} onClose={() => setSelected(null)} />}
            <AreaList items={items} selected={selected} onSelect={setSelected} />
          </div>
        </div>
      </div>
    </PageShell>
  );
}
