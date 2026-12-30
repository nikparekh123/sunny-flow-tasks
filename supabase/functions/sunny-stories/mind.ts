/**
 * What Sunny knows about a price before it says anything: its habits, its streaks, when a move happened, what it means for him.
 * Only sums, no words. Shared by sunny-stories (the market) and sunny-pages (the account): both hand in their own closes and holdings.
 */
import { GROUPS } from './groups.ts';

export type Sp = 'd' | 'w' | 'm' | 'q' | 'y';
export type Days = [string, number][];
export interface Held { ticker: string; leg: string; value: number; strike: number | null; qty: number }
export interface Prices {
  /** the session the numbers are of: the last close of every list, or the price now */ day: string;
  y: Record<string, Days>; /** the next report */ rep: Record<string, { d: string; sure: boolean }>;
}
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const plus = (d: string, n: number) => iso(Date.parse(d) + n * 864e5);
export const months = (d: string, n: number) => { const [Y, m, z] = d.split('-').map(Number), l = new Date(Date.UTC(Y, m - 1 + n + 1, 0)).getUTCDate(); return iso(Date.UTC(Y, m - 1 + n, Math.min(z, l))); };
const memo = <T>(f: (k: string) => T) => { const m = new Map<string, T>(); return (k: string) => { if (!m.has(k)) m.set(k, f(k)); return m.get(k)!; }; };

/** The part that is the same for everyone: worked out once, however many accounts ask. */
export function prices({ day: TODAY, y, rep }: Prices) {
  /** How many closes there are up to a day. */
  const upto = (t: string, d: string) => { const L = y[t] ?? []; let a = 0, b = L.length; while (a < b) { const m = (a + b) >> 1; if (L[m][0] <= d) a = m + 1; else b = m; } return a; };
  const from = memo((k) => { const day = k.slice(1), sp = k[0] as Sp; return sp === 'y' ? months(day, -12) : sp === 'q' ? months(day, -3) : sp === 'm' ? months(day, -1) : sp === 'w' ? plus(day, -((new Date(day).getUTCDay() + 6) % 7) - 3) : plus(day, -1); });
  const L = memo((k) => (y[k.slice(10)] ?? []).slice(0, upto(k.slice(10), k.slice(0, 10)))), at = (t: string, d: string) => { const i = upto(t, d); return i ? y[t][i - 1][1] : null; };
  const chg = (t: string, a: string, b: string) => { const p = at(t, a), z = at(t, b); return p && z ? (z / p - 1) * 100 : null; };
  const all = memo((t) => { const A = y[t] ?? []; return A.slice(1).map((r, i) => [r[0], (r[1] / A[i][1] - 1) * 100] as [string, number]); });
  const days = (t: string, day = TODAY): Days => { const i = upto(t, day) - 1; return i <= 0 ? [] : i === all(t).length ? all(t) : all(t).slice(0, i); };
  const ret = (t: string, sp: Sp, day = TODAY): number | null => (sp === 'd' ? days(t, day).at(-1)?.[1] ?? null : chg(t, from(sp + day), day) ?? (sp === 'y' && y[t]?.length > 200 && y[t][0][0] <= plus(from(sp + day), 7) ? (at(t, day)! / y[t][0][1] - 1) * 100 : null));
  /** How far it goes on a usual day, over the last 60 before this one. */
  const usual = memo((k) => { const D = days(k.slice(10), k.slice(0, 10)).slice(-61, -1).map((r) => Math.abs(r[1])); return D.length < 30 ? null : D.reduce((a, b) => a + b, 0) / D.length; });
  const hiLo = memo((k) => { const day = k.slice(0, 10), a = months(day, -12), V = L(k).filter((r) => r[0] > a).map((r) => r[1]), z = V.at(-1) ?? NaN; return { n: V.length, hi: (z / Math.max(...V) - 1) * 100, lo: (z / Math.min(...V) - 1) * 100 }; });
  const link = memo((k) => { const [a, b, day] = k.split('|'), n = 126, A = new Map(days(a, day).slice(-n)), B = days(b, day).slice(-n).filter((r) => A.has(r[0])), X = B.map((r) => A.get(r[0])!), Z = B.map((r) => r[1]), c = X.length; if (c < 60) return 0; const mx = X.reduce((p, v) => p + v, 0) / c, mz = Z.reduce((p, v) => p + v, 0) / c; let u = 0, v = 0, w = 0; X.forEach((x, i) => { u += (x - mx) * (Z[i] - mz); v += (x - mx) ** 2; w += (Z[i] - mz) ** 2; }); return v * w > 0 ? u / Math.sqrt(v * w) : 0; });
  return {
    TODAY, y, rep, at, chg, days, ret, from: (d: string, sp: Sp) => from(sp + d), L: (t: string, d = TODAY) => L(d + t), usual: (t: string, d = TODAY) => usual(d + t), hiLo: (t: string, d = TODAY) => hiLo(d + t), corr: (a: string, b: string, d = TODAY) => link(`${a}|${b}|${d}`),
    /** Days in a row the same way, this one included. */
    run(t: string, d = TODAY) { const D = days(t, d), z = Math.sign(D.at(-1)?.[1] ?? 0); let n = 0; for (let i = D.length - 1; i >= 0 && Math.sign(D[i][1]) === z && Math.abs(D[i][1]) > 0.02; i--) n++; return n * z; },
    /** Of the last five days, how many went this way. */
    five: (t: string, d: string, z: number) => days(t, d).slice(-5).filter((r) => r[1] * z > 0).length,
    /** Months in a row (whole months back from this day) that it went one way, or that it beat another. */
    monthsRun(t: string, d = TODAY, r?: string) { let n = 0, z = 0; for (let i = 0; i < 11; i++) { const p = months(d, -i - 1), q = i ? months(d, -i) : d, a = chg(t, p, q), b = r ? chg(r, p, q) : 0; if (a == null || b == null || !((y[t]?.[0]?.[0] ?? '9') <= p)) break; const s = Math.sign(a - b); if (!i) z = s; if (s !== z || Math.abs(a - b) < 0.3) break; n++; } return n * z; },
    weeksRun(t: string, d: string, r: string) { let n = 0, z = 0; for (let i = 0; i < 12; i++) { const p = plus(d, -7 * i - 7), q = plus(d, -7 * i), a = chg(t, p, q), b = chg(r, p, q); if (a == null || b == null) break; const s = Math.sign(a - b); if (!i) z = s; if (s !== z || Math.abs(a - b) < 0.1) break; n++; } return n * z; },
    /** The biggest day of a span that went the way of the span. */
    bigDay(t: string, sp: Sp, d = TODAY) { const a = from(sp + d), v = ret(t, sp, d) ?? 0; let b: [string, number] | undefined; for (const r of days(t, d)) if (r[0] > a && r[1] * v > 0 && (!b || Math.abs(r[1]) > Math.abs(b[1]))) b = r; return b; },
    /** Everyone in a list, best first. */
    order: (T: string[], sp: Sp, d = TODAY) => T.map((t) => [t, ret(t, sp, d)] as [string, number]).filter((r) => r[1] != null).sort((p, z) => z[1] - p[1]),
  };
}
export const groupOf = (t: string) => GROUPS.filter((g) => g.co.includes(t)).sort((p, z) => Number(z.co[0] === t) - Number(p.co[0] === t))[0];

