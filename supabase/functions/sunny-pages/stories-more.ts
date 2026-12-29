/**
 * The second set of Home stories (27 Dec 2026): what the companies reported, and more of the economy
 * and the markets. They stay true for days, so the next part of the day takes other companies. Same rules as stories.ts: a
 * fixed sentence, real numbers, something to compare with, and no story when its number is missing, old or hardly moved.
 * Every one draws two or three lines (Nik, 27 December): a company next to its price and its group's fund, an economy number next
 * to another one. Where the units differ, all lines are in percent since the same day.
 */
import { nyDate, type Src } from './src.ts';
import { closeOn, closes, type Ctx, type Name } from './blend-base.ts';
import { md, monL, nextDay, type Mo } from './blend-cal.ts';
import { back, fundOf, G, nm, rd, rivals, sincePts, thin, two, type Line, type Q } from './stories.ts';

export const MORE = {
  /** the smallest move worth telling: sales in a year %, expected earnings in 3 months %, price from its value % */ sales: 3, est: 5, fair: 5,
  /** a month's move in % */ dollar: 1.5, high: 5,
  /** the economy, in points */ jobless: 0.2, mortgage: 0.2, late: 0.1, prices: 0.3, mood: 3,
  /** a goal's step is not told next to a price that moved this many times as far */ dwarf: 15,
};
const last = <T,>(a: T[]) => a[a.length - 1], p2 = (v: number) => `$${Math.abs(v).toFixed(2)}`, d1 = (v: number) => v.toFixed(1).replace(/\.0$/, ''), n0 = (v: number) => Math.round(v).toLocaleString('en-US');
const bn = (v: number) => (Math.abs(v) >= 1e9 ? `$${d1(v / 1e9)}B` : `$${Math.round(v / 1e6)}M`);
const of1 = (k: string) => `${k}’s`;
/** Its price since a day, and its group's fund or a rival since the same day, in percent. */
const beside = (s: Src, sess: string, t: string, from: string): Line[] => { const f = fundOf(s, t), g = [f, ...rivals(s, t)].find((z) => z && sincePts(s, sess, z, from)), p = sincePts(s, sess, t, from), q = g ? sincePts(s, sess, g, from) : null; return [...(p ? [{ n: 'Its price', p }] : []), ...(q ? [{ n: G[g!]?.[0] ?? nm(s, g!), p: q }] : [])]; };
/** The past year as the companies' own pages count it: from the first close on or after today's date a year ago. */
const yearBack = (s: Src, sess: string) => { const d = back(nyDate(s.now), 12), f = closes(s, 'XLK').find((r) => r[0] >= d)?.[0]; return f ? nextDay(f) : back(sess, 12); };
const went = (v: number) => (Math.abs(v) < 0.5 ? 'hardly moved' : `${v > 0 ? 'rose' : 'fell'} ${Math.round(Math.abs(v))}%`);
interface Fact { part: string; item: string; period: string; value: number | null; unit: string | null; words: string | null }
const report = (s: Src, t: string) => (s.reports ?? []).filter((r) => r.ticker === t && r.facts?.length).sort((p, q) => (String(p.report_date) < String(q.report_date) ? 1 : -1))[0] as { report_date: string; facts: Fact[] } | undefined;
const fact = (R: Fact[], part: string, item: string, period = '') => R.find((f) => f.part === part && f.item === item && (f.period ?? '') === period);

