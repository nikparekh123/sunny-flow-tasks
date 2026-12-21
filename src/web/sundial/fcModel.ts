// Forecast and Planner sums (handoff 2026-12-20-sundial-forecast-planner, Nik's answers of 20 Dec 2026). The server
// (supabase/functions/sundial/forecast.ts) sends the book, each name's beta to everything you can move, the hedge and the
// Planner's inputs; these run on the page so the slider and the steppers answer at once. Info only: nothing here trades.
import type { J } from '../lib/data';

/* ── colours (README §2) ── */
export const BC: Record<string, string> = { own: '#9A9A9A', all: '#3B82F6', hedge: '#3B82F6', qqq: '#12A5B8', spy: '#3D9BE0', iwm: '#7B86EC',
  usd: '#4FB3A5', y10: '#C77DBB', gld: '#D4A72C', slv: '#9AA7B8', oil: '#B8794A' };
// one per bet, in the order Today uses (sundial/Collar.tsx BETC)
export const BETC = ['#9B8AE6', '#E0703A', '#62B58F', '#A8508F', '#7FB6E8', '#D98C84', '#B7C255', '#E3B341'];
export const HEDGE_C = { none: '#3FA36B', start: '#3B82F6', run: '#3B82F6', close: '#D9912B' } as Record<string, string>;
export const colourOf = (d: J, bets: J[]) => (d.kind === 'bet' ? (d.own ? BC.own : BETC[Math.max(0, bets.filter((b) => !b.own).findIndex((b) => b.id === d.id)) % BETC.length]) : BC[d.id] ?? BC.own);

const hx = (x: string) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
export const mix = (h: string, base: string, k: number) => { const a = hx(h), b = hx(base); return '#' + a.map((v, i) => Math.round(v * k + b[i] * (1 - k)).toString(16).padStart(2, '0')).join(''); };
export const rgba = (h: string, a: number) => `rgba(${hx(h).join(',')},${a})`;
/** A card in one colour (the recipe the position cards on Today use): the card, its stronger block, its small text. */
export const tint = (br: string, dk: boolean) => ({
  cbg: dk ? mix(br, '#141414', 0.16) : mix(br, '#FFFFFF', 0.1), pbg: dk ? mix(br, '#141414', 0.28) : mix(br, '#FFFFFF', 0.2),
  mu: dk ? mix(br, '#FFFFFF', 0.42) : mix(br, '#1A1A1A', 0.38), sw: br, veil: dk ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.7)', hl: dk ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.1)',
});

