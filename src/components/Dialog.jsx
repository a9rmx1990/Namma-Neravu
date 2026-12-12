import { useEffect, useId, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';

/**
 * Modal dialog on the native <dialog> element: focus trap, Esc to close and an inert page come from the browser.
 * Closes on Esc, the × button or a tap on the backdrop. `tone`: default | success | danger. `decoration`: drawn behind
 * the content over the whole card (e.g. confetti).
 */
const TONES = {
  default: { card: 'border-line bg-white', title: '' },
  success: { card: 'border-2 border-green bg-green-50', title: 'text-green-700' },
  danger: { card: 'border-2 border-danger bg-danger-50', title: 'text-danger' },
};

export default function Dialog({ open, onClose, title, tone = 'default', decoration = null, children }) {
  const { t } = useTranslation();
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={titleId} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto w-[calc(100%-2rem)] max-w-md rounded-3xl p-0 text-ink shadow-2xl backdrop:bg-navy/60 backdrop:backdrop-blur-sm ${TONES[tone].card}`}>
      {open && decoration}
      {open && (
        <div className="relative flex flex-col gap-5 p-6">
          <div className="flex items-start gap-3">
            <h2 id={titleId} className={`flex-1 text-xl font-bold ${TONES[tone].title}`}>{title}</h2>
            <button type="button" onClick={onClose} aria-label={t('common.close')}
              className="-mr-2 -mt-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-card hover:text-navy">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
