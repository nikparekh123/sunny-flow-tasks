// The sums behind Performance. Everything is dollars made since a day he picks: each line starts at zero, Both is
// Realized plus Unrealized on every day, and the parts, the bets, the sectors or the companies always add up to the whole.
// No drawing and no page here, so it can be tested on its own.
import { usd } from '../lib/fmt';
import { ACCT_NAME, type Acct } from '../lib/state';

interface CoDays { m: number[][]; r: number[][]; f: number[]; v: number; ps?: 1 }
/** The days IBKR has reported (`perfdays`). Amounts in ten cents. */
export interface Days { v: 2; D: string[]; co: Record<string, CoDays>; he: [number[], number[]]; own: number[]; mv: number[]; inc: number[]; px: Record<string, (number | null)[]>; books: number }
/** What moves through the day (`perf`). */
export interface Now { v: 2; day: string; live: boolean; today: { c: Record<string, number[]>; he: [number, number]; own: number | null; px: Record<string, number | null>; ps: string[] } | null; co: [string, string, string, 0 | 1][]; bets: [string, string[]][] }
export type Of = 'book' | 'bets' | 'secs' | 'top' | 'cos' | `k:${string}`;
export type Bar = 'week' | 'month' | 'year';
export interface Pick { st: number[] | null; of: Of; since: string; vs: string[]; ru: 'b' | 'r' | 'u'; view: 'parts' | 'one'; bar: Bar | null }
export const FIRST: Pick = { st: null, of: 'book', since: 'start', vs: [], ru: 'b', view: 'parts', bar: 'month' };
/** One line of the chart. `v` has one number for the chosen day (always 0) and one for the end of every day since. */
export interface L { id: string; n: string; v: number[]; c: string; w: number; a: number; lab?: boolean; z: number; dot?: boolean; tail?: boolean; pop?: boolean; big?: boolean; fill?: boolean; glow?: boolean }
export interface Stick { a: number; b: number; v: number; l: string }

export const COL = { ink: '#E4E5E8', gray: '#8B8E95', white: '#F2F3F5', parts: ['#4C8DF6', '#1FA39A', '#C98500', '#C94FB0', '#9FA3AB'], set: ['#4C8DF6', '#C98500', '#C94FB0', '#1FA39A', '#8E7BEF', '#7FA7B8'] };
export const FUND: Record<string, string> = { QQQ: 'QQQ', SPY: 'SPY', IWM: 'IWM', XLK: 'XLK, technology', XLF: 'XLF, financials', XLV: 'XLV, health', XLY: 'XLY, consumer', XLI: 'XLI, industrials', XLC: 'XLC, media', XLE: 'XLE, energy', TLT: 'TLT, bonds', SMH: 'SMH, chips', IGV: 'IGV, software', XRT: 'XRT, retail', KWEB: 'KWEB, China' };
export const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const mo = (d: string) => MON[+d.slice(5, 7) - 1], m3 = (d: string) => mo(d).slice(0, 3), dd = (d: string) => +d.slice(8), yr = (d: string) => d.slice(0, 4);
export const md = (d: string) => `${m3(d)} ${dd(d)}`;
const add = (A: number[][], n: number) => { const o = new Array<number>(n).fill(0); for (const a of A) for (let i = 0; i < n; i++) o[i] += a[i]; return o; };
export const list = (A: string[]) => (A.length < 2 ? A.join('') : `${A.slice(0, -1).join(', ')} and ${A[A.length - 1]}`);
const end = (v: number[]) => v[v.length - 1];
const NIL = 0.5;   // under half a dollar is nothing

