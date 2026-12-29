/** From prices to the two pages: `market` (the week, the month, the year; made twice a day) and `marketnow` (this session). Knows nothing of the database. */
import type { Facts } from './ask.ts';
import { type Closes, type Story, type World } from './base.ts';
import { above } from './above.ts';
import { choose, draw, market, session } from './find.ts';
import { ARK, GROUPS, PAIRS, SECTORS, THINGS, WORLD } from './groups.ts';
import { type Coming, coming, WAIT } from './coming.ts';
import { earnings } from './earn.ts';
import { homes, HOMES } from './homes.ts';
import { might } from './might.ts';
import { type Open, open } from './open.ts';

export type Told = Story & { s: number; co?: string };
/** One view: what is in it, and in dollars of shares and bought calls. `list`: the companies he may add, only for his own two views. */
export interface View { id: 'S' | 'N' | 'T'; held: string[]; own: Record<string, number>; list: string[] }
export const FUNDS = [...new Set([...GROUPS.map((g) => g.f), ...PAIRS.flatMap((p) => [p[0], p[2]]), ...Object.keys(WORLD), ...Object.keys(SECTORS), ...ARK, ...Object.keys(THINGS), '^VIX', 'QQQ', 'IWM', 'SPY'])];
export const MEMBERS = [...new Set(GROUPS.flatMap((g) => g.co))], SERIES = [...new Set([...WAIT, ...HOMES])];
const core = (v: View) => [...v.held, ...v.list];

/** The order they come in: every kind spread evenly from the first to the last, the few that are about this week near the front, and
 *  neither a subject nor a company twice in a row. */
export function mix(S: Told[], v: View): Story[] {
  const K = new Map<string, Told[]>(); for (const s of [...S].sort((a, b) => b.s - a.s)) K.set(s.k, [...(K.get(s.k) ?? []), s]);
  const soon = new Set(['coming', 'homes']), L = [...K].flatMap(([k, A]) => A.map((s, i) => ({ s, at: ((i + 0.5) / A.length) * (soon.has(k) ? 0.12 : 1) }))).sort((a, b) => a.at - b.at).map((r) => r.s), out: Told[] = [];
  while (L.length) { const z = out[out.length - 1], N = out.slice(-6); let i = L.findIndex((s) => (!z || s.g !== z.g) && (!s.co || !N.some((q) => q.co === s.co))); if (i < 0) i = 0; out.push(...L.splice(i, 1)); }
  const held = new Set(v.held), list = new Set(v.list); return out.map(({ s: _s, ...r }) => above(r, held, list));
}
/** Stories over the week, the month and the year, and which closes they still need. */
export const pickMarket = (w: World, v: View) => choose(market(w, core(v)), v.list.length ? 300 : 250, core(v));
export const pickNow = (w: World, v: View) => choose(session(w, core(v)), 80, core(v));
export function marketPage(w: World, v: View, P: ReturnType<typeof pickMarket>, F: Record<string, Facts>, O: Record<string, Open>, E: Coming[], fr: Closes): Story[] {
  const mine = new Set(core(v)), U = new Set([...mine, ...MEMBERS]), C = (co?: string) => !co || U.has(co);
  const earn = earnings(w, Object.fromEntries(Object.entries(F).filter(([t]) => U.has(t))), core(v)).filter((s) => s.s >= 1.6 || mine.has(s.co)).sort((a, b) => b.s - a.s).slice(0, 80);
  // the ones that say the most about a company he may add: at most two each, and not the ones in the middle
  const M = v.list.length ? might(w, F, v.own, v.list).S.sort((a, b) => b.s - a.s) : [], n = new Map<string, number>(), add = M.filter((s) => { const k = n.get(s.co) ?? 0; if (k > 1 || s.s < 1.25) return false; n.set(s.co, k + 1); return true; }).slice(0, 60);
  return mix([...draw(w, P), ...earn, ...add, ...open(w, Object.fromEntries(Object.entries(O).filter(([t]) => mine.has(t) || t === 'SPY' || t === 'QQQ'))).sort((a, b) => b.s - a.s).slice(0, 12), ...homes(fr).map((s) => ({ ...s, s: 3 })), ...coming(E, fr, w.day)].filter((s) => C((s as Told).co)), v);
}
export const nowPage = (w: World, v: View, P: ReturnType<typeof pickNow>, D: Record<string, number[]>) => mix(draw(w, P, D), v);
