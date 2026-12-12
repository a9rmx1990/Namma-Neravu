import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TriangleAlert } from 'lucide-react';
import PageShell from '../../components/PageShell.jsx';
import Dialog from '../../components/Dialog.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { Spinner, EmptyState, ErrorNotice, Notice, SampleTag, Field } from '../../components/ui.jsx';
import { useNgo, useNgoPosts, useNgoClaims, useNgoAudit, getNgoPrivate } from '../../hooks/useFirestore.js';
import { useCall } from '../../hooks/useCall.js';
import { formatDay, formatTime } from '../../lib/format.js';
import { PAN_RE } from '../../../functions/src/lib/validation.js';
import AnalyticsPanel from './AnalyticsPanel.jsx';

// Mirrors NGO_TRANSITIONS in functions/src/ngos.js: which buttons each status offers.
const ACTIONS = { pending: ['verified', 'rejected'], verified: ['suspended'], suspended: ['verified'], rejected: [] };
const NEEDS_REASON = ['rejected', 'suspended'];
const OPEN_POST = ['draft', 'published', 'full'];

/** Approve / reject / suspend / reinstate. Reason required for reject and suspend; sends the status the admin saw. */
function DecisionDialog({ ngo, decision, posts, claims, onClose }) {
  const { t } = useTranslation();
  const [note, setNote] = useState('');
  const [touched, setTouched] = useState(false);
  const [verify, { pending, error }] = useCall('verifyNgo');
  const [seenStatus] = useState(ngo.status); // a live update must not silently change what this dialog decides on
  const action = decision === 'verified' && seenStatus === 'suspended' ? 'reinstate' : decision;
  const missing = NEEDS_REASON.includes(decision) && !note.trim();
  const open = posts.filter((p) => OPEN_POST.includes(p.status));
  const released = claims.filter((c) => open.some((p) => p.id === c.postId) && ['booked', 'waitlisted'].includes(c.status)).length;
  const submit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (missing) return;
    if (await verify({ ngoId: ngo.id, decision, note, expectedStatus: seenStatus })) onClose();
  };
  return (
    <Dialog open onClose={onClose} title={t(`admin.action.${action}.title`, { name: ngo.name })}>
      <form className="flex flex-col gap-4" noValidate onSubmit={submit}>
        <p className="text-sm text-ink">{t(`admin.action.${action}.body`)}</p>
        {decision === 'suspended' && (
          <div className="flex items-start gap-3 rounded-2xl border border-danger bg-danger-50 p-4 text-sm text-ink">
            <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
            <p className="font-bold">{t('admin.suspendEffects', { posts: open.length, volunteers: released })}</p>
          </div>
        )}
        <Field label={NEEDS_REASON.includes(decision) ? t('admin.reasonRequired') : `${t('admin.note')} (${t('common.optional')})`} htmlFor="decision-note"
          hint={t('admin.noteHint')} error={touched && missing ? t('admin.reasonMissing') : null}>
          <textarea id="decision-note" className="input min-h-24 py-3" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
            aria-required={NEEDS_REASON.includes(decision)} />
        </Field>
        <ErrorNotice error={error} />
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('common.cancel')}</button>
          <button className={NEEDS_REASON.includes(decision) ? 'btn bg-danger text-white hover:brightness-110' : 'btn-success'} disabled={pending}>
            {pending ? t('common.wait') : t(`admin.action.${action}.confirm`)}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** One NGO for admins: public + private details, decision actions, decision history, per-NGO charts. */