// ---- the companies ----
/** Its sales over a year, next to its price and its group over the same year. */
function sales(s: Src, t: string, k: string, sess: string): Q | null {
  const F = s.facts[t], g = F?.revGrowth as number | null, R = ((F?.q ?? []) as { rev: number | null }[]).map((z) => z.rev).slice(-4) as number[];
  if (F?.cur !== 'USD' || g == null || R.length < 4 || R.some((v) => !(v > 0)) || Math.abs(g) * 100 < MORE.sales) return null;
  const was = last(R) / (1 + g), mid = R.slice(0, -1).map((v) => (v / was - 1) * 100), e = g * 100, L = beside(s, sess, t, yearBack(s, sess)); if (L[0]?.n !== 'Its price') return null;
  // a quarter far outside the way there is a season, such as the holidays: then only the two ends
  const p = mid.some((v) => v > Math.max(0, e) + 10 || v < Math.min(0, e) - 10) ? [0, e] : [0, ...mid, e], pc = Math.round(Math.abs(e)), say = went(last(L[0].p));
  const w = g >= 2 ? `sales are ${d1(1 + g)} times what they were a year ago` : g >= 1.1 ? 'sales more than doubled in a year' : g >= 0.95 ? 'sales doubled in a year' : `sales ${g > 0 ? 'grew' : 'fell'} ${pc}% in a year`;
  return { id: `sales:${t}`, co: t, w: `${of1(k)} ${w}, its price ${say}`, c: g > 0 ? 'g' : 'r', o: 'past year', l: [{ n: 'Its sales', p: p.map(rd) }, ...L] };
}
/** A goal the company raised or cut, from its report: the goal before and after the day it said so. Null once it has reported again. */
export function goalOf(s: Src, t: string): { up: boolean; good: boolean; words: string; now: number; was: number; u: Line['u']; day: string; txt: [string, string]; /** the goal alone, beside its line */ val: string; name: string } | null {
  const r = report(s, t), A = r?.facts.find((f) => f.part === 'change' && f.period === 'now' && f.value != null && f.words); if (!r || !A) return null;
  const B = fact(r.facts, 'change', A.item, 'before')?.value, day = fact(r.facts, 'report', 'last_quarter')?.words ?? ((s.facts[t]?.said ?? []) as string[]).filter((d) => d <= String(r.report_date)).pop(); if (B == null || !day) return null;
  if (((s.facts[t]?.said ?? []) as string[]).some((d) => d > String(r.report_date)) || s.earnings.some((e) => e.t === t && e.d > String(r.report_date) && e.d < s.now.slice(0, 10))) return null;
  const [words, tail = ''] = A.words!.split('|'), a = Number(A.value), b = Number(B), good = Number(fact(r.facts, 'change', A.item, 'good')?.value ?? 1), un = A.unit, f = (v: number) => (un === '$B' ? bn(v) : un === '$' ? p2(v) : un === '%' ? `${d1(v)}%` : v >= 1e6 ? `${d1(v / 1e6)}M` : n0(v)), by = un === '$B' ? 1e9 : v6(a) ? 1e6 : 1;
  return { up: a > b, good: a > b === good > 0, words, now: a / by, was: b / by, u: un === '$B' ? 'B' : un === '$' ? '$' : un === '%' ? 'p' : by === 1e6 ? 'm' : 'c', day, txt: [f(a) + tail, f(b)], val: f(a), name: good < 0 ? 'It expects' : 'Its goal' };
}
const v6 = (v: number) => Math.abs(v) >= 1e6;
function goal(s: Src, t: string, k: string, sess: string): Q | null {
  const G = goalOf(s, t); if (!G) return null;
  // from three months before that day to now: the goal steps on the day itself, next to its price and its group
  const from = back(G.day, 3), a = Date.parse(from), z = Date.parse(sess), f = Math.min(0.9, Math.max(0.1, (Date.parse(G.day) - a) / (z - a)));
  // beside a price that moved very far its own step cannot be seen
  const st = (G.now / G.was - 1) * 100, L = beside(s, sess, t, from); if (L.some((l) => l.p.some((v) => Math.abs(v) > Math.abs(st) * MORE.dwarf))) return null;
  return { id: `goal:${t}`, co: t, w: `${k} ${G.up ? 'raised' : 'cut'} its ${G.words} to ${G.txt[0]}, from ${G.txt[1]}`, c: G.good ? 'g' : 'r', o: `since ${md(from)}`, l: [{ n: G.name, v: G.val, p: [0, 0, st, st].map(rd), x: [0, rd(f - 0.02), rd(f + 0.02), 1] }, ...L] };
}
/** What it is expected to earn this year against three months ago, next to its price since then. */
function est(s: Src, t: string, k: string, sess: string): Q | null {
  const F = s.facts[t], a = F?.epsNow as number | null, b = F?.eps90 as number | null; if (F?.cur !== 'USD' || a == null || b == null || a * b <= 0 || Math.abs(b) < 0.5 || Math.abs(a / b - 1) * 100 < MORE.est) return null;
  const M = [[0, b], [0.3333, F.eps60], [0.6667, F.eps30], [0.9222, F.eps7], [1, a]].filter((z) => z[1] != null) as [number, number][];
  const c = (v: number) => ((v - b) / Math.abs(b)) * 100, L = beside(s, sess, t, back(sess, 3)), n = Math.round(Math.abs(c(a))); if (L[0]?.n !== 'Its price') return null;
  return { id: `est:${t}`, co: t, w: `${k} is expected to ${a > 0 ? `earn ${n}% ${a > b ? 'more' : 'less'}` : `lose ${n}% ${a > b ? 'less' : 'more'}`} than 3 months ago, its price ${went(last(L[0].p))}`, c: a > b ? 'g' : 'r', o: 'in 3 months', l: [{ n: 'Expected profit', p: M.map((z) => rd(c(z[1]))), x: M.map((z) => z[0]) }, ...L] };
}
/** How far companies are from their fair value (his own, else their report's), over the past year against today's value. The nearest
    in turn under it, next to one that is past it. The same percent as on a company's page. */
