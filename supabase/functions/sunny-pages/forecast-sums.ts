/**
 * The sums Forecast, the Planner, the hedge sheet and Sundial's Max loss share, so no two pages can disagree.
 * Every option is repriced from its own strike, end date and volatility (Black-Scholes, zero drift). The volatility is
 * worked out from the option's own price, so nothing moving gives exactly zero.
 */
import { booksOf, nameOf, type Acct, type Holding, type Src } from './src.ts';

export type Book = 'S' | 'N';
/** One option line: strike, days left, count (sold is negative), volatility, a put. */
export type Opt = [K: number, d: number, q: number, iv: number, put: 0 | 1];
const erfN = (x: number) => { const t = 1 / (1 + (0.3275911 * Math.abs(x)) / Math.SQRT2), y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp((-x * x) / 2); return x >= 0 ? (1 + y) / 2 : (1 - y) / 2; };
export function bs(S: number, K: number, T: number, v: number, put: boolean, r = 0) {
  if (!(T > 1e-9) || !(v > 0)) return Math.max(0, put ? K - S : S - K);
  const sq = v * Math.sqrt(T), d1 = (Math.log(S / K) + (r + (v * v) / 2) * T) / sq, c = S * erfN(d1) - K * Math.exp(-r * T) * erfN(d1 - sq);
  return put ? c - S + K * Math.exp(-r * T) : c;
}
/** The volatility that gives this price at zero drift. A price at or under what it is worth used today gives 0. */
export function ivOf(px: number, S: number, K: number, T: number, put: boolean) {
  if (!(T > 0) || !(px > Math.max(0, put ? K - S : S - K) + 0.004)) return 0;
  let a = 0.01, b = 5;
  for (let i = 0; i < 44; i++) { const m = (a + b) / 2; if (bs(S, K, T, m, put) < px) a = m; else b = m; }
  return Math.round(((a + b) / 2) * 1e4) / 1e4;
}
/** What `q` contracts gain when the price goes from S to S2 and D days have passed by then. */
export const optMove = ([K, d, q, iv, put]: Opt, S: number, S2: number, D = 0) => { const T = Math.max(0, d - D) / 365; return q * 100 * (bs(S2, K, T, iv, !!put) - bs(S, K, T, iv, !!put)); };

/** A book's companies as the sums need them: the price, the shares, the options and the usual link to what moves. */
export interface Co { t: string; S: number; sh: number; legs: Opt[]; b: Record<string, number>; bet: string | null; w: number }
const kept = new WeakMap<object, Co[]>();
export function companies(s: Src, a: Acct): Co[] {
  const f = s.sd[a]?.forecast; if (!f?.names) return [];
  const was = kept.get(f); if (was) return was;
  const out = (f.names as any[]).map((n) => ({
    t: n.t, S: n.S, sh: n.sh, b: n.b ?? {}, bet: n.bet ?? null, w: n.w ?? 0,
    // the board's volatility assumes 4% interest: back to the price it came from, then the volatility at zero drift
    legs: (n.legs as any[]).map((l): Opt => { const T = Math.max(l.d, 0.5) / 365; return [l.K, l.d, l.q, ivOf(bs(n.S, l.K, T, l.iv, !!l.put, 0.04), n.S, l.K, T, !!l.put), l.put ? 1 : 0]; }),
  }));
  kept.set(f, out);
  return out;
}
/** What the companies make when `id` (QQQ, a bet, gold) moves by `m` (a fraction, or points for the 10-year rate). */
export const bookMove = (cs: Co[], id: string, m: number, D = 0) => cs.reduce((x, c) => { const S2 = c.S * (1 + Math.max(-0.95, Math.min(3, (c.b[id] ?? 0) * m))); return x + c.sh * (S2 - c.S) + c.legs.reduce((y, l) => y + optMove(l, c.S, S2, D), 0); }, 0);

