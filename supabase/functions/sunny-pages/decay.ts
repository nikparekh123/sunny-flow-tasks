/**
 * What the calls he sold cost on each later day, while the stocks and the volatility stay as they are now. The dotted line and the
 * bars of Calls sold ("Ahead"). Every call on its own (Black Scholes), then added up: a straight line of today's theta would be
 * wrong, because theta changes every day. The volatility is found from the price of each call, so the line starts at exactly what
 * the calls cost now. (IBKR sends no volatility; the one mp-refresh works out from the same prices agrees to a tenth of a point.)
 */
import { nyParts, type Src } from './src.ts';

/** The interest rate in the sums, the one place it stands: the Fed's own, as FRED has it. */
export const rateOf = (s: Src): number => (Number(s.fred?.DFEDTARU?.at(-1)?.[1]) || 4.25) / 100;

/** A call he sold: the stock now, the strike, the last day, for how many shares, and what they all cost to buy back now. No price = null. */
export interface Call { px: number | null; k: number; e: string; n: number; now: number | null }
export interface Ahead {
  /** Months until the last one ends, and the end dates in months from now, in the order they were asked for. */ last: number; ends: number[];
  /** What they cost, at even steps from now to the end. */ g: number[];
  /** What becomes his in each month from today. Together: what they cost now (less what a stock over its strike is worth at the end, which never becomes his). */ M: number[];
  /** The month's name under the first bar, 0 to 11. */ m0: number;
  /** What a day takes off them now. */ day: number;
  /** Calls without a price: left out of everything here, never guessed. */ miss: number;
}

const DAY = 864e5, STEPS = 200;
const nd = (x: number) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), p = 0.3989422804 * Math.exp((-x * x) / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - p : p; };
/** One share's worth of a call with T years to go. */
export function price(S: number, K: number, T: number, v: number, r: number): number {
  if (T <= 0) return Math.max(S - K, 0);
  const q = v * Math.sqrt(T), d = (Math.log(S / K) + (r + (v * v) / 2) * T) / q;
  return S * nd(d) - K * Math.exp(-r * T) * nd(d - q);
}
/** The volatility that gives a call this price, or null when no volatility does (a price older than the stock's). */
export function ivOf(p: number, S: number, K: number, T: number, r: number): number | null {
  if (p <= price(S, K, T, 0.01, r) || p >= S) return null;
  let a = 0.01, b = 6; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (price(S, K, T, m, r) > p) b = m; else a = m; }
  return b < 5.99 ? (a + b) / 2 : null;
}
/** Years until the close of a call's last day. On that day itself at least a few hours are left. */
export function yearsTo(e: string, now: string): number { const z = Date.parse(`${e}T21:00:00Z`), close = nyParts(new Date(z).toISOString()).min === 1020 ? z - 3600_000 : z; return Math.max(0.25, (close - Date.parse(now)) / DAY) / 365; }

export function ahead(C: Call[], E: string[], now: string, r: number): Ahead | null {
  const ok = C.filter((c) => c.px != null && c.px > 0 && c.now != null && c.now > 0), miss = C.filter((c) => !ok.includes(c)).reduce((a, c) => a + Math.round(c.n / 100), 0);
  if (!ok.length) return null;
  const Q = ok.map((c) => { const T = yearsTo(c.e, now); return { c, T, v: ivOf(c.now! / c.n, c.px!, c.k, T, r), over: Math.min(c.now!, Math.max(0, c.px! - c.k) * c.n) }; });
  /** What one costs m months from now. Without a volatility nothing is known about its way down: it stays until it ends. */
  const at = (q: (typeof Q)[number], m: number) => { const T = q.T - m / 12; return T <= 1e-9 ? 0 : m === 0 || q.v == null ? q.c.now! : price(q.c.px!, q.c.k, T, q.v, r) * q.c.n; };
  const all = (m: number) => Q.reduce((a, q) => a + at(q, m), 0), last = Math.max(...Q.map((q) => q.T)) * 12, n = Math.max(1, Math.ceil(last - 0.1));
  // a month's share of each: until it ends, then only what stood over the stock's own price is his
  const part = (a: number, b: number) => Q.reduce((s, q) => { const end = q.T * 12; return a >= end ? s : s + Math.max(0, at(q, a) - (b >= end ? q.over : at(q, b))); }, 0);
  const exact = Array.from({ length: n }, (_, i) => part(i, i === n - 1 ? Math.max(last, n) : i + 1)), M = exact.map(Math.round), left = Math.round(Q.reduce((a, q) => a + q.c.now! - q.over, 0)) - M.reduce((a, v) => a + v, 0);
  M[M.indexOf(Math.max(...M))] += left;   // a dollar or two of rounding, so the bars add up
  const mid = new Date(Date.parse(`${nyParts(now).day}T12:00:00Z`) + 15 * DAY), r3 = (v: number) => Math.round(v * 1000) / 1000;
  return { last: r3(last), ends: E.map((e) => r3(yearsTo(e, now) * 12)), g: Array.from({ length: STEPS + 1 }, (_, i) => Math.round(all((last * i) / STEPS))), M, m0: mid.getUTCMonth(), day: Math.round(all(0) - all(12 / 365)), miss };
}
