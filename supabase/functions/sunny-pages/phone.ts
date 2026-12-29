/**
 * The phone's Home under the big chart: the answer in every row, and the page behind each one (design files "Phone Home" and
 * "Phone Row Pages"). It says what the web's parts say, from the same sums, only shorter and already in the phone's shape, so
 * the phone downloads a few kilobytes and works nothing out. Like `blend` it holds every version of the day that is true now.
 */
import { dayOf, money, monthOf, nameOf, sum, weekOf, type Build } from './src.ts';
import { clock, early, holiday, md, nextDay, plus, trading, wd, wdl, wmd, type Mo } from './blend-cal.ts';
import { and, closeOn, closes, context, few, pc, plans, quote, r1, r4, weekMove, words, type Basis, type Ctx, type Name } from './blend-base.ts';
import { averages, basis, canBuy, canSell, movers, setup, three } from './blend-book.ts';
import { economy, inflation, reports, world } from './blend-world.ts';
import { now } from './blend-now.ts';
import { steps } from './steps.ts';
import { dollars } from './steps-rules.ts';
import { stories } from './stories.ts';
import { paths } from './stories-who.ts';

const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
const flat = (v: number) => Math.abs(v) < 0.05;
const tone = (v: number) => (flat(v) ? 0 : v > 0 ? 1 : -1);
/** "today", "tomorrow", "Friday", "Wed, Jan 13". */
const day = (x: Ctx, d: string) => (d === x.day ? 'today' : d === plus(x.day, 1) ? 'tomorrow' : d < plus(x.day, 7) ? wdl(d) : wmd(d));
const on = (w: string) => (w === 'today' || w === 'tomorrow' ? w : `on ${w}`);

/** The one card: only when something needs him. A step first, then a company that fell enough to buy, then one that rose enough to sell calls. */
function need(x: Ctx, mo: Mo) {
  const k = basis(x, mo), when = k === 'w' ? 'this week' : k === 'p' ? 'before the open' : words(x, 'd').on, up = Object.entries(steps(x.s, x.a, x.N.map((n) => ({ t: n.t, price: Number(n.c.price), iv: n.c.ivUsual ?? n.c.iv ?? null })))).flatMap(([t, L]) => L.filter((r) => r.awake).map((r) => ({ t, r })));
  if (up.length) { const T = [...new Set(up.map((q) => nameOf(x.s, q.t)))]; const r = up[0].r, at = r.state === 'past' ? r.sets[0].k : Math.max(...r.steps.filter((q) => q.st === 'reached').map((q) => q.p)), new_ = r.was != null && r.was <= at, who = (one: string, more: string) => (T.length > 1 ? `${T[0]} ${more}` : one); return { t: `${few(T, 2)} passed a step`, s: new_ ? `${who('C', 'c')}losed above ${dollars(at)} today` : r.in.px > at ? `${who('A', 'is a')}bove ${dollars(at)} now` : r.say, c: 'y', to: up[0].t }; }
  const pick = (f: (n: Name, k: Basis) => boolean, z: number) => x.N.filter((n) => f(n, k)).sort((p, q) => (q.mv[k]! - p.mv[k]!) * z)[0], b = pick(canBuy, -1), s = pick(canSell, 1);
  if (b) return { t: `${b.nm} is down ${pc(Math.abs(b.mv[k]!), false)}`, s: `Down enough to buy, ${when}`, c: 'r', to: b.t };
  if (s) return { t: `${s.nm} is up ${pc(s.mv[k]!, false)}`, s: `Up enough to sell calls, ${when}`, c: 'g', to: s.t };
  return null;
}

