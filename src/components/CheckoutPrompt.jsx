import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, LogOut, X } from 'lucide-react';
import Dialog from './Dialog.jsx';
import { useLocal } from './PostCard.jsx';
import { ErrorNotice } from './ui.jsx';
import { useNgoClaims } from '../hooks/useFirestore.js';
import { useCall } from '../hooks/useCall.js';
import { formatTime, formatHours } from '../lib/format.js';
import { hoursFor } from '../../functions/src/lib/claims.js';

/**
 * NGO staff, on any page: as soon as a volunteer checks out (live listener, no refresh) ask Present or Absent.
 * One volunteer at a time, oldest check-out first; × = decide later on the Attendance page.
 */
export default function CheckoutPrompt({ ngoId }) {
  const { t, i18n } = useTranslation();
  const local = useLocal();
  const claims = useNgoClaims(ngoId);
  const [later, setLater] = useState([]);
  const [decide, { pending, error }] = useCall('confirmClaim');
  const next = claims.data
    .filter((c) => c.status === 'checked_out' && !later.includes(c.id))
    .sort((a, b) => a.checkedOutAt - b.checkedOutAt)[0];
  if (!next) return null;
  const time = (d) => (d ? formatTime(d, i18n.language) : '–');
  return (
    <Dialog key={next.id} open onClose={() => setLater([...later, next.id])} title={t('checkoutPrompt.title')}>
      <div className="flex items-start gap-3 rounded-2xl bg-card p-4">
        <LogOut className="mt-0.5 h-5 w-5 shrink-0 text-blue" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-bold text-navy">{t('checkoutPrompt.body', { name: next.volunteerName, title: local(next.title) })}</p>
          <p className="text-sm text-muted">{t('checkoutPrompt.times', { in: time(next.checkedInAt), out: time(next.checkedOutAt), hours: formatHours(hoursFor(next, next)) })}</p>
        </div>
      </div>
      <p className="text-center font-bold">{t('checkoutPrompt.question')}</p>
      <ErrorNotice error={error} />
      <div className="grid grid-cols-2 gap-3">
        <button type="button" className="btn-success" disabled={pending} onClick={() => decide({ claimId: next.id, outcome: 'helped' })}>
          <Check className="h-5 w-5" aria-hidden="true" />{t('checkoutPrompt.present')}
        </button>
        <button type="button" className="btn-danger" disabled={pending} onClick={() => decide({ claimId: next.id, outcome: 'absent' })}>
          <X className="h-5 w-5" aria-hidden="true" />{t('checkoutPrompt.absent')}
        </button>
      </div>
      <p className="text-center text-sm text-muted">{t('checkoutPrompt.later')}</p>
    </Dialog>
  );
}
