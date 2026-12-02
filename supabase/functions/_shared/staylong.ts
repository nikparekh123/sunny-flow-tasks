/**
 * Stay-long alerts: when Sundial says it is a good moment for Nik to ADD to NVDA (Nik, 28-29 Nov 2026; timing only since
 * 2 Dec 2026). NVDA in book N. Pure (no I/O), so the function and a test share them.
 *
 *   Rally   the live price reaches yesterday's close + 1 daily SD (yesterday's 30-day IV / root 252), the whole book's
 *           delta at +1 weekly SD would be under zero, and NVDA is not up 30%+ on 21 sessions ago.
 *   Dip     the live price reaches yesterday's close - 1 daily SD while 10%+ under the highest close of the last 63 sessions.
 *   What    TIMING ONLY (Nik, 2 Dec 2026: "Timing only, I size it"): the card says it is a good moment to add, shares or
 *           6-month calls about 10% out, with no count and no amount. Nik picks the mix (shares when cheap or sideways,
 *           calls after a big drop) and the size. Gone the same day: the 500-a-month plan and its limits (gap, pace,
 *           15,000 total), the calls by delta (6 and 12 months), calls out at 45 days, the puts sold against the buys, the
 *           one-week fence (anything bought counts in Sundial's call sizing the same minute) and the score line.
 *   Watch   every minute in the session; the first crossing of the day decides; at most one push a day. A rally card
 *           clears once the trades since leave the book no longer short at +1 weekly SD; either card reads Bought once
 *           NVDA shares or calls are bought that day.
 * The score functions below are kept for research (stayscore.ts); the card no longer shows them.
 * No em dashes in any words written here (Nik).
 */
import { N, RULES } from './sundial.ts';

export const STAY = { from: '2026-11-30', brake: 0.30, dipOff: 0.10, dipLook: 63 };

/** Black-Scholes delta (per share): a call 0..1, a put -1..0. */
export function delta(S: number, K: number, T: number, v: number, put: boolean, r = RULES.r): number {
  if (!(T > 1e-9) || !(v > 0)) return put ? (S < K ? -1 : 0) : (S > K ? 1 : 0);
  const d1 = (Math.log(S / K) + (r + v * v / 2) * T) / (v * Math.sqrt(T));
  return put ? N(d1) - 1 : N(d1);
}

export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86_400_000);

/** The two lines for today: yesterday's close plus and minus 1 daily SD. */
export const lines = (prevClose: number, ivPrev: number) => ({ up: prevClose * (1 + ivPrev / Math.sqrt(252)), down: prevClose * (1 - ivPrev / Math.sqrt(252)) });

/** A monthly expiry: the third Friday, or the Thursday before it when that Friday is a holiday (June 2027: 17th). */
export function isMonthly(e: string): boolean {
  const d = new Date(e + 'T12:00:00Z'), dom = d.getUTCDate(), w = d.getUTCDay();
  return (w === 5 && dom >= 15 && dom <= 21) || (w === 4 && dom >= 14 && dom <= 20);
}
/** The first listed monthly at least `days` calendar days after `day`. */
export const monthlyAfter = (exps: string[], day: string, days: number) => exps.filter(isMonthly).find((e) => daysBetween(day, e) >= days) ?? null;