/** Right now: the day so far as a line of moments, the ones still to come under it. */
function rightNow(x: Ctx) {
  const n = now(x); if (!n) return null;
  const d = dayOf(x.s, x.a), q = quote(x.s, 'QQQ').d, v = d.pct != null && q != null ? r1(d.pct) - r1(q) : null, by = new Map(x.N.map((c) => [c.nm, c])), t12 = (m: number) => clock(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`).replace(/ [AP]M/, '');
  const drive = n.C.find((c: any) => c.k === 'drive'), past = n.P.filter((p) => !p.f).map((p) => { const c = [...by.values()].find((c) => p.a.startsWith(`${c.nm} `)), m = c?.mv.d, o = c ? d.names.find((r) => r.t === c.t) : null, h = o && m != null ? ([['your puts', o.pb], ['its calls', o.cs]] as [string, number][]).filter((r) => r[1] * m < 0 && Math.abs(r[1]) >= Math.abs(o.sh) * 0.15).sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]))[0] : null;
    const why = !c || m == null ? '' : canSell(c, 'd') ? ', up enough to sell calls' : canBuy(c, 'd') ? ', down enough to buy' : h ? (m < 0 ? `, ${h[0]} gave back ${money(Math.abs(h[1]))}` : `, ${h[0]} cost ${money(Math.abs(h[1]))}`) : ''; return { h: t12(p.m), t: p.a, d: m == null ? '' : `${pc(m)} now${why}`, c: m == null ? 0 : tone(m), k: 0 }; });
  const soon = n.P.filter((p) => p.f).map((p) => ({ h: t12(p.m), t: p.a, d: 'Still to come', c: 0, k: 2 })), next = n.C.find((c: any) => c.k === 'next'), after = next?.w0 != null ? `${next.v}: ${next.s}`.replace(/^(.+?): (Reports .+)$/, '$1 r$2').replace(/ rReports/, ' reports') : '';
  return { v: d.usd, l: v == null || flat(v) ? 'today, about the same as QQQ' : `today, ${v > 0 ? 'better than' : 'behind'} QQQ`, say: drive ? (x.N.some((c) => c.nm === drive.v) ? `${drive.v} is most of today’s ${drive.z < 0 ? 'fall' : 'rise'}` : `${drive.v} made most of the difference`) : 'Nothing has moved much yet', brief: drive ? `Mostly ${String(drive.v).replace(/^The /, 'the ')}` : 'Nothing much yet',
    T: [...(past.length ? past : [{ h: '9:30', t: 'The open', d: drive ? drive.s.replace(/^It is/, `${drive.v} is`) : 'Nothing of yours moved more than 5% yet', c: 0, k: 0 }]), { h: '', t: 'Now', d: drive && past.length ? drive.s.replace(/^It is/, `${drive.v} is`) : '', c: 0, k: 1 }, ...soon, { h: n.end === 780 ? '1:00' : '4:00', t: n.end === 780 ? 'The early close' : 'The close', d: after, c: 0, k: 2 }] };
}

/** The boxes: each as big as its share, laid out in the phone's frame (362 wide, 430 high) by the usual "squarified" rule. A wide box counts as better than a tall one: a name has to fit in it. */
function boxes(W: number[], w: number, h: number) {
  const all = sum(W, (v) => v), A = W.map((v) => (v / all) * w * h), out: number[][] = []; let x = 0, y = 0, cw = w, ch = h, i = 0;
  const worst = (r: number[], s: number, row: boolean) => { const t = sum(r, (v) => v), d = t / s; return Math.max(...r.map((v) => { const l = v / d, bw = row ? l : d, bh = row ? d : l; return Math.max(bw / bh, (bh / bw) * 2.2); })); };
  while (i < A.length) {
    const s = Math.min(cw, ch), r = [A[i]]; let j = i + 1; while (j < A.length && worst([...r, A[j]], s, cw <= ch) <= worst(r, s, cw <= ch)) r.push(A[j++]);
    const t = sum(r, (v) => v), d = t / s; let p = 0;
    for (const v of r) { const l = v / d; out.push(cw <= ch ? [x + p, y, l, d] : [x, y + p, d, l]); p += l; }
    if (cw <= ch) { y += d; ch -= d; } else { x += d; cw -= d; } i = j;
  }
  return out.map((q) => q.map(r1));
}
function book(x: Ctx, mo: Mo) {
  const k = basis(x, mo), U = x.U.filter((u) => u.kind !== 'calls' && u.w > 0), big = U.filter((u) => u.w >= 1.6), rest = U.filter((u) => u.w < 1.6), D = big.map((u) => ({ n: u.nm, w: u.w, m: u.mv[k], tk: u.tk }));
  if (rest.length === 1) D.push({ n: rest[0].nm, w: rest[0].w, m: rest[0].mv[k], tk: rest[0].tk });
  else if (rest.length) { const w = sum(rest, (u) => u.w); D.push({ n: `${rest.length} more`, w, m: w ? sum(rest, (u) => u.w * (u.mv[k] ?? 0)) / w : null, tk: rest.flatMap((u) => u.tk) }); }
  const W = D.map((b) => Math.max(b.w, 5)), B = boxes(W, 362, 430);
  const line = (b: (typeof D)[number]) => { const L = b.tk.map((t) => x.by.get(t)!).filter(Boolean), nm = L.map((n) => n.nm), z = (b.m ?? 0) < 0 ? -1 : 1, top = [...L].sort((p, q) => (q.w * (q.mv[k] ?? 0) - p.w * (p.mv[k] ?? 0)) * z)[0]; return L.length === 1 ? 'On its own.' : `${few(nm, 6)}.${top && !flat(b.m ?? 0) && (top.mv[k] ?? 0) * z > 0 ? ` ${top.nm} is most of it.` : ''}`; };
  const bets = setup(x).find((q: any) => q.id === 'bets') as any, he = setup(x).find((q: any) => q.id === 'hedge') as any, f = Number(bets?.h ?? 0), n = x.N.length, h = Number.isFinite(f) && f > 0 ? String(+f.toFixed(1)) : '', P = x.N.filter((q) => q.sh > 0), put = P.filter((q) => q.H.some((r) => r.kind === 'put' && r.qty > 0)).length;
  return { h, l: `is how your ${n} ${n === 1 ? 'company' : 'companies'} really act`, say: h ? `${n} companies act like ${h} bets` : `${n} companies`, on: k === 'p' ? 'before the open' : k === 'w' ? 'this week' : words(x, 'd').on,
    B: D.map((b, i) => ({ n: b.n, w: r1(b.w), m: b.m == null ? null : r4(b.m), s: line(b), r: B[i] })), R: [...(he ? [{ a: 'Hedge', b: `${he.h} delta${he.nm ? `, ${he.F?.[0]?.v ?? ''} ${he.st?.replace(/^Short /, '') ?? ''} short`.replace(/ +/g, ' ') : ''}` }] : []), { a: 'Protected by puts', b: `${put} of ${P.length}` }] };
}

function moved(x: Ctx, mo: Mo) {
  const k = basis(x, mo), L = x.N.filter((n) => n.mv[k] != null), up = L.filter((n) => tone(n.mv[k]!) > 0).length, dn = L.filter((n) => tone(n.mv[k]!) < 0).length, fl = L.length - up - dn, w = k === 'w' ? ' this week' : k === 'p' ? ' before the open' : words(x, 'd').on === 'today' ? '' : ` ${words(x, 'd').on}`;
  const G = movers(x, mo) as any[], R = [...(G[0]?.R ?? []).filter((r: any) => r.v > 0).sort((p: any, q: any) => q.v - p.v), ...(G[1]?.R ?? []).filter((r: any) => r.v < 0).sort((p: any, q: any) => q.v - p.v)].map((r: any) => { const m = String(r.d).match(/^\{[^}]*\}/)?.[0]; return { n: r.nm, v: r.v, t: `${String(r.tag).replace(/^(Below|Above) range$/, (_: string, q: string) => `Delta ${q.toLowerCase()} your range`)}${/[.!?]$/.test(r.tag) ? '' : '.'}${m ? ` ${m} for you.` : ''}` }; });
  const T = three(x, mo).slice(0, 2).map((q: any) => ({ k: q.n, a: q.l, b: q.s, tk: q.t, ...(q.d ? { d: 1 } : {}) })), a = R[0], z = R[R.length - 1], v = (r: any) => `${r.n} ${pc(r.v)}`;
  return { up, dn, fl, l: `${dn} down${fl ? `, ${fl} flat` : ''}${w}`, say: a && z && a !== z ? `${v(a)}, ${v(z)}` : a ? v(a) : 'Nothing moved much', M: R, wt: mo === 'pre' ? 'Worth a thought at the open' : mo === 'open' ? 'Worth a thought' : mo === 'post' ? 'What you did today' : 'What you did this week', W: T };
}

const LAND: Record<string, string> = { Nikkei: 'Japan', 'Hang Seng': 'Hong Kong', Shanghai: 'China', Kospi: 'Korea', 'Nifty 50': 'India', DAX: 'Germany', 'FTSE 100': 'UK', 'CAC 40': 'France', 'Stoxx 50': 'Euro area' };
function markets(x: Ctx, mo: Mo, rest: number[] | null) {
  const s = x.s, W = mo === 'weekend', w = world(x, mo) as any, K = w.MKC as any[], IX: [string, string][] = [['IWM', 'IWM, small'], ['SPY', 'SPY'], ['QQQ', 'QQQ']], of = (n: string) => K.find((c) => c.n === n)?.v as number | undefined, me = K.find((c) => c.n === 'Your book')?.v as number | undefined;
  const thin = (L: number[]) => { const k = Math.max(1, Math.ceil(L.length / 80)); return L.filter((_, i) => i % k === 0 || i === L.length - 1).map((v) => Math.round(v * 1000) / 1000); };
  const way = (t: string): number[] => { if (W) { const L = closes(s, t).filter((c) => c[0] > x.base && c[0] <= x.sess).map((c) => c[1]), b = closeOn(closes(s, t), x.base); return b ? [0, ...L.map((p) => (p / b - 1) * 100)] : []; } const q = s.tape[t]; return mo !== 'pre' && q?.prev && q.day.length > 2 ? q.day.map((p) => (p / q.prev! - 1) * 100) : []; };
  const L = IX.flatMap(([t, n]) => { const v = of(t); if (v == null) return []; const p = thin(way(t)); if (p.length) { p[0] = W ? 0 : p[0]; p[p.length - 1] = v; } return [{ n, v: r4(v), p: p.length > 1 ? p : [0, v] }]; });
  if (me != null) { const p = rest && rest.length > 2 ? thin(rest) : [0, me]; p[p.length - 1] = me; L.push({ n: 'You', v: r4(me), p }); }
  const O = L.filter((l) => l.n !== 'You').map((l) => l.v), b = me == null ? 0 : O.filter((v) => r1(me) > r1(v)).length, than = me == null || !O.length ? '' : b === O.length ? ', better than all three' : b === 0 ? ', behind all three' : `, better than ${b === 1 ? 'one' : 'two'} of the three`, wh = mo === 'pre' ? 'before the open' : W ? 'this week' : words(x, 'd').on;
  // "Down a little, small companies most"
  const big = ((of('SPY') ?? 0) + (of('QQQ') ?? 0)) / 2, sm = of('IWM') ?? 0, sz = Math.abs(big) < (W ? 1 : 0.5) ? ' a little' : Math.abs(big) >= (W ? 3 : 1.5) ? ' a lot' : '', dir = Math.abs(big) < 0.1 ? 'About flat' : `${big > 0 ? 'Up' : 'Down'}${sz}`, tail = big * sm > 0 && Math.abs(sm) > Math.abs(big) + 0.15 ? ', small companies most' : big * sm < 0 && Math.abs(sm) >= 0.1 ? `, small companies ${sm > 0 ? 'up' : 'down'}` : '';
  const say = mo === 'pre' ? `US futures are ${Math.abs(big) < 0.1 ? 'about flat' : big > 0 ? 'higher' : 'lower'}` : mo === 'post' ? (Math.abs(big) < 0.1 ? 'Closed about flat' : `Closed${sz === ' a little' ? ' a little' : ''} ${big > 0 ? 'higher' : 'lower'}${tail}`) : W ? `${dir} this week` : dir + tail;
  const mv = (t: string) => (W ? weekMove(x, t) : quote(s, t).d), num = (n: string, t: string, f?: (v: number) => string) => { const q = quote(s, t), m = mv(t); return f ? (q.px == null ? null : { n, v: f(q.px), z: 0 }) : m == null ? null : { n, v: pc(m), z: n === 'Dollar' ? 0 : tone(m) }; };
  const OV = w.OV as any[], G = OV.filter((g) => g.t !== 'Also moving').map((g) => ({ t: `${g.t}${g.s ? `, ${String(g.s).replace(/^ \/ (the )?/, (_: string, q: string) => (q ? 'this ' : ''))}` : ''}`, R: g.R.map((r: any) => ({ n: LAND[r.n] ?? r.n, v: r.d, z: r.z })) })), two = OV.find((g) => g.t === 'Also moving')?.R.find((r: any) => r.n === '2-year rate');
  const E = [num('VIX', '^VIX', (v) => v.toFixed(1)), num('10-year rate', '^TNX', (v) => `${v.toFixed(2)}%`), two ? { n: '2-year rate', v: two.v, z: 0 } : null, num('Dollar', 'DX-Y.NYB'), num('Oil', 'CL=F'), num('Gold', 'GC=F'), num('Copper', 'HG=F'), num('Euro', 'EURUSD=X'), num('Bitcoin', 'BTC-USD')].filter(Boolean) as { n: string; v: string; z: number }[];
  if (E.length % 2 && two) E.splice(E.findIndex((e) => e.n === '2-year rate'), 1);
  return { v: me ?? of('QQQ') ?? null, l: `${me == null ? 'QQQ' : 'you'} ${wh}${than}`, say, L, a: W ? 'Mon' : mo === 'pre' ? 'Last close' : '9:30', b: W ? wd(x.sess) : mo === 'open' ? 'now' : mo === 'pre' ? 'now' : early(x.sess) ? '1:00' : '4:00', G: [...G, { t: W ? 'Everything else, this week' : 'Everything else', R: E }] };
}

function econ(x: Ctx) {
  const I = inflation(x) as any, B = (economy(x)?.B ?? []) as any[], cpi = plans(x.s).find((m) => m.cat === 'inflation' && m.d >= x.day && !(m.d === x.day && m.t && +m.t.slice(0, 2) * 60 + +m.t.slice(3, 5) <= x.min));
  if (!I) return null;
  const C = [...I.I].map((r: any) => ({ n: r.n === 'Energy' ? 'All energy' : r.n, v: r4(r.v) })).sort((p, q) => q.v - p.v);
  return { v: I.v, l: `${String(I.v).startsWith('−') ? 'lower' : 'higher'} prices than a year ago`, say: `Prices are up ${I.v} from a year ago`, brief: `Prices up ${I.v} in a year`, C, B: B.map((b) => ({ n: b.n, s: b.s, v: b.v })), next: cpi ? `Next inflation number: ${wmd(cpi.d)}, ${clock(cpi.t)}.` : '' };
}

const EV: Record<string, string> = { inflation: 'Inflation', jobs: 'Jobs report', rates: 'The Fed decides' };
/** How far a company usually moves on its earnings: the last reports we know the day of. Before the open or after the close is not kept for old ones, so it is the bigger move of that day and the next. */
function usual(x: Ctx, t: string): number | null {
  const L = closes(x.s, t), D = ((x.s.facts[t]?.said ?? []) as string[]), at = new Map(L.map((c, i) => [c[0], i])), M = D.flatMap((d) => { const i = at.get(d); if (!i || i + 1 >= L.length) return []; const a = Math.abs(L[i][1] / L[i - 1][1] - 1), b = Math.abs(L[i + 1][1] / L[i][1] - 1); return [Math.max(a, b) * 100]; });
  return M.length >= 3 ? r1(sum(M, (v) => v) / M.length) : null;
}
/** One calendar: earnings, releases and days the market is closed, the next five days that have something. */
function next(x: Ctx, mo: Mo) {
  const from = mo === 'post' ? plus(x.lday, 1) : x.day, by = new Map<string, { n: string; h: string; r?: number; c?: string; k: string }[]>(), put = (d: string, e: { n: string; h: string; r?: number; c?: string; k: string }) => by.set(d, [...(by.get(d) ?? []), e]);
  for (const m of plans(x.s)) { if (m.d < from || (m.d === x.day && m.t && +m.t.slice(0, 2) * 60 + +m.t.slice(3, 5) <= x.min)) continue; put(m.d, { n: EV[m.cat] ?? m.name, h: [m.t ? clock(m.t) : '', m.fc ? `${m.fc} expected` : ''].filter(Boolean).join(', '), k: 'r' }); }
  for (let i = 0, d = from; i < 24; i++, d = plus(d, 1)) { const h = holiday(d); if (h) put(d, { n: 'Markets closed', h, k: 'h' }); else if (early(d) && trading(d)) put(d, { n: 'Markets close early', h: '1:00 PM', k: 'h' }); }
  for (const r of reports(x)) { const n = x.by.get(r.t)!, u = usual(x, r.t), c = -sum(n.H.filter((h) => h.leg === 'calls_sold'), (h) => h.qty); put(r.d, { n: n.nm, h: `${r.when === 'amc' ? 'After the close' : r.when === 'bmo' ? 'Before the open' : 'Earnings'}${r.est ? ', day not confirmed' : ''}`, k: 'e', ...(u ? { r: u, c: c ? `${c} ${c === 1 ? 'call' : 'calls'} sold.` : 'No calls sold.' } : {}) }); }
  const D = [...by.keys()].sort().slice(0, 6).map((d) => ({ w: wd(d), d: String(+d.slice(8, 10)), m: md(d).split(' ')[0], t: d === x.day, E: by.get(d)!.sort((p, q) => (p.k < q.k ? 1 : p.k > q.k ? -1 : 0)) }));
  const k0 = [...by.keys()].sort()[0]; if (!k0) return { h: '', l: '', say: 'Nothing planned', brief: '', D: [] };
  const e = by.get(k0)!, r0 = e.filter((q) => q.k === 'e'), wh = day(x, k0), one = r0.length ? `${few(r0.map((q) => q.n), 2)} ${r0.length > 1 ? 'report' : 'reports'}` : e[0].k === 'h' ? (e[0].n === 'Markets closed' ? 'Markets are closed' : e[0].n) : e[0].n, first = reports(x)[0];
  return { h: cap(wh), l: `${one === 'Markets are closed' ? `markets are closed, ${e[0].h}` : r0.length ? `${one}${r0[0].h.startsWith('After') ? ' after the close' : r0[0].h.startsWith('Before') ? ' before the open' : ''}` : `${one}${e[0].h ? `, ${e[0].h}` : ''}`}.${!r0.length && first ? ` ${x.by.get(first.t)!.nm} is the first of yours to report, ${wmd(first.d)}.` : ''}`, say: `${one} ${on(wh)}`, brief: r0.length > 1 ? `${r0.length} companies report ${on(wh)}` : one, D };
}

// `brief` is the same answer said shorter, for a gray line on Home that has no second fact to leave out (D12)
export const phone: Build = (s, a) => {
  const x = context(s, a); if (!x) return { none: true };
  const M: Mo[] = x.mo === 'post' && !trading(plus(x.lday, 1)) ? ['post', 'weekend'] : [x.mo], sess = x.sess, m0 = `${sess.slice(0, 7)}-01`;
  // this month: what was realized, and the rest of what the month made, which is still open
  const lastIn = s.legDays.filter((l) => x.books.includes(l[0])).reduce((d, l) => (l[1] > d ? l[1] : d), ''), real = Math.round(sum(s.legDays.filter((l) => x.books.includes(l[0]) && l[1] >= m0 && l[1] <= sess), (l) => l[9]) + sum(s.trades.filter((t) => x.books.includes(t.book_id) && t.day > lastIn && t.day >= m0 && t.day <= sess), (t) => t.realized ?? 0));
  const made = monthOf(s, a).usd, A = s.accountDays.filter((d) => x.books.includes(d.book_id) && d.day >= m0 && d.day <= sess), it = Math.round(-sum(A, (d) => d.interest)), fe = Math.round(-sum(A, (d) => d.fees)), lent = Math.round(sum(x.books, (b) => Math.max(0, -(s.accountDays.filter((d) => d.book_id === b).at(-1)?.cash ?? 0))));
  const mon = sess.slice(0, 7) === x.day.slice(0, 7) ? 'this month' : `in ${new Date(`${sess}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' })}`;
  const cash = { v: made, l: `${made < 0 ? '' : 'made '}${mon}, realized and unrealized`, r: real, u: made - real, C: [['Interest', it], ['Fees', fe], ['Total', it + fe]], b: lent, say: `${money(real)} realized, ${money(made - real)} unrealized` };
  const RC = averages(x), St = stories(s, a), way = St ? paths(s, a, St.x) as Record<string, number[]> : null, ways = (mo: Mo) => way?.[mo === 'pre' || mo === 'weekend' ? mo : 'day'] ?? null;
  return {
    at: s.now, mo: x.mo, RC: { on: RC.on, P: RC.P.map((p) => ({ t: p.t, n: p.n, a: p.a, y: p.y })) }, money: cash, econ: econ(x),
    V: Object.fromEntries(M.map((m) => [m, { need: need(x, m), ...(m === 'open' ? { now: rightNow(x) } : {}), book: book(x, m), movers: moved(x, m), markets: markets(x, m, ways(m)), next: next(x, m) }])),
  };
};
