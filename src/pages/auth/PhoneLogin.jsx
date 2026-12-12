import { useEffect, useRef, useState } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ShieldCheck } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { Field, Notice, ErrorNotice } from '../../components/ui.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { useAuth, useRecaptcha, sendOtp, confirmOtp, REAL_SMS } from '../../hooks/useAuth.jsx';
import { useCall } from '../../hooks/useCall.js';
import { homeFor } from '../../lib/roles.js';
import { indianMobile, toE164, otpErrorKey, needsNewRecaptcha, RESEND_AFTER_S } from '../../lib/otp.js';
import { AREAS } from '../../../functions/src/lib/areas.js';

const TEST_ACCOUNTS = [['9000000001', 'login.test.volNew'], ['9000000002', 'login.test.volRegular'], ['9000000010', 'login.test.ngo'], ['9000000011', 'login.test.ngoPending'], ['9000000099', 'login.test.admin']];

/**
 * Phone OTP login, once per device (D-002, D-025): +91 number → Firebase reCAPTCHA → signInWithPhoneNumber → 6-digit code →
 * confirmationResult.confirm(). The ID token then goes with every callable and the backend verifies it with the Admin SDK.
 */
export default function PhoneLogin() {
  const { user, profile } = useAuth();
  const [params] = useSearchParams();
  if (user && profile?.role === 'volunteer' && !profile.homeArea) return <AreaSetup profile={profile} />;
  if (user && profile) {
    const next = params.get('next');
    const fits = next && (profile.role === 'ngo_staff' ? next.startsWith('/ngo') : !next.startsWith('/ngo') && !next.startsWith('/admin'));
    // "We're an NGO" on the landing page: a volunteer goes to registration (or their pending application), not the volunteer feed.
    const register = profile.role === 'volunteer' && next?.startsWith('/ngo');
    return <Navigate to={register ? '/ngo/onboarding' : fits ? next : homeFor(profile.role)} replace />;
  }
  return <OtpLogin />;
}

