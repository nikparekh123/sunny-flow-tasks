/**
 * The stories on Home's big chart. Every one is a fixed sentence with real names and numbers filled in, next to something
 * to compare with, and shows only when its own condition is true today. No data or a false condition: no story.
 * The limits are at the top. Kinds are numbered as in the design's list (02-HOME-AND-STORIES), account stories by name.
 */
import { booksOf, dayOf, money, monthOf, nameOf, nyDate, nyParts, spanOf, sum, weekOf, type Acct, type Leg, type Src } from './src.ts';
import { hedge, ownMoney, positions } from './forecast-sums.ts';
import { closeOn, closes, context, num as word, quote, weekMove, type Ctx, type Unit } from './blend-base.ts';
import { moreStories } from './stories-more.ts';
import { weave, whose } from './stories-who.ts';
import { md, monL, monday, nextDay, plus, prevDay, trading, type Mo } from './blend-cal.ts';

export const LIMIT = {
  most: 0.5, softer: 0.2, hedgeDay: -1, month: 1, move: 5, moveWeek: 7, all: 3, allWeek: 5, alike: 1 / 3, still: 1.2, groups: 2, back: 0.5, fear: 10, crash: -3, inflation: 3,
  rateDay: 0.03, rateMonth: 0.1, both: 0.4, oil: 1, futures: 0.5, led: 1, tvUp: 0.03, gas: 5,
  /** how many of the day's stories a round takes, by part of the day; the account's own come on top */ day: { pre: 7, open: 8, post: 6, weekend: 6 } as Record<Mo, number>,
};
/** A line: its name, evenly spaced values (or `x`, 0 to 1, when they are not), its unit when it is not a change in percent, a flat level.
    Units: 1 and 2 = a percent with that many decimals, p = a whole percent, K M B = dollars in thousands, millions, billions, m = millions of things, n = one decimal, c = a count. */
export interface Line { n: string; p: number[]; /** the number beside its end, when it is not the line's own (a price next to lines in percent) */ v?: string; x?: number[]; u?: 1 | 2 | 'p' | '$' | 'K' | 'M' | 'B' | 'm' | 'n' | 'c'; lev?: 1 }
/** Two or three lines, never one: a number says little without another one beside it (Nik, 27 December). A flat level is not a second line.
    w = the words, c = the colour of the first line's end, o = the small label under its name, t = the tint between the first two lines,
    sp = where today is when the line goes on (dotted), mk = the word there, usd = cannot be told without his money, till = true only until then. */
export interface Story { id: string; w: string; c: 'g' | 'r' | 'y' | 'w'; l: Line[]; o?: string; t?: 1 | 'g' | 'r'; sp?: number; mk?: string; usd?: 1; till?: string }
export type Q = Story & { co?: string; co2?: string; big?: number };

/** Four decimals, so the page rounds once, when it writes the number. */
export const rd = (v: number) => (Math.abs(v) >= 100 ? Math.round(v * 1000) / 1000 : Math.round(v * 1e4) / 1e4);
/** At most `n` points, always with the first and the last. */
export const thin = (a: number[], n = 44) => (a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.round((i * (a.length - 1)) / (n - 1))])).map(rd);
const last = <T,>(a: T[]) => a[a.length - 1];
export const lev = (n: string, v: number, u: Line['u']): Line => ({ n, p: [rd(v)], u, lev: 1 });
/** Enough to compare: two lines that move, or it is not told. */
export const two = (z: Story) => z.l.filter((l) => !l.lev).length > 1;
const p2 = (v: number) => `$${v.toFixed(2)}`, st = (v: number) => `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`, n0 = (v: number) => Math.round(v).toLocaleString('en-US');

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
function dayPts(s: Src, sess: string, t: string): number[] | null {
  const q = s.tape[t], end = q?.dayT?.[1] ?? q?.at; if (!q?.prev || (q.day?.length ?? 0) < 6 || !end || nyDate(new Date(end * 1000).toISOString()) !== sess) return null;
  const p = q.day.map((v) => (v / q.prev! - 1) * 100), d = quote(s, t);
  if (d.on === sess && d.d != null) p[p.length - 1] = d.d;
  return thin([0, ...p]);
}
/** The outside world this morning (Asia, Europe, futures): only a line that belongs to `day`. */
function morning(s: Src, day: string, t: string): number[] | null {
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
  if (!on('QQQ')) return null;
  const add = (t: string, real: number, delta: number, into: 'sh' | 'cs' | 'he' | null) => { const f = on(t), e = f ? last(f) : 0; for (let i = 0; i <= N; i++) { const x = i / N, v = f ? delta * f[Math.round(x * (f.length - 1))] + (real - delta * e) * x : real * x; out.all[i] += v; if (into) out[into][i] += v; } };
  const del = (t: string, leg: Leg) => sum(s.holdings.filter((h) => h.ticker === t && h.leg === leg && books.includes(h.book_id)), (h) => h.delta_shares);
  for (const n of d.names) { add(n.t, n.sh, del(n.t, 'shares'), 'sh'); add(n.t, n.cs, del(n.t, 'calls_sold'), 'cs'); add(n.t, n.cb, del(n.t, 'calls_bought'), null); add(n.t, n.pb + n.ps, del(n.t, 'puts_bought') + del(n.t, 'puts_sold'), null); }
  if (d.hedge) add('QQQ', d.hedge, del('QQQ', 'hedge'), 'he');
  for (const k of ['all', 'sh', 'cs', 'he'] as const) out[k][N] = end[k];
  return out;
}

