/**
 * The second set of Home stories (27 Dec 2026): what the companies reported, what the account did over weeks, and more of the
 * economy and the markets. They stay true for days, so every round takes a few and the next one takes others: a different
 * company and a different subject each time. Same rules as stories.ts: a fixed sentence, real numbers, something to compare
 * with, and no story when its number is missing, old or hardly moved.
 * Every one draws two or three lines (Nik, 27 December): a company next to its price and its group's fund, an economy number next
 * to another one. Where the units differ, all lines are in percent since the same day.
 */
import { booksOf, dayOf, money, nyDate, sum, type Acct, type Src } from './src.ts';
import { closeOn, closes, type Ctx, type Name } from './blend-base.ts';
import { md, monday, monL, nextDay, plus, prevDay, type Mo } from './blend-cal.ts';
import { back, bookPts, fundOf, G, lev, nm, rd, rivals, SECTORS, sincePts, thin, two, type Line, type Q } from './stories.ts';

export const MORE = {
  /** how many of these a round takes, by part of the day */ take: { pre: 5, open: 4, post: 5, weekend: 6 } as Record<Mo, number>,
  /** the smallest move worth telling: sales in a year %, expected earnings in 3 months %, price from its value %, delta in points */ sales: 3, est: 5, fair: 5, delta: 3,
  /** a month's move in % */ btc: 8, silver: 6, copper: 5, dollar: 1.5, high: 5,
  /** the economy, in points */ jobless: 0.2, mortgage: 0.2, late: 0.1, prices: 0.3, mood: 3,
  /** two groups of stocks: points apart in a month, and in a year */ apart: 4, apartYear: 15,
  /** a goal's step is not told next to a price that moved this many times as far */ dwarf: 15,
};
const last = <T,>(a: T[]) => a[a.length - 1], p2 = (v: number) => `$${Math.abs(v).toFixed(2)}`, d1 = (v: number) => v.toFixed(1).replace(/\.0$/, ''), n0 = (v: number) => Math.round(v).toLocaleString('en-US');
const bn = (v: number) => (Math.abs(v) >= 1e9 ? `$${d1(v / 1e9)}B` : `$${Math.round(v / 1e6)}M`);
const of1 = (k: string) => `${k}'s`;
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
/** What it earned a share each quarter, against what was expected. Told only when the report and the quarters agree on the number. */
function beat(s: Src, t: string, k: string): Q | null {
  const F = s.facts[t], H = ((F?.hist ?? []) as { act: number | null; est: number | null }[]).filter((h) => h.act != null && h.est != null).slice(-5) as { act: number; est: number }[], r = report(s, t), e = r && fact(r.facts, 'quarter', 'eps', 'now')?.value;
  if (F?.cur !== 'USD' || H.length < 4 || e == null) return null;
  const z = last(H), c = (v: number) => Math.round(v * 100); if (Math.abs(z.act - Number(e)) > 0.02 || c(z.act) === c(z.est)) return null;
  const up = z.act > z.est; let n = 0; for (let i = H.length - 1; i >= 0 && c(H[i].act) !== c(H[i].est) && H[i].act > H[i].est === up; i--) n++;
  const w = n >= 3 ? `${k} ${up ? 'beat' : 'missed'} expectations ${n} quarters in a row` : z.act < 0 ? (z.est < 0 ? `${k} lost ${p2(z.act)} a share, ${p2(z.est)} was expected` : `${k} lost ${p2(z.act)} a share, a profit was expected`) : z.est < 0 ? `${k} earned ${p2(z.act)} a share, a loss was expected` : `${k} earned ${p2(z.act)} a share, ${p2(z.est)} was expected`;
  return { id: `beat:${t}`, co: t, w, c: up ? 'g' : 'r', t: up ? 'g' : 'r', l: [{ n: 'Earned a share', p: H.map((h) => rd(h.act)), u: '$' }, { n: 'Expected', p: H.map((h) => rd(h.est)), u: '$' }] };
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
/** How far companies are from their fair value (his own, the range from their cash, or their report's), over the past year against today's value. The nearest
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

// ---- the account over weeks ----
/** How many shares he owns, and how many they act like with the options, each day. */
function delta(s: Src, a: Acct, sess: string): Q | null {
  const B = booksOf(a) as string[], D = new Map<string, { sh: number; o: number; b: number }>();
  for (const [b, d, sh, o] of s.deltaDays ?? []) if (B.includes(b) && d <= sess) { const z = D.get(d) ?? { sh: 0, o: 0, b: 0 }; z.sh += Number(sh); z.o += Number(o); z.b++; D.set(d, z); }
  const H = s.holdings.filter((h) => B.includes(h.book_id) && h.leg !== 'hedge'), sh = sum(H.filter((h) => h.leg === 'shares'), (h) => h.qty), all = sum(H, (h) => h.delta_shares); if (!(sh > 500)) return null;
  // only the days both accounts are in, and none from before he held shares
  const R = [...D].filter(([d, z]) => z.b === B.length && z.sh > 500 && d < sess).sort((p, q) => (p[0] < q[0] ? -1 : 1)), m = back(sess, 1), i = R.map((r) => r[0] <= m).lastIndexOf(true); if (i < 0 || R.length - i < 10 || R[i][0] < plus(m, -6)) return null;
  const was = ((R[i][1].sh + R[i][1].o) / R[i][1].sh) * 100; if (Math.abs((all / sh) * 100 - was) < MORE.delta || all < 0) return null;
  return { id: 'delta', w: `You own ${n0(sh)} shares, with your options they act like ${n0(all)}`, c: 'w', o: 'today', l: [{ n: 'Your delta', p: thin([...R.slice(i).map((r) => r[1].sh + r[1].o), all]), u: 'c' }, { n: 'Your shares', p: thin([...R.slice(i).map((r) => r[1].sh), sh]), u: 'c' }] };
}
/** The puts he owns: what he paid for the ones open each day, and what they were worth. */
function puts(s: Src, a: Acct): Q | null {
  const K = s.sd[a].collar.kpi.putCost, B = booksOf(a) as string[]; if (!(K?.v > 0) || !(K?.worth > 0)) return null;
  const days = [...new Set(s.legDays.filter((l) => B.includes(l[0]) && l[3] === 'puts_bought').map((l) => l[1]))].sort(); if (days.length < 10) return null;
  const P = days.map(() => 0), W = days.map((d) => sum(s.legDays.filter((l) => l[1] === d && l[3] === 'puts_bought' && B.includes(l[0])), (l) => Number(l[5]) || 0));
  for (const b of B) {
    const T = s.trades.filter((t) => t.book_id === b && t.leg === 'puts_bought').sort((p, q) => (p.at < q.at ? -1 : 1)), pos = new Map<string, { q: number; c: number }>(); let i = 0;
    days.forEach((d, j) => { for (; i < T.length && T[i].day <= d; i++) { const t = T[i], k = `${t.ticker}${t.strike}${t.expiry}`, p = pos.get(k) ?? { q: 0, c: 0 }; if (t.opens) { p.q += t.qty; p.c += Math.abs(t.cash) || t.qty * t.price * t.multiplier; } else if (p.q > 0) { p.c -= p.c * Math.min(1, t.qty / p.q); p.q = Math.max(0, p.q - t.qty); } pos.set(k, p); } for (const [k, p] of pos) if (p.q > 0 && k.slice(-10) >= d) P[j] += p.c; });
  }
  // the last day is Sundial's own sum. When the days do not lead to it, the line is not told
  if (Math.abs(last(P) / K.v - 1) > 0.03) return null; P[P.length - 1] = K.v; W[W.length - 1] = K.worth;
  const f = Math.max(0, P.findIndex((v) => v > K.v * 0.02)), up = K.worth >= K.v;
  return { id: 'puts', w: `The puts you paid ${money(K.v)} for are worth ${money(K.worth)} now`, c: up ? 'g' : 'r', t: up ? 'g' : 'r', usd: 1, l: [{ n: 'Worth now', p: thin(W.slice(f).map((v) => v / 1000)), u: 'K' }, { n: 'You paid', p: thin(P.slice(f).map((v) => v / 1000)), u: 'K' }] };
}
/** The company that made him the most since the start, and the one that lost him the most, of those he owns now. */
function made(s: Src, a: Acct, x: Ctx, since: string, start: string): Q | null {
  const by = new Map<string, Map<string, number>>(), B = booksOf(a) as string[]; for (const l of s.legDays) if (B.includes(l[0]) && l[3] !== 'hedge' && x.by.has(l[2])) { const m = by.get(l[2]) ?? new Map(); m.set(l[1], (m.get(l[1]) ?? 0) + (Number(l[8]) || 0)); by.set(l[2], m); }
  const D = dayOf(s, a), live = !D.closed ? new Map(D.names.map((n) => [n.t, n.sh + n.cb + n.cs + n.pb + n.ps])) : null, days = [...new Set(s.legDays.filter((l) => B.includes(l[0]) && l[1] >= start).map((l) => l[1]))].sort();
  const T = [...by].map(([t, m]) => { let v = 0; const p = days.map((d) => (v += m.get(d) ?? 0)); if (live) p.push((v += live.get(t) ?? 0)); return { t, v, p: [0, ...p] }; }).sort((p, q) => q.v - p.v), b = T[0], w = last(T); if (T.length < 3 || !(b.v >= 100) || !(w.v <= -100)) return null;
  return { id: 'names', w: `${nm(s, b.t)} made you ${money(b.v)} since ${since}, ${nm(s, w.t)} lost you ${money(-w.v)}`, c: 'g', o: `since ${since}`, usd: 1, l: [{ n: nm(s, b.t), p: thin(b.p.map((v) => v / 1000)), u: 'K' }, { n: nm(s, w.t), p: thin(w.p.map((v) => v / 1000)), u: 'K' }] };
}
/** His worst day, or his best, with QQQ on the same day and the week around it. */
function odd(s: Src, a: Acct, best: boolean, sess: string): Q | null {
  const B = booksOf(a) as string[], A = s.accountDays.filter((d) => B.includes(d.book_id)), R = [...new Set(A.map((d) => d.day))].filter((d) => d <= sess).sort().map((d) => { const z = A.filter((q) => q.day === d), b = sum(z, (q) => q.start_value + q.moved_in); return { d, v: b > 0 ? (sum(z, (q) => q.made) / b) * 100 : 0 }; }); if (R.length < 20) return null;
  const z = R.reduce((p, q) => (best ? q.v > p.v : q.v < p.v) ? q : p); if (best ? z.v < 1 : z.v > -1) return null;
  const from = monday(z.d), to = [plus(from, 4), sess].sort()[0], C = closes(s, 'QQQ'), b = closeOn(C, prevDay(z.d)), e = closeOn(C, z.d), you = bookPts(s, a, from, to), L = [{ n: 'You', p: you }, ...['QQQ', 'SPY'].map((t) => ({ n: t, p: weekOfDay(s, t, from, to) }))].filter((l): l is Line => !!l.p && l.p.length > 1); if (!b || !e || L.length < 3) return null;
  const q = (e / b - 1) * 100, say = (v: number) => (Math.abs(v) < 0.05 ? 'hardly moved' : `${v > 0 ? 'rose' : 'fell'} ${Math.abs(v).toFixed(1)}%`);
  return { id: best ? 'bestday' : 'worstday', w: `Your ${best ? 'best' : 'worst'} day was ${md(z.d)}: you ${say(z.v)}, QQQ ${say(q)}`, c: (last(you) ?? 0) >= 0 ? 'g' : 'r', o: 'that week', l: L };
}
/** Closes of a week that has passed, in percent from the close before it. */
function weekOfDay(s: Src, t: string, from: string, to: string): number[] | null { const L = closes(s, t), b = closeOn(L, prevDay(from)); return b ? thin([0, ...L.filter((r) => r[0] >= from && r[0] <= to).map((r) => (r[1] / b - 1) * 100)]) : null; }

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
  { const a = moved(f.UNRATE, MORE.jobless); if (a && infl != null) put({ id: 'jobless', w: `${pc(a.now, 1)} of workers have no job, prices rise ${pc(infl, 1)} a year`, c: 'w', o: 'now', l: full([yr('Out of work', f.UNRATE, 1), yr('Prices', CPI, 1), yr("The Fed's rate", f.DFEDTARU, 2)]) }); }
  { const a = moved(f.MORTGAGE30US, MORE.mortgage), H = yoy(f.CUUR0000SAH1 ?? []), t = f.DGS10; if (a && t?.length) put({ id: 'mortgage', w: `A 30-year mortgage costs ${pc(a.now, 2)}, the 10-year rate is ${pc(last(t)[1], 2)}`, c: 'w', o: 'now', l: full([yr('30-year mortgage', f.MORTGAGE30US, 2), yr('10-year rate', t, 2), yr('Housing costs', H, 1)]) }); }
  { const a = moved(f.DRCCLACBS, MORE.late), z = f.UNRATE; if (a && z?.length) put({ id: 'late', w: `${pc(a.now, 2)} of card debt is paid late, ${pc(last(z)[1], 1)} of workers have no job`, c: 'w', o: 'now', l: full([yr('Card debt paid late', f.DRCCLACBS, 2), yr('Out of work', z, 1)]) }); }
  { const A = f.PAYEMS ?? [], D = A.slice(1).map((r, i): [string, number] => [r[0], (r[1] - A[i][1]) * 1000]), C = f.ICSA ?? []; if (D.length > 12 && C.length > 53) { const a = last(D), t = (v: number) => `${n0(Math.abs(v) / 1000)}K`; put({ id: 'hired', w: `Employers ${a[1] >= 0 ? 'added' : 'cut'} ${t(a[1])} jobs in ${monL(a[0])}, ${t(last(C)[1])} people a week ask for jobless pay`, c: 'w', o: 'a month', l: full([{ n: a[1] >= 0 ? 'Jobs added' : 'Jobs cut', p: thin(D.slice(-13).map((r) => r[1])), u: 'c' }, yr('Ask for jobless pay', C, 'c')]) }); } }
  { const F = yoy(f.CPIUFDNS ?? []), H = yoy(f.CUUR0000SAH1 ?? []), A = yoy(f.CPIAUCNS ?? []); if (F.length > 13 && H.length > 13 && A.length > 13) { const a = last(F)[1], b = last(H)[1], c = last(A)[1], [hi, lo] = a >= b ? [['Food', a, F], ['Housing', b, H]] as const : [['Housing', b, H], ['Food', a, F]] as const; if (Math.abs(a - c) >= MORE.prices || Math.abs(b - c) >= MORE.prices) put({ id: 'prices', w: `${hi[0]} costs ${d1(hi[1])}% more than a year ago, ${lo[0].toLowerCase()} ${d1(lo[1])}% more`, c: 'w', o: 'in a year', l: [{ n: hi[0], p: thin(hi[2].slice(-12).map((r) => r[1])), u: 1 }, { n: lo[0], p: thin(lo[2].slice(-12).map((r) => r[1])), u: 1 }, { n: 'All prices', p: thin(A.slice(-12).map((r) => r[1])), u: 1 }] }); } }
  { const A = yoy(f.RSAFS ?? []), E = yoy(f.MRTSSM722USS ?? []); if (A.length > 13 && infl != null) { const a = last(A)[1]; put({ id: 'shops', w: `Shops sold ${d1(Math.abs(a))}% ${a >= 0 ? 'more' : 'less'} than a year ago, prices rose ${d1(infl)}%`, c: 'w', o: 'in a year', l: full([yr('Shop sales', A, 1), yr('Prices', CPI, 1), yr('Eating out', E, 1)]) }); } }
  { const A = f.UMCSENT ?? [], from = (Z: S2) => { const b = ago(Z, 12); return b ? year(Z).map((v) => (v / b - 1) * 100) : null; }, a = from(A), b = from(f.RSAFS ?? []), x = A.length ? sincePts(s, sess, 'XRT', yearBack(s, sess)) : null; if (a && b && Math.abs(last(A)[1] - (ago(A, 12) ?? 0)) >= MORE.mood) put({ id: 'mood', w: `Shoppers feel ${Math.round(Math.abs(last(a)))}% ${last(a) > 0 ? 'better' : 'worse'} than a year ago, shops sold ${d1(Math.abs(last(b)))}% ${last(b) >= 0 ? 'more' : 'less'}`, c: 'w', o: 'in a year', l: full([{ n: 'How they feel', p: thin(a) }, { n: 'Shop sales', p: thin(b) }, x ? { n: G.XRT[0], p: x } : null]) }); }
  return out;
}

