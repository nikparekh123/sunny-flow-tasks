/**
 * Sundial 1.0: the selling engine's rules, pure (no I/O), so the function, a test and any later reader share them.
 * Agreed with Nik on 25 Nov 2026, one rule at a time; the spec and the evidence are docs/SUNDIAL.md. Names: NVDA and
 * SpaceX (SPCX) in book N, same rules. Nik decides what to BUY; Sundial decides what to SELL.
 *
 *   Calls: at 3:45 PM ET (15 minutes before the close) every trading day, on the expiry a week out (Mon, Wed and Fri
 *          until 1 Dec 2026, when Nik: "We dont need to wait for Mon Wed and Friday").
 *          Strike from the 11 Nov tables (the week's move in weekly SD, the trend, IV rich or cheap; cheap wins when
 *          the 20-day real moves beat the IV). Count: the most that keep the whole book from losing money at any rise
 *          from 0 to +20% at any close in the next 5 trading days (sold legs in full, bought legs only what the move
 *          does to them, not their decay). No calls on an expiry that spans an earnings report. A call worth half or
 *          less of its sale price at 3:45 PM on trading day 1 or 2 after the sale: buy back, leave that expiry empty.
 *          In the money: hold to expiry; then buy back and sell again (shares go only from lots held over a year).
 *   Puts:  2 on each new expiry (1 SD in an earnings week); on a big drop (2 daily SD under yesterday's close, live)
 *          up to the cap on the expiry a week out; never more than 30 sold puts open. In the money: hold; at expiry
 *          take the shares if the strike is under the average cost, else buy back and sell again.
 * No em dashes in any words written here (Nik).
 */

/** expiryCap (25 Nov 2026, from data, Nik: "it needs to be with risk and data, not a personal choice"): no expiry takes
    more than half the calls the +20% test allows a book with no calls sold. NVDA since 2010, 1,500 shares: no cap
    +$284K with a worst week of -$88K; half +$328K, -$61K; a third +$272K, -$55K; a quarter +$229K, -$46K. */
export const RULES = { up: 0.2, horizons: 5, putsNormal: 2, putCap: 30, earlyKept: 0.5, earlyDays: 2, dropSd: 2, expiryCap: 0.5, r: 0.04, atmGap: 0.5 };

