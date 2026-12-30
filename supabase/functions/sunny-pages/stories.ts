/**
 * The stories on Home's big chart. Every one is a fixed sentence with real names and numbers filled in, next to something
 * to compare with, and shows only when its own condition is true today. No data or a false condition: no story.
 * The limits are at the top. Kinds are numbered as in the design's list (02-HOME-AND-STORIES).
 * They are about the stock market and his companies, not about his account (Nik, 28 December): of his own, only the calls he sold,
 * once a day. The many stories about every other company and group are made by the function sunny-stories.
 */
import type { Way } from './say.ts';
import { booksOf, dayOf, money, nameOf, nyDate, nyParts, spanOf, sum, type Acct, type Leg, type Src } from './src.ts';
import { ownMoney } from './forecast-sums.ts';
import { closeOn, closes, context, num as word, quote, weekMove, type Ctx } from './blend-base.ts';
import { moreStories } from './stories-more.ts';
import { monL, monday, nextDay, plus, prevDay, trading, type Mo } from './blend-cal.ts';

export const LIMIT = {
  groups: 2, back: 0.5, fear: 10, crash: -3, inflation: 3,
  rateDay: 0.03, rateMonth: 0.1, both: 0.4, oil: 1, futures: 0.5, led: 1, tvUp: 0.03, gas: 5,
};
/** A line: its name, evenly spaced values (or `x`, 0 to 1, when they are not), its unit when it is not a change in percent, a flat level.
    Units: 1 and 2 = a percent with that many decimals, p = a whole percent, K M B = dollars in thousands, millions, billions, m = millions of things, n = one decimal, c = a count. */
export interface Line { n: string; p: number[]; /** the number beside its end, when it is not the line's own (a price next to lines in percent) */ v?: string; x?: number[]; u?: 1 | 2 | 'p' | '$' | 'K' | 'M' | 'B' | 'm' | 'n' | 'c'; lev?: 1 }
/** Two or three lines, never one: a number says little without another one beside it (Nik, 27 December). A flat level is not a second line.
    w = the words, c = the colour of the first line's end, o = the small label under its name, t = the tint between the first two lines,
    sp = where today is when the line goes on (dotted), mk = the word there, usd = cannot be told without his money, till = true only until then, n = its number rounded: only when that changes is it a new story, co = the company. */
export interface Story { id: string; w: string; n?: number; co?: string; /** the small word above it, and why it matters to him */ a?: string; y?: string; c: 'g' | 'r' | 'y' | 'w'; l: Line[]; o?: string; t?: 1 | 'g' | 'r'; sp?: number; mk?: string; usd?: 1; till?: string; /** the kind of the clock's own stories, and the session it is about: on another day it says which, and the open tells only today's */ k?: string; day?: string; /** up to four ways to say it: [kind, headline, second sentence] */ v?: Way[]; /** just happened, yesterday, or coming up; and when it comes: [day, time] */ j?: 'now' | 'yest' | 'next'; nx?: [string, string] }
export type Q = Story & { co2?: string; big?: number };
/** The small word above a story: what it is about (Nik, 29 Dec 2026). The finder's stories get theirs in sunny-stories/above.ts, with the same words. These are about companies he owns, which is not said. */
const KIND: Record<string, string> = Object.fromEntries(([['Fair value', '10 11 fair'], ['Earnings', '13 14 33 goal est sales'], ['Calls sold', '36 37'], ['Sectors', '17 30'], ['Volatility', '19'], ['Oil and gold', '27'], ['Overseas', '29'], ['Markets', '15 16 18 20 28 average dollar high'], ['Prices', '21 22 38 prices'], ['Interest rates', '23 25 26 mortgage'], ['Economy', '24 hired jobless late mood shops']] as const).flatMap(([a, L]) => L.split(' ').map((id) => [id, a])));
export const above = (z: Q): { a?: string } => { const a = KIND[z.id.split(':')[0]]; return a ? { a } : {}; };

/** Four decimals, so the page rounds once, when it writes the number. */
export const rd = (v: number) => (Math.abs(v) >= 100 ? Math.round(v * 1000) / 1000 : Math.round(v * 1e4) / 1e4);
/** At most `n` points, always with the first and the last. */
export const thin = (a: number[], n = 44) => (a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.round((i * (a.length - 1)) / (n - 1))])).map(rd);
const last = <T,>(a: T[]) => a[a.length - 1];
export const lev = (n: string, v: number, u: Line['u']): Line => ({ n, p: [rd(v)], u, lev: 1 });
/** Enough to compare: two lines that move, or it is not told. */
export const two = (z: Story) => z.l.filter((l) => !l.lev).length > 1;
const p2 = (v: number) => `$${v.toFixed(2)}`;

