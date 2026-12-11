import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles, Compass } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import PostCard, { areaName } from '../../components/PostCard.jsx';
import { Spinner, EmptyState, ErrorNotice, Notice } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { usePublishedPosts, useMyClaims } from '../../hooks/useFirestore.js';
import { nearbyPosts, ACTIVE_CLAIM } from '../../lib/matching.js';
import { AREAS } from '../../../functions/src/lib/areas.js';
import { POST_TYPES } from '../../../functions/src/lib/validation.js';
import ClaimButton from './ClaimButton.jsx';

export default function Feed() {
  const { t, i18n } = useTranslation();
  const { profile, user } = useAuth();
  const [area, setArea] = useState(profile.homeArea ?? 'jayanagar');
  const [type, setType] = useState('');
  const posts = usePublishedPosts();
  const claims = useMyClaims(user.uid);
  const now = useMemo(() => new Date(), []);
  const { list, radiusKm } = useMemo(() => nearbyPosts(posts.data, area, AREAS, now, { type }), [posts.data, area, type, now]);
  const claimedIds = new Set(claims.data.filter((c) => ACTIVE_CLAIM.includes(c.status)).map((c) => c.postId));

  return (
    <PageShell title={t('feed.title')}>
      <Link to="/free-now" className="mb-5 flex items-center gap-3 rounded-2xl bg-orange p-4 text-navy transition hover:brightness-95">
        <Sparkles className="h-8 w-8 shrink-0" aria-hidden="true" />
        <span><strong className="block text-lg">{t('freeNow.cta')}</strong><span className="text-sm">{t('feed.freeNowHint')}</span></span>
      </Link>
      <div className="mb-4 flex flex-col gap-3">
        <label htmlFor="area" className="label sr-only">{t('common.area')}</label>
        <select id="area" className="input" value={area} onChange={(e) => setArea(e.target.value)}>
          {Object.keys(AREAS).map((id) => <option key={id} value={id}>{areaName(id, i18n.language)}</option>)}
        </select>
        <div role="group" aria-label={t('feed.filterType')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <button type="button" className="chip shrink-0" aria-pressed={type === ''} onClick={() => setType('')}>{t('feed.allTypes')}</button>
          {POST_TYPES.map((pt) => <button key={pt} type="button" className="chip shrink-0" aria-pressed={type === pt} onClick={() => setType(pt)}>{t(`postType.${pt}`)}</button>)}
        </div>
      </div>
      <ErrorNotice error={posts.error} className="mb-4" />
      {posts.loading ? <Spinner /> : (
        <>
          {radiusKm > 5 && list.length > 0 && <Notice className="mb-4">{t('feed.widened', { km: radiusKm })}</Notice>}
          {list.length === 0 ? (
            <EmptyState icon={Compass} title={t('feed.empty')}>{t('feed.emptyHint')}</EmptyState>
          ) : (
            <ul className="flex flex-col gap-4">
              {list.map(({ post, dist }) => (
                <li key={post.id}><PostCard post={post} distanceKm={dist} action={<ClaimButton post={post} claimed={claimedIds.has(post.id)} />} /></li>
              ))}
            </ul>
          )}
        </>
      )}
    </PageShell>
  );
}
