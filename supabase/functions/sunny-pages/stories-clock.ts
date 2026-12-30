/**
 * What Home tells by the clock (Nik, 29 December 2026: "when the market opens someone is more interested in how the market is doing").
 * Before the open: where the market points, who reports, what comes today. The first five minutes: only his account, so nothing from
 * here. Until 10:00: the open. From 12:30, the last quarter of an hour of the first half: half the day. Twenty minutes after the close:
 * how it went. In between, the same stories lie among today's others, each told again only when its words change.
 * The site and the apps choose by their own clock (lib/days.ts `phase`); this only writes the sentences, each true at this minute.
 * The next part's stories are in the package three minutes early, so nobody waits for them.
 */
import { dayOf, sum, type Acct, type Src } from './src.ts';
import { quote, type Ctx } from './blend-base.ts';
import { early, trading } from './blend-cal.ts';
import type { Voice } from './stories-words.ts';
import { coming, happened, mine, weave } from './stories-now.ts';
import { dayPath, dayPts, fundOf, G, legPaths, morning, namePath, nm, rd, rivals, SECTORS, thin, two, type Line, type Story } from './stories.ts';

export type Phase = 'pre' | 'open' | 'day' | 'mid' | 'late' | 'close';
/** `soon` what is coming up, `now` what just happened, `yest` the same the next morning */
export interface Clock { clock: Partial<Record<Phase | 'soon' | 'now' | 'yest', Story[]>>; big: Story[] }
const A: Record<Phase, string> = { pre: 'Before the open', open: 'The open', day: '', mid: 'Half the day', late: 'Near the close', close: 'The close' };
/** Between those moments the small word says what the story is about. */
const KIND: Record<string, string> = { you: 'Your account', parts: 'Your account', names: 'Your account', market: 'Markets', sectors: 'Sectors', movers: 'Your companies', up: 'Your companies', down: 'Your companies', many: 'Your companies', N1: 'Your account', N2: 'Your account', N3: 'Your companies', N4: 'Your companies', N5: 'Your companies', N6: 'Your companies', N6b: 'Your companies', N7: 'Your account', N8: 'Calls sold', N9: 'Outside your book', N10: 'Your companies', N10b: 'Your companies', N11: 'Your account', N12: 'Your account' };
/** From how much two numbers differ, in points of a percent, and from when something moved at all. */
const APART = 0.15, MOVED = 0.1, BIG = 5;
const cap = (t: string) => t.replace(/^./, (c) => c.toUpperCase()), last = (a: number[]) => a[a.length - 1], way = (v: number, by = MOVED) => (v > by ? 1 : v < -by ? -1 : 0);
const and = (L: string[]) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0]);

