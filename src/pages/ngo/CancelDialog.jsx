import { useTranslation } from 'react-i18next';
import { TriangleAlert } from 'lucide-react';
import Dialog from '../../components/Dialog.jsx';
import { useLocal } from '../../components/PostCard.jsx';
import { ErrorNotice } from '../../components/ui.jsx';
import { useCall } from '../../hooks/useCall.js';
import { formatWhen } from '../../lib/format.js';

/** Confirm cancelling an activity (cancelPost). Says who will be told; booked and waitlisted volunteers get no penalty. */
export default function CancelDialog({ post, claims, onClose }) {
  const { t, i18n } = useTranslation();
  const local = useLocal();
  const [cancel, { pending, error }] = useCall('cancelPost');
  const booked = claims.filter((c) => c.status === 'booked').length;
  const waitlisted = claims.filter((c) => c.status === 'waitlisted').length;
  const confirm = async () => {
    if (await cancel({ postId: post.id })) onClose();
  };
  return (
    <Dialog open onClose={onClose} title={t('cancelPost.title')}>
      <div className="flex flex-col gap-5">
        <div className="rounded-2xl bg-card p-4">
          <p className="font-bold text-navy">{local(post.title)}</p>
          <p className="text-sm text-muted">{formatWhen(post.startAt, post.endAt, i18n.language)}</p>
        </div>
        <div className="flex items-start gap-3 rounded-2xl border border-danger bg-danger-50 p-4 text-ink">
          <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
          <div className="flex flex-col gap-1 text-sm">
            <p className="font-bold">{booked + waitlisted > 0 ? t('cancelPost.told', { booked, waitlisted }) : t('cancelPost.nobody')}</p>
            <p>{t('cancelPost.noPenalty')}</p>
            {post.requestId && <p>{t('cancelPost.request')}</p>}
            <p className="font-bold">{t('cancelPost.final')}</p>
          </div>
        </div>
        <ErrorNotice error={error} />
        <div className="grid grid-cols-2 gap-3">
          <button type="button" className="btn-secondary" onClick={onClose}>{t('cancelPost.keep')}</button>
          <button type="button" className="btn bg-danger text-white hover:brightness-110" disabled={pending} onClick={confirm}>{pending ? t('common.wait') : t('cancelPost.confirm')}</button>
        </div>
      </div>
    </Dialog>
  );
}