// ---- groups: a company's fund, and what its stocks are called ----
export const G: Record<string, [label: string, others: string, name: string, plural: boolean]> = {
  SMH: ['SMH, chips', 'chip stocks', 'Chips', true], XRT: ['XRT, retail', 'retailers', 'Retailers', true], KWEB: ['KWEB, China', 'Chinese internet stocks', 'Chinese internet stocks', true], ITA: ['ITA, defense', 'defense stocks', 'Defense stocks', true], IGV: ['IGV, software', 'software stocks', 'Software', false],
  IPAY: ['IPAY, payments', 'payment companies', 'Payment companies', true], IYT: ['IYT, transport', 'transport stocks', 'Transport', false], URA: ['URA, uranium', 'uranium stocks', 'Uranium stocks', true], CARZ: ['CARZ, cars', 'carmakers', 'Carmakers', true], XBI: ['XBI, biotech', 'biotech stocks', 'Biotech', false], KRE: ['KRE, banks', 'regional banks', 'Regional banks', true],
  XLK: ['XLK, tech', 'technology stocks', 'Technology', false], XLC: ['XLC, media', 'media stocks', 'Media', false], XLV: ['XLV, health', 'health care stocks', 'Health care', false], XLP: ['XLP, staples', 'staples', 'Staples', true], XLY: ['XLY, consumer', 'consumer stocks', 'Consumer stocks', true], XLF: ['XLF, banks', 'banks', 'Banks', true],
  XLI: ['XLI, industry', 'industrial stocks', 'Industrial stocks', true], XLE: ['XLE, energy', 'energy stocks', 'Energy', false], XLU: ['XLU, utilities', 'utilities', 'Utilities', true], XLB: ['XLB, materials', 'material stocks', 'Materials', true], XLRE: ['XLRE, property', 'property stocks', 'Real estate', false], IWM: ['IWM', 'small companies', 'Small companies', true],
};
export const SECTORS = ['XLK', 'XLC', 'XLV', 'XLP', 'XLY', 'XLF', 'XLI', 'XLE', 'XLU', 'XLB', 'XLRE', 'SMH', 'XRT'];
const FUND: Record<string, string> = { F: 'CARZ', LCID: 'CARZ', MRNA: 'XBI', NOW: 'IGV', AMZN: 'XLY', COST: 'XLP', JPM: 'XLF', XOM: 'XLE', BA: 'ITA', PFE: 'XLV', T: 'XLC', ANT: 'XLK' };
const NEAR: Record<string, string[]> = { F: ['GM', 'TSLA'], LCID: ['RIVN', 'TSLA'], MRNA: ['BIIB', 'MRK'], NOW: ['CRM', 'WDAY'], AMZN: ['WMT', 'TGT'], COST: ['WMT', 'TGT'], JPM: ['BAC', 'WFC'], XOM: ['CVX', 'COP'], BA: ['RTX', 'GE'], PFE: ['MRK', 'LLY'], T: ['VZ', 'TMUS'] };
const OTHER: Record<string, string> = { MU: 'Micron', STX: 'Seagate', RKLB: 'Rocket Lab', GAP: 'Gap', ADDYY: 'Adidas', TSLA: 'Tesla', RIVN: 'Rivian', WMT: 'Walmart', TGT: 'Target', BAC: 'BofA', WFC: 'Wells Fargo', CVX: 'Chevron', COP: 'Conoco', GE: 'GE', MRK: 'Merck', LLY: 'Lilly', VZ: 'Verizon', TMUS: 'T-Mobile', CRM: 'Salesforce', WDAY: 'Workday', MSFT: 'Microsoft', META: 'Meta', DIS: 'Disney', SPOT: 'Spotify', KO: 'Coca-Cola', KDP: 'Keurig', XYZ: 'Block', V: 'Visa', LYFT: 'Lyft', DASH: 'DoorDash', UNH: 'UnitedHealth', CI: 'Cigna', FISV: 'Fiserv', JKHY: 'Jack Henry', DNN: 'Denison', NXE: 'NexGen', BIIB: 'Biogen', HRB: 'H&R Block' };
export const nm = (s: Src, t: string) => (s.companies[t]?.kind === 'etf' ? t : OTHER[t] ?? nameOf(s, t));
export const fundOf = (s: Src, t: string) => { const e = FUND[t] ?? s.companies[t]?.etf; return e && G[e] ? e : null; };
export const rivals = (s: Src, t: string) => (NEAR[t] ?? s.companies[t]?.rivals ?? []).filter((r) => r !== t && (s.tape[r] || s.world[r])).slice(0, 2);

// ---- the lines: always the real series ----
/** The day of the last session, in percent from the close before. */
export function dayPts(s: Src, sess: string, t: string, least = 6): number[] | null {
  const q = s.tape[t], end = q?.dayT?.[1] ?? q?.at; if (!q?.prev || (q.day?.length ?? 0) < least || !end || nyDate(new Date(end * 1000).toISOString()) !== sess) return null;
  const p = q.day.map((v) => (v / q.prev! - 1) * 100), d = quote(s, t);
  if (d.on === sess && d.d != null) p[p.length - 1] = d.d;
  return thin([0, ...p]);
}
/** The outside world this morning (Asia, Europe, futures): only a line that belongs to `day`. */
export function morning(s: Src, day: string, t: string): number[] | null {
  const q = s.tape[t], end = q?.dayT?.[1] ?? q?.at; if (!q?.prev || (q.day?.length ?? 0) < 6 || !end || nyDate(new Date(end * 1000).toISOString()) !== day) return null;
  return thin([0, ...q.day.map((v) => (v / q.prev! - 1) * 100)]);
}
/** Closes from a day on, in percent from the close before it. */
export function sincePts(s: Src, sess: string, t: string, from: string): number[] | null {
  const L = closes(s, t), b = closeOn(L, prevDay(from)); if (!b) return null;
  const A = L.filter((r) => r[0] >= from && r[0] <= sess).map((r) => (r[1] / b - 1) * 100), q = quote(s, t);
  // the last point is the price every page shows: his feed's close, or the price now
  if (q.px && q.on === sess) { if (last(L)[0] < sess) A.push(0); A[A.length - 1] = (q.px / b - 1) * 100; }
  return A.length ? thin([0, ...A]) : null;
}
/** A level (a rate, an index) from a day on. */
const level = (s: Src, t: string, from: string, sess: string) => thin(closes(s, t).filter((r) => r[0] >= from && r[0] <= sess).map((r) => r[1]));
const back = (d: string, months: number) => { const x = new Date(`${d}T12:00:00Z`), k = x.getUTCDate(); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() - months); x.setUTCDate(Math.min(k, new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate())); return x.toISOString().slice(0, 10); };

