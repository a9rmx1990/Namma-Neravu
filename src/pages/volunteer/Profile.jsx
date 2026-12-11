import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LogOut, Building2 } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { Field, ToggleChip, Notice, ErrorNotice } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useCall } from '../../hooks/useCall.js';
import { AREAS } from '../../../functions/src/lib/areas.js';
import { SKILLS, LANGUAGES } from '../../../functions/src/lib/validation.js';

/** Profile: area only, never live location (S11). */
export default function Profile() {
  const { t, i18n } = useTranslation();
  const { profile, signOut } = useAuth();
  const [form, setForm] = useState({
    displayName: profile.displayName ?? '', homeArea: profile.homeArea ?? 'jayanagar',
    skills: profile.skills ?? [], languages: profile.languages ?? ['en'], notifyOptIn: profile.notifyOptIn ?? true,
  });
  const [save, { pending, error }] = useCall('updateProfile');
  const [saved, setSaved] = useState(false);
  const toggle = (key, v) => setForm((f) => ({ ...f, [key]: f[key].includes(v) ? f[key].filter((x) => x !== v) : [...f[key], v] }));
  const submit = async (e) => {
    e.preventDefault();
    setSaved(Boolean(await save(form)));
  };
  return (
    <PageShell title={t('profile.title')}>
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        <Field label={t('profile.name')} htmlFor="name" hint={t('profile.nameHint')} error={error?.fields?.includes('displayName') && t('profile.nameError')}>
          <input id="name" className="input" autoComplete="given-name" maxLength={40} value={form.displayName} onChange={(e) => setForm({ ...form, displayName: e.target.value })} />
        </Field>
        <Field label={t('profile.area')} htmlFor="home" hint={t('profile.areaHint')}>
          <select id="home" className="input" value={form.homeArea} onChange={(e) => setForm({ ...form, homeArea: e.target.value })}>
            {Object.keys(AREAS).map((id) => <option key={id} value={id}>{areaName(id, i18n.language)}</option>)}
          </select>
        </Field>
        <fieldset><legend className="label">{t('profile.skills')}</legend>
          <div className="flex flex-wrap gap-2">{SKILLS.map((s) => <ToggleChip key={s} pressed={form.skills.includes(s)} onClick={() => toggle('skills', s)}>{t(`skill.${s}`)}</ToggleChip>)}</div>
        </fieldset>
        <fieldset><legend className="label">{t('profile.languages')}</legend>
          <div className="flex flex-wrap gap-2">{LANGUAGES.map((l) => <ToggleChip key={l} pressed={form.languages.includes(l)} onClick={() => toggle('languages', l)}>{t(`language.${l}`)}</ToggleChip>)}</div>
        </fieldset>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="h-5 w-5 accent-[var(--color-blue)]" checked={form.notifyOptIn} onChange={(e) => setForm({ ...form, notifyOptIn: e.target.checked })} />
          {t('profile.notify')}
        </label>
        {saved && <Notice tone="success">{t('profile.saved')}</Notice>}
        <ErrorNotice error={error} />
        <button className="btn-primary" disabled={pending}>{pending ? t('common.wait') : t('common.save')}</button>
      </form>
      <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6">
        {profile.role === 'volunteer' && !profile.ngoId && <Link to="/ngo/onboarding" className="btn-secondary"><Building2 className="h-5 w-5" aria-hidden="true" />{t('profile.registerNgo')}</Link>}
        <button type="button" className="btn-secondary" onClick={signOut}><LogOut className="h-5 w-5" aria-hidden="true" />{t('profile.signOut')}</button>
      </div>
    </PageShell>
  );
}
