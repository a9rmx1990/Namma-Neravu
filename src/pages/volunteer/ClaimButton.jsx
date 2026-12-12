import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { CircleCheck } from 'lucide-react';
import { ErrorNotice } from '../../components/ui.jsx';
import { useCall } from '../../hooks/useCall.js';

/** One-tap claim (no extra OTP, D-002). Shows "You're in" when the volunteer already holds an active claim. */
export default function ClaimButton({ post, claimed, availability, block = false }) {
  const { t } = useTranslation();
  const [claim, { pending, error }] = useCall('claimSlot');
  if (claimed) {
    return (
      <Link to="/me/activities" className={`btn border border-green bg-green-50 text-green-700 ${block ? 'w-full' : ''}`}>
        <CircleCheck className="h-5 w-5" aria-hidden="true" />{t('post.claimed')}
      </Link>
    );
  }
  const closed = !['published', 'full'].includes(post.status);
  const full = post.status === 'full'; // every hour covered: applications go to the waitlist (D-019, D-021)
  return (
    <div className={`flex flex-col gap-2 ${block ? 'w-full' : 'items-end'}`}>
      <button type="button" className={`btn-primary ${block ? 'w-full' : ''}`} disabled={pending || closed} onClick={() => claim({ postId: post.id, ...availability })}>
        {pending ? t('common.wait') : closed ? t('post.full') : full ? t('post.joinWaitlist') : t('post.claim')}
      </button>
      <ErrorNotice error={error} />
    </div>
  );
}