// ---- the markets over a month ----
function markets(s: Src, sess: string): Q[] {
  const m = back(sess, 1), P = (t: string) => sincePts(s, sess, t, m), out: Q[] = [], say = (v: number) => `${v > 0 ? 'rose' : 'fell'} ${Math.round(Math.abs(v))}%`;
  for (const [t, n, min, t2, n2, t3, n3] of [['BTC-USD', 'Bitcoin', MORE.btc, 'QQQ', 'QQQ', 'GC=F', 'Gold'], ['SI=F', 'Silver', MORE.silver, 'GC=F', 'Gold', 'QQQ', 'QQQ'], ['HG=F', 'Copper', MORE.copper, 'CL=F', 'Oil', 'QQQ', 'QQQ']] as const) {
    const a = P(t), b = P(t2), c = P(t3); if (!a || !b || !c || Math.abs(last(a)) < min) continue; const y = last(b);
    out.push({ id: `month:${t}`, w: `${n} ${say(last(a))} in a month, ${n2 === 'Gold' || n2 === 'Oil' ? n2.toLowerCase() : n2} ${Math.abs(y) < 0.5 ? 'hardly moved' : say(y)}`, c: last(a) > 0 ? 'g' : 'r', o: 'past month', l: [{ n, p: a }, { n: n2, p: b }, { n: n3, p: c }] });
  }
  { const a = P('DX-Y.NYB'), e = P('EURUSD=X'), au = P('GC=F'); if (a && e && Math.abs(last(a)) >= MORE.dollar) out.push({ id: 'dollar', w: `The dollar ${last(a) > 0 ? 'rose' : 'fell'} ${d1(Math.abs(last(a)))}% in a month, the euro ${last(e) > 0 ? 'rose' : 'fell'} ${d1(Math.abs(last(e)))}%`, c: last(a) > 0 ? 'g' : 'r', o: 'past month', l: [{ n: 'The dollar', p: a }, { n: 'The euro', p: e }, ...(au ? [{ n: 'Gold', p: au }] : [])] }); }
  // the groups of stocks, by their funds: the one that rose the most and the one that did worst, over a month and over a year
  for (const [id, from, min, w] of [['month', m, MORE.apart, 'in a month'], ['year', yearBack(s, sess), MORE.apartYear, 'in a year']] as const) {
    const R = SECTORS.flatMap((t) => { const p = sincePts(s, sess, t, from); return p ? [{ t, p, v: last(p) }] : []; }).sort((p, q) => q.v - p.v), q = sincePts(s, sess, 'SPY', from), a = R[0], z = last(R); if (R.length < 10 || !q || a.v - z.v < min) continue;
    out.push({ id: `groups:${id}`, w: `${G[a.t][2]} ${went(a.v)} ${w}, ${G[z.t][2].toLowerCase()} ${went(z.v)}`, c: a.v > 0 ? 'g' : 'r', o: id === 'month' ? 'past month' : 'past year', l: [{ n: G[a.t][0], p: a.p }, { n: G[z.t][0], p: z.p }, { n: 'SPY', p: q }] });
  }
  // the makers of chips and the makers of software
  { const a = P('SMH'), b = P('IGV'), q = P('QQQ'); if (a && b && q && Math.abs(last(a) - last(b)) >= MORE.apart) out.push({ id: 'chips', w: `Chips ${went(last(a))} in a month, software ${went(last(b))}`, c: last(a) > 0 ? 'g' : 'r', o: 'past month', l: [{ n: G.SMH[0], p: a }, { n: G.IGV[0], p: b }, { n: 'QQQ', p: q }] }); }
  // a few big names, or everyone
  { const a = P('QQQ'), b = P('QQQE'), q = P('IWM'); if (a && b && q && Math.abs(last(a) - last(b)) >= 1) out.push({ id: 'average', w: `QQQ ${went(last(a))} in a month, its average stock ${went(last(b))}`, c: last(a) > 0 ? 'g' : 'r', o: 'past month', l: [{ n: 'QQQ', p: a }, { n: 'Its average stock', p: b }, { n: 'IWM', p: q }] }); }
  { const L = ['QQQ', 'SPY', 'IWM'].map((t) => { const C = closes(s, t).filter((r) => r[0] >= back(sess, 12) && r[0] <= sess).map((r) => r[1]), h = Math.max(...C); return { n: t, p: thin(C.map((v) => (v / h - 1) * 100)) }; }), q = last(L[0].p), p = last(L[1].p); if (L.every((l) => l.p.length > 40) && q <= -MORE.high) out.push({ id: 'high', w: `QQQ is ${Math.round(-q)}% under its highest close of the year, SPY ${p > -0.5 ? 'is at its own' : `${Math.round(-p)}%`}`, c: 'r', o: 'from its high', l: L }); }
  return out;
}

