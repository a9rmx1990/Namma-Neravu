import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Copy, CirclePlus, MapPin } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { Spinner, EmptyState, Field, Notice, ErrorNotice, SampleTag } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useNgoRequests } from '../../hooks/useFirestore.js';
import { useCall } from '../../hooks/useCall.js';
import { AREAS } from '../../../functions/src/lib/areas.js';
import { REQUEST_CATEGORIES } from '../../../functions/src/lib/validation.js';

const ORDER = ['received', 'posted', 'volunteers_found', 'done', 'closed'];

export default function Requests() {
  const { t, i18n } = useTranslation();
  const { profile } = useAuth();
  const requests = useNgoRequests(profile.ngoId);
  const [create, { pending, error }] = useCall('createRequest');
  const [form, setForm] = useState({ category: 'cleanup', area: profile.homeArea ?? 'jayanagar', description: '' });
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(null);
  const link = (token) => `${window.location.origin}/track/${token}`;
  const copy = async (token) => {
    await navigator.clipboard?.writeText(link(token));
    setCopied(token);
  };
  const submit = async (e) => {
    e.preventDefault();
    const res = await create(form);
    if (res) {
      setCreated(res);
      setForm((f) => ({ ...f, description: '' }));
    }
  };
  const sorted = [...requests.data].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status) || b.updatedAt - a.updatedAt);
  return (
    <PageShell title={t('requests.title')}>
      {requests.loading ? <Spinner /> : sorted.length === 0 ? <EmptyState title={t('requests.empty')} /> : (
        <ul className="mb-8 flex flex-col gap-3">
          {sorted.map((r) => (
            <li key={r.id} className="card flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-navy">{t(`track.status.${r.status}`)}</span>
                <span className="text-sm text-muted">{t(`category.${r.category}`)}</span>
                {r.sample && <SampleTag />}
              </div>
              <p className="font-bold text-navy">{r.description}</p>
              <p className="flex items-center gap-1 text-sm text-muted"><MapPin className="h-4 w-4" aria-hidden="true" />{areaName(r.area, i18n.language)}</p>
              <div className="flex flex-wrap gap-2">
                {r.status === 'received' && <Link to={`/ngo/new-post?request=${r.id}`} className="btn-primary text-sm"><CirclePlus className="h-4 w-4" aria-hidden="true" />{t('requests.createPost')}</Link>}
                <button type="button" className="btn-secondary text-sm" onClick={() => copy(r.trackingToken)}><Copy className="h-4 w-4" aria-hidden="true" />{copied === r.trackingToken ? t('requests.copied') : t('requests.copyLink')}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="card flex flex-col gap-4" noValidate>
        <h2 className="font-sans text-lg font-bold">{t('requests.new')}</h2>
        <Field label={t('requests.category')} htmlFor="rq-cat">
          <select id="rq-cat" className="input" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {REQUEST_CATEGORIES.map((c) => <option key={c} value={c}>{t(`category.${c}`)}</option>)}
          </select>
        </Field>
        <Field label={t('common.area')} htmlFor="rq-area">
          <select id="rq-area" className="input" value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })}>
            {Object.keys(AREAS).map((id) => <option key={id} value={id}>{areaName(id, i18n.language)}</option>)}
          </select>
        </Field>
        <Field label={t('requests.description')} htmlFor="rq-desc" hint={t('requests.descriptionHint')}>
          <textarea id="rq-desc" className="input min-h-24 py-3" maxLength={300} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <ErrorNotice error={error} />
        {created && <Notice tone="success">{t('requests.created')} <span className="break-all font-normal">{window.location.origin}{created.trackingUrl}</span></Notice>}
        <button className="btn-primary" disabled={pending || !form.description.trim()}>{pending ? t('common.wait') : t('requests.submit')}</button>
      </form>
    </PageShell>
  );
}
