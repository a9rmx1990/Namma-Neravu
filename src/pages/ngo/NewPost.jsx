import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock, Sparkles } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import Poster from '../../components/Poster.jsx';
import { TYPE_STYLE, areaName } from '../../components/PostCard.jsx';
import { Field, ToggleChip, Notice, ErrorNotice, Spinner } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useNgoRequests, usePost } from '../../hooks/useFirestore.js';
import { useCall } from '../../hooks/useCall.js';
import { timeWindows } from '../../lib/time.js';
import { formatWhen } from '../../lib/format.js';
import { AREAS } from '../../../functions/src/lib/areas.js';
import { POST_TYPES, AUDIENCES, VENUE_TYPES, SKILLS, LANGUAGES, SAFETY_ITEMS, validatePost, missingForPublish } from '../../../functions/src/lib/validation.js';
import { useMyNgo } from './useMyNgo.js';

// Form labels for field names the AI reports (D-036); the rest are newPost.<field>.
const FIELD_LABEL = { area: 'common.area', safetyChecklist: 'newPost.safety', partnerBloodCentre: 'newPost.partner', perSlot: 'newPost.perSlot', shifts: 'newPost.shifts' };
const TYPE_FOR_CATEGORY = { cleanup: 'cleanup_drive', education: 'group_session', eldercare: 'group_session', health: 'awareness_campaign', awareness: 'awareness_campaign', other: 'group_session' };
const ist = (d) => new Date(d.getTime() + 5.5 * 3600000).toISOString();
const istDate = (d) => ist(d).slice(0, 10);

/** Form state for editing an existing post (T5). */
const fromPost = (p) => ({
  type: p.type, titleEn: p.title?.en ?? '', titleKn: p.title?.kn ?? '', description: p.description?.en ?? '', descriptionKn: p.description?.kn ?? '',
  audience: p.audience, staffPresent: p.staffPresent, venueType: p.venueType, venueName: p.venueName, address: p.address, area: p.area,
  date: istDate(p.startAt), start: ist(p.startAt).slice(11, 16), end: ist(p.endAt).slice(11, 16), slots: p.slots,
  shifts: p.staffing?.mode === 'shifts', perSlot: p.staffing?.perSlot ?? 5, skills: p.skills ?? [], languages: p.languages ?? ['en'],
  partnerBloodCentre: p.partnerBloodCentre ?? '', safetyChecklist: p.safetyChecklist ?? [], posterPath: p.posterPath ?? null,
});