/** Both packages as one row of days. */
export interface Book { D: string[]; n: number; T: string[]; nm: Map<string, string>; sec: Map<string, string>; held: Set<string>; bets: [string, string[]][]; m: Map<string, number[][]>; r: Map<string, number[][]>; ps: Set<string>; he: [number[], number[]]; f: Map<string, [number, number, number][]>; v0: Map<string, number>; own: number[]; mv: [number, number][]; inc: number[]; px: Record<string, (number | null)[]>; books: number; live: boolean }
export function read(d: Days, w: Now): Book {
  const fresh = !!w.today && w.day > (d.D[d.D.length - 1] ?? ''), D = fresh ? [...d.D, w.day] : d.D, n = D.length, k = n - 1, z = () => new Array<number>(n).fill(0), t = fresh ? w.today! : null;
  const line = (a: number[]) => { const o = z(); for (let i = 1; i < a.length; i++) o[a[0] + i - 1] = a[i] / 10; return o; }, steps = (a: number[]) => { const o = z(); for (let i = 0; i < a.length; i += 2) o[a[i]] = a[i + 1] / 10; return o; };
  const m: Book['m'] = new Map(), r: Book['r'] = new Map(), f: Book['f'] = new Map(), v0 = new Map<string, number>(), ps = new Set<string>(t?.ps ?? []);
  for (const [s, c] of Object.entries(d.co)) { m.set(s, c.m.map(line)); r.set(s, c.r.map(steps)); v0.set(s, c.v); if (c.ps) ps.add(s); const F: [number, number, number][] = []; for (let i = 0; i < c.f.length; i += 3) F.push([c.f[i], c.f[i + 1], c.f[i + 2]]); f.set(s, F); }
  const he: [number[], number[]] = [line(d.he[0]), steps(d.he[1])], own = d.own.slice();
  if (t) {
    for (const [s, x] of Object.entries(t.c)) { if (!m.has(s)) { m.set(s, [z(), z(), z(), z()]); r.set(s, [z(), z(), z(), z()]); v0.set(s, 0); f.set(s, []); } for (let i = 0; i < 4; i++) { m.get(s)![i][k] = x[i] / 10; r.get(s)![i][k] = x[4 + i] / 10; } if (x[8] || x[9]) f.get(s)!.push([k, x[8], x[9]]); }
    he[0][k] = t.he[0] / 10; he[1][k] = t.he[1] / 10; own.push(t.own ?? own[own.length - 1] ?? 0);
  }
  const px: Book['px'] = {}; for (const [s, a] of Object.entries(d.px)) px[s] = t ? [...a, t.px[s] ?? null] : a;
  const mv: [number, number][] = []; for (let i = 0; i < d.mv.length; i += 2) mv.push([Math.min(d.mv[i], k), d.mv[i + 1]]);
  const T = w.co.map((c) => c[0]).filter((s) => m.has(s)); for (const s of m.keys()) if (!T.includes(s)) T.push(s);
  return { D, n, T, nm: new Map(w.co.map((c) => [c[0], c[1]])), sec: new Map(w.co.map((c) => [c[0], c[2]])), held: new Set(w.co.filter((c) => c[3]).map((c) => c[0])), bets: w.bets, m, r, ps, he, f, v0, own, mv, inc: d.inc, px, books: d.books, live: w.live };
}

/** The first day counted. A month or a date before the book began is the start; one after the last day falls back to it too. */
export function from(b: Book, since: string): number {
  if (since === 'start' || !b.n) return 0;
  const i = b.D.findIndex((d) => d >= since); return i < 0 ? 0 : i;
}
/** The months he can start from: every month with a trading day, the one the book began in left out when that is the start. */
export const months = (b: Book) => [...new Set(b.D.map((d) => d.slice(0, 7)))].filter((q) => from(b, q) > 0);

