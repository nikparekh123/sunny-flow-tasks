/**
 * The words of every story of the finder, in two sentences and up to four ways (Nik, 30 December 2026). The finder (find.ts) says which story there is
 * and which companies stand in it; this looks at the same prices again and picks the most telling true things about them. A story it has nothing
 * true and worth knowing about gets no ways, and the new screens leave it out. `w`, the old sentence, stays for the apps that read it.
 */
import type { World } from './base.ts';
import type { Coming } from './coming.ts';
import { ARK, GROUPS, SECTORS, THINGS, WORLD } from './groups.ts';
import { groupOf, months, plus, type Sp } from './mind.ts';
import { comingWays, homesWays } from './numbers.ts';
import type { Open } from './open.ts';
import { and, cap, did, dm, type Fact, finish, grp, IN, IT, type Lab, low, lvl, mon, num, pct, plural, share, type Speak, sub, THEY, ud, type Way, whoIs } from './say.ts';

type Line = { n: string; p: number[] };
/** What the words need besides the prices. `syms`: the symbols of each story, in the order of its lines. */
export interface Extra { syms: Record<string, string[]>; q: World['q']; open: Record<string, Open>; fr: Record<string, [string, number][]>; cal: Coming[] }
export interface Tale { id: string; w: string; l: Line[] }
const AFTER: Record<Sp, string> = { d: 'today', w: 'this week', m: 'after a month', q: 'after 3 months', y: 'after a year' }, NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth'];
/** What a fund is called in a sentence. */
const FUND: Record<string, string> = { ...THINGS, RSP: 'The average big company', QQQE: 'The average stock in QQQ', IWM: 'Small companies', QQQ: 'QQQ', SPY: 'The market', XLY: 'Shopping stocks', XLP: 'Everyday goods', XLU: 'Power companies', XLF: 'Banks', KRE: 'Regional banks', XLE: 'Oil companies', IGV: 'Software', CIBR: 'Security stocks', SMH: 'Chips', ITA: 'Defense stocks', ARKX: 'Space stocks', URA: 'Uranium miners', TAN: 'Solar stocks', NLR: 'Nuclear stocks', KWEB: 'Chinese internet', JETS: 'Airlines', REMX: 'Rare earth miners', COPX: 'Copper miners', GDX: 'Gold miners', ITB: 'Homebuilders', XRT: 'Store chains', CARZ: 'Carmakers', QTUM: 'Quantum stocks', XBI: 'Biotech', PPH: 'Big pharma', IHF: 'Health insurers', HYG: 'Risky company bonds', TLT: 'Long government bonds' };
/** Which companies stand in a fund, for the funds that hold more than one of our groups. Only used for companies he has. */
const INSIDE: Record<string, string> = { QQQ: 'NVDA AAPL MSFT GOOGL AMZN META AVGO TSLA COST NFLX AMD ADBE INTU PEP SBUX CRWD PANW FTNT PYPL MU MRVL QCOM INTC LRCX AMAT KLAC ASML ARM PDD GILD VRTX REGN AMGN ISRG CSCO TMUS KDP MNST ROST MAR BKNG ABNB CSX HON CEG WDAY', XLY: 'AMZN TSLA HD LOW MCD SBUX NKE LULU BKNG TJX CMG MAR F GM DRI YUM ROST DHI LEN PHM DECK', XLP: 'COST WMT PG KO PEP CL KMB CLX KDP MNST TGT', NLR: 'CCJ UEC DNN NXE LEU OKLO SMR NNE BWXT CEG', XRT: 'AMZN COST WMT TGT GAP ANF AEO URBN DG DLTR FIVE BURL ROST TJX', ARKX: 'RKLB', SPY: '', IWM: '', RSP: '', QQQE: '' };
/** The companies of ours that belong to a country. */
const LAND: Record<string, string> = { FXI: 'BABA JD PDD BIDU NIO XPEV LI EDU', EWT: 'TSM', EWJ: 'TM', EWZ: 'ITUB', EWC: 'CCJ NXE DNN AEM KGC TECK', VGK: 'ASML NVO SPOT ONON' };
/** Our sectors in the words of the company's own record. */
export const SECTOR: Record<string, string> = { XLK: 'Technology', XLF: 'Financial Services', XLE: 'Energy', XLV: 'Healthcare', XLY: 'Consumer Cyclical', XLP: 'Consumer Defensive', XLC: 'Communication Services', XLI: 'Industrials', XLB: 'Basic Materials', XLU: 'Utilities', XLRE: 'Real Estate' };
const members = (f: string) => (INSIDE[f] != null ? INSIDE[f].split(' ') : GROUPS.filter((g) => g.f === f).flatMap((g) => g.co));
const uniq = <T,>(a: T[]) => [...new Set(a)];

