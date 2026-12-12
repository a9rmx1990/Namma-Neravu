import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus, Users } from 'lucide-react';
import Dialog from '../../components/Dialog.jsx';
import { useLocal } from '../../components/PostCard.jsx';
import { ErrorNotice } from '../../components/ui.jsx';
import { useCall } from '../../hooks/useCall.js';
import { allocate, staffingOf } from '../../../functions/src/lib/staffing.js';

const MAX = 200;

/**
 * Change how many volunteers an activity needs (updateCapacity). Previews, with the same allocate() the server runs,
 * how many waitlisted volunteers would get a place. `claims` = this post's claims.
 */
export default function CapacityDialog({ post, claims, onClose }) {
  const { t } = useTranslation();
  const local = useLocal();
  const [value, setValue] = useState(post.slots);
  const [save, { pending, error }] = useCall('updateCapacity');
  const now = allocate(post, claims);
  const shifts = staffingOf(post).mode === 'shifts';
  const min = Math.max(2, shifts ? staffingOf(post).perSlot : now.allocated); // server: S2, per-slot need, never more people than needed
  const n = Number(value);
  const valid = Number.isInteger(n) && n >= min && n <= MAX;
  const promoted = valid ? allocate({ ...post, slots: n }, claims).promote.length : 0;
  const submit = async (e) => {
    e.preventDefault();
    if (await save({ postId: post.id, slots: n })) onClose();
  };
  const step = (d) => setValue(Math.min(MAX, Math.max(min, (valid ? n : post.slots) + d)));

  return (
    <Dialog open onClose={onClose} title={t('capacity.title')}>
      <form className="flex flex-col gap-5" onSubmit={submit} noValidate>
        <div className="flex items-start gap-3 rounded-2xl bg-card p-4">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-blue" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-bold text-navy">{local(post.title)}</p>
            <p className="text-sm text-muted">{t('capacity.now', { requested: post.slots, allocated: now.allocated, waitlisted: now.waitlist.length })}</p>
          </div>
        </div>

        <div className="flex flex-col items-center gap-2">
          <label htmlFor="cap-value" className="label">{t('capacity.label')}</label>
          <div className="flex items-center gap-3">
            <button type="button" className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-white text-navy hover:bg-card disabled:opacity-40"
              onClick={() => step(-1)} disabled={valid && n <= min} aria-label={t('capacity.decrease')}><Minus className="h-5 w-5" aria-hidden="true" /></button>
            <input id="cap-value" type="number" inputMode="numeric" min={min} max={MAX} value={value} onChange={(e) => setValue(e.target.value)}
              aria-describedby="cap-help" aria-invalid={!valid}
              className="h-16 w-28 rounded-2xl border-2 border-line bg-white text-center font-display text-3xl font-bold text-navy focus:border-blue" />
            <button type="button" className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-white text-navy hover:bg-card disabled:opacity-40"
              onClick={() => step(1)} disabled={valid && n >= MAX} aria-label={t('capacity.increase')}><Plus className="h-5 w-5" aria-hidden="true" /></button>
          </div>
          <p id="cap-help" aria-live="polite" className={`text-center text-sm ${valid ? 'text-muted' : 'font-bold text-danger'}`}>
            {!valid ? t('capacity.range', { min, max: MAX })
              : promoted > 0 ? t('capacity.promote', { count: promoted })
              : n !== post.slots ? t('capacity.noPromote')
              : t('capacity.min', { min })}
          </p>
        </div>

        <ErrorNotice error={error} />
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn-primary" disabled={pending || !valid || n === post.slots}>{pending ? t('common.wait') : t('capacity.save')}</button>
        </div>
      </form>
    </Dialog>
  );
}