/** What the same money made in a fund, day by day: in at the close before the chosen day, more of it when he put more in, less when he took some out. */
function same(b: Book, fund: string, i0: number, T: string[] | null): number[] | null {
  const P0 = b.px[fund]; if (!P0) return null;
  const P: number[] = []; let was: number | null = null; for (let i = i0; i <= b.n; i++) { was = P0[i] ?? was; if (was == null) return null; P.push(was); }
  const m = b.n - i0, o = new Array<number>(m + 1).fill(0), run = (start: number, buy: Map<number, number>, out: (i: number, pre: number) => number) => {
    let u = start / P[0], made = 0;
    for (let j = 1; j <= m; j++) { made += u * (P[j] - P[j - 1]); o[j] += made; const i = i0 + j - 1; u = Math.max(0, (u + (buy.get(i) ?? 0) / P[j]) * (1 - out(i, 0))); }
  };
  if (!T) { run(b.own[i0] ?? 0, new Map(b.mv.filter(([i]) => i >= i0)), () => 0); return o; }
  for (const t of T) {
    // the value of what he holds in it, from its first day: what it made, plus what went in, less what came out
    const M = b.m.get(t)!, F = new Map(b.f.get(t)!.map(([i, x, y]) => [i, [x, y]])), cut = new Map<number, number>(); let v = b.v0.get(t) ?? 0, start = v;
    for (let i = 0; i < b.n; i++) { if (i === i0) start = v; const [x, y] = F.get(i) ?? [0, 0], pre = v + M[0][i] + M[1][i] + M[3][i] + x; if (y > 0) cut.set(i, pre > 0 ? Math.min(1, y / pre) : 1); v = Math.max(0, pre - y); }
    run(Math.max(0, start), new Map(b.f.get(t)!.map(([i, x]) => [i, x])), (i) => cut.get(i) ?? 0);
  }
  return o;
}

export interface View {
  /** every choice, as it stands for this person */ of: Of; has: number[]; sel: number[]; whole: boolean; top: boolean; bets: boolean; secs: boolean; stocks: string[];
  L: L[]; say: string; both: Record<'b' | 'r' | 'u', number>; sticks: Stick[]; X: [number, string][]; D: string[]; near: boolean; note: string | null; days: number;
  words: { st: string; of: string; since: string; vs: string }; partName: (i: number) => string; paint: Map<string, string>;
}
const PART = ['Shares', 'Calls bought', 'Calls sold', 'Puts bought', 'Hedge'];

