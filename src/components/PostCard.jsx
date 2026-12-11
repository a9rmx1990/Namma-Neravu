import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Leaf, Droplet, Megaphone, Users, MapPin, Clock, Building2, Languages, Footprints, Clock3, Sparkles } from 'lucide-react';
import { VerifiedBadge, SampleTag } from './ui.jsx';
import { formatWhen, formatTime } from '../lib/format.js';
import { AREAS } from '../../functions/src/lib/areas.js';

export const TYPE_STYLE = {
  cleanup_drive: { Icon: Leaf, cls: 'bg-green-50 text-green-700' },
  blood_camp: { Icon: Droplet, cls: 'bg-danger-50 text-danger' },
  awareness_campaign: { Icon: Megaphone, cls: 'bg-orange-50 text-navy' },
  group_session: { Icon: Users, cls: 'bg-blue-50 text-navy' },
};

/** Localised text from a `{ en, kn? }` field. */
export function useLocal() {
  const { i18n } = useTranslation();
  return (txt) => (i18n.language === 'kn' && txt?.kn) || txt?.en || '';
}

export function areaName(areaId, lang) {
  const a = AREAS[areaId];
  return a ? (lang === 'kn' ? a.name.kn : a.name.en) : areaId;
}

export function TypeBadge({ type }) {
  const { t } = useTranslation();
  const { Icon, cls } = TYPE_STYLE[type] ?? TYPE_STYLE.group_session;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${cls}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {t(`postType.${type}`)}
    </span>
  );
}

/** Live slots left with a progress bar; aria-live so screen readers hear changes. */
export function SlotCounter({ slots, slotsTaken }) {
  const { t } = useTranslation();
  const left = Math.max(0, slots - slotsTaken);
  const pct = Math.min(100, Math.round((slotsTaken / slots) * 100));
  return (
    <div className="flex min-w-28 flex-col gap-1">
      <span aria-live="polite" className={`text-sm font-bold ${left === 0 ? 'text-danger' : left <= 3 ? 'text-navy' : 'text-green-700'}`}>
        {left === 0 ? t('post.full') : t('post.slotsLeft', { count: left })}
      </span>
      <span className="h-1.5 w-full overflow-hidden rounded-full bg-card" aria-hidden="true">
        <span className={`block h-full rounded-full ${left <= 3 ? 'bg-orange' : 'bg-green'}`} style={{ width: `${pct}%` }} />
      </span>
    </div>
  );
}

const REASON_ICON = {
  'match.reason.sameArea': MapPin, 'match.reason.nearby': MapPin, 'match.reason.fitsTime': Clock,
  'match.reason.skills': Sparkles, 'match.reason.language': Languages, 'match.reason.fewSlots': Footprints, 'match.reason.startsSoon': Clock3,
};

export function ReasonChip({ reason }) {
  const { t, i18n } = useTranslation();
  const Icon = REASON_ICON[reason.key] ?? Sparkles;
  const p = reason.params ?? {};
  const params = {
    ...p,
    area: p.area && areaName(p.area, i18n.language),
    skills: p.skills?.map((s) => t(`skill.${s}`)).join(', '),
    language: p.language && t(`language.${p.language}`),
    time: p.time && formatTime(p.time, i18n.language),
  };
  return (
    <li className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-bold text-navy">
      <Icon className="h-3.5 w-3.5 text-blue" aria-hidden="true" />
      {t(reason.key, params)}
    </li>
  );
}

/** Post summary card linking to the detail page. `reasons` adds match chips; `action` renders under the card body. */
export default function PostCard({ post, distanceKm, reasons, rank, action }) {
  const { t, i18n } = useTranslation();
  const local = useLocal();
  return (
    <article className="card flex flex-col gap-3 transition-shadow hover:shadow-md">
      <div className="flex flex-wrap items-center gap-2">
        {rank && <span className="flex h-7 w-7 items-center justify-center rounded-full bg-orange font-bold text-navy" aria-label={t('freeNow.rank', { rank })}>{rank}</span>}
        <TypeBadge type={post.type} />
        {post.sample && <SampleTag />}
      </div>
      <Link to={`/post/${post.id}`} className="group">
        <h2 className="text-xl font-bold leading-snug group-hover:underline">{local(post.title)}</h2>
      </Link>
      <div className="flex flex-col gap-1.5 text-sm text-muted">
        <span className="flex flex-wrap items-center gap-1.5"><Building2 className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="text-ink">{post.ngoName}</span><VerifiedBadge /></span>
        <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 shrink-0" aria-hidden="true" />{formatWhen(post.startAt, post.endAt, i18n.language)}</span>
        <span className="flex items-center gap-1.5">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          {post.venueName} · {areaName(post.area, i18n.language)}
          {distanceKm != null && <span>· {t('common.km', { km: distanceKm.toFixed(1) })}</span>}
        </span>
      </div>
      {reasons?.length > 0 && (
        <ul aria-label={t('freeNow.why')} className="flex flex-wrap gap-1.5">
          {reasons.slice(0, 3).map((r) => <ReasonChip key={r.key} reason={r} />)}
        </ul>
      )}
      <div className="flex items-end justify-between gap-3">
        <SlotCounter slots={post.slots} slotsTaken={post.slotsTaken} />
        {action}
      </div>
    </article>
  );
}
