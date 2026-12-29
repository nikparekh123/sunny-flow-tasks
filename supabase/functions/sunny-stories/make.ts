/** From prices to the two pages: `market` (the week, the month, the year; made twice a day) and `marketnow` (this session). Knows nothing of the database. */
import type { Facts } from './ask.ts';
import { type Closes, type Mine, type Story, type World } from './base.ts';
import { above } from './above.ts';
import { choose, draw, market, session } from './find.ts';
import { ARK, GROUPS, PAIRS, SECTORS, THINGS, WORLD } from './groups.ts';
import { type Coming, coming, WAIT } from './coming.ts';
import { earnings } from './earn.ts';
import { homes, HOMES } from './homes.ts';
import { type Open, open } from './open.ts';

export type Told = Story & { s: number; co?: string };
/** One view and the companies in it. `list`: the ones he plans to buy, only for his own two views: they may stand next to one he has. */
export interface View { id: 'S' | 'N' | 'T'; held: string[]; list: string[] }
export const FUNDS = [...new Set([...GROUPS.map((g) => g.f), ...PAIRS.flatMap((p) => [p[0], p[2]]), ...Object.keys(WORLD), ...Object.keys(SECTORS), ...ARK, ...Object.keys(THINGS), '^VIX', 'QQQ', 'IWM', 'SPY'])];
export const MEMBERS = [...new Set(GROUPS.flatMap((g) => g.co))], SERIES = [...new Set([...WAIT, ...HOMES])];
const my = (v: View): Mine => ({ held: new Set(v.held), near: new Set(v.list) });

/** The order they come in: every kind spread evenly from the first to the last, the few that are about this week near the front, and
 *  neither a subject nor a company twice in a row. */
export function mix(S: Told[]): Story[] {
  const K = new Map<string, Told[]>(); for (const s of [...S].sort((a, b) => b.s - a.s)) K.set(s.k, [...(K.get(s.k) ?? []), s]);
  const soon = new Set(['coming', 'homes']), L = [...K].flatMap(([k, A]) => A.map((s, i) => ({ s, at: ((i + 0.5) / A.length) * (soon.has(k) ? 0.12 : 1) }))).sort((a, b) => a.at - b.at).map((r) => r.s), out: Told[] = [];
  while (L.length) { const z = out[out.length - 1], N = out.slice(-6); let i = L.findIndex((s) => (!z || s.g !== z.g) && (!s.co || !N.some((q) => q.co === s.co))); if (i < 0) i = 0; out.push(...L.splice(i, 1)); }
  return out.map(({ s: _s, ...r }) => above(r));
}
/** Stories over the week to the year, and which closes they still need. */
export const pickMarket = (w: World, v: View) => choose(market(w, my(v)), 330, 7);
export const pickNow = (w: World, v: View) => choose(session(w, my(v)), 80, 2);
const mine = (v: View, F: Record<string, unknown>, more: string[] = []) => Object.fromEntries(Object.entries(F).filter(([t]) => v.held.includes(t) || more.includes(t)));
export const marketPage = (w: World, v: View, P: ReturnType<typeof pickMarket>, F: Record<string, Facts>, O: Record<string, Open>, E: Coming[], fr: Closes): Story[] =>
  mix([...draw(w, P), ...earnings(w, mine(v, F) as Record<string, Facts>), ...open(w, mine(v, O, ['SPY', 'QQQ']) as Record<string, Open>).sort((a, b) => b.s - a.s).slice(0, 12), ...homes(fr).map((s) => ({ ...s, s: 3 })), ...coming(E, fr, w.day)]);
export const nowPage = (w: World, P: ReturnType<typeof pickNow>, D: Record<string, number[]>) => mix(draw(w, P, D));
