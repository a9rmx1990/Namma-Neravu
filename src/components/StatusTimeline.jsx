import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';

const STEPS = ['received', 'posted', 'volunteers_found', 'done'];

/** Request status timeline (text + icon per step, not colour alone). */
export default function StatusTimeline({ status }) {
  const { t } = useTranslation();
  if (status === 'closed') return <p className="rounded-xl bg-card px-4 py-3 font-bold text-navy">{t('track.status.closed')}</p>;
  const current = STEPS.indexOf(status);
  return (
    <ol className="flex flex-col gap-0">
      {STEPS.map((s, i) => {
        const done = i <= current;
        return (
          <li key={s} className="relative flex gap-3 pb-6 last:pb-0">
            {i < STEPS.length - 1 && <span className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-0.5 ${i < current ? 'bg-green' : 'bg-line'}`} aria-hidden="true" />}
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${done ? 'border-green bg-green text-white' : 'border-line bg-white text-muted'}`} aria-hidden="true">
              {done ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <div className="pt-1">
              <p className={`font-bold ${done ? 'text-navy' : 'text-muted'}`}>{t(`track.status.${s}`)}</p>
              <p className="text-sm text-muted">{done ? (i === current ? t('track.current') : t('track.completed')) : t('track.upcoming')}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