/** Number → reCAPTCHA → SMS → code. Mounted only while signed out, so the reCAPTCHA widget lives exactly as long as the form. */
function OtpLogin() {
  const { t } = useTranslation();
  const { user, authError, clearAuthError } = useAuth();
  const [typed, setTyped] = useState('');
  const [code, setCode] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [sentTo, setSentTo] = useState('');
  const [sentAt, setSentAt] = useState(0);
  const [resent, setResent] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState(null);
  const captchaRef = useRef(null);
  const captcha = useRecaptcha(captchaRef);

  const waitS = Math.max(0, RESEND_AFTER_S - Math.floor((now - sentAt) / 1000));
  useEffect(() => {
    if (!confirmation) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [confirmation]);

  const digits = indianMobile(typed);
  const captchaReady = captcha.state === 'solved';
  // Request (or re-request) the SMS. Every attempt spends the reCAPTCHA token, so the widget is reset afterwards.
  const request = async (phone, isResend) => {
    setError(null);
    clearAuthError();
    setBusy(true);
    try {
      const result = await sendOtp(phone, captcha.getVerifier());
      setConfirmation(result);
      setSentTo(phone);
      setSentAt(Date.now());
      setNow(Date.now());
      setResent(isResend);
      setCode('');
      captcha.reset();
    } catch (err) {
      console.warn('signInWithPhoneNumber failed', err.code);
      setError(otpErrorKey(err, 'send'));
      if (needsNewRecaptcha(err)) captcha.reset();
    } finally {
      setBusy(false);
    }
  };
  const send = (e) => {
    e.preventDefault();
    if (!digits) return setError('login.badPhone');
    if (!captchaReady) return setError('login.recaptcha.needed');
    return request(toE164(digits), false);
  };
  const verify = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await confirmOtp(confirmation, sentTo, code); // onAuthStateChanged takes over from here
      setVerified(true); // only after Firebase accepted the code; gone once the profile loads and we redirect
    } catch (err) {
      console.warn('confirm failed', err.code);
      setError(otpErrorKey(err, 'confirm'));
      setBusy(false);
    }
  };
  const startOver = () => { setConfirmation(null); setCode(''); setError(null); setVerified(false); clearAuthError(); };
  const waiting = busy && !authError; // the backend refused the token after a good code: stop waiting

  // One widget for the first request and for resends: shown on the number step, and on the code step once resend is allowed.
  const showCaptcha = REAL_SMS && (!confirmation || waitS === 0);
  const captchaNote = { expired: 'login.recaptcha.expired', error: 'login.recaptcha.error' }[captcha.state];
  return (
    <PageShell title={t('login.title')}>
      <div className="mx-auto flex max-w-md flex-col gap-5">
        <p className="text-muted">{t('login.intro')}</p>
        {authError && <Notice tone="error">{t(authError)}</Notice>}
        {!confirmation || (!user && authError) ? (
          <form onSubmit={send} className="flex flex-col gap-4" noValidate>
            <Field label={t('login.phone')} htmlFor="phone" hint={t('login.phoneHint')} error={error && t(error)}>
              <div className="flex">
                <span className="flex min-h-12 items-center rounded-l-xl border border-r-0 border-line bg-card px-3 font-bold text-navy">+91</span>
                <input id="phone" type="tel" className="input rounded-l-none" inputMode="tel" autoComplete="tel" maxLength={16} value={typed}
                  onChange={(e) => setTyped(e.target.value.replace(/[^\d+\s-]/g, ''))} aria-invalid={error === 'login.badPhone'} />
              </div>
            </Field>
            <button className="btn-primary" disabled={waiting || (REAL_SMS && !captchaReady)}>{waiting ? t('common.wait') : t('login.send')}</button>
          </form>
        ) : (
          <form onSubmit={verify} className="flex flex-col gap-4" noValidate>
            <Notice tone="success">{t(verified && !authError ? 'login.verified' : resent ? 'login.resent' : 'login.sent', { phone: sentTo })}</Notice>
            <Field label={t('login.code')} htmlFor="otp" error={error && t(error)}>
              <input id="otp" className="input tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} autoFocus aria-invalid={Boolean(error)} />
            </Field>
            <button className="btn-primary" disabled={waiting || code.length !== 6}>{waiting ? t('common.wait') : t('login.verify')}</button>
            {waitS > 0
              ? <p className="text-sm text-muted">{t('login.resendIn', { s: waitS })}</p>
              : (
                <button type="button" className="btn-secondary" disabled={waiting || (REAL_SMS && !captchaReady)} onClick={() => request(sentTo, true)}>
                  {t('login.resend')}
                </button>
              )}
            <button type="button" className="btn-secondary" onClick={startOver}>{t('login.change')}</button>
          </form>
        )}
        <div className={showCaptcha ? 'flex flex-col gap-2' : 'hidden'}>
          {REAL_SMS && <p className="text-sm text-ink">{t('login.recaptcha.hint')}</p>}
          <div ref={captchaRef} className="min-h-[78px]" />
          {captchaNote && <Notice tone="error">{t(captchaNote)}</Notice>}
          {captcha.state === 'error' && <button type="button" className="btn-secondary" onClick={captcha.reset}>{t('login.recaptcha.retry')}</button>}
        </div>
        <p className="flex items-start gap-2 text-sm text-muted"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-700" aria-hidden="true" />{t('login.privacy')}</p>
        {/* the inlined env check lets a deploy build drop the emulator test numbers (sms_opt1 §6) */}
        {import.meta.env.VITE_USE_EMULATORS === 'true' && !REAL_SMS && (
          <section aria-labelledby="test-acc" className="rounded-2xl bg-card p-4">
            <h2 id="test-acc" className="mb-1 font-sans text-base font-bold">{t('login.test.title')}</h2>
            <p className="mb-3 text-sm text-muted">{t('login.test.hint')}</p>
            <ul className="flex flex-col gap-2">
              {TEST_ACCOUNTS.map(([num, key]) => (
                <li key={num}>
                  <button type="button" className="btn-secondary w-full justify-between text-sm" onClick={() => { setTyped(num); startOver(); }}>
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

/** First login as a volunteer: first name + home area (area only, never an exact address: S11), so nearby activities show first. */
function AreaSetup({ profile }) {
  const { t, i18n } = useTranslation();
  const [name, setName] = useState(profile.displayName ?? '');
  const [area, setArea] = useState('');
  const [save, { pending, error }] = useCall('updateProfile');
  const submit = (e) => {
    e.preventDefault();
    // On success the live profile gets homeArea and PhoneLogin redirects.
    save({ displayName: name, homeArea: area, skills: profile.skills ?? [], languages: profile.languages ?? ['en'], notifyOptIn: profile.notifyOptIn ?? true });
  };
  return (
    <PageShell title={t('login.setup.title')}>
      <form onSubmit={submit} className="mx-auto flex max-w-md flex-col gap-5" noValidate>
        <p className="text-muted">{t('login.setup.intro')}</p>
        <Field label={t('profile.name')} htmlFor="name" hint={t('profile.nameHint')} error={error?.fields?.includes('displayName') && t('profile.nameError')}>
          <input id="name" className="input" autoComplete="given-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label={t('profile.area')} htmlFor="home" hint={t('profile.areaHint')}>
          <select id="home" className="input" required value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="" disabled>{t('common.choose')}</option>
            {Object.keys(AREAS).map((id) => <option key={id} value={id}>{areaName(id, i18n.language)}</option>)}
          </select>
        </Field>
        {error && !error.fields?.includes('displayName') && <ErrorNotice error={error} />}
        <button className="btn-primary" disabled={pending || !area || !name.trim()}>{pending ? t('common.wait') : t('login.setup.continue')}</button>
      </form>
    </PageShell>
  );
}
