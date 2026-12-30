/**
 * The words about the economy: homes, jobs, prices, rates, and the numbers that are still to come. Every figure is the official series' own, every
 * "first since" and "in a row" is counted here, and nothing is said about what was expected (no free source has that).
 * Shared by sunny-stories (homes, what comes this week) and sunny-pages (the rest).
 */
import { months } from './mind.ts';
import { and, cap, did, dm, mon, num, pct, share, type Speak, ud, type Way } from './say.ts';

type S = [string, number][];
export type Fred = Record<string, S>;
export interface Due { d: string; t: string; cat: string }
type Ways = (Way | false | null | undefined | '')[];
/** What the sentences need that the stories themselves do not draw. */
export const MORE = ['MORTGAGE30US', 'HOUST1F', 'CPIAUCNS', 'UNRATE'];
const f = (v: number, n = 1) => `${Number(v.toFixed(n))}%`, last = (s: S) => s[s.length - 1], th = (v: number) => (Math.round(Math.abs(v) / 1000) * 1000).toLocaleString('en-US');
export const yoy = (A: S = []): S => { const m = new Map(A.map((r) => [r[0].slice(0, 7), r[1]])); return A.flatMap(([d, v]): S => { const o = m.get(`${+d.slice(0, 4) - 1}${d.slice(4, 7)}`); return o ? [[d, (v / o - 1) * 100]] : []; }); };
/** How many readings in a row it went this way, the last one included. A reading that was never published ends the count. */
export function run(s: S): number { const G = s.slice(-14).slice(1).map((r, i, A) => Date.parse(r[0]) - Date.parse(s.slice(-14)[i][0])).sort((a, b) => a - b), gap = G[G.length >> 1]; let n = 0; const z = Math.sign(last(s)[1] - s[s.length - 2][1]); for (let i = s.length - 1; i > 0 && z && Math.sign(s[i][1] - s[i - 1][1]) === z && Date.parse(s[i][0]) - Date.parse(s[i - 1][0]) < gap * 1.5; i--) n++; return n * z; }
/** The last reading before this one that was as high (1) or as low (-1). */
const since = (s: S, z: 1 | -1) => { const v = last(s)[1]; for (let i = s.length - 2; i >= 0; i--) if (s[i][1] * z >= v * z) return s[i][0]; return null; };
const ago = (s: S, n: number) => { const d = months(last(s)[0], -n); for (let i = s.length - 1; i >= 0; i--) if (s[i][0] <= d) return s[i]; return null; };
/** "May", "May last year", "May 2024": seen from the reading it is compared with. */
const when = (d: string, from: string) => (d > months(from, -11) ? mon(d) : +d.slice(0, 4) === +from.slice(0, 4) - 1 ? `${mon(d)} last year` : `${mon(d)} ${d.slice(0, 4)}`);
const year = (s: S) => { const a = months(last(s)[0], -12); return s.filter((r) => r[0] > a); }, top = (s: S, z: 1 | -1) => year(s).reduce((p, r) => (r[1] * z > p[1] * z ? r : p));
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], long = (d: string) => `${WD[new Date(d).getUTCDay()]} ${dm(d)}`;
export const due = (cal: Due[], cat: string, day: string) => cal.filter((e) => e.cat === cat && e.d > day).sort((a, b) => (a.d < b.d ? -1 : 1))[0]?.d ?? null;
/** What the Fed did last: how many times in a row it moved the same way, and since when. */
function fed(F: Fred): string | null {
  const A = F.DFEDTARU ?? []; if (A.length < 2) return null; const C = A.slice(1).map((r, i) => [r[0], r[1] - A[i][1]] as [string, number]).filter((r) => Math.abs(r[1]) > 0.01), e = last(A)[0]; if (!C.length) return null; const z = Math.sign(last(C)[1]), L: S = []; for (let i = C.length - 1; i >= 0 && Math.sign(C[i][1]) === z && C[i][0] > months(e, -12); i--) L.unshift(C[i]);
  return !L.length ? `The Fed hasn't moved it since ${when(last(C)[0], e)}.` : L.length === 1 ? `The Fed ${z > 0 ? 'raised' : 'cut'} it on ${dm(L[0][0])}.` : `The Fed ${z > 0 ? 'raised' : 'cut'} it ${L.length === 2 ? 'twice' : `${num(L.length)} times`} since ${mon(L[0][0])}.`;
}