function fair(s: Src, N: Name[], turn: number, sess: string, skip: Set<string>): Q | null {
  const A = N.filter((n) => !skip.has(n.t)).flatMap((n) => {
    const v = s.views?.[n.t], lo = Number(v?.fair_low), hi = Number(v?.fair_high), p = n.c.price as number; if (!(lo > 0) || !(hi >= lo) || !(p > 0)) return [];
    const f = (z: number) => (z < lo ? z / lo - 1 : z > hi ? z / hi - 1 : 0) * 100, y = closes(s, n.t).filter((c) => c[0] >= back(sess, 12) && c[0] < sess).map((c) => c[1]);
    return y.length < 200 || Math.abs(f(p)) < MORE.fair ? [] : [{ t: n.t, n: nm(s, n.t), v: f(p), p: thin([...y, p].map(f)) }];
  });
  const U = A.filter((z) => z.v < 0), O = A.filter((z) => z.v > 0), at = <T,>(L: T[], i: number): T => L[(turn + i) % L.length]; if (A.length < 2) return null;
  const a = U.length ? at(U, 0) : at(O, 0), b = U.length && O.length ? at(O, 0) : at(U.length ? U : O, 1), z = [...U, ...O].filter((q) => q !== a && q !== b), c = z.length ? at(z, 0) : null; if (a === b) return null;
  const how = (q: typeof a) => `${Math.round(Math.abs(q.v))}% ${q.v < 0 ? 'under' : 'over'}`;
  return { id: `fair:${a.t}`, co: a.t, co2: b.t, w: `${a.n} is ${how(a)} its fair value, ${b.n} is ${how(b)}`, c: a.v < 0 ? 'g' : 'y', o: 'from fair value', l: [a, b, ...(c ? [c] : [])].map((q) => ({ n: q.n, p: q.p })) };
}

