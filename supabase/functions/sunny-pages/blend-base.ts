/** What every part of the lower Home page starts from: the day it is, his companies with their moves, and his bets. */
import { booksOf, nameOf, nyDate, nyParts, sum, type Acct, type Holding, type Src } from './src.ts';
import { betsOf } from './bets.ts';
import { momentOf, monday, plus, prevDay, trading, wdl, type Mo } from './blend-cal.ts';

/** p = before the bell, d = the last session, w = the week of the last session */
export type Basis = 'p' | 'd' | 'w';
export interface Name { t: string; nm: string; /** % of his shares */ w: number; val: number; sh: number; mv: Record<Basis, number | null>; u: number; c: any; H: Holding[] }
export interface Unit { nm: string; kind: 'bet' | 'own' | 'calls'; /** "are", not "is" */ many?: boolean; tk: string[]; w: number; mv: Record<Basis, number | null> }
export interface Ctx { s: Src; a: Acct; c: any; f: any; mo: Mo; day: string; min: number; lday: string; sess: string; base: string; books: string[]; N: Name[]; by: Map<string, Name>; U: Unit[]; live: boolean; today: boolean; hasPre: boolean }

/** r4 is for every percent the page prints: it rounds once, on the page. r1 and r2 are for shapes and for sums of printed numbers. */
export const r1 = (x: number) => Math.round(x * 10) / 10, r2 = (x: number) => Math.round(x * 100) / 100, r4 = (x: number) => Math.round(x * 1e4) / 1e4;
export const pc = (v: number, p = true) => { const a = Math.abs(v).toFixed(1); return `${a === '0.0' ? '' : v < 0 ? '−' : p ? '+' : ''}${a}%`; };
export const and = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
/** Up to three names, then how many more. */
export const few = (a: string[], n = 3) => (a.length <= n + 1 ? and(a) : `${a.slice(0, n).join(', ')} and ${a.length - n} more`);
/** "Treasury bonds are", "Nvidia is". */
export const many = (n: string) => /bonds$|puts$|calls/i.test(n), is = (n: string) => (many(n) ? 'are' : 'is'), was = (n: string) => (many(n) ? 'were' : 'was');
/** Names of bets hold an "and" themselves: "Moderna, then Costco and Pepsi". */
export const then = (a: string[]) => (a.length > 1 && a.some((q) => q.includes(' and ')) ? a.join(', then ') : and(a));
const NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
export const Num = (n: number) => NUM[n] ?? String(n), num = (n: number) => (n ? Num(n).toLowerCase() : 'none');

/** Planned days (inflation, jobs, the Fed), oldest first, without holidays. */
export const plans = (s: Src) => (s.macro as any[]).filter((r) => r.cat !== 'holiday').sort((p, q) => (p.d + (p.t ?? '') < q.d + (q.t ?? '') ? -1 : 1));
/** Daily closes of anything, oldest first: whichever of the two sources goes back further. */
export const closes = (s: Src, t: string): [string, number][] => { const a = s.closes[t] ?? [], b = s.world[t] ?? []; return b.length > a.length ? b : a; };
/** The last close on or before a day. */
export const closeOn = (L: [string, number][], d: string) => { for (let i = L.length - 1; i >= 0; i--) if (L[i][0] <= d) return L[i][1]; return null; };
/** A market's last price and its move: his live feed first, then the day line, then the closes. The day is the market's own
    (a short day in Hong Kong ends the evening before in New York). */
export function quote(s: Src, t: string): { px: number | null; d: number | null; on: string | null } {
  const m = s.market[t], q = s.tape[t], L = closes(s, t);
  const on = (px: number, at: string | null) => (L.length && Math.abs(px / L[L.length - 1][1] - 1) < 5e-4 ? L[L.length - 1][0] : at ? nyDate(at) : L.length ? L[L.length - 1][0] : null);
  if (m?.regular_price != null && m.regular_change_pct != null) return { px: +m.regular_price, d: +m.regular_change_pct, on: on(+m.regular_price, m.regular_time ?? null) };
  if (q?.px != null) return { px: q.px, d: q.pct, on: on(q.px, q.at ? new Date(q.at * 1000).toISOString() : null) };
  const n = L.length; return n > 1 ? { px: L[n - 1][1], d: (L[n - 1][1] / L[n - 2][1] - 1) * 100, on: L[n - 1][0] } : { px: null, d: null, on: null };
}
/** One price for a company on every page: the last real trade of the market feed. Sundial's own share price comes out of the option feed; it can be
    off by a third of a percent and jumps at the full hour (29 Dec: JPMorgan 310.06 while it traded at 311.42). His account's value stays the option feed's. */
export function onePrice(s: Src) {
  for (const a of ['S', 'N', 'T'] as Acct[]) { const c = s.sd[a]?.collar; for (const n of (c?.names ?? []) as any[]) {
    const m = s.market[n.t]; if (m?.regular_price == null || m.regular_change_pct == null || !m.regular_time || nyDate(m.regular_time) !== c.sess) continue;
    n.price = r2(+m.regular_price); n.move = r4(+m.regular_change_pct); if (n.shares && n.avgCost) { n.since = r2((n.price / n.avgCost - 1) * 100); n.sinceUsd = Math.round((n.price - n.avgCost) * n.shares); }
  } }
}
/** The week's move: the last price against the last close before that Monday. */
export function weekMove(x: { s: Src; base: string }, t: string): number | null { const q = quote(x.s, t), b = closeOn(closes(x.s, t), x.base); return q.px && b ? (q.px / b - 1) * 100 : null; }

