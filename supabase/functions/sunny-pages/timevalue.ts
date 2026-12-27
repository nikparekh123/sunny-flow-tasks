/** The Calls sold panel: what the calls open now were sold for and what they are worth, how each one ends, and today. */
import { booksOf, dayOf, sum, type Build } from './src.ts';
import { context, words } from './blend-base.ts';
import { md } from './blend-cal.ts';
import { alongDates, soldLines } from './stories.ts';

const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], my = (d: string) => `${MO[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
const st = (v: number) => `$${v.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
/** Two strikes by name, more as a range. */
const strikes = (K: number[]) => (K.length === 1 ? st(K[0]) : K.length === 2 ? `${st(K[0])} and ${st(K[1])}` : `${st(K[0])} to ${st(K[K.length - 1])}`);

export const timevalue: Build = (s, a) => {
  const x = context(s, a), k = s.sd[a]?.collar?.kpi, puts = k?.putCost?.v > 0 ? { paid: Math.round(k.putCost.v), worth: Math.round(k.putCost.worth) } : null;
  const S = soldLines(s, a); if (!x || !S) return { none: true, puts };
  const books = booksOf(a) as string[], H = s.holdings.filter((h) => h.leg === 'calls_sold' && books.includes(h.book_id) && h.expiry), now = Date.parse(x.sess), mo = (d: string) => Math.max(0.05, (Date.parse(d) - now) / 864e5 / 30.44);
  const px = (t: string) => x.by.get(t)?.c.price as number, name = (t: string) => x.by.get(t)?.nm ?? t, D = dayOf(s, a);
  const months = new Map<string, number>(), E = [...new Set(H.map((h) => h.expiry!))].sort(); E.forEach((e) => months.set(my(e), (months.get(my(e)) ?? 0) + 1));
  const ends = E.map((e) => {
    const L = H.filter((h) => h.expiry === e), T = [...new Set(L.map((h) => h.ticker))].map((t) => {
      const R = L.filter((h) => h.ticker === t), n = Math.round(-sum(R, (h) => h.qty)), K = [...new Set(R.map((h) => h.strike!))].sort((p, q) => p - q);
      // of what a call costs, only what is above the stock's own price over the strike melts away
      return { n: name(t), k: `${n} ${n === 1 ? 'call' : 'calls'} at ${strikes(K)}`, v: Math.round(-sum(R, (h) => h.value)), c: n, tv: sum(R, (h) => -h.qty * h.multiplier * Math.max(0, h.price - Math.max(0, (px(t) ?? 0) - h.strike!))) };
    }).sort((p, q) => q.v - p.v);
    const c = sum(T, (r) => r.c);
    return { l: months.get(my(e))! > 1 ? `${md(e)}, ${e.slice(0, 4)}` : my(e), m: Math.round(mo(e) * 100) / 100, v: Math.round(-sum(L, (h) => h.value)), tv: Math.round(sum(T, (r) => r.tv)), s: `${T.length} ${T.length === 1 ? 'company' : 'companies'}, ${c} ${c === 1 ? 'call' : 'calls'}`, r: T.map(({ n, k: q, v }) => ({ n, k: q, v })) };
  });
  // the day: a call sold that got dearer costs him, one that got cheaper helps him. A few dollars either way is not a move
  const T = D.names.filter((n) => Math.abs(n.cs) >= 0.5).map((n) => { const m = x.by.get(n.t)?.mv.d; return { n: name(n.t), v: Math.round(n.cs), s: m == null ? '' : Math.abs(m) < 0.05 ? 'stock flat' : `stock ${m > 0 ? 'up' : 'down'} ${Math.abs(m).toFixed(1)}%` }; }).sort((p, q) => Math.abs(q.v) - Math.abs(p.v));
  const sold = S.sold[S.sold.length - 1], worth = S.worth[S.worth.length - 1], day = D.parts.cs;
  if (T.length) T[0].v += day - sum(T, (r) => r.v);   // a dollar or two of rounding goes to the biggest, so the rows add up to the day
  return { at: s.now, sold, worth, since: my(S.from), back: Math.max(0.2, Math.round((-mo2(S.from, x.sess)) * 100) / 100), x: alongDates(S.days), ls: S.sold, lw: S.worth, ends, day: { l: words(x, 'd').Day, v: day, r: T }, puts };
};
const mo2 = (from: string, to: string) => (Date.parse(from) - Date.parse(to)) / 864e5 / 30.44;