// ---- the economy ----
type S2 = [string, number][];
const ago = (A: S2, k: number) => closeOn(A, back(last(A)[0], k)), year = (A: S2) => A.filter((r) => r[0] >= back(last(A)[0], 12)).map((r) => r[1]);
/** A monthly number against the same month a year before, in percent. */
const yoy = (A: S2): S2 => { const M = new Map(A.map((r) => [r[0].slice(0, 7), r[1]])); return A.flatMap(([d, v]): S2 => { const o = M.get(back(`${d.slice(0, 7)}-01`, 12).slice(0, 7)); return o ? [[d, (v / o - 1) * 100]] : []; }); };
function economy(s: Src, sess: string): Q[] {
  const f = s.fred as Record<string, S2>, out: Q[] = [], put = (q: Q | null | false) => { if (q) out.push(q); };
  // the past year of a number, and of the ones it stands next to
  const yr = (n: string, A: S2 | undefined, u: Line['u']): Line | null => (A && A.length > 4 ? { n, p: thin(year(A)), u } : null), full = (L: (Line | null)[]): Line[] => L.filter((l): l is Line => !!l && l.p.length > 1);
  const CPI = yoy(f.CPIAUCNS ?? []), infl = CPI.length > 13 ? last(CPI)[1] : null, pc = (v: number, d: 1 | 2) => `${v.toFixed(d)}%`;
  const moved = (A: S2 | undefined, min: number) => { if (!A || A.length < 5) return null; const y = ago(A, 12), now = last(A)[1]; return y == null || Math.abs(now - y) < min ? null : { now, y }; };
  { const a = moved(f.UNRATE, MORE.jobless); if (a && infl != null) put({ id: 'jobless', w: `${pc(a.now, 1)} of workers have no job, prices rise ${pc(infl, 1)} a year`, c: 'w', o: 'now', l: full([yr('Out of work', f.UNRATE, 1), yr('Prices', CPI, 1), yr("The Fed’s rate", f.DFEDTARU, 2)]) }); }
  { const a = moved(f.MORTGAGE30US, MORE.mortgage), H = yoy(f.CUUR0000SAH1 ?? []), t = f.DGS10; if (a && t?.length) put({ id: 'mortgage', n: Math.round(a.now * 10), w: `A 30-year mortgage costs ${pc(a.now, 2)}, the 10-year rate is ${pc(last(t)[1], 2)}`, c: 'w', o: 'now', l: full([yr('30-year mortgage', f.MORTGAGE30US, 2), yr('10-year rate', t, 2), yr('Housing costs', H, 1)]) }); }
  { const a = moved(f.DRCCLACBS, MORE.late), z = f.UNRATE; if (a && z?.length) put({ id: 'late', w: `${pc(a.now, 2)} of card debt is paid late, ${pc(last(z)[1], 1)} of workers have no job`, c: 'w', o: 'now', l: full([yr('Card debt paid late', f.DRCCLACBS, 2), yr('Out of work', z, 1)]) }); }
  { const A = f.PAYEMS ?? [], D = A.slice(1).map((r, i): [string, number] => [r[0], (r[1] - A[i][1]) * 1000]), C = f.ICSA ?? []; if (D.length > 12 && C.length > 53) { const a = last(D), t = (v: number) => `${n0(Math.abs(v) / 1000)}K`; put({ id: 'hired', w: `Employers ${a[1] >= 0 ? 'added' : 'cut'} ${t(a[1])} jobs in ${monL(a[0])}, ${t(last(C)[1])} people a week ask for jobless pay`, c: 'w', o: 'a month', l: full([{ n: a[1] >= 0 ? 'Jobs added' : 'Jobs cut', p: thin(D.slice(-13).map((r) => r[1])), u: 'c' }, yr('Ask for jobless pay', C, 'c')]) }); } }
  { const F = yoy(f.CPIUFDNS ?? []), H = yoy(f.CUUR0000SAH1 ?? []), A = yoy(f.CPIAUCNS ?? []); if (F.length > 13 && H.length > 13 && A.length > 13) { const a = last(F)[1], b = last(H)[1], c = last(A)[1], [hi, lo] = a >= b ? [['Food', a, F], ['Housing', b, H]] as const : [['Housing', b, H], ['Food', a, F]] as const; if (Math.abs(a - c) >= MORE.prices || Math.abs(b - c) >= MORE.prices) put({ id: 'prices', w: `${hi[0]} costs ${d1(hi[1])}% more than a year ago, ${lo[0].toLowerCase()} ${d1(lo[1])}% more`, c: 'w', o: 'in a year', l: [{ n: hi[0], p: thin(hi[2].slice(-12).map((r) => r[1])), u: 1 }, { n: lo[0], p: thin(lo[2].slice(-12).map((r) => r[1])), u: 1 }, { n: 'All prices', p: thin(A.slice(-12).map((r) => r[1])), u: 1 }] }); } }
  { const A = yoy(f.RSAFS ?? []), E = yoy(f.MRTSSM722USS ?? []); if (A.length > 13 && infl != null) { const a = last(A)[1]; put({ id: 'shops', w: `Shops sold ${d1(Math.abs(a))}% ${a >= 0 ? 'more' : 'less'} than a year ago, prices rose ${d1(infl)}%`, c: 'w', o: 'in a year', l: full([yr('Shop sales', A, 1), yr('Prices', CPI, 1), yr('Eating out', E, 1)]) }); } }
  { const A = f.UMCSENT ?? [], from = (Z: S2) => { const b = ago(Z, 12); return b ? year(Z).map((v) => (v / b - 1) * 100) : null; }, a = from(A), b = from(f.RSAFS ?? []), x = A.length ? sincePts(s, sess, 'XRT', yearBack(s, sess)) : null; if (a && b && Math.abs(last(A)[1] - (ago(A, 12) ?? 0)) >= MORE.mood) put({ id: 'mood', w: `Shoppers feel ${Math.round(Math.abs(last(a)))}% ${last(a) > 0 ? 'better' : 'worse'} than a year ago, shops sold ${d1(Math.abs(last(b)))}% ${last(b) >= 0 ? 'more' : 'less'}`, c: 'w', o: 'in a year', l: full([{ n: 'How they feel', p: thin(a) }, { n: 'Shop sales', p: thin(b) }, x ? { n: G.XRT[0], p: x } : null]) }); }
  return out;
}

