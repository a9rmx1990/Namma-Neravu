import { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Building2, Clock, MapPin, Users, ShieldCheck, Droplet, ListChecks, Languages, Sparkles } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { TypeBadge, SlotCounter, useLocal, areaName } from '../../components/PostCard.jsx';
import { Spinner, EmptyState, VerifiedBadge, SampleTag, Notice, ErrorNotice } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { usePost, useMyClaims } from '../../hooks/useFirestore.js';
import { useCall } from '../../hooks/useCall.js';
import { formatWhen } from '../../lib/format.js';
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

  if (loading) return <PageShell back="/explore"><Spinner /></PageShell>;
  if (!post) return <PageShell back="/explore"><EmptyState title={t('error.POST_NOT_FOUND')} /></PageShell>;
  const claim = claims.data.find((c) => c.postId === id && ACTIVE_CLAIM.includes(c.status));
  const late = post.startAt - now < 3 * 3600000;
  const isVolunteer = profile.role === 'volunteer';

  return (
    <PageShell back={isVolunteer ? '/explore' : '/ngo'}>
      <article className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2"><TypeBadge type={post.type} />{post.sample && <SampleTag />}</div>
        <h1 className="text-3xl font-bold leading-tight">{local(post.title)}</h1>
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
          {isVolunteer && (!claim || claim.status === 'booked') && <ClaimButton post={post} claimed={Boolean(claim)} block />}
          {claim?.status === 'booked' && (
            <>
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
