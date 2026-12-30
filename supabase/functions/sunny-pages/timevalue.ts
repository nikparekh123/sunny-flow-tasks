/** The Calls sold panel: what the calls open now were sold for and what they are worth, how each one ends, and today. */
import { booksOf, dayOf, sum, type Acct, type Build, type Src } from './src.ts';
import { context, words } from './blend-base.ts';
import { md, prevDay } from './blend-cal.ts';
import { ahead, rateOf } from './decay.ts';
import { alongDates, soldEach, soldLines } from './stories.ts';

const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], my = (d: string) => `${MO[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const st = (v: number) => `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
/** Two strikes by name, more as a range. */
const strikes = (K: number[]) => (K.length === 1 ? st(K[0]) : K.length === 2 ? `${st(K[0])} and ${st(K[1])}` : `${st(K[0])} to ${st(K[K.length - 1])}`);

/** One call position: strike, end date, how many, what he sold them for, what they cost now, and what it made him since the last close (null = not known call by call). */
interface One { t: string; k: number; e: string; n: number; sold: number; now: number; day: number | null; /** shares behind it, and whether it has a price now */ sh: number; ok: boolean }
/**
 * Every call sold that is open, one by one. They add up to the page's own two totals to the dollar: sold for comes from the
 * trades, worth now from the prices of Sundial's board, and what rounding leaves over goes to the biggest one. The day is the
 * account's own: IBKR's closing price of the evening before against now (`holdings`). Once IBKR has reported the day, its
 * record knows it company by company, not call by call: then a company with one call has it, the others only as a whole.
 */
function each(s: Src, a: Acct, sold: number, worth: number): { one: One[]; day: Map<string, number> } {
  const by = new Map<string, One>(), day = new Map<string, number>();
  for (const b of booksOf(a)) {
    const D = dayOf(s, b), H = s.holdings.filter((h) => h.leg === 'calls_sold' && h.book_id === b && h.expiry), got = soldEach(s, b), sess = D.day, fresh = !D.closed && H.every((h) => h.since != null && h.since >= prevDay(sess) && h.since < sess);
    const L = new Map<string, any>((s.sd[b].collar.names as any[]).flatMap((n) => (n.callLegs ?? []).map((l: any) => [`${n.t}|${Number(l.K)}|${l.ex}`, l] as const)));
    // the day of a company: its open calls and those he bought back today
    if (fresh) for (const h of H) day.set(h.ticker, (day.get(h.ticker) ?? 0) + h.made); else for (const n of D.names) if (n.cs) day.set(n.t, (day.get(n.t) ?? 0) + n.cs);
    const open = H.filter((h) => h.qty < 0), alone = (t: string) => open.filter((h) => h.ticker === t).length === 1;
    for (const h of open) {
      const l = L.get(`${h.ticker}|${Number(h.strike)}|${h.expiry}`), n = -h.qty, ok = l?.now > 0 || Number(h.price) > 0, now = l?.now != null ? n * h.multiplier * l.now : -h.value, c = got(h.ticker, h.strike!, h.expiry!) ?? (l?.paid ? n * h.multiplier * l.paid : now), d = fresh ? h.made : alone(h.ticker) ? D.names.find((z) => z.t === h.ticker)?.cs ?? null : null;
      const k = `${h.ticker}|${h.strike}|${h.expiry}`, o = by.get(k); if (o) { o.n += n; o.sold += c; o.now += now; o.sh += n * h.multiplier; o.ok &&= ok; o.day = o.day == null || d == null ? null : o.day + d; } else by.set(k, { t: h.ticker, k: Number(h.strike), e: h.expiry!, n, sold: c, now, day: d, sh: n * h.multiplier, ok });
    }
  }
  const one = [...by.values()], fit = (f: 'sold' | 'now', all: number) => { const big = one.reduce((p, q) => (q[f] > p[f] ? q : p), one[0]); for (const o of one) o[f] = Math.round(o[f]); if (big) big[f] += all - sum(one, (o) => o[f]); };
  fit('sold', sold); fit('now', worth); return { one, day };
}

/** His rule of 21 December: calls sold within 20% of the price need shares (100 a call) or calls bought behind them, in the same account. The companies where they do not have them, and how many calls that is. */
const NEAR = 1.2;
function bareCalls(s: Src, a: Acct, px: (t: string) => number) {
  const out = new Map<string, { bare: number; all: number; K: number }>();
  for (const b of booksOf(a)) {
    const H = s.holdings.filter((h) => h.book_id === b && h.leg !== 'hedge' && h.qty !== 0), n = (t: string, leg: string, f = (_: number) => true) => sum(H.filter((h) => h.ticker === t && h.leg === leg && f(Number(h.strike))), (h) => Math.abs(h.qty));
    for (const t of new Set(H.filter((h) => h.leg === 'calls_sold').map((h) => h.ticker))) {
      const p = px(t); if (!p) continue; const near = n(t, 'calls_sold', (k) => k <= p * NEAR), have = n(t, 'shares') / 100 + n(t, 'calls_bought'), bare = Math.ceil(near - have - 1e-9); if (near <= 0 || bare <= 0) continue;
      const o = out.get(t) ?? { bare: 0, all: 0, K: Infinity }; o.bare += bare; o.all += n(t, 'calls_sold'); o.K = Math.min(o.K, ...H.filter((h) => h.ticker === t && h.leg === 'calls_sold').map((h) => Number(h.strike))); out.set(t, o);
    }
  }
  return out;
}