export default function NgoDetail() {
  const { id } = useParams();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const ngo = useNgo(id);
  const posts = useNgoPosts(id);
  const claims = useNgoClaims(id);
  const audit = useNgoAudit(id);
  const [details, setDetails] = useState(null);
  const [decision, setDecision] = useState(null);
  useEffect(() => { getNgoPrivate(id).then(setDetails, () => setDetails(null)); }, [id, ngo.data?.status]); // reload after a resubmission
  if (ngo.loading) return <PageShell back="/admin/ngos"><Spinner /></PageShell>;
  if (!ngo.data) return <PageShell back="/admin/ngos"><EmptyState title={t('error.NGO_NOT_FOUND')} /></PageShell>;
  const n = ngo.data;
  const when = (d) => `${formatDay(d, lang)} · ${formatTime(d, lang)}`;
  const history = [...audit.data].sort((a, b) => b.at - a.at);
  return (
    <PageShell wide back="/admin/ngos" title={n.name}>
      <div className="flex flex-col gap-6">
        <section className="card flex flex-col gap-3" aria-label={t('admin.details')}>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-card px-3 py-1 text-sm font-bold text-navy">{t(`admin.status.${n.status}`)}</span>
            {n.sample && <SampleTag />}
          </div>
          {n.about?.en && <p className="text-ink">{n.about.en}</p>}
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="font-bold">{t('onboarding.address')}</dt><dd>{n.address} · {areaName(n.area, lang)}</dd>
            {n.createdAt && <><dt className="font-bold">{t('admin.submittedOn')}</dt><dd>{when(n.resubmittedAt ?? n.createdAt)}</dd></>}
            {details && <>
              <dt className="font-bold">PAN</dt><dd>{details.pan} {PAN_RE.test(details.pan) ? `✓ ${t('admin.panOk')}` : `✗ ${t('admin.panBad')}`}</dd>
              <dt className="font-bold">Darpan</dt><dd>{details.darpanId}</dd>
              <dt className="font-bold">{t('admin.documents')}</dt><dd>{details.documents?.length ?? 0}</dd>
            </>}
          </dl>
          {n.reviewNote && <Notice tone={['rejected', 'suspended'].includes(n.status) ? 'error' : 'info'}>{t('admin.reason')}: {n.reviewNote}</Notice>}
          {n.status === 'rejected' && <p className="text-sm text-muted">{t('admin.awaitingResubmit')}</p>}
          {ACTIONS[n.status]?.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:flex">
              {ACTIONS[n.status].map((d) => {
                const action = d === 'verified' && n.status === 'suspended' ? 'reinstate' : d;
                return (
                  <button key={d} type="button" className={NEEDS_REASON.includes(d) ? 'btn bg-danger text-white hover:brightness-110' : 'btn-success'} onClick={() => setDecision(d)}>
                    {t(`admin.action.${action}.button`)}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="history-h" className="flex flex-col gap-2">
          <h2 id="history-h" className="text-xl font-bold">{t('admin.history')}</h2>
          {audit.loading ? <Spinner /> : history.length === 0 ? <p className="text-sm text-muted">{t('admin.noHistory')}</p> : (
            <ol className="flex flex-col gap-2">
              {history.map((e) => (
                <li key={e.id} className="card text-sm">
                  <p className="font-bold text-navy">
                    {e.event === 'ngo_submitted'
                      ? t(e.meta?.resubmitted ? 'admin.event.resubmitted' : 'admin.event.submitted')
                      : t('admin.event.decision', { from: t(`admin.status.${e.meta?.from ?? 'pending'}`), to: t(`admin.status.${e.meta?.decision}`) })}
                  </p>
                  <p className="text-muted">{when(e.at)}</p>
                  {e.meta?.note && <p className="text-ink">{t('admin.reason')}: {e.meta.note}</p>}
                  {e.meta?.postsCancelled > 0 && <p className="text-ink">{t('admin.event.postsCancelled', { count: e.meta.postsCancelled })}</p>}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section aria-labelledby="ngo-charts-h" className="flex flex-col gap-3">
          <h2 id="ngo-charts-h" className="text-xl font-bold">{t('admin.ngoAnalytics')}</h2>
          {posts.loading || claims.loading ? <Spinner /> : <AnalyticsPanel posts={posts.data} claims={claims.data} />}
        </section>
      </div>
      {decision && <DecisionDialog ngo={n} decision={decision} posts={posts.data} claims={claims.data} onClose={() => setDecision(null)} />}
    </PageShell>
  );
}