export function homesWays(id: string, F: Fred): Ways | null {
  const cpi = yoy(F.CPIAUCNS), mo = F.MORTGAGE30US ?? [];
  if (id === 'sold') {
    const n = yoy(F.HSN1F), o = F.EXHOSLUSM495S ?? [], y = o.length > 2 ? ago(o, 12) : null; if (!n.length || !y) return null; const oy = (last(o)[1] / y[1] - 1) * 100, r = run(o), k = Math.abs(r), low = last(o)[1] <= Math.min(...year(o).map((x) => x[1])), ny = last(n)[1], m10 = mo.length ? ago(mo, 6) : null;
    return [Math.abs(ny) >= 0.5 && ['S', `New home sales are ${ud(ny)} ${pct(ny)} from a year ago.`, `Lived-in homes are ${ud(oy)} ${pct(oy)}.`], r !== 0 && ['T', `${r < 0 ? 'Fewer' : 'More'} lived-in homes were sold in ${mon(last(o)[0])}.`, k >= 2 ? `That's ${num(k)} months ${r < 0 ? 'down' : 'up'} in a row${low ? ' and the lowest in a year' : ''}.` : `The month before, sales went the other way.${low ? ' It is the lowest in a year.' : ''}`],
      m10 && Math.abs(last(mo)[1] - m10[1]) >= 0.1 && ['B', low ? 'Home sales are at their lowest in a year.' : `Sales of lived-in homes are ${ud(oy)} ${pct(oy)} in a year.`, `A 30 year mortgage costs ${f(last(mo)[1], 2)}. In ${mon(m10[0])} it was ${f(m10[1], 2)}.`]];
  }
  if (id === 'cost') {
    const h = F.CSUSHPINSA ?? [], hy = yoy(h); if (h.length < 14 || !hy.length) return null; const r = run(h), k = Math.abs(r), v = last(hy)[1], z = Math.sign(r), c = cpi.length ? last(cpi)[1] : null, a = `House prices ${z > 0 ? 'rose' : 'slipped'}${k > 1 ? ` ${num(k)} months in a row,` : ''} ${k > 1 ? 'to' : 'in'} ${mon(last(h)[0])}.`;
    // the same months a year before, and when they turned
    const i = h.findIndex((x) => x[0].slice(0, 7) === `${+last(h)[0].slice(0, 4) - 1}${last(h)[0].slice(4, 7)}`), same = z < 0 && k >= 2 && i > 1 && h[i][1] < h[i - 1][1] && h[i - 1][1] < h[i - 2][1]; let j = i; while (same && j + 1 < h.length && h[j + 1][1] < h[j][1]) j++;
    return [['T', a, Math.abs(v) < 0.3 ? "Over the year they're level." : v * z < 0 ? `They're still ${ud(v)} ${f(Math.abs(v))} over the year.` : `Over the year they're ${ud(v)} ${f(Math.abs(v))}.`], c != null && ['S', `House prices are ${ud(v)} ${f(Math.abs(v))} in a year.`, Math.abs(c - v) < 0.3 ? `Prices in the shops rose about the same: ${f(c)}.` : `Prices in the shops rose ${c > v ? 'more' : 'less'}: ${f(c)}.`], same && j + 1 < h.length - k && ['B', a, `They did that a year ago too, and turned up again in ${mon(h[j + 1][0])}.`]];
  }
  if (id === 'built') {
    const s = yoy(F.HOUST), p = yoy(F.PERMIT), one = yoy(F.HOUST1F), P = F.PERMIT ?? [], H = F.HOUST ?? [], n = yoy(F.HSN1F); if (!s.length || !p.length) return null; const r = run(P), k = Math.abs(r), a = last(s)[1], b = last(p)[1], hr = Math.sign(run(H)), many = (v: number) => (Math.abs(v) < 1 ? 'about as many homes as' : `${pct(v)} ${v < 0 ? 'fewer' : 'more'} homes than`);
    return [one.length > 0 && last(one)[0] === last(s)[0] && Math.abs(last(one)[1] - a) >= 1.5 && ['B', `Builders started ${many(a)} a year ago.`, `Houses ${did(last(one)[1], 'w', true)}, so apartments did ${last(one)[1] < a ? 'better' : 'worse'}.`], ['T', `Builders planned ${many(b)} a year ago.`, k >= 2 ? `Plans have ${r < 0 ? 'fallen' : 'risen'} ${num(k)} months in a row.` : `Plans ${r < 0 ? 'fell' : 'rose'} in ${mon(last(P)[0])}, after a month the other way.`],
      n.length > 0 && hr !== 0 && ['S', `Builders started ${hr < 0 ? 'fewer' : 'more'} homes in ${mon(last(H)[0])}${hr === Math.sign(r) ? `, and planned ${hr < 0 ? 'fewer' : 'more'}` : `, but planned ${r < 0 ? 'fewer' : 'more'}`}.`, `New home sales are ${ud(last(n)[1])} ${pct(last(n)[1])} in a year.`]];
  }
  return null;
}

