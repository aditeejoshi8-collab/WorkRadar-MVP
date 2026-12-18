// Wall-clock helpers. Mock timestamps are +05:30; we always show that wall time, whatever the browser timezone.
const pad = (n) => String(n).padStart(2, '0');
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const OFFSET_MIN = 330;

// Simulated "now": the mock's generated_at, advancing in real time while the page is open.
let GEN = Date.parse('2026-12-18T13:05:00+05:30');
let T0 = Date.now();
export const setClock = (genIso) => { GEN = Date.parse(genIso); T0 = Date.now(); };
export const nowMs = () => GEN + (Date.now() - T0);

export const toWall = (ms) => {
  const d = new Date(ms + OFFSET_MIN * 60000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:00+05:30`;
};
export const nowWall = () => toWall(nowMs());

const p = (s) => ({ y: +s.slice(0, 4), mo: +s.slice(5, 7), d: +s.slice(8, 10), h: +s.slice(11, 13), mi: +s.slice(14, 16) });
export const dow = (s) => { const x = p(s); return new Date(Date.UTC(x.y, x.mo - 1, x.d)).getUTCDay(); };

export const ampm = (s) => { const x = p(s); return `${x.h % 12 || 12}:${pad(x.mi)} ${x.h < 12 ? 'AM' : 'PM'}`; };
export const clock = (s) => { const x = p(s); return `${x.h % 12 || 12}:${pad(x.mi)}`; };
export const dayShort = (s) => DAYS[dow(s)].slice(0, 3);
export const longDate = (s) => `${DAYS[dow(s)]}, ${p(s).d} ${MONTHS[p(s).mo - 1]}`;
export const dayTime = (s) => `${dayShort(s)} ${p(s).d} ${MONTHS[p(s).mo - 1].slice(0, 3)}, ${ampm(s)}`;
export const sameDay = (a, b) => a.slice(0, 10) === b.slice(0, 10);
export const hour = (s) => p(s).h;
export const dayDiff = (a, b) => { const x = p(a), y = p(b); return Math.round((Date.UTC(y.y, y.mo - 1, y.d) - Date.UTC(x.y, x.mo - 1, x.d)) / 864e5); };
// "Today 8:42 AM" · "Yesterday 4:40 PM" · "Mon 3:15 PM" · "2 Dec 3:15 PM"
export const stamp = (s, now) => {
  const d = dayDiff(s, now);
  const day = d === 0 ? 'Today' : d === 1 ? 'Yesterday' : d > 1 && d < 7 ? dayShort(s) : `${p(s).d} ${MONTHS[p(s).mo - 1].slice(0, 3)}`;
  return `${day} ${ampm(s)}`;
};
export const minutesBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 60000);

const at = (s, addDays, h, mi) => {
  const x = p(s);
  const d = new Date(Date.UTC(x.y, x.mo - 1, x.d + addDays));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(h)}:${pad(mi)}:00+05:30`;
};

export const snoozeOptions = (now) => {
  const toMonday = ((8 - dow(now)) % 7) || 7;
  const later = at(now, 0, 18, 0), tomorrow = at(now, 1, 9, 0), next = at(now, toMonday, 9, 0);
  return [
    { label: 'Later today', hint: ampm(later), until: later },
    { label: 'Tomorrow', hint: ampm(tomorrow), until: tomorrow },
    { label: 'Next week', hint: `${dayShort(next)} ${ampm(next)}`, until: next },
  ];
};
// <input type="datetime-local"> value -> wall string
export const fromLocalInput = (v) => `${v}:00+05:30`;
export const toLocalInput = (s) => s.slice(0, 16);