export function byClock(s: Src, a: Acct, x: Ctx, V: Voice | null = null): Clock {
  const { day, min } = x, none: Clock = { clock: {}, big: [] }; if (!trading(day) || min < 240) return none;
  const end = early(day) ? 780 : 960, half = (570 + end) / 2, soon = 3, P: Phase[] = [];
  if (min < 570) P.push('pre'); if (min >= 572 && min < 600) P.push('open'); if (min >= 600 - soon && min < end) P.push('day'); if (min >= half - 15 - soon && min < half) P.push('mid'); if (V && min >= end - 30 - soon && min < end - 15) P.push('late'); if (min >= end - soon && min < end + 20) P.push('close');
  const on = min >= 570 && x.sess === day, D = on ? dayOf(s, a) : null, out: Clock = { clock: {}, big: on ? big(s, x, min >= end) : [] };
  const named = (p: Phase, z: Story): Story => ({ ...z, id: `${p}:${z.id}`, k: 'clock', a: A[p] || KIND[z.id], day }), worth = (z: Story) => { const id = z.id.split(':')[1]; return !D ? 0 : id === 'parts' ? Math.max(...Object.values(D.parts).map(Math.abs)) : id === 'names' ? sum(D.names.map((n) => Math.abs(n.sh + n.cb + n.cs + n.pb + n.ps)).sort((q, r) => r - q).slice(0, 2), (v) => v) : 0; };
  for (const p of P) {
    const R = p === 'pre' ? before(s, x) : D ? session(s, a, x, D, p) : [], L = R.filter(two), Z = L.map((z) => named(p, z)).map((z) => { const v = V?.ways(z, p); return v ? { ...z, v } : z; });
    const own = V && D && p !== 'pre' ? safe(() => mine(V, p, new Set(L.map((z) => z.id)))).map((z) => ({ ...named(p, z), m: z.m })) : [], all = own.length ? weave(Z, own, worth) : Z; if (R.length || all.length) out.clock[p] = all;
  }
  if (V) {
    const add = (k: 'soon' | 'now' | 'yest', L: Story[]) => { if (L.length) out.clock[k] = L; }; if (min >= end - 15 - soon && min < end) add('soon', safe(() => coming(V))); add('now', safe(() => happened(V, false))); add('yest', safe(() => happened(V, true)));
    out.big = out.big.map((z) => { const v = V.ways(z, min >= end ? 'close' : 'day'); return v ? { ...z, v } : z; });
  }
  return out;
}
/** A new kind of story that cannot be made is left out; the others go on. */
const safe = <T,>(f: () => T[]): T[] => { try { return f(); } catch (e) { console.error('words', e); return []; } };
const line = (n: string, p: number[] | null): Line | null => (p && p.length > 1 ? { n, p } : null), ok = (L: (Line | null)[]) => L.filter((l): l is Line => !!l);
const tone = (v: number): Story['c'] => (way(v) > 0 ? 'g' : way(v) < 0 ? 'r' : 'w');

