import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles, Compass } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import PostCard, { areaName } from '../../components/PostCard.jsx';
import PostsMap from '../../components/PostsMap.jsx';
import { Spinner, EmptyState, ErrorNotice, SearchBox } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { usePublishedPosts, useMyClaims } from '../../hooks/useFirestore.js';
import { nearbyPosts, ACTIVE_CLAIM, TIMES_OF_DAY, LENGTHS } from '../../lib/matching.js';
import { AREAS } from '../../../functions/src/lib/areas.js';
import { POST_TYPES } from '../../../functions/src/lib/validation.js';
import ClaimButton from './ClaimButton.jsx';

export default function Feed() {
  const { t, i18n } = useTranslation();
  const { profile, user } = useAuth();
  const [area, setArea] = useState(profile.homeArea ?? 'jayanagar');
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [date, setDate] = useState('');
  const [timeOfDay, setTimeOfDay] = useState('');
  const [length, setLength] = useState('');
  const [mode, setMode] = useState('list');
  const filtered = date || timeOfDay || length;
  const clear = () => { setDate(''); setTimeOfDay(''); setLength(''); };
  const posts = usePublishedPosts();
  const claims = useMyClaims(user.uid);
  const now = useMemo(() => new Date(), []);
  const { list } = useMemo(() => nearbyPosts(posts.data, area, now, { type, date, timeOfDay, length, query, areas: AREAS }), [posts.data, area, type, date, timeOfDay, length, query, now]);
  const claimedIds = new Set(claims.data.filter((c) => ACTIVE_CLAIM.includes(c.status)).map((c) => c.postId));

  return (
    <PageShell title={t('feed.title')} wide={mode === 'map'}>
      <Link to="/free-now" className="mb-5 flex items-center gap-3 rounded-2xl bg-orange p-4 text-navy transition hover:brightness-95">
        <Sparkles className="h-8 w-8 shrink-0" aria-hidden="true" />
        <span><strong className="block text-lg">{t('freeNow.cta')}</strong><span className="text-sm">{t('feed.freeNowHint')}</span></span>
      </Link>
      <div role="group" aria-label={t('feed.view.label')} className="mb-4 flex gap-2">
        {['list', 'map'].map((m) => <button key={m} type="button" className="chip" aria-pressed={mode === m} onClick={() => setMode(m)}>{t(`feed.view.${m}`)}</button>)}
      </div>
      {mode === 'map' ? <ExploreMap posts={posts} now={now} /> : (<>
      <div className="mb-4 flex flex-col gap-3">
        <SearchBox id="feed-search" label={t('search.label')} placeholder={t('search.placeholder')} value={query} onChange={setQuery} />
        <label htmlFor="area" className="label sr-only">{t('common.area')}</label>
        <select id="area" className="input" value={area} onChange={(e) => setArea(e.target.value)}>
          {Object.keys(AREAS).map((id) => <option key={id} value={id}>{areaName(id, i18n.language)}</option>)}
        </select>
        <div role="group" aria-label={t('feed.filterType')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <button type="button" className="chip shrink-0" aria-pressed={type === ''} onClick={() => setType('')}>{t('feed.allTypes')}</button>
          {POST_TYPES.map((pt) => <button key={pt} type="button" className="chip shrink-0" aria-pressed={type === pt} onClick={() => setType(pt)}>{t(`postType.${pt}`)}</button>)}
        </div>
        <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <legend className="sr-only">{t('feed.filters')}</legend>
          <div className="flex flex-col gap-1">
            <label htmlFor="f-date" className="label">{t('feed.filterDate')}</label>
            <input id="f-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="f-time" className="label">{t('feed.filterTime')}</label>
            <select id="f-time" className="input" value={timeOfDay} onChange={(e) => setTimeOfDay(e.target.value)}>
              <option value="">{t('feed.anyTime')}</option>
              {Object.keys(TIMES_OF_DAY).map((k) => <option key={k} value={k}>{t(`feed.time.${k}`)}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="f-length" className="label">{t('feed.filterLength')}</label>
            <select id="f-length" className="input" value={length} onChange={(e) => setLength(e.target.value)}>
              <option value="">{t('feed.anyLength')}</option>
              {Object.keys(LENGTHS).map((k) => <option key={k} value={k}>{t(`feed.length.${k}`)}</option>)}
            </select>
          </div>
        </fieldset>
        {filtered && <button type="button" className="btn-secondary self-start text-sm" onClick={clear}>{t('feed.clearFilters')}</button>}
      </div>
      <ErrorNotice error={posts.error} className="mb-4" />
      {posts.loading ? <Spinner /> : (
        <>
          {list.length === 0 ? (
            query || filtered || type
              ? <EmptyState icon={Compass} title={t('search.noResults')} />
              : <EmptyState icon={Compass} title={t('feed.empty')}>{t('feed.emptyHint')}</EmptyState>
          ) : (
            <ul className="flex flex-col gap-4">
              {list.map(({ post }) => (
                <li key={post.id}><PostCard post={post} action={<ClaimButton post={post} claimed={claimedIds.has(post.id)} />} /></li>
              ))}
            </ul>
          )}
        </>
      )}
      </>)}
    </PageShell>
  );
}

/**
 * Map mode: every upcoming activity as a pin; the area list beside it zooms to one area and pins only its activities.
 * A pin opens the activity page, where the volunteer claims a spot.
 */
function ExploreMap({ posts, now }) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [area, setArea] = useState(null);
  if (posts.loading) return <Spinner />;
  const upcoming = posts.data.filter((p) => p.endAt > now);
  const count = (id) => upcoming.filter((p) => p.area === id).length;
  const choices = [[null, t('feed.map.allAreas'), upcoming.length], ...Object.keys(AREAS).map((id) => [id, areaName(id, i18n.language), count(id)])];
  return (
    <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <div className="flex flex-col gap-2">
        <ErrorNotice error={posts.error} />
        <PostsMap apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY} mapId={import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID'}
          posts={area ? upcoming.filter((p) => p.area === area) : upcoming} area={area} onOpen={(id) => navigate(`/post/${id}`)} />
        <p className="text-sm text-muted">{t('feed.map.hint')}</p>
      </div>
      <nav aria-label={t('feed.map.areas')}>
        <ul className="flex flex-col gap-2">
          {choices.map(([id, name, n]) => (
            <li key={id ?? 'all'}>
              <button type="button" aria-pressed={area === id} onClick={() => setArea(id)}
                className={`card flex min-h-11 w-full items-center justify-between gap-3 text-left ${area === id ? 'border-navy' : ''}`}>
                <span className="font-semibold">{name}</span>
                <span className="text-sm text-muted">{t('feed.map.count', { count: n })}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