export const timevalue: Build = (s, a) => {
  const x = context(s, a), k = s.sd[a]?.collar?.kpi, puts = k?.putCost?.v > 0 ? { paid: Math.round(k.putCost.v), worth: Math.round(k.putCost.worth) } : null;
  const S = soldLines(s, a); if (!x || !S) return { none: true, puts };
  const books = booksOf(a) as string[], H = s.holdings.filter((h) => h.leg === 'calls_sold' && books.includes(h.book_id) && h.expiry), now = Date.parse(x.sess), mo = (d: string) => Math.max(0.05, (Date.parse(d) - now) / 864e5 / 30.44);
  const px = (t: string) => x.by.get(t)?.c.price as number, name = (t: string) => x.by.get(t)?.nm ?? t, D = dayOf(s, a);
  const months = new Map<string, number>(), E = [...new Set(H.map((h) => h.expiry!))].sort(); E.forEach((e) => months.set(my(e), (months.get(my(e)) ?? 0) + 1));
  const bare = bareCalls(s, a, px);
  const ends = E.map((e) => {
    const L = H.filter((h) => h.expiry === e), T = [...new Set(L.map((h) => h.ticker))].map((t) => {
      const R = L.filter((h) => h.ticker === t), n = Math.round(-sum(R, (h) => h.qty)), K = [...new Set(R.map((h) => h.strike!))].sort((p, q) => p - q);
      // of what a call costs, only what is above the stock's own price over the strike melts away
      return { t, n: name(t), k: `${n} ${n === 1 ? 'call' : 'calls'} at ${strikes(K)}`, v: Math.round(-sum(R, (h) => h.value)), c: n, tv: sum(R, (h) => -h.qty * h.multiplier * Math.max(0, h.price - Math.max(0, (px(t) ?? 0) - h.strike!))) };
    }).sort((p, q) => q.v - p.v);
    const c = sum(T, (r) => r.c), B = T.filter((r) => bare.has(r.t) && L.some((h) => h.ticker === r.t && h.strike! <= px(r.t) * NEAR));
    const look = B.length ? { t: B.map((r) => r.n), w: B.map((r) => { const o = bare.get(r.t)!, f = Math.round((o.K / px(r.t) - 1) * 100); return `${r.n}: ${o.bare} of its ${o.all} ${o.all === 1 ? 'call has' : 'calls have'} no shares behind ${o.all === 1 ? 'it' : 'them'}. The nearest strike, ${st(o.K)}, is ${f < 0 ? 'under the price' : `${f}% above the price`}.`; }) } : null;
    return { l: months.get(my(e))! > 1 ? `${md(e)}, ${e.slice(0, 4)}` : my(e), m: Math.round(mo(e) * 100) / 100, v: Math.round(-sum(L, (h) => h.value)), tv: Math.round(sum(T, (r) => r.tv)), s: `${T.length} ${T.length === 1 ? 'company' : 'companies'}, ${c} ${c === 1 ? 'call' : 'calls'}`, r: T.map(({ n, k: q, v }) => ({ n, k: q, v })), ...(look ? { look } : {}) };
  });
  // the day: a call sold that got dearer costs him, one that got cheaper helps him. A few dollars either way is not a move
  const T = D.names.filter((n) => Math.abs(n.cs) >= 0.5).map((n) => { const m = x.by.get(n.t)?.mv.d; return { n: name(n.t), v: Math.round(n.cs), s: m == null ? '' : Math.abs(m) < 0.05 ? 'stock flat' : `stock ${m > 0 ? 'up' : 'down'} ${Math.abs(m).toFixed(1)}%` }; }).sort((p, q) => Math.abs(q.v) - Math.abs(p.v));
  const sold = S.sold[S.sold.length - 1], worth = S.worth[S.worth.length - 1], day = D.parts.cs;
  if (T.length) T[0].v += day - sum(T, (r) => r.v);   // a dollar or two of rounding goes to the biggest, so the rows add up to the day
  // what he sold, company by company, and under each every call (add-only: the Mac's list)
  const E1 = each(s, a, sold, worth), lab = (e: string) => (months.get(my(e))! > 1 ? `${md(e)}, ${e.slice(0, 4)}` : my(e));
  const co = [...new Set([...E1.one.map((o) => o.t), ...[...E1.day].filter(([, v]) => Math.abs(v) >= 0.5).map(([t]) => t)])].map((t) => {
    const L = E1.one.filter((o) => o.t === t).sort((p, q) => (p.e === q.e ? p.k - q.k : p.e < q.e ? -1 : 1)), d = Math.round(E1.day.get(t) ?? 0);
    for (const o of L) if (o.day != null) o.day = Math.round(o.day);
    return { t, nm: name(t), px: px(t) ?? null, mv: x.by.get(t)?.mv.d ?? null, day: d, L: L.map((o) => [o.k, lab(o.e), o.n, o.sold, o.now, o.day]) };
  });
  // what comes: every call worked out day by day (add-only: the new Ahead)
  const go = ahead(E1.one.map((o) => ({ px: px(o.t) ?? null, k: o.k, e: o.e, n: o.sh, now: o.ok ? o.now : null })), E, s.now, rateOf(s));
  return { at: s.now, sold, worth, since: my(S.from), back: Math.max(0.2, Math.round((-mo2(S.from, x.sess)) * 100) / 100), x: alongDates(S.days), ls: S.sold, lw: S.worth, ends, day: { l: words(x, 'd').Day, v: day, r: T }, puts, co, ...(go ? { ahead: go } : {}) };
};
const mo2 = (from: string, to: string) => (Date.parse(from) - Date.parse(to)) / 864e5 / 30.44;