/** The session so far, and after the close how it went. */
function session(s: Src, a: Acct, x: Ctx, D: ReturnType<typeof dayOf>, ph: Phase): Story[] {
  const over = ph === 'close', out: Story[] = [], pts = (t: string) => dayPts(s, x.sess, t, 1), of = (t: string, n = nm(s, t)) => line(n, pts(t)), mv = (t: string) => { const q = quote(s, t); return q.on === x.sess ? q.d : null; };
  const add = (id: string, w: string, c: Story['c'], l: (Line | null)[], more: Partial<Story> = {}) => out.push({ id, w, c, l: ok(l), ...more });
  const q = mv('QQQ'), spy = mv('SPY'), iwm = mv('IWM'), path = dayPath(s, a);

  // his account beside the market: always the first
  if (path && D.own && q != null) {
    const me = (D.usd / D.own) * 100, d = me - q, i = way(me), j = way(q), w = over
      ? i > 0 && j < 0 ? 'You rose while QQQ fell' : i < 0 && j > 0 ? 'You fell while QQQ rose' : Math.abs(d) <= APART ? 'You did about the same as QQQ today' : i >= 0 && j >= 0 ? `You made ${d > 0 ? 'more' : 'less'} than QQQ today` : `You lost ${d > 0 ? 'less' : 'more'} than QQQ today`
      : i > 0 && j < 0 ? 'You are up while QQQ is down' : i < 0 && j > 0 ? 'You are down while QQQ is up' : Math.abs(d) <= APART ? 'You are moving with QQQ so far' : i >= 0 && j >= 0 ? `You are up ${d > 0 ? 'more' : 'less'} than QQQ` : `You are down ${d > 0 ? 'less' : 'more'} than QQQ`;
    add('you', w, tone(me), [line('You', thin(path.all.map((v) => (v / D.own!) * 100))), of('QQQ'), of('SPY'), of('IWM')]);
  }
  // half the day and the close: which parts made or lost it, and the best and the worst company, in dollars
  if (ph !== 'open') out.push(...money(s, a, D));
  // the three indexes
  if (q != null && spy != null && iwm != null) {
    const V = [q, spy, iwm], W = V.map((v) => way(v)), T = ['QQQ', 'SPY', 'small companies'], b = V.indexOf(Math.max(...V)), z = V.indexOf(Math.min(...V)), is = (i: number) => (i === 2 ? 'are' : 'is');
    const w = W.every((v) => !v) ? (over ? 'Stocks closed where they began' : 'Stocks have barely moved') : W.every((v) => v > 0) ? (over ? 'Stocks closed higher' : 'Stocks are higher') : W.every((v) => v < 0) ? (over ? 'Stocks closed lower' : 'Stocks are lower')
      : W[b] > 0 && W[z] < 0 ? (over ? `${cap(T[b])} rose while ${T[z]} fell` : `${cap(T[b])} ${is(b)} up while ${T[z]} ${is(z)} down`) : W[b] > 0 ? (over ? `${cap(T[b])} rose most, ${T[z]} barely moved` : `${cap(T[b])} ${is(b)} up most, ${T[z]} barely moved`) : over ? `${cap(T[z])} fell most, ${T[b]} barely moved` : `${cap(T[z])} ${is(z)} down most, ${T[b]} barely moved`;
    add('market', w, tone(q), [of('QQQ'), of('SPY'), of('IWM')]);
  }
  // his companies: the best and the worst, then three of a side
  const N = x.N.filter((n) => n.mv.d != null && pts(n.t)).sort((p, r) => r.mv.d! - p.mv.d!), m = (i: number) => N.at(i)!.mv.d!, name = (n: typeof N[0]) => nm(s, n.t);
  if (N.length > 3) {
    const B = N[0], Z = N.at(-1)!;
    if (m(0) >= 0.5 || m(-1) <= -0.5) add('movers', m(-1) > 0 ? (over ? `All your companies rose, ${name(B)} most` : `All your companies are up, ${name(B)} most`) : m(0) < 0 ? (over ? `All your companies fell, ${name(Z)} most` : `All your companies are down, ${name(Z)} most`) : over ? `Of your companies ${name(B)} rose most, ${name(Z)} fell most` : `Of your companies ${name(B)} is up most, ${name(Z)} down most`, m(0) < 0 ? 'r' : 'g', m(0) < 0 ? [of(Z.t), of(B.t), of('QQQ')] : [of(B.t), of(Z.t), of('QQQ')]);
  }
  // the sectors: who leads, who is last
  const S = [...SECTORS, 'IGV'].map((t) => [t, mv(t)] as const).filter((r): r is [string, number] => r[1] != null).sort((p, r) => r[1] - p[1]);
  if (S.length > 5 && S[0][1] - last(S.map((r) => r[1])) >= 0.5) { const [b] = S[0], [z] = S[S.length - 1], low = G[z][2].replace(/^./, (c) => c.toLowerCase()); add('sectors', over ? `${G[b][2]} led the day, ${low} came last` : `${G[b][2]} ${G[b][3] ? 'are' : 'is'} leading, ${low} ${G[z][3] ? 'are' : 'is'} last`, tone(S[0][1]), [of(b, G[b][0]), of(z, G[z][0]), of('SPY')]); }
  const three = (L: typeof N, up: boolean) => { if (L.length === 3) add(up ? 'up' : 'down', `${and(L.map(name))} ${over ? 'were' : 'are'} your ${up ? 'strongest' : 'weakest'}`, up ? 'g' : 'r', L.map((n) => of(n.t))); };
  if (N.length > 7) { three(N.slice(0, 3).filter((n) => n.mv.d! >= 0.5), true); three(N.slice(-3).reverse().filter((n) => n.mv.d! <= -0.5), false); }
  // how many of them, beside the market
  if (N.length > 7) {
    const up = N.filter((n) => way(n.mv.d!, 0.05) > 0).length, dn = N.filter((n) => way(n.mv.d!, 0.05) < 0).length, k = Math.max(up, dn), L = N.map((n) => pts(n.t)!), at = Math.min(...L.map((p) => p.length)), mean = Array.from({ length: at }, (_, i) => rd(L.reduce((t, p) => t + p[i], 0) / L.length)); mean[at - 1] = rd(N.reduce((t, n) => t + n.mv.d!, 0) / N.length);
    if (k >= N.length * 0.6) add('many', `${k} of your ${N.length} companies ${over ? (up > dn ? 'rose' : 'fell') : up > dn ? 'are up' : 'are down'}`, up > dn ? 'g' : 'r', [line('Your average', mean), of('QQQ'), of('SPY')]);
  }
  if (ph === 'open') out.push(...money(s, a, D).slice(0, 1));
  return out;
}

