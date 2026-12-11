import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { HandHeart, Building2, ShieldCheck, QrCode, Sparkles, Inbox, CircleCheck } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { Logo } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { homeFor } from '../../lib/roles.js';

export default function Landing() {
  const { t } = useTranslation();
  const { user, profile } = useAuth();
  if (user && profile) return <Navigate to={homeFor(profile.role)} replace />;
  const steps = [[Inbox, 'landing.step1'], [Sparkles, 'landing.step2'], [CircleCheck, 'landing.step3']];
  const trust = [[ShieldCheck, 'landing.trust1'], [HandHeart, 'landing.trust2'], [QrCode, 'landing.trust3']];
  return (
    <PageShell>
      <section className="flex flex-col items-center gap-5 py-6 text-center sm:py-10">
        <Logo className="h-20 w-20" />
        <p className="font-display text-xl font-bold text-blue" lang="kn">ನಮ್ಮ ನೆರವು</p>
        <h1 className="max-w-xl text-3xl font-bold leading-tight sm:text-5xl">{t('app.tagline')}</h1>
        <p className="max-w-lg text-lg text-muted">{t('landing.intro')}</p>
        <div className="flex w-full max-w-md flex-col gap-3 sm:flex-row">
          <Link to="/login?next=/free-now" className="btn-accent flex-1"><HandHeart className="h-5 w-5" aria-hidden="true" />{t('landing.volunteer')}</Link>
          <Link to="/login?next=/ngo" className="btn-primary flex-1"><Building2 className="h-5 w-5" aria-hidden="true" />{t('landing.ngo')}</Link>
        </div>
      </section>

      <section aria-labelledby="how" className="py-6">
        <h2 id="how" className="mb-4 text-2xl font-bold">{t('landing.howTitle')}</h2>
        <ol className="grid gap-3 sm:grid-cols-3">
          {steps.map(([Icon, key], i) => (
            <li key={key} className="card flex gap-3 sm:flex-col">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-muted">{t('landing.stepN', { n: i + 1 })}</p>
                <p className="font-bold text-navy">{t(`${key}.title`)}</p>
                <p className="text-sm text-muted">{t(`${key}.body`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="trust" className="py-6">
        <h2 id="trust" className="mb-4 text-2xl font-bold">{t('landing.trustTitle')}</h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          {trust.map(([Icon, key]) => (
            <li key={key} className="flex gap-3 rounded-2xl bg-card p-4">
              <Icon className="h-6 w-6 shrink-0 text-green-700" aria-hidden="true" />
              <span className="text-sm"><strong className="block text-navy">{t(`${key}.title`)}</strong>{t(`${key}.body`)}</span>
            </li>
          ))}
        </ul>
      </section>
      <p className="py-6 text-center text-sm text-muted">{t('landing.sampleNote')}</p>
    </PageShell>
  );
}
