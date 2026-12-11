import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QrCode, ClipboardCheck, CirclePlus, Inbox, Hourglass } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import { TypeBadge, SlotCounter, useLocal } from '../../components/PostCard.jsx';
import { Spinner, EmptyState, VerifiedBadge, Notice, SampleTag } from '../../components/ui.jsx';
import { useNgoPosts } from '../../hooks/useFirestore.js';
import { formatWhen } from '../../lib/format.js';
import { useMyNgo } from './useMyNgo.js';

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const local = useLocal();
  const ngo = useMyNgo();
  const posts = useNgoPosts(ngo.data?.id);
  if (ngo.loading) return <PageShell><Spinner /></PageShell>;
  const open = posts.data.filter((p) => ['published', 'full', 'draft'].includes(p.status));
  return (
    <PageShell title={t('ngo.dashboard')}>
      <div className="card mb-5 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2"><h2 className="font-sans text-lg font-bold">{ngo.data?.name}</h2>{ngo.data?.status === 'verified' && <VerifiedBadge />}{ngo.data?.sample && <SampleTag />}</div>
        {ngo.data?.status === 'pending' && <Notice><Hourglass className="mr-1 inline h-4 w-4" aria-hidden="true" />{t('ngo.pendingNotice')}</Notice>}
        {ngo.data?.status === 'rejected' && <Notice tone="error">{t('ngo.rejectedNotice')}</Notice>}
      </div>
      <div className="mb-6 grid grid-cols-2 gap-3">
        <Link to="/ngo/new-post" className="btn-accent"><CirclePlus className="h-5 w-5" aria-hidden="true" />{t('nav.newPost')}</Link>
        <Link to="/ngo/requests" className="btn-secondary"><Inbox className="h-5 w-5" aria-hidden="true" />{t('nav.requests')}</Link>
      </div>
      <h2 className="mb-3 text-xl font-bold">{t('ngo.activities')}</h2>
      {posts.loading ? <Spinner /> : open.length === 0 ? <EmptyState title={t('ngo.noActivities')} /> : (
        <ul className="flex flex-col gap-3">
          {open.map((p) => (
            <li key={p.id} className="card flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2"><TypeBadge type={p.type} /><span className="rounded-full bg-card px-2 py-0.5 text-xs font-bold text-navy">{t(`postStatus.${p.status}`)}</span></div>
              <Link to={`/post/${p.id}`} className="font-display text-lg font-bold text-navy hover:underline">{local(p.title)}</Link>
              <span className="text-sm text-muted">{formatWhen(p.startAt, p.endAt, i18n.language)}</span>
              <SlotCounter slots={p.slots} slotsTaken={p.slotsTaken} />
              {p.status !== 'draft' && (
                <div className="grid grid-cols-2 gap-2">
                  <Link to={`/ngo/post/${p.id}/qr`} className="btn-secondary text-sm"><QrCode className="h-4 w-4" aria-hidden="true" />{t('ngo.showQr')}</Link>
                  <Link to={`/ngo/post/${p.id}/attendance`} className="btn-secondary text-sm"><ClipboardCheck className="h-4 w-4" aria-hidden="true" />{t('ngo.attendance')}</Link>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  );
}