const PART = { sh: ['your shares', 'Shares'], cb: ['the calls you bought', 'Calls bought'], cs: ['the calls you sold', 'Calls sold'], pb: ['the puts you bought', 'Puts bought'], ps: ['the puts you sold', 'Puts sold'], he: ['the hedge', 'Hedge'] } as const;
/** Which part made the most and which lost the most, then the same for the companies. Lines in dollars, ending on the real sums. */
function money(s: Src, a: Acct, D: ReturnType<typeof dayOf>): Story[] {
  const out: Story[] = [], K = (p: number[]) => thin(p.map((v) => v / 1000)), L = legPaths(s, a);
  const pair = (id: string, what: string, W: { n: string; say: string; v: number; p: number[] | null }[], all: Line | null) => {
    const R = W.filter((r) => r.p && Math.abs(r.v) >= 1).sort((p, q) => q.v - p.v), b = R[0], z = R.at(-1); if (!b || !z || b === z || Math.max(Math.abs(b.v), Math.abs(z.v)) < 100) return;
    const w = b.v > 0 && z.v < 0 ? `${cap(b.say)} made the most${what}, ${z.say} lost the most` : b.v > 0 ? `Nothing lost money, ${b.say} made the most` : `Nothing made money, ${z.say} lost the most`, T = b.v > 0 ? [b, z] : [z, b];
    out.push({ id, w, c: T[0].v > 0 ? 'g' : 'r', usd: 1, o: 'today', l: ok([...T.map((r): Line => ({ n: r.n, p: K(r.p!), u: 'K' })), all]) });
  };
  if (!L) return out;
  const all: Line = { n: 'All together', p: K(L.all), u: 'K' };
  pair('parts', '', (Object.keys(PART) as (keyof typeof PART)[]).map((k) => ({ n: PART[k][1], say: PART[k][0], v: D.parts[k], p: L[k] })), all);
  pair('names', ' money', D.names.map((n) => ({ n: nm(s, n.t), say: nm(s, n.t), v: n.sh + n.cb + n.cs + n.pb + n.ps, p: namePath(s, a, n) })), all);
  return out;
}

/** One of his companies more than 5% away: it may come at any time after 9:35, and again only at 10%, 15%, 20%. */
function big(s: Src, x: Ctx, over: boolean): Story[] {
  const of = (t: string, n = nm(s, t)) => line(n, dayPts(s, x.sess, t, 1));
  return x.N.filter((n) => n.mv.d != null && Math.abs(n.mv.d) >= BIG).sort((p, q) => Math.abs(q.mv.d!) - Math.abs(p.mv.d!)).map((n): Story => {
    const d = n.mv.d!, k = Math.floor(Math.abs(d) / BIG), f = fundOf(s, n.t); return { id: `big:${n.t}`, co: n.t, k: 'big', n: k * Math.sign(d), day: x.sess, a: 'Big move', w: `${nm(s, n.t)} ${over ? (d > 0 ? 'rose' : 'fell') : d > 0 ? 'is up' : 'is down'} more than ${k * BIG}%${over ? ' today' : ''}`, c: d > 0 ? 'g' : 'r', l: ok([of(n.t), f ? of(f, G[f][0]) : null, ...rivals(s, n.t).map((r) => of(r)), of('QQQ')]).slice(0, 4) };
  }).filter(two);
}

