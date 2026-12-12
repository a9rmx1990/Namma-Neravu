import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

// Hand-built SVG charts (no chart dependency). Series colours from the dataviz palette check: blue, orange, green, plum
// (navy fails as a series colour). Orange is < 3:1 on white, so every value is also printed as text and in the table view.
export const SERIES = ['var(--color-blue)', 'var(--color-orange)', 'var(--color-green)', 'var(--color-plum)'];

/**
 * Card with a title and a "Show as table" toggle. `table`: { head: string[], rows: (string|number)[][] }.
 */
export function ChartCard({ title, table, children }) {
  const { t } = useTranslation();
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <section className="card flex flex-col gap-3" aria-labelledby={id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={id} className="font-sans text-base font-bold text-ink">{title}</h3>
        <button type="button" className="min-h-11 text-sm font-bold text-blue underline" aria-pressed={asTable} onClick={() => setAsTable(!asTable)}>
          {asTable ? t('charts.showChart') : t('charts.showTable')}
        </button>
      </div>
      {table.rows.length === 0 ? <p className="text-sm text-muted">{t('charts.noData')}</p> : asTable ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-ink">
            <thead><tr>{table.head.map((h) => <th key={h} scope="col" className="border-b border-line py-2 pr-3 font-bold">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => <td key={i} className="border-b border-line py-2 pr-3">{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : children}
    </section>
  );
}

/** Horizontal bars, one series, value printed after each bar. Labels are HTML so long Kannada names wrap. */
export function BarChart({ data, format = String }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <ul className="flex flex-col gap-2">
      {data.map((d) => (
        <li key={d.key} className="text-sm text-ink">
          <span>{d.label}</span>
          <div className="flex items-center gap-2">
            <svg className="h-4 flex-1" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">
              <rect width={Math.max((d.value / max) * 100, 0.5)} height="16" rx="2" fill={SERIES[0]} className="hover:opacity-80">
                <title>{`${d.label}: ${format(d.value)}`}</title>
              </rect>
            </svg>
            <span className="w-12 shrink-0 text-right font-bold tabular-nums">{format(d.value)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Donut with a legend that prints each value and share (the legend is the direct label). */
export function DonutChart({ data }) {
  const [active, setActive] = useState(null);
  const sum = data.reduce((s, d) => s + d.value, 0);
  const total = sum || 1;
  const r = 15.915; // circumference 100 → dash lengths are percentages
  const pcts = data.map((d) => (d.value / total) * 100);
  const starts = pcts.map((_, i) => 25 - pcts.slice(0, i).reduce((x, y) => x + y, 0)); // dash offsets; 25 = 12 o'clock
  return (
    <div className="flex flex-wrap items-center gap-4">
      <svg viewBox="0 0 42 42" className="h-36 w-36 shrink-0" aria-hidden="true">
        {data.map((d, i) => {
          const pct = pcts[i];
          const gap = data.length > 1 ? 0.6 : 0;
          return (
            <circle key={d.key} cx="21" cy="21" r={r} fill="none" stroke={SERIES[i % SERIES.length]} strokeWidth={active === i ? 7 : 5.5}
              strokeDasharray={`${Math.max(pct - gap, 0)} ${100 - Math.max(pct - gap, 0)}`} strokeDashoffset={starts[i]}
              onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
              <title>{`${d.label}: ${d.value} (${Math.round(pct)}%)`}</title>
            </circle>
          );
        })}
        <text x="21" y="23" textAnchor="middle" className="fill-ink text-[7px] font-bold">{sum}</text>
      </svg>
      <ul className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-ink">
        {data.map((d, i) => (
          <li key={d.key} className={`flex items-center gap-2 rounded px-1 ${active === i ? 'bg-card' : ''}`}
            onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}>
            <svg className="h-3 w-3 shrink-0" viewBox="0 0 12 12" aria-hidden="true"><rect width="12" height="12" rx="2" fill={SERIES[i % SERIES.length]} /></svg>
            <span className="flex-1">{d.label}</span>
            <span className="font-bold tabular-nums">{d.value} · {Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Line chart. `series`: [{ key, label, values: number[] }]; `xLabels`: string per index. Crosshair snaps to the nearest x;
 * one tooltip lists every series there. Legend shown for ≥ 2 series.
 */
export function LineChart({ series, xLabels }) {
  const [active, setActive] = useState(null);
  const W = 320; const H = 150; const L = 24; const R = 8; const T = 10; const B = 22;
  const n = xLabels.length;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const x = (i) => L + (n > 1 ? (i * (W - L - R)) / (n - 1) : 0);
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const ticks = [0, Math.round(max / 2), max].filter((v, i, a) => a.indexOf(v) === i);
  const step = Math.ceil(n / 4);
  return (
    <div className="flex flex-col gap-2">
      {series.length > 1 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink">
          {series.map((s, i) => (
            <li key={s.key} className="flex items-center gap-2">
              <svg className="h-3 w-5" viewBox="0 0 20 12" aria-hidden="true"><line x1="0" y1="6" x2="20" y2="6" stroke={SERIES[i]} strokeWidth="3" strokeLinecap="round" /></svg>
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" aria-hidden="true" onPointerLeave={() => setActive(null)}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--color-line)" strokeWidth="1" />
              <text x={L - 4} y={y(v) + 3} textAnchor="end" className="fill-muted text-[9px]">{v}</text>
            </g>
          ))}
          {xLabels.map((l, i) => (i % step === (n - 1) % step) && (
            <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted text-[9px]">{l}</text>
          ))}
          {active !== null && <line x1={x(active)} x2={x(active)} y1={T} y2={H - B} stroke="var(--color-muted)" strokeWidth="1" />}
          {series.map((s, si) => (
            <g key={s.key}>
              <polyline fill="none" stroke={SERIES[si]} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"
                points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
              {active !== null && <circle cx={x(active)} cy={y(s.values[active])} r="3.5" fill={SERIES[si]} stroke="white" strokeWidth="1.5" />}
            </g>
          ))}
          {xLabels.map((_, i) => (
            <rect key={i} x={x(i) - (W - L - R) / (2 * Math.max(n - 1, 1))} y="0" width={(W - L - R) / Math.max(n - 1, 1)} height={H}
              fill="transparent" onPointerEnter={() => setActive(i)} />
          ))}
        </svg>
        {active !== null && (
          <div role="presentation" className="pointer-events-none absolute top-0 rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink shadow"
            style={{ left: `${(x(active) / W) * 100}%`, transform: `translateX(${active > n / 2 ? '-105%' : '5%'})` }}>
            <p className="text-muted">{xLabels[active]}</p>
            {series.map((s, i) => (
              <p key={s.key} className="flex items-center gap-2 whitespace-nowrap">
                <svg className="h-2 w-3" viewBox="0 0 12 8" aria-hidden="true"><line x1="0" y1="4" x2="12" y2="4" stroke={SERIES[i]} strokeWidth="3" /></svg>
                <strong className="tabular-nums">{s.values[active]}</strong> <span className="text-muted">{s.label}</span>
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