/** The week hour by hour: a company he owns, from the hourly prices Home keeps for the last five days. Null when one of the days is missing. */
function hours(s: Src, sess: string, from: string): { days: string[]; at: (t: string, d: string) => number[] | null } | null {
  const h = s.home.T.p.hours ?? s.home.S.p.hours, H = [s.home.T, s.home.S, s.home.N].map((z) => z?.p.hours?.px ?? {}); if (!h?.days?.length) return null;
  const days = (h.days as string[]).filter((d) => d >= from && d <= sess), n = 7; if (!days.length || last(days) !== sess) return null;
  return { days, at: (t, d) => { const P = H.map((z) => z[t]).find(Boolean) as (number | null)[] | undefined, i = (h.days as string[]).indexOf(d); const A = P?.slice(i * n, i * n + n); return A?.length === n && A.every((v) => v != null) ? A as number[] : null; } };
}
function weekPts(s: Src, sess: string, t: string, from: string): number[] | null {
  const D = sincePts(s, sess, t, from), H = hours(s, sess, from), b = closeOn(closes(s, t), prevDay(from)); if (!D || !H || !b || H.days.length !== D.length - 1) return D;
  const A = H.days.map((d) => H.at(t, d)); if (A.some((x) => !x)) return D;
  // the hours between, the real close at the end of each day
  return [0, ...A.flatMap((x, i) => x!.map((v, j) => rd(j === 6 ? D[i + 1] : (v / b - 1) * 100)))];
}
/** His week hour by hour: every day ends on that day's real sum; between, his shares follow each company's own price. */
export function bookWeek(s: Src, a: Acct, from: string, sess: string): number[] {
  const D = bookPts(s, a, from, sess), H = hours(s, sess, from), own = spanOf(s, a, from, sess).own, books = booksOf(a) as string[]; if (!H || !own || H.days.length !== D.length - 1 || !closedBy(s, sess)) return D;
  const per = new Map<string, number>(); for (const h of s.holdings) if (books.includes(h.book_id) && h.kind !== 'share' && h.qty) { const k = `${h.ticker}|${h.leg}`; per.set(k, (per.get(k) ?? 0) + h.delta_shares); }
  const out = [0]; H.days.forEach((d, i) => {
    const seg = new Array(7).fill(0), pd = i ? H.days[i - 1] : prevDay(from);
    for (const l of s.legDays) { if (l[1] !== d || !books.includes(l[0])) continue; const made = Number(l[8]) || 0, P = l[3] === 'hedge' ? null : H.at(l[2], d), b = closeOn(closes(s, l[2]), pd), delta = l[3] === 'shares' ? Number(l[4]) : (per.get(`${l[2]}|${l[3]}`) ?? 0) / (books.length > 1 ? 2 : 1); for (let j = 0; j < 7; j++) { const x = (j + 1) / 7; seg[j] += P && b ? delta * (P[j] - b) + (made - delta * (P[6] - b)) * x : made * x; } }
    const s0 = D[i], end1 = D[i + 1]; for (let j = 0; j < 7; j++) out.push(rd(j === 6 ? end1 : s0 + (seg[j] / own) * 100));
  });
  return out;
}
const closedBy = (s: Src, d: string) => s.legDays.some((l) => l[1] === d);

/** His own line over days: what the account made so far, in percent of its money when the stretch began. */
export function bookPts(s: Src, a: Acct, from: string, to: string): number[] {
  const sp = spanOf(s, a, from, to), own = sp.own; if (!own) return [];
  const d = dayOf(s, a), days = [...new Set(s.legDays.filter((l) => l[1] >= from && l[1] <= to && (booksOf(a) as string[]).includes(l[0])).map((l) => l[1]))].sort(), by = new Map<string, number>();
  for (const l of s.legDays) if (l[1] >= from && l[1] <= to && (booksOf(a) as string[]).includes(l[0])) by.set(l[1], (by.get(l[1]) ?? 0) + (Number(l[8]) || 0));
  if (!d.closed && d.day >= from && d.day <= to) { days.push(d.day); by.set(d.day, d.usd); }
  let t = 0; const p = days.map((x) => ((t += by.get(x) ?? 0) / own) * 100);
  if (p.length) p[p.length - 1] = sp.pct ?? last(p);
  return thin([0, ...p]);
}
/** His day as it went, in dollars: from the account's own record every 5 minutes, or, for a day before that record began,
    from each company's own price line (its shares exactly; its options by their delta), ending on the real sums. */
