// The exchange's calendar on plain dates (YYYY-MM-DD), for the letters. The same rules as the site's own calendar
// (src/app/lib/days.ts), which a server function cannot import.
const D = (iso: string) => new Date(`${iso}T12:00:00Z`);
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d, 12)).toISOString().slice(0, 10);
export const add = (d: string, n: number) => { const x = D(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const wd = (d: string) => D(d).getUTCDay();
export const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const dayName = (d: string) => WD[wd(d)];
/** "December 21" */
export const date = (d: string) => `${MON[D(d).getUTCMonth()]} ${D(d).getUTCDate()}`;
export const month = (d: string) => MON[D(d).getUTCMonth()];
/** "Mon, Dec 21", as a mail program writes it */
export const short = (d: string) => `${dayName(d).slice(0, 3)}, ${month(d).slice(0, 3)} ${D(d).getUTCDate()}`;
const nth = (y: number, m: number, w: number, n: number) => iso(y, m, 1 + ((w - wd(iso(y, m, 1)) + 7) % 7) + (n - 1) * 7);
function easter(y: number) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return iso(y, Math.floor(n / 31) - 1, (n % 31) + 1); }
const years = new Map<number, { shut: Map<string, string>; early: Set<string> }>();
function year(y: number) {
  const have = years.get(y); if (have) return have;
  const shut = new Map<string, string>(), early = new Set<string>();
  const obs = (m: number, d: number, n: string) => { let x = iso(y, m, d); if (wd(x) === 6) { if (m === 0) return; x = add(x, -1); } else if (wd(x) === 0) x = add(x, 1); shut.set(x, n); };
  obs(0, 1, 'New Year’s Day'); shut.set(nth(y, 0, 1, 3), 'Martin Luther King Day'); shut.set(nth(y, 1, 1, 3), 'Presidents’ Day'); shut.set(add(easter(y), -2), 'Good Friday');
  const may = iso(y, 5, 0); shut.set(add(may, -((wd(may) + 6) % 7)), 'Memorial Day'); obs(5, 19, 'Juneteenth'); obs(6, 4, 'the Fourth of July'); shut.set(nth(y, 8, 1, 1), 'Labor Day');
  const tg = nth(y, 10, 4, 4); shut.set(tg, 'Thanksgiving'); obs(11, 25, 'Christmas'); early.add(add(tg, 1));
  for (const x of [iso(y, 6, 3), iso(y, 11, 24)]) if (wd(x) > 0 && wd(x) < 6 && !shut.has(x)) early.add(x);
  const v = { shut, early }; years.set(y, v); return v;
}
/** The holiday that shuts the market that day, or null. */
export const holiday = (d: string) => year(Number(d.slice(0, 4))).shut.get(d) ?? null;
/** The market closes at 1:00 PM that day. */
export const early = (d: string) => year(Number(d.slice(0, 4))).early.has(d);
export const open = (d: string) => wd(d) > 0 && wd(d) < 6 && !holiday(d);
export const prev = (d: string) => { let x = add(d, -1); while (!open(x)) x = add(x, -1); return x; };
export const next = (d: string) => { let x = add(d, 1); while (!open(x)) x = add(x, 1); return x; };
export const monday = (d: string) => add(d, -((wd(d) + 6) % 7));
/** Trading days from a to b, both ends counted. */
export const count = (a: string, b: string) => { let n = 0; for (let x = a; x <= b; x = add(x, 1)) if (open(x)) n++; return n; };
export const back = (d: string, n: number) => { let x = d; for (let i = 0; i < n; i++) x = prev(x); return x; };
