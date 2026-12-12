import { useTranslation } from 'react-i18next';
import { BadgeCheck, CircleAlert, Info, LoaderCircle, CircleCheck, Search } from 'lucide-react';

/** Logo: three people around an orange heart (UI_SPEC §1). */
export function Logo({ className = 'h-9 w-9' }) {
  return <img src="/logo.svg" alt="" aria-hidden="true" className={className} />;
}

export function VerifiedBadge() {
  const { t } = useTranslation();
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-bold text-green-700">
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
      {t('common.verifiedNgo')}
    </span>
  );
}

/** S9: fictional seed data is always labelled. */
export function SampleTag() {
  const { t } = useTranslation();
  return <span className="inline-flex rounded-full border border-orange bg-orange-50 px-2 py-0.5 text-xs font-bold text-navy">{t('common.sample')}</span>;
}

export function Spinner({ label }) {
  const { t } = useTranslation();
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-10 text-muted">
      <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />
      <span>{label ?? t('common.loading')}</span>
    </div>
  );
}

/** Coloured notice with icon + text (never colour alone). tone: info | success | error */
export function Notice({ tone = 'info', children, className = '' }) {
  const styles = {
    info: ['bg-blue-50 text-navy', Info],
    success: ['bg-green-50 text-green-700', CircleCheck],
    error: ['bg-danger-50 text-danger', CircleAlert],
  }[tone];
  const Icon = styles[1];
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm font-bold ${styles[0]} ${className}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

/** Shows `t('error.<code>')` for an app error. */
export function ErrorNotice({ error, className }) {
  const { t } = useTranslation();
  if (!error) return null;
  return <Notice tone="error" className={className}>{t(`error.${error.code}`, { defaultValue: t('error.UNKNOWN') })}</Notice>;
}

export function EmptyState({ icon: Icon = Info, title, children }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      <Icon className="h-8 w-8 text-blue" aria-hidden="true" />
      <p className="font-bold text-navy">{title}</p>
      {children && <div className="text-sm text-muted">{children}</div>}
    </div>
  );
}

export function StatTile({ value, label, icon: Icon }) {
  return (
    <div className="card flex flex-col gap-1">
      {Icon && <Icon className="h-5 w-5 text-blue" aria-hidden="true" />}
      <span className="font-display text-3xl font-bold text-navy">{value}</span>
      <span className="text-sm text-muted">{label}</span>
    </div>
  );
}

/** Labelled form field; shows a field-level error under the control. */
export function Field({ label, htmlFor, hint, error, children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-sm text-muted">{hint}</p>}
      {error && <p className="mt-1 text-sm font-bold text-danger" role="alert">{error}</p>}
    </div>
  );
}

/** Toggle chip for multi-select lists. */
/** Search input with a screen-reader label and a search icon. */
export function SearchBox({ id, label, placeholder, value, onChange }) {
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">{label}</label>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />
      <input id={id} type="search" className="input pl-10" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} autoComplete="off" />
    </div>
  );
}

export function ToggleChip({ pressed, onClick, children }) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={onClick}>
      {pressed && <CircleCheck className="h-4 w-4 text-blue" aria-hidden="true" />}
      {children}
    </button>
  );
}
