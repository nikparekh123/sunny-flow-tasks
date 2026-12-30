// What a Sundial card says, worked out once for every look (from the design's sundial-cards.js). The numbers come from
// the page's package, his views and fair values from ViewsStore. Notes are only notes: nothing here can place an order.
import { num, pct1, price, strike, usd } from '../lib/fmt';
import { mine, type Mine, type Ranges } from './ViewsStore';
import type { StepsData } from './StepsDraw';
import type { Made } from './Moved';

/** One option of a position: [1 = put, how many (sold is negative), strike, its last day, its own volatility, price now, price then]. */
export type Leg = [number, number, number, string, number, number | null, number];
export interface Pos { t: string; nm: string; px: number; mv: number; sh: number; avg: number | null; up: number | null; upD: number | null; cs: number; ph: number; cb: number; csG: [number, number] | null; phG: [number, number] | null; cbG: [number, number] | null; prot: number | null; d: number; bad: boolean; eD: number | null; iv: number; ivU: number | null; ivX: number | null; fall: number | null; hb: number | null; el: [string, string, string] | null; rk: number; legs: Leg[]; /** the analysts' average price target */ tg?: number | null }
export interface HedgeD { z: 'on' | 'drift' | 'start' | 'close'; tk: string; long: string; f: string; k: string; gone: number; stay?: 1; R: [string, string, string][]; book: number[]; made: number[]; /** the hedge as a card, null while nothing is held */ card?: HedgeC | null }
/** Plain numbers for the hedge's card. o = its calls or puts (k: c, p or b for both), g = their gain in percent and dollars. cov = how much of `loss` it gives back at a fall of 10%. sum = all of it since the day it went on. */
export interface HedgeC { px: number; mv: number; sh: number; avg: number; up: number | null; upD: number | null; o: { n: number; k: 'c' | 'p' | 'b'; lo: number; hi: number; ex: string; more?: 1; g: [number, number] | null } | null; day: number; d: number; f10: number; f20: number; r10: number; cov: number | null; loss: number | null; since: string | null; sum: number | null }
export interface Bet { id: string; /** what the bet is called */ n?: string; now: number; was: number; ms: [string, number][] }
export interface Split { v: (number | null)[]; tot: number; ps?: 1; /** what each company made in the first four */ by?: Made[] }
export interface Data { /** where shares are added on the way up, by company, one row for each account */ steps?: StepsData; sess: string; count: number; read: string; marks: [string, string, string][]; legs: { d: Split; w: Split; m: Split }; names: Pos[]; bets: Bet[]; corr: [number | null, number | null]; /** real bets: now, and the session before */ score?: [number | null, number | null]; shares: number; calls: string[]; metrics: [string, string, string][]; hedge: HedgeD | null; views: Record<string, Mine>; rg: Ranges; notes: { id: string; b: string; t: string; x: string }[]; book: Record<string, string> }

export const VW: [number, string, string, string][] = [[2, 'Extremely bullish', '▲▲', 'g'], [1, 'Bullish', '▲', 'g'], [0, 'Neutral', '', ''], [-1, 'Bearish', '▼', 'r'], [-2, 'Extremely bearish', '▼▼', 'r']];
export const C: Record<string, string> = { ink: '#E4E5E8', ink2: '#AEB1B8', mu: '#8B8E95', gT: '#8CB29B', rT: '#D0868A', g: '#00ECA0', r: '#FF3D52', y: '#FFF000' };
const k = (v: number) => usd(v, true), sg = (v: number, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? '' : v < 0 ? '\u2212' : '+') + Math.abs(v).toFixed(d) + '%';
export const nf = (v: number) => num(v);

/** The delta his view keeps, rounded to tens, and how far today's delta is outside it. Null without a view or without shares. */
export function gap(n: Pos, m: Mine, rg: Ranges) {
  const w = m.v == null || !n.sh ? null : rg[String(m.v)]; if (!w) return null;
  const t = (v: number) => Math.round(v / 10) * 10, lo = (n.sh * w[0]) / 100, hi = (n.sh * w[1]) / 100, off = t(n.d > hi ? n.d - hi : n.d < lo ? n.d - lo : 0);
  return { have: Math.round((n.d / n.sh) * 100), want: w, lo: t(lo), hi: t(hi), off, ok: !off, usd: Math.abs(off) * n.px };
}
/** The three furthest from what he wants to keep, in dollars: their small arrow is yellow. */
export const far = (N: Pos[], set: Record<string, Mine>, rg: Ranges) => N.map((n) => ({ t: n.t, g: gap(n, mine(set, n.t), rg) })).filter((x) => x.g && !x.g.ok).sort((a, b) => b.g!.usd - a.g!.usd).slice(0, 3).map((x) => x.t);

