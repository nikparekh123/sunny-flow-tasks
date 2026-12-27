/**
 * Home under the row of six prices: the world, his book from above, inside it, and what is coming (design file "Home Blend").
 * A package holds every version of the day that is true at the moment it is made: the live one, or once the market is
 * closed both "after the close" and the look back at the week. The page shows the one that fits its clock.
 */
import type { Build } from './src.ts';
import { nextDay, plus, trading, wdl, type Mo } from './blend-cal.ts';
import { context, r4, words, type Ctx } from './blend-base.ts';
import { coming, economy, inflation, nextWeek, outside, releases, sectors, upcoming, world } from './blend-world.ts';
import { acts, averages, basis, bets, counts, movers, ring, setup, shape, three, why } from './blend-book.ts';
import { value, wall } from './blend-worth.ts';
import { now } from './blend-now.ts';

function version(x: Ctx, mo: Mo) {
  const k = basis(x, mo), W = words(x, k), w = world(x, mo), c = coming(x, mo), slow = mo === 'pre' || mo === 'weekend';
  return {
    k, day: W.Day, on: W.on, today: x.today, ...w, b1: shape(x), b2: why(x, mo), i1: counts(x, mo), i2: acts(x, mo), ...c, TD: three(x, mo), BT: bets(x, mo), MG: movers(x, mo),
    ...(mo === 'open' ? { NOW: now(x) } : { FX: outside(x, mo) }), ...(mo === 'weekend' ? { NW: nextWeek(x) } : releases(x, mo)), slow,
  };
}
export const blend: Build = (s, a) => {
  const x = context(s, a); if (!x) return { none: true };
  // the evening before a closed day the look back is ready too, so it is there at midnight without a new package
  const M: Mo[] = x.mo === 'post' && !trading(plus(x.lday, 1)) ? ['post', 'weekend'] : [x.mo], slow = M.some((m) => m === 'pre' || m === 'weekend');
  return {
    mo: x.mo, sd: wdl(x.sess), nd: wdl(nextDay(x.lday)), n: x.N.length, U: x.U.map((u) => ({ n: u.nm, k: u.kind[0], w: r4(u.w), c: u.tk.length })), C: x.N.map((n) => [n.t, n.nm, n.u, r4(n.w), ...(['p', 'd', 'w'] as const).map((k) => (n.mv[k] == null ? null : r4(n.mv[k]!)))]),
    V: Object.fromEntries(M.map((m) => [m, version(x, m)])), SEC: sectors(x), SET: setup(x), INF: inflation(x), RC: averages(x), UP: upcoming(x), ...(slow ? { ECO: economy(x), RL: ring(x), VA: value(x), WL: wall(x) } : {}),
  };
};
