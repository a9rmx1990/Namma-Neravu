import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, X } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { useLocal } from '../../components/PostCard.jsx';
import { Spinner, EmptyState, Notice, ErrorNotice } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { usePost, useNgoClaims } from '../../hooks/useFirestore.js';
import { useCall } from '../../hooks/useCall.js';

const OPEN = ['booked', 'checked_in', 'checked_out'];

/** NGO marks Helped / Absent, then confirms (S8: only confirmed hours count). */
export default function PostAttendance() {
  const { id } = useParams();
  const { t } = useTranslation();
  const local = useLocal();
  const { profile } = useAuth();
  const post = usePost(id);
  const claims = useNgoClaims(profile.ngoId, id);
  const [confirm, { pending, error }] = useCall('confirmAttendance');
  const [choice, setChoice] = useState({});
  const [done, setDone] = useState(null);
  if (claims.loading || post.loading) return <PageShell back="/ngo"><Spinner /></PageShell>;
  const open = claims.data.filter((c) => OPEN.includes(c.status));
  const decided = claims.data.filter((c) => ['confirmed', 'no_show'].includes(c.status)).length; // confirmed one by one (popup)
  const canFinish = open.length === 0 && decided > 0 && ['published', 'full'].includes(post.data?.status) && !done;
  const outcome = (c) => choice[c.id] ?? (c.status === 'booked' ? 'absent' : 'helped');
  const submit = async () => {
    const res = await confirm({ postId: id, outcomes: open.map((c) => ({ claimId: c.id, outcome: outcome(c) })) });
    if (res) setDone(res);
  };
  return (
    <PageShell title={t('attendance.title')} back="/ngo">
      {post.data && <p className="mb-4 font-bold text-navy">{local(post.data.title)}</p>}
      {done && <Notice tone="success" className="mb-4">{t('attendance.done', { confirmed: done.confirmed, absent: done.noShows })}</Notice>}
      {open.length === 0 ? (
        <>
          <EmptyState title={t('attendance.empty')} />
          {canFinish && (
            <div className="mt-4 flex flex-col gap-3">
              <p className="text-sm text-muted">{t('attendance.finishHint')}</p>
              <ErrorNotice error={error} />
              <button type="button" className="btn-success w-full" disabled={pending} onClick={submit}>{pending ? t('common.wait') : t('attendance.finish')}</button>
            </div>
          )}
        </>
      ) : (
        <>
          <ul className="mb-5 flex flex-col gap-3">
            {open.map((c) => (
              <li key={c.id} className="card flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <p className="font-bold text-navy">{c.volunteerName}</p>
                  <p className="text-sm text-muted">{t(`claimStatus.${c.status}`)}</p>
                </div>
                <div role="radiogroup" aria-label={t('attendance.outcomeFor', { name: c.volunteerName })} className="grid grid-cols-2 gap-2">
                  <button type="button" role="radio" aria-checked={outcome(c) === 'helped'} onClick={() => setChoice({ ...choice, [c.id]: 'helped' })} disabled={c.status === 'booked'}
                    className={`btn text-sm ${outcome(c) === 'helped' ? 'bg-green-700 text-white' : 'border border-line bg-white text-navy'}`}><Check className="h-4 w-4" aria-hidden="true" />{t('attendance.helped')}</button>
                  <button type="button" role="radio" aria-checked={outcome(c) === 'absent'} onClick={() => setChoice({ ...choice, [c.id]: 'absent' })}
                    className={`btn text-sm ${outcome(c) === 'absent' ? 'bg-navy text-white' : 'border border-line bg-white text-navy'}`}><X className="h-4 w-4" aria-hidden="true" />{t('attendance.absent')}</button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mb-3 text-sm text-muted">{t('attendance.hint')}</p>
          <ErrorNotice error={error} className="mb-3" />
          <button type="button" className="btn-success w-full" disabled={pending} onClick={submit}>{pending ? t('common.wait') : t('attendance.confirm')}</button>
        </>
      )}
    </PageShell>
  );
}