// ---- the markets over a month ----
function markets(s: Src, sess: string): Q[] {
  const m = back(sess, 1), P = (t: string) => sincePts(s, sess, t, m), out: Q[] = [];
  { const a = P('DX-Y.NYB'), e = P('EURUSD=X'), au = P('GC=F'); if (a && e && Math.abs(last(a)) >= MORE.dollar) out.push({ id: 'dollar', w: `The dollar ${last(a) > 0 ? 'rose' : 'fell'} ${d1(Math.abs(last(a)))}% in a month, the euro ${last(e) > 0 ? 'rose' : 'fell'} ${d1(Math.abs(last(e)))}%`, c: last(a) > 0 ? 'g' : 'r', o: 'past month', l: [{ n: 'The dollar', p: a }, { n: 'The euro', p: e }, ...(au ? [{ n: 'Gold', p: au }] : [])] }); }
  // a few big names, or everyone
  { const a = P('QQQ'), b = P('QQQE'), q = P('IWM'); if (a && b && q && Math.abs(last(a) - last(b)) >= 1) out.push({ id: 'average', w: `QQQ ${went(last(a))} in a month, its average stock ${went(last(b))}`, c: last(a) > 0 ? 'g' : 'r', o: 'past month', l: [{ n: 'QQQ', p: a }, { n: 'Its average stock', p: b }, { n: 'IWM', p: q }] }); }
  { const L = ['QQQ', 'SPY', 'IWM'].map((t) => { const C = closes(s, t).filter((r) => r[0] >= back(sess, 12) && r[0] <= sess).map((r) => r[1]), h = Math.max(...C); return { n: t, p: thin(C.map((v) => (v / h - 1) * 100)) }; }), q = last(L[0].p), p = last(L[1].p); if (L.every((l) => l.p.length > 40) && q <= -MORE.high) out.push({ id: 'high', w: `QQQ is ${Math.round(-q)}% under its highest close of the year, SPY ${p > -0.5 ? 'is at its own' : `${Math.round(-p)}%`}`, c: 'r', o: 'from its high', l: L }); }
  return out;
}

/** What this part of the day can take from here. The slow ones about companies change with the day: a different company each time.
 *  `taken` = companies the round already tells about. The phone and the site leave out what he has seen. */
export function moreStories(s: Src, x: Ctx, part: Mo, taken: Set<string>): Q[] {
  const { sess } = x, turn = Math.floor(Date.parse(`${x.day}T00:00:00Z`) / 864e5) * 3 + { pre: 0, open: 1, post: 2, weekend: 0 }[part];
  const N = x.N.filter((n) => s.companies[n.t]?.kind !== 'etf').sort((p, q) => q.w - p.w || (p.t < q.t ? -1 : 1)), seen = new Set(taken), said = (q: Q | null): q is Q => !!q && two(q) && (!q.co || !seen.has(q.co)) && (!q.co2 || !seen.has(q.co2));
  const co = (f: (n: Name, k: string) => Q | null, k: number): Q[] => { const L = N.map((n) => f(n, nm(s, n.t))).filter(said), out: Q[] = []; for (let i = 0; i < Math.min(k, L.length); i++) { const q = L[(turn + i) % L.length]; seen.add(q.co!); out.push(q); } return out; };
  const F = [0, 1].flatMap((i) => { const q = fair(s, N, turn + i, sess, seen); if (!said(q)) return []; seen.add(q.co!); if (q.co2) seen.add(q.co2); return [q]; });
  const G = [F, co((n, k) => sales(s, n.t, k, sess), 2), co((n, k) => goal(s, n.t, k, sess), 2), co((n, k) => est(s, n.t, k, sess), 2), economy(s, sess), markets(s, sess)], out: Q[] = [];
  for (let i = 0; i < Math.max(...G.map((g) => g.length)); i++) for (const g of G) if (g[i]) out.push(g[i]);
  return out.filter(two);
}
