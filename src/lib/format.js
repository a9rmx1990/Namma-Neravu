// Display helpers. Times shown in IST with Intl (en-IN / kn-IN), Western digits in both languages (I18N §2.6).
const TZ = 'Asia/Kolkata';
const locale = (lang) => (lang === 'kn' ? 'kn-IN' : 'en-IN');
const nu = { numberingSystem: 'latn' };

/** "Sat, 12 Dec" */
export const formatDay = (d, lang) => new Intl.DateTimeFormat(locale(lang), { timeZone: TZ, weekday: 'short', day: 'numeric', month: 'short', ...nu }).format(d);
/** "7:00 am" */
export const formatTime = (d, lang) => new Intl.DateTimeFormat(locale(lang), { timeZone: TZ, hour: 'numeric', minute: '2-digit', ...nu }).format(d);
/** "Sat, 12 Dec · 7:00 am – 10:00 am" */
export const formatWhen = (start, end, lang) => `${formatDay(start, lang)} · ${formatTime(start, lang)} – ${formatTime(end, lang)}`;
/** Hours, 1 decimal max: 3, 2.5 */
export const formatHours = (h) => String(Math.round(h * 10) / 10);
/** "12 Dec" */
export const formatShortDate = (d, lang) => new Intl.DateTimeFormat(locale(lang), { timeZone: TZ, day: 'numeric', month: 'short', ...nu }).format(d);
