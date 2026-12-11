// Time-window presets for "I'm free now", computed in IST from an injected `now`.
const IST = 5.5 * 3600000;
const DAY = 86400000;

const istDay = (now, plus = 0) => new Date(now.getTime() + IST + plus * DAY).toISOString().slice(0, 10);
const at = (day, hm) => new Date(`${day}T${hm}:00+05:30`);
const dow = (now) => new Date(now.getTime() + IST).getUTCDay();

/** Next occurrence of weekday `target` whose window still has time left. */
function nextWeekday(now, target, endHm) {
  for (let plus = 0; plus < 8; plus++) {
    const day = istDay(now, plus);
    if ((dow(now) + plus) % 7 === target && at(day, endHm) > now) return day;
  }
  return istDay(now, 7);
}

/**
 * @param {Date} now
 * @returns {Record<'now'|'evening'|'satMorning'|'sunMorning', { start: Date, end: Date }>}
 */
export function timeWindows(now) {
  const today = istDay(now);
  const evening = at(today, '21:00') > now ? today : istDay(now, 1);
  const sat = nextWeekday(now, 6, '11:00');
  const sun = nextWeekday(now, 0, '12:00');
  return {
    now: { start: now, end: new Date(now.getTime() + 4 * 3600000) },
    evening: { start: at(evening, '17:00'), end: at(evening, '21:00') },
    satMorning: { start: at(sat, '06:00'), end: at(sat, '11:00') },
    sunMorning: { start: at(sun, '06:00'), end: at(sun, '12:00') },
  };
}
