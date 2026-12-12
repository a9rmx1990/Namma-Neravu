import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Sparkles, Search } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import PostCard, { areaName } from '../../components/PostCard.jsx';
import PostsMap from '../../components/PostsMap.jsx';
import { EmptyState, Notice, ToggleChip } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { usePublishedPosts, useMyClaims } from '../../hooks/useFirestore.js';
import { findMatches, ACTIVE_CLAIM } from '../../lib/matching.js';
import { timeWindows } from '../../lib/time.js';
import { AREAS } from '../../../functions/src/lib/areas.js';
import { SKILLS } from '../../../functions/src/lib/validation.js';
import { claimLimit, reliabilityWeight } from '../../../functions/src/lib/reliability.js';
import ClaimButton from './ClaimButton.jsx';

const WINDOWS = ['now', 'evening', 'satMorning', 'sunMorning'];

/** "I'm free now": top 3 nearby activities for a time window, with reasons (MATCHING §3). */
export default function FreeNow() {
  const { t, i18n } = useTranslation();
  const { profile, user } = useAuth();
  const [area, setArea] = useState(profile.homeArea ?? 'jayanagar');
  const [when, setWhen] = useState('satMorning');
  const [skills, setSkills] = useState(profile.skills ?? []);
  const [match, setMatch] = useState(null);
  const [matchArea, setMatchArea] = useState(null); // the area the shown results were searched for
  const navigate = useNavigate();
  const posts = usePublishedPosts();
  const claims = useMyClaims(user.uid);
  const now = useMemo(() => new Date(), []);
  const windows = useMemo(() => timeWindows(now), [now]);
  const active = claims.data.filter((c) => ACTIVE_CLAIM.includes(c.status));
  const claimedIds = new Set(active.map((c) => c.postId));
  const livePost = (p) => posts.data.find((x) => x.id === p.id) ?? p;

  // Results are frozen when the volunteer searches, so a card stays put (as "You're in") after claiming.
  const search = (e) => {
    e.preventDefault();
    const events = (profile.reliability?.events ?? []).map((ev) => ({ ...ev, at: ev.at?.toDate ? ev.at.toDate() : new Date(ev.at) }));
    const volunteer = { skills, languages: profile.languages, claimLimit: claimLimit(reliabilityWeight(events, now)) };
    const w = windows[when];
    setMatchArea(area);
    setMatch(findMatches(posts.data, { area, windowStart: w.start, windowEnd: w.end, skills }, volunteer, active, AREAS, now));
  };

  const toggleSkill = (s) => setSkills((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  return (
    <PageShell title={t('freeNow.title')}>
      <form className="card mb-6 flex flex-col gap-4" onSubmit={search}>
        <div>
          <label htmlFor="fn-area" className="label">{t('freeNow.where')}</label>
          <select id="fn-area" className="input" value={area} onChange={(e) => setArea(e.target.value)}>
            {Object.keys(AREAS).map((id) => <option key={id} value={id}>{areaName(id, i18n.language)}</option>)}
          </select>
        </div>
        <fieldset>
          <legend className="label">{t('freeNow.when')}</legend>
          <div role="radiogroup" className="grid grid-cols-2 gap-2">
            {WINDOWS.map((w) => (
              <button key={w} type="button" role="radio" aria-checked={when === w} className="chip justify-center" onClick={() => setWhen(w)}>{t(`freeNow.window.${w}`)}</button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">{t('freeNow.skills')} <span className="font-normal text-muted">({t('common.optional')})</span></legend>
          <div className="flex flex-wrap gap-2">
            {SKILLS.map((s) => <ToggleChip key={s} pressed={skills.includes(s)} onClick={() => toggleSkill(s)}>{t(`skill.${s}`)}</ToggleChip>)}
          </div>
        </fieldset>
        <button className="btn-accent" disabled={posts.loading}><Search className="h-5 w-5" aria-hidden="true" />{t('freeNow.find')}</button>
      </form>

      {match && (
        <section aria-labelledby="fn-results" aria-live="polite">
          <h2 id="fn-results" className="mb-3 text-xl font-bold">{t('freeNow.results')}</h2>
          {match.error === 'CLAIM_LIMIT' && <Notice tone="error" className="mb-4">{t('error.CLAIM_LIMIT')}</Notice>}
          {match.results.length === 0 && !match.error ? (
            <EmptyState icon={Sparkles} title={t('freeNow.none')}>{t('freeNow.noneHint')}</EmptyState>
          ) : (
            <>
            <div className="mb-4 flex flex-col gap-2">
              <PostsMap apiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY} mapId={import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID'}
                posts={match.results.map((r) => r.post)} area={matchArea} numbered onOpen={(id) => navigate(`/post/${id}`)} />
              <p className="text-sm text-muted">{t('freeNow.mapHint', { area: areaName(matchArea, i18n.language) })}</p>
            </div>
            <ol className="flex flex-col gap-4">
              {match.results.map((r, i) => (
                <li key={r.post.id}><PostCard post={livePost(r.post)} rank={i + 1} reasons={r.reasons} action={<ClaimButton post={livePost(r.post)} claimed={claimedIds.has(r.post.id)} />} /></li>
              ))}
            </ol>
            </>
          )}
        </section>
      )}
    </PageShell>
  );
}
