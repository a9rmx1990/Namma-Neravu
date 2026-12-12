import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QrCode, ClipboardCheck, CirclePlus, Inbox, Hourglass, Pencil, CircleX, CalendarClock } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { TypeBadge, SlotCounter, useLocal } from '../../components/PostCard.jsx';
import { Spinner, EmptyState, VerifiedBadge, Notice, SampleTag, SearchBox } from '../../components/ui.jsx';
import { useNgoPosts, useNgoClaims } from '../../hooks/useFirestore.js';
import { allocate, staffingOf } from '../../../functions/src/lib/staffing.js';
import { formatTime } from '../../lib/format.js';
import { formatWhen } from '../../lib/format.js';
import { matchesQuery } from '../../lib/matching.js';
import { AREAS } from '../../../functions/src/lib/areas.js';
import { useMyNgo } from './useMyNgo.js';
import CapacityDialog from './CapacityDialog.jsx';
import CancelDialog from './CancelDialog.jsx';

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const local = useLocal();
  const ngo = useMyNgo();
  const posts = useNgoPosts(ngo.data?.id);
  const claims = useNgoClaims(ngo.data?.id); // live: check-ins show here as they happen
  const [query, setQuery] = useState('');
  const [capFor, setCapFor] = useState(null); // post id whose capacity dialog is open
  const [cancelFor, setCancelFor] = useState(null); // post id whose cancel dialog is open
  const count = (postId, statuses) => claims.data.filter((c) => c.postId === postId && statuses.includes(c.status)).length;
  if (ngo.loading) return <PageShell><Spinner /></PageShell>;
  const all = posts.data.filter((p) => ['published', 'full', 'draft'].includes(p.status));
  const open = all.filter((p) => matchesQuery(p, query, AREAS));
  // Volunteers who checked out and are waiting for the NGO to confirm their hours (S8), grouped by activity.
  const waiting = posts.data.map((p) => ({ post: p, n: count(p.id, ['checked_out']) })).filter((w) => w.n > 0);
  return (
    <PageShell title={t('ngo.dashboard')}>
      <div className="card mb-5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2"><h2 className="font-sans text-lg font-bold">{ngo.data?.name}</h2>{ngo.data?.status === 'verified' && <VerifiedBadge />}{ngo.data?.sample && <SampleTag />}</div>
        {ngo.data?.status === 'pending' && <Notice><Hourglass className="mr-1 inline h-4 w-4" aria-hidden="true" />{t('ngo.pendingNotice')}</Notice>}
        {['rejected', 'suspended'].includes(ngo.data?.status) && (
          <Notice tone="error">
            <p>{t(`ngo.${ngo.data.status}Notice`)}</p>
            {ngo.data.reviewNote && <p className="mt-1 font-normal">{t('ngo.reviewNote', { note: ngo.data.reviewNote })}</p>}
            {ngo.data.status === 'rejected' && <Link to="/ngo/onboarding" className="mt-2 inline-flex min-h-11 items-center underline">{t('ngo.resubmit')}</Link>}
          </Notice>
        )}
      </div>
      {waiting.length > 0 && (
        <section aria-labelledby="awaiting" className="card mb-5 flex flex-col gap-3 border-2 border-orange">
          <h2 id="awaiting" className="flex items-center gap-2 font-sans text-lg font-bold text-navy"><ClipboardCheck className="h-5 w-5 text-orange-800" aria-hidden="true" />{t('ngo.awaitingTitle')}</h2>
          <p className="text-sm text-muted">{t('ngo.awaitingHint')}</p>
          <ul className="flex flex-col gap-2">
            {waiting.map(({ post: p, n }) => (
              <li key={p.id} className="flex flex-col gap-2 rounded-xl bg-card p-3 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <p className="font-bold text-navy">{local(p.title)}</p>
                  <p className="text-sm text-muted">{formatWhen(p.startAt, p.endAt, i18n.language)} · {t('ngo.awaitingCount', { count: n })}</p>
                </div>
                <Link to={`/ngo/post/${p.id}/attendance`} className="btn-primary text-sm">{t('ngo.confirmHours')}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="mb-6 grid grid-cols-2 gap-3">
        <Link to="/ngo/new-post" className="btn-accent"><CirclePlus className="h-5 w-5" aria-hidden="true" />{t('nav.newPost')}</Link>
        <Link to="/ngo/requests" className="btn-secondary"><Inbox className="h-5 w-5" aria-hidden="true" />{t('nav.requests')}</Link>
      </div>
      <h2 className="mb-3 text-xl font-bold">{t('ngo.activities')}</h2>
      {all.length > 0 && <div className="mb-3"><SearchBox id="ngo-search" label={t('search.ngoLabel')} placeholder={t('search.ngoPlaceholder')} value={query} onChange={setQuery} /></div>}
      {posts.loading ? <Spinner /> : open.length === 0 ? <EmptyState title={t(all.length ? 'search.noResults' : 'ngo.noActivities')} /> : (
        <ul className="flex flex-col gap-3">
          {open.map((p) => (
            <li key={p.id} className="card flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2"><TypeBadge type={p.type} /><span className="rounded-full bg-card px-2 py-0.5 text-xs font-bold text-navy">{t(`postStatus.${p.status}`)}</span></div>
              <Link to={`/post/${p.id}`} className="font-display text-lg font-bold text-navy hover:underline">{local(p.title)}</Link>
              <span className="text-sm text-muted">{formatWhen(p.startAt, p.endAt, i18n.language)}</span>
              <SlotCounter slots={p.slots} slotsTaken={p.slotsTaken} />
              {p.status !== 'draft' && (() => {
                const mine = claims.data.filter((c) => c.postId === p.id);
                const a = allocate(p, mine);
                return (
                  <div className="flex flex-col gap-1 text-sm">
                    <p>{t('ngo.allocation', { requested: p.slots, applied: mine.filter((c) => c.status !== 'cancelled').length, allocated: a.allocated, waitlisted: a.waitlist.length })}</p>
                    {staffingOf(p).mode === 'shifts' && <p className="text-muted">{t('ngo.perSlot', { count: staffingOf(p).perSlot })}</p>}
                    {a.gaps.map((g) => <p key={+g.startAt} className="font-bold text-orange-800">{t('ngo.gap', { from: formatTime(g.startAt, i18n.language), to: formatTime(g.endAt, i18n.language), short: g.short })}</p>)}
                    {a.gaps.length > 0 && <Link to={`/ngo/post/${p.id}/edit`} className="btn-secondary text-sm"><CalendarClock className="h-4 w-4" aria-hidden="true" />{t('ngo.changeSchedule')}</Link>}
                    <button type="button" className="btn-secondary text-sm" onClick={() => setCapFor(p.id)}>{t('ngo.changeCapacity')}</button>
                  </div>
                );
              })()}
              {p.status !== 'draft' && (
                <p aria-live="polite" className="text-sm font-bold text-green-700">
                  {t('ngo.liveCounts', { booked: count(p.id, ['booked', 'checked_in', 'checked_out']), checkedIn: count(p.id, ['checked_in', 'checked_out']) })}
                </p>
              )}
              {p.status !== 'draft' && (
                <div className="grid grid-cols-2 gap-2">
                  <Link to={`/ngo/post/${p.id}/qr`} className="btn-secondary text-sm"><QrCode className="h-4 w-4" aria-hidden="true" />{t('ngo.showQr')}</Link>
                  <Link to={`/ngo/post/${p.id}/attendance`} className="btn-secondary text-sm"><ClipboardCheck className="h-4 w-4" aria-hidden="true" />{t('ngo.attendance')}{count(p.id, ['checked_out']) > 0 && <span className="rounded-full bg-orange px-2 text-xs font-bold text-navy">{t('ngo.awaitingBadge', { count: count(p.id, ['checked_out']) })}</span>}</Link>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Link to={`/ngo/post/${p.id}/edit`} className="btn-secondary text-sm"><Pencil className="h-4 w-4" aria-hidden="true" />{t('ngo.edit')}</Link>
                <button type="button" className="btn-secondary text-sm" onClick={() => setCancelFor(p.id)}><CircleX className="h-4 w-4" aria-hidden="true" />{t('ngo.cancelPost')}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {(() => {
        const p = posts.data.find((x) => x.id === capFor);
        return p && <CapacityDialog key={p.id} post={p} claims={claims.data.filter((c) => c.postId === p.id)} onClose={() => setCapFor(null)} />;
      })()}
      {(() => {
        const p = posts.data.find((x) => x.id === cancelFor);
        return p && <CancelDialog key={p.id} post={p} claims={claims.data.filter((c) => c.postId === p.id)} onClose={() => setCancelFor(null)} />;
      })()}
    </PageShell>
  );
}