const strikes = (n: Pos, f: (l: Leg) => boolean) => { const K = [...new Set(n.legs.filter(f).map((l) => l[2]))].sort((a, b) => a - b); return K.length > 1 ? `${strike(K[0])} to ${strike(K[K.length - 1])}` : K.length ? `at ${strike(K[0])}` : ''; };

export interface Big { l: string; dot: string; v: string; c: string; s: string; l2: string; v2: string; c2: string }
export function build(n: Pos, m: Mine, rg: Ranges, hz: HedgeD['z'] | null, when = 'today') {
  const has = !!m.lo && !!m.hi && m.hi >= m.lo, vw = VW.find((x) => x[0] === m.v) ?? null, lo = m.lo ?? 0, hi = m.hi ?? 0;
  const st = !has ? '' : n.px < lo ? 'under' : n.px > hi ? 'over' : 'in', fvR = !has ? '' : lo === hi ? strike(lo) : `${strike(lo)} to ${strike(hi)}`;
  const jT = st === 'under' ? `${Math.max(1, Math.round((lo / n.px - 1) * 100))}% to go` : st === 'in' ? 'At fair value' : st === 'over' ? `${Math.round((n.px / hi - 1) * 100)}% past it` : 'Not set';
  const none = (l: string) => ({ l, v: 'None', s: '', c: C.ink2, g: '', gc: '' });
  const block = (l: string, v: number, s: string, g: [number, number] | null) => ({ l, v: nf(v), s, c: C.ink, g: g ? `${sg(g[0], 0)} (${k(g[1])})` : '', gc: g && g[1] < 0 ? C.rT : C.gT });
  const first = n.sh ? { l: 'Shares', v: nf(n.sh), s: `at ${price(n.avg)}`, c: C.ink, g: n.cb && n.cbG ? `${n.cb} ${n.cb === 1 ? 'call' : 'calls'} ${k(n.cbG[1])}` : '', gc: n.cbG && n.cbG[1] < 0 ? C.rT : C.gT } : { ...block('Calls bought', n.cb, strikes(n, (l) => !l[0] && l[1] > 0), null) };
  const Q = [first, n.cs ? block('Calls sold', n.cs, strikes(n, (l) => l[1] < 0 && !l[0]), n.csG) : none('Calls sold'), n.ph ? block('Puts bought', n.ph, strikes(n, (l) => !!l[0] && l[1] > 0), n.phG) : none('Puts bought')];
  const neg = n.d < 0, dv = nf(n.d), w = vw ? rg[String(m.v)] : null, kn = (q: number) => nf(Math.round((n.sh * q) / 1000) * 10);
  const fv = !has ? 'Not set' : st === 'in' ? 'Reached' : sg((st === 'under' ? lo / n.px - 1 : n.px / hi - 1) * 100, 0), fl = !has || st === 'in' ? 'Fair value' : st === 'over' ? 'Past fair value' : 'To fair value';
  const prot = n.prot ? pct1(n.prot, false) : 'None', to = n.prot && n.prot < 100 ? `to ${strike(Math.round(n.px * (1 - n.prot / 100)))}` : '';
  const tg = !n.tg ? 'None' : strike(n.tg < 20 ? Math.round(n.tg * 100) / 100 : Math.round(n.tg)), tgP = n.tg ? `${sg((n.tg / n.px - 1) * 100, 0) || '0%'}` : '';   // the analysts' own line. It never fills his fair value
  const hb = hz == null ? 'No hedge on' : hz === 'start' ? 'Not on yet' : n.hb ? k(n.hb) : 'No help';
  // the line from what he paid to his fair value
  const J = has ? (() => { const L = [n.px, lo, hi, ...(n.avg ? [n.avg] : [])], a = Math.min(...L) * 0.94, b = Math.max(...L) * 1.04, X = (v: number) => `${(((v - a) / (b - a)) * 100).toFixed(1)}%`; return { xN: X(n.px), xL: X(lo), wZ: `${(((hi - lo) / (b - a)) * 100).toFixed(1)}%`, dC: st === 'over' ? C.y : st === 'in' ? C.g : '#FFFFFF' }; })() : { xN: '0', xL: '0', wZ: '0', dC: C.ink };
  const F: Record<'fair' | 'delta', Big> = {
    fair: { l: fl, dot: st === 'over' || !has ? 'block' : 'none', v: fv, c: has ? C.ink : C.mu, s: has ? `Worth ${fvR}` : 'Add a low and a high', l2: 'Delta', v2: dv, c2: neg ? C.r : C.ink },
    delta: { l: 'Delta', dot: 'none', v: dv, c: neg ? C.r : C.ink, s: n.sh && w ? `Keep ${kn(w[0])} to ${kn(w[1])}` : n.sh ? `of ${nf(n.sh)} shares` : 'from the calls', l2: has ? fl : '', v2: has ? fv : '', c2: C.ink },
  };
  // ready notes, from what the position is missing and what he thinks of it
  const need = Math.max(0, Math.floor(n.sh / 100)), free = need - n.cs, pu = need - n.ph, v = m.v ?? 0, stp = n.sh >= 500 || !n.sh ? 100 : 50, T: Say[] = [];
  if (v > 0) T.push(['Add', stp, 'shares']); if (v < 0 && n.sh) T.push(['Sell', stp, 'shares']); if (free > 0) T.push(['Sell', Math.min(free, 2), 'calls']); if (pu > 0) T.push(['Buy', Math.min(pu, 5), 'puts']); if (n.cs) T.push(['Close', Math.min(n.cs, 2), 'calls']);
  if (v === 0) T.push(['Add', stp, 'shares']); if (n.ph && v > 0) T.push(['Close', Math.min(n.ph, 5), 'puts']); if (!n.ph && !pu && n.sh) T.push(['Buy', 1, 'puts']); if (v >= 0 && n.sh) T.push(['Sell', stp, 'shares']);
  const eOn = n.eD != null, up = n.up ?? 0;
  return {
    nm: n.nm, px: price(n.px), tA: n.mv < 0 ? '▼' : '▲', tC: n.mv < 0 ? C.r : C.g, tV: pct1(Math.abs(n.mv), false), s: n.up == null ? 'Not in yet' : pct1(up), sD: n.upD == null ? '' : `(${k(n.upD)})`, sC: n.up == null ? C.mu : up < 0 ? C.rT : C.gT,
    vT: vw ? vw[1] : 'Set your view', vA: vw ? vw[2] : '', vC: vw ? (vw[3] ? C[vw[3]] : C.mu) : C.y, dash: vw && !vw[2] ? 'block' : 'none', dot: vw ? 'none' : 'block', arr: vw && vw[2] ? 'inline' : 'none',
    Q, F, tg, tgP, tgC: n.tg ? C.ink : C.ink2, d2: n.fall == null ? 'Not in yet' : k(n.fall), prot, protC: n.prot ? C.ink : C.ink2, prS: to, prG: to ? '6px' : '0', hb, hbC: n.hb && hz !== 'start' && hz != null ? C.ink : C.ink2,
    eOn, eT: !eOn ? '' : n.eD === 0 ? 'Earnings today' : `Earnings in ${n.eD}${n.eD === 1 ? ' day' : ' days'}`, has, st, jT, jC: st === 'over' ? C.y : C.ink, ...J, RT: T.slice(0, 5),
    aria: `${n.nm}. ${vw ? vw[1] : 'No view set'}. ${n.mv < 0 ? 'Down' : 'Up'} ${pct1(Math.abs(n.mv), false)} ${when}${n.up == null ? '' : `, ${pct1(up)} since bought`}.${has ? ` Fair value ${fvR}, ${jT}.` : ' No fair value set.'}${n.tg ? ` Analysts, on average, ${tg}, ${tgP}.` : ''}${n.fall == null ? '' : ` If it falls 20 percent, ${k(n.fall)}.`}`,
  };
}
export type Say = [string, number, string];
/** A counted note: "Sell 2 calls". */
export const say = (q: Say) => `${q[0]} ${q[1]} ${q[1] === 1 ? q[2].replace(/s$/, '') : q[2]}`;
/** Typed words: "sell 2 calls" is a counted note, anything else stays as he wrote it. */
export function read(x: string): Say | null { const m = /^(add|buy|sell|close)\s+(\d+)\s+(shares?|calls?|puts?)$/i.exec(x.trim()); return m ? [m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), +m[2], m[3].toLowerCase().replace(/s?$/, 's')] : null; }
export const tidy = (x: string) => { const t = x.trim(), q = read(t); return q ? say(q) : t[0].toUpperCase() + t.slice(1); };