export function dayPath(s: Src, a: Acct): Record<'all' | 'sh' | 'cs' | 'he', number[]> | null {
  const d = dayOf(s, a), books = booksOf(a) as string[], at = new Map<string, any[]>();
  // the reading of 9:30 itself is left out: options have no real prices yet at that minute (28 Dec: -22% there, -2% five minutes later)
  for (const k of s.ticks ?? []) if (books.includes(k.book_id) && nyDate(k.at) === d.day && nyParts(k.at).min >= 575) at.set(k.at, [...(at.get(k.at) ?? []), k]);
  const T = [...at.keys()].sort().filter((k) => at.get(k)!.length === books.length), end = { all: d.usd, sh: d.parts.sh, cs: d.parts.cs, he: d.hedge };
  const fix = (p: number[], e: number) => { const q = [0, ...p]; q[q.length - 1] = e; return q; };
  if (T.length >= 2) {   // two readings are enough for a first line: about ten minutes into the day
    const g = (f: (k: any) => number) => T.map((k) => sum(at.get(k)!, f)); return { all: fix(g((k) => k.made), end.all), sh: fix(g((k) => k.shares), end.sh), cs: fix(g((k) => k.calls_sold), end.cs), he: fix(g((k) => k.hedge), end.he) }; }
  const N = 40, z = () => new Array(N + 1).fill(0), out = { all: z(), sh: z(), cs: z(), he: z() };
  const on = (t: string) => { const q = s.tape[t], e = q?.dayT?.[1] ?? q?.at; return q?.prev && q.day?.length > 5 && e && nyDate(new Date(e * 1000).toISOString()) === d.day ? [q.prev, ...q.day].map((v) => v - q.prev!) : null; };
  // the first ten minutes: from nothing to what it is now, until there are two readings (Nik, 29 December: the open is about his account)
  if (!on('QQQ')) return !d.closed && d.day === nyDate(s.now) ? { all: [0, end.all], sh: [0, end.sh], cs: [0, end.cs], he: [0, end.he] } : null;
  const add = (t: string, real: number, delta: number, into: 'sh' | 'cs' | 'he' | null) => { const f = on(t), e = f ? last(f) : 0; for (let i = 0; i <= N; i++) { const x = i / N, v = f ? delta * f[Math.round(x * (f.length - 1))] + (real - delta * e) * x : real * x; out.all[i] += v; if (into) out[into][i] += v; } };
  const del = (t: string, leg: Leg) => sum(s.holdings.filter((h) => h.ticker === t && h.leg === leg && books.includes(h.book_id)), (h) => h.delta_shares);
  for (const n of d.names) { add(n.t, n.sh, del(n.t, 'shares'), 'sh'); add(n.t, n.cs, del(n.t, 'calls_sold'), 'cs'); add(n.t, n.cb, del(n.t, 'calls_bought'), null); add(n.t, n.pb + n.ps, del(n.t, 'puts_bought') + del(n.t, 'puts_sold'), null); }
  if (d.hedge) add('QQQ', d.hedge, del('QQQ', 'hedge'), 'he');
  for (const k of ['all', 'sh', 'cs', 'he'] as const) out[k][N] = end[k];
  return out;
}
const LEGS = { sh: 'shares', cb: 'calls_bought', cs: 'calls_sold', pb: 'puts_bought', ps: 'puts_sold', he: 'hedge' } as const;
/** The six parts of his day in dollars, from the account's own record, each ending on its real sum. */
export function legPaths(s: Src, a: Acct): Record<'all' | keyof typeof LEGS, number[]> | null {
  const d = dayOf(s, a), books = booksOf(a) as string[], at = new Map<string, any[]>(); for (const k of s.ticks ?? []) if (books.includes(k.book_id) && nyDate(k.at) === d.day && nyParts(k.at).min >= 575) at.set(k.at, [...(at.get(k.at) ?? []), k]);
  const T = [...at.keys()].sort().filter((k) => at.get(k)!.length === books.length); if (T.length < 2 && (d.closed || d.day !== nyDate(s.now))) return null;
  const to = (f: string, e: number) => { const p = [0, ...T.map((k) => sum(at.get(k)!, (r) => Number(r[f]) || 0))]; if (p.length < 2) p.push(e); p[p.length - 1] = e; return p; };
  return { all: to('made', d.usd), ...Object.fromEntries((Object.keys(LEGS) as (keyof typeof LEGS)[]).map((k) => [k, to(LEGS[k], d.parts[k])])) } as Record<'all' | keyof typeof LEGS, number[]>;
}
/** One company's day in dollars: its own price line times what he holds of it (options by their delta), ending on the real sum. */
export function namePath(s: Src, a: Acct, n: { t: string; sh: number; cb: number; cs: number; pb: number; ps: number }): number[] | null {
  const q = s.tape[n.t], p = dayPts(s, s.sd[a].collar.sess, n.t, 1); if (!p || !q?.prev) return null;
  const real = n.sh + n.cb + n.cs + n.pb + n.ps, delta = sum(s.holdings.filter((h) => h.ticker === n.t && h.leg !== 'hedge' && (booksOf(a) as string[]).includes(h.book_id)), (h) => h.delta_shares), f = p.map((v) => (v / 100) * q.prev! * delta), e = last(f);
  return f.map((v, i) => v + (real - e) * (i / (f.length - 1)));
}

// ---- calls sold: what the calls open on each day were sold for, and what they were worth that day ----
export interface Sold { from: string; days: string[]; sold: number[]; worth: number[] }
const keptSold = new WeakMap<object, Record<string, Sold>>();
/** One trade more in what is open: a sale adds what he got, a buy-back takes its part away. */
function onto(pos: Map<string, { q: number; c: number }>, t: Src['trades'][0]) {
  const k = `${t.ticker}${t.strike}${t.expiry}`, p = pos.get(k) ?? { q: 0, c: 0 }; if (t.opens) { p.q += t.qty; p.c += Math.abs(t.cash) || t.qty * t.price * t.multiplier; } else if (p.q > 0) { const f = Math.min(1, t.qty / p.q); p.c -= p.c * f; p.q = Math.max(0, p.q - t.qty); } pos.set(k, p);
}
const soldBy = (s: Src, b: string) => s.trades.filter((t) => t.book_id === b && t.leg === 'calls_sold').sort((p, q) => (p.at < q.at ? -1 : 1));
/** What he sold each call for that is open now, by company, strike and end date. */
export function soldEach(s: Src, b: 'S' | 'N') { const pos = new Map<string, { q: number; c: number }>(); for (const t of soldBy(s, b)) onto(pos, t); return (t: string, k: number, e: string) => pos.get(`${t}${k}${e}`)?.c ?? null; }
export function soldLines(s: Src, a: Acct): Sold | null {
  const c = keptSold.get(s) ?? {}; keptSold.set(s, c); if (c[a]) return c[a];
  const days = [...new Set(s.legDays.filter((l) => (booksOf(a) as string[]).includes(l[0])).map((l) => l[1]))].sort(), S = days.map(() => 0), W = days.map(() => 0), ix = new Map(days.map((d, i) => [d, i]));
  for (const b of booksOf(a)) {
    const T = soldBy(s, b), pos = new Map<string, { q: number; c: number }>(); let i = 0;
    days.forEach((d, j) => {
      for (; i < T.length && T[i].day <= d; i++) onto(pos, T[i]);
      for (const [k, p] of pos) if (p.q > 0 && k.slice(-10) >= d) S[j] += p.c;
    });
    for (const l of s.legDays) if (l[0] === b && l[3] === 'calls_sold') W[ix.get(l[1])!] -= Number(l[5]) || 0;
  }
  const k = s.sd[a].collar.kpi.callsKept, f = S.findIndex((v, i) => v > 0 || W[i] > 0); if (f < 0 || !(k?.open > 0)) return null;
  // the last day is Sundial's: the same sold for and worth now as its own card
  if (s.sd[a].collar.sess > last(days)) { days.push(s.sd[a].collar.sess); S.push(0); W.push(0); }
  S[S.length - 1] = k.open; W[W.length - 1] = k.worth;
  return (c[a] = { from: days[f], days: days.slice(f), sold: S.slice(f).map(Math.round), worth: W.slice(f).map(Math.round) });
}

