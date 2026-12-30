/**
 * Everything the pages are built from, read once per build. `pages_src()` (one database call) gives the accounts, the
 * trades, the prices and the calendar; `sundial` gives the live board, so Home, Sundial and Performance share one sum;
 * `tape` is the outside world. Builders only read this. They never fetch, and never look at the clock except `src.now`.
 */
import { prevDay } from './blend-cal.ts';
export type Acct = 'S' | 'N' | 'T';
export const ACCTS: Acct[] = ['S', 'N', 'T'];
/** Sundial's own names for the accounts. */
export const SD: Record<Acct, 'a' | 'b' | 'ab'> = { S: 'a', N: 'b', T: 'ab' };
export type Leg = 'shares' | 'calls_bought' | 'calls_sold' | 'puts_bought' | 'puts_sold' | 'hedge';
export interface Holding { book_id: 'S' | 'N'; ticker: string; leg: Leg; kind: 'share' | 'call' | 'put'; strike: number | null; expiry: string | null; qty: number; multiplier: number; price: number; priced_at: string | null; value: number; value_before: number; cash: number; made: number; delta_shares: number; iv: number | null; since: string | null }
export interface Trade { book_id: 'S' | 'N'; day: string; at: string; ticker: string; kind: 'share' | 'call' | 'put'; strike: number | null; expiry: string | null; side: string; opens: boolean; leg: Leg; qty: number; multiplier: number; price: number; cash: number; fees: number; realized: number | null; closed_via: string | null }
/** [book, day, ticker, leg, qty, value, cash, fees, made, realized] */
export type LegDay = [('S' | 'N'), string, string, Leg, number, number, number, number, number, number];
export interface AccountDay { book_id: 'S' | 'N'; day: string; value: number; start_value: number; moved_in: number; made: number; dividends: number; interest: number; fees: number; cash: number; market_open: boolean; legs_gap: number }
export interface Src {
  now: string;
  home: Record<Acct, { at: string; p: any }>;
  holdings: Holding[]; trades: Trade[]; legDays: LegDay[]; accountDays: AccountDay[]; history: any[]; ticks: any[] | null;
  closes: Record<string, [string, number][]>;
  companies: Record<string, { name: string; kind: string; industry: string | null; sector: string | null; etf: string | null; rivals: string[] | null; options: boolean }>;
  market: Record<string, any>; sectors: any[]; econ: any[]; macro: any[]; earnings: { t: string; d: string; when: string | null; q: string | null; est: boolean }[];
  targets: Record<string, any>; names: Record<string, any>; views: Record<string, any> | null; /** his low and high from the cash each company makes */ worth: Record<string, { low: number | null; high: number | null; none: 'early' | 'fund' | null }> | null; /** each day's shares and what the options add to their delta */ deltaDays: [string, string, number, number][] | null; viewRanges: { view: string; ord: number; keep_low: number; keep_high: number }[];
  notes: any[] | null; goals: any[] | null; hedge: any[] | null; /** the hedge's target, held steady (forecast-sums.ts) */ target?: import('./forecast-sums.ts').Target | null; hedgeChecks: any[] | null; tech: Record<string, any>; walls: any[]; sync: any[]; dividends: any[]; reports: any[] | null; research: any[];
  /** Sundial's live board per account: `collar` (31 names, bets, kpi, hedge, today, month, read) and `forecast` (betas, drivers, past days, hedge). */
  sd: Record<Acct, { collar: any; forecast: any }>;
  /** Sundial's risk numbers per book. */
  /** The last session's line for every symbol: px, prev, pct, day[]. */
  tape: Record<string, { px: number | null; prev: number | null; pct: number | null; day: number[]; dayT?: [number, number]; at?: number; mi?: number[] }>;
  /** A year of daily closes for funds, rivals and world markets. */
  world: Record<string, [string, number][]>;
  fred: Record<string, [string, number][]>;
  facts: Record<string, any>;
  /** Treasury's notes and bonds (tape.ts), and what the page Right now wrote down during the day (rightnow.ts). */
  auctions?: import('./tape.ts').Auction[] | null; night?: import('./rightnow.ts').Night | null; factsAt?: string | null;
}
/** A page's builder: a pure function from the source to the page's package. */
export type Build = (src: Src, acct: Acct) => unknown;

