import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LogOut } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { Spinner, EmptyState, ErrorNotice, SampleTag } from '../../components/ui.jsx';
import { useAuth } from '../../hooks/useAuth.jsx';
import { usePendingNgos, getNgoPrivate } from '../../hooks/useFirestore.js';
import { useCall } from '../../hooks/useCall.js';
import { PAN_RE } from '../../../functions/src/lib/validation.js';

function NgoRow({ ngo }) {
  const { t, i18n } = useTranslation();
  const [details, setDetails] = useState(null);
  const [note, setNote] = useState('');
  const [verify, { pending, error }] = useCall('verifyNgo');
  useEffect(() => { getNgoPrivate(ngo.id).then(setDetails); }, [ngo.id]);
  return (
    <li className="card flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2"><h2 className="font-sans text-lg font-bold">{ngo.name}</h2>{ngo.sample && <SampleTag />}</div>
      <p className="text-sm text-muted">{ngo.address} · {areaName(ngo.area, i18n.language)}</p>
      {details && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="font-bold">PAN</dt><dd>{details.pan} {PAN_RE.test(details.pan) ? `✓ ${t('admin.panOk')}` : `✗ ${t('admin.panBad')}`}</dd>
          <dt className="font-bold">Darpan</dt><dd>{details.darpanId}</dd>
        </dl>
      )}
      <label htmlFor={`note-${ngo.id}`} className="label">{t('admin.note')}</label>
      <input id={`note-${ngo.id}`} className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      <ErrorNotice error={error} />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-success" disabled={pending} onClick={() => verify({ ngoId: ngo.id, decision: 'verified', note })}>{t('admin.approve')}</button>
        <button type="button" className="btn-danger" disabled={pending} onClick={() => verify({ ngoId: ngo.id, decision: 'rejected', note })}>{t('admin.reject')}</button>
      </div>
    </li>
  );
}

export default function NgoReview() {
  const { t } = useTranslation();
  const { signOut } = useAuth();
  const ngos = usePendingNgos();
  return (
    <PageShell title={t('admin.title')} actions={<button type="button" className="btn-secondary" onClick={signOut} aria-label={t('profile.signOut')}><LogOut className="h-5 w-5" aria-hidden="true" /></button>}>
      {ngos.loading ? <Spinner /> : ngos.data.length === 0 ? <EmptyState title={t('admin.empty')} /> : (
        <ul className="flex flex-col gap-4">{ngos.data.map((n) => <NgoRow key={n.id} ngo={n} />)}</ul>
      )}
    </PageShell>
  );
}
