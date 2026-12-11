import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import PageShell from '../../components/PageShell.jsx';
import { useLocal } from '../../components/PostCard.jsx';
import { Spinner, ErrorNotice } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { usePost, useNgoClaims } from '../../hooks/useFirestore.js';
import { useCall } from '../../hooks/useCall.js';
import { formatWhen } from '../../lib/format.js';

/** Large QR + manual code for volunteers to check in; live checked-in count. */
export default function ShowQr() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const local = useLocal();
  const { profile } = useAuth();
  const post = usePost(id);
  const claims = useNgoClaims(profile.ngoId, id);
  const [issue, { error }] = useCall('issueCheckinToken');
  const [qr, setQr] = useState(null);
  useEffect(() => {
    issue({ postId: id }).then(async (res) => {
      if (res) setQr({ ...res, img: await QRCode.toDataURL(`${window.location.origin}${res.url}`, { width: 320, margin: 1, color: { dark: '#0F2949' } }) });
    });
  }, [id, issue]);
  const checkedIn = claims.data.filter((c) => ['checked_in', 'checked_out', 'confirmed'].includes(c.status)).length;
  const booked = claims.data.filter((c) => c.status !== 'cancelled').length;
  return (
    <PageShell title={t('qr.title')} back="/ngo">
      <ErrorNotice error={error} />
      {!qr && !error && <Spinner />}
      {qr && post.data && (
        <div className="flex flex-col items-center gap-4 text-center">
          <p className="font-display text-xl font-bold text-navy">{local(post.data.title)}</p>
          <p className="text-muted">{formatWhen(post.data.startAt, post.data.endAt, i18n.language)}</p>
          <img src={qr.img} alt={t('qr.alt')} className="w-full max-w-xs rounded-2xl border border-line bg-white p-3" />
          <div>
            <p className="text-sm text-muted">{t('qr.manual')}</p>
            <p className="font-mono text-4xl font-bold tracking-[0.3em] text-navy">{qr.manualCode}</p>
          </div>
          <p aria-live="polite" className="rounded-full bg-green-50 px-4 py-2 font-bold text-green-700">{t('qr.checkedIn', { count: checkedIn, total: booked })}</p>
          <p className="max-w-sm text-sm text-muted">{t('qr.window')}</p>
        </div>
      )}
    </PageShell>
  );
}
