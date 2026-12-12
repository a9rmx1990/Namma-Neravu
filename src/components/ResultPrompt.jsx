import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PartyPopper, CircleX } from 'lucide-react';
import Dialog from './Dialog.jsx';
import Confetti from './Confetti.jsx';
import { useLocal } from './PostCard.jsx';
import { useMyClaims } from '../hooks/useFirestore.js';
import { formatHours } from '../lib/format.js';

const RECENT_MS = 7 * 86400000;
const seenKey = (uid) => `nn.seenResults.${uid}`;
const readSeen = (uid) => {
  try { return JSON.parse(localStorage.getItem(seenKey(uid)) ?? '[]'); } catch { return []; }
};

/**
 * Volunteer, on any page: the moment the NGO decides (live listener, no refresh) show the result once:
 * green with confetti for Present, red "Activity Not Completed" for Absent. Shown results are remembered on this device.
 */
export default function ResultPrompt({ uid }) {
  const { t } = useTranslation();
  const local = useLocal();
  const claims = useMyClaims(uid);
  const [seen, setSeen] = useState(() => readSeen(uid));
  const now = useMemo(() => new Date(), []); // results decided later are newer, so they still count as recent
  const next = claims.data
    .filter((c) => ['confirmed', 'no_show'].includes(c.status) && c.decidedAt && now - c.decidedAt < RECENT_MS && !seen.includes(c.id))
    .sort((a, b) => a.decidedAt - b.decidedAt)[0];
  if (!next) return null;
  const close = () => {
    const s = [...seen, next.id].slice(-50);
    localStorage.setItem(seenKey(uid), JSON.stringify(s));
    setSeen(s);
  };
  const helped = next.status === 'confirmed';
  return (
    <Dialog key={next.id} open onClose={close} tone={helped ? 'success' : 'danger'} decoration={helped ? <Confetti /> : null}
      title={t(helped ? 'result.doneTitle' : 'result.notDoneTitle')}>
      <div className="flex flex-col items-center gap-4 text-center">
        <span className={`flex h-20 w-20 items-center justify-center rounded-full ${helped ? 'bg-green-700' : 'bg-danger'}`}>
          {helped ? <PartyPopper className="h-10 w-10 text-white" aria-hidden="true" /> : <CircleX className="h-10 w-10 text-white" aria-hidden="true" />}
        </span>
        <p className="text-lg">{helped
          ? t('result.doneBody', { title: local(next.title), hours: formatHours(next.hours ?? 0) })
          : t('result.notDoneBody', { title: local(next.title) })}</p>
      </div>
      {helped ? (
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn-secondary" onClick={close}>{t('common.close')}</button>
          <Link to="/me/passport" className="btn-success" onClick={close}>{t('result.seePassport')}</Link>
        </div>
      ) : (
        <button type="button" className="btn-primary" onClick={close}>{t('result.ok')}</button>
      )}
    </Dialog>
  );
}
