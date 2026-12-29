/**
 * The hedge check (design file 04): what woke it, his hedge, his book, how the book moves with QQQ, SPY, IWM and the 11
 * sector funds, three sizes against a 10% fall, and one answer. It is worked out from the same numbers as the hedge
 * itself, so its cover is the hedge's cover. It looks at the book on screen: in Together both accounts, whoever holds the hedge.
 */
import { booksOf, money, nameOf, sum, type Acct, type Src } from './src.ts';
import { companies, cover, hedgeMove, hundred, mostYouCanLose, positions, type Hedge } from './forecast-sums.ts';
import { betsOf } from './bets.ts';

const MAIN = ['QQQ', 'SPY', 'IWM'], SECT = ['XLK', 'XLC', 'XLY', 'XLP', 'XLV', 'XLF', 'XLI', 'XLE', 'XLB', 'XLU', 'XLRE'];
const n0 = (v: number) => Math.round(v).toLocaleString('en-US'), pc = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;
const s = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
function corr(a: number[], b: number[]) {
  const n = a.length, ma = sum(a, (x) => x) / n, mb = sum(b, (x) => x) / n; let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < n; i++) { ab += (a[i] - ma) * (b[i] - mb); aa += (a[i] - ma) ** 2; bb += (b[i] - mb) ** 2; }
  return n > 20 && aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : null;
}
/** What woke it on a day: a company added, a company 3% up or down, the hedge drifted, QQQ fell 3%, its days are up. */
function woke(src: Src, h: Hedge, acct: Acct, d: string, sess: string) {
  const books = booksOf(acct) as string[], c = src.sd[acct].collar, mine = src.legDays.filter((l) => books.includes(l[0]) && l[3] !== 'hedge'), before = mine.reduce((x, l) => (l[1] < d && l[1] > x ? l[1] : x), '');
  const held = new Set(mine.filter((l) => l[1] === before && l[4] !== 0).map((l) => l[2]));
  const added = before ? [...new Set((src.trades ?? []).filter((t) => books.includes(t.book_id) && t.day === d && t.opens && t.leg !== 'hedge' && !held.has(t.ticker)).map((t) => t.ticker))] : [];
  const mv = (c.names as any[]).map((n) => {
    if (d === sess) return { t: n.t as string, m: Number(n.move) };
    const L = src.closes[n.t] ?? [], i = L.findIndex((x) => x[0] === d); return { t: n.t as string, m: i > 0 ? (L[i][1] / L[i - 1][1] - 1) * 100 : 0 };
  }).filter((x) => Math.abs(x.m) >= 3).sort((a, b) => Math.abs(b.m) - Math.abs(a.m));
  const up = mv.filter((x) => x.m > 0), dn = mv.filter((x) => x.m < 0), W: string[] = [];
  if (h.fell?.d === d && h.state !== 'none') W.push(`QQQ fell ${pc(Math.abs(h.fell.q))}`);
  if (d === sess && h.state === 'close') W.push('the 20 trading days are up');
  if (d === sess && h.drift) W.push('the hedge has drifted');
  if (added.length) W.push(s(added.length, 'new position added', 'new positions added'));
  if (up.length) W.push(s(up.length, 'position is up', 'positions are up'));
  if (dn.length) W.push(s(dn.length, 'position is down', 'positions are down'));
  const who = [...new Set([...added, ...mv.map((x) => x.t)])];
  return W.length ? { d, w: W.join(', '), names: who.length ? list(who.map((t) => nameOf(src, t))) : '', id: [...W.slice(0, W.length - (up.length ? 1 : 0) - (dn.length ? 1 : 0)), ...who].join('|') } : null;
}
const list = (a: string[]) => (a.length > 4 ? `${a.slice(0, 3).join(', ')} and ${a.length - 3} more` : a.join(', '));

