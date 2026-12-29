// The sums behind Forecast and the Planner that must answer while a finger is on the slider. They are the same sums the
// server uses (supabase/functions/sunny-pages/forecast-sums.ts): every option priced again from its own strike, end date
// and volatility at zero drift, so nothing moving gives exactly zero.
import { MINUS } from '../lib/fmt';

export type Opt = [K: number, d: number, q: number, iv: number, put: 0 | 1];
export interface Co { t: string; n: string; S: number; sh: number; legs: Opt[]; b: Record<string, number>; bet: string | null; w: number }
export interface Driver { id: string; k: 'bet' | 'all' | 'index' | 'factor'; own: boolean; /** what the bet is called */ n?: string; /** "fall", not "falls" */ many?: boolean; tk: string[]; w: number | null; at: number; pts: boolean; mx: number; step: number; sig: number; ix: Record<'QQQ' | 'SPY' | 'IWM', number>; link: number | null; mkt: number | null }
export interface Hedge { state: 'none' | 'start' | 'run' | 'close'; drift: boolean; other?: boolean; S: number; asked: number; has: number; short: number; legs: Opt[]; calls: number; puts: number; ends: string | null; fell: { d: string; q: number } | null; since: string | null; gone: number; left: number; end: string | null; quiet: number; /** on until he ends it himself: gone counts the trading days it has been on */ stay?: boolean;
  bars: { d: string | null; q: number | null }[]; tr: number; now: number; endI: number; days: { d: string; b: number; h: number }[]; /** the result of every day it was on, the ones left of the strip too */ sum?: { b: number; h: number } | null }
export interface Check { id: string; day: string; at: string | null; w: string; names: string; hedge: string; book: string; delta: string; bets: string; funds: { t: string; c: number | null }[]; n: number; match: string; sizes: { l: string; c: number }[]; pick: number; a: 0 | 1 | 2 | 3; t: string; r: string }
export interface Plan { list: [string, string, string][]; days: string[]; r: Record<string, string>; px: Record<string, number>; put: Record<string, Put>; ts: string[]; L: number[]; avg: number; half: number; rb: [string, number][]; from: number; P: number[]; q: string; Q: number; asked: number }
export interface Put { K: number; ex: string; mid: number; delta: number }
export interface Pack { at: string; day: string; sess: string; live: boolean; own: number; n: number; holder: string | null; max: { worth: number; keep: number; lose: number }; q10: number; cover: { loss: number; made: number; pct: number | null } | null; hedge: Hedge; drivers: Driver[]; cs: Co[]; past: { t: string; from: string; to: string; q: number; a: number; b: number | null }[]; young: string[]; check: Check; plan: Plan | null }

const erfN = (x: number) => { const t = 1 / (1 + (0.3275911 * Math.abs(x)) / Math.SQRT2), y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp((-x * x) / 2); return x >= 0 ? (1 + y) / 2 : (1 - y) / 2; };
export function bs(S: number, K: number, T: number, v: number, put: boolean) {
  if (!(T > 1e-9) || !(v > 0)) return Math.max(0, put ? K - S : S - K);
  const sq = v * Math.sqrt(T), d1 = (Math.log(S / K) + ((v * v) / 2) * T) / sq, c = S * erfN(d1) - K * erfN(d1 - sq);
  return put ? c - S + K : c;
}
export const optMove = ([K, d, q, iv, put]: Opt, S: number, S2: number, D: number) => { const T = Math.max(0, d - D) / 365; return q * 100 * (bs(S2, K, T, iv, !!put) - bs(S, K, T, iv, !!put)); };