// ---- shared sums, so two pages never disagree ----
export const booksOf = (a: Acct): ('S' | 'N')[] => (a === 'T' ? ['S', 'N'] : [a]);
/** New York's clock, the slow way: only asked once for every hour, because a day's record asks it hundreds of times. */
const CLOCK = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }), HOUR = 3600_000, AHEAD = new Map<number, number>();
function inNY(iso: string): Date {
  const at = +new Date(iso), h = Math.floor(at / HOUR); if (!Number.isFinite(at)) return new Date(NaN);
  let off = AHEAD.get(h); if (off == null) { const f = CLOCK.formatToParts(h * HOUR), g = (t: string) => Number(f.find((x) => x.type === t)!.value); off = Date.UTC(g('year'), g('month') - 1, g('day'), g('hour') % 24, g('minute')) - h * HOUR; AHEAD.set(h, off); }
  return new Date(at + off);
}
export const nyDate = (iso: string) => { const d = inNY(iso); return Number.isNaN(+d) ? 'Invalid Date' : d.toISOString().slice(0, 10); };
/** New York wall clock of an instant: its date, minutes after midnight and weekday. */
export function nyParts(iso: string) {
  const d = inNY(iso);
  return { day: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes(), wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] };
}
export const sum = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
export const r2 = (x: number) => Math.round(x * 100) / 100;
/** The company's name as the site writes it. */
export const SHORT: Record<string, string> = { GOOGL: 'Alphabet', SPCX: 'SpaceX', ANT: 'Anthropic', T: 'AT&T', JPM: 'JPMorgan', LULU: 'Lululemon', NOW: 'ServiceNow', NVDA: 'Nvidia', F: 'Ford', TLT: 'TLT', SPY: 'SPY', QQQ: 'QQQ' };
/** The analysts' average price target: one number for every page. */
export const targetOf = (s: Src, t: string): number | null => Number(s.facts[t]?.target ?? s.targets[t]?.mean) || null;
export const nameOf = (s: Src, t: string) => SHORT[t] ?? s.companies[t]?.name ?? t;
/** An amount of his money inside a sentence: the site hides what stands in braces when amounts are hidden. */
export function money(v: number, plus = false): string {
  const a = Math.abs(v), m = a < 999.5 ? `$${Math.round(a)}` : a < 99_950 ? `$${(a / 1000).toFixed(1)}K` : a < 999_500 ? `$${Math.round(a / 1000)}K` : `$${(a / 1e6).toFixed(2)}M`;
  return `{${v < 0 ? '−' : plus ? '+' : ''}${m}}`;
}

export type Part = 'sh' | 'cb' | 'cs' | 'pb' | 'ps' | 'he';
export const PART: Record<Leg, Part> = { shares: 'sh', calls_bought: 'cb', calls_sold: 'cs', puts_bought: 'pb', puts_sold: 'ps', hedge: 'he' };
/** What a company made on a day, part by part (the hedge apart). */
export interface NameDay { t: string; sh: number; cb: number; cs: number; pb: number; ps: number }
const zero = (): Record<Part, number> => ({ sh: 0, cb: 0, cs: 0, pb: 0, ps: 0, he: 0 });
/** Whole dollars that still add up: what rounding leaves over goes to the shares. */
function settle(p: Record<Part, number>) {
  const usd = Math.round(p.sh + p.cb + p.cs + p.pb + p.ps + p.he), r = zero();
  for (const k of Object.keys(p) as Part[]) r[k] = Math.round(p[k]);
  r.sh += usd - (r.sh + r.cb + r.cs + r.pb + r.ps + r.he);
  return { usd, parts: r };
}
const BOTH = ['S', 'N'];
/** Is the last session in IBKR's own record yet (it arrives the next morning, a few minutes apart for the two accounts)? */
export const closedDay = (s: Src, day: string, books: string[] = BOTH) => books.every((b) => s.legDays.some((l) => l[1] === day && l[0] === b));
export interface Day { day: string; usd: number; hedge: number; parts: Record<Part, number>; names: NameDay[]; pct: number | null; own: number | null; closed: boolean }
/**
 * The last trading day's money, ONE sum for every page. A day IBKR has reported comes from its record (`legDays`, which
 * adds up to IBKR's own account total to the cent) and never changes again. A day it has not reported yet is Sundial's
 * live board, plus the hedge where the board has none (it counts the hedge only until midnight).
 * usd = the parts added up. names = each company's parts. own = the account's money when the day began.
 * Together is always Sunny and Nicolay added up: their boards are read a moment apart, so a third board would not fit.
 */