// ---- calls sold: what the calls open on each day were sold for, and what they were worth that day ----
export interface Sold { from: string; days: string[]; sold: number[]; worth: number[] }
const keptSold = new WeakMap<object, Record<string, Sold>>();
export function soldLines(s: Src, a: Acct): Sold | null {
  const c = keptSold.get(s) ?? {}; keptSold.set(s, c); if (c[a]) return c[a];
  const days = [...new Set(s.legDays.filter((l) => (booksOf(a) as string[]).includes(l[0])).map((l) => l[1]))].sort(), S = days.map(() => 0), W = days.map(() => 0), ix = new Map(days.map((d, i) => [d, i]));
  for (const b of booksOf(a)) {
    const T = s.trades.filter((t) => t.book_id === b && t.leg === 'calls_sold').sort((p, q) => (p.at < q.at ? -1 : 1)), pos = new Map<string, { q: number; c: number }>(); let i = 0;
    days.forEach((d, j) => {
      for (; i < T.length && T[i].day <= d; i++) { const t = T[i], k = `${t.ticker}${t.strike}${t.expiry}`, p = pos.get(k) ?? { q: 0, c: 0 }; if (t.opens) { p.q += t.qty; p.c += Math.abs(t.cash) || t.qty * t.price * t.multiplier; } else if (p.q > 0) { const f = Math.min(1, t.qty / p.q); p.c -= p.c * f; p.q = Math.max(0, p.q - t.qty); } pos.set(k, p); }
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
const sg = (v: number) => (v < -0.05 ? -1 : v > 0.05 ? 1 : 0), end = (l: Line) => last(l.p);
type Told = { rounds: Record<Mo, Story[]>; x: Ctx } | null;
/** Home and the phone's rows ask for the same stories: they are worked out once per build. */
const TOLD = new WeakMap<Src, Partial<Record<Acct, Told>>>();
export function stories(s: Src, a: Acct): Told { const m = TOLD.get(s) ?? {}; if (!(a in m)) { m[a] = tell(s, a); TOLD.set(s, m); } return m[a]!; }
function tell(s: Src, a: Acct): Told {
  const x = context(s, a); if (!x) return null;
  const { sess, mo, day, min } = x, live = mo === 'open' && x.live, done = mo === 'post' && x.today, wk = mo === 'weekend', on = live || done, past = !live;
  const from = monday(sess), over = wk ? 'this week' : 'today', D = dayOf(s, a), WK = weekOf(s, a), MN = monthOf(s, a), P = wk ? WK : D, limit = wk ? LIMIT.moveWeek : LIMIT.move, limitAll = wk ? LIMIT.allWeek : LIMIT.all;
  const path = on ? dayPath(s, a) : null, own = D.own ?? 0, pc = (p: number[]) => thin(p.map((v) => (v / own) * 100));
  const pts = (t: string) => (wk ? weekPts(s, sess, t, from) : on ? dayPts(s, sess, t) : null);
  const line = (n: string, p: number[] | null): Line | null => (p && p.length > 1 ? { n, p } : null), of = (t: string, n = nm(s, t)) => line(n, pts(t)), ok = (L: (Line | null)[]) => L.filter((l): l is Line => !!l);
  const move = (t: string) => { const n = x.by.get(t); return n ? n.mv[wk ? 'w' : 'd'] : wk ? weekMove(x, t) : quote(s, t).on === sess ? quote(s, t).d : null; };
  const you: Line | null = wk ? line('You', bookWeek(s, a, from, sess)) : path && own ? line('You', pc(path.all)) : null;
  const book: Q[] = [], comp: Q[] = [], mkt: Q[] = [], eco: Q[] = [];

  // 32 and the market's own: him against QQQ and SPY, this week or today
  if (you) {
    const y = end(you), L = ok([you, of('QQQ'), of('SPY'), of('IWM')]), q = move('QQQ'), p = move('SPY');
    if (L.length === 4 && q != null && p != null) {
      const agree = Math.sign(y - q) === Math.sign(y - p) && sg(q) === sg(p), m = agree ? 'the market' : 'QQQ', T = over;
      const best = (['QQQ', 'SPY', 'IWM'] as const).map((t) => [t, move(t) ?? -99] as const).sort((g, h) => h[1] - g[1])[0];
      if (wk && sg(y) > 0) book.push({ id: 'week', w: q > y ? 'You had a good week, QQQ had a better one' : agree ? 'You had a better week than the market' : 'You had a better week than QQQ', c: 'g', l: L });
      else if (wk && sg(y) <= 0 && best[1] > 0.05) book.push({ id: '32', w: `${best[0]} led the week`, c: 'g', l: ok([of(best[0]), you, best[0] === 'SPY' ? of('QQQ') : of('SPY')]) });
      else if (sg(y) < 0) book.push({ id: 'against', w: sg(q) > 0 ? (past ? `You fell while ${m} rose ${T}` : `You are down while ${m} is up ${T}`) : y > q ? (past ? `You lost less than ${m} ${T}` : `You are down less than ${m} ${T}`) : past ? `You lost more than ${m} ${T}` : `You are down more than ${m} ${T}`, c: y > q && sg(q) < 0 ? 'g' : 'r', l: L });
      else if (sg(y) > 0) book.push({ id: 'against', w: sg(q) < 0 ? (past ? `You rose while ${m} fell ${T}` : `You are up while ${m} is down ${T}`) : y > q ? (past ? `You rose more than ${m} ${T}` : `You are up more than ${m} ${T}`) : past ? `You rose less than ${m} ${T}` : `You are up less than ${m} ${T}`, c: 'g', l: L });
    }
  }
  // 1: a new high. The record starts with the account, so it says since when
  const acc = s.accountDays.filter((d) => (booksOf(a) as string[]).includes(d.book_id)), start = acc.map((d) => d.day).sort()[0], since = md(start);
  if (on || wk) {
    const days = [...new Set(acc.filter((d) => d.day <= sess).map((d) => d.day))].sort(); let ixn = 1; const I = days.map((d) => { const r = acc.filter((z) => z.day === d), b = sum(r, (z) => z.start_value + z.moved_in); if (b > 0) ixn *= 1 + sum(r, (z) => z.made) / b; return ixn; }); if (!D.closed && D.pct != null) I.push(ixn * (1 + D.pct / 100));
    if (I.length > 60 && last(I) >= Math.max(...I) && last(I) > 1) book.push({ id: '1', w: 'Your book is at a new high', c: 'g', l: ok([{ n: 'You', p: thin(I.map((v) => (v - 1) * 100)) }, line('QQQ', sincePts(s, sess, 'QQQ', start)), line('SPY', sincePts(s, sess, 'SPY', start))]), o: `since ${since}` });
  }
  // 2 and 3: one company makes over half of all that was gained, or of all that was lost
  const made = P.names.map((n) => ({ t: n.t, v: n.sh + n.cb + n.cs + n.pb + n.ps })), total = sum(made, (n) => n.v);
  if ((on || wk) && Math.abs(total) > own * 0.002) {
    const up = total > 0, side = made.filter((n) => (up ? n.v > 0 : n.v < 0)), all = sum(side, (n) => n.v), top = [...side].sort((p, q) => Math.abs(q.v) - Math.abs(p.v))[0];
    if (top && top.v / all > LIMIT.most && Math.sign(move(top.t) ?? 0) === Math.sign(total)) {
      const f = fundOf(s, top.t), e = f ? move(f) : null, m = move(top.t)!, same = e != null && Math.sign(e) === Math.sign(m) && Math.abs(e) >= Math.abs(m) * LIMIT.alike, n = nm(s, top.t), g = f ? G[f][1] : '';
      const alone = [e, ...rivals(s, top.t).map(move)].every((v) => v == null || Math.sign(v) !== Math.sign(m) || Math.abs(v) <= Math.abs(m) * 0.6);
      const tail = !f || e == null ? '' : same ? `, with all ${g}` : !alone ? '' : up ? `, its rivals ${past ? 'did not rise' : 'are not rising'} like it` : `, its rivals ${past ? 'did not fall' : 'are not falling'} like it`;
      book.push({ id: up ? '2' : '3', co: top.t, w: up ? `${n} ${past ? 'lifted' : 'is lifting'} you${tail}` : `${n} ${past ? 'was' : 'is'} most of your loss${tail}`, c: up ? 'g' : 'r', l: ok([of(top.t), f ? of(f, G[f][0]) : null, ...rivals(s, top.t).map((r) => of(r))]) });
    }
  }
  // 4: the calls he sold win back a fifth of what the shares lost. 5: the hedge on a day QQQ falls 1% or more
  if (on && path && you) {
    if (D.parts.sh < 0 && D.parts.cs >= -D.parts.sh * LIMIT.softer) book.push({ id: '4', w: `Your calls ${past ? 'softened' : 'are softening'} the fall`, c: 'g', l: ok([you, line('Shares alone', pc(path.sh)), of('QQQ')]) });
    if ((move('QQQ') ?? 0) <= LIMIT.hedgeDay && D.hedge > 0) book.push({ id: '5', w: `The hedge ${past ? 'did' : 'is doing'} its job`, c: 'g', l: ok([{ n: 'With the hedge', p: you.p }, line('Without it', pc(path.all.map((v, i) => v - path.he[i]))), of('QQQ')]) });
  }
  // 6 and 7: this month against QQQ. Always before the open, else in the last week of the month
  { const m0 = `${sess.slice(0, 7)}-01`, y = MN.pct, L = ok([line('You', bookPts(s, a, m0, sess)), line('QQQ', sincePts(s, sess, 'QQQ', m0)), line('SPY', sincePts(s, sess, 'SPY', m0)), line('IWM', sincePts(s, sess, 'IWM', m0))]);
    let e = nextDay(sess); for (let i = 0; i < 4; i++) e = nextDay(e);
    if (y != null && L.length === 4 && (mo === 'pre' || (on || wk) && e.slice(0, 7) !== sess.slice(0, 7))) {
      const q = end(L[1]), d = y - q, near = Math.abs(d) < LIMIT.month;
      if (!near || mo === 'pre') book.push({ id: near ? 'level' : d > 0 ? '6' : '7', w: near ? 'You are level with QQQ this month' : `You are ${d > 0 ? 'ahead of' : 'behind'} QQQ this month`, c: near ? (y < 0 ? 'r' : 'g') : d > 0 ? 'g' : 'r', l: L, o: 'this month' });
    } }
  // 33: weekend, who reports in the week to come
  if (wk) {
    const a0 = nextDay(day), z = plus(monday(a0), 4), T = [...new Set(s.earnings.filter((e) => e.d >= a0 && e.d <= z && x.by.has(e.t)).map((e) => e.t))];
    if (T.length && you) book.push({ id: '33', w: T.length === 1 ? `${nm(s, T[0])} reports next week` : `${word(T.length).replace(/^./, (c) => c.toUpperCase())} of your companies report next week`, c: 'w', l: ok([you, of('QQQ'), of('SPY')]) });
  }

  // 8, 9, 31, 39: a company that moved a lot. Is it only this one, or everyone?
  if (on || wk) for (const n of [...x.N].sort((p, q) => Math.abs(move(q.t) ?? 0) - Math.abs(move(p.t) ?? 0))) {
    const m = move(n.t); if (m == null || Math.abs(m) < limitAll) break; if (s.companies[n.t]?.kind === 'etf') continue;
    const f = fundOf(s, n.t), R = rivals(s, n.t), L = ok([of(n.t), f ? of(f, G[f][0]) : null, ...R.map((r) => of(r))]); if (!L.length || L[0].n !== nm(s, n.t)) continue;
    const e = f ? move(f) : null, V = [e, ...R.map(move)].filter((v): v is number => v != null), up = m > 0, k = nm(s, n.t), g = f ? G[f][1] : '', same = e != null && Math.sign(e) === Math.sign(m) && Math.abs(e) >= Math.abs(m) * LIMIT.alike, far = Math.abs(m) >= limit, hard = V.length > 0 && V.every((v) => Math.sign(v) !== Math.sign(m) || Math.abs(v) <= Math.abs(m) * 0.6);
    let w = '';
    if (same && f) w = wk && up && far && V.every((v) => v < m) ? `${k} led a strong week for ${g}` : up ? (past ? `${k} rose, and so did other ${g}` : `${k} is up, and so are other ${g}`) : past ? `${k} fell, and so did other ${g}` : `${k} is down, and so are other ${g}`;
    else if (!far) continue;
    else if (V.length && V.every((v) => Math.abs(v) <= LIMIT.still)) w = past ? `${k} ${up ? 'rose' : 'fell'} while its rivals barely moved` : `${k} is ${up ? 'up' : 'down'} while its rivals barely moved`;
    else if (e != null && f && Math.sign(e) !== Math.sign(m)) w = past ? `${k} ${up ? 'rose' : 'fell'} while other ${g} ${up ? 'fell' : 'rose'}` : `${k} is ${up ? 'up' : 'down'} while other ${g} are ${up ? 'down' : 'up'}`;
    else if (hard && f) w = up ? (past ? `${k} rose far more than other ${g}` : `${k} is up far more than other ${g}`) : past ? `${k} fell much harder than its rivals` : `${k} is falling much harder than its rivals`;
    else { const z = R.find((r) => { const v = move(r); return v != null && Math.sign(v) === Math.sign(m) && Math.abs(v) > Math.abs(m) * 0.6; }), kk = z ? `${k} and ${nm(s, z)}` : k, b = z ? 'are' : 'is'; w = up ? (past ? `${kk} jumped ${over}` : `${kk} ${b} jumping`) : past ? `${kk} slid ${over}` : `${kk} ${b} sliding`; }
    comp.push({ id: same ? '39' : up ? '9' : done ? '31' : '8', co: n.t, w, c: up ? 'g' : 'r', l: L, big: Math.abs(m) });
  }
  const near = (t: string, from0: string, o: string): Pick<Story, 'l' | 'o'> => { const f = fundOf(s, t); return { l: ok([line(nm(s, t), sincePts(s, sess, t, from0)), f ? line(G[f][0], sincePts(s, sess, f, from0)) : null, ...rivals(s, t).map((r) => line(nm(s, r), sincePts(s, sess, r, from0)))]), o }; };
  for (const n of x.N) {
    const v = s.views?.[n.t], whose = v?.fair_from === 'nik' ? 'your' : 'its', px = n.c.price as number, was = closeOn(closes(s, n.t), plus(sess, -7)), k = nm(s, n.t);
    // 10 and 11: past his highest fair value, or reached the lowest, in the last week
    if (v?.fair_high && px > v.fair_high && was != null && was <= v.fair_high) comp.push({ id: '10', co: n.t, w: `${k} is past ${whose} fair value`, c: 'y', ...near(n.t, back(sess, 12), 'past year') });
    else if (v?.fair_low && px >= v.fair_low && was != null && was < v.fair_low) comp.push({ id: '11', co: n.t, w: `${k} has reached ${whose} fair value`, c: 'g', ...near(n.t, back(sess, 12), 'past year') });
    // 12: his delta in it went below zero with the day's trades: below zero now, and not without them
    const now = n.c.delta?.shares as number | undefined, tr = s.trades.filter((t) => t.day === sess && t.ticker === n.t && x.books.includes(t.book_id) && t.leg !== 'hedge');
    if (on && now != null && now < 0 && tr.length) { const d = sum(tr, (t) => { const h = s.holdings.find((z) => z.book_id === t.book_id && z.ticker === t.ticker && z.strike === t.strike && z.expiry === t.expiry && z.kind === t.kind), one = t.kind === 'share' ? 1 : h && h.qty ? Math.abs(h.delta_shares / h.qty) * (t.kind === 'put' ? -1 : 1) : 0; return (t.side === 'sold' || t.side === 'sell' ? -1 : 1) * t.qty * one; }); if (now - d >= 0) comp.push({ id: '12', co: n.t, w: `${k} has turned negative on delta`, c: 'r', ...near(n.t, back(sess, 1), 'past month') }); }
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
    if (now != null && m1 && m3 && (after || Math.abs(now - m1) >= LIMIT.rateMonth || (y != null && now - y >= LIMIT.rateDay)) && now.toFixed(2) !== m1.toFixed(2)) eco.push({ id: after ? '26' : '23', w: `The 10-year rate is ${now.toFixed(2)}%, ${now > m1 ? 'up' : 'down'} from ${m1.toFixed(2)}% a month ago`, c: 'w', big: after ? 999 : Math.abs(now / m1 - 1) * 100, l: [{ n: '10-year rate', p: [...level(s, '^TNX', back(sess, 3), sess).slice(0, -1), rd(now)], u: 2 }, ...([['2-year rate', 'DGS2'], ['30-year mortgage', 'MORTGAGE30US']] as const).map(([n, k]): Line => ({ n, p: thin((s.fred[k] ?? []).filter((r) => r[0] >= back(sess, 3)).map((r) => r[1])), u: 2 })).filter((l) => l.p.length > 3), lev('a month ago', m1, 2)] }); }
  { const C = new Map((s.fred.CPIAUCNS ?? []).map((r) => [r[0].slice(0, 7), r[1]])), ym = (d: string, k: number) => back(`${d.slice(0, 7)}-01`, k).slice(0, 7), y = [...C].flatMap(([d, v]): [string, number][] => { const o = C.get(ym(d, 12)); return o ? [[`${d}-01`, (v / o - 1) * 100]] : []; }), n = y.length, on = (k: number) => y.findIndex((r) => r[0].slice(0, 7) === ym(y[n - 1][0], k));   // by the month itself: October 2025 and 2026 were never published
    if (n > 13) { const [now, m1, m2] = [1, 2, 3].map((i) => y[n - i][1]), i3 = on(3) >= 0 ? on(3) : n - 4, m3 = y[i3][1], fall = now < m1 && m1 < m2, f1 = (v: number) => v.toFixed(1);
      if (now > LIMIT.inflation || fall) { const past3 = f1(now) !== f1(m3) && (fall ? m3 > now : true), k = past3 ? 4 : fall ? 3 : 2, was = k === 4 ? y[i3] : y[n - k], mth = monL(was[0]);
        if (f1(was[1]) !== f1(now)) eco.push({ id: fall ? '22' : '21', w: `Inflation is ${f1(now)}%, ${now > was[1] ? 'up' : 'down'} from ${f1(was[1])}% in ${mth}`, c: 'w', big: Math.abs(now / was[1] - 1) * 100, l: [{ n: 'Inflation', p: thin(y.filter((r) => r[0].slice(0, 7) >= ym(y[n - 1][0], 12)).map((r) => r[1])), u: 1 }, ...([["The Fed’s rate", 'DFEDTARU'], ['10-year rate', 'DGS10']] as const).map(([n, k]): Line => ({ n, p: thin((s.fred[k] ?? []).filter((r) => r[0] >= back(sess, 12)).map((r) => r[1])), u: 2 })).filter((l) => l.p.length > 3), lev(k === 4 ? '3 months ago' : `in ${mth}`, was[1], 1)] }); } } }
  { const A = s.fred.GASREGW ?? [], now = last(A); if (now) { const m1 = closeOn(A, back(now[0], 1)), m3 = closeOn(A, back(now[0], 3)), oil = sincePts(s, sess, 'CL=F', nextDay(back(now[0], 3))), xle = sincePts(s, sess, 'XLE', nextDay(back(now[0], 3))); if (m1 && m3 && oil && Math.abs(now[1] / m1 - 1) * 100 >= LIMIT.gas) eco.push({ id: '38', w: `Gas is ${p2(now[1])}, ${now[1] > m3 ? 'up' : 'down'} from ${p2(m3)} three months ago`, c: 'w', big: Math.abs(now[1] / m3 - 1) * 100, o: 'in 3 months', l: ok([{ n: 'Gas', p: thin([0, ...A.filter((r) => r[0] > back(now[0], 3)).map((r) => (r[1] / m3 - 1) * 100)]) }, line('Oil', oil), line(G.XLE[0], xle)]) }); } }

  // ---- about the account ----
  const A: Record<string, Q | null> = {};
  // sectors against him
  if (you) { const R = SECTORS.map((t) => [t, move(t)] as const).filter((r): r is [string, number] => r[1] != null).sort((p, r) => r[1] - p[1]), y = end(you), k = R.filter((r) => r[1] < y).length / (R.length || 1);
    if (R.length > 9) { const b = R[0][0], T = [b, ...['SMH', 'XRT', 'XLE'].filter((t) => t !== b)].slice(0, 3), v = past ? 'led' : G[b][3] ? 'lead' : 'leads', place = k >= 1 ? (past ? 'you beat them all' : 'you are ahead of them all') : k >= 0.6 ? (past ? 'you beat most of them' : 'you are near the top') : k > 0.35 ? (past ? 'you were in the middle' : 'you are in the middle') : past ? 'you were near the bottom' : 'you are near the bottom';
      A.sect = { id: 'sectors', w: `${G[b][2]} ${v} the sectors ${over}, ${place}`, c: 'w', o: over, l: ok([you, ...T.map((t) => of(t, G[t][0]))]) }; } }
  A.bets = (on || wk) ? bets(s, x, wk, past, over, pts) : null;
  // since the account's first day: what it made, what the loan cost, what dividends paid
  const IN = -sum(acc, (d) => d.interest), DV = sum(acc, (d) => d.dividends), MA = spanOf(s, a, start, sess).usd, dd = [...new Set(acc.map((d) => d.day))].filter((d) => d <= sess || !closedAfter(s, d)).sort();
  const run = (f: (d: string) => number, e: number, neg = false): number[] => { let t = 0; const p = dd.map((d) => (t += f(d))); if (p.length) p[p.length - 1] = neg ? -e : e; return thin([0, ...p].map((v) => v / 1000)); };
  if (acc.length > 20 && IN > 1) {
    const intL: Line = { n: 'Interest', p: run((d) => -sum(acc.filter((z) => z.day === d), (z) => z.interest), IN), u: 'K' }, byDay = new Map<string, number>(); for (const l of s.legDays) if ((booksOf(a) as string[]).includes(l[0])) byDay.set(l[1], (byDay.get(l[1]) ?? 0) + (Number(l[8]) || 0));
    const g = MA < 0;
    A.grow = { id: 'made', w: g ? `You are down ${money(-MA)} since ${since} and paid ${money(IN)} in interest` : `You made ${money(MA)} since ${since} and paid ${money(IN)} in interest`, c: g ? 'r' : 'g', o: `since ${since}`, t: MA < IN ? 'r' : 'g', usd: 1, l: [{ n: g ? 'You are down' : 'You made', p: run((d) => byDay.get(d) ?? 0, MA), u: 'K' }, intL] };
    if (DV > 1) A.div = { id: 'dividends', w: `Dividends paid you ${money(DV)} since ${since}, ${money(Math.abs(DV - IN))} ${DV >= IN ? 'more' : 'less'} than the interest`, c: DV >= IN ? 'g' : 'r', o: `since ${since}`, t: DV >= IN ? 'g' : 'r', usd: 1, l: [{ n: 'Dividends', p: run((d) => sum(acc.filter((z) => z.day === d), (z) => z.dividends), DV), u: 'K' }, intL] };
  }
  // what he borrowed, against the value of his shares, and what it cost a day over the last week. Not while QQQ is sold short: the
  // cash from that sale makes the loan look smaller than the one IBKR charges for, and a story is true or not told
  { const L5 = acc.filter((d) => d.day > plus(sess, -7) && d.day <= sess), H = s.history.filter((h) => h.book_id === a && h.day <= sess), BO = -sum(booksOf(a).map((b) => last(acc.filter((d) => d.book_id === b))), (d) => d?.cash ?? 0), SH = sum(s.holdings.filter((h) => h.leg === 'shares' && x.books.includes(h.book_id)), (h) => h.value), dy = -sum(L5, (d) => d.interest) / 7;
    if (BO > 0 && SH > 0 && H.length > 10 && dy >= 1 && !hedge(s, a)?.short) { const f = (k: string, e: number, sn = 1) => { const p = H.map((h) => (sn * Number(h[k])) / 1000); p[p.length - 1] = e / 1000; return thin(p); }; A.marg = { id: 'borrowed', w: `You borrowed ${money(BO)} against ${money(SH)} of shares, it costs about ${money(dy)} a day`, c: 'w', o: 'now', t: 'g', usd: 1, l: [{ n: 'Your shares', p: f('shares_value', SH), u: 'K' }, { n: 'Borrowed', p: f('cash', BO, -1), u: 'K' }] }; } }
  // real bets, and a month ago
  { const n = positions(s, a), now = s.sd[a].collar.kpi.bets?.v as number | null, T = [...new Set(s.legDays.filter((l) => x.books.includes(l[0]) && l[1] <= sess).map((l) => l[1]))].sort(), m = back(sess, 1), I = T.filter((d) => d >= (T.filter((e) => e <= m).pop() ?? m)), pick = I.length > 6 ? [0, 0.2, 0.4, 0.6, 0.8].map((f) => I[Math.round(f * (I.length - 1))]) : [], V = pick.map((d) => realBets(s, a, d));
    if (now != null && n > 2 && V.length && V.every((v) => v != null) && pick[0] <= plus(m, 1)) { const f = (v: number) => v.toFixed(1).replace('.0', ''), w = V[0]!; A.real = { id: 'realbets', w: `Your ${n} companies act like ${f(now)} bets, a month ago it was ${f(w)}`, c: 'w', o: 'today', l: [{ n: 'Real bets', p: [...V.map((v) => rd(v!)), now], u: 'n' }, { n: 'Your companies', p: [...pick.map((d) => new Set(s.legDays.filter((l) => l[1] === d && l[3] !== 'hedge' && l[4] !== 0 && x.books.includes(l[0])).map((l) => l[2])).size), n], u: 'c' }, lev('a month ago', w, 'n')] }; } }
  const [w1, w2] = whatIf(s, a, x);

  // time value is always first. When the calls got clearly more expensive today, it says that instead
  const S = soldLines(s, a), tv: Q[] = [];
  if (S) {
    const z = last(S.worth), b = last(S.sold), up = on ? -D.parts.cs : 0, days = S.days.length, X = alongDates(S.days);
    if (on && path && up >= z * LIMIT.tvUp && up >= 100) tv.push({ id: '37', w: `Time value went up ${money(up)} today`, c: 'w', o: 'today', usd: 1, l: [{ n: 'Time value', p: thin(path.cs.map((v) => -v / 1000)), u: 'K' }, { n: 'Your shares', p: thin(path.sh.map((v) => v / 1000)), u: 'K' }] });
    else if (days > 1) tv.push({ id: '36', w: b >= z ? `You sold ${money(b)} of time value, ${money(z)} is left` : `The calls you sold for ${money(b)} cost ${money(z)} now`, c: 'w', t: 1, usd: 1, l: [{ n: 'Worth now', p: S.worth.map((v) => rd(v / 1000)), u: 'K', x: X }, { n: 'Sold for', p: S.sold.map((v) => rd(v / 1000)), u: 'K', x: X }] });
  }

  // his own book, his companies, the market, the economy; the biggest move first; one company once a round
  comp.sort((p, r) => (r.big ?? 50) - (p.big ?? 50));
  eco.sort((p, r) => (r.big ?? 0) - (p.big ?? 0));
  const seen = new Set<string>(), day1: Q[] = [], take = (L: Q[], n: number) => { for (const z of L) { if (n < 1) break; if (!z.l.length || (z.co && seen.has(z.co))) continue; if (z.co) seen.add(z.co); day1.push(z); n--; } };
  take(book, 3);
  // the ones that name a person: only where both accounts are seen. The company behind it is then told of, once
  const who = (k: Mo, told: Set<string>): Q[] => (a === 'T' ? whose(s, x, k, { of: (t, w) => line(nm(s, t), w ? weekPts(s, sess, t, from) : dayPts(s, sess, t)), move: (t, w) => x.by.get(t)?.mv[w ? 'w' : 'd'] ?? null, name: (t) => nm(s, t), seen: told }) : []), mine2 = who(mo, seen); for (const z of mine2) if (z.co) seen.add(z.co);
  take(comp, mo === 'open' ? 3 : 2); take(mkt, 2);
  // quiet only when his own money hardly moved too
  const mine = P.pct;
  if (!day1.length && you && mine != null && Math.abs(mine) >= 0.5) day1.unshift({ id: '34', w: `You ${on && live ? 'are' : 'were'} ${mine < 0 ? 'down' : 'up'} ${Math.abs(mine).toFixed(1)}%${wk ? ' this week' : on && live ? ' today' : ''}`, c: mine < 0 ? 'r' : 'g', l: ok([you, of('QQQ'), of('SPY')]) });
  else if (!day1.length && you) day1.unshift(on && live ? { id: '34', w: 'A quiet day so far', c: 'w', l: ok([you, of('QQQ'), of('SPY')]) } : { id: '34', w: wk ? 'A quiet week' : 'A quiet day', c: 'w', l: ok([you, of('QQQ'), of('SPY')]) });
  // the economy fills what is left, and always gets a place
  day1.push(...eco.slice(0, Math.max(1, LIMIT.day[mo] - day1.length)));
  const ACC: Record<Mo, (Q | null)[]> = { open: [A.sect, A.bets, w1, A.grow, A.div], pre: [A.real, w2 ?? w1, A.marg, A.div], post: [A.bets, A.sect, w2 ?? w1, A.marg, A.real], weekend: [A.bets, A.sect, A.grow, A.marg, w1, A.div, A.real, w2] };
  const lasts = new Set<Q | null>([A.grow, A.div, A.marg, A.real, w1, w2]), rounds = {} as Record<Mo, Story[]>;
  for (const k of ['pre', 'open', 'post', 'weekend'] as Mo[]) {
    // now: everything. The other parts of the day: only what is still true when they come (nothing about "today")
    const N = k === mo ? day1 : eco.filter((z) => !z.till), B = ACC[k].filter((z): z is Q => !!z && z.l.length > 0 && (k === mo || lasts.has(z))), t = k === mo ? tv : tv.filter((z) => z.id === '36');
    // and a few that stay true for days, about companies this round has not told of yet
    const W = k === mo ? mine2 : who(k, new Set()), R = moreStories(s, a, x, k, new Set([...N, ...B, ...W].map((z) => z.co ?? (/^(if|more):/.test(z.id) ? z.id.split(':')[1] : '')).filter(Boolean)));
    const out: Q[] = []; for (let i = 0; i < Math.max(N.length, B.length, R.length); i++) { if (B[i]) out.push(B[i]); if (N[i]) out.push(N[i]); if (R[i]) out.push(R[i]); }
    rounds[k] = weave([...t, ...out].filter(two), W.filter(two)).map(({ co: _c, co2: _d, big: _b, ...z }) => z);
  }
  // 33 of the list of odd days: a goal reached today comes before everything
  const goal = (s.goals ?? []).find((g: any) => x.books.includes(g.book_id) && g.kind === 'value' && g.reached_at && nyDate(g.reached_at) === day);
  if (goal) { const H = s.history.filter((h) => h.book_id === a).slice(-22).map((h) => Number(h.nav) / 1000); rounds[mo].unshift({ id: 'goal', w: `You reached your goal, ${money(goal.target)}`, c: 'g', usd: 1, o: 'your goal', l: [{ n: 'Your money', p: thin([...H.slice(0, -1), ownMoney(s, a) / 1000]), u: 'K' }, { n: 'Your shares', p: thin(s.history.filter((h) => h.book_id === a).slice(-22).map((h) => Number(h.shares_value) / 1000)), u: 'K' }] }); }
  return { rounds, x };
}
const low = (t: string) => { const n = G[t][2]; return n.charAt(0).toLowerCase() + n.slice(1); };
const closedAfter = (s: Src, d: string) => !s.legDays.some((l) => l[1] >= d);

/** His three biggest bets, or his companies one by one when there are fewer than three bets. */
function bets(s: Src, x: Ctx, wk: boolean, past: boolean, over: string, pts: (t: string) => number[] | null): Q | null {
  const k = wk ? 'w' : 'd', B = x.U.filter((u) => u.kind === 'bet').slice(0, 3);
  const mix = (u: Unit): number[] | null => { const L = u.tk.map((t) => ({ w: x.by.get(t)!.w, p: pts(t) })).filter((r): r is { w: number; p: number[] } => !!r.p), W = sum(L, (r) => r.w); if (!L.length || !(W > 0)) return null; const n = 40, at = (p: number[], f: number) => { const q = f * (p.length - 1), i = Math.min(p.length - 2, Math.floor(q)); return p[i] + (p[i + 1] - p[i]) * (q - i); }; const p = Array.from({ length: n + 1 }, (_, i) => sum(L, (r) => r.w * at(r.p, i / n)) / W); if (u.mv[k] != null) p[n] = u.mv[k]!; return thin(p); };
  if (B.length === 3) {
    const L = B.map((u) => ({ n: u.nm, p: mix(u) })).filter((l): l is { n: string; p: number[] } => !!l.p).sort((p, q) => last(q.p) - last(p.p)); if (L.length < 3) return null;
    const be = (n: string) => (B.find((q) => q.nm === n)?.many ? 'are' : 'is'), a = L[0], z = L[2], u = last(a.p), d = last(z.p), w = u > 0 && d < 0 ? (past ? `${a.n} rose, ${z.n} fell` : `${a.n} ${be(a.n)} up, ${z.n} ${be(z.n)} down`) : u > 0 ? (past ? `all rose, ${a.n} most` : `all are up, ${a.n} most`) : past ? `all fell, ${z.n} most` : `all are down, ${z.n} most`, o = u > 0 ? L : [...L].reverse();
    return { id: 'bets', w: `Your 3 big bets ${over}: ${w}`, c: u > 0 ? 'g' : 'r', o: over, l: o };
  }
  const N = x.N.filter((n) => n.mv[k] != null), L = N.map((n) => ({ n: s.companies[n.t]?.kind === 'etf' ? n.t : nameOf(s, n.t), p: pts(n.t) })).filter((l): l is Line => !!l.p).sort((p, q) => end(q) - end(p)); if (N.length < 2 || N.length > 6 || L.length !== N.length) return null;
  const up = L.filter((l) => end(l) > 0).length, c = word(N.length), one = up === 1 || (up > 1 && up < N.length) || up === N.length;
  const w = up === 1 ? `Only ${L[0].n} ${past ? 'rose' : 'is up'} of your ${c} companies ${over}` : up === 0 ? `All ${c} of your companies ${past ? 'fell' : 'are down'} ${over}, ${last(L).n} most` : `${L[0].n} ${past ? 'led' : 'leads'} your ${c} companies ${over}`;
  return { id: 'bets', w, c: one ? 'g' : 'r', o: over, l: (one ? L : [...L].reverse()).slice(0, 4) };
}

/** What if it is called: the nearest strike of each company with calls sold, from his real price line to the strike (dotted, it has not happened).
    What it would make = the strike less what he paid for each share that sells, plus what those calls brought in. Then one where he sold more
    calls than he has shares. Together adds both accounts, like every number there. */
function whatIf(s: Src, a: Acct, x: Ctx): [Q | null, Q | null] {
  interface R { t: string; K: number; ex: string; q: number; sh: number; all: number; px: number; far: number; paid: number | null; got: number | null }
  const names = s.sd[a].collar.names as any[], L: R[] = [];
  for (const t of new Set(s.holdings.filter((h) => (x.books as string[]).includes(h.book_id) && h.leg === 'calls_sold').map((h) => h.ticker))) {
    const H = s.holdings.filter((h) => (x.books as string[]).includes(h.book_id) && h.ticker === t), px = x.by.get(t)?.c.price as number | undefined, C = H.filter((h) => h.leg === 'calls_sold' && h.strike! > (px ?? 0)).sort((p, q) => p.strike! - q.strike! || (p.expiry! < q.expiry! ? -1 : 1)); if (!px || !C.length) continue;
    const c = C[0], n = names.find((z) => z.t === t), G = (n?.callLegs ?? []).filter((g: any) => g.K === c.strike), q = sum(C.filter((h) => h.strike === c.strike), (h) => -h.qty * h.multiplier);
    L.push({ t, K: c.strike!, ex: c.expiry!, q, sh: sum(H.filter((h) => h.leg === 'shares'), (h) => h.qty), all: sum(H.filter((h) => h.leg === 'calls_sold'), (h) => -h.qty * h.multiplier), px, far: c.strike! / px - 1, paid: n?.avgCost ?? null, got: G.length && G.every((g: any) => g.paid != null) && Math.abs(sum(G, (g: any) => g.q * 100) - q) < 1 ? sum(G, (g: any) => g.q * 100 * g.paid) : null });
  }
  const ok = L.filter((r) => r.sh >= r.all && r.paid != null && r.got != null).sort((p, q) => p.far - q.far), over = L.filter((r) => r.sh > 0 && r.all > r.sh).sort((p, q) => (q.all - q.sh) * q.px - (p.all - p.sh) * p.px);
  const ln = (r: R, n: string): Pick<Story, 'l' | 'o' | 'sp' | 'mk'> => {
    const from = back(x.sess, 6), P = closes(s, r.t).filter((d) => d[0] >= from).map((d) => d[1]), b = P[0], p = thin([...P.slice(0, -1), r.px].map((v) => (v / b - 1) * 100), 40), half = (k: number) => Array.from({ length: k }, (_, i) => rd((i / (k - 1)) * 0.5)), f = fundOf(s, r.t) ?? rivals(s, r.t)[0] ?? 'QQQ', g = closes(s, f).filter((d) => d[0] >= from && d[0] <= x.sess).map((d) => d[1]), q = thin(g.map((v) => (v / g[0] - 1) * 100), 40), M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return { l: ok2([{ n, p: [...p, rd((r.K / b - 1) * 100)], x: [...half(p.length), 1], v: st(r.K) }, q.length > 20 ? { n: G[f]?.[0] ?? nm(s, f), p: [...q, last(q), last(q)], x: [...half(q.length), 0.51, 1] } : null, r.paid != null ? { ...lev('You paid', (r.paid / b - 1) * 100, undefined), v: st(Math.round(r.paid * 100) / 100) } : null]), o: `${M[+r.ex.slice(5, 7) - 1]} ${r.ex.slice(0, 4)}`, sp: 0.5 };
  };
  // what his calls need and what he has, day by day
  const gap = (r: R): Line[] => { const D = [...new Set(s.legDays.filter((l) => l[2] === r.t && (x.books as string[]).includes(l[0]) && l[1] <= x.sess).map((l) => l[1]))].sort(), at = (leg: string, m: number) => D.map((d) => sum(s.legDays.filter((l) => l[2] === r.t && l[1] === d && l[3] === leg && (x.books as string[]).includes(l[0])), (l) => Number(l[4]) * m)); return D.length < 5 ? [] : [{ n: 'Your calls need', p: thin([...at('calls_sold', -100).slice(0, -1), r.all]), u: 'c' }, { n: 'Your shares', p: thin([...at('shares', 1).slice(0, -1), r.sh]), u: 'c' }]; };
  const call = (r?: R): Q | null => { if (!r) return null; const n = r.q, k = nm(s, r.t), made = (r.K - r.paid!) * n + r.got!; return { id: `if:${r.t}`, w: `What if ${k} is called at ${st(r.K)}? ${n === r.sh ? `All ${n0(n)}` : `${n0(n)} of your ${n0(r.sh)}`} shares sell and ${made < 0 ? 'lose' : 'make'} ${money(Math.abs(made))}`, c: made < 0 ? 'r' : 'g', usd: 1, ...ln(r, 'Called away') }; };
  const more = (r?: R): Q | null => { if (!r) return null; const k = nm(s, r.t); return { id: `more:${r.t}`, w: `What if ${k} passes ${st(r.K)}? Your ${n0(r.all / 100)} calls need ${n0(r.all)} shares, you have ${n0(r.sh)}`, c: 'w', o: 'now', l: gap(r) }; };
  // a different company each day, the nearest strikes first
  const d = Math.floor(Date.parse(`${x.day}T00:00:00Z`) / 864e5), nth = <T,>(A: T[], i: number): T | undefined => A[(d + i) % (A.length || 1)], O = over.slice(0, 5), C = ok.slice(0, 5);
  if (!C.length) return [more(nth(O, 0)), O.length > 1 ? more(nth(O, 1)) : null];
  return [call(nth(C, 0)), O.length ? more(nth(O.filter((r) => r.t !== nth(C, 0)!.t), 0)) : C.length > 1 ? call(nth(C, 1)) : null];
}
const ok2 = (A: (Line | null)[]) => A.filter((l): l is Line => !!l);
export { back };