const NEWS: Record<string, [one: string, many?: 1]> = { jobs: ['The jobs report is'], rates: ['The Fed decides'], inflation: ['New inflation numbers come', 1], pce: ['New inflation numbers come', 1], retail: ['New numbers from the shops come', 1], gdp: ['New growth numbers come', 1], producer: ['New producer prices come', 1] };
/** Before the bell: where it points, who reports today, what is planned today, the world overnight, oil and gold. */
function before(s: Src, x: Ctx): Story[] {
  const out: Story[] = [], m = (t: string, n: string) => line(n, morning(s, x.day, t)), e = (l: Line | null) => (l ? last(l.p) : 0), F = [m('NQ=F', 'QQQ futures'), m('ES=F', 'SPY'), m('RTY=F', 'IWM')], f = e(F[0]);
  if (F[0]) out.push({ id: 'points', w: Math.abs(f) < MOVED ? 'The market points to a flat open' : `The market points ${Math.abs(f) < 0.5 ? 'a little ' : ''}${f > 0 ? 'higher' : 'lower'} this morning`, c: tone(f), l: ok(F) });
  // who reports today, of his companies
  const E = s.earnings.filter((r) => r.d === x.day && x.by.has(r.t)), T = [...new Set(E.map((r) => r.t))], when = (t: string) => { const w = E.find((r) => r.t === t)?.when; return w === 'bmo' ? ' this morning' : w === 'amc' ? ' tonight' : ' today'; };
  if (T.length) { const L = T.slice(0, 4).map((t) => line(nm(s, t), dayPts(s, x.sess, t, 1))); out.push({ id: 'reports', w: T.length === 1 ? `${nm(s, T[0])} reports${when(T[0])}` : T.length < 4 ? `${and(T.map((t) => nm(s, t)))} report today` : `${T.length} of your companies report today`, c: 'y', o: 'the day before', l: ok([...L, ...(L.length < 3 ? [line('QQQ', dayPts(s, x.sess, 'QQQ', 1))] : [])]) }); }
  // what is planned today, until its minute
  for (const v of (s.macro as any[]).filter((r) => r.d === x.day && r.t && NEWS[r.cat])) { const [h, q] = v.t.split(':').map(Number), at = h * 60 + q; if (x.min < at) out.push({ id: `plan:${v.cat}`, w: `${NEWS[v.cat][0]} at ${((h + 11) % 12) + 1}${q ? `:${String(q).padStart(2, '0')}` : ''}${h >= 12 ? ' PM' : ''}`, c: 'y', l: ok(F), till: new Date(Date.parse(s.now) + (at - x.min) * 60000).toISOString() }); }
  // the world while he slept
  const J = m('^N225', 'Japan'), H = m('^HSI', 'Hong Kong'), U = m('^GDAXI', 'Germany'), K = m('^FTSE', 'UK'), j = way(e(J)), u = way(e(U));
  if (J && U) out.push({ id: 'world', w: j && u ? (j === u ? `Asia and Europe both ${j > 0 ? 'rose' : 'fell'} overnight` : `Asia ${j > 0 ? 'rose' : 'fell'} while Europe is ${u > 0 ? 'higher' : 'lower'}`) : j ? `Asia ${j > 0 ? 'rose' : 'fell'}, Europe is flat` : u ? `Europe is ${u > 0 ? 'higher' : 'lower'}, Asia was flat` : 'Asia and Europe barely moved', c: tone(e(J)), l: ok([J, U, H, K]) });
  const O = m('CL=F', 'Oil'), Au = m('GC=F', 'Gold'), o = way(e(O), 0.3), g = way(e(Au), 0.3);
  if (O && Au && (o || g)) out.push({ id: 'oil', w: o === g ? `Oil and gold both ${o > 0 ? 'rose' : 'fell'} overnight` : o ? `Oil ${o > 0 ? 'rose' : 'fell'} overnight, gold ${g ? (g > 0 ? 'rose' : 'fell') : 'barely moved'}` : `Gold ${g > 0 ? 'rose' : 'fell'} overnight, oil barely moved`, c: tone(e(O)), l: ok([O, Au, m('DX-Y.NYB', 'Dollar')]) });
  return out;
}