export function context(s: Src, a: Acct): Ctx | null {
  const c = s.sd[a]?.collar, f = s.sd[a]?.forecast; if (!c?.names?.length) return null;
  const { day, min } = nyParts(s.now), mo = momentOf(day, min), lday = min < 240 ? plus(day, -1) : day, sess = c.sess as string, base = prevDay(monday(sess)), books = booksOf(a) as string[];
  const ext = (t: string) => { const m = s.market[t]; return mo === 'pre' && m?.pre_change_pct != null && m.ext_time && nyDate(m.ext_time) === day ? +m.pre_change_pct : null; };
  const tot = sum(c.names as any[], (n) => n.value);
  const N: Name[] = (c.names as any[]).map((n) => {
    // the price feed first: Sundial's own price can stand still for hours (28 Dec: Lucid at 2.79 while it closed at 2.86)
    const b = closeOn(closes(s, n.t), base), q = quote(s, n.t), now = q.on === sess && q.px != null && q.d != null, px = now ? q.px : n.price;
    return { t: n.t, nm: nameOf(s, n.t), w: tot ? (n.value / tot) * 100 : 0, val: n.value, sh: n.shares, mv: { p: ext(n.t), d: now ? q.d : n.move ?? null, w: b && px ? (px / b - 1) * 100 : null }, u: -1, c: n, H: s.holdings.filter((h) => h.ticker === n.t && books.includes(h.book_id) && h.leg !== 'hedge') };
  }).sort((p, q) => q.w - p.w || (q.val - p.val));
  const by = new Map(N.map((n) => [n.t, n])), held = N.filter((n) => n.sh > 0);
  const size = (tk: string[]) => sum(tk.map((t) => by.get(t)!), (n) => n.w), order = (tk: string[]) => tk.filter((t) => by.get(t)?.sh).sort((p, q) => by.get(q)!.w - by.get(p)!.w);
  const mvOf = (tk: string[], k: Basis) => { const L = tk.map((t) => by.get(t)!).filter((n) => n.mv[k] != null), W = sum(L, (n) => n.w); return L.length ? (W ? sum(L, (n) => n.w * n.mv[k]!) / W : sum(L, (n) => n.mv[k]!) / L.length) : null; };
  const unit = (nm: string, kind: Unit['kind'], tk: string[]): Unit => ({ nm, kind, tk, w: size(tk), mv: { p: mvOf(tk, 'p'), d: mvOf(tk, 'd'), w: mvOf(tk, 'w') } });
  const groups = betsOf(s, a).map((b) => ({ ...b, tk: order(b.tk) })).filter((b) => b.tk.length > 1), inG = new Set(groups.flatMap((b) => b.tk));
  const U = [...groups.map((b) => ({ ...unit(b.n, 'bet', b.tk), many: b.many })), ...held.filter((n) => !inG.has(n.t)).map((n) => unit(n.nm, 'own', [n.t]))].sort((p, q) => q.w - p.w);
  const co = N.filter((n) => !(n.sh > 0)).map((n) => n.t); if (co.length) U.push(unit('Calls only', 'calls', co));
  U.forEach((u, i) => u.tk.forEach((t) => { by.get(t)!.u = i; }));
  return { s, a, c, f, mo, day, min, lday, sess, base, books, N, by, U, live: mo === 'open' && sess === day, today: sess === lday, hasPre: N.filter((n) => n.mv.p != null).length > N.length / 2 };
}
/** The words for a stretch: "today", "this week", "before the bell", or the weekday when the last session was not today. */
export function words(x: Ctx, k: Basis) {
  const wk = trading(x.day) || monday(x.day) === monday(x.sess) || x.mo === 'weekend';
  if (k === 'w') return { on: wk ? 'this week' : 'that week', Day: 'This week' };
  if (k === 'p') return { on: 'before the bell', Day: 'Pre-market' };
  return x.today ? { on: 'today', Day: 'Today' } : { on: `on ${wdl(x.sess)}`, Day: wdl(x.sess) };
}
/** How closely two lists of daily moves went together (nulls left out), and over how many days. */
export function corr(a: (number | null)[], b: (number | null)[]) {
  let n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
  for (let i = 0; i < a.length; i++) { const p = a[i], q = b[i]; if (p == null || q == null) continue; n++; sx += p; sy += q; xx += p * p; yy += q * q; xy += p * q; }
  const d = Math.sqrt((n * xx - sx * sx) * (n * yy - sy * sy)); return { days: n, r: n > 2 && d > 0 ? (n * xy - sx * sy) / d : 0 };
}
/** Daily moves of anything on the given days (points instead of a percent for a rate). */
export function moves(L: [string, number][], days: string[], pts = false) { const m = new Map<string, number>(); for (let i = 1; i < L.length; i++) m.set(L[i][0], pts ? L[i][1] - L[i - 1][1] : L[i][1] / L[i - 1][1] - 1); return days.map((d) => m.get(d) ?? null); }
