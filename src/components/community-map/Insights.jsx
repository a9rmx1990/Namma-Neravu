import { useTranslation } from 'react-i18next';
import { Sparkles } from 'lucide-react';
import { Notice } from '../ui.jsx';
import { formatDay, formatTime } from '../../lib/format.js';

const List = ({ title, items }) => (items.length ? (
  <div className="flex flex-col gap-1">
    <h3 className="font-semibold">{title}</h3>
    <ul className="list-disc pl-5">{items.map((text, i) => <li key={i}>{text}</li>)}</ul>
  </div>
) : null);

/**
 * AI summary of the current map view (D-031). Read-only: it never creates or publishes anything.
 * @param {{ result: { insight: object|null, dataAsOf: string|null }|null, pending: boolean, error: { code: string }|null, onAsk: () => void }} props
 */
export default function Insights({ result, pending, error, onAsk }) {
  const { t, i18n } = useTranslation();
  const insight = result?.insight;
  const asOf = result?.dataAsOf ? new Date(result.dataAsOf) : null;
  return (
    <section aria-labelledby="insights-h" className="card flex flex-col gap-3" aria-live="polite">
      <h2 id="insights-h" className="flex items-center gap-2 font-semibold"><Sparkles aria-hidden="true" className="h-5 w-5" />{t('community.insights.title')}</h2>
      {!insight && <p className="text-sm text-muted">{t('community.insights.hint')}</p>}
      {!insight && <button type="button" className="btn-secondary self-start" onClick={onAsk} disabled={pending}>{pending ? t('community.insights.loading') : t('community.insights.ask')}</button>}
      {error && <Notice tone="error">{t(error.code === 'RATE_LIMITED' ? 'community.insights.limit' : `error.${error.code}`)}</Notice>}
      {result && !insight && <Notice>{t('community.insights.unavailable')}</Notice>}
      {insight && (
        <>
          <p className="text-sm text-muted">{t('community.insights.label', { when: `${formatDay(asOf, i18n.language)} · ${formatTime(asOf, i18n.language)}` })}</p>
          <p>{insight.summary}</p>
          <List title={t('community.insights.observations')} items={insight.observations.map((o) => o.text)} />
          <List title={t('community.insights.recommendations')} items={insight.recommendations.map((o) => o.text)} />
          <List title={t('community.insights.limitations')} items={insight.limitations} />
        </>
      )}
    </section>
  );
}
