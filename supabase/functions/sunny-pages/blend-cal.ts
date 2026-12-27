/** The exchange's calendar for the builder (the site has the same rules in lib/days.ts): holidays, 1 PM closes, the part of the day. */
export type Mo = 'pre' | 'open' | 'post' | 'weekend';
const W = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], WL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], ML = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const D = (d: string) => new Date(`${d}T12:00:00Z`), iso = (x: Date) => x.toISOString().slice(0, 10), U = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d, 12));
export const plus = (d: string, n: number) => { const x = D(d); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
export const dow = (d: string) => D(d).getUTCDay();
const nth = (y: number, m: number, wd: number, n: number) => iso(U(y, m, 1 + ((wd - U(y, m, 1).getUTCDay() + 7) % 7) + (n - 1) * 7));
function easter(y: number) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return iso(U(y, Math.floor(n / 31) - 1, (n % 31) + 1)); }
const years = new Map<number, { H: Map<string, string>; E: Set<string> }>();
function year(y: number) {
  const was = years.get(y); if (was) return was;
  const H = new Map<string, string>(), E = new Set<string>();
  const obs = (m: number, d: number, n: string) => { const w = U(y, m, d).getUTCDay(); if (w === 6 && m === 0) return; H.set(iso(U(y, m, d + (w === 6 ? -1 : w === 0 ? 1 : 0))), n); };
  obs(0, 1, 'New Year’s Day'); H.set(nth(y, 0, 1, 3), 'Martin Luther King Day'); H.set(nth(y, 1, 1, 3), 'Presidents’ Day'); H.set(plus(easter(y), -2), 'Good Friday');
  const last = iso(U(y, 5, 0)); H.set(plus(last, -((dow(last) + 6) % 7)), 'Memorial Day'); obs(5, 19, 'Juneteenth'); obs(6, 4, 'the Fourth of July'); H.set(nth(y, 8, 1, 1), 'Labor Day');
  const tg = nth(y, 10, 4, 4); H.set(tg, 'Thanksgiving'); obs(11, 25, 'Christmas'); E.add(plus(tg, 1));
  for (const [m, d] of [[6, 3], [11, 24]]) { const x = iso(U(y, m, d)), w = dow(x); if (w > 0 && w < 6 && !H.has(x)) E.add(x); }
  const v = { H, E }; years.set(y, v); return v;
}
export const holiday = (d: string) => year(+d.slice(0, 4)).H.get(d) ?? null;
export const early = (d: string) => year(+d.slice(0, 4)).E.has(d);
export const trading = (d: string) => dow(d) > 0 && dow(d) < 6 && !holiday(d);
export const nextDay = (d: string) => { let x = plus(d, 1); while (!trading(x)) x = plus(x, 1); return x; };
export const prevDay = (d: string) => { let x = plus(d, -1); while (!trading(x)) x = plus(x, -1); return x; };
export const monday = (d: string) => plus(d, -((dow(d) + 6) % 7));
export function momentOf(d: string, min: number): Mo {
  if (min < 240) return !trading(d) || !trading(plus(d, -1)) ? 'weekend' : 'post';
  if (!trading(d)) return 'weekend';
  return min < 570 ? 'pre' : min < (early(d) ? 780 : 960) ? 'open' : 'post';
}
export const wd = (d: string) => W[dow(d)], wdl = (d: string) => WL[dow(d)], md = (d: string) => `${MO[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`, wmd = (d: string) => `${wd(d)}, ${md(d)}`, mon = (d: string) => MO[+d.slice(5, 7) - 1], monL = (d: string) => ML[+d.slice(5, 7) - 1];
/** "08:30:00" as "8:30 AM" */
export const clock = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
