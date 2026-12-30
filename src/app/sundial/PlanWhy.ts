// Why look at a company (Nik, 29 December 2026). The rules of Planner's first list and of the sentence on a card. The facts come once a day
// after the close (page `look`, supabase/functions/sunny-pages/look.ts). A fact that is missing is null: its row, its mark and its group are left out.
import { cm } from './CalcModel';

/** Where each group begins, in percent. Only here. */
export const LIMIT = { low: 2, drop: 20, above: 15, under: 1, rise: 20 };
/** As the package holds it: the last close, the year's low and high, the price 3 months ago, the 20, 50, 100 and 200‑day averages, analysts on average. */
export type Look = [px: number, lo: number | null, hi: number | null, was: number | null, a20: number | null, a50: number | null, a100: number | null, a200: number | null, an: number | null];
/** What 100 shares of each would do to his score, worked out once a day with the facts (supabase/functions/sunny-pages/score.ts): `d` in hundredths,
 *  the twenty that help most, the twenty of those that dropped, and what all of a list do together. */
export interface Score { d: Record<string, number>; top: string[]; drop: string[]; all: [number, number] }
export interface LookPack { day: string; d: Record<string, Look>; s1?: Score }
export interface Facts { px: number; lo: number | null; hi: number | null; m3: number | null; a: (number | null)[]; avg: (number | null)[]; an: number | null; up: number | null }

const off = (px: number, v: number | null) => (v ? Math.round((px / v - 1) * 100) + 0 : null);
/** The facts at a price: today's where we have it, else the last close. */
export function facts(L: Look | undefined, now?: number | null): Facts | null {
  if (!L) return null;
  const px = now || L[0], avg = [L[4], L[5], L[6], L[7]];
  return { px, lo: L[1] == null ? null : Math.min(L[1], px), hi: L[2] == null ? null : Math.max(L[2], px), m3: off(px, L[3]), a: avg.map((v) => off(px, v)), avg, an: L[8], up: L[8] ? Math.round((L[8] / px - 1) * 100) + 0 : null };
}
export const beside = (v: number) => (v === 0 ? 'right at' : `${Math.abs(v)}% ${v < 0 ? 'below' : 'above'}`);
export const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const dollars = (v: number) => `$${v >= 1000 ? cm(Math.round(v)) : v.toFixed(2).replace(/\.00$/, '')}`;
const more = (f: Facts) => (f.up == null ? '' : `Analysts see ${f.up === 0 ? 'the same price' : `${cm(Math.abs(f.up))}% ${f.up < 0 ? 'less' : 'more'}`}.`);
const under = (f: Facts) => Math.round((1 - f.px / f.hi!) * 100);
const top = (f: Facts) => (f.hi == null ? '' : under(f) < 1 ? 'at its high for the year' : `${under(f)}% under its high`);
const a200 = (f: Facts) => (f.a[3] == null ? '' : `The price is ${beside(f.a[3])} its 200‑day average.`);
const line = (...p: string[]) => p.filter(Boolean).join(' '), first = (a: string, b: string) => `${a}${b ? `, ${b}` : ''}.`;
interface Group { n: string; is: (f: Facts) => boolean; s: (f: Facts, alone: boolean) => string; t: (f: Facts) => string; o: (f: Facts) => number }
/** In this order, and a company stands in the FIRST one that is true. s: the words in the list. t: the sentence on the card. o: what comes first in the group. */
const G: Group[] = [
  { n: 'At a 52‑week low', is: (f) => f.lo != null && f.px <= f.lo * (1 + LIMIT.low / 100), s: () => 'Lowest in a year', t: (f) => line(first('Lowest in a year', top(f)), more(f)), o: (f) => (f.hi == null ? 0 : f.px / f.hi) },
  { n: `Dropped ${LIMIT.drop}% or more`, is: (f) => f.m3 != null && f.m3 <= -LIMIT.drop, s: (f) => `Down ${-f.m3!}% in 3 months`, t: (f) => line(first(`Down ${-f.m3!}% in 3 months`, top(f)), more(f)), o: (f) => f.m3! },
  { n: 'Below what analysts say', is: (f) => f.up != null && f.up >= LIMIT.above, s: (f) => more(f).slice(0, -1), t: (f) => line(more(f), a200(f)), o: (f) => -f.up! },
  { n: 'Below its 200‑day average', is: (f) => f.a[3] != null && f.a[3]! <= -LIMIT.under, s: (f, alone) => `${-f.a[3]!}% below ${alone ? 'its 200‑day average' : 'it'}`, t: (f) => line(first(`${-f.a[3]!}% below its 200‑day average`, top(f)), more(f)), o: (f) => f.a[3]! },
  { n: `Risen ${LIMIT.rise}% or more`, is: (f) => f.m3 != null && f.m3 >= LIMIT.rise, s: (f) => `Up ${f.m3}% in 3 months`, t: (f) => line(first(`Up ${f.m3}% in 3 months`, top(f)), more(f)), o: (f) => -f.m3! },
  { n: 'Nothing unusual', is: () => true, s: (f) => (f.a[3] == null ? '' : `${upper(beside(f.a[3]!))} its 200‑day average`), t: (f) => line('Nothing unusual.', a200(f), more(f)), o: () => 0 },
];
export const GROUPS = G.map((g) => g.n);
export interface Why { f: Facts; i: number; o: number }
export function why(f: Facts | null): Why | null {
  if (!f) return null;
  const i = G.findIndex((g) => g.is(f));
  return { f, i, o: G[i].o(f) };
}
/** The words under a name. In Why look the group says which average it is, in the other two orders the words say it themselves. */
export const short = (y: Why, alone: boolean) => G[y.i].s(y.f, alone);
export const said = (y: Why) => G[y.i].t(y.f);
/** A price's place on the line of the year. An analysts' price above the year's high stands 9 past the end. */
export const at = (f: Facts, v: number) => (v > f.hi! * 1.001 ? 'calc(100% + 9px)' : `${(f.hi! > f.lo! ? Math.max(0, (v - f.lo!) / (f.hi! - f.lo!)) * 100 : 0).toFixed(1)}%`);