/** New post form, also the edit form at /ngo/post/:id/edit. No home venue option (S2); staff checkbox locked for children/seniors (S3); partner required for blood camps (S4). */
export default function NewPost() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { id: editId } = useParams();
  const editing = usePost(editId);
  const { profile } = useAuth();
  const ngo = useMyNgo();
  const requests = useNgoRequests(profile.ngoId);
  const requestId = params.get('request');
  const request = requests.data.find((r) => r.id === requestId);
  const sat = useMemo(() => istDate(timeWindows(new Date()).satMorning.start), []);
  const [f, setF] = useState(null);
  const form = f ?? (editing.data ? fromPost(editing.data) : {
    type: TYPE_FOR_CATEGORY[request?.category] ?? 'cleanup_drive', titleEn: '', titleKn: '', description: request?.description ?? '',
    audience: request?.category === 'eldercare' ? 'seniors' : 'public', staffPresent: request?.category === 'eldercare',
    venueType: 'public_place', venueName: '', address: '', area: request?.area ?? profile.homeArea ?? 'jayanagar',
    date: sat, start: '07:00', end: '10:00', slots: 20, shifts: false, perSlot: 5, skills: [], languages: ['en', 'kn'], partnerBloodCentre: '', safetyChecklist: [], posterPath: null,
  });
  const set = (patch) => setF({ ...form, ...patch, ...(('type' in patch && patch.type !== form.type) || ('titleEn' in patch && patch.titleEn !== form.titleEn) ? { posterPath: null } : {}) }); // art is only for the type + title it was made for
  const toggle = (key, v) => set({ [key]: form[key].includes(v) ? form[key].filter((x) => x !== v) : [...form[key], v] });
  const staffLocked = ['children', 'seniors'].includes(form.audience);
  const [create, createState] = useCall('createPost');
  const [update, updateState] = useCall('updatePost');
  const [makePoster, posterState] = useCall('generatePoster');
  const [posterFailed, setPosterFailed] = useState(false);
  const createPoster = async () => {
    setPosterFailed(false);
    const res = await makePoster({ type: form.type, audience: form.audience, title: { en: form.titleEn }, description: { en: form.description } });
    if (!res) return;
    if (res.posterPath) setF((prev) => ({ ...(prev ?? form), posterPath: res.posterPath }));
    else setPosterFailed(true);
  };
  const [draft, draftState] = useCall('draftPost');
  const [aiText, setAiText] = useState('');
  const [guessed, setGuessed] = useState(null); // fields the AI filled that weren't in the sentence (D-036); null = not filled yet
  const fillFromText = async () => {
    const res = await draft({ text: aiText });
    if (!res?.fields) return;
    const { guessed: g = [], ...fields } = res.fields;
    setF((prev) => ({ ...(prev ?? form), ...fields, posterPath: null }));
    setGuessed(g);
  };
  const fieldLabel = (k) => t(FIELD_LABEL[k] ?? `newPost.${k}`);
  const { pending, error } = editId ? updateState : createState;
  const isDraft = !editId || editing.data?.status === 'draft';
  const verified = ngo.data?.status === 'verified';

  const payload = {
    type: form.type, title: { en: form.titleEn, ...(form.titleKn ? { kn: form.titleKn } : {}) }, description: { en: form.description, ...(form.descriptionKn ? { kn: form.descriptionKn } : {}) },
    audience: form.audience, staffPresent: staffLocked || form.staffPresent, venueType: form.venueType, venueName: form.venueName,
    address: form.address, area: form.area, startAt: `${form.date}T${form.start}:00+05:30`, endAt: `${form.date}T${form.end}:00+05:30`,
    slots: Number(form.slots), staffing: form.shifts ? { mode: 'shifts', perSlot: Number(form.perSlot) } : { mode: 'full' }, skills: form.skills, languages: form.languages, partnerBloodCentre: form.partnerBloodCentre,
    safetyChecklist: form.safetyChecklist, posterPath: form.posterPath ?? null, ...(!editId && request?.status === 'received' ? { requestId } : {}),
  };
  const local = validatePost(payload, { status: 'verified' });
  const missing = missingForPublish(payload); // D-035: publishing needs every field; drafts don't
  const stillEmpty = [...missing, ...(form.type === 'blood_camp' && !form.partnerBloodCentre.trim() ? ['partnerBloodCentre'] : [])];
  const [touched, setTouched] = useState(false);
  const fieldErr = (name) => touched && (local.fieldErrors.includes(name) || missing.includes(name) || error?.fields?.includes(name)) && t(`newPost.err.${name}`);

  const submit = async (saveAsDraft) => {
    setTouched(true);
    if (local.fieldErrors.length || (!saveAsDraft && (local.invariantErrors.length || missing.length))) return;
    const res = editId ? await update({ postId: editId, changes: payload, saveAsDraft }) : await create({ ...payload, saveAsDraft });
    if (res) navigate('/ngo', { state: { created: res.status } });
  };

  if (editing.loading) return <PageShell back="/ngo"><Spinner /></PageShell>;
  return (
    <PageShell title={t(editId ? 'newPost.editTitle' : 'newPost.title')} back="/ngo">
      {!verified && <Notice className="mb-4">{t('newPost.unverified')}</Notice>}
      {request && <Notice className="mb-4">{t('newPost.fromRequest', { description: request.description })}</Notice>}
      {!editId && (
        <section className="mb-6 flex flex-col gap-3 rounded-2xl border border-line bg-card p-4">
          <Field label={t('newPost.ai.label')} htmlFor="np-ai" hint={t('newPost.ai.hint')}>
            <textarea id="np-ai" className="input min-h-20 py-3" maxLength={1000} value={aiText} onChange={(e) => setAiText(e.target.value)} />
          </Field>
          <button type="button" className="btn-secondary" disabled={draftState.pending || !aiText.trim()} onClick={fillFromText}>
            <Sparkles className="h-4 w-4" aria-hidden="true" />{draftState.pending ? t('common.wait') : t('newPost.ai.fill')}
          </button>
          <div aria-live="polite">
            {guessed && <Notice tone="success">{t('newPost.ai.filled')}</Notice>}
            {guessed?.length > 0 && <Notice className="mt-2">{t('newPost.ai.guessed', { fields: guessed.map(fieldLabel).join(', ') })}</Notice>}
            {guessed && stillEmpty.length > 0 && <Notice tone="error" className="mt-2">{t('newPost.ai.stillEmpty', { fields: stillEmpty.map(fieldLabel).join(', ') })}</Notice>}
            <ErrorNotice error={draftState.error} />
          </div>
        </section>
      )}
      <form className="flex flex-col gap-6" noValidate onSubmit={(e) => { e.preventDefault(); submit(false); }}>
        <fieldset>
          <legend className="label">{t('newPost.type')}</legend>
          <div role="radiogroup" className="grid grid-cols-2 gap-2">
            {POST_TYPES.map((pt) => {
              const { Icon } = TYPE_STYLE[pt];
              return (
                <button key={pt} type="button" role="radio" aria-checked={form.type === pt} onClick={() => set({ type: pt })}
                  className={`flex min-h-20 cursor-pointer flex-col items-start gap-1 rounded-2xl border-2 p-3 text-left font-bold transition-colors ${form.type === pt ? 'border-blue bg-blue-50 text-navy' : 'border-line bg-white text-ink hover:bg-card'}`}>
                  <Icon className="h-5 w-5 text-blue" aria-hidden="true" />{t(`postType.${pt}`)}
                </button>
              );
            })}
          </div>
        </fieldset>
        <Field label={t('newPost.titleEn')} htmlFor="np-title" error={fieldErr('title')}>
          <input id="np-title" className="input" maxLength={80} value={form.titleEn} onChange={(e) => set({ titleEn: e.target.value })} />
        </Field>
        <Field label={t('newPost.titleKn')} htmlFor="np-title-kn" error={fieldErr('titleKn')}>
          <input id="np-title-kn" lang="kn" className="input" maxLength={80} value={form.titleKn} onChange={(e) => set({ titleKn: e.target.value })} />
        </Field>
        <Field label={t('newPost.description')} htmlFor="np-desc" hint={t('newPost.descriptionHint')} error={fieldErr('description')}>
          <textarea id="np-desc" className="input min-h-24 py-3" maxLength={500} value={form.description} onChange={(e) => set({ description: e.target.value })} />
        </Field>
        <Field label={t('newPost.descriptionKn')} htmlFor="np-desc-kn" error={fieldErr('descriptionKn')}>
          <textarea id="np-desc-kn" lang="kn" className="input min-h-24 py-3" maxLength={500} value={form.descriptionKn} onChange={(e) => set({ descriptionKn: e.target.value })} />
        </Field>
        <Field label={t('newPost.audience')} htmlFor="np-aud">
          <select id="np-aud" className="input" value={form.audience} onChange={(e) => set({ audience: e.target.value })}>
            {AUDIENCES.map((a) => <option key={a} value={a}>{t(`audience.${a}`)}</option>)}
          </select>
        </Field>
        <label className={`flex min-h-12 items-center gap-3 rounded-xl border px-4 ${staffLocked ? 'border-green bg-green-50' : 'border-line'}`}>
          <input type="checkbox" className="h-5 w-5" checked={staffLocked || form.staffPresent} disabled={staffLocked} onChange={(e) => set({ staffPresent: e.target.checked })} />
          <span className="flex-1 font-bold">{t('newPost.staffPresent')}</span>
          {staffLocked && <span className="flex items-center gap-1 text-xs font-bold text-green-700"><Lock className="h-3.5 w-3.5" aria-hidden="true" />{t('newPost.required')}</span>}
        </label>
        <fieldset>
          <legend className="label">{t('newPost.venueType')}</legend>
          <div role="radiogroup" className="flex flex-col gap-2">
            {VENUE_TYPES.map((v) => <button key={v} type="button" role="radio" aria-checked={form.venueType === v} className="chip justify-start" onClick={() => set({ venueType: v })}>{t(`venue.${v}`)}</button>)}
          </div>
          <p className="mt-1 text-sm text-muted">{t('newPost.groupOnly')}</p>
        </fieldset>
        <Field label={t('newPost.venueName')} htmlFor="np-venue" error={fieldErr('venueName')}>
          <input id="np-venue" className="input" maxLength={80} value={form.venueName} onChange={(e) => set({ venueName: e.target.value })} />
        </Field>
        <Field label={t('newPost.address')} htmlFor="np-addr" hint={t('newPost.addressHint')} error={fieldErr('address')}>
          <input id="np-addr" className="input" maxLength={120} value={form.address} onChange={(e) => set({ address: e.target.value })} />
        </Field>
        <Field label={t('common.area')} htmlFor="np-area">
          <select id="np-area" className="input" value={form.area} onChange={(e) => set({ area: e.target.value })}>
            {Object.keys(AREAS).map((id) => <option key={id} value={id}>{areaName(id, i18n.language)}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label={t('newPost.date')} htmlFor="np-date" error={fieldErr('time')}><input id="np-date" type="date" className="input" value={form.date} onChange={(e) => set({ date: e.target.value })} /></Field>
          <Field label={t('newPost.start')} htmlFor="np-start"><input id="np-start" type="time" className="input" value={form.start} onChange={(e) => set({ start: e.target.value })} /></Field>
          <Field label={t('newPost.end')} htmlFor="np-end"><input id="np-end" type="time" className="input" value={form.end} onChange={(e) => set({ end: e.target.value })} /></Field>
        </div>
        <Field label={t('newPost.slots')} htmlFor="np-slots" hint={t('newPost.slotsHint')} error={fieldErr('slots')}>
          <input id="np-slots" type="number" min={2} max={200} className="input" value={form.slots} onChange={(e) => set({ slots: e.target.value })} />
        </Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" className="h-5 w-5" checked={form.shifts} onChange={(e) => set({ shifts: e.target.checked })} />
          <span className="flex-1 font-bold">{t('newPost.shifts')}</span>
        </label>
        {form.shifts && (
          <Field label={t('newPost.perSlot')} htmlFor="np-perslot" hint={t('newPost.perSlotHint')} error={fieldErr('staffing')}>
            <input id="np-perslot" type="number" min={1} max={Number(form.slots) || 1} className="input" value={form.perSlot} onChange={(e) => set({ perSlot: e.target.value })} />
          </Field>
        )}
        {form.type === 'blood_camp' && (
          <Field label={t('newPost.partner')} htmlFor="np-partner" hint={t('newPost.partnerHint')}>
            <input id="np-partner" className="input" maxLength={80} value={form.partnerBloodCentre} onChange={(e) => set({ partnerBloodCentre: e.target.value })} required />
          </Field>
        )}
        <fieldset><legend className="label">{t('newPost.safety')}</legend>
          <div className="flex flex-wrap gap-2">{SAFETY_ITEMS.map((s) => <ToggleChip key={s} pressed={form.safetyChecklist.includes(s)} onClick={() => toggle('safetyChecklist', s)}>{t(`safety.${s}`)}</ToggleChip>)}</div>
          {fieldErr('safetyChecklist') && <p className="mt-1 text-sm font-bold text-danger" role="alert">{fieldErr('safetyChecklist')}</p>}
        </fieldset>
        <fieldset><legend className="label">{t('newPost.skills')}</legend>
          <div className="flex flex-wrap gap-2">{SKILLS.map((s) => <ToggleChip key={s} pressed={form.skills.includes(s)} onClick={() => toggle('skills', s)}>{t(`skill.${s}`)}</ToggleChip>)}</div>
          {fieldErr('skills') && <p className="mt-1 text-sm font-bold text-danger" role="alert">{fieldErr('skills')}</p>}
        </fieldset>
        <fieldset><legend className="label">{t('newPost.languages')}</legend>
          <div className="flex flex-wrap gap-2">{LANGUAGES.map((l) => <ToggleChip key={l} pressed={form.languages.includes(l)} onClick={() => toggle('languages', l)}>{t(`language.${l}`)}</ToggleChip>)}</div>
          {fieldErr('languages') && <p className="mt-1 text-sm font-bold text-danger" role="alert">{fieldErr('languages')}</p>}
        </fieldset>
        <fieldset className="flex flex-col gap-3">
          <legend className="label">{t('newPost.poster.label')}</legend>
          <p className="text-sm text-muted">{t('newPost.poster.hint')}</p>
          {form.posterPath && (
            <Poster path={form.posterPath} title={form.titleEn} place={`${form.venueName || t('newPost.venueName')}, ${areaName(form.area, i18n.language)}`}
              when={Number.isNaN(Date.parse(`${form.date}T${form.start}:00+05:30`)) ? '' : formatWhen(new Date(`${form.date}T${form.start}:00+05:30`), new Date(`${form.date}T${form.end}:00+05:30`), i18n.language)} ngoName={ngo.data?.name} />
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button type="button" className="btn-secondary flex-1" disabled={posterState.pending || !form.titleEn.trim()} onClick={createPoster}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />{posterState.pending ? t('newPost.poster.making') : t(form.posterPath ? 'newPost.poster.again' : 'newPost.poster.create')}
            </button>
            {form.posterPath && <button type="button" className="btn-secondary flex-1" onClick={() => set({ posterPath: null })}>{t('newPost.poster.remove')}</button>}
          </div>
          <div aria-live="polite">
            {posterFailed && <Notice>{t('newPost.poster.failed')}</Notice>}
            <ErrorNotice error={posterState.error} />
          </div>
        </fieldset>
        {touched && local.invariantErrors.filter((c) => c !== 'NGO_NOT_VERIFIED').map((c) => <Notice key={c} tone="error">{t(`error.${c}`)}</Notice>)}
        <ErrorNotice error={error} />
        <div className="flex flex-col gap-3 sm:flex-row">
          {verified && <button className="btn-primary flex-1" disabled={pending}>{pending ? t('common.wait') : t(isDraft ? 'newPost.publish' : 'newPost.saveChanges')}</button>}
          {isDraft && <button type="button" className="btn-secondary flex-1" disabled={pending} onClick={() => submit(true)}>{t('newPost.saveDraft')}</button>}
        </div>
      </form>
    </PageShell>
  );
}