/** Over how long: key, label, trading days, the words for the sentence. */
export const SPANS: [string, string, number, string][] = [['d', '1 day', 1, 'in a day'], ['w', '1 week', 5, 'over a week'], ['m', '1 month', 21, 'over a month'], ['q', '1 quarter', 63, 'over a quarter'], ['h', '6 months', 126, 'over six months'], ['y', '1 year', 252, 'over a year']];
/** One move over one stretch: what each company, each bet, the book and the hedge make, and the three indexes. */
export function whatIf(p: Pack, d: Driver, amt: number, span: number) {
  const m = d.pts ? amt : amt / 100, D = span > 1 ? Math.round((span * 365) / 252) : 0, byBet = new Map<string, number>(), byCo = new Map<string, number>();
  let book = 0;
  for (const c of p.cs) {
    const S2 = c.S * (1 + Math.max(-0.95, Math.min(3, (c.b[d.id] ?? 0) * m)));
    let v = c.sh * (S2 - c.S);
    for (const l of c.legs) v += optMove(l, c.S, S2, D);
    book += v; byCo.set(c.t, v); const k = c.bet ?? 'own'; byBet.set(k, (byBet.get(k) ?? 0) + v);
  }
  const ix = [d.ix.QQQ, d.ix.SPY, d.ix.IWM].map((b) => b * m * 100), h = p.hedge;
  // the hedge runs only its trading days that are left, so over a longer stretch it meets that part of the move
  const run = h.state === 'start' ? 20 : h.stay ? span : h.left || 1, q = (ix[0] / 100) * Math.min(1, run / span), Dh = span > 1 ? Math.round((Math.min(run, span) * 365) / 252) : 0;
  const hedge = h.state === 'none' ? 0 : h.short ? -h.short * h.S * q + h.legs.reduce((x, l) => x + optMove(l, h.S, h.S * (1 + q), Dh), 0) : -h.asked * h.S * q;
  return { book, hedge, net: book + hedge, byBet, byCo, ix, cut: span > run };
}
/** How unusual a move is: its size beside the usual one-day move grown by the square root of the days. */
export function how(amt: number, d: Driver, span: number) { if (!amt) return 'No move'; const s = d.pts ? d.sig : d.sig * 100, z = s > 0 ? Math.abs(amt) / (s * Math.sqrt(span)) : 0; return z < 1 ? 'Normal' : z < 2 ? 'Now and then' : z < 3 ? 'Rare' : 'Very rare'; }

export const sp = (v: number, d = 1) => `${Math.abs(v) < 0.5 * 10 ** -d ? '' : v < 0 ? MINUS : '+'}${Math.abs(v).toFixed(d)}%`;
export const cm = (v: number) => Math.round(v).toLocaleString('en-US');
export const and = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);

// ---- the Planner ----
const AB = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((x) => x !== '\\').join('').slice(0, 90), IX = new Map([...AB].map((x, i) => [x, i]));
type Row = (number | null)[];
const open = new Map<string, Row>();
export function unpack(s: string): Row { let r = open.get(s); if (!r) { r = []; for (let i = 0; i < s.length; i += 2) { const a = IX.get(s[i]), b = IX.get(s[i + 1]); r.push(a == null || b == null ? null : (a * 90 + b - 4050) / 1e4); } if (open.size > 400) open.clear(); open.set(s, r); } return r; }
/** The link two companies' daily moves have, recent days counting more, as Sundial reads it. */
export function linkOf(a: Row, b: Row, half: number): number | null {
  let W = 0, mx = 0, my = 0, k = 0; const n = a.length, w = (i: number) => 0.5 ** ((n - 1 - i) / half);
  for (let i = 0; i < n; i++) { const x = a[i], y = b[i]; if (x == null || y == null) continue; const v = w(i); W += v; mx += v * x; my += v * y; k++; }
  if (k < 60) return null;
  mx /= W; my /= W; let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < n; i++) { const x = a[i], y = b[i]; if (x == null || y == null) continue; const v = w(i); xy += v * (x - mx) * (y - my); xx += v * (x - mx) ** 2; yy += v * (y - my) ** 2; }
  return xx > 0 && yy > 0 ? xy / Math.sqrt(xx * yy) : null;
}
/** Real bets: one over the sum of every pair's weights times their link. */
export function realBets(ws: Map<string, number>, link: (a: string, b: string) => number) {
  const T = [...ws].filter((x) => x[1] > 0), W = T.reduce((s, x) => s + x[1], 0); if (!(W > 0)) return 0;
  let q = 0; for (const [a, x] of T) for (const [b, y] of T) q += (x / W) * (y / W) * (a === b ? 1 : link(a, b));
  return q > 0 ? 1 / q : 0;
}
/** The hedge's own rule, as the server has it: the smallest QQQ short, in hundreds, that keeps every replayed day inside
 *  $22.5K. When none does (a bigger short starts to lose on QQQ's best days), the one with the mildest worst day. */
export const sizeOf = (P: number[], q: Row, Q: number) => {
  let best = 0, top = -Infinity;
  for (let h = 0; h <= 5000; h += 100) { let w = Infinity; for (let i = 0; i < P.length; i++) { const v = P[i] - h * Q * (q[i] ?? 0); if (v < w) w = v; } if (w >= -22_500) return h; if (w > top) { top = w; best = h; } }
  return best;
};
/** What a book's days ask of the hedge. Not on yet: its size. On: the change to what he holds, 0 while the short and its
 *  calls keep the worst day inside $25K (the server's own test, forecast-sums.ts). */
