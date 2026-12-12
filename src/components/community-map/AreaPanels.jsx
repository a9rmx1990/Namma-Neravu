import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { REQUEST_CATEGORIES } from '../../../functions/src/lib/validation.js';
import { AVAILABILITY_WINDOWS } from '../../../functions/src/lib/communityMap.js';

const TONE = {
  muted: 'border-line bg-card text-muted',
  needLow: 'border-orange bg-orange-50 text-ink',
  needHigh: 'border-orange bg-orange text-ink',
  volLow: 'border-green bg-green-50 text-green-700',
  volHigh: 'border-green-700 bg-green-700 text-white',
  shortage: 'border-orange bg-orange text-ink',
  balanced: 'border-blue bg-blue-50 text-navy',
  capacity: 'border-green bg-green-50 text-green-700',
};

/**
 * What one area shows in the chosen view: `short` for the marker, `long` for lists and screen readers, `tone` for colour
 * (always next to text, never alone), `sort` for ordering.
 */
export function present(row, view, t) {
  const req = row.requests;
  const vol = row.suppressed ? t('community.fewShort') : row.volunteers;
  const reqLong = req === null ? t('community.unknown') : t('community.requests', { count: req });
  const volLong = row.suppressed ? t('community.few') : row.volunteers === null ? t('community.unknown') : t('community.volunteers', { count: row.volunteers });
  if (view === 'needs') return { short: req ?? '–', long: reqLong, tone: TONE[!req ? 'muted' : req >= 3 ? 'needHigh' : 'needLow'], sort: req ?? -1 };
  if (view === 'volunteers') {
    return { short: vol ?? '–', long: volLong, tone: TONE[row.suppressed ? 'volLow' : !row.volunteers ? 'muted' : row.volunteers >= 5 ? 'volHigh' : 'volLow'], sort: row.suppressed ? 1 : row.volunteers ?? -1 };
  }
  const band = row.band ? t(`community.band.${row.band}`) : t('community.band.none');
  return { short: `${req ?? '–'} · ${vol ?? '–'}`, long: `${reqLong} · ${volLong} · ${band}`, tone: TONE[row.band ?? 'muted'], sort: { shortage: 3, balanced: 2, capacity: 1 }[row.band] ?? 0 };
}

/** Legend for the current view: every colour is paired with its meaning in words. */
export function Legend({ view }) {
  const { t } = useTranslation();
  const entries = {
    needs: [['needHigh', 'community.legend.needHigh'], ['needLow', 'community.legend.needLow'], ['muted', 'community.legend.none']],
    volunteers: [['volHigh', 'community.legend.volHigh'], ['volLow', 'community.legend.volLow'], ['muted', 'community.legend.none']],
    demand: [['shortage', 'community.band.shortage'], ['balanced', 'community.band.balanced'], ['capacity', 'community.band.capacity'], ['muted', 'community.band.none']],
  }[view];
  return (
    <ul className="flex flex-wrap gap-2 text-sm" aria-label={t('community.legend.title')}>
      {entries.map(([tone, key]) => <li key={key} className={`rounded-full border px-3 py-1 ${TONE[tone]}`}>{t(key)}</li>)}
    </ul>
  );
}

/** Every area as a button, highest first: the keyboard/screen-reader path, and the whole view when the map can't load. */
export function AreaList({ items, selected, onSelect }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-col gap-2" aria-label={t('community.areas')}>
      {[...items].sort((a, b) => b.sort - a.sort).map((it) => (
        <li key={it.id}>
          <button type="button" aria-pressed={selected === it.id} onClick={() => onSelect(it.id)}
            className={`card flex min-h-11 w-full items-center justify-between gap-3 text-left ${selected === it.id ? 'border-navy' : ''}`}>
            <span className="font-bold text-ink">{it.name}</span>
            <span className={`rounded-full border px-2 py-0.5 text-sm ${it.tone}`}>{it.long}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const Trend = ({ value }) => {
  const { t } = useTranslation();
  return value ? <span className="text-sm text-muted">{t(`community.trend.${value.dir}`, { n: Math.abs(value.delta) })}</span> : null;
};

/** Aggregate details of one area: counts, breakdowns, the indicative label, weekly change. Never source records. */
export function AreaDetails({ row, name, onClose }) {
  const { t } = useTranslation();
  const cats = row.byCategory ? REQUEST_CATEGORIES.filter((c) => row.byCategory[c] > 0) : [];
  return (
    <section aria-labelledby="area-h" className="card flex flex-col gap-3" aria-live="polite">
      <div className="flex items-start justify-between gap-2">
        <h2 id="area-h" className="font-sans text-lg font-bold">{name}</h2>
        <button type="button" className="btn-secondary min-h-11 px-3" onClick={onClose} aria-label={t('community.close')}><X className="h-5 w-5" aria-hidden="true" /></button>
      </div>
      <div>
        <p className="font-bold">{row.requests === null ? t('community.unknown') : t('community.requests', { count: row.requests })} <Trend value={row.requestTrend} /></p>
        {cats.length > 0 && (
          <ul className="mt-1 text-sm text-muted" aria-label={t('community.byCategory')}>
            {cats.map((c) => <li key={c}>{t(`category.${c}`)}: {row.byCategory[c]}</li>)}
          </ul>
        )}
      </div>
      <div>
        <p className="font-bold">
          {row.suppressed ? t('community.few') : row.volunteers === null ? t('community.unknown') : t('community.volunteers', { count: row.volunteers })} <Trend value={row.volunteerTrend} />
        </p>
        {row.byWindow
          ? <ul className="mt-1 text-sm text-muted" aria-label={t('community.byWindow')}>{AVAILABILITY_WINDOWS.map((w) => <li key={w}>{t(`community.window.${w}`)}: {row.byWindow[w]}</li>)}</ul>
          : row.volunteers > 0 && <p className="mt-1 text-sm text-muted">{t('community.windowHidden')}</p>}
      </div>
      {row.band && <p><span className="font-bold">{t(`community.band.${row.band}`)}</span> <span className="text-sm text-muted">{t('community.indicative')}</span></p>}
      {!row.requestTrend && !row.volunteerTrend && <p className="text-sm text-muted">{t('community.noHistory')}</p>}
    </section>
  );
}
