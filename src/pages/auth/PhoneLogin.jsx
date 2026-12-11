import { useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { Field, Notice } from '../../components/ui.jsx';
import { useAuth, sendOtp, confirmOtp } from '../../hooks/useAuth.jsx';
import { homeFor } from '../../lib/roles.js';

const TEST_ACCOUNTS = [['9000000001', 'login.test.volNew'], ['9000000002', 'login.test.volRegular'], ['9000000010', 'login.test.ngo'], ['9000000011', 'login.test.ngoPending'], ['9000000099', 'login.test.admin']];

/** Phone OTP login, once per device (D-002). Emulator test numbers listed in dev. */
export default function PhoneLogin() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  const [params] = useSearchParams();
  const [digits, setDigits] = useState('');
  const [code, setCode] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  if (user && profile) {
    const next = params.get('next');
    const fits = next && (profile.role === 'ngo_staff' ? next.startsWith('/ngo') : !next.startsWith('/ngo') && !next.startsWith('/admin'));
    return <Navigate to={fits ? next : homeFor(profile.role)} replace />;
  }
  const phone = `+91${digits}`;

  const send = async (e) => {
    e.preventDefault();
    setError(null);
    if (!/^[6-9]\d{9}$/.test(digits)) return setError('login.badPhone');
    setBusy(true);
    try {
      setConfirmation(await sendOtp(phone, 'recaptcha'));
    } catch (err) {
      console.warn('sendOtp failed', err.code);
      setError('login.sendFailed');
    } finally {
      setBusy(false);
    }
  };
  const verify = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await confirmOtp(confirmation, phone, code);
    } catch {
      setError('login.badCode');
      setBusy(false);
    }
  };

  return (
    <PageShell title={t('login.title')}>
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <p className="text-muted">{t('login.intro')}</p>
        {!confirmation ? (
          <form onSubmit={send} className="flex flex-col gap-4" noValidate>
            <Field label={t('login.phone')} htmlFor="phone" hint={t('login.phoneHint')} error={error && t(error)}>
              <div className="flex">
                <span className="flex min-h-12 items-center rounded-l-xl border border-r-0 border-line bg-card px-3 font-bold text-navy">+91</span>
                <input id="phone" className="input rounded-l-none" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={digits} onChange={(e) => setDigits(e.target.value.replace(/\D/g, ''))} />
              </div>
            </Field>
            <button className="btn-primary" disabled={busy}>{busy ? t('common.wait') : t('login.send')}</button>
          </form>
        ) : (
          <form onSubmit={verify} className="flex flex-col gap-4" noValidate>
            <Notice tone="success">{t('login.sent', { phone })}</Notice>
            <Field label={t('login.code')} htmlFor="otp" error={error && t(error)}>
              <input id="otp" className="input tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus />
            </Field>
            <button className="btn-primary" disabled={busy || code.length !== 6}>{busy ? t('common.wait') : t('login.verify')}</button>
            <button type="button" className="btn-secondary" onClick={() => { setConfirmation(null); setCode(''); }}>{t('login.change')}</button>
          </form>
        )}
        <div id="recaptcha" />
        <p className="flex items-start gap-2 text-sm text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />{t('login.privacy')}</p>
        {import.meta.env.VITE_USE_EMULATORS === 'true' && (
          <section aria-labelledby="test-acc" className="rounded-2xl bg-card p-4">
            <h2 id="test-acc" className="mb-1 font-sans text-base font-bold">{t('login.test.title')}</h2>
            <p className="mb-3 text-sm text-muted">{t('login.test.hint')}</p>
            <ul className="flex flex-col gap-2">
              {TEST_ACCOUNTS.map(([num, key]) => (
                <li key={num}>
                  <button type="button" className="btn-secondary w-full justify-between text-sm" onClick={() => { setDigits(num); setConfirmation(null); }}>
                    <span>{t(key)}</span><span className="text-muted">+91 {num.slice(0, 5)} {num.slice(5)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PageShell>
  );
}