/** The hedge of the account that holds it (Nik: "it is the account's hedge"). Together shows the one account's hedge. */
export interface Hedge {
  /** none: nothing asked and nothing on. start: asked, not on yet. run: on. close: its days are up and it is still on. */
  state: 'none' | 'start' | 'run' | 'close';
  /** more than 100 delta away from what is asked */ drift: boolean; /** it drifted because the companies changed, not because QQQ moved */ grew: boolean;
  /** the size asked for keeps every replayed day under his limit (else it is the size with the smallest worst day) */ fits: boolean; /** the other account holds the hedge for both */ other: boolean;
  who: Book; ticker: string; S: number;
  /** delta asked, and the delta he has: the short and the options together (both as positive numbers) */ asked: number; has: number;
  short: number; legs: Opt[]; calls: number; puts: number; ends: string | null;
  fell: { d: string; q: number } | null; since: string | null; gone: number; left: number; end: string | null; quiet: number;
}
/**
 * The target (Nik, 28 Dec 2026): the size his $25K-a-day rule asks for on both accounts together. It is worked out again
 * after each close and whenever a position changes, and holds still in between: prices alone move the rule across a
 * hundred several times a day. A new size counts once two readings in a row agree on it.
 */
export interface Target { key: string; n: number; v: number; ok: boolean; next?: { key: string; v: number } }
export function targetNow(sd: Src['sd'], was: Target | null): Target | null {
  const f = sd.T?.forecast; if (!f?.names?.length || f.hedge?.sizeRule == null) return was;
  const at = (f.names as any[]).map((x) => `${x.t}:${x.sh}:${(x.legs as any[]).map((l) => `${l.K}${l.put ? 'p' : 'c'}${l.q}`).sort().join(',')}`).sort().join('|');
  let k = 2166136261; for (let i = 0; i < at.length; i++) k = Math.imul(k ^ at.charCodeAt(i), 16777619) >>> 0;
  // n: how many companies had a year of prices. Fewer than before is a reading that failed, not a change
  const key = `${f.hedge.qAt}/${k.toString(36)}`, n = Object.keys(f.plan?.rets ?? {}).length, v = Math.round(f.hedge.sizeRule), now = { key, n, v, ok: f.hedge.sizeOk !== false };
  if (!was) return now;
  if (was.key === key && n <= was.n) return was.next ? { key, n: was.n, v: was.v, ok: was.ok } : was;
  return was.next?.key === key && was.next.v === v ? now : { ...was, next: { key, v } };
}
export const hedgeBook = (s: Src, a: Acct): Book => {
  if (a !== 'T') return a;
  const on = booksOf('T').find((b) => s.holdings.some((h) => h.book_id === b && h.leg === 'hedge' && h.qty < 0));
  if (on) return on;
  return booksOf('T').find((b) => { const h = s.sd[b]?.forecast?.hedge; return h?.state === 'start' && h.sizeRule > 0; }) ?? 'N';
};
export function hedge(s: Src, a: Acct): Hedge | null {
  const who = hedgeBook(s, a), h = s.sd[who]?.forecast?.hedge; if (!h) return null;
  const row = (s.hedge ?? []).find((x: any) => x.book_id === who && !x.ended_on) as any, on = !!h.short;
  // one target for both accounts, asked of the account that holds the hedge; the other one is asked for nothing
  const mine = who === hedgeBook(s, 'T'), both = s.target ?? (s.sd.T?.forecast?.hedge?.sizeRule != null ? { v: s.sd.T.forecast.hedge.sizeRule, ok: s.sd.T.forecast.hedge.sizeOk !== false } : null);
  const asked = Math.round(mine ? both?.v ?? row?.asked_delta ?? h.sizeRule ?? 0 : on ? h.sizeRule ?? 0 : 0);
  const held = (h.held?.legs ?? []) as any[], S = h.held?.S || h.S || h.Q, has = on ? Math.abs(h.held ? h.held.net : h.short.shares) : 0;
  const state = on ? (h.state === 'close' ? 'close' : 'run') : h.state === 'start' && asked > 0 ? 'start' : 'none';
  const drift = state === 'run' && Math.abs(has - asked) > 100;
  return {
    state, drift, grew: drift && mine && row?.asked_delta != null && Math.abs(has - row.asked_delta) <= 100, fits: both?.ok !== false, other: !mine && !on && (h.sizeRule ?? 0) > 0, who, ticker: 'QQQ', S, asked, has, short: on ? h.short.shares : 0,
    legs: held.map((l): Opt => [l.K, l.d, l.n, l.mid ? ivOf(l.mid, S, l.K, Math.max(l.d, 0.5) / 365, !!l.put) : l.iv, l.put ? 1 : 0]),
    calls: held.filter((l) => !l.put).reduce((x, l) => x + l.n, 0), puts: held.filter((l) => l.put).reduce((x, l) => x + l.n, 0), ends: held.map((l) => String(l.ex)).sort()[0] ?? null,
    fell: h.trig ?? null, since: row?.started_on ?? h.short?.opened ?? null, gone: h.gone ?? 0, left: h.left ?? 0, end: h.end ?? row?.planned_end ?? null, quiet: h.quiet ?? 0,
  };
}
/** What the hedge makes when QQQ moves by `m` (a fraction). Not on yet: the size asked for, sold short. */
export const hedgeMove = (h: Hedge | null, m: number, D = 0) => (!h || h.state === 'none' ? 0 : h.short ? -h.short * h.S * m + h.legs.reduce((x, l) => x + optMove(l, h.S, h.S * (1 + m), D), 0) : -h.asked * h.S * m);
/** Cover: what the hedge makes when QQQ falls 10%, over what the book on screen loses in that fall (Together: both accounts). */
export function cover(s: Src, h: Hedge | null, a: Acct) { if (!h) return null; const loss = -bookMove(companies(s, a), 'qqq', -0.1), made = hedgeMove(h, -0.1); return { loss: Math.round(loss), made: Math.round(made), pct: loss > 0 ? Math.round((made / loss) * 100) : null }; }

