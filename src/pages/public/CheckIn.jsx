import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QrCode } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { useLocal } from '../../components/PostCard.jsx';
import { Field, Notice, ErrorNotice, Spinner } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useMyClaims } from '../../hooks/useFirestore.js';
import { useCall } from '../../hooks/useCall.js';
import { formatWhen } from '../../lib/format.js';

/** Result of scanning the NGO's QR (`/checkin?t=`), with a manual-code fallback. */
export default function CheckIn() {
  const { t, i18n } = useTranslation();
  const local = useLocal();
  const [params] = useSearchParams();
  const token = params.get('t');
  const { user } = useAuth();
  const claims = useMyClaims(user.uid);
  const [checkIn, { pending, error }] = useCall('checkIn');
  const [result, setResult] = useState(null);
  const [postId, setPostId] = useState(params.get('post') ?? '');
  const [code, setCode] = useState('');
  const tried = useRef(false);
  const now = useMemo(() => new Date(), []);

  useEffect(() => {
    if (token && !tried.current) {
      tried.current = true;
      checkIn({ token }).then(setResult);
    }
  }, [token, checkIn]);

  // Booked claims whose check-in window is open (start −30 min … end); demo switch (D-018): any time before the end.
  const demo = import.meta.env.VITE_USE_EMULATORS === 'true' && import.meta.env.VITE_DEMO_ANYTIME_CHECKIN === 'true';
  const open = claims.data.filter((c) => c.status === 'booked' && (demo || c.startAt - now <= 30 * 60000) && c.endAt >= now);

  return (
    <PageShell title={t('checkin.title')}>
      {pending && <Spinner />}
      {result ? (
        <div className="flex flex-col gap-4">
          <Notice tone="success">{t('checkin.success', { title: local(result.postTitle) })}</Notice>
          <p className="text-muted">{t('checkin.next')}</p>
          <Link to="/me/activities" className="btn-primary">{t('nav.activities')}</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          <ErrorNotice error={error} />
          {demo && <Notice>{t('checkin.demoMode')}</Notice>}
          <p className="flex items-start gap-2 text-muted"><QrCode className="mt-0.5 h-5 w-5 shrink-0 text-blue" aria-hidden="true" />{t('checkin.scanHint')}</p>
          <form className="card flex flex-col gap-4" onSubmit={async (e) => { e.preventDefault(); setResult(await checkIn({ postId, manualCode: code.trim() })); }}>
            <h2 className="font-sans text-lg font-bold">{t('checkin.manualTitle')}</h2>
            {open.length === 0 ? <p className="text-sm text-muted">{t('checkin.noneOpen')}</p> : (
              <>
                <Field label={t('checkin.activity')} htmlFor="ci-post">
                  <select id="ci-post" className="input" value={postId} onChange={(e) => setPostId(e.target.value)} required>
                    <option value="">{t('common.choose')}</option>
                    {open.map((c) => <option key={c.id} value={c.postId}>{local(c.title)} · {formatWhen(c.startAt, c.endAt, i18n.language)}</option>)}
                  </select>
                </Field>
                <Field label={t('checkin.code')} htmlFor="ci-code">
                  <input id="ci-code" className="input uppercase tracking-[0.3em]" maxLength={6} autoComplete="off" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} required />
                </Field>
                <button className="btn-primary" disabled={pending || !postId || code.length !== 6}>{t('checkin.submit')}</button>
              </>
            )}
          </form>
        </div>
      )}
    </PageShell>
  );
}
