import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Bell, X } from 'lucide-react';
import { useLocal, areaName } from './PostCard.jsx';
import { formatDay, formatTime } from '../lib/format.js';

const toDate = (v) => (v?.toDate ? v.toDate() : v);

/** In-app notifications (AGENTS R7). Presentational: PageShell passes unread items and a dismiss handler. */
export default function NotificationBanner({ items, onDismiss, pending }) {
  const { t, i18n } = useTranslation();
  const local = useLocal();
  if (!items?.length) return null;
  const text = ({ kind, params: p = {} }) => t(`notify.${kind}`, {
    type: p.type && t(`postType.${p.type}`),
    area: p.area && areaName(p.area, i18n.language),
    title: local(p.title),
    time: p.startAt && formatTime(toDate(p.startAt), i18n.language),
    day: p.startAt && formatDay(toDate(p.startAt), i18n.language),
    note: p.note,
  });
  return (
    <section aria-label={t('notify.label')} className="mb-4 rounded-2xl border border-line bg-blue-50 p-3" aria-live="polite">
      <div className="flex items-start gap-2">
        <Bell className="mt-3 h-5 w-5 shrink-0 text-blue" aria-hidden="true" />
        <ul className="min-w-0 flex-1">
          {items.slice(0, 3).map((n) => (
            <li key={n.id}>
              {n.params?.postId
                ? <Link to={`/post/${n.params.postId}`} className="flex min-h-11 items-center font-bold text-navy underline">{text(n)}</Link>
                : <p className="flex min-h-11 items-center">{text(n)}</p>}
            </li>
          ))}
        </ul>
        <button type="button" onClick={onDismiss} disabled={pending} aria-label={t('notify.dismiss')}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-navy hover:bg-white disabled:opacity-50">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