export const needOf = (h: Hedge, P: number[], q: Row, Q: number) => {
  if (h.state !== 'run' || !h.short) return sizeOf(P, q, Q);
  const D = P.map((v, i) => { const m = q[i] ?? 0; return v - h.short * h.S * m + h.legs.reduce((x, l) => x + optMove(l, h.S, h.S * (1 + m), 0), 0); }), at = (x: number) => { let w = Infinity; for (let i = 0; i < D.length; i++) w = Math.min(w, D[i] - x * h.S * (q[i] ?? 0)); return w; };
  let x = 0, top = at(0);
  if (top < -25_000) for (let n = 100; n <= 5000 && top < -24_000; n += 100) for (const v of n <= h.short ? [n, -n] : [n]) { const y = at(v); if (y > top && (top < -25_000 || y >= -24_000)) { top = y; x = v; } }
  return x;
};
/** The shares $25,000 buys: whole ones, from 100 on in tens. The list of Planner is worked out with the same number (score.ts on the server). */
export const EACH = 25_000, sharesFor = (px: number) => { const n = EACH / px; return n >= 100 ? Math.round(n / 10) * 10 : Math.max(1, Math.round(n)); };
export interface Pick { t: string; n: string; S: number; r: Row; put: Put | null; none: boolean; sh: number; pu: number }
export function planBook(p: Pack, rows: Pick[]) {
  const P = p.plan!, I = new Map(P.ts.map((t, i) => [t, i])), N = P.ts.length, q = unpack(P.q), base = new Map(P.rb), extra = new Map(rows.map((r) => [r.t, r.r])), kept = new Map<string, number>();
  const ser = (t: string) => (P.r[t] ? unpack(P.r[t]) : extra.get(t) ?? null);
  const link = (a: string, b: string) => {
    let i = I.get(a) ?? -1, j = I.get(b) ?? -1;
    if (i >= 0 && j >= 0) { if (i > j) [i, j] = [j, i]; const v = P.L[i * N - (i * (i + 1)) / 2 + j - i - 1]; return v === 9999 ? P.avg : v / 1e3; }
    const k = a < b ? `${a}|${b}` : `${b}|${a}`, was = kept.get(k); if (was != null) return was;
    const x = ser(a), y = ser(b), v = (x && y ? linkOf(x, y, P.half) : null) ?? P.avg; kept.set(k, v); return v;
  };
  const r2 = (x: number) => Math.round(x * 100) / 100, now = r2(realBets(base, link)), worst0 = Math.min(...P.P), size0 = needOf(p.hedge, P.P, q, P.Q);
  const one = (R: Pick[]) => {
    const ws = new Map(base), D = [...P.P]; let cost = 0, puts = 0, most = 0;
    for (const r of R) {
      ws.set(r.t, Math.max(0, (ws.get(r.t) ?? 0) + r.sh * r.S));
      const pc = r.put ? r.pu * 100 * r.put.mid : 0, cov = r.put ? Math.min(Math.max(0, r.sh), r.pu * 100) : 0, E = r.sh * r.S + (r.put ? r.pu * 100 * r.put.delta * r.S : 0);
      cost += r.sh * r.S + pc; puts += pc; most += r.sh > 0 ? cov * Math.max(0, r.S - (r.put?.K ?? 0)) + pc + (r.sh - cov) * r.S : pc;
      for (let i = 0; i < D.length; i++) D[i] += E * (r.r[P.from + i] ?? 0);
    }
    return { rb: r2(realBets(ws, link)), cost, puts, most, worst: Math.min(...D), more: needOf(p.hedge, D, q, P.Q) - size0 };
  };
  // the bet it moves with most, when that link is 0.3 or more
  const joins = (r: Pick) => {
    let best: { b: Driver; v: number; top: string[] } | null = null;
    for (const b of p.drivers) { if (b.k !== 'bet' || b.own) continue; const L = b.tk.filter((t) => t !== r.t).map((t) => ({ t, v: link(r.t, t) })).sort((x, y) => y.v - x.v); if (!L.length) continue; const v = L.reduce((x, y) => x + y.v, 0) / L.length; if (v >= 0.3 && (!best || v > best.v)) best = { b, v, top: L.slice(0, 2).map((x) => x.t) }; }
    return best;
  };
  return { now, worst0, asked: P.asked, cards: rows.map((r) => ({ r, ...one([r]), j: joins(r) })), all: rows.length ? one(rows) : null };
}
