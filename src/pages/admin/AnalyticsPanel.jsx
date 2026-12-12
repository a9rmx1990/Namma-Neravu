import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Users, CalendarDays, Clock, Inbox } from 'lucide-react';
import { StatTile } from '../../components/ui.jsx';
import { ChartCard, BarChart, DonutChart, LineChart } from '../../components/Charts.jsx';
import { areaName } from '../../components/PostCard.jsx';
import { summarize } from '../../lib/analytics.js';
import { formatHours, formatShortDate } from '../../lib/format.js';

/** Totals + posts by type, confirmed hours by area, weekly applications vs confirmed. Platform-wide or one NGO's data. */
export default function AnalyticsPanel({ posts, claims }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const s = useMemo(() => summarize({ posts, claims, now: new Date() }), [posts, claims]);
  const types = s.byType.map((d) => ({ ...d, label: t(`postType.${d.key}`) }));
  const areas = s.hoursByArea.map((d) => ({ ...d, label: areaName(d.key, lang) }));
  const weeks = s.weekly.map((w) => formatShortDate(w.week, lang));
  const series = [
    { key: 'applications', label: t('charts.applications'), values: s.weekly.map((w) => w.applications) },
    { key: 'confirmed', label: t('charts.confirmed'), values: s.weekly.map((w) => w.confirmed) },
  ];
  const anyWeekly = series.some((x) => x.values.some(Boolean));
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile icon={CalendarDays} value={s.totals.activities} label={t('impact.activities')} />
        <StatTile icon={Inbox} value={s.totals.applications} label={t('charts.applications')} />
        <StatTile icon={Clock} value={formatHours(s.totals.hours)} label={t('impact.hours')} />
        <StatTile icon={Users} value={s.totals.volunteers} label={t('impact.volunteers')} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <ChartCard title={t('charts.byType')} table={{ head: [t('charts.type'), t('impact.activities')], rows: types.map((d) => [d.label, d.value]) }}>
          <DonutChart data={types} />
        </ChartCard>
        <ChartCard title={t('charts.hoursByArea')} table={{ head: [t('common.area'), t('impact.hours')], rows: areas.map((d) => [d.label, formatHours(d.value)]) }}>
          <BarChart data={areas} format={formatHours} />
        </ChartCard>
      </div>
      <ChartCard title={t('charts.weekly')}
        table={{ head: [t('charts.weekOf'), series[0].label, series[1].label], rows: anyWeekly ? s.weekly.map((w, i) => [weeks[i], w.applications, w.confirmed]) : [] }}>
        <LineChart series={series} xLabels={weeks} />
      </ChartCard>
    </div>
  );
}