export function words(S: Tale[], K: Speak, X: Extra): Record<string, Way[]> {
  const { M, facts, nm, held, S1, pick, about, book, trend, behind, next, group, linked, around } = K, D = M.TODAY, out: Record<string, Way[]> = {};
  const put = (id: string, W: Parameters<typeof finish>[1], a: '' | 'stock' = '') => { const V = finish(id, W, a); if (V.length) out[id] = V; }, wsum = (L: string[]) => L.reduce((s, t) => s + (M.w[t] ?? 0), 0), big = (L: string[]) => [...L].sort((a, b) => (M.w[b] ?? 0) - (M.w[a] ?? 0))[0];
  const the = (f: string) => FUND[f] ?? f, was = (v: number, sp: Sp) => (sp === 'd' ? `is ${lvl(v)}` : did(v, sp)), market = (sp: Sp) => { const s = M.ret('SPY', sp); return s == null ? '' : sp === 'd' ? `The market is ${lvl(s)}.` : `The market ${did(s, sp)} over the same time.`; };
  /** The headline of a day without its "today, after a down day": for the second name in one sentence. */
  const bare = (s: string) => s.replace(/(,| again)? ?today.*$/, '').trim();

  /** His company beside one or two others. */
  function versus(id: string, A: string, R0: string[], sp: Sp) {
    const a = M.ret(A, sp), R = R0.map((x) => [x, M.ret(x, sp)]).filter((r): r is [string, number] => r[1] != null); if (a == null || !R.length) return;
    const [B, b] = [...R].sort((p, q) => Math.abs(q[1] - a) - Math.abs(p[1] - a))[0], gap = Math.abs(a - b), top = a > b ? A : B, last = a > b ? B : A, one = `${S1(A, sp, a)}.`, both = gap >= 6 && gap < 130 && sp !== 'd' ? `${nm(top)} is ${Math.round(gap)} points ahead of ${nm(last)} ${AFTER[sp]}.` : null;
    const F = about(A, sp, D, a, [nm(B)]).filter((f) => f.lab !== 'S' || (sp === 'd' && f.s >= 8));
    if (sp !== 'd') {
      const n = M.monthsRun(A, D, B); if (Math.abs(n) >= 3 && n > 0 === a > b) F.push({ lab: 'T', b: `${both ? 'It' : nm(top)} has beaten ${nm(last)} ${num(Math.abs(n))} months in a row.`, s: 9, rel: 1 });
      const o: Sp = sp === 'y' ? 'q' : 'y', oa = M.ret(A, o), ob = M.ret(B, o); if (oa != null && ob != null && (oa - ob) * (a - b) < 0 && Math.abs(oa - ob) > 12) F.push({ lab: 'T', b: `Over ${o === 'y' ? 'the year' : 'the last 3 months'} it's the other way: ${nm(oa > ob ? A : B)} is ${Math.round(Math.abs(oa - ob))} points ahead.`, s: 8.5, rel: 1 });
    }
    if (held(B) && held(A)) { const c = M.w[A] * a, e = M.w[B] * b, s = share(wsum([A, B])); F.push({ lab: 'Y', b: a * b < 0 && Math.min(Math.abs(c), Math.abs(e)) / Math.max(Math.abs(c), Math.abs(e)) > 0.5 ? `You hold both, ${s} of your book together, so they nearly cancel out.` : `You hold both, together ${s} of your book.`, s: 9, rel: 1 }); }
    const say = ([t, v]: [string, number], i: number) => `${nm(t)} ${i && v * R[0][1] > 0 && Math.abs(v) > 3 && Math.abs(R[0][1]) > 3 && !/[a-z] (half|by)|doubled|tripled|times/.test(did(v, sp) + did(R[0][1], sp)) ? pct(v) : did(v, sp)}`, $ = (v: number) => `$${Math.round(100 + v)}`;
    const side: Way = sp === 'y' && (a > 60 || b > 60) ? ['S', `$100 in ${nm(A)} a year ago is ${$(a)} now.`, `In ${nm(B)} it's ${$(b)}.`] : ['S', one, sp === 'd' ? `${bare(S1(B, sp, b))}.` : `${R.slice(0, 2).map(say).join(' and ')}.`];
    const W = pick(F, [one], 3, 4, both ?? `${S1(A, sp, a)}. ${sp === 'd' ? bare(S1(B, sp, b)) : `${nm(B)} ${did(b, sp)}`}.`); W.splice(Math.min(1, W.length), 0, side); put(id, W);
  }
  /** Three of one kind at once. */
  function three(id: string, N: string[], sp: Sp, G: string) {
    const V = N.map((t) => [t, M.ret(t, sp)] as [string, number]).sort((a, b) => b[1] - a[1]); if (V.length !== 3 || V.some((r) => r[1] == null)) return;
    const up = V.filter((r) => r[1] > 0), same = up.length === 3 || !up.length, z = up.length === 3 ? 1 : -1, H = N.filter(held), many = grp(G)[2], odd = same ? null : up.length === 1 ? up[0] : V[2], F: Fact[] = [], rest = odd ? V.filter((r) => r !== odd).map((r) => nm(r[0])) : [], list = `${V.map(([t, v]) => `${nm(t)} ${did(v, sp)}`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`;
    if (sp === 'd') {
      const yd = N.map((t) => M.days(t).at(-2)?.[1] ?? 0), yu = N.filter((_, i) => yd[i] > 0), y = yu.length === 3 ? 'Yesterday all three rose.' : !yu.length ? 'Yesterday all three fell.' : yu.length === 1 ? `Yesterday only ${nm(yu[0])} rose.` : `Yesterday only ${nm(N.find((t) => !yu.includes(t))!)} fell.`, a = same ? `${and(N.map(nm))} are all ${z > 0 ? 'up' : 'down'} today.` : `${and(rest)} are ${odd![1] > 0 ? 'down' : 'up'} today, ${nm(odd![0])} is ${ud(odd![1])}.`;
      if (odd) F.push(...far(odd[0], 'q', N)); put(id, [['T', a, y], ['S', a, `${V.map(([t, v]) => `${nm(t)} ${ud(v)} ${pct(v)}`).join(', ')}. ${y}`], ...(F.length ? [['B', a, F[0].b] as Way] : [])]); return;
    }
    if (same) {
      if (sp === 'm') { let n = 0; for (let i = 1; i < 11; i++) { const R = N.map((t) => M.chg(t, months(D, -i - 1), months(D, -i))); if (R.some((v) => v == null || v * z <= 0)) break; n++; } F.push({ lab: 'T', b: n ? `They did that ${n === 1 ? 'the month before too' : `in the ${num(n)} months before too`}.` : `The month before, they didn't move together.`, s: n ? 8 : 5 }); }
      else if (sp === 'w') { const R = N.map((t) => M.ret(t, 'm')); if (R.every((v) => v != null)) F.push({ lab: 'T', b: R.every((v) => v! * z > 0) ? `Over the past month all three are ${z > 0 ? 'up' : 'down'} too.` : R.every((v) => v! * z < 0) ? `Over the past month all three are still ${z > 0 ? 'down' : 'up'}.` : `Over the past month they went different ways.`, s: 7 }); }
      else { const R = N.map((t) => M.ret(t, 'm') ?? 0); F.push(R.every((v) => v * z > 0) ? { lab: 'T', b: `All three ${z > 0 ? 'rose' : 'fell'} in the last month too.`, s: 7 } : R.every((v) => v * z < 0) ? { lab: 'T', b: 'In the last month all three went the other way.', s: 9 } : { lab: 'T', b: `In the last month ${and(N.filter((_, i) => R[i] * z < 0).map(nm))} turned ${z > 0 ? 'down' : 'up'}.`, s: 7 }); }
    } else F.push(...far(odd![0], sp === 'y' ? 'q' : sp === 'q' ? 'y' : 'q', N));
    if (H.length) {
      const w = wsum(H); if (H.length === 3 || w >= 1) F.push({ lab: 'Y', b: H.length === 3 ? `You hold all three, together ${share(w)} of your book.` : `You hold ${and(H.map(nm))}, ${share(w)} of your book.`, s: 7 });
      const h = H.map((t) => [t, M.soldOn(t), M.sold(t)] as const).filter((r) => r[1] && r[2] && r[1].up > 0 && r[2].up > 0 && Math.abs(r[1].up - r[2].up) > 5).sort((a, b) => a[2]!.up - b[2]!.up)[0]; if (h) F.push({ lab: 'Y', b: `Your sold call on ${nm(h[0])} is ${pct(h[2]!.up)} away. It was ${pct(h[1]!.up)} when you sold it.`, s: 6 });
    }
    const g = GROUPS.find((x) => x.n === G); if (g) { const O = M.order(g.co, sp), k = O.filter((r) => r[1] > 0).length, n = num(O.length); if (O.length > 4) F.push({ lab: 'B', b: !k || k === O.length ? `All ${n} ${many} we follow ${k ? 'rose' : 'fell'}.` : k === 1 ? `Of the ${n} ${many} we follow, only ${nm(O[0][0])} rose.` : `Of the ${n} ${many} we follow, ${num(k)} rose.`, s: 6 }); }
    const all = `All three of these ${many} ${z > 0 ? 'rose' : 'fell'} ${IN[sp]}.`, long = `${and(N.map(nm))} all ${z > 0 ? 'rose' : 'fell'} ${IN[sp]}.`, a = same ? (long.length > 61 ? all : long) : `${and(rest)} ${odd![1] > 0 ? 'fell' : 'rose'} ${IN[sp]}. ${nm(odd![0])} ${did(odd![1], sp)}.`, W = pick(F, [a], 3);
    W.splice(1, 0, ['S', same ? all : `Three ${many}, two directions ${IN[sp]}.`, list]); put(id, W);
  }
  /** Where one of three stands over another stretch. */
  const far = (t: string, o: Sp, N: string[]): Fact[] => { const R = M.order(N, o), i = R.findIndex((r) => r[0] === t); return R.length === 3 && i >= 0 ? [{ lab: 'T', b: `Over ${o === 'y' ? 'the year' : '3 months'} ${nm(t)} is ${['the strongest', 'in the middle', 'the weakest'][i]} of the three, ${ud(R[i][1])} ${pct(R[i][1])}.`, s: 7 }] : []; };

  /** A whole group: beside the market, or all of it one way. A group whose fund does not stand for it is told by its companies alone. */
  function groups(id: string, G: string, sp: Sp, all: boolean) {
    const g = GROUPS.find((x) => x.n === G), O = g ? M.order(g.co, sp) : [], spy = M.ret('SPY', sp), v = !g ? null : g.fund ? M.ret(g.f, sp) : O.reduce((a, r) => a + r[1], 0) / O.length; if (!g || O.length < 3 || v == null || spy == null) return;
    const n = sub(G), W = whoIs(n), [, one, many] = grp(G), z = O[0][1] > 0 ? 1 : -1, a = `${S1(g.f, sp, v, n, W === THEY)}.`, F = group(G, g.f, sp, D, v, W), reads: (string | [Lab, string])[] = [], y = g.fund ? M.days(g.f).at(-2)?.[1] : null;
    // the fund holds more than the companies we follow: when none of them went its way, it is not their story
    if (g.fund && sp !== 'd' && Math.abs(v) >= 0.15 && !O.some((r) => r[1] * v > 0)) return; const own = g.fund && (!all || (v * z > 0 && Math.abs(v) >= 1));
    if (own) reads.push(a); else for (let i = F.length - 1; i >= 0; i--) if (F[i].lab === 'T' || F[i].lab === 'S') F.splice(i, 1);
    if (all) {
      F.unshift({ lab: 'B', b: `${nm(O[0][0])} ${was(O[0][1], sp)}, ${nm(O.at(-1)![0])} ${sp === 'd' ? lvl(O.at(-1)![1]) : did(O.at(-1)![1], sp)}.${sp === 'd' && y != null ? ` Yesterday the group ${did(y, 'd')}.` : ''}`, s: 9 }); for (let i = F.length - 1; i > 0; i--) if (F[i].lab === 'B') F.splice(i, 1);
      const every = [`Every ${one} we follow ${sp === 'd' ? `is ${z > 0 ? 'up' : 'down'} today` : `${z > 0 ? 'rose' : 'fell'} ${IN[sp]}`}.`, `All ${num(O.length)} ${many} we follow ${sp === 'd' ? `are ${z > 0 ? 'up' : 'down'} today` : `${z > 0 ? 'rose' : 'fell'} ${IN[sp]}`}.`]; reads.unshift(...every);
      if (sp === 'd' || !own) { const P = sp === 'd' ? O.map((r) => M.days(r[0]).at(-2)?.[1] ?? 0) : O.map((r) => (sp === 'm' ? M.chg(r[0], months(D, -2), months(D, -1)) : M.ret(r[0], 'm')) ?? 0), k = P.filter((x) => x * z > 0).length, how = z > 0 ? 'rose' : 'fell', t = sp === 'd' ? 'Yesterday' : sp === 'm' ? 'The month before,' : 'In the last month'; if (sp !== 'w') F.push({ lab: 'T', b: k === P.length ? `${t} all of them ${how} too.` : !k ? `${t} none of them ${how}.` : `${t} ${num(k)} of the ${num(P.length)} ${how}.`, s: 7.5 }); }
      if (own && sp !== 'd') for (const x of F) if (x.lab === 'T') x.a = a;
    } else if (sp !== 'd' && Math.abs(v - spy) >= 5) reads.unshift(['B', `${n} ${v > spy ? 'beat' : 'trailed'} the market by ${Math.round(Math.abs(v - spy))} points ${IN[sp]}.`]);
    put(id, pick(F, reads, 4));
  }
  /** The best or the last of its group. */
  function place(id: string, G: string, sp: Sp, lead: boolean) {
    const g = GROUPS.find((x) => x.n === G), O = g ? M.order(g.co, sp) : []; if (!g || O.length < 3) return;
    const [A, a] = lead ? O[0] : O.at(-1)!, o = lead ? O.at(-1)! : O[0], n = num(O.length), many = grp(G)[2], F = about(A, sp, D, a).filter((f) => f.lab !== 'S' && !/other .* (rose|fell|did|went|is|are)|isn't alone/.test(f.b));
    if (sp === 'd') { const h = `${S1(A, 'd', a)}.`; put(id, [['S', h, `It's ${lead ? 'the best' : 'the weakest'} of the ${n} ${many} today. ${nm(o[0])} is ${lvl(o[1])}.`], ...pick(F, [h], 3)]); return; }
    const was0 = M.from(D, sp), before = M.from(was0, sp), P = sp === 'y' || sp === 'w' ? [] : g.co.map((t) => [t, M.chg(t, before, was0)] as [string, number]).filter((r) => r[1] != null).sort((p, q) => q[1] - p[1]), i = P.findIndex((r) => r[0] === A), t = sp === 'm' ? 'month' : '3 months';
    if (i >= 0 && P.length === O.length) F.push({ lab: 'T', b: (lead ? i === 0 : i === P.length - 1) ? `It was ${lead ? 'first' : 'last'} the ${t} before too.` : `The ${t} before, it was ${i === P.length - 1 ? 'last' : NTH[i]} of the ${n}.`, s: 9 });
    F.push({ lab: 'S', b: `It ${did(a, sp)}. ${nm(o[0])}, at the ${lead ? 'bottom' : 'top'}, ${did(o[1], sp)}.`, s: 8 }); put(id, pick(F, [`${nm(A)} ${lead ? 'did best' : 'came last'} of the ${n} ${many} ${IN[sp]}.`], 4));
  }
  function country(id: string, f: string, sp: Sp) {
    const v = M.ret(f, sp), s = M.ret('SPY', sp), R = M.order(Object.keys(WORLD), sp), i = R.findIndex((r) => r[0] === f), mine = (LAND[f] ?? '').split(' ').filter(held); if (v == null || s == null || i < 0) return; const F = trend(f, sp, D, IT, v);
    F.push({ lab: 'S', b: `America ${was(s, sp)}.`, s: 7 }); if (i <= 2 || i >= R.length - 3) F.push({ lab: 'B', b: `Of the ${R.length} markets we follow, it ${sp === 'd' ? 'is' : 'was'} ${i < 3 ? ['the strongest', 'second', 'third'][i] : ['the weakest', 'second from last', 'third from last'][R.length - 1 - i]}.`, s: 6 });
    if (mine.length) { const t = big(mine), b = M.ret(t, sp); if (b != null) F.push({ lab: 'Y', b: `Your ${nm(t)}${M.rank[0] === t ? ', your biggest position,' : ''} ${was(b, sp)}.`, s: 9 }); } put(id, pick(F, [`${S1(f, sp, v, WORLD[f])}.`], 4));
  }
  /** Two funds, countries or raw materials side by side. */
  function pair(id: string, a: string, b: string, sp: Sp) {
    const va = M.ret(a, sp), vb = M.ret(b, sp); if (va == null || vb == null) return; const [t, l, vt, vl] = va >= vb ? [a, b, va, vb] : [b, a, vb, va], nt = the(t), nl = the(l), pt = plural(nt), pl = plural(nl), F: Fact[] = [], gap = Math.round(vt - vl), hv = pt ? 'have' : 'has', dd = (v: number, p: boolean) => (sp === 'd' ? `${p ? 'are' : 'is'} ${lvl(v)}` : did(v, sp));
    if (sp === 'd') { const A = M.days(t).slice(-5), B = new Map(M.days(l).slice(-9)), k = A.filter((r) => B.has(r[0])), n = k.filter((r) => r[1] > B.get(r[0])!).length; if (k.length === 5) F.push({ lab: 'T', b: `${nt} ${hv} done better on ${n === 5 ? 'all' : n === 1 ? 'only one' : num(n)} of the last five days.`, s: 7 }); }
    else {
      const n = M.monthsRun(t, D, l), o: Sp = sp === 'y' ? 'm' : 'y', ot = M.ret(t, o), ol = M.ret(l, o), over = `Over the ${o === 'y' ? 'year' : 'last month'}`; if (n >= 2) F.push({ lab: 'T', b: `${nt} ${hv} beaten ${low(nl)} ${num(n)} months in a row.`, s: 8 });
      if (ot != null && ol != null) { if (ot < ol - 3) F.push({ lab: 'T', b: `${over} it's the other way round, by ${Math.round(ol - ot)} points.`, s: 8.5 }); else if (n < 2) F.push(ot - ol >= 5 ? { lab: 'T', b: `${over} ${low(nt)} ${pt ? 'are' : 'is'} ahead too, by ${Math.round(ot - ol)} points.`, s: 5 } : { lab: 'T', b: `${over} they're about even.`, s: 6 }); }
    }
    const Ht = members(t).filter(held), Hl = members(l).filter(held), only = uniq([...Ht, ...Hl]), my = (x: string) => { const v = M.ret(x, sp) ?? NaN; return Math.abs(v) < 0.15 ? `${nm(x)} level` : `${nm(x)} ${ud(v)} ${pct(v)}`; };
    if (Ht.length && Hl.length) { const x = big(Ht), y = big(Hl.filter((q) => !Ht.includes(q)).length ? Hl.filter((q) => !Ht.includes(q)) : Hl); if (x !== y) F.push({ lab: 'Y', b: `You're on both sides: ${my(x)}, ${my(y)}.`, s: 9 }); } else if (only.length) { const x = big(only), v = M.ret(x, sp); if (v != null) F.push({ lab: 'Y', b: `Your ${nm(x)} ${was(v, sp)}. It's ${share(M.w[x])} of your book.`, s: 8 }); }
    for (const c of [t, l]) if (c === 'CL=F' || c === 'GC=F') F.push(...linked(c, D, 1, low(the(c))).map((f) => ({ ...f, s: 7.5 })));
    if (t !== 'SPY' && l !== 'SPY') F.push({ lab: 'S', b: market(sp), s: 5 });
    const ex = GROUPS.find((g) => g.f === l && g.co.length > 3 && (g.fund || l === 'QQQ')); if (ex) { const O = M.order(ex.co, sp), w = O.at(-1)!, z = O[0]; if (O.length > 3) F.push({ lab: 'B', b: vl < 0 && w[1] < 0 ? `${nm(w[0])} fell furthest of the ${grp(ex.n)[2]}, ${pct(w[1])}.` : `${nm(z[0])} did best of the ${grp(ex.n)[2]}, ${ud(z[1])} ${pct(z[1])}.`, s: 6 }); }
    const day = S1(t, 'd', vt, nt, pt), r1 = sp === 'd' ? `${day}. ${nl} ${dd(vl, pl)}.` : `${nt} ${dd(vt, pt)} ${IN[sp]}. ${nl} ${dd(vl, pl)}.`, r2 = `${nt} beat ${low(nl)} by ${gap} points ${IN[sp]}.`, W = pick(F, gap >= 4 && sp !== 'd' ? (r1.length > 65 ? [r2] : [r1, r2]) : [r1], 4);
    if (sp !== 'd' && gap >= 4 && r1.length > 65) for (const w of W) if (w[0] === 'S') w[2] = `${nt} ${dd(vt, pt)}, ${low(nl)} ${dd(vl, pl)}.`;
    put(id, W);
  }
  /** The best and the last of a family: sectors, countries, the ARK funds. */
  function list(id: string, L: string[], n: (f: string) => string, what: string, sp: Sp, mine?: (f: string) => string[]) {
    const R = M.order(L, sp), a = R[0], z = R.at(-1)!; if (R.length < 4) return; const F: Fact[] = [], o: Sp = sp === 'm' ? 'q' : sp === 'w' ? 'q' : 'm', P = M.order(L, o), at = (r: [string, number]) => { const i = P.findIndex((x) => x[0] === r[0]); return i === 0 ? 'first' : i === P.length - 1 ? 'last' : i < P.length / 3 ? 'near the top' : i > (P.length * 2) / 3 ? 'near the bottom' : 'in the middle'; };
    if (sp === 'd') { const Yd = L.map((f) => [f, M.days(f).at(-2)?.[1] ?? 0] as [string, number]).sort((p, q) => q[1] - p[1]), i = Yd.findIndex((r) => r[0] === a[0]); F.push({ lab: 'T', b: `Yesterday ${n(a[0])} was ${!i ? 'first too' : i === L.length - 1 ? 'last' : i < L.length / 3 ? 'near the top too' : i > (L.length * 2) / 3 ? 'near the bottom' : 'in the middle'}.`, s: 8 }); }
    else if (P.length === R.length) F.push({ lab: 'T', b: `${o === 'm' ? 'In the last month' : 'Over 3 months'} ${at(a) === at(z) ? `both are ${at(a)}` : `${n(a[0])} is ${at(a)} and ${n(z[0])} ${at(z)}`}.`, s: 8 });
    const k = R.filter((r) => r[1] > 0).length, are = sp === 'd'; F.push({ lab: 'B', b: k === R.length ? `All ${num(k)} ${are ? 'are up' : 'rose'}.` : !k ? `All ${num(R.length)} ${are ? 'are down' : 'fell'}.` : k === 1 ? `Only ${n(a[0])} ${are ? 'is up' : 'rose'}.` : `${cap(num(k))} of the ${num(R.length)} ${are ? 'are up' : 'rose'}.`, s: 6 });
    if (mine) { const H = [a, z].map((r) => [r[0], mine(r[0]).filter(held)] as const).sort((p, q) => wsum(q[1]) - wsum(p[1]))[0]; if (H[1].length) F.push({ lab: 'Y', b: `${n(H[0])} is ${share(wsum(H[1]))} of your book${H[1].length < 4 ? `, through ${and(H[1].map(nm))}` : ''}.`, s: 9 }); }
    F.push({ lab: 'S', b: `${n(a[0])} ${was(a[1], sp)}, ${n(z[0])} ${sp === 'd' ? lvl(z[1]) : did(z[1], sp)}. ${market(sp).replace(' over the same time', '')}`, s: 7 });
    put(id, pick(F, [`${n(a[0])} ${sp === 'd' ? 'leads' : 'led'} the ${what} ${IN[sp]}, ${n(z[0])} ${sp === 'd' ? 'is' : 'came'} last.`], 4));
  }
  /** The market's fear index beside the market. */
  function vix(id: string, sp: Sp) {
    const t = '^VIX', v = M.ret(t, sp), s = M.ret('SPY', sp), z = M.at(t, D), a = M.at(t, M.from(D, sp)); if (v == null || s == null || z == null || a == null) return; const L = M.L(t).filter((r) => r[0] > months(D, -12)), h = L.reduce((p, r) => (r[1] > p[1] ? r : p)), n = M.rank.filter((x) => M.sold(x)).length, f = (x: number) => x.toFixed(1), up = v > 0;
    const A = sp === 'd' ? `The market's fear index is ${ud(v)} ${pct(v)}${K.ctx(t, v)}.` : `The market's fear index ${up ? 'rose' : 'fell'} ${pct(v)} ${IN[sp]}.`;
    put(id, [['S', A, sp === 'd' ? `Stocks went the other way: the market is ${lvl(s)}.` : `Stocks went the other way: the market ${did(s, sp)}.`], ['T', A, `It stands at ${f(z)}. The high of the year was ${f(h[1])}, on ${dm(h[0])}.`], n >= 3 && ['Y', A, `Options usually cost ${up ? 'more' : 'less'} when it ${up ? 'rises' : 'falls'}. You have sold calls on ${n} companies.`], sp !== 'd' && ['B', `The market expects ${up ? 'bigger' : 'smaller'} swings than ${sp === 'w' ? 'last week' : sp === 'm' ? 'a month ago' : sp === 'q' ? '3 months ago' : 'a year ago'}.`, `Its fear index went from ${f(a)} to ${f(z)}.`]]);
  }
  /** At its highest or its lowest close of the year. */
  function mark(id: string, t: string, R: string[], hi: boolean) {
    const H = M.hiLo(t), v = M.ret(t, 'y'), L = M.L(t).filter((r) => r[0] > months(D, -12)), e = L.reduce((p, r) => ((hi ? r[1] < p[1] : r[1] > p[1]) ? r : p), L[0]); if (v == null || !e || H.n < 200) return;
    const by = hi ? -H.hi : H.lo, n = nm(t), a = by < 0.005 ? `${n} is at its ${hi ? 'highest' : 'lowest'} close in a year.` : `${n} is within ${pct(Math.max(0.1, by))} of its ${hi ? 'highest' : 'lowest'} close in a year.`, far0 = hi ? H.lo : -H.hi, F: Fact[] = [{ lab: 'T', b: `Its ${hi ? 'low' : 'high'} was on ${dm(e[0])}. Since then it ${did(hi ? far0 : -far0, 'y')}.`, s: 9 }];
    const O = R.map((r) => [r, M.hiLo(r)] as const).filter((r) => r[1].n > 200).slice(0, 2).map(([r, h]) => `${nm(r)} is ${pct(hi ? h.hi : h.lo)} ${hi ? 'below its high' : 'above its low'}`); if (O.length) F.push({ lab: 'S', b: `${O.join(', ')}.`, s: 8 });
    F.push(...behind(t, 'y', D, IT, v), ...book(t, 'y', D), ...K.coming(t, D)); put(id, pick(F, [a], 4));
  }
  /** Many days in a row the same way. */
  function run(id: string, t: string, R: string[]) {
    const r = M.run(t), n = Math.abs(r), L = M.L(t), v = n && L.length > n ? (L.at(-1)![1] / L.at(-1 - n)![1] - 1) * 100 : null; if (v == null || n < 4) return; const from = L.at(-1 - n)![0], F: Fact[] = [], way = r > 0 ? 'rose' : 'fell', q = M.ret(t, 'q');
    const f = [['CL=F', 'Oil'], ['GC=F', 'Gold'], ['TLT', 'Long government bonds'], ...(groupOf(t)?.fund ? [[groupOf(t)!.f, `The ${sub(groupOf(t)!.n).toLowerCase()} fund`]] : [])].map(([x, m]) => [x, m, M.corr(t, x)] as const).filter((x) => x[2] >= 0.35).sort((a, b) => b[2] - a[2])[0]; if (f) { const k = M.days(f[0]).filter((x) => x[0] > from && x[1] * r > 0).length; F.push({ lab: 'B', b: `${f[1]}, which it often follows, ${way} on ${k === n ? `all ${num(n)}` : num(k)} of those days.`, s: 9 }); }
    F.push({ lab: 'T', b: `Together that's ${pct(v)}.${q != null && Math.abs(q) > 4 && q * r < 0 ? ` Over 3 months it's still ${ud(q)} ${pct(q)}.` : q != null && Math.abs(q) > Math.abs(v) * 1.35 ? ` Over 3 months it's ${ud(q)} ${pct(q)}.` : ''}`, s: 8 }); const O = R.map((x) => [x, M.chg(x, from, D)] as const).filter((x) => x[1] != null).slice(0, 2); if (O.length) F.push({ lab: 'S', b: `${O.map((x) => `${nm(x[0])} ${did(x[1]!, 'w')}`).join(' and ')} over the same days.`, s: 7 });
    F.push(...book(t, 'd', D)); put(id, pick(F, [`${nm(t)} ${way} ${num(n)} days in a row.`], 4));
  }
  /** Most of an industry the same way, or at one end of its year. The count is the finder's own. */
  function trade(id: string, w: string, T: string[], k: string) {
    const m = w.match(/^(\d+) of (\d+) (.+?) (rose|fell|are near)/), mine = T.filter(held); if (!m || !mine.length) return; const x = big(mine), [c, n] = [+m[1], +m[2]], tr = m[3], F: Fact[] = [], N = (v: number) => (v > 10 ? String(v) : num(v));
    if (k === 'tr') {
      const up = m[4] === 'rose', v = M.ret(x, 'd'), s = M.ret('SPY', 'd'); if (v == null || s == null) return; const a = `${c === n ? `All ${N(n)}` : `${cap(N(c))} of ${N(n)}`} ${tr} are ${up ? 'up' : 'down'}.`;
      F.push({ lab: 'T', b: `Your ${bare(S1(x, 'd', v)) ? S1(x, 'd', v) : ''}.`, s: 9 }, { lab: 'S', b: `The market is ${lvl(s)}.`, s: 6 }); if (mine.length > 1) F.push({ lab: 'Y', b: `You hold ${mine.length < 4 ? and(mine.map(nm)) : `${num(mine.length)} of them`}, together ${share(wsum(mine))} of your book.`, s: 8 }); put(id, pick(F, [a], 3)); return;
    }
    const hi = k === 'thi', H = T.map((t) => [t, M.hiLo(t)] as const).filter((r) => r[1].n > 200), y = M.ret(x, 'y'), a = `${cap(N(c))} of ${N(n)} ${tr} are near their ${hi ? 'high' : 'low'} of the year.`; if (!H.length || y == null) return;
    F.push({ lab: 'S', b: `${and(H.map(([t, h], i) => `${nm(t)} is ${pct(hi ? h.hi : h.lo)} ${hi ? 'below' : 'above'}${i ? '' : ' its own'}`))}.`, s: 8 }, { lab: 'T', b: `${nm(x)} ${did(y, 'y')} over the year.`, s: 6 }, ...book(x, 'y', D).map((f) => ({ ...f, b: f.b.replace(/^It's/, `${nm(x)} is`).replace(/^Your nearest sold call is/, `Your nearest sold call on ${nm(x)} is`).replace('puts on it', `puts on ${nm(x)}`) }))); put(id, pick(F, [a], 3));
  }

  // ---- reports ----
  /** What the stock did around its last report, and since. Two days, because some report before the open and some after the close. */
  const after = (t: string) => { const s = ((facts[t]?.said ?? []) as string[]).filter((d) => d < D).at(-1), L = M.L(t), i = s ? L.findIndex((r) => r[0] >= s) : -1; return !s || i < 1 || !L[i + 1] ? null : { d: s, two: (L[i + 1][1] / L[i - 1][1] - 1) * 100, now: (L.at(-1)![1] / L[i + 1][1] - 1) * 100, n: L.length - i - 2 }; };
  /** Alibaba reports in yuan. Any other company that does not report in dollars gets no amounts. */
  const cash = (t: string, v: number) => (facts[t]?.cur === 'CNY' ? `${Math.abs(v).toFixed(2)} yuan` : (facts[t]?.cur ?? 'USD') !== 'USD' ? '' : Math.abs(v) < 0.995 ? `${Math.round(Math.abs(v) * 100)} cents` : `$${Math.abs(v).toFixed(2)}`);
  const ERN = S.filter((s) => s.id.startsWith('earn:') && s.l.length > 1).map((s) => { const t = s.id.slice(5), A = s.l[0].p, E = s.l[1].p, f = facts[t]?.hist?.at(-1), sur = A.map((a, i) => ((a - E[i]) / Math.max(0.01, Math.abs(E[i]))) * 100); if (f?.sur != null && Math.abs(f.act - A.at(-1)!) < 0.02) sur[sur.length - 1] = f.sur * 100; return { t, A, E, sur }; });
  type Ern = (typeof ERN)[0]; const side = (e: Ern, i: number) => Math.sign(Math.round(e.A[i] * 100) - Math.round(e.E[i] * 100)), runOf = (e: Ern, z = 1) => { let k = 0; for (let i = e.A.length - 1; i >= 0 && side(e, i) === z; i--) k++; return k; };
  function earn(e: Ern) {
    const { t, A, E, sur } = e, id = `earn:${t}`, n = nm(t), a = A.at(-1)!, x = E.at(-1)!, last = sur.at(-1)!, eq = !side(e, A.length - 1) || Math.abs(last) < 0.5, z = eq ? 0 : Math.sign(a - x), F: Fact[] = [], r = after(t), y1 = M.ret(t, 'y'), neg = a < 0 || x < 0, k = z ? runOf(e, z) : 0; let c = 0; for (let i = A.length - 2; i >= 0 && z && side(e, i) === -z; i--) c++;
    const T = sur.slice(-k).map(Math.abs), more = k >= 3 && !neg && T.every((v, i) => !i || v > T[i - 1]), less = k >= 3 && !neg && T.every((v, i) => !i || v < T[i - 1]), $a = cash(t, a), $x = cash(t, x), was2 = (s: string) => (/^\d+ cents$/.test(s) && s !== '1 cents' ? 'were' : 'was');
    const nums = !$a ? '' : a < 0 && x < 0 ? `It lost ${$a} a share. A loss of ${$x} was expected.` : a < 0 ? `It lost ${$a} a share. A gain of ${$x} was expected.` : x < 0 ? `It earned ${$a} a share. A loss of ${$x} was expected.` : `It earned ${$a} a share. ${$x} ${was2($x)} expected.`;
    const head = eq ? `${n} earned what was expected last quarter.` : a < 0 ? `${n} lost ${a < x ? 'more' : 'less'} than expected last quarter.` : x < 0 ? `${n} made money when a loss was expected.` : `${n} ${z > 0 ? 'beat' : 'missed'} by ${pct(last)} last quarter.`;
    if ($a) F.push({ lab: 'R', b: eq ? `That was ${$a} a share.` : nums, s: 9 });
    if (k >= 3) F.push({ lab: 'T', a: neg ? `${n} did ${z > 0 ? 'better' : 'worse'} than expected ${num(k)} quarters in a row.` : `${n} has ${z > 0 ? 'beaten' : 'missed'} ${num(k)} quarters in a row.`, b: more ? 'Each time by more than the last.' : less ? 'Each time by less than the last.' : neg ? nums : `Last quarter by ${pct(last)}, the one before by ${pct(sur.at(-2)!)}.`, s: 8.5 });
    else if (c >= 2) F.push({ lab: 'T', b: `That ended a run of ${num(c)} ${z > 0 ? 'misses' : 'beats'}.`, s: 8 }); else if (A.length > 1) { const q = side(e, A.length - 2); F.push({ lab: 'T', b: q ? `The quarter before, it ${q > 0 ? 'beat' : neg ? 'did worse than expected' : 'missed'}${q === z ? ' too' : ''}.` : 'The quarter before, it earned what was expected.', s: 5 }); }
    if (r) F.push({ lab: 'B', b: `The stock ${did(r.two, 'w')} around the report on ${dm(r.d)}.${r.n >= 5 && Math.abs(r.now) > 2 ? ` Since then it ${did(r.now, 'm')}${r.now * r.two > 0 && Math.abs(r.two) > 0.8 ? ' more' : ''}.` : ''}`, s: 7 });
    if (y1 != null && Math.abs(y1) > 5) F.push({ lab: 'S', b: `The stock ${did(y1, 'y')} over the year.`, s: y1 * z < 0 ? 8 : 4 });
    const O = (groupOf(t)?.co ?? []).filter((q) => q !== t && facts[q]?.hist?.length).map((q) => [q, (facts[q].hist.at(-1).sur ?? 0) * 100] as const).filter((q) => Math.abs(q[1]) >= 0.5); if (O.length === 1 && !neg) F.push({ lab: 'S', b: `${nm(O[0][0])} ${O[0][1] > 0 ? 'beat' : 'missed'} by ${pct(O[0][1])}.`, s: 6 });
    if (M.w[t] >= 2.5) F.push(...book(t, 'q', D).filter((f) => /of your book/.test(f.b)).map((f) => ({ ...f, s: 7.5 }))); const nx = next(t, D); if (nx) F.push({ lab: 'N', b: `It reports again ${nx.sure ? 'on' : 'around'} ${dm(nx.d)}.`, s: 6 });
    put(id, pick(F, [head], 5, 5), 'stock');
  }
  const beats = ERN.filter((e) => runOf(e) >= 3 && held(e.t)).sort((a, b) => M.w[b.t] - M.w[a.t]);
  /** It keeps its own story when it is big in the book, beat by a lot, or the stock jumped or fell hard on it. The quiet ones share one. */
  const loud = (e: Ern) => M.w[e.t] >= 5 || Math.abs(e.sur.at(-1)!) >= 20 || Math.abs(after(e.t)?.two ?? 0) >= 15, quiet = beats.filter((e) => !loud(e)), share1 = quiet.length >= 3;
  if (share1) {
    const n = beats.length, a = `${cap(n > 10 ? String(n) : num(n))} of your companies beat three quarters in a row.`, dn = beats.filter((e) => (M.ret(e.t, 'y') ?? 0) < 0).length, mis = ERN.filter((e) => runOf(e, -1) >= 3).map((e) => nm(e.t));
    put('earn:all', [['Y', a, `${nm(beats[0].t)} is the biggest of them, ${share(M.w[beats[0].t])} of your book.`], ['S', a, dn > 1 ? `${cap(num(dn))} of those stocks still fell over the year.` : dn ? 'One of those stocks still fell over the year.' : 'All of those stocks rose over the year.'], ['B', a, !mis.length ? 'None of your companies missed three in a row.' : mis.length < 4 ? `Only ${and(mis)} missed three or more in a row.` : `${cap(num(mis.length))} missed three or more in a row.`]]);
  }
  for (const e of ERN) if (!share1 || !quiet.includes(e)) earn(e);
  function soon(id: string, t: string) {
    const r = M.rep[t], e = ERN.find((x) => x.t === t), mv = around(t), m = M.ret(t, 'm'); if (!r?.sure || r.d <= D) return; const a = `${nm(t)} reports on ${WD[new Date(r.d).getUTCDay()]}, ${dm(r.d)}.`, F: Fact[] = []; if (mv) F.push({ lab: 'N', b: `Its last reports moved the stock about ${pct(mv)}.`, s: 9 });
    if (e) { const k = runOf(e), l = runOf(e, -1); F.push({ lab: 'T', b: k >= 3 ? `It beat what was expected ${num(k)} quarters in a row.` : l >= 3 ? `It missed what was expected ${num(l)} quarters in a row.` : `Last quarter it ${side(e, e.A.length - 1) ? `${side(e, e.A.length - 1) > 0 ? 'beat' : 'missed'} what was expected` : 'earned what was expected'}.`, s: 8 }); }
    if (m != null) F.push({ lab: 'S', b: `The stock ${did(m, 'm')} over the past month.`, s: 6 }); F.push(...book(t, 'q', D)); put(id, pick(F, [a], 4), 'stock');
  }
  /** Open contracts of one expiry, since the first day we have (a month at most). */
  function open(id: string, t: string) {
    const o = X.open[t], d = o?.d.filter((r) => r[0] >= months(D, -1)); if (!d || d.length < 5) return; const a = d[0], z = d.at(-1)!, n = nm(t), c = (z[1] / a[1] - 1) * 100, p = (z[2] / a[2] - 1) * 100, x = mon(o.x), month = a[0] <= plus(months(D, -1), 4), IN0 = month ? 'in a month' : `since ${dm(a[0])}`, F: Fact[] = [], v = M.chg(t, a[0], D);
    const wk = (i: 1 | 2) => { const V = [0, 5, 10, 15, 20].map((q) => d.at(-1 - q)?.[i]).filter((v): v is number => v != null); let k = 0; for (let q = 1; q < V.length && V[q - 1] > V[q] * 1.002; q++) k++; return k; }, wc = wk(1), wp = wk(2), g = (v: number) => (Math.abs(v) < 1 ? 'barely changed' : v > 150 ? `are ${(v / 100 + 1).toFixed(v > 280 ? 0 : 1).replace('.0', '')} times as many` : `${v > 0 ? 'grew' : 'shrank'} ${pct(v)}`), r0 = a[1] / a[2], r1 = z[1] / z[2];
    if (wc >= 2 && wp < 2) F.push({ lab: 'T', b: `Calls have grown ${num(wc)} weeks in a row, puts haven't.`, s: 8 }); else if (wp >= 2 && wc < 2) F.push({ lab: 'T', b: `Puts have grown ${num(wp)} weeks in a row, calls haven't.`, s: 8 }); else if (wc >= 2) F.push({ lab: 'T', b: `Both have grown ${num(Math.min(wc, wp))} weeks in a row.`, s: 6 });
    F.push({ lab: 'B', b: Math.abs(r1 - r0) < 0.06 ? `There are still ${r1.toFixed(1)} calls for each put.` : `There are now ${r1.toFixed(1)} calls for each put. ${month ? 'A month ago' : `On ${dm(a[0])}`} it was ${r0.toFixed(1)}.`, s: 7 }); if (v != null) F.push({ lab: 'S', b: c > 150 ? `Puts ${g(p)}. The stock itself ${did(v, 'm')}.` : `The stock itself ${did(v, 'm')} over the same time.`, s: c > 150 ? 7.5 : 6 });
    const s = M.sold(t); if (s && s.up > 0) F.push({ lab: 'Y', b: `Your nearest sold call is ${pct(s.up)} above the price${M.puts(t).length ? ', and you hold puts on it too' : ''}.`, s: 7 }); else F.push(...book(t, 'q', D).filter((f) => f.s >= 5));
    put(id, pick(F, [c > 150 ? `${n} has ${(c / 100 + 1).toFixed(c > 280 ? 0 : 1)} times as many open ${x} calls as ${month ? 'a month ago' : `on ${dm(a[0])}`}.` : `Open ${x} calls on ${n} ${g(c)} ${IN0}. Puts ${g(p)}.`], 4), 'stock');
  }

  // ---- every story by the name it came with ----
  for (const s of S) {
    const P = s.id.split(':'), T = X.syms[s.id] ?? [], sp = P[0] as Sp;
    if (P[0] === 'earn') continue;
    if (P[0] === 'soon') soon(s.id, P[1]); else if (P[0] === 'open') open(s.id, P[1]); else if (P[0] === 'hi' || P[0] === 'lo') mark(s.id, P[1], T.slice(1), P[0] === 'hi'); else if (P[0] === 'run') run(s.id, P[1], T.slice(1));
    else if (P[0] === 'homes') { const V = homesWays(P[1], X.fr); if (V) put(s.id, V); } else if (P[0] === 'coming') { const V = comingWays(P[1], X.fr, X.cal, D); if (V) put(s.id, V); }
    else if (!'dwmqy'.includes(sp) || sp.length > 1) continue;
    else if (P[1] === 'vix') vix(s.id, sp);
    else if (P[1] === 'Countries') list(s.id, Object.keys(WORLD), (f) => WORLD[f], `${Object.keys(WORLD).length} world markets`, sp, (f) => (LAND[f] ?? '').split(' ')); else if (P[1] === 'Sectors') list(s.id, Object.keys(SECTORS), (f) => SECTORS[f], '11 sectors', sp, (f) => M.rank.filter((t) => facts[t]?.sec === SECTOR[f])); else if (P[1] === 'ARK') list(s.id, ARK, (f) => f, `${num(ARK.length)} ARK funds`, sp);
    else if (P[1] === 'things') { if (T.length > 1) pair(s.id, T[0], T[1], sp); } else if (P[1] === 'pair') pair(s.id, P[2], P[3], sp); else if (P[1] === 'land') country(s.id, P[2], sp); else if (P[1] === 'three') three(s.id, T, sp, P[2]);
    else if (P[1] === 'vs' && P.length === 4) versus(s.id, P[2], [P[3]], sp); else if (P[1] === 'vs' || P[1] === 'all') groups(s.id, P[2], sp, P[1] === 'all'); else if (P[1] === 'lead' || P[1] === 'last') place(s.id, P[2], sp, P[1] === 'lead'); else if (['tr', 'tlo', 'thi'].includes(P[1])) trade(s.id, s.w, T, P[1]);
    else if (P.length === 2) versus(s.id, P[1], T.slice(1), sp);
  }
  return out;
}
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** The one story only the new screens have: the quiet companies that beat again and again, told together. Its lines: by how much the three biggest beat, quarter by quarter. */
export function beatsTale(S: (Tale & { k: string; n: number })[], K: Speak, V: Record<string, Way[]>) {
  if (!V['earn:all']) return null; const T = S.filter((s) => s.id.startsWith('earn:') && s.l.length > 1 && s.l[0].p.slice(-3).every((a, i) => Math.round(a * 100) > Math.round(s.l[1].p.slice(-3)[i] * 100)) && s.l[1].p.slice(-3).every((e) => e >= 0.05)).map((s) => s.id.slice(5)).sort((a, b) => (K.M.w[b] ?? 0) - (K.M.w[a] ?? 0)).slice(0, 3);
  const l = T.map((t) => { const s = S.find((x) => x.id === `earn:${t}`)!; return { n: K.nm(t), p: s.l[0].p.slice(-3).map((a, i) => Math.round((a / s.l[1].p.slice(-3)[i] - 1) * 1000) / 10) }; });
  return l.length < 2 ? null : { id: 'earn:all', w: V['earn:all'][0][1], c: 'g' as const, o: 'beat by', l, k: 'earn', g: 'Earnings', n: Math.max(...S.filter((s) => s.k === 'earn').map((s) => s.n)), a: 'Earnings', v: V['earn:all'] };
}