/** Where each day stands from the first to the last, 0 to 1. */
export const alongDates = (D: string[]) => { const t = D.map((d) => Date.parse(d)), a = t[0], z = t[t.length - 1] - a || 1; return t.map((v) => Math.round(((v - a) / z) * 1e4) / 1e4); };

// ---- real bets: how many separate bets the companies act like, on any day (Sundial's own sum, collar.ts) ----
const keptLinks = new WeakMap<object, Map<string, number | null>>();
function linkOn(s: Src, a: string, b: string, day: string): number | null {
  const m = keptLinks.get(s) ?? new Map(); keptLinks.set(s, m); const [x, y] = a < b ? [a, b] : [b, a], k = `${x}|${y}|${day}`; if (m.has(k)) return m.get(k)!;
  const R = (t: string) => { const kk = `r|${t}`; let r = (m as any).get(kk); if (!r) { r = new Map<string, number>(); const L = s.closes[t] ?? s.world[t] ?? []; for (let i = 1; i < L.length; i++) r.set(L[i][0], L[i][1] / L[i - 1][1] - 1); (m as any).set(kk, r); } return r as Map<string, number>; };
  const A = R(x), B = R(y), X: number[] = [], Y: number[] = []; for (const [d, v] of A) { if (d > day) break; const w = B.get(d); if (w != null) { X.push(v); Y.push(w); } }
  const n = Math.min(X.length, 252), o = X.length - n; let v: number | null = null;
  if (n >= 60) { let W = 0, mx = 0, my = 0; const w = Array.from({ length: n }, (_, i) => 0.5 ** ((n - 1 - i) / 63)); for (let i = 0; i < n; i++) { W += w[i]; mx += w[i] * X[o + i]; my += w[i] * Y[o + i]; } mx /= W; my /= W; let xy = 0, xx = 0, yy = 0; for (let i = 0; i < n; i++) { const p = X[o + i] - mx, q = Y[o + i] - my; xy += w[i] * p * q; xx += w[i] * p * p; yy += w[i] * q * q; } if (xx > 0 && yy > 0) v = xy / Math.sqrt(xx * yy); }
  m.set(k, v); return v;
}
export function realBets(s: Src, a: Acct, day: string): number | null {
  const by = new Map<string, number>(); for (const l of s.legDays) if (l[1] === day && (l[3] === 'shares' || l[3] === 'calls_bought') && (booksOf(a) as string[]).includes(l[0]) && l[5] > 0) by.set(l[2], (by.get(l[2]) ?? 0) + Number(l[5]));
  const T = [...by.keys()], W = sum(T, (t) => by.get(t)!); if (T.length < 2) return null;
  const L = T.map((x) => T.map((y) => (x === y ? 1 : linkOn(s, x, y, day)))), all = L.flatMap((r, i) => r.slice(i + 1)).filter((v): v is number => v != null), avg = all.length ? sum(all, (v) => v) / all.length : 0;
  let q = 0; T.forEach((x, i) => T.forEach((y, j) => { q += (by.get(x)! / W) * (by.get(y)! / W) * (L[i][j] ?? avg); }));
  return q > 0 ? 1 / q : null;
}

/** The real bets a month before a day, with the companies he held then: the one "a month ago" Home and the letters use. */
export function betsAgo(s: Src, a: Acct, day: string): { v: number; n: number } | null {
  const books = booksOf(a) as string[], m = back(day, 1), T = [...new Set(s.legDays.filter((l) => books.includes(l[0]) && l[1] <= m).map((l) => l[1]))].sort(), d = T.pop(); if (!d) return null;
  const v = realBets(s, a, d), n = new Set(s.legDays.filter((l) => l[1] === d && l[3] !== 'hedge' && l[4] !== 0 && books.includes(l[0])).map((l) => l[2])).size; return v == null ? null : { v, n };
}

