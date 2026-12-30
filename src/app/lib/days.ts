// The exchange's calendar, worked out from its own rules (holidays and 1 PM closes), and the part of the day it is.
// All New York time. The day has four versions: before the open, market hours, after the close (until 4:00 AM the next
// trading day) and the weekend (Saturday 12:00 AM to Monday 4:00 AM; a holiday from 12:00 AM to 4:00 AM the next trading day).
export type Moment = 'pre' | 'open' | 'post' | 'weekend';
const W = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** The New York wall clock as a Date whose own fields read New York time. */
export const ny = (at: Date = new Date()) => new Date(at.toLocaleString('en-US', { timeZone: 'America/New_York' }));
const add = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const key = (d: Date) => d.getMonth() * 100 + d.getDate();
const nth = (y: number, m: number, wd: number, n: number) => { const d = new Date(y, m, 1); return new Date(y, m, 1 + ((wd - d.getDay() + 7) % 7) + (n - 1) * 7); };
function easter(y: number) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return new Date(y, Math.floor(n / 31) - 1, (n % 31) + 1); }
const years: Record<number, { H: Record<number, [string, string]>; E: Record<number, 1> }> = {};
function year(y: number) {
  if (years[y]) return years[y];
  const H: Record<number, [string, string]> = {}, E: Record<number, 1> = {};
  const put = (d: Date, n: string, s?: string) => { H[key(d)] = [n, s || n]; };
  const obs = (m: number, dd: number, n: string, s?: string) => { let d = new Date(y, m, dd); const w = d.getDay(); if (w === 6) { if (m === 0) return; d = add(d, -1); } if (w === 0) d = add(d, 1); put(d, n, s); };
  obs(0, 1, 'New Year’s Day', 'New Year’s'); put(nth(y, 0, 1, 3), 'Martin Luther King Day', 'MLK Day'); put(nth(y, 1, 1, 3), 'Presidents’ Day'); put(add(easter(y), -2), 'Good Friday');
  const last = new Date(y, 5, 0); put(add(last, -((last.getDay() + 6) % 7)), 'Memorial Day'); obs(5, 19, 'Juneteenth'); obs(6, 4, 'the Fourth of July', 'July 4th'); put(nth(y, 8, 1, 1), 'Labor Day');
  const tg = nth(y, 10, 4, 4); put(tg, 'Thanksgiving'); obs(11, 25, 'Christmas'); E[key(add(tg, 1))] = 1;
  for (const [m, dd] of [[6, 3], [11, 24]]) { const d = new Date(y, m, dd), w = d.getDay(); if (w > 0 && w < 6 && !H[key(d)]) E[key(d)] = 1; }
  return (years[y] = { H, E });
}
export function today(q: Date) { const Y = year(q.getFullYear()), h = Y.H[key(q)], w = q.getDay(); return { closed: !!h, we: w === 0 || w === 6, early: !!Y.E[key(q)], n: h?.[0] ?? '', s: h?.[1] ?? '' }; }
const shut = (q: Date) => { const t = today(q); return t.closed || t.we; };
export const next = (q: Date) => { let d = add(q, 1); while (shut(d)) d = add(d, 1); return d; };
export const prev = (q: Date) => { let d = add(q, -1); while (shut(d)) d = add(d, -1); return d; };
const mins = (q: Date) => q.getHours() * 60 + q.getMinutes();
/** Which of the four versions of the day it is. */
export function moment(q: Date = ny()): Moment {
  if (mins(q) < 240) { if (shut(q)) return 'weekend'; const y = add(q, -1); return shut(y) ? 'weekend' : 'post'; }
  if (shut(q)) return 'weekend';
  const end = today(q).early ? 780 : 960;
  return mins(q) < 570 ? 'pre' : mins(q) < end ? 'open' : 'post';
}
/** Where the site opens by itself: Right now while the market is open, Home at any other time. */
export const start = () => (moment(ny()) === 'open' ? '/now' : '/home');
/** What Home's big chart is about at this minute (Nik, 29 December 2026). `pre` where the market points · `first` the first five minutes, only
 *  his account · `open` until 10:00, only this morning · `day` today's stories · `mid` 12:30 to 12:45, his account against this morning ·
 *  `late` 3:30 to 3:45, his account again · `soon` the last quarter of an hour, what is coming up · `close` twenty minutes after the bell, how the
 *  day went · `rest` the evening, the night, weekends and holidays. On a short day 11:00 to 11:15 and the last half hour before 1:00. */
export type Phase = 'pre' | 'first' | 'open' | 'day' | 'mid' | 'late' | 'soon' | 'close' | 'rest';
export function phase(q: Date = ny()): Phase {
  const m = moment(q), t = mins(q), end = today(q).early ? 780 : 960, half = (570 + end) / 2;
  if (m === 'pre') return 'pre'; if (m === 'post') return t >= end && t < end + 20 ? 'close' : 'rest'; if (m !== 'open') return 'rest';
  return t < 575 ? 'first' : t < 600 ? 'open' : t >= half - 15 && t < half ? 'mid' : t >= end - 15 ? 'soon' : t >= end - 30 ? 'late' : 'day';
}
/** The story of an unusual day: a holiday, an early close, or closed tomorrow. */
export function dayStory(m: Moment, q: Date = ny()): { k: 'hol' | 'early' | 'tom'; di: { n: string; s: string; op?: string; last?: string; w?: string } } | null {
  const t = today(q);
  if (t.closed) return { k: 'hol', di: { n: t.n, s: t.s, op: `${W[next(q).getDay()]} 9:30`, last: WL[prev(q).getDay()] } };
  if (t.we) return null;
  if (t.early && m !== 'post' && q.getHours() < 13) return { k: 'early', di: { n: '', s: '' } };
  let d = add(q, 1); while (today(d).we) d = add(d, 1);
  const x = today(d);
  if (x.closed && m !== 'pre' && m !== 'weekend') return { k: 'tom', di: { n: x.n, s: x.s, w: q.getDay() === 5 ? WL[d.getDay()] : 'tomorrow', op: `${W[next(d).getDay()]} 9:30` } };
  return null;
}
/** "closes in 9:42" in the last ten minutes, else ''. */
export function left(q: Date = ny()) { const s = (today(q).early ? 13 : 16) * 3600 - q.getHours() * 3600 - q.getMinutes() * 60 - q.getSeconds(); return !shut(q) && s > 0 && s <= 600 ? `closes in ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : ''; }
export const clock = (q: Date) => `${((q.getHours() + 11) % 12) + 1}:${String(q.getMinutes()).padStart(2, '0')} ${q.getHours() < 12 ? 'AM' : 'PM'}`;
/** The pill at the top: the part of the day and the time. */
export const CHIP: Record<Moment, string> = { pre: 'Pre-market', open: 'Market Hours', post: 'Post-market', weekend: 'Week in Review' };
export const wd = (iso: string) => W[new Date(`${iso}T12:00:00Z`).getUTCDay()];
export const md = (iso: string) => { const d = new Date(`${iso}T12:00:00Z`); return `${MO[d.getUTCMonth()]} ${d.getUTCDate()}`; };
/** "Fri, Dec 18" */
export const wmd = (iso: string) => `${wd(iso)}, ${md(iso)}`;
/** "Dec 17 ’27" */
export const mdy = (iso: string) => `${md(iso)} ’${iso.slice(2, 4)}`;
export const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export { shut, WL, W, MO };
