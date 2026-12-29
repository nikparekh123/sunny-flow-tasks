/** One package for Forecast, the Planner and the hedge check. The page does the moving parts (the slider, the steppers)
    from what is here with the same sums (forecast-sums.ts), so it answers at once and agrees with the hedge sheet. */
import { booksOf, nameOf, nyDate, r2, spanOf, type Acct, type Src } from './src.ts';
import { companies, cover, hedge, hedgeMove, hundred, mostYouCanLose, ownMoney, positions } from './forecast-sums.ts';
import { check } from './forecast-check.ts';
import { planner } from './forecast-planner.ts';
import { betsOf } from './bets.ts';

const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
export const forecast = (src: Src, acct: Acct) => {
  const f = src.sd[acct]?.forecast, c = src.sd[acct]?.collar, h = hedge(src, acct);
  if (!f?.names || !c || !h) return {};
  const today = nyDate(src.now), sess = c.sess as string, live = c.state === 'open';
  // QQQ day by day comes from the holder's hedge, so Together and Nicolay see the same strip; today's bar is live
  const q = src.sd[h.who].forecast.hedge, tape = src.tape.QQQ;
  const bars = (q.bars as { d: string | null; q: number | null }[]).map((b) => (b.d === sess && b.q == null && tape?.pct != null ? { d: b.d, q: r2(tape.pct) } : b));
  const at = bars.findIndex((b) => b.d === sess), now = at >= 0 ? at : (q.todayI as number);
  // the result of each day since the hedge went on: the same day sums as Home and Performance
  const on = h.state === 'run' || h.state === 'close', days = !on || !h.since ? [] : bars.filter((b) => b.d && b.d >= h.since! && b.d <= sess && b.q != null).map((b) => { const x = spanOf(src, acct, b.d!, b.d!); return { d: b.d!, b: x.usd - x.hedge, h: x.hedge }; });
  // the strip shows about two months, the hedge can be on for longer: its whole result comes from every day it was on
  const all = on && h.since ? spanOf(src, acct, h.since, sess) : null;
  const cs = companies(src, acct), cv = cover(src, h, acct), past = (f.past ?? []) as any[], size = f.hedge.size || 0, k = size > 0 ? h.asked / size : 0;
  const nb = new Map(betsOf(src, acct).map((b) => [b.id, b]));
  const part = (f.drivers as any[]).filter((d) => d.kind === 'bet'), pct = hundred(part.map((d) => Number(d.money) || 0));
  return {
    at: f.at, day: today, sess, live, own: Math.round(ownMoney(src, acct)), n: positions(src, acct), holder: acct === 'T' && h.state !== 'none' ? (h.who === 'N' ? 'Nicolay' : 'Sunny') : null,
    max: mostYouCanLose(src, acct), q10: Math.round(hedgeMove(h, -0.1)), cover: cv,
    hedge: { ...h, bars, tr: q.trI, now, endI: q.endI, days, sum: all && { b: all.usd - all.hedge, h: all.hedge } },
    drivers: (f.drivers as any[]).map((d) => ({ id: d.id, k: d.kind, own: !!d.own, ...(d.kind === 'bet' && !d.own && nb.get(d.id) ? { n: nb.get(d.id)!.n, many: nb.get(d.id)!.many } : {}), tk: d.kind === 'bet' ? d.tk : [], w: d.kind === 'bet' ? pct[part.indexOf(d)] : null, at: d.at, pts: !!d.pts, mx: d.mx, step: d.step, sig: d.sig, ix: d.ix, link: d.link ?? null, mkt: d.mkt ?? null })),
    cs: cs.map((x) => ({ ...x, S: r2(x.S), n: nameOf(src, x.t), w: Math.round(x.w), b: Object.fromEntries(Object.entries(x.b).map(([i, v]) => [i, r4(v)])) })),
    // a replayed period with the hedge on by its own rule, at the size asked for (the server replays its own size)
    past: past.map((p) => ({ t: p.t, from: p.from, to: p.to, q: p.q, a: p.a, b: h.state === 'none' ? null : Math.round(p.a + (p.b - p.a) * k) })),
    young: young(src, past, booksOf(acct)),
    check: check(src, h, acct),
    plan: planner(src, acct, h),
  };
};
/** Companies too new for the replayed dates, the ones he holds most of first. */
function young(s: Src, past: any[], books: string[]) {
  const miss = new Set(past.flatMap((p) => (p.missing ?? []) as string[])), w = (t: string) => s.holdings.filter((h) => h.ticker === t && books.includes(h.book_id)).reduce((x, h) => x + Math.abs(h.value), 0);
  return [...miss].sort((a, b) => w(b) - w(a)).map((t) => nameOf(s, t));
}