// ---- the rounds ----
const low = (t: string) => { const n = G[t][2]; return n.charAt(0).toLowerCase() + n.slice(1); };
const sg = (v: number) => (v < -0.05 ? -1 : v > 0.05 ? 1 : 0), end = (l: Line) => last(l.p);
/** These speak of this one session. Until 10:00 only such stories are told, and on another day each says which day it was. */
const TODAY = new Set(['14', '15', '16', '17', '18', '20', '27', '30', '37']);
type Told = { rounds: Record<Mo, Story[]>; x: Ctx } | null;
/** Home and the phone's rows ask for the same stories: they are worked out once per build. */
const TOLD = new WeakMap<Src, Partial<Record<Acct, Told>>>();
export function stories(s: Src, a: Acct): Told { const m = TOLD.get(s) ?? {}; if (!(a in m)) { m[a] = tell(s, a); TOLD.set(s, m); } return m[a]!; }
function tell(s: Src, a: Acct): Told {
  const x = context(s, a); if (!x) return null;
  const { sess, mo, day, min } = x, live = mo === 'open' && x.live, done = mo === 'post' && x.today, wk = mo === 'weekend', on = live || done, past = !live;
  const from = monday(sess), D = dayOf(s, a);
  const path = on ? dayPath(s, a) : null;
  const pts = (t: string) => (wk ? weekPts(s, sess, t, from) : on ? dayPts(s, sess, t) : null);
  const line = (n: string, p: number[] | null): Line | null => (p && p.length > 1 ? { n, p } : null), of = (t: string, n = nm(s, t)) => line(n, pts(t)), ok = (L: (Line | null)[]) => L.filter((l): l is Line => !!l);
  const move = (t: string) => { const n = x.by.get(t); return n ? n.mv[wk ? 'w' : 'd'] : wk ? weekMove(x, t) : quote(s, t).on === sess ? quote(s, t).d : null; };
  const comp: Q[] = [], mkt: Q[] = [], eco: Q[] = [];

  // 33: weekend, who reports in the week to come
  if (wk) {
    const a0 = nextDay(day), z = plus(monday(a0), 4), T = [...new Set(s.earnings.filter((e) => e.d >= a0 && e.d <= z && x.by.has(e.t)).map((e) => e.t))];
    const L = ok(T.slice(0, 4).map((t) => of(t))); if (L.length) eco.push({ id: '33', big: 900, w: T.length === 1 ? `${nm(s, T[0])} reports next week` : `${word(T.length).replace(/^./, (c) => c.toUpperCase())} of your companies report next week`, c: 'w', l: L.length > 1 ? L : ok([L[0], of('QQQ')]) });
  }

  const near = (t: string, from0: string, o: string): Pick<Story, 'l' | 'o'> => { const f = fundOf(s, t); return { l: ok([line(nm(s, t), sincePts(s, sess, t, from0)), f ? line(G[f][0], sincePts(s, sess, f, from0)) : null, ...rivals(s, t).map((r) => line(nm(s, r), sincePts(s, sess, r, from0)))]), o }; };
  for (const n of x.N) {
    const v = s.views?.[n.t], whose = v?.fair_from === 'nik' ? 'your' : 'its', px = n.c.price as number, was = closeOn(closes(s, n.t), plus(sess, -7)), k = nm(s, n.t);
    // 10 and 11: past his highest fair value, or reached the lowest, in the last week
    if (v?.fair_high && px > v.fair_high && was != null && was <= v.fair_high) comp.push({ id: '10', co: n.t, w: `${k} is past ${whose} fair value`, c: 'y', ...near(n.t, back(sess, 12), 'past year') });
    else if (v?.fair_low && px >= v.fair_low && was != null && was < v.fair_low) comp.push({ id: '11', co: n.t, w: `${k} has reached ${whose} fair value`, c: 'g', ...near(n.t, back(sess, 12), 'past year') });
    // 13: it reports tonight. 14: the first trading day after
    const E = s.earnings.filter((e) => e.t === n.t);
    if (trading(day) && min >= 240 && mo !== 'post' && E.some((e) => e.d === day && e.when === 'amc')) comp.push({ id: '13', co: n.t, w: `${k} reports tonight`, c: 'y', ...near(n.t, back(sess, 1), 'past month') });
    if (on && E.some((e) => (e.d === prevDay(sess) && e.when === 'amc') || (e.d === sess && e.when === 'bmo'))) { const m = n.mv.d ?? 0; if (Math.abs(m) >= 0.05) comp.push({ id: '14', co: n.t, w: `${k} ${past ? (m > 0 ? 'rose' : 'fell') : m > 0 ? 'is up' : 'is down'} after its earnings`, c: m > 0 ? 'g' : 'r', ...near(n.t, prevDay(prevDay(prevDay(prevDay(sess)))), 'past week'), big: 90 }); }
  }

  // the market
  const q = move('QQQ'), qd = on ? dayPts(s, sess, 'QQQ') : null, three = () => ok([of('QQQ'), of('SPY'), of('IWM')]);
  if (qd && q != null) {
    const lo = Math.min(...qd), hi = Math.max(...qd);
    if (lo <= -0.25 && q >= 0.1) mkt.push({ id: '15', w: past ? 'QQQ turned up' : 'QQQ is turning up', c: 'g', l: three() });
    if (hi >= LIMIT.back && q <= 0.05) mkt.push({ id: '16', w: past ? 'QQQ gave back its gains' : 'QQQ has given back its gains', c: 'r', l: three() });
    const e = move('QQQE'); if (q >= 0.2 && e != null && e < 0) mkt.push({ id: '18', w: past ? 'Only a few big names rose' : 'Only a few big names are rising', c: 'y', l: ok([of('QQQ'), of('QQQE', 'Its average stock'), of('SPY')]) });
    if (q <= LIMIT.crash) mkt.push({ id: '20', w: `QQQ fell ${Math.abs(q).toFixed(1).replace('.0', '')}%, the hedge check is on`, c: 'r', o: 'past month', l: ok(['QQQ', 'SPY', 'IWM'].map((t) => line(t, sincePts(s, sess, t, back(sess, 1))))) });
  }
  if (on || wk) {
    const g = [...SECTORS, 'IGV', 'IWM'].map((t) => [t, move(t)] as const).filter((r): r is [string, number] => r[1] != null).sort((p, r) => r[1] - p[1]), b = g[0], w = last(g);
    // 17: two groups 2 points apart, one up and one down
    if (on && b && b[1] - w[1] >= LIMIT.groups && b[1] > 0 && w[1] < 0) mkt.push({ id: '17', w: past ? `${G[b[0]][2]} rose while ${low(w[0])} stayed weak` : `${G[b[0]][2]} ${G[b[0]][3] ? 'are' : 'is'} heading higher while ${low(w[0])} ${G[w[0]][3] ? 'stay' : 'stays'} weak`, c: 'w', l: ok([of(b[0], G[b[0]][0]), of(w[0], G[w[0]][0]), of('SPY')]) });
    // 30: the group that led, after the close
    if (done && b && b[1] >= LIMIT.led && (move('SPY') ?? 0) > 0) { const c = x.N.find((n) => fundOf(s, n.t) === b[0] && (n.mv.d ?? 0) > 0); mkt.push({ id: '30', w: `${G[b[0]][1].replace(/^./, (z) => z.toUpperCase())} carried the day`, c: 'g', l: ok([of(b[0], G[b[0]][0]), c ? of(c.t) : null, of('QQQ')]) }); }
  }
  // 19: fear. The last close against the one before
  { const v = quote(s, '^VIX'); if ((on || mo === 'pre') && v.d != null && v.d >= LIMIT.fear && v.on === (on ? sess : v.on)) { const f = prevDay(prevDay(prevDay(prevDay(sess)))), L = ok([line('VIX', sincePts(s, sess, '^VIX', f)), line('QQQ', sincePts(s, sess, 'QQQ', f))]); if (L.length === 2 && end(L[0]) > 0) mkt.push({ id: '19', w: past ? 'Fear picked up' : 'Fear is picking up', c: 'r', l: L, o: 'past week' }); } }
  // 28 and 29: before the open, the futures and the world overnight
  if (mo === 'pre') {
    const F = (['NQ=F', 'ES=F', 'RTY=F'] as const).map((t, i) => line(['QQQ futures', 'SPY', 'IWM'][i], morning(s, day, t))), f = F[0] ? end(F[0]) : 0;
    if (Math.abs(f) >= LIMIT.futures) mkt.push({ id: '28', w: `QQQ futures point ${f > 0 ? 'higher' : 'lower'}`, c: f > 0 ? 'g' : 'r', l: ok(F) });
    const [J, E, H, U] = [['^N225', 'Japan'], ['^GDAXI', 'Germany'], ['^HSI', 'Hong Kong'], ['^FTSE', 'UK']].map(([t, n]) => line(n, morning(s, day, t)));
    if (J && E && sg(end(J)) * sg(end(E)) < 0) mkt.push({ id: '29', w: end(J) > 0 ? 'Asia rose while Europe is soft' : 'Asia fell while Europe is higher', c: end(J) > 0 ? 'g' : 'r', l: ok([J, E, H, U]) });
  }
  // 27: oil and gold
  { const T = (t: string, n: string) => line(n, wk ? sincePts(s, sess, t, from) : mo === 'pre' ? morning(s, day, t) : dayPts(s, sess, t)), O = T('CL=F', 'Oil'), Au = T('GC=F', 'Gold'), $ = T('DX-Y.NYB', 'Dollar'), w = wk ? ' this week' : mo === 'pre' ? ' overnight' : '';
    if (O && Au) { const o = end(O), g = end(Au), L = o >= g ? [O, Au, $] : [Au, O, $]; if (o >= LIMIT.both && g >= LIMIT.both) mkt.push({ id: '27', w: wk || done ? `Oil and gold both rose${w}` : `Oil and gold are both rising`, c: 'g', l: ok(L) }); else if (Math.abs(o) >= LIMIT.oil && Math.abs(o) > Math.abs(g)) mkt.push({ id: '27', w: o > 0 ? `Oil ${wk || done ? 'rose' : 'is up'}${w}, more than gold` : `Oil ${wk || done ? 'fell' : 'is down'}${w}, gold ${g >= 0 ? 'did not' : 'fell less'}`, c: o > 0 ? 'g' : 'r', l: ok([O, Au, $]) }); } }

  // the economy. These stay true until the next number, so they also play in the part of the day that comes next
  const M = s.macro.filter((m) => m.d === day), ev = (c: string) => M.find((m) => m.cat === c && m.t), hm = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5), utc = (t: string) => new Date(Date.parse(s.now) + (hm(t) - min) * 60000).toISOString(), at = (t: string) => { const h = +t.slice(0, 2), m = t.slice(3, 5); return `${((h + 11) % 12) + 1}${m === '00' ? '' : `:${m}`}`; };
  const jobs = ev('jobs'), fed = ev('rates');
  if (jobs && min < hm(jobs.t)) { const L = ok([line('QQQ futures', morning(s, day, 'NQ=F')), line('SPY', morning(s, day, 'ES=F')), line('IWM', morning(s, day, 'RTY=F'))]); if (L.length) eco.push({ id: '24', w: `The jobs report is at ${at(jobs.t)}`, c: 'y', l: L, till: utc(jobs.t), big: 999 }); }
  if (fed && min < hm(fed.t)) { const L = live ? three() : ok([line('QQQ futures', morning(s, day, 'NQ=F')), line('SPY', morning(s, day, 'ES=F')), line('IWM', morning(s, day, 'RTY=F'))]); if (L.length) eco.push({ id: '25', w: `The Fed decides at ${at(fed.t)} PM`, c: 'y', l: L, till: utc(fed.t), big: 999 }); }
  { const T = closes(s, '^TNX'), m1 = closeOn(T, back(sess, 1)), m3 = closeOn(T, back(sess, 3)), qn = quote(s, '^TNX'), now = qn.on === day ? qn.px : closeOn(T, sess), y = closeOn(T, prevDay(sess)), after = fed && min >= hm(fed.t);
    if (now != null && m1 && m3 && (after || Math.abs(now - m1) >= LIMIT.rateMonth || (y != null && now - y >= LIMIT.rateDay)) && now.toFixed(2) !== m1.toFixed(2)) eco.push({ id: after ? '26' : '23', n: Math.round(now * 10), w: `The 10-year rate is ${now.toFixed(2)}%, ${now > m1 ? 'up' : 'down'} from ${m1.toFixed(2)}% a month ago`, c: 'w', big: after ? 999 : Math.abs(now / m1 - 1) * 100, l: [{ n: '10-year rate', p: [...level(s, '^TNX', back(sess, 3), sess).slice(0, -1), rd(now)], u: 2 }, ...([['2-year rate', 'DGS2'], ['30-year mortgage', 'MORTGAGE30US']] as const).map(([n, k]): Line => ({ n, p: thin((s.fred[k] ?? []).filter((r) => r[0] >= back(sess, 3)).map((r) => r[1])), u: 2 })).filter((l) => l.p.length > 3), lev('a month ago', m1, 2)] }); }
  { const C = new Map((s.fred.CPIAUCNS ?? []).map((r) => [r[0].slice(0, 7), r[1]])), ym = (d: string, k: number) => back(`${d.slice(0, 7)}-01`, k).slice(0, 7), y = [...C].flatMap(([d, v]): [string, number][] => { const o = C.get(ym(d, 12)); return o ? [[`${d}-01`, (v / o - 1) * 100]] : []; }), n = y.length, on = (k: number) => y.findIndex((r) => r[0].slice(0, 7) === ym(y[n - 1][0], k));   // by the month itself: October 2025 and 2026 were never published
    if (n > 13) { const [now, m1, m2] = [1, 2, 3].map((i) => y[n - i][1]), i3 = on(3) >= 0 ? on(3) : n - 4, m3 = y[i3][1], fall = now < m1 && m1 < m2, f1 = (v: number) => v.toFixed(1);
      if (now > LIMIT.inflation || fall) { const past3 = f1(now) !== f1(m3) && (fall ? m3 > now : true), k = past3 ? 4 : fall ? 3 : 2, was = k === 4 ? y[i3] : y[n - k], mth = monL(was[0]);
        if (f1(was[1]) !== f1(now)) eco.push({ id: fall ? '22' : '21', w: `Inflation is ${f1(now)}%, ${now > was[1] ? 'up' : 'down'} from ${f1(was[1])}% in ${mth}`, c: 'w', big: Math.abs(now / was[1] - 1) * 100, l: [{ n: 'Inflation', p: thin(y.filter((r) => r[0].slice(0, 7) >= ym(y[n - 1][0], 12)).map((r) => r[1])), u: 1 }, ...([["The Fed’s rate", 'DFEDTARU'], ['10-year rate', 'DGS10']] as const).map(([n, k]): Line => ({ n, p: thin((s.fred[k] ?? []).filter((r) => r[0] >= back(sess, 12)).map((r) => r[1])), u: 2 })).filter((l) => l.p.length > 3), lev(k === 4 ? '3 months ago' : `in ${mth}`, was[1], 1)] }); } } }
  { const A = s.fred.GASREGW ?? [], now = last(A); if (now) { const m1 = closeOn(A, back(now[0], 1)), m3 = closeOn(A, back(now[0], 3)), oil = sincePts(s, sess, 'CL=F', nextDay(back(now[0], 3))), xle = sincePts(s, sess, 'XLE', nextDay(back(now[0], 3))); if (m1 && m3 && oil && Math.abs(now[1] / m1 - 1) * 100 >= LIMIT.gas) eco.push({ id: '38', w: `Gas is ${p2(now[1])}, ${now[1] > m3 ? 'up' : 'down'} from ${p2(m3)} three months ago`, c: 'w', big: Math.abs(now[1] / m3 - 1) * 100, o: 'in 3 months', l: ok([{ n: 'Gas', p: thin([0, ...A.filter((r) => r[0] > back(now[0], 3)).map((r) => (r[1] / m3 - 1) * 100)]) }, line('Oil', oil), line(G.XLE[0], xle)]) }); } }

  // time value is always first. When the calls got clearly more expensive today, it says that instead
  const S = soldLines(s, a), tv: Q[] = [], dayNo = Number(day.replace(/-/g, ''));   // its amounts change every minute: it counts as new once a day
  if (S) {
    const z = last(S.worth), b = last(S.sold), up = on ? -D.parts.cs : 0, days = S.days.length, X = alongDates(S.days);
    if (on && path && up >= z * LIMIT.tvUp && up >= 100) tv.push({ id: '37', n: dayNo, w: `Time value went up ${money(up)} today`, c: 'w', o: 'today', usd: 1, l: [{ n: 'Time value', p: thin(path.cs.map((v) => -v / 1000)), u: 'K' }, { n: 'Your shares', p: thin(path.sh.map((v) => v / 1000)), u: 'K' }] });
    else if (days > 1) tv.push({ id: '36', n: dayNo, w: b >= z ? `You sold ${money(b)} of time value, ${money(z)} is left` : `The calls you sold for ${money(b)} cost ${money(z)} now`, c: 'w', t: 1, usd: 1, l: [{ n: 'Worth now', p: S.worth.map((v) => rd(v / 1000)), u: 'K', x: X }, { n: 'Sold for', p: S.sold.map((v) => rd(v / 1000)), u: 'K', x: X }] });
  }

  // his companies, the market, the economy; the biggest move first; one company once a round
  comp.sort((p, r) => (r.big ?? 50) - (p.big ?? 50));
  if (on) for (const z of [...comp, ...mkt, ...tv]) if (TODAY.has(z.id)) z.day = sess;
  eco.sort((p, r) => (r.big ?? 0) - (p.big ?? 0));
  const seen = new Set<string>(), mine = comp.filter((z) => two(z) && !(z.co && seen.has(z.co)) && (z.co ? seen.add(z.co) : true)).slice(0, 5), rounds = {} as Record<Mo, Story[]>;
  for (const k of ['pre', 'open', 'post', 'weekend'] as Mo[]) {
    // now: everything. The other parts of the day: only what is still true when they come (nothing about "today")
    const A = k === mo ? [mine, mkt, eco] : [eco.filter((z) => !z.till)], R = moreStories(s, x, k, new Set(k === mo ? seen : [])).slice(0, k === mo ? 99 : 8), t = k === mo ? tv : tv.filter((z) => z.id === '36'), out: Q[] = [];
    for (let i = 0; i < Math.max(R.length, ...A.map((l) => l.length)); i++) { for (const l of A) if (l[i]) out.push(l[i]); if (R[i]) out.push(R[i]); }
    rounds[k] = [...t, ...out].filter(two).map(({ big: _b, ...z }) => { const { co2: _d, ...r } = z; return { ...r, ...above(z) }; });
  }
  // 33 of the list of odd days: a goal reached today comes before everything
  const goal = (s.goals ?? []).find((g: any) => x.books.includes(g.book_id) && g.kind === 'value' && g.reached_at && nyDate(g.reached_at) === day);
  if (goal) { const H = s.history.filter((h) => h.book_id === a).slice(-22).map((h) => Number(h.nav) / 1000); rounds[mo].unshift({ id: 'goal', a: 'Your goal', w: `You reached your goal, ${money(goal.target)}`, c: 'g', usd: 1, o: 'your goal', l: [{ n: 'Your money', p: thin([...H.slice(0, -1), ownMoney(s, a) / 1000]), u: 'K' }, { n: 'Your shares', p: thin(s.history.filter((h) => h.book_id === a).slice(-22).map((h) => Number(h.shares_value) / 1000)), u: 'K' }] }); }
  return { rounds, x };
}

export { back };