/** The few this round takes. `taken` = companies the round already tells about. */
export function moreStories(s: Src, a: Acct, x: Ctx, part: Mo, taken: Set<string>): Q[] {
  const { sess } = x, A = s.accountDays.filter((d) => (booksOf(a) as string[]).includes(d.book_id)), start = A.map((d) => d.day).sort()[0], since = md(start), d = Math.floor(Date.parse(`${x.day}T00:00:00Z`) / 864e5), i = { pre: 0, open: 1, post: 2, weekend: 0 }[part], turn = d * 3 + i;
  const N = x.N.filter((n) => s.companies[n.t]?.kind !== 'etf').sort((p, q) => q.w - p.w || (p.t < q.t ? -1 : 1)), seen = new Set(taken), said = (q: Q | null | undefined): q is Q => !!q && two(q) && (!q.co || !seen.has(q.co)) && (!q.co2 || !seen.has(q.co2));
  // the next company in turn that has this story; a different one for each subject
  const co = (f: (n: Name, k: string) => Q | null, off: number) => (): Q | null => { const L = N.map((n) => f(n, nm(s, n.t))).filter((q): q is Q => said(q)); return L.length ? L[(turn + off) % L.length] : null; };
  const nth = (L: Q[], off: number) => (L.length ? L[(turn + off) % L.length] : null), E = economy(s, sess), M = markets(s, sess);
  const K: (() => Q | null)[] = [
    co((n, k) => beat(s, n.t, k), 0), () => fair(s, N, turn, sess, seen), () => delta(s, a, sess), co((n, k) => sales(s, n.t, k, sess), 2), () => nth(E, 0),
    co((n, k) => goal(s, n.t, k, sess), 3), () => puts(s, a), co((n, k) => est(s, n.t, k, sess), 4), () => nth(M, 0), () => made(s, a, x, since, start),
    co((n, k) => beat(s, n.t, k), 7), () => nth(E, Math.ceil(E.length / 2)), () => odd(s, a, turn % 2 === 1, sess), () => nth(M, Math.ceil(M.length / 2)),
  ];
  const out: Q[] = [], at = turn * 5; for (let j = 0; j < K.length && out.length < MORE.take[part]; j++) { const q = K[(at + j) % K.length](); if (!said(q) || out.some((z) => z.id === q.id)) continue; if (q.co) seen.add(q.co); if (q.co2) seen.add(q.co2); out.push(q); }
  return out;
}
/** Every story that could be told now, for checking. */
export function allMore(s: Src, a: Acct, x: Ctx): Q[] {
  const { sess } = x, start = s.accountDays.filter((d) => (booksOf(a) as string[]).includes(d.book_id)).map((d) => d.day).sort()[0];
  return [...x.N.filter((n) => s.companies[n.t]?.kind !== 'etf').flatMap((n) => { const k = nm(s, n.t); return [beat(s, n.t, k), sales(s, n.t, k, sess), goal(s, n.t, k, sess), est(s, n.t, k, sess)]; }), ...x.N.map((_, i) => fair(s, x.N, i, sess, new Set())), delta(s, a, sess), puts(s, a), made(s, a, x, md(start), start), odd(s, a, false, sess), odd(s, a, true, sess), ...economy(s, sess), ...markets(s, sess)].filter((q): q is Q => !!q);
}