/** The same with one account's holdings: how big each is, his sold calls and his puts. `opened`: the first day he sold each call that is open. */
export function mind(P: ReturnType<typeof prices>, held: Held[], opened: { ticker: string; strike: number; d: string }[]) {
  const B = held.filter((h) => h.leg !== 'hedge' && h.qty), long = B.filter((h) => h.leg === 'shares' || h.leg === 'calls_bought'), all = long.reduce((s, h) => s + h.value, 0), w: Record<string, number> = {};
  for (const h of long) w[h.ticker] = (w[h.ticker] ?? 0) + (h.value / all) * 100;
  const rank = Object.entries(w).sort((p, z) => z[1] - p[1]).map((r) => r[0]), px = (t: string) => P.at(t, P.TODAY);
  /** The nearest call he sold on it: how far above the price. */
  const sold = (t: string) => { const S = B.filter((h) => h.ticker === t && h.leg === 'calls_sold').map((h) => Number(h.strike)), p = px(t); if (!S.length || !p) return null; const k = Math.min(...S); return { k, up: (k / p - 1) * 100 }; };
  return {
    ...P, w, rank, px, sold, /** everything he has, also without shares or calls bought */ has: new Set(B.map((h) => h.ticker)),
    /** How far that call was above the price on the day he sold it. */
    soldOn: (t: string) => { const s = sold(t); if (!s) return null; const d = opened.filter((r) => r.ticker === t && r.strike === s.k).map((r) => r.d).sort()[0], p = d ? P.at(t, d) : null; return d && p ? { d, up: (s.k / p - 1) * 100 } : null; },
    puts: (t: string) => B.filter((h) => h.ticker === t && h.leg === 'puts_bought').map((h) => Number(h.strike)).sort((a, b) => b - a),
    /** With oil, rates, the dollar, gold: the ones of his that usually move with it, and against it. */
    tied: (f: string, d: string, min = 0.2) => { const R = rank.map((t) => [t, P.corr(t, f, d)] as [string, number]); return { up: R.filter((r) => r[1] >= min).map((r) => r[0]), dn: R.filter((r) => r[1] <= -min).map((r) => r[0]) }; },
  };
}
export type Mind = ReturnType<typeof mind>;
/** A trade in calls he sold. */
export interface Sale { book_id: string; day: string; ticker: string; strike: number | string | null; expiry: string | null; opens: boolean; qty: number | string }
/** The first day each call that is open now was sold: a call that was bought back whole and sold again counts from the second time. */
export function opened(sales: Sale[], books: string[]): { ticker: string; strike: number; d: string }[] {
  const pos = new Map<string, { q: number; d: string; ticker: string; strike: number }>();
  for (const t of sales) { if (!books.includes(t.book_id) || t.strike == null) continue; const k = `${t.book_id}|${t.ticker}|${Number(t.strike)}|${t.expiry}`, p = pos.get(k) ?? { q: 0, d: t.day, ticker: t.ticker, strike: Number(t.strike) }, q = Number(t.qty); if (t.opens) { if (p.q <= 0) p.d = t.day; p.q += q; } else p.q = Math.max(0, p.q - q); pos.set(k, p); }
  return [...pos.values()].filter((p) => p.q > 0).map(({ ticker, strike, d }) => ({ ticker, strike, d }));
}