/* ── words and numbers ── */
export const A = Math.abs;
export const $k = (v: number) => { const a = A(v); return '$' + (a >= 1e6 ? (a / 1e6).toFixed(1) + 'M' : a >= 50 ? (a / 1000).toFixed(a >= 100000 ? 0 : 1) + 'K' : Math.round(a)); };
/** Signed dollars: +$1.2K, −$43.4K; $0 under $50. */
export const K1 = (v: number) => (A(v) < 50 ? '$0' : (v < 0 ? '−' : '+') + $k(v));
/** Signed percent; 0.0% when flat. */
export const sP = (v: number, d = 1) => (A(v) < 0.5 * 10 ** -d ? (0).toFixed(d) + '%' : (v < 0 ? '−' : '+') + A(v).toFixed(d) + '%');
export const cm = (v: number) => Math.round(v).toLocaleString('en-US');
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** 10 Dec; with the year when asked: 31 Oct 2007 */
export const dm = (d: string, y = false) => `${Number(d.slice(8, 10))} ${MO[Number(d.slice(5, 7)) - 1]}${y ? ' ' + d.slice(0, 4) : ''}`;
export const wdm = (d: string) => `${WD[new Date(d + 'T12:00:00Z').getUTCDay()]} ${dm(d)}`;
export const monYr = (d: string) => `${MO[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

/* ── options ── */
const N01 = (x: number) => { const t = 1 / (1 + 0.3275911 * A(x) / Math.SQRT2); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2); return x >= 0 ? (1 + y) / 2 : (1 - y) / 2; };
export function bs(S: number, K: number, T: number, v: number, put: boolean, r = 0.04) {
  if (!(T > 1e-9) || !(v > 0)) return Math.max(0, put ? K - S : S - K);
  const sq = v * Math.sqrt(T), d1 = (Math.log(S / K) + (r + v * v / 2) * T) / sq, d2 = d1 - sq;
  const c = S * N01(d1) - K * Math.exp(-r * T) * N01(d2);
  return put ? c - S + K * Math.exp(-r * T) : c;
}

/* ── What if ── */
// over how long: key, label, trading days, words for the sentence
export const TFS: [string, string, number, string][] = [['d', '1 day', 1, 'in a day'], ['w', '1 week', 5, 'over a week'], ['m', '1 month', 21, 'over a month'],
  ['q', '1 quarter', 63, 'over a quarter'], ['h', '6 months', 126, 'over six months'], ['y', '1 year', 252, 'over a year']];
/** How unusual a move is over a stretch: its size against the usual one-day move grown by the square root of days. */
export function how(amt: number, d: J, days: number) {
  if (!amt) return 'No move';
  const sig = d.sig == null ? null : d.pts ? d.sig : d.sig * 100;
  if (!sig) return '';
  const z = A(amt) / (sig * Math.sqrt(days));
  return z < 1 ? 'Normal' : z < 2 ? 'Now and then' : z < 3 ? 'Rare' : 'Very rare';
}
export const LIM = 25_000;

/** One stretch: every name moves by its beta to what was moved (shares the same over any stretch; the options are priced
    with less time left, Nik 20 Dec), the hedge counts for the whole stretch when it is on (QQQ by its beta to what was
    moved, plus a week of calls for each week, at their cost). Dollars per bet, the whole book, the indexes in percent. */
export function scenario(fc: J, d: J, amt: number, days: number) {
  const m = d.pts ? amt : amt / 100, D = Math.round(days * 365 / 252);
  const byBet = new Map<string, number>(), byName = new Map<string, number>();
  let book = 0;
  for (const n of fc.names as J[]) {
    const r = Math.max(-0.95, Math.min(3, (n.b?.[d.id] ?? 0) * m)), S = n.S, S2 = S * (1 + r);
    let v = n.sh * (S2 - S);
    for (const l of n.legs as J[]) v += l.q * 100 * (bs(S2, l.K, Math.max(0, l.d - D) / 365, l.iv, l.put) - bs(S, l.K, l.d / 365, l.iv, l.put));
    book += v; byName.set(n.t, v);
    const k = n.bet ?? 'own'; byBet.set(k, (byBet.get(k) ?? 0) + v);
  }
  const ix = { QQQ: (d.ix?.QQQ ?? 0) * m * 100, SPY: (d.ix?.SPY ?? 0) * m * 100, IWM: (d.ix?.IWM ?? 0) * m * 100 };
  const h = fc.hedge, H = h.size ?? 0, Q = h.Q ?? 0, q = ix.QQQ / 100, c = h.calls as J | null;
  const short = -H * Q * q;
  let calls = 0, weeks = 0, callCost = 0;
  const held = (h.held?.legs ?? []) as J[];
  if (held.length) {
    // the options actually held with the hedge (21 Dec 2026), repriced with less time left; no weekly calls bought
    for (const l of held) calls += l.n * 100 * (bs(Q * (1 + q), l.K, Math.max(0, l.d - D) / 365, l.iv, l.put) - bs(Q, l.K, l.d / 365, l.iv, l.put));
  } else if (c && H > 0) {
    if (days < 5) calls = c.n * 100 * (bs(Q * (1 + q), c.K, Math.max(0, c.d - D) / 365, c.iv, false) - bs(Q, c.K, c.d / 365, c.iv, false));
    else {
      weeks = Math.max(1, Math.round(days / 5)); callCost = weeks * c.cost;
      const w = (1 + q) ** (1 / weeks) - 1;
      for (let k = 0; k < weeks; k++) calls += c.n * 100 * Q * (1 + w) ** k * Math.max(0, w - 0.03);
      calls -= callCost;
    }
  }
  const hedge = short + calls;
  return { book, hedge, net: book + hedge, byBet, byName, ix, weeks, callCost, H, short, calls };
}

/* ── Planner ── */
const LINK_MIN = 60;
/** The weighted link two names' daily returns have (half-life in sessions), as the Today page reads it. */
export function linkOf(a: (number | null)[], b: (number | null)[], half: number): number | null {
  const X: number[] = [], Y: number[] = [], I: number[] = [];
  for (let i = 0; i < a.length; i++) { const x = a[i], y = b[i]; if (x != null && y != null) { X.push(x); Y.push(y); I.push(i); } }
  if (X.length < LINK_MIN) return null;
  const n = a.length, w = I.map((i) => 0.5 ** ((n - 1 - i) / half)), W = w.reduce((s, v) => s + v, 0);
  const mx = X.reduce((s, v, i) => s + w[i] * v, 0) / W, my = Y.reduce((s, v, i) => s + w[i] * v, 0) / W;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < X.length; i++) { sxy += w[i] * (X[i] - mx) * (Y[i] - my); sxx += w[i] * (X[i] - mx) ** 2; syy += w[i] * (Y[i] - my) ** 2; }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}
const pk = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
/** Real bets: 1 / (w'Rw) with each name at its money (shares and bought calls), links missing read as the average. */
export function realBets(ws: Map<string, number>, link: (a: string, b: string) => number) {
  const ts = [...ws.keys()].filter((t) => (ws.get(t) ?? 0) > 0), W = ts.reduce((s, t) => s + ws.get(t)!, 0);
  if (!(W > 0)) return 0;
  let q = 0;
  for (const a of ts) for (const b of ts) q += (ws.get(a)! / W) * (ws.get(b)! / W) * (a === b ? 1 : link(a, b));
  return q > 0 ? 1 / q : 0;
}
/** The smallest QQQ short in hundreds that keeps every replayed day inside $22.5K (the server's rule). */
export function sizeOf(P: number[], q: number[], Q: number, lim = 22_500) {
  for (let h = 0; h <= 5000; h += 100) if (Math.min(...P.map((p, i) => p - h * Q * q[i])) >= -lim) return h;
  return 5000;
}
export type Planned = { t: string; name: string; S: number; put: J | null; note: string | null; rets: Record<string, number>; sh: number; pu: number };

/** Everything the Planner shows for a list of planned names, one at a time and all together. */
export function planBook(fc: J, rows: Planned[], bets: J[]) {
  const P = fc.plan, days: string[] = P.days, half: number = P.half ?? 63, avg: number = P.linkAvg ?? 0;
  const held = new Map<string, (number | null)[]>(Object.entries(P.rets as Record<string, (number | null)[]>));
  const base = new Map<string, number>((P.rb as J[]).map((x) => [x.t, x.w]));
  const own = new Map<string, number>(Object.entries(P.links as Record<string, number>));
  const seriesOf = (r: Planned) => held.get(r.t) ?? days.map((d) => r.rets[d] ?? null);
  const cache = new Map<string, number>();
  const link = (a: string, b: string, extra: Map<string, (number | null)[]>) => {
    const k = pk(a, b);
    if (own.has(k)) return own.get(k)!;
    if (cache.has(k)) return cache.get(k)!;
    const sa = extra.get(a) ?? held.get(a), sb = extra.get(b) ?? held.get(b);
    const v = sa && sb ? linkOf(sa, sb, half) ?? avg : avg;
    cache.set(k, v); return v;
  };
  const now = realBets(base, (a, b) => own.get(pk(a, b)) ?? avg);
  const H0 = fc.hedge.sizeRule ?? fc.hedge.size ?? 0, Q = fc.hedge.Q, replay: string[] = P.replay, P0: number[] = P.P, q: number[] = P.q;
  const worst0 = Math.min(...P0);
  const dayIx = new Map(days.map((d, i) => [d, i]));
  const one = (rs: Planned[]) => {
    const ws = new Map(base), extra = new Map<string, (number | null)[]>();
    let cost = 0, most = 0, pcost = 0;
    const Pn = [...P0];
    for (const r of rs) {
      const s = seriesOf(r); extra.set(r.t, s);
      ws.set(r.t, Math.max(0, (ws.get(r.t) ?? 0) + r.sh * r.S));
      const putPx = r.put?.mid ?? 0, K = r.put?.K ?? 0, pd = r.put?.delta ?? 0;
      const pc = r.pu * 100 * putPx, cover = Math.min(Math.max(0, r.sh), r.pu * 100);
      cost += r.sh * r.S + pc; pcost += pc;
      most += r.sh > 0 ? cover * Math.max(0, r.S - K) + pc + (r.sh - cover) * r.S : pc;
      const E = r.sh * r.S + r.pu * 100 * pd * r.S;
      replay.forEach((d, i) => { const j = dayIx.get(d); const x = j == null ? null : s[j]; if (x != null) Pn[i] += E * x; });
    }
    const rb = realBets(ws, (a, b) => link(a, b, extra));
    return { rb, cost, pcost, most, worst: Math.min(...Pn), hedge: sizeOf(Pn, q, Q) };
  };
  // which bet a name joins: the bet its average link is highest with, if 0.3 or more
  const joins = (r: Planned) => {
    const s = seriesOf(r), extra = new Map([[r.t, s]]);
    let best: { b: J; v: number; top: string[] } | null = null;
    for (const b of bets) {
      if (b.own) continue;
      const ls = (b.tk as string[]).filter((t) => t !== r.t).map((t) => ({ t, v: link(r.t, t, extra) }));
      if (!ls.length) continue;
      const v = ls.reduce((x, y) => x + y.v, 0) / ls.length;
      if (v >= 0.3 && (!best || v > best.v)) best = { b, v, top: ls.sort((x, y) => y.v - x.v).slice(0, 2).map((x) => x.t) };
    }
    return best;
  };
  const cards = rows.map((r) => ({ r, ...one([r]), j: joins(r) }));
  const all = rows.length ? one(rows) : null;
  return { now, H0, worst0, cards, all };
}
