import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageShell from '../../components/PageShell.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { Field, Notice, ErrorNotice } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useCall } from '../../hooks/useCall.js';
import { AREAS } from '../../../functions/src/lib/areas.js';
import { validateNgo } from '../../../functions/src/lib/validation.js';

/** NGO onboarding: PAN + Darpan ID, then admin review (TRUST_AND_SAFETY §2). Document upload is a follow-up. */
export default function Onboarding() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const [form, setForm] = useState({ name: '', about: '', pan: '', darpanId: '', address: '', area: profile.homeArea ?? 'jayanagar' });
  const [touched, setTouched] = useState(false);
  const [submit, { pending, error }] = useCall('submitNgo');
  if (profile.ngoId) {
    return <PageShell title={t('onboarding.title')}><Notice>{t('onboarding.pending')}</Notice><Link to="/ngo" className="btn-primary mt-4 w-full">{t('nav.dashboard')}</Link></PageShell>;
  }
  const bad = validateNgo(form);
  const err = (k) => touched && bad.includes(k) && t(`onboarding.err.${k}`);
  const field = (k, props = {}) => <input id={`ob-${k}`} className="input" value={form[k]} onChange={(e) => setForm({ ...form, [k]: k === 'pan' ? e.target.value.toUpperCase() : e.target.value })} {...props} />;
  return (
    <PageShell title={t('onboarding.title')} back="/me/profile">
      <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); setTouched(true); if (!bad.length) submit(form); }}>
        <p className="text-muted">{t('onboarding.intro')}</p>
        <Field label={t('onboarding.name')} htmlFor="ob-name" error={err('name')}>{field('name', { maxLength: 80 })}</Field>
        <Field label={t('onboarding.about')} htmlFor="ob-about">{field('about', { maxLength: 200 })}</Field>
        <Field label={t('onboarding.pan')} htmlFor="ob-pan" hint={t('onboarding.panHint')} error={err('pan')}>{field('pan', { maxLength: 10, autoComplete: 'off' })}</Field>
        <Field label={t('onboarding.darpan')} htmlFor="ob-darpanId" error={err('darpanId')}>{field('darpanId', { maxLength: 30, autoComplete: 'off' })}</Field>
        <Field label={t('onboarding.address')} htmlFor="ob-address" error={err('address')}>{field('address', { maxLength: 120 })}</Field>
        <Field label={t('common.area')} htmlFor="ob-area">
          <select id="ob-area" className="input" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })}>
            {Object.keys(AREAS).map((id) => <option key={id} value={id}>{areaName(id, i18n.language)}</option>)}
          </select>
        </Field>
        <Notice>{t('onboarding.docsSoon')}</Notice>
        <ErrorNotice error={error} />
        <button className="btn-primary" disabled={pending}>{pending ? t('common.wait') : t('onboarding.submit')}</button>
      </form>
    </PageShell>
  );
}