export function view(b: Book, p: Pick, acct: Acct, was: Map<string, string>, near: string | null): View {
  const i0 = from(b, p.since), m = b.n - i0, one = acct !== 'T', PS = one ? ACCT_NAME[acct] : '', YR = one ? `${PS}\u2019s ` : 'Your ', $ = (v: number) => usd(Math.abs(v)), nm = (t: string) => b.nm.get(t) ?? t;
  const run = (day: number[]) => { const o = new Array<number>(m + 1); let c = 0; o[0] = 0; for (let i = 0; i < m; i++) o[i + 1] = c += day[i0 + i]; return o; }, flat = () => new Array<number>(m + 1).fill(0);
  type RU = 'b' | 'r' | 'u'; const cell = (made: number[], real: number[], ru: RU) => { const a = ru === 'r' ? real : ru === 'b' ? made : made.map((x, i) => x - real[i]); return run(a); };

  // ---- what there is to choose from
  const T0 = b.T.filter((t) => b.m.get(t)!.some((a) => a.some((x, i) => i >= i0 && Math.abs(x) > 0.05))), held = b.T.filter((t) => b.held.has(t));
  const BT = b.bets.map(([n, g]) => ({ id: `b:${g[0]}`, n, t: g.filter((t) => b.m.has(t)) })).filter((g) => g.t.length > 1), S0 = new Map<string, string[]>(); T0.forEach((t) => { const s = b.sec.get(t) ?? 'Other'; S0.set(s, [...(S0.get(s) ?? []), t]); });
  let of = p.of; if ((of.startsWith('k:') && !b.m.has(of.slice(2))) || (of === 'bets' && BT.length < 2) || (of === 'secs' && S0.size < 2) || (of === 'top' && held.length < 6)) of = 'book';
  const co = of.startsWith('k:') ? of.slice(2) : null, T = co ? [co] : of === 'top' ? held.slice(0, 5) : T0, wide = !co && of !== 'top';
  const sold = T.some((t) => b.ps.has(t)) ? 'Calls and puts sold' : 'Calls sold', partName = (i: number) => (i === 2 ? sold : PART[i]);

  // ---- the parts he has here, and the ones he ticked
  const raw = (i: number, ru: RU) => (i === 4 ? cell(b.he[0], b.he[1], ru) : T.length ? add(T.map((t) => cell(b.m.get(t)![i], b.r.get(t)![i], ru)), m + 1) : flat());
  const has = [0, 1, 2, 3, 4].filter((i) => (i < 4 || wide) && (raw(i, 'b').some((v) => Math.abs(v) > NIL) || raw(i, 'r').some((v) => Math.abs(v) > NIL))), tick = (p.st ?? has).filter((i) => has.includes(i)), sel = tick.length ? tick : has, whole = sel.length === has.length;
  const coLine = (t: string, ru: RU) => add(sel.filter((i) => i < 4).map((i) => cell(b.m.get(t)![i], b.r.get(t)![i], ru)).concat([flat()]), m + 1), sumOf = (A: string[], ru: RU) => add(A.map((t) => coLine(t, ru)).concat([flat()]), m + 1), hedge = (ru: RU) => (sel.includes(4) ? raw(4, ru) : flat()), all = (ru: RU) => add([sumOf(T, ru), hedge(ru)], m + 1);
  const ru = p.ru, tot = all(ru), e = end(tot), both = { b: end(all('b')), r: end(all('r')), u: end(all('u')) };

  // ---- the words of the sentence
  const Y = b.n ? yr(b.D[b.n - 1]) : '', d0 = b.D[i0] ?? '', when = !i0 ? 'the start' : p.since.length === 7 ? `${mo(p.since)}${yr(p.since) === Y ? '' : ` ${yr(p.since)}`}` : `${mo(p.since)} ${dd(p.since)}${yr(p.since) === Y ? '' : `, ${yr(p.since)}`}`, since = `since ${when}`;
  const prt = sel.map((i) => partName(i).toLowerCase()), who = whole ? (co ? nm(co) : of === 'top' ? `${YR}top five` : PS || 'You') : co ? `${nm(co)} ${list(prt)}` : `${YR}${list(prt)}`;
  const did = (n: string, v: number) => (Math.abs(v) < NIL ? `${n} made nothing` : `${n} ${v < 0 ? 'lost' : 'made'} ${$(v)}`);
  const words = { st: whole ? 'the strategy' : list(prt), of: co ? nm(co) : ({ book: PS || 'the whole book', bets: `${PS ? YR : 'the '}bets`, secs: `${PS ? YR : 'the '}sectors`, top: `${PS ? YR : 'the '}top five`, cos: PS ? `${YR}stocks` : 'every stock' } as Record<string, string>)[of], since: when, vs: '' };

  // ---- the lines
  const vs = p.vs.filter((k) => FUND[k]).map((k) => ({ k, v: same(b, k, i0, wide ? null : T) })).filter((q): q is { k: string; v: number[] } => !!q.v); words.vs = p.vs.length ? list(p.vs.filter((k) => FUND[k])) : 'nothing';
  let S: { id: string; n: string; v: number[]; c: string; r?: boolean }[] = [], every = false; const paint = new Map(was);
  const colour = (ids: string[]) => { const got = new Map<string, string>(), free = new Set(COL.set); ids.forEach((q) => { const c = paint.get(q); if (c && free.has(c)) { got.set(q, c); free.delete(c); } }); ids.forEach((q) => { if (!got.has(q)) { const c = [...free][0] ?? COL.gray; free.delete(c); got.set(q, c); } }); got.forEach((c, q) => paint.set(q, c)); return got; };
  if (of === 'book' || co) S = sel.map((i) => ({ id: `p${i}`, n: partName(i), v: raw(i, ru), c: COL.parts[i] }));
  else if (of === 'bets') {
    const inB = new Set(BT.flatMap((g) => g.t)), rest = T.filter((t) => !inB.has(t)); let G = BT.map((g) => ({ id: g.id, n: g.n, v: sumOf(g.t, ru) }));
    // six colors: with more bets than fit, the smallest movers go with the companies on their own
    if (G.length > 5) { G = G.sort((x, y) => Math.abs(end(y.v)) - Math.abs(end(x.v))); G.slice(5).forEach((g) => rest.push(...BT.find((q) => q.id === g.id)!.t)); G = G.slice(0, 5); }
    const more = BT.length > 5; if (rest.length) G.push({ id: 'own', n: more ? 'All the rest' : 'On their own', v: sumOf(rest, ru) });
    const C = colour(G.map((g) => g.id)); S = G.map((g) => ({ ...g, c: C.get(g.id)! })); if (sel.includes(4)) S.push({ id: 'p4', n: 'Hedge', v: hedge(ru), c: COL.parts[4], r: true });
  } else if (of === 'secs') {
    const A = [...S0].map(([n, t]) => ({ id: `s:${n}`, n, v: sumOf(t, ru) })).sort((x, y) => Math.abs(end(y.v)) - Math.abs(end(x.v))), top = A.slice(0, 5), C = colour(top.map((g) => g.id)), rest = A.slice(5).map((g) => g.v).concat(sel.includes(4) ? [hedge(ru)] : []);
    S = top.map((g) => ({ ...g, c: C.get(g.id)! })); const rv = add(rest, m + 1); if (rv.some((x) => Math.abs(x) > NIL)) S.push({ id: 'rest', n: A.length > 5 ? 'All the rest' : 'Hedge', v: rv, c: COL.gray, r: true });
  } else if (of === 'top') { const C = colour(T); S = T.map((t) => ({ id: t, n: nm(t), v: coLine(t, ru), c: C.get(t)! })); } else every = true;
  const R = every ? T.map((t) => ({ id: t, n: nm(t), v: coLine(t, ru) })).sort((x, y) => end(y.v) - end(x.v)) : S.filter((q) => !q.r).sort((x, y) => end(y.v) - end(x.v)), U = R.filter((q) => end(q.v) > NIL).slice(0, 2), Dn = R.filter((q) => end(q.v) < -NIL).slice(-1);
  const fold = p.view === 'one'; let LL: L[] = [];
  if (!fold && every) { const lit = new Set([...U, ...Dn].map((q) => q.id)); LL = R.map((q) => { const h = near === q.id, i = lit.has(q.id); return { id: q.id, n: q.n, v: q.v, c: COL.ink, tail: h || (i && !near), w: h ? 2.25 : i ? 1.75 : 1, a: h ? 1 : near ? (i ? 0.4 : 0.2) : i ? 0.85 : 0.26, lab: h || (!near && i), z: h ? 4 : i ? 2 : 1 }; }); }
  else if (!fold && S.length > 1) LL = S.map((q) => ({ id: q.id, n: q.n, v: q.v, c: q.c, w: 1.75, a: q.r ? 0.6 : 0.9, lab: true, z: 1 }));
  vs.forEach((q) => LL.push({ id: `v${q.k}`, n: `In ${q.k}`, v: q.v, c: COL.ink, w: 1.75, dot: true, a: 0.7, lab: true, z: 0 }));
  const lone = S.length === 1 && !every && !fold ? S[0] : null;
  LL.push({ id: 'all', n: lone ? lone.n : of === 'top' ? 'Together' : co ? nm(co) : whole ? 'Everything' : 'Together', v: tot, c: lone ? lone.c : fold ? COL.white : COL.ink, w: 2.25, a: near && every && !fold ? 0.4 : 1, lab: true, big: true, pop: true, glow: fold, fill: !every || fold, z: 3 });

  // ---- the little sticks: each covers its trading days, and together they are the main line's number
  const cut = (key: (d: string) => string, l: (d: string) => string): Stick[] => { const o: Stick[] = []; let k = '', a = 0; for (let i = 0; i < m; i++) { const q = key(b.D[i0 + i]); if (q !== k) { k = q; a = i; o.push({ a: i / m, b: 0, v: 0, l: l(b.D[i0 + i]) }); } const z = o[o.length - 1]; z.b = (i + 1) / m; z.v = tot[i + 1] - tot[a]; } return o; };
  const monday = (d: string) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
  const ms = cut((d) => d.slice(0, 7), (d) => `${m3(d)} ${yr(d)}`), sticks = p.bar === 'month' ? ms : p.bar === 'week' ? cut(monday, (d) => `Week of ${md(monday(d))}`) : p.bar === 'year' ? cut(yr, yr) : [];

  // ---- the headline: fixed sentences, and only ones that are true
  const pv = (i: number) => (sel.includes(i) ? end(raw(i, ru)) : 0), gu = (q: { n: string }) => (/bet$/.test(q.n) ? `The ${q.n}` : q.n === 'Hedge' ? 'The hedge' : q.n === 'On their own' ? 'The ones on their own' : q.n), years = m ? yr(b.D[i0]) !== Y : false; let say = '';
  if (vs.length) { const x = vs.filter((q) => end(q.v) > e); say = `${did(who, e)}. ${vs.length === 1 ? `${did(`The same money in ${vs[0].k}`, end(vs[0].v))}.` : `The same money did better in ${x.length ? (x.length === vs.length ? (vs.length === 2 ? 'both of them' : 'all of them') : list(x.map((q) => q.k))) : 'none of them'}.`}`; }
  else if (fold) { const B = ms.slice().sort((x, y) => y.v - x.v)[0]; say = did(who, e) + (B && B.v > NIL && ms.length > 1 ? `. The best month was ${MON.find((q) => q.startsWith(B.l.slice(0, 3)))}${years ? ` ${B.l.slice(4)}` : ''}.` : ` ${since}.`); }
  else if ((of === 'book' || co) && whole && S.length > 1) say = strategy(co ? `${nm(co)} ` : YR, [0, 1, 2, 3, 4].map(pv), sold, did, $, `${did(who, e)} ${since}.`);
  else if (of === 'book' || co) say = `${did(who, e)} ${since}.`;
  else if (every) { const us = U.reduce((a, q) => a + end(q.v), 0), dv = Dn.length ? end(Dn[0].v) : 0, rest = e - us - dv, left = R.length - U.length - Dn.length + (sel.includes(4) ? 1 : 0); say = `${U.length ? `${did(list(U.map((q) => q.n)), us)}. ` : ''}${Dn.length ? `${Dn[0].n} ${us > -dv && U.length ? 'gave back' : 'lost'} ${$(dv)}. ` : ''}${left > 0 && Math.abs(rest) > NIL ? `All the rest came to ${usd(rest)}.` : ''}`; if (!say.trim()) say = `${did(who, e)} ${since}.`; }
  else {
    // the hedge is one of the lines, so it can be what carried it or what lost the most
    const A = (sel.includes(4) && of === 'bets' ? [...R, S[S.length - 1]] : R).slice().sort((x, y) => end(y.v) - end(x.v)), a = A[0], z = A[A.length - 1], up = a && end(a.v) > NIL, dn = z && z !== a && end(z.v) < -NIL, best = S.every((q) => end(q.v) <= end(a?.v ?? [0])), worst = S.every((q) => end(q.v) >= end(z?.v ?? [0]));
    say = e > NIL ? `${up ? (best ? `${gu(a)} carried it. ` : `${did(gu(a), end(a.v))}. `) : ''}${dn ? (worst ? `${gu(z)} held it back.` : `${did(gu(z), end(z.v))}.`) : ''}` : `${dn ? (worst ? `${gu(z)} lost the most. ` : `${did(gu(z), end(z.v))}. `) : ''}${up ? `${did(gu(a), end(a.v))}.` : ''}`;
    if (!say) say = `${did(who, e)} ${since}.`;
  }

  // ---- dates under the chart and at the pointer
  const same2 = (d: string) => (years ? `${md(d)}, ${yr(d)}` : md(d)), D = ['Start', ...b.D.slice(i0).map((d, i) => (i === m - 1 && b.live ? 'Now' : same2(d)))], X: [number, string][] = [], K = ms.length;
  if (K < 3 && m < 45) { const q = Math.min(4, m); for (let i = 0; i < q; i++) { const j = Math.round((m * i) / q); X.push([j / m, md(b.D[i0 + j])]); } }
  else { const st = K > 12 ? 4 : K > 9 ? 3 : K > 6 ? 2 : 1; let y0 = ''; ms.forEach((s, i) => { const d = b.D[i0 + Math.round(s.a * m)], part = !i && i0 + b.D.slice(i0).findIndex((x) => x.slice(0, 7) === d.slice(0, 7)) === i0 && dd(d) > 5; if (i % st || s.a > 0.95 || (i && s.a < 0.08)) return; X.push([s.a, part ? md(d) : `${m3(d)}${yr(d) !== y0 ? ` ${yr(d)}` : ''}`]); y0 = yr(d); }); }

  // ---- interest, dividends and fees are in no line, so one small line says what they were (the whole account only)
  let dv = 0, it = 0, fe = 0; for (let i = 0; i < b.inc.length; i += 4) if (b.inc[i] >= i0) { dv += b.inc[i + 1]; it += b.inc[i + 2]; fe += b.inc[i + 3]; }
  const paid = [it <= -1 ? `${$(it)} in interest` : '', fe <= -1 ? `${$(fe)} in fees` : '', dv <= -1 ? `${$(dv)} in dividends` : ''].filter(Boolean), got = [dv >= 1 ? `${$(dv)} in dividends` : '', it >= 1 ? `${$(it)} in interest` : ''].filter(Boolean);
  const note = wide && whole && (paid.length || got.length) ? `Apart from this, the account${b.books > 1 ? 's' : ''} ${[paid.length ? `paid ${list(paid)}` : '', got.length ? `got ${list(got)}` : ''].filter(Boolean).join(' and ')} ${since}.` : null;
  return { of, has, sel, whole, top: held.length > 5, bets: BT.length > 1, secs: S0.size > 1, stocks: b.T, L: LL, say: say.trim(), both, sticks, X, D, near: every && !fold, note, days: m, words, partName, paint };
}