/** What is still to come: when it comes, and how it stood the last time. */
const COMES: Record<string, [string, string, (v: number) => string, 'as' | 'yoy' | 'mom', string?, ((v: number) => string)?]> = {
  jobs: ['The jobs report comes', 'UNRATE', (v) => `${f(v)} of workers had no job`, 'as', 'PAYEMS', (v) => `${th(v * 1000)} jobs were ${v < 0 ? 'cut' : 'added'}`],
  inflation: ['New inflation numbers come', 'CPIAUCNS', (v) => `prices were ${ud(v)} ${f(Math.abs(v))} over the year`, 'yoy', 'DFEDTARU', (v) => `The Fed's own rate is ${f(v, 2)}`],
  rates: ['The Fed decides on its rate', 'DFEDTARU', (v) => `its rate was ${f(v, 2)}`, 'as', 'DGS2', (v) => `The 2 year rate is ${f(v, 2)}`],
  growth: ['Numbers on growth come', 'A191RL1Q225SBEA', (v) => `the economy ${v < 0 ? 'shrank' : 'grew'} at ${f(Math.abs(v))} a year`, 'as'],
  spending: ['Income and spending come', 'PCE', (v) => `people spent ${f(Math.abs(v))} ${v < 0 ? 'less' : 'more'} than a year before`, 'yoy', 'DSPI', (v) => `Income was ${ud(v)} ${f(Math.abs(v))}`],
  producer: ['Factory prices come', 'PPIFIS', (v) => `they were ${ud(v)} ${f(Math.abs(v))} over the year`, 'yoy', 'CPIAUCNS', (v) => `Prices in the shops are ${ud(v)} ${f(Math.abs(v))}`],
  stores: ['Store sales come', 'RSAFS', (v) => `they were ${ud(v)} ${f(Math.abs(v))} over the year`, 'yoy', 'CPIAUCNS', (v) => `Prices were ${ud(v)} ${f(Math.abs(v))}`],
  started: ['Numbers on homes started come', 'HOUST', (v) => `builders started ${pct(v)} ${v < 0 ? 'fewer' : 'more'} than a year before`, 'yoy', 'PERMIT', (v) => `They planned ${pct(v)} ${v < 0 ? 'fewer' : 'more'}`],
  newhomes: ['Sales of new homes come', 'HSN1F', (v) => `they were ${ud(v)} ${pct(v)} over the year`, 'yoy', 'MORTGAGE30US', (v) => `A 30 year mortgage costs ${f(v, 2)}`],
  oldhomes: ['Sales of lived-in homes come', 'EXHOSLUSM495S', (v) => `they were ${ud(v)} ${pct(v)} over the year`, 'yoy', 'MORTGAGE30US', (v) => `A 30 year mortgage costs ${f(v, 2)}`],
};
const clock = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}${h >= 12 ? ' PM' : ''}`; };
export function comingWays(cat: string, F: Fred, cal: Due[], day: string): Ways | null {
  const C = COMES[cat], e = cal.filter((x) => x.cat === cat && x.d > day).sort((a, b) => (a.d + a.t < b.d + b.t ? -1 : 1))[0]; if (!C || !e) return null; const [say, id, how, k, id2, how2] = C, A = k === 'yoy' ? yoy(F[id]) : F[id] ?? []; if (A.length < 3) return null;
  const a = `${say}${cat === 'rates' ? '' : ' out'} on ${long(e.d)}.`, v = last(A), y = ago(A, 12), B = F[id2 ?? ''] ?? [], w = !B.length ? null : id2 === 'PAYEMS' ? last(B)[1] - B[B.length - 2][1] : ['DFEDTARU', 'DGS2', 'MORTGAGE30US'].includes(id2!) ? last(B)[1] : last(yoy(B))?.[1], x = cat === 'rates' ? fed(F) : null;
  const r = cat === 'rates' ? 0 : run(A), n = Math.abs(r), amt = (x: number) => (k === 'as' || (x > 0 && v[1] > 0) ? f(x, id === 'DFEDTARU' ? 2 : 1) : `${ud(x)} ${f(Math.abs(x))}`), now = ['DFEDTARU', 'DGS2', 'MORTGAGE30US'].includes(id2 ?? '');
  return [['N', a, `At ${clock(e.t)}. Last time ${how(v[1])}.`], y && amt(y[1]) !== amt(v[1]) && ['T', a, `Last time ${how(v[1])}. A year ago it was ${amt(y[1])}.`], w != null && how2 && ['S', a, `${cap(how2(w))}${now || /^Prices in/.test(how2(w)) ? '' : ' last time'}.`], x ? ['B', a, x.replace(/^The Fed (raised|cut) it /, 'It $1 its rate ').replace(/^The Fed /, 'It ')] : n >= 3 && ['B', a, `The number has gone ${r > 0 ? 'up' : 'down'} ${num(n)} times in a row.`]];
}

// ---- the numbered ones of Home ----
/** Companies that live on shoppers, and the ones that lend on cards. Only the ones he has are ever named. */
const SHOPS = 'COST AMZN NKE LULU WMT TGT HD LOW GAP TJX ROST DG DLTR DECK BURL', CARDS = 'JPM C BAC COF AXP WFC SEZL AFRM';
/** `l`: the story's own lines, so a sentence and its line never say two numbers. */
export function economy(id: string, F: Fred, K: Speak, cal: Due[], day: string, l: { p: number[]; lev?: 1 }[]): Ways | null {
  const { M, nm } = K, s = (k: string) => F[k] ?? [], ok = (...k: string[]) => k.every((x) => s(x).length > 13), next = (cat: string) => due(cal, cat, day), hold = (L: string) => M.rank.filter((t) => L.split(' ').includes(t)), wsum = (L: string[]) => L.reduce((a, t) => a + M.w[t], 0), mine = (L: string[]) => `${L.length > 1 ? "They're" : "It's"} ${share(wsum(L))} of your book.`;
  const end = (i: number) => (l[i]?.p.length ? l[i].p[l[i].p.length - 1] : null);
  const bonds = M.w.TLT > 0 ? `Your bonds, ${share(M.w.TLT)} of your book, usually fall when it rises.` : null, cpi = yoy(s('CPIAUCNS')), un = s('UNRATE'), jobs = next('jobs'), infl = next('inflation'), rate = next('rates');
  if (id === 'jobless' && ok('UNRATE') && cpi.length > 3) {
    const u = last(un)[1], y = ago(un, 12), c = last(cpi)[1], cy = y ? cpi.find((r) => r[0] === y[0]) ?? ago(cpi, 12) : null; if (!y) return null; const a = `${Number(u.toFixed(1))} in 100 workers have no job.`, same = f(u) === f(y[1]);
    return [['T', a, same ? 'That is the same as a year ago.' : `A year ago it was ${Number(y[1].toFixed(1))}.`], cy && ['S', `${a} Prices rise ${f(c)} a year.`, `A year ago it was ${Number(y[1].toFixed(1))} in 100, and prices rose ${f(cy[1])}.`], jobs && !same && ['N', `${f(u)} of workers have no job, ${ud(u - y[1])} from ${f(y[1])} a year ago.`, `The next jobs report comes on ${long(jobs)}.`]];
  }
  if (id === '38' && ok('GASREGW')) {
    const g = s('GASREGW'), z = last(g), q = ago(g, 3), r = run(g), n = Math.abs(r), $ = (v: number) => `$${v.toFixed(2)}`; if (!q) return null; const c = (z[1] / q[1] - 1) * 100, first = since(g, c < 0 ? -1 : 1), st = g[g.length - 1 - n], ends = l.length === 3 ? l.map((x) => last(x.p as never) as unknown as number) : null, oil = ends ? ends[1] : M.ret('CL=F', 'q'), xle = ends ? ends[2] : M.ret('XLE', 'q');   // the same weeks as its lines
    return [['T', `Gas is ${$(z[1])} a gallon.`, n >= 3 ? `It has ${r < 0 ? 'fallen' : 'risen'} ${n > 10 ? n : num(n)} weeks in a row, from ${$(st[1])} on ${dm(st[0])}.` : `Three months ago it was ${$(q[1])}.`], first && Math.abs(c) >= 2 && ['R', `Gas is ${$(z[1])} a gallon, ${ud(c)} ${pct(c)} in 3 months.`, `It hasn't been this ${c < 0 ? 'cheap' : 'expensive'} since ${when(first, z[0])}.`], oil != null && xle != null && Math.abs(c) >= 2 && ['S', `Gas ${c < 0 ? 'fell' : 'rose'} ${pct(c)} in 3 months.`, `Oil ${did(oil, 'q', true)}, and oil companies ${did(xle, 'q', true)}.`]];
  }
  if ((id === '21' || id === '22') && cpi.length > 8) {
    const z = last(cpi), q = ago(cpi, 3), h = ago(cpi, 6), core = yoy(s('CPILFENS')), c = f(z[1]), ff = last(s('DFEDTARU')), mv = fed(F); if (!q) return null; const hi = core.length > 6 ? since(core, 1) : null, k = core.length ? last(core)[1] : null, up = k != null && core.length > 6 && k > core[core.length - 2][1];
    return [h && ['T', `Prices rose ${c} over the year.`, `In ${mon(q[0])} it was ${f(q[1])}. In ${mon(h[0])} it was ${f(h[1])}.`], k != null && ['B', `Inflation is ${c}.`, `Without food and energy it's ${f(k)}${up ? (hi ? `, the highest since ${when(hi, z[0])}` : ', the highest in years') : ''}.`.replace(', the highest in years', '')], infl && f(q[1]) !== c && ['N', `Inflation is ${c}, ${ud(z[1] - q[1])} from ${f(q[1])} in ${mon(q[0])}.`, `The next number comes on ${long(infl)}.`], ff && mv && ['S', `Inflation is ${c}, and the Fed's rate is ${f(ff[1], 2)}.`, mv]];
  }
  if (id === 'mortgage' && ok('MORTGAGE30US', 'DGS10')) {
    const m = s('MORTGAGE30US'), z = last(m), hi = top(m, 1), lo = top(m, -1), a = `A 30 year mortgage costs ${f(z[1], 2)}.`, ten = last(s('DGS10'));
    return [['T', a, hi[0] === z[0] ? `That's the highest in a year. The low was ${f(lo[1], 2)}, in ${mon(lo[0])}.` : lo[0] === z[0] ? `That's the lowest in a year. The high was ${f(hi[1], 2)}, in ${mon(hi[0])}.` : `In ${mon(lo[0])} it was ${f(lo[1], 2)}. The high of the year was ${f(hi[1], 2)}, in ${mon(hi[0])}.`], ['S', a, `The 10 year rate, which it follows, is ${f(ten[1], 2)}.`], bonds && ['Y', `${a.slice(0, -1)}. It follows the 10 year rate.`, bonds]];
  }
  if (id === 'shops' && ok('RSAFS') && cpi.length) {
    const n = s('RSAFS'), v = last(yoy(n)), c = (cpi.find((r) => r[0] === v[0]) ?? last(cpi))[1], r = run(n), k = Math.abs(r), H = hold(SHOPS).slice(0, 4), a = `Shops sold ${pct(v[1])} ${v[1] < 0 ? 'less' : 'more'} than a year ago.`, p = c / v[1];
    return [v[1] > 0.5 && c > 0 && ['B', a, p >= 1 ? `Prices rose ${f(c)}, so all of that is higher prices.` : p > 0.55 ? 'More than half of that is higher prices.' : p >= 0.45 ? 'About half of that is higher prices.' : `Prices rose ${f(c)}, so people bought more things too.`], k >= 2 && ['T', a, `Sales have ${r > 0 ? 'grown' : 'slipped'} ${num(k)} months in a row.`], H.length > 0 && ['Y', a, `${and(H.map(nm))} ${H.length > 1 ? 'live' : 'lives'} on shoppers. ${mine(H)}`]];
  }
  if (id === 'late' && ok('DRCCLACBS')) {
    const d = s('DRCCLACBS'), z = last(d), y = ago(d, 12), r = run(d), n = Math.abs(r), H = hold(CARDS).slice(0, 3), uy = un.length ? ago(un, 12) : null; if (!y) return null; const less = z[1] < y[1], a = `${f(z[1])} of card debt is paid late.`;
    return [['T', a, n >= 3 ? `That share has ${r < 0 ? 'fallen' : 'risen'} ${n > 10 ? n : num(n)} quarters in a row.` : `A year earlier it was ${f(y[1])}.`], uy && Math.abs(z[1] - y[1]) >= 0.05 && ['S', `${less ? 'Less' : 'More'} card debt is paid late: ${f(z[1])}, from ${f(y[1])} a year earlier.`, f(uy[1]) === f(last(un)[1]) ? `The share of workers without a job stayed at ${f(uy[1])}.` : `The share of workers without a job went from ${f(uy[1])} to ${f(last(un)[1])}.`], H.length > 0 && Math.abs(z[1] - y[1]) >= 0.05 && ['Y', `${a.slice(0, -1)}, ${less ? 'less' : 'more'} than a year earlier.`, `Of yours, ${and(H.map(nm))} ${H.length > 1 ? 'lend' : 'lends'} on cards. ${mine(H)}`]];
  }
  if ((id === '23' || id === '26') && ok('DGS10') && l[0]?.p.length) {
    const z = l[0].p[l[0].p.length - 1], m1 = l.find((x) => x.lev)?.p[0], d = s('DGS10'), y = ago(d, 12), hi = top(d, 1), tlt = M.ret('TLT', 'm'), ff = last(s('DFEDTARU') ?? []), mv = fed(F), now = `The 10 year rate is ${f(z, 2)}`; if (m1 == null || !y) return null; const a = `${now}, from ${f(m1, 2)} a month ago.`;
    return [['T', a, hi[1] <= z ? `A year ago it was ${f(y[1], 2)}. It's the highest in a year.` : `A year ago it was ${f(y[1], 2)}. The high was ${f(hi[1], 2)}, on ${dm(hi[0])}.`], M.w.TLT > 0 && tlt != null && ['Y', a, `Your bonds ${did(tlt, 'm', true)} over the same month.`], ff && mv && ['S', `${now}. The Fed's own rate is ${f(ff[1], 2)}.`, mv], rate && ['N', `${now}.`, `The Fed decides again on ${long(rate)}.`]];
  }
  if (id === 'hired' && ok('PAYEMS')) {
    const P = s('PAYEMS'), D = P.slice(1).map((r, i): [string, number] => [r[0], (r[1] - P[i][1]) * 1000]), z = last(D), b = D[D.length - 2], cut = z[1] < 0, turn = [...D.slice(0, -1)].reverse().find((r) => r[1] < 0), a = `${th(z[1])} jobs were ${cut ? 'cut' : 'added'} in ${mon(z[0])}.`, C = s('ICSA'), c3 = C.length ? ago(C, 3) : null, step = (k: string) => { const A = s(k), n = A.length; return n > 1 && A[n - 1][0] === z[0] ? (A[n - 1][1] - A[n - 2][1]) * 1000 : null; }, W = ([['Factories', 'MANEMP'], ['Shops', 'USTRADE'], ['Schools and health care', 'USEHS']] as const).map(([n, k]) => [n, step(k)] as const).filter((x): x is readonly ['Factories' | 'Shops' | 'Schools and health care', number] => x[1] != null && Math.abs(x[1]) >= 500).sort((p, q) => (cut ? p[1] - q[1] : q[1] - p[1])), w = (v: number) => `${v < 0 ? 'cut' : 'added'} ${th(v)}`;
    return [Math.abs(z[1]) >= 500 && ['T', a, `The month before, ${th(b[1])} were ${b[1] < 0 ? 'cut' : 'added'}.${turn && b[1] >= 0 ? ` The last month with cuts was ${when(turn[0], z[0])}.` : ''}`], c3 && ['S', a, `${last(C)[1] < c3[1] ? 'Fewer' : 'More'} people ask for jobless pay: ${last(C)[1].toLocaleString('en-US')} a week, from ${c3[1].toLocaleString('en-US')} in ${mon(c3[0])}.`], W.length > 1 && ['B', a, `${W[0][0]} ${w(W[0][1])}. ${W[1][0]} ${w(W[1][1])}${W[2] ? `, ${W[2][0].toLowerCase()} ${w(W[2][1])}` : ''}.`], jobs && ['N', a, `The next jobs report comes on ${long(jobs)}.`]];
  }
  if (id === 'prices') {
    const A = ([['Food', 'CPIUFDNS'], ['Housing', 'CUUR0000SAH1']] as const).map(([n, k]) => [n, yoy(s(k))] as const); if (A.some((x) => x[1].length < 8) || !cpi.length) return null; const [hi, lo] = last(A[0][1])[1] >= last(A[1][1])[1] ? A : [A[1], A[0]], a = `${hi[0]} costs ${f(last(hi[1])[1])} more than a year ago.`, h6 = ago(hi[1], 6), b6 = ago(lo[1], 6);
    return last(lo[1])[1] <= 0 ? null : [['S', a, `${lo[0]} costs ${f(last(lo[1])[1])} more, and all prices together ${f(last(cpi)[1])}.`], h6 && f(h6[1]) !== f(last(hi[1])[1]) && ['T', a, `In ${mon(h6[0])} that was ${f(h6[1])}.`], b6 && ['R', `${lo[0]} costs ${f(last(lo[1])[1])} more than a year ago.`, `In ${mon(b6[0])} that was ${f(b6[1])}. ${hi[0]} rose more, ${f(last(hi[1])[1])}.`]];
  }
  if (id === 'mood' && ok('UMCSENT', 'RSAFS')) {
    const u = s('UMCSENT'), z = last(u), y = ago(u, 12), v = last(yoy(s('RSAFS'))); if (!y || !v) return null; const c = (z[1] / y[1] - 1) * 100, r = run(u), n = Math.abs(r), first = since(u, c < 0 ? -1 : 1), a = `Shoppers feel ${pct(c)} ${c > 0 ? 'better' : 'worse'} than a year ago.`;
    return [['S', a, `They ${v[1] * c < 0 ? 'still ' : ''}spent ${pct(v[1])} ${v[1] > 0 ? 'more' : 'less'} in the shops.`], ['T', a, n >= 2 ? `The number has gone ${r > 0 ? 'up' : 'down'} ${num(n)} months in a row.` : `It went ${r > 0 ? 'up' : 'down'} in ${mon(z[0])}, after a month the other way.`], first && r * c > 0 && ['B', a, `They haven't felt this ${c < 0 ? 'bad' : 'good'} since ${when(first, z[0])}.`]];
  }
  return null;
}