// ── Black-Scholes (no dividends) ──
export const N = (x: number): number => {
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
};
export function bs(S: number, K: number, T: number, v: number, put: boolean, r = RULES.r): number {
  if (!(T > 1e-9) || !(v > 0)) return Math.max(0, put ? K - S : S - K);
  const sq = v * Math.sqrt(T), d1 = (Math.log(S / K) + (r + v * v / 2) * T) / sq, d2 = d1 - sq;
  const c = S * N(d1) - K * Math.exp(-r * T) * N(d2);
  return put ? c - S + K * Math.exp(-r * T) : c;
}
export function ivFrom(px: number, S: number, K: number, T: number, put: boolean): number | null {
  const intr = Math.max(0, put ? K - S : S - K);
  if (!(px > intr + 0.005) || !(T > 0)) return null;
  let lo = 0.01, hi = 5;
  for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (bs(S, K, T, m, put) < px) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// ── Trading time ──
export const addDays = (d: string, n: number) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const isWeekday = (d: string) => { const w = new Date(d + 'T12:00:00Z').getUTCDay(); return w !== 0 && w !== 6; };
/** Trading days after `a` through `b` (weekends and `closed` days left out). */
export function tdays(a: string, b: string, closed: Set<string>): number {
  let n = 0;
  for (let d = addDays(a, 1); d <= b; d = addDays(d, 1)) if (isWeekday(d) && !closed.has(d)) n++;
  return n;
}
/** The next `n` trading days after `a`. */
export function nextTdays(a: string, n: number, closed: Set<string>): string[] {
  const out: string[] = [];
  for (let d = addDays(a, 1); out.length < n; d = addDays(d, 1)) if (isWeekday(d) && !closed.has(d)) out.push(d);
  return out;
}
/** Years for pricing: trading days to the expiry over 252; on the expiry day itself the minutes left of the session. */
export function yrs(from: string, ex: string, closed: Set<string>, minsLeft = 0): number {
  const n = tdays(from, ex, closed);
  return (n + Math.max(0, minsLeft) / 390) / 252;
}

// ── The 11 Nov tables, with Sundial's two overrides (cheap wins; earnings = no calls, puts 1 SD) ──
export type Trend = 'up' | 'mid' | 'down';
export interface Signals {
  S: number; z: number; trend: Trend; d52: number | null; iv30: number; hv20: number | null; rank: number;
  rich: boolean; cheap: boolean; freak: boolean; ma50: number | null; ma200: number | null;
}
export interface SigIn {
  S: number; prevClose: number;
  /** Stored closes, oldest first, up to yesterday (today's live price is S). */
  closes: number[];
  /** The 30-day IV today, and on the day 4 sessions back (the base of the week's move), and the saved IV history. */
  iv30: number; iv5: number; ivHist: number[];
}
export function signals(x: SigIn): Signals {
  const c = x.closes, S = x.S, all = [...c, S];
  const S5 = c.length >= 4 ? c[c.length - 4] : c[0];
  const w = x.iv5 * Math.sqrt(5 / 252), z = Math.log(S / S5) / w;
  const avg = (a: number[]) => a.reduce((p, q) => p + q, 0) / a.length;
  const ma50 = c.length >= 50 ? avg(c.slice(-50)) : null, ma200 = c.length >= 200 ? avg(c.slice(-200)) : null;
  const trend: Trend = !ma50 ? 'mid' : S <= ma50 ? 'down' : ma200 && S > ma200 ? 'up' : 'mid';
  let hv20: number | null = null;
  if (all.length >= 21) {
    const r: number[] = []; for (let i = all.length - 20; i < all.length; i++) r.push(Math.log(all[i] / all[i - 1]));
    const mu = avg(r); hv20 = Math.sqrt(r.reduce((a, b) => a + (b - mu) ** 2, 0) / (r.length - 1) * 252);
  }
  const lo52 = Math.min(...c.slice(-252), S);
  const d52 = lo52 > 0 ? Math.log(S / lo52) / (x.iv30 * Math.sqrt(5 / 252)) : null;
  const yr = x.ivHist.length ? x.ivHist : [x.iv30];
  const lo = Math.min(...yr, x.iv30), hi = Math.max(...yr, x.iv30), rank = hi > lo ? (x.iv30 - lo) / (hi - lo) * 100 : 50;
  const ratio = hv20 ? x.iv30 / hv20 : 1;
  // ⚠ CHEAP WINS (Nik, 25 Nov 2026): when the stock moves more than its IV, the options are cheap whatever the rank.
  const cheapWins = hv20 != null && hv20 > x.iv30;
  const rich = !cheapWins && (rank >= 70 || ratio >= 1.3);
  const cheap = cheapWins || (!rich && (rank <= 20 || ratio <= 1.0));
  return { S, z, trend, d52, iv30: x.iv30, hv20, rank, rich, cheap, freak: S / x.prevClose - 1 >= 0.2, ma50, ma200 };
}
/** The call's SD distance, or null in an earnings week (no calls). */
export function callSd(s: Signals, earnings: boolean): number | null {
  if (earnings) return null;
  const z = s.z;
  let k = s.freak ? 0 : z >= 2 ? 0.25 : z >= 1 ? 0.5 : z <= -2 ? 0.5 : z <= -1 ? 0.75 : s.trend === 'up' ? 0.75 : 0.5;
  if (s.rich) k -= 0.25; else if (s.cheap) k += 0.25;
  return Math.round(Math.min(1.25, Math.max(s.freak ? 0 : 0.25, k)) * 4) / 4;
}
/** The put's SD distance (-0.25 = one strike in the money); 1 in an earnings week. */
export function putSd(s: Signals, earnings: boolean): number {
  if (earnings) return 1;
  const z = s.z, t = s.trend;
  let k: number;
  if (z <= -2) k = t === 'up' ? -0.25 : t === 'mid' ? 0 : s.d52 == null ? 0.5 : s.d52 < 1 ? 0 : s.d52 < 2 ? 0.25 : 0.5;
  else if (z <= -1) k = t === 'up' ? 0.5 : t === 'mid' ? 0.75 : 1;
  else if (z >= 1) k = 1;
  else k = t === 'up' ? 0.75 : 1;
  const tab = k;
  if (s.rich) k -= 0.25; else if (s.cheap) k += 0.25;
  return Math.round(Math.min(1, Math.max(tab === -0.25 ? -0.25 : 0, k)) * 4) / 4;
}
/** The strike k SD from S on an expiry whose own IV is `iv` and time T, snapped to the listed strikes when given. */
export function strikeAt(S: number, k: number, iv: number, T: number, put: boolean, listed: number[] = []): number {
  if (put && k < 0) { const up = listed.filter((x) => x > S).sort((a, b) => a - b)[0]; return up ?? Math.ceil(S); }
  const K = S * Math.exp((put ? -k : k) * iv * Math.sqrt(Math.max(T, 1 / 252)));
  return listed.length ? listed.reduce((a, b) => (Math.abs(b - K) < Math.abs(a - K) ? b : a)) : Math.round(K * 2) / 2;
}

/** The at-the-money call (NVDA, SPCX, TLT): never in the money, never just out of it. The first listed strike at least
    RULES.atmGap ($0.50) above the price (Nik, 7 Dec 2026: "if the strike price for Nvidia is 129.12, it should suggest
    130, or if it's 129.85, then it should suggest 131. We don't want to be going just in the money"). */
export function atmCall(S: number, listed: number[] = []): number {
  const min = S + RULES.atmGap, up = listed.filter((x) => x >= min - 1e-9).sort((a, b) => a - b)[0];
  return up ?? Math.ceil(min);
}

// ── The +20% test ──
export interface Leg { type: 'call' | 'put'; K: number; ex: string; n: number; side: 1 | -1; iv: number }
export interface TestOut { ok: boolean; worst: number; at: number; day: string }
/** The legs (no shares) at every point of the test: the next 5 closes x 21 steps from 0 to +up, as test20 counts them.
    v[h * 21 + p] is the legs' result, dS the move in the price there. Each point is linear in a leg's count and in the
    shares, so the counts that pass are solved in one pass (room, needShares, needCalls) instead of searched for. */
interface Grid { hs: string[]; v: Float64Array; dS: Float64Array }
function gridOf(S0: number, legs: Leg[], today: string, closed: Set<string>, minsLeft: number, up: number): Grid {
  const hs = nextTdays(today, RULES.horizons, closed), v = new Float64Array(hs.length * 21), dS = new Float64Array(hs.length * 21);
  const now = legs.map((l) => (l.side < 0 ? bs(S0, l.K, yrs(today, l.ex, closed, minsLeft), l.iv, l.type === 'put') : 0));
  hs.forEach((h, hi) => {
    const T = legs.map((l) => (l.ex < h ? 0 : yrs(h, l.ex, closed)));
    const base = legs.map((l, i) => (l.side > 0 ? bs(S0, l.K, T[i], l.iv, l.type === 'put') : 0));
    // 21 steps from 0 to the test size (RULES.up: +20% for NVDA and SPCX; a name's own size elsewhere)
    for (let p = 0; p <= 20; p++) {
      const S = S0 * (1 + up * p / 20);
      let x = 0;
      legs.forEach((l, i) => {
        const b = bs(S, l.K, T[i], l.iv, l.type === 'put');
        x += l.side < 0 ? l.n * 100 * (now[i] - b) : l.n * 100 * (b - base[i]);
      });
      v[hi * 21 + p] = x; dS[hi * 21 + p] = S - S0;
    }
  });
  return { hs, v, dS };
}
/** The worst point of a grid with `shares` and `k` x a one-contract grid added (first worst point, as test20 always read). */
function worstOf(g: Grid, shares: number, one: Grid | null = null, k = 0): TestOut {
  let worst = Infinity, at = 0, day = g.hs[0] ?? '';
  for (let i = 0; i < g.v.length; i++) {
    const x = shares * g.dS[i] + g.v[i] + (one ? k * one.v[i] : 0);
    if (x < worst) { worst = x; at = i % 21; day = g.hs[Math.floor(i / 21)]; }
  }
  return { ok: worst >= 0, worst, at, day };
}
/** The whole book (shares + every leg) at every rise from 0 to +20% at the close of each of the next 5 trading days,
    against now. Sold legs count in full (from today's value: their premium is the cushion); bought legs only what the
    move does to them (their value at the risen price less their value at today's price, both on that day). */
export function test20(S0: number, shares: number, legs: Leg[], today: string, closed: Set<string>, minsLeft: number, up = RULES.up): TestOut {
  return worstOf(gridOf(S0, legs, today, closed, minsLeft, up), shares);
}
/** The most calls at K on `ex` that still pass. Each point of the test is linear in the count, so the answer is the
    smallest (book's result / one call's loss) over the points where a call loses (7 Dec 2026: was a doubling search of
    10 to 16 tests, over the edge server's 2 s compute limit on the Together board; the same count). */
export function room(S0: number, shares: number, legs: Leg[], K: number, ex: string, iv: number, today: string, closed: Set<string>, minsLeft: number, max = 150, up = RULES.up): { n: number; test: TestOut } {
  const g = gridOf(S0, legs, today, closed, minsLeft, up), t0 = worstOf(g, shares);
  if (!t0.ok) return { n: 0, test: t0 };
  const one = gridOf(S0, [{ type: 'call', K, ex, n: 1, side: -1, iv }], today, closed, minsLeft, up);
  let n = max;
  for (let i = 0; i < g.v.length; i++) {
    if (!(one.v[i] < 0)) continue;
    const b = shares * g.dS[i] + g.v[i], k = Math.floor(b / -one.v[i]);
    if (k < n) n = k;
  }
  n = Math.max(0, n);
  // the boundary in floating point: step back until the summed test agrees
  while (n > 0 && !worstOf(g, shares, one, n).ok) n--;
  return { n, test: worstOf(g, shares, one, n) };
}
/** The fewest shares (in hundreds, rounded up) that let the book pass, or null past `max`. */
export function needShares(S0: number, shares: number, legs: Leg[], today: string, closed: Set<string>, minsLeft: number, up = RULES.up, max = 51200): number | null {
  const g = gridOf(S0, legs, today, closed, minsLeft, up);
  let need = 0;
  for (let i = 0; i < g.v.length; i++) {
    const b = shares * g.dS[i] + g.v[i];
    if (b >= 0) continue;
    if (!(g.dS[i] > 0)) return null;   // a loss with no move: shares cannot fix it
    need = Math.max(need, -b / g.dS[i]);
  }
  let x = Math.max(100, Math.ceil(need / 100 - 1e-9) * 100);
  while (x <= max && !worstOf(g, shares + x).ok) x += 100;
  return x <= max ? x : null;
}
/** The fewest bought calls at K on `ex` that let the book pass, or null past `max`. */
export function needCalls(S0: number, shares: number, legs: Leg[], K: number, ex: string, iv: number, today: string, closed: Set<string>, minsLeft: number, up = RULES.up, max = 2000): number | null {
  const g = gridOf(S0, legs, today, closed, minsLeft, up), one = gridOf(S0, [{ type: 'call', K, ex, n: 1, side: 1, iv }], today, closed, minsLeft, up);
  let need = 0;
  for (let i = 0; i < g.v.length; i++) {
    const b = shares * g.dS[i] + g.v[i];
    if (b >= 0) continue;
    if (!(one.v[i] > 0)) return null;
    need = Math.max(need, -b / one.v[i]);
  }
  let n = Math.max(1, Math.ceil(need - 1e-9));
  while (n <= max && !worstOf(g, shares, one, n).ok) n++;
  return n <= max ? n : null;
}
/** The whole book at one move from now (+0.2 a rise of 20%, -0.1 a fall of 10%), counted as test20 counts it (sold legs
    from today's value, bought legs only what the move does to them), the worst of the next 5 closes. The board's ladder
    (handoff 2026-12-07 §2.5, "If NVDA moves") and Safe to. */
export function bookAt(S0: number, shares: number, legs: Leg[], move: number, today: string, closed: Set<string>, minsLeft: number): number {
  const hs = nextTdays(today, RULES.horizons, closed), S = S0 * (1 + move);
  const now = legs.map((l) => (l.side < 0 ? bs(S0, l.K, yrs(today, l.ex, closed, minsLeft), l.iv, l.type === 'put') : 0));
  let worst = Infinity;
  for (const h of hs) {
    let v = shares * (S - S0);
    legs.forEach((l, i) => {
      const T = l.ex < h ? 0 : yrs(h, l.ex, closed), put = l.type === 'put', x = bs(S, l.K, T, l.iv, put);
      v += l.side < 0 ? l.n * 100 * (now[i] - x) : l.n * 100 * (x - bs(S0, l.K, T, l.iv, put));
    });
    if (v < worst) worst = v;
  }
  return worst;
}
/** Safe to (handoff 2026-12-07 §2.3): the biggest rise the whole book takes with no loss over `tol` at any step up to it,
    in the test's own steps (up/20: 1% for a +20% name), looked at up to twice the test. `capped`: no loss that far. */
export function safeTo(S0: number, shares: number, legs: Leg[], up: number, today: string, closed: Set<string>, minsLeft: number, tol = 100): { pct: number; capped: boolean } {
  const step = up / 20, hs = nextTdays(today, RULES.horizons, closed);
  const now = legs.map((l) => (l.side < 0 ? bs(S0, l.K, yrs(today, l.ex, closed, minsLeft), l.iv, l.type === 'put') : 0));
  const Ts = hs.map((h) => legs.map((l) => (l.ex < h ? 0 : yrs(h, l.ex, closed))));
  const bases = Ts.map((T) => legs.map((l, i) => (l.side > 0 ? bs(S0, l.K, T[i], l.iv, l.type === 'put') : 0)));
  for (let p = 1; p <= 40; p++) {
    const S = S0 * (1 + step * p);
    for (let hi = 0; hi < hs.length; hi++) {
      let v = shares * (S - S0);
      legs.forEach((l, i) => { const x = bs(S, l.K, Ts[hi][i], l.iv, l.type === 'put'); v += l.side < 0 ? l.n * 100 * (now[i] - x) : l.n * 100 * (x - bases[hi][i]); });
      if (v < -tol) return { pct: step * (p - 1), capped: false };
    }
  }
  return { pct: step * 40, capped: true };
}

// ── The fix (Nik, 1 Dec 2026: "I am dependant on Sundial to sell and buy calls the math needs to be precise whatever
// it takes") ──
// The +20% test used to run only when a sale was sized. Once sold, a book could drift past it as the price climbed, or
// lose shares to an assignment (SpaceX, 30 Nov: 1,000 of 2,100 shares called away under 29 open calls), and nothing
// said so. Now the whole book is tested every minute of the session; when it loses more than FIX.tol at some rise,
// Sundial shows a Fix card and pushes the two ways back inside the test, worked out with the test itself:
//   back  buy back sold calls one contract at a time, the nearest strike first, then the soonest expiry, until it passes
//   buy   buy calls on the monthly expiry 6 months out, at the first listed strike 10% or more above the price (Nik, 1 Dec
//         2026: 3 months out, 10% above; 2 Dec 2026: his bought calls are 6 months out, rolled every 3), the fewest that pass
// Nik picks; Sundial places nothing. While a name fails, its room for new calls is 0 (room() above).
export const FIX = { tol: 100, buyDays: 182, buyOtm: 0.10, max: 400 };
export interface FixLeg { K: number; ex: string; n: number; price: number }
export interface FixOut {
  worst: number; at: number; day: string;
  back: { n: number; legs: FixLeg[]; cost: number; passes: boolean };
  buy: { n: number | null; K: number; ex: string; price: number; cost: number | null } | null;
}
/** The ways back inside the test, or null when the book passes (within FIX.tol). `priceOf` prices a sold call to buy
    back; `buy` is the 6-month call (strike, expiry, its own IV and price), or null when there is no chain. */
export function fixPlan(S0: number, shares: number, legs: Leg[], today: string, closed: Set<string>, minsLeft: number, up: number,
  priceOf: (l: Leg) => number, buy: { K: number; ex: string; iv: number; price: number } | null): FixOut | null {
  const t0 = test20(S0, shares, legs, today, closed, minsLeft, up);
  if (t0.worst >= -FIX.tol) return null;
  // back: one contract at a time, nearest strike first, then the soonest expiry
  const cur = legs.map((l) => ({ ...l }));
  const order = cur.filter((l) => l.side < 0 && l.type === 'call' && l.ex > today)
    .sort((a, b) => a.K - b.K || (a.ex < b.ex ? -1 : a.ex > b.ex ? 1 : 0));
  const took = new Map<string, FixLeg>();
  const passing = () => test20(S0, shares, cur.filter((l) => l.n > 0), today, closed, minsLeft, up).ok;
  let passes = passing();
  for (const l of order) {
    while (!passes && l.n > 0) {
      l.n -= 1;
      const k = `${l.K}|${l.ex}`, e = took.get(k);
      if (e) e.n += 1; else took.set(k, { K: l.K, ex: l.ex, n: 1, price: Math.round(priceOf(l) * 100) / 100 });
      passes = passing();
    }
    if (passes) break;
  }
  const backLegs = [...took.values()];
  const back = { n: backLegs.reduce((a, x) => a + x.n, 0), legs: backLegs, cost: Math.round(backLegs.reduce((a, x) => a + x.n * x.price * 100, 0)), passes };
  // buy: the fewest 6-month calls that pass (the test only gets better with more of them)
  let out: FixOut['buy'] = null;
  if (buy) {
    const ok = (n: number) => test20(S0, shares, [...legs, { type: 'call', K: buy.K, ex: buy.ex, n, side: 1, iv: buy.iv }], today, closed, minsLeft, up).ok;
    let n: number | null = null;
    if (ok(FIX.max)) {
      let lo = 0, hi = FIX.max;   // ok(lo) false, ok(hi) true
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ok(m)) hi = m; else lo = m; }
      n = hi;
    }
    out = { n, K: buy.K, ex: buy.ex, price: Math.round(buy.price * 100) / 100, cost: n == null ? null : Math.round(n * buy.price * 100) };
  }
  return { worst: Math.round(t0.worst), at: Math.round(up * t0.at / 20 * 1000) / 10, day: t0.day, back, buy: out };
}

/** The big-drop line: yesterday's close less 2 daily SD (daily SD = yesterday's 30-day IV / square root of 252). */
export const dropLine = (prevClose: number, ivPrev: number) => prevClose * (1 - RULES.dropSd * ivPrev / Math.sqrt(252));