/** The whole strategy in two short sentences: the shares, then what matters most of the rest. Each one only when it is true. */
function strategy(own: string, [sh, cb, cs, pb, he]: number[], sold: string, did: (n: string, v: number) => string, $: (v: number) => string, plain: string): string {
  const big = Math.max(Math.abs(cs), Math.abs(pb)), a = Math.abs(sh) > NIL ? `${did(`${own}shares`, sh)}. ` : '', both = sold !== 'Calls sold';
  let z = '';
  if (Math.abs(cb) > big && Math.abs(cb) >= Math.abs(he) && Math.abs(cb) > NIL) z = `${did('Calls bought', cb)}.`;
  else if (Math.abs(he) > big && Math.abs(he) > NIL) z = `${did('The hedge', he)}.`;
  else if (pb < -NIL) { const r = cs / -pb; z = r >= 0.1 ? `${both ? 'Calls and puts sold' : 'Calls'} paid for ${r >= 1 ? 'all' : r > 0.85 ? 'almost all' : r > 0.6 ? 'most' : r > 0.4 ? 'half' : 'a part'} of the puts${both ? ' bought' : ''}.` : Math.abs(cs) > -pb ? `${sold} cost ${$(cs)}.` : `${both ? 'Puts bought' : 'Puts'} cost ${$(pb)}.`; }
  else if (Math.abs(cs) > pb && Math.abs(cs) > NIL) z = `${sold} ${cs > 0 ? 'added' : 'cost'} ${$(cs)}.`;
  else if (pb > NIL) z = `${both ? 'Puts bought' : 'Puts'} made ${$(pb)}.`;
  return `${a}${z}`.trim() || plain;
}