export function dayOf(s: Src, acct: Acct): Day {
  if (acct !== 'T') return bookDay(s, acct);
  const [a, b] = [bookDay(s, 'S'), bookDay(s, 'N')], by = new Map<string, NameDay>(), parts = zero();
  // in the order of the board of both, so a list looks the same whoever it is for
  const at = new Map((s.sd.T.collar.names as any[]).map((n, i) => [n.t as string, i]));
  for (const n of [...a.names, ...b.names]) { const o = by.get(n.t); if (o) for (const k of ['sh', 'cb', 'cs', 'pb', 'ps'] as const) o[k] += n[k]; else by.set(n.t, { ...n }); }
  for (const k of Object.keys(parts) as Part[]) parts[k] = a.parts[k] + b.parts[k];
  const usd = a.usd + b.usd, own = a.own != null && b.own != null ? a.own + b.own : null;
  return { day: a.day, usd, hedge: parts.he, parts, names: [...by.values()].sort((p, q) => (at.get(p.t) ?? 999) - (at.get(q.t) ?? 999)), pct: own != null && own > 0 ? (usd / own) * 100 : null, own, closed: a.closed && b.closed };
}
/** The day from `holdings_now`, or null when the positions of the last close are not the ones it starts from (a report that came late). */
function liveDay(s: Src, acct: 'S' | 'N', day: string): Day | null {
  const L = s.holdings.filter((h) => h.book_id === acct), was = prevDay(day); if (!L.length || L.some((h) => !h.since || h.since < was || h.since >= day)) return null;
  const A = s.accountDays.filter((d) => d.book_id === acct && d.day < day), own = A.length ? A.reduce((p, q) => (q.day > p.day ? q : p)).value : null, p = zero(), by = new Map<string, NameDay>();
  for (const h of L) { const k = PART[h.leg], v = Number(h.made) || 0; p[k] += v; if (k === 'he') continue; const n = by.get(h.ticker) ?? { t: h.ticker, sh: 0, cb: 0, cs: 0, pb: 0, ps: 0 }; n[k] += v; by.set(h.ticker, n); }
  const { usd, parts } = settle(p); return { day, usd, hedge: parts.he, parts, names: [...by.values()], pct: own != null && own > 0 ? (usd / own) * 100 : null, own, closed: false };
}
/** A day of one account from IBKR's own record. Only asked for a day that is in it (`closedDay`). */
export function reported(s: Src, acct: 'S' | 'N', day: string): Day {
  const p = zero(), by = new Map<string, NameDay>();
  for (const l of s.legDays) {
    if (l[1] !== day || l[0] !== acct) continue;
    const k = PART[l[3]], v = Number(l[8]) || 0;
    p[k] += v;
    if (k === 'he') continue;
    const n = by.get(l[2]) ?? { t: l[2], sh: 0, cb: 0, cs: 0, pb: 0, ps: 0 };
    n[k] += v; by.set(l[2], n);
  }
  const own = sum(s.accountDays.filter((d) => d.day === day && d.book_id === acct), (d) => d.start_value), { usd, parts } = settle(p);
  return { day, usd, hedge: parts.he, parts, names: [...by.values()], pct: own > 0 ? (usd / own) * 100 : null, own: own || null, closed: true };
}
function bookDay(s: Src, acct: 'S' | 'N'): Day {
  const c = s.sd[acct].collar, day = c.sess as string, t = c.today;
  if (closedDay(s, day, [acct])) return reported(s, acct, day);
  // the live day: his account's own record. What each position is worth now, less IBKR's own value of it at the last close, plus the cash of the
  // day's trades, so the day begins exactly at the value IBKR closed with (Nik, 29 December: the same number on every page). Sundial's board
  // compares options with our own closing prices instead, which was up to one percent of the account off.
  const mine = liveDay(s, acct, day); if (mine) return mine;
  const held = s.holdings.filter((h) => h.leg === 'hedge' && h.book_id === acct && h.since != null && h.since < day);
  const hedge = Math.round(t.hedge ?? sum(held, (h) => h.made));
  const names: NameDay[] = (c.names as any[]).map((n) => ({ t: n.t as string, sh: +n.day.sh || 0, cb: +n.day.cb || 0, cs: +n.day.cs || 0, pb: +n.day.pb || 0, ps: +n.day.ps || 0 }));
  const usd = Math.round(t.usd) + (t.hedge == null ? hedge : 0), k = (q: 'sh' | 'cb' | 'cs' | 'pb' | 'ps') => sum(names, (n) => n[q]);
  const parts: Record<Part, number> = { sh: k('sh'), cb: k('cb'), cs: k('cs'), pb: k('pb'), ps: k('ps'), he: hedge };
  parts.sh += usd - (parts.sh + parts.cb + parts.cs + parts.pb + parts.ps + parts.he);
  return { day, usd, hedge, parts, names, pct: t.nav > 0 ? (usd / t.nav) * 100 : null, own: (t.nav ?? null) as number | null, closed: false };
}
/** Any stretch of days (both ends counted), the same way: IBKR's record, plus the live day when it belongs to it. */
export function spanOf(s: Src, acct: Acct, from: string, to: string) {
  const books = booksOf(acct) as ('S' | 'N')[], by = new Map<string, NameDay>(), parts = zero(); let usd = 0;
  // book by book, so that Together is to the dollar what the two make
  for (const b of books) {
    const p = zero(), put = (t: string, k: Part, v: number) => { p[k] += v; if (k === 'he') return; const n = by.get(t) ?? { t, sh: 0, cb: 0, cs: 0, pb: 0, ps: 0 }; n[k] += v; by.set(t, n); };
    for (const l of s.legDays) if (l[1] >= from && l[1] <= to && l[0] === b) put(l[2], PART[l[3]], Number(l[8]) || 0);
    const d = bookDay(s, b);
    if (!d.closed && d.day >= from && d.day <= to) { const seen = zero(); for (const n of d.names) for (const k of ['sh', 'cb', 'cs', 'pb', 'ps'] as const) { put(n.t, k, n[k]); seen[k] += n[k]; } p.he += d.parts.he; p.sh += d.parts.sh - seen.sh; }
    const r = settle(p); usd += r.usd; for (const k of Object.keys(parts) as Part[]) parts[k] += r.parts[k];
  }
  const own = sum(books.map((b) => s.accountDays.find((x) => x.book_id === b && x.day >= from && x.day <= to)).filter(Boolean) as AccountDay[], (x) => x.start_value);
  return { from, to, usd, hedge: parts.he, parts, names: [...by.values()], own: own || null, pct: own > 0 ? (usd / own) * 100 : null };
}
/** The month of the last session, so far. */
export function monthOf(s: Src, acct: Acct) { const d = s.sd[acct].collar.sess as string; return spanOf(s, acct, `${d.slice(0, 7)}-01`, d); }
/** The trading week of the last session (Monday to that day). */
export function weekOf(s: Src, acct: Acct) { const d = s.sd[acct].collar.sess as string, m = new Date(`${d}T12:00:00Z`); m.setUTCDate(m.getUTCDate() - ((m.getUTCDay() + 6) % 7)); return spanOf(s, acct, m.toISOString().slice(0, 10), d); }
/** Nobody has to say that a hedge ended: it did on the day the last of its short was bought back. Read from the trades, once for every page. */
export function hedgeEnds(s: Src) {
  for (const h of s.hedge ?? []) {
    if (h.ended_on) continue;
    const net = new Map<string, number>();   // short shares put on less bought back, day by day
    for (const t of s.trades) if (t.leg === 'hedge' && t.kind === 'share' && t.book_id === h.book_id && t.ticker === h.ticker && t.day >= h.started_on) net.set(t.day, (net.get(t.day) ?? 0) + (t.opens ? t.qty : -t.qty));
    let left = 0; for (const d of [...net.keys()].sort()) { left += net.get(d)!; if (left <= 0) { h.ended_on = d; break; } }
  }
}
/** Every company and fund the account holds in any form (the hedge apart): the one count every page and letter uses. */
export const heldBy = (s: Src, acct: Acct) => { const b = booksOf(acct) as string[]; return [...new Set(s.holdings.filter((h) => b.includes(h.book_id) && h.leg !== 'hedge' && h.qty !== 0).map((h) => h.ticker))].sort(); };
/** A company's part of the book, in percent: Sundial's rule, the money in shares. Null when he holds it only through options. */
export function partOf(s: Src, acct: Acct) { const m = new Map<string, number | null>(); for (const n of s.sd[acct].collar?.names ?? []) m.set(n.t, n.money ?? null); return m; }
