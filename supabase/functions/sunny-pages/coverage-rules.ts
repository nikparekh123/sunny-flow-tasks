/**
 * The page Coverage: who needs him now, and how many dollars of shares might need to be added in the time he picks.
 * Nik's page of 28 December 2026. No imports but the step rules, so the website and the tests use this one file.
 */
import type { Out, Step } from './steps-rules.ts';

/** Trading days, the choice, the words in the sentence, the filter, the group. */
export const TIMES = [[5, '1 week', 'in the next week', 'Next week', 'Could come next week'], [10, '2 weeks', 'in the next 2 weeks', 'Next 2 weeks', 'Could come in 2 weeks'], [21, '1 month', 'in the next month', 'Next month', 'Could come next month']] as const;
/** How near is "close to", in percent: the same here and on the page Right now. */
export const CLOSE = 2;
export type Group = 'now' | 'close' | 'weeks' | 'later' | 'covered';
/** `soon` = every step inside the usual move, the reached ones too. `amt` and `sh` = their dollars and shares. */
export interface Line<T> { o: T; g: Group; soon: Step[]; amt: number; sh: number }
type Row = Out & { /** the company's name */ nm: string; px: number; /** the usual move in a year, in percent */ iv: number };
export const cost = (S: Step[]) => S.reduce((a, x) => a + x.p * x.q, 0);
export const hits = (o: Out) => o.steps.filter((x) => x.st === 'reached');
export const nextOf = (o: Out) => o.steps.find((x) => x.st === 'next') ?? null;

/** One group each. Now: a step is reached, the strike is passed, or he has no view yet. Close: the next step is within 2%.
 *  Weeks: inside the usual move for the time he picked. What needs him comes first, then the closest, then the most dollars, then the name: so the covered ones run A to Z. */
export function sorted<T extends Row>(A: T[], days: number): Line<T>[] {
  return A.filter((o) => o.cs > 0).map((o) => {
    const top = o.px * (1 + (o.iv / 100) * Math.sqrt(days / 252)), soon = o.steps.filter((x) => x.st === 'reached' || x.p <= top), n = nextOf(o);
    const g: Group = !o.miss ? 'covered' : o.state === 'noview' || o.state === 'past' || hits(o).length ? 'now' : n && o.away! > 0 && o.away! <= CLOSE ? 'close' : soon.length ? 'weeks' : 'later';
    const d = g === 'now' ? (o.state === 'past' ? -3 : hits(o).length ? -2 : -1) : g === 'covered' ? 1e9 : o.away ?? 1e8;
    return { z: { o, g, soon, amt: cost(soon), sh: soon.reduce((a, x) => a + x.q, 0) }, d };
  }).sort((a, b) => a.d - b.d || b.z.amt - a.z.amt || a.z.o.nm.localeCompare(b.z.o.nm, 'en')).map((x) => x.z);
}
/** The four filters: how many companies, how many dollars. Everything carries none. */
export function filters<T extends Out>(Z: Line<T>[]) {
  const now = Z.filter((z) => z.g === 'now'), close = Z.filter((z) => z.g === 'close'), weeks = [...now, ...close, ...Z.filter((z) => z.g === 'weeks')].filter((z) => z.amt > 0), sum = (L: Line<T>[], f: (z: Line<T>) => number) => L.reduce((a, z) => a + f(z), 0);
  return { now, close, weeks, amt: { now: sum(now, (z) => cost(hits(z.o))), close: sum(close, (z) => cost([nextOf(z.o)!])), weeks: sum(weeks, (z) => z.amt) } };
}