/** The most he can lose: every price at zero while his puts last, from what his shares and options are worth today. A put
    only counts for shares it covers, inside its own account; a put sold costs its strike. The hedge is apart. Sunny and Nicolay add up to Together. */
export function mostYouCanLose(s: Src, a: Acct) {
  let worth = 0, keep = 0;
  for (const b of booksOf(a)) {
    const by = new Map<string, Holding[]>();
    for (const h of s.holdings) if (h.book_id === b && h.leg !== 'hedge') by.set(h.ticker, [...(by.get(h.ticker) ?? []), h]);
    for (const L of by.values()) {
      const sold = L.filter((h) => h.kind === 'put' && h.qty < 0);
      // a put he sold makes him pay its strike at zero, and hands him shares that a put he holds can cover
      let left = L.filter((h) => h.kind === 'share').reduce((x, h) => x + h.qty, 0) + sold.reduce((x, p) => x - p.qty * p.multiplier, 0);
      worth += L.reduce((x, h) => x + h.value, 0);
      keep += sold.reduce((x, p) => x + p.qty * p.multiplier * (p.strike ?? 0), 0);
      for (const p of L.filter((h) => h.kind === 'put' && h.qty > 0).sort((x, y) => (y.strike ?? 0) - (x.strike ?? 0))) { const n = Math.min(Math.max(0, left), p.qty * p.multiplier); keep += n * (p.strike ?? 0); left -= n; }
    }
  }
  return { worth: Math.round(worth), keep: Math.round(keep), lose: Math.round(worth) - Math.round(keep) };
}
/** The account's own money now (what every percent is of). */
export const ownMoney = (s: Src, a: Acct) => booksOf(a).reduce((x, b) => { const d = s.accountDays.filter((r) => r.book_id === b); return x + (d.length ? d[d.length - 1].value : 0); }, 0);
export const positions = (s: Src, a: Acct) => new Set(s.holdings.filter((h) => booksOf(a).includes(h.book_id) && h.leg !== 'hedge').map((h) => h.ticker)).size;
/** A bet's name is its two biggest companies: "SpaceX and Nvidia". */
export const betName = (s: Src, ts: string[]) => ts.slice(0, 2).map((t) => nameOf(s, t)).join(' and ');
/** Whole percents that still add up to 100: what rounding leaves goes to the parts that lost the most by it. */
export function hundred(a: number[]) { const f = a.map(Math.floor), left = Math.round(a.reduce((x, y) => x + y, 0)) - f.reduce((x, y) => x + y, 0); a.map((v, i) => [v - f[i], i]).sort((x, y) => y[0] - x[0]).slice(0, Math.max(0, left)).forEach(([, i]) => { f[i]++; }); return f; }