// ── The score: context only (8 pieces, each -1, 0 or +1) ──
export interface Piece { key: string; label: string; v: -1 | 0 | 1; read: string }
const sma = (a: number[], n: number) => (a.length >= n ? a.slice(-n).reduce((p, q) => p + q, 0) / n : null);
export function rsi(c: number[], n = 14): number | null {
  if (c.length < n + 2) return null;
  let ag = 0, al = 0;
  for (let i = 1; i <= n; i++) { const ch = c[i] - c[i - 1]; ag += Math.max(ch, 0) / n; al += Math.max(-ch, 0) / n; }
  for (let i = n + 1; i < c.length; i++) { const ch = c[i] - c[i - 1]; ag = (ag * (n - 1) + Math.max(ch, 0)) / n; al = (al * (n - 1) + Math.max(-ch, 0)) / n; }
  return al > 0 ? 100 - 100 / (1 + ag / al) : 100;
}
export interface ScoreIn {
  closes: number[];                                   // the name's closes up to yesterday, oldest first (a year or more)
  market: { t: string; closes: number[] }[];          // SPY, QQQ, SMH, each a year or more
  vix: number | null;
  growth: number | null;                              // sales this quarter on a year ago (filed)
  ps: { now: number; median: number } | null;         // price to sales now and its median over the last 3 years
  analysts: { ups: number; downs: number } | null;    // null: no feed
}
const pct = (x: number) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}%`;
export function score(x: ScoreIn): { total: number; pieces: Piece[] } {
  const c = x.closes, last = c.at(-1)!, p: Piece[] = [];
  const m50 = sma(c, 50), m200 = sma(c, 200);
  const tv = m50 && m200 ? (last > m200 && m50 > m200 ? 1 : last < m200 && m50 < m200 ? -1 : 0) : 0;
  p.push({ key: 'trend', label: 'Trend', v: tv, read: !m200 ? 'Not enough closes' : `${last > m200 ? 'Above' : 'Below'} the 200-day, 50-day ${m50! > m200 ? 'above' : 'below'} it` });
  const r = rsi(c);
  p.push({ key: 'stretch', label: 'RSI', v: r == null ? 0 : r < 35 ? 1 : r > 75 ? -1 : 0, read: r == null ? 'Not enough closes' : `RSI ${Math.round(r)}${r > 75 ? ', stretched' : r < 35 ? ', oversold' : ''}` });
  const y = c.slice(-252), lo = Math.min(...y), hi = Math.max(...y), pos = hi > lo ? (last - lo) / (hi - lo) : 0.5;
  p.push({ key: 'range', label: '52-week range', v: pos <= 0.4 ? 1 : pos >= 0.9 ? -1 : 0, read: `${Math.round(pos * 100)}% of the way from the low to the high` });
  const up = x.market.map((m) => { const s = sma(m.closes, 200); return { t: m.t, up: s != null && m.closes.at(-1)! > s }; });
  const nUp = up.filter((u) => u.up).length;
  p.push({ key: 'market', label: 'Market', v: up.length && nUp === up.length ? 1 : nUp === 0 ? -1 : 0, read: up.map((u) => `${u.t} ${u.up ? 'above' : 'below'}`).join(', ') + ' the 200-day' });
  p.push({ key: 'fear', label: 'VIX', v: x.vix == null ? 0 : x.vix >= 25 ? 1 : x.vix <= 13 ? -1 : 0, read: x.vix == null ? 'No reading' : `VIX ${x.vix.toFixed(1)}` });
  p.push({ key: 'growth', label: 'Sales growth', v: x.growth == null ? 0 : x.growth >= 0.2 ? 1 : x.growth < 0 ? -1 : 0, read: x.growth == null ? 'No filing' : `Sales ${pct(x.growth)} on a year ago` });
  const rel = x.ps ? x.ps.now / x.ps.median : null;
  p.push({ key: 'value', label: 'Price to sales', v: rel == null ? 0 : rel < 0.8 ? 1 : rel > 1.25 ? -1 : 0, read: rel == null ? 'Not enough history' : `${x.ps!.now.toFixed(1)}x sales, ${rel.toFixed(2)}x its 3-year median` });
  const a = x.analysts, na = a ? a.ups + a.downs : 0, fr = a && na ? a.ups / na : null;
  p.push({ key: 'analysts', label: 'Analysts', v: fr == null || na < 5 ? 0 : fr >= 0.75 ? 1 : fr <= 0.4 ? -1 : 0, read: !a ? 'No feed since 9 Oct' : `${a.ups} raises, ${a.downs} cuts in 60 days` });
  return { total: p.reduce((s, q) => s + q.v, 0), pieces: p };
}

// ── Sales and price to sales from SEC filings (companyfacts), each number from the day after it was filed ──
type Fact = { start?: string; end: string; val: number; filed: string };
/** Quarterly sales by the date first filed; Q4 = the year less the first nine months. */
export function salesQuarters(gaap: Record<string, any>): { end: string; filed: string; v: number }[] {
  const per = new Map<string, { s: string; e: string; f: string; v: number }>();
  for (const k of ['Revenues', 'SalesRevenueNet', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'SalesRevenueGoodsNet'])
    for (const x of (gaap?.[k]?.units?.USD ?? []) as Fact[]) {
      if (!x.start) continue;
      const key = `${x.start}|${x.end}`, p = per.get(key);
      if (!p || x.filed < p.f) per.set(key, { s: x.start, e: x.end, f: x.filed, v: x.val });
    }
  const q = new Map<string, { f: string; v: number }>(), all = [...per.values()];
  for (const p of all) { const n = daysBetween(p.s, p.e); if (n >= 80 && n <= 100) { const o = q.get(p.e); if (!o || p.f < o.f) q.set(p.e, { f: p.f, v: p.v }); } }
  for (const p of all) {
    const n = daysBetween(p.s, p.e);
    if (n < 350 || n > 380 || q.has(p.e)) continue;
    const nine = all.filter((z) => z.s === p.s && daysBetween(z.s, z.e) >= 260 && daysBetween(z.s, z.e) <= 285).sort((a, b) => (a.f < b.f ? -1 : 1))[0];
    if (nine) q.set(p.e, { f: p.f, v: p.v - nine.v });
  }
  return [...q.entries()].map(([end, z]) => ({ end, filed: z.f, v: z.v })).sort((a, b) => (a.end < b.end ? -1 : 1));
}
/** Shares outstanding by filing date, on today's split basis (the prices are split-adjusted). */
export function sharesOut(dei: Record<string, any>, splits: { d: string; r: number }[]): { filed: string; n: number }[] {
  return ((dei?.EntityCommonStockSharesOutstanding?.units?.shares ?? []) as Fact[])
    .map((x) => ({ filed: x.filed, n: splits.filter((s) => s.d > x.end).reduce((a, s) => a * s.r, x.val) }))
    .sort((a, b) => (a.filed < b.filed ? -1 : 1));
}
/** This quarter's sales on a year ago, and price to sales now against its median over the last 3 years. */
export function fundamentals(day: string, qs: { end: string; filed: string; v: number }[], sh: { filed: string; n: number }[], px: { d: string; c: number }[]) {
  const known = (d: string) => qs.filter((q) => q.filed < d);
  const k = known(day), lastQ = k.at(-1);
  let growth: number | null = null;
  if (lastQ) {
    const prev = k.filter((q) => Math.abs(daysBetween(q.end, lastQ.end) - 364) <= 20).at(-1);
    if (prev && prev.v > 0) growth = lastQ.v / prev.v - 1;
  }
  const psOn = (d: string, c: number) => {
    const kq = known(d), s = sh.filter((x) => x.filed < d).at(-1);
    if (kq.length < 4 || !s) return null;
    const ttm = kq.slice(-4).reduce((a, q) => a + q.v, 0);
    return ttm > 0 ? (c * s.n) / ttm : null;
  };
  const past = px.filter((p) => p.d < day && daysBetween(p.d, day) <= 3 * 365).map((p) => psOn(p.d, p.c)).filter((x): x is number => x != null).sort((a, b) => a - b);
  const now = px.length ? psOn(day, px.at(-1)!.c) : null;
  const ps = now != null && past.length >= 250 ? { now, median: past[Math.floor(past.length / 2)] } : null;
  return { growth, ps };
}
