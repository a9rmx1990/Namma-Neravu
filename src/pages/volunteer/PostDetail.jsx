import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, Clock, MapPin, Users, ShieldCheck, Droplet, ListChecks, Languages, Sparkles } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { posterUrl } from '../../lib/poster.js';
import { TypeBadge, SlotCounter, useLocal, areaName } from '../../components/PostCard.jsx';
import { Spinner, EmptyState, VerifiedBadge, SampleTag, Notice, ErrorNotice } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { usePost, useMyClaims } from '../../hooks/useFirestore.js';
import { useCall } from '../../hooks/useCall.js';
import { formatWhen, formatTime } from '../../lib/format.js';
import { slotsOf, staffingOf } from '../../../functions/src/lib/staffing.js';
import { ACTIVE_CLAIM } from '../../lib/matching.js';
import ClaimButton from './ClaimButton.jsx';

const Row = ({ icon: Icon, children }) => (
  <li className="flex items-start gap-3"><Icon className="mt-0.5 h-5 w-5 shrink-0 text-blue" aria-hidden="true" /><div>{children}</div></li>
);

export default function PostDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const local = useLocal();
  const { user, profile } = useAuth();
  const { data: post, loading } = usePost(id);
  const claims = useMyClaims(user.uid);
  const [cancel, cancelState] = useCall('cancelClaim');
  const [checkOut, outState] = useCall('checkOut');
  const now = useMemo(() => new Date(), []);
  const [avail, setAvail] = useState({ from: 0, to: -1 }); // slot indexes for shift posts

  if (loading) return <PageShell back="/explore"><Spinner /></PageShell>;
  if (!post) return <PageShell back="/explore"><EmptyState title={t('error.POST_NOT_FOUND')} /></PageShell>;
  const claim = claims.data.find((c) => c.postId === id && [...ACTIVE_CLAIM, 'waitlisted'].includes(c.status));
  const late = post.startAt - now < 3 * 3600000;
  const isVolunteer = profile.role === 'volunteer';

  return (
    <PageShell back={isVolunteer ? '/explore' : '/ngo'}>
      <article className="flex flex-col gap-5">
        {post.posterPath ? ( // D-037: poster art as the post's background; the real text sits on top
          <header className="relative isolate overflow-hidden rounded-3xl shadow-[0_8px_30px_rgb(15_41_73/0.18)]">
            <img src={posterUrl(post.posterPath)} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover" />
            <div className="flex min-h-80 flex-col justify-end gap-3 bg-linear-to-t from-navy via-navy/75 to-navy/0 p-5 pt-36 text-white sm:min-h-[26rem] sm:p-7">
              <div className="flex flex-wrap items-center gap-2"><TypeBadge type={post.type} />{post.sample && <SampleTag />}</div>
              <h1 className="text-3xl font-bold leading-tight sm:text-4xl">{local(post.title)}</h1>
              <p className="font-bold">{formatWhen(post.startAt, post.endAt, i18n.language)}</p>
              <p className="text-sm opacity-90">{post.venueName}, {areaName(post.area, i18n.language)} · {post.ngoName}</p>
            </div>
          </header>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2"><TypeBadge type={post.type} />{post.sample && <SampleTag />}</div>
            <h1 className="text-3xl font-bold leading-tight">{local(post.title)}</h1>
          </>
        )}
        {local(post.description) && <p className="text-lg">{local(post.description)}</p>}
        <ul className="card flex flex-col gap-4">
          <Row icon={Building2}><span className="flex flex-wrap items-center gap-2"><strong>{post.ngoName}</strong><VerifiedBadge /></span></Row>
          <Row icon={Clock}>{formatWhen(post.startAt, post.endAt, i18n.language)}</Row>
          <Row icon={MapPin}><strong>{post.venueName}</strong><br /><span className="text-muted">{post.address}, {areaName(post.area, i18n.language)}</span><br /><span className="text-sm text-muted">{t(`venue.${post.venueType}`)}</span></Row>
          <Row icon={Users}>{t(`audience.${post.audience}`)}</Row>
          {post.staffPresent && <Row icon={ShieldCheck}><span className="font-bold text-green-700">{t('post.staffPresent')}</span></Row>}
          {post.partnerBloodCentre && <Row icon={Droplet}>{t('post.partner', { name: post.partnerBloodCentre })}<br /><span className="text-sm text-muted">{t('post.partnerNote')}</span></Row>}
          {post.safetyChecklist?.length > 0 && <Row icon={ListChecks}><strong>{t('post.bring')}</strong><ul className="list-disc pl-5">{post.safetyChecklist.map((s) => <li key={s}>{t(`safety.${s}`)}</li>)}</ul></Row>}
          {post.skills?.length > 0 && <Row icon={Sparkles}>{post.skills.map((s) => t(`skill.${s}`)).join(', ')}</Row>}
          {post.languages?.length > 0 && <Row icon={Languages}>{post.languages.map((l) => t(`language.${l}`)).join(', ')}</Row>}
        </ul>

        <div className="card flex flex-col gap-4">
          <SlotCounter slots={post.slots} slotsTaken={post.slotsTaken} />
          {isVolunteer && !claim && staffingOf(post).mode === 'shifts' && (() => {
            const slots = slotsOf(post);
            const to = avail.to < 0 ? slots.length - 1 : avail.to;
            return (
              <fieldset className="grid grid-cols-2 gap-2"><legend className="label">{t('post.availability')}</legend>
                <select aria-label={t('post.availFrom')} className="input" value={avail.from} onChange={(e) => setAvail({ from: Number(e.target.value), to: Math.max(to, Number(e.target.value)) })}>
                  {slots.map((s, i) => <option key={i} value={i}>{formatTime(s.startAt, i18n.language)}</option>)}
                </select>
                <select aria-label={t('post.availTo')} className="input" value={to} onChange={(e) => setAvail({ ...avail, to: Number(e.target.value) })}>
                  {slots.map((s, i) => i >= avail.from && <option key={i} value={i}>{formatTime(s.endAt, i18n.language)}</option>)}
                </select>
              </fieldset>
            );
          })()}
          {isVolunteer && (!claim || claim.status === 'booked') && (
            <ClaimButton post={post} claimed={Boolean(claim)} block
              availability={staffingOf(post).mode === 'shifts' ? { availableFrom: slotsOf(post)[avail.from].startAt.toISOString(), availableTo: slotsOf(post).at(avail.to).endAt.toISOString() } : undefined} />
          )}
          {claim?.status === 'waitlisted' && (
            <>
              <Notice>{t('post.waitlisted', { position: claim.queuePosition, seq: claim.seq })}</Notice>
              <button type="button" className="btn-secondary" disabled={cancelState.pending} onClick={() => cancel({ claimId: claim.id })}>{t('post.leaveWaitlist')}</button>
            </>
          )}
          {claim?.status === 'booked' && staffingOf(post).mode === 'shifts' && <Notice tone="success">{t('post.allocated', { from: formatTime(claim.startAt, i18n.language), to: formatTime(claim.endAt, i18n.language) })}</Notice>}
          {claim?.status === 'booked' && (
            <>
              <Link to={`/checkin?post=${post.id}`} className="btn-primary">{t('checkin.title')}</Link>
              {late && <Notice>{t('post.lateCancelWarning')}</Notice>}
              <button type="button" className="btn-danger" disabled={cancelState.pending} onClick={() => cancel({ claimId: claim.id })}>{t('post.cantMakeIt')}</button>
              <ErrorNotice error={cancelState.error} />
            </>
          )}
          {claim?.status === 'checked_in' && (
            <>
              <Notice tone="success">{t('checkin.success', { title: local(post.title) })}</Notice>
              <button type="button" className="btn-secondary" disabled={outState.pending} onClick={() => checkOut({ claimId: claim.id })}>{t('checkin.checkOut')}</button>
              <ErrorNotice error={outState.error} />
            </>
          )}
          {claim?.status === 'checked_out' && <Notice>{t('passport.pending')}</Notice>}
        </div>
      </article>
    </PageShell>
  );
}
