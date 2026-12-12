import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import PageShell from '../../components/PageShell.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { Field, Notice, ErrorNotice, Spinner } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useCall } from '../../hooks/useCall.js';
import { getNgoPrivate } from '../../hooks/useFirestore.js';
import { useMyNgo } from './useMyNgo.js';
import { AREAS } from '../../../functions/src/lib/areas.js';
import { validateNgo } from '../../../functions/src/lib/validation.js';

// Typed in any case, with stray spaces: normalised to the exact format the server checks (D-029).
const CODES = ['pan', 'darpanId'];

/**
 * NGO onboarding: PAN + Darpan ID, then admin review (TRUST_AND_SAFETY §2). Document upload is a follow-up.
 * Staff of a rejected NGO get the same form, filled with their last details, to resubmit (D-024).
 * Applicants stay volunteers until an admin verifies the NGO (D-028), so a pending NGO has no dashboard to link to.
 */
export default function Onboarding() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const [form, setForm] = useState({ name: '', about: '', pan: '', darpanId: '', address: '', area: profile.homeArea ?? 'jayanagar' });
  const [touched, setTouched] = useState(false);
  const [submit, { pending, error }] = useCall('submitNgo');
  const ngo = useMyNgo();
  const rejected = ngo.data?.status === 'rejected';
  useEffect(() => {
    if (!rejected) return;
    const n = ngo.data;
    getNgoPrivate(n.id).then((p) => setForm({ name: n.name, about: n.about?.en ?? '', pan: p?.pan ?? '', darpanId: p?.darpanId ?? '', address: n.address, area: n.area }));
  }, [rejected]); // eslint-disable-line react-hooks/exhaustive-deps -- fill once when the rejected NGO loads
  if (ngo.loading) return <PageShell title={t('onboarding.title')}><Spinner /></PageShell>;
  if (profile.ngoId && !rejected) {
    return <PageShell title={t('onboarding.title')}><Notice>{t('onboarding.pending')}</Notice><Link to="/explore" className="btn-primary mt-4 w-full">{t('nav.explore')}</Link></PageShell>;
  }
  const bad = validateNgo(form);
  const err = (k) => touched && bad.includes(k) && t(`onboarding.err.${k}`);
  const field = (k, props = {}) => <input id={`ob-${k}`} className="input" value={form[k]} onChange={(e) => setForm({ ...form, [k]: CODES.includes(k) ? e.target.value.toUpperCase().replace(/\s/g, '') : e.target.value })} {...props} />;
  return (
    <PageShell title={t('onboarding.title')} back="/me/profile">
      <form className="flex flex-col gap-4" noValidate onSubmit={(e) => { e.preventDefault(); setTouched(true); if (!bad.length) submit(form); }}>
        {rejected ? <Notice tone="error">{t('ngo.reviewNote', { note: ngo.data.reviewNote || '—' })}</Notice> : <p className="text-muted">{t('onboarding.intro')}</p>}
        <Field label={t('onboarding.name')} htmlFor="ob-name" error={err('name')}>{field('name', { maxLength: 80 })}</Field>
        <Field label={t('onboarding.about')} htmlFor="ob-about">{field('about', { maxLength: 200 })}</Field>
        <Field label={t('onboarding.pan')} htmlFor="ob-pan" hint={t('onboarding.panHint')} error={err('pan')}>{field('pan', { maxLength: 10, autoComplete: 'off' })}</Field>
        <Field label={t('onboarding.darpan')} htmlFor="ob-darpanId" hint={t('onboarding.darpanHint')} error={err('darpanId')}>{field('darpanId', { maxLength: 15, autoComplete: 'off' })}</Field>
        <Field label={t('onboarding.address')} htmlFor="ob-address" error={err('address')}>{field('address', { maxLength: 120 })}</Field>
        <Field label={t('common.area')} htmlFor="ob-area">
          <select id="ob-area" className="input" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })}>
            {Object.keys(AREAS).map((id) => <option key={id} value={id}>{areaName(id, i18n.language)}</option>)}
          </select>
        </Field>
        <Notice>{t('onboarding.docsSoon')}</Notice>
        <ErrorNotice error={error} />
        <button className="btn-primary" disabled={pending}>{pending ? t('common.wait') : t(rejected ? 'onboarding.resubmit' : 'onboarding.submit')}</button>
      </form>
    </PageShell>
  );
}