export function check(src: Src, h: Hedge, acct: Acct) {
  const f = src.sd[acct].forecast, sess = src.sd[acct].collar.sess as string, live = src.sd[acct].collar.state === 'open', P = f.plan;
  let w = woke(src, h, acct, sess, sess);
  // nothing today: the last day something did
  if (!w) for (const d of [...new Set((src.closes[Object.keys(src.closes)[0]] ?? []).map((x) => x[0]))].filter((x) => x < sess).slice(-20).reverse()) { w = woke(src, h, acct, d, sess); if (w) break; }
  // how the book, replayed day by day as it stands now, moves beside each fund
  const funds = [...MAIN, ...SECT].map((t) => {
    const L = src.world[t] ?? src.closes[t] ?? [], R = new Map<string, number>(); for (let i = 1; i < L.length; i++) R.set(L[i][0], L[i][1] / L[i - 1][1] - 1);
    const a: number[] = [], b: number[] = []; (P?.replay ?? []).forEach((d: string, i: number) => { const x = R.get(d); if (x != null) { a.push(P.P[i]); b.push(x); } });
    return { t, c: corr(a, b) };
  });
  const have = funds.filter((x) => x.c != null) as { t: string; c: number }[], best = have.reduce((a, b) => (b.c > a.c ? b : a), have[0] ?? { t: 'QQQ', c: 0 }), sect = have.filter((x) => SECT.includes(x.t)).sort((a, b) => b.c - a.c)[0] ?? null;
  const qqq = have.find((x) => x.t === 'QQQ')?.c ?? 0, match = best.t === 'QQQ' || best.c - qqq < 0.05 ? 'QQQ' : best.t;
  // three sizes, all with the mix of short and calls he has now
  const cv = cover(src, h, acct)!, base = h.has || h.asked, one = (h.state === 'none' ? 0.1 * h.S : base ? hedgeMove(h, -0.1) / base : 0), at = (d: number) => (cv.loss > 0 ? Math.round((d * one * 100) / cv.loss) : 0);
  const Z = h.state === 'none' ? [0, 100, 200] : h.state === 'start' ? [0, h.asked, h.asked + 100] : h.state === 'close' ? [h.has, Math.round(h.has / 200) * 100, 0]
    : Math.abs(h.has - h.asked) < 30 ? [Math.max(100, h.asked - 200), h.has, h.asked + 100] : h.has < h.asked ? [h.has, h.asked, h.asked + 100] : [h.asked - 100, h.asked, h.has];
  const gap = Math.round(h.asked - h.has), over = -gap;
  // 0 close, 1 keep, 2 add, 3 take some off (Nik's fourth answer)
  const a = h.state === 'close' ? 0 : h.state === 'start' ? 2 : h.drift ? (gap > 0 ? 2 : 3) : 1;
  const pick = a === 0 ? 2 : a === 2 ? 1 : a === 3 ? 1 : Math.max(0, Z.indexOf(h.has));
  const t = a === 0 ? `Close the hedge` : a === 3 ? `Take ${n0(over)} delta of QQQ off` : a === 2 ? (h.state === 'start' ? `New hedge: ${n0(h.asked)} delta of QQQ` : `Hedge ${n0(gap)} more delta of QQQ`) : '';
  const lost = h.test?.w != null ? money(-h.test.w) : '';
  const r = a === 0 ? 'Its 20 trading days are done and no new −3% day has started the count again.'
    : h.state === 'start' ? `QQQ fell ${pc(Math.abs(h.fell?.q ?? 3))}. ${n0(h.asked)} delta of QQQ covers ${at(h.asked)}% of a 10% drop.`
    : a >= 2 ? `The worst day of the past year would now cost ${lost ? `both accounts ${lost}` : 'more than $25K across both accounts'}. ${n0(Math.abs(gap))} ${gap > 0 ? 'more' : 'less'} delta ${h.test!.fits ? 'keeps it under $25K' : 'gets closest to $25K'}.`
    : h.state === 'none' ? 'No hedge is asked for, so there is nothing to change.'
    : h.test?.bad ? 'No size of QQQ hedge keeps the worst day of the past year under $25K. This one comes closest.'
    : h.test ? `With this hedge, the worst day of the past year ${lost ? `would cost both accounts ${lost}, under your $25K` : 'stays under $25K across both accounts'}.`
    : `${n0(h.has)} delta of QQQ covers ${at(h.has)}% of a 10% drop.`;
  const M = mostYouCanLose(src, acct), hs = src.holdings.filter((x) => (booksOf(acct) as string[]).includes(x.book_id) && x.leg !== 'hedge');
  const px = new Map(companies(src, acct).map((x) => [x.t, x.S])), sh = sum(hs.filter((x) => x.kind === 'share'), (x) => x.qty * (px.get(x.ticker) ?? x.price)), dl = sum(hs, (x) => x.delta_shares * (px.get(x.ticker) ?? 0));
  const all = (f.bets as any[]).filter((b) => b.names?.length), whole = hundred(all.map((b) => Number(b.money) || 0)), bets = all.map((b, i) => ({ ...b, money: whole[i] })), real = bets.filter((b) => b.id !== 'own').sort((x, y) => y.money - x.money), own = bets.find((b) => b.id === 'own'), rest = real.slice(2);
  const nb = new Map(betsOf(src, acct).map((b) => [b.id, b.n])), called = (b: any) => nb.get(b.id) ?? b.names.slice(0, 2).map((t: string) => nameOf(src, t)).join(' and ');
  const said = [...real.slice(0, 2).map((b) => `${called(b)} ${b.money}%`), ...(rest.length === 1 ? [`${called(rest[0])} ${rest[0].money}%`] : rest.length ? [`${rest.length} smaller bets ${sum(rest, (b) => b.money)}%`] : []), ...(own ? [`on their own ${own.money}%`] : [])];
  const parts = [h.short ? `short ${n0(h.short)}` : '', h.calls ? `${n0(h.calls)} calls` : '', h.puts ? `${n0(h.puts)} puts` : ''].filter(Boolean);
  return {
    // the page plays the run once for each new reason
    id: `${w?.d ?? sess}|${acct}|${w?.id ?? ''}|${a}`, day: w?.d ?? sess, at: live && w?.d === sess ? f.at : null,
    w: w?.w ?? '', names: w?.names ?? '',
    hedge: h.state === 'none' ? 'None' : h.state === 'start' ? 'None yet' : `${n0(h.has)} delta of QQQ: ${parts[0]}${parts.length > 1 ? ` with ${parts.slice(1).join(' and ')}` : ''}${acct === 'T' ? `, in ${h.who === 'N' ? 'Nicolay' : 'Sunny'}’s account` : ''}`,
    book: `${positions(src, acct)} positions, ${money(M.worth)}`,
    delta: sh > 0 ? `${Math.round((dl / sh) * 100)}% of ${acct === 'T' ? 'the' : 'your'} shares` : '',
    bets: said.join(', '),
    funds: [...MAIN.map((x) => ({ t: x, c: have.find((y) => y.t === x)?.c ?? null })), ...(sect ? [{ t: sect.t, c: sect.c }] : [])].map((x) => ({ t: x.t, c: x.c == null ? null : Math.round(x.c * 100) / 100 })), n: have.length, match,
    sizes: Z.map((d) => ({ l: d ? `${n0(d)} delta` : 'no hedge', c: at(d) })), pick, a, t, r,
  };
}
