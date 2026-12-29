/** What comes out this week: the numbers the market waits for, next to how they looked the last times. */
import { type Closes, months, plus, type Story, thin } from './base.ts';

export interface Coming { d: string; t: string; cat: string }
export const WAIT = ['CPIAUCNS', 'UNRATE', 'DFEDTARU', 'DGS2', 'DGS10', 'A191RL1Q225SBEA', 'DPCERL1Q225SBEA', 'PCE', 'DSPI', 'PPIFIS', 'RSAFS'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
type L = Story['l'][number];
const SAID: Record<string, [string, [string, string, 'yoy' | 'as' | 'pct', 1 | 2][]]> = {
  jobs: ['The jobs report comes out', [['Workers with no job', 'UNRATE', 'as', 1], ['Inflation', 'CPIAUCNS', 'yoy', 1]]],
  inflation: ['New inflation numbers come out', [['Inflation', 'CPIAUCNS', 'yoy', 1], ['The Fed’s rate', 'DFEDTARU', 'as', 2]]],
  rates: ['The Fed decides on its rate', [['The Fed’s rate', 'DFEDTARU', 'as', 2], ['2-year rate', 'DGS2', 'as', 2], ['10-year rate', 'DGS10', 'as', 2]]],
  growth: ['Numbers on the economy come out', [['The economy', 'A191RL1Q225SBEA', 'as', 1], ['What people spend', 'DPCERL1Q225SBEA', 'as', 1]]],
  spending: ['Income and spending come out', [['Spending', 'PCE', 'yoy', 1], ['Income', 'DSPI', 'yoy', 1]]],
  producer: ['Factory prices come out', [['Factory prices', 'PPIFIS', 'yoy', 1], ['Inflation', 'CPIAUCNS', 'yoy', 1]]],
  stores: ['Store sales come out', [['Store sales', 'RSAFS', 'yoy', 1], ['Inflation', 'CPIAUCNS', 'yoy', 1]]],
  started: ['Numbers on homes started come out', [['Homes started', 'HOUST', 'pct', 1], ['Permits to build', 'PERMIT', 'pct', 1]]],
  newhomes: ['Sales of new homes come out', [['New homes', 'HSN1F', 'pct', 1], ['Lived-in homes', 'EXHOSLUSM495S', 'pct', 1]]],
  oldhomes: ['Sales of lived-in homes come out', [['Lived-in homes', 'EXHOSLUSM495S', 'pct', 1], ['New homes', 'HSN1F', 'pct', 1]]],
};
/** 24-hour New York time on a day, as a moment. */
const at = (d: string, t: string) => { for (const h of [4, 5]) { const x = new Date(`${d}T${t}Z`); x.setUTCHours(x.getUTCHours() + h); const n = x.toLocaleString('en-CA', { timeZone: 'America/New_York', hour12: false }); if (n.includes(d) && n.includes(` ${t.slice(0, 5)}`)) return x.toISOString(); } return `${d}T13:30:00.000Z`; };
/** Next to the same month a year before, by the month itself: a month that was never published is left out. */
const yoy = (A: [string, number][]) => { const M = new Map(A.map((r) => [r[0].slice(0, 7), r[1]])); return A.flatMap(([d, v]): [string, number][] => { const o = M.get(`${+d.slice(0, 4) - 1}${d.slice(4, 7)}`); return o ? [[d, (v / o - 1) * 100]] : []; }); };
export function coming(E: Coming[], F: Closes, day: string): (Story & { s: number })[] {
  const out: (Story & { s: number })[] = [], back = months(day, -13);
  for (const e of E.filter((x) => x.d > day && x.d <= plus(day, 6)).sort((a, b) => (a.d + a.t < b.d + b.t ? -1 : 1))) {
    const S = SAID[e.cat]; if (!S || out.some((o) => o.id === `coming:${e.cat}`)) continue;
    const l = S[1].flatMap(([n, id, how, u]): L[] => { const A = F[id] ?? [], since = how === 'pct' && A.length ? months(A[A.length - 1][0], -12) : back, B = (how === 'yoy' ? yoy(A) : A).filter((r) => r[0] >= since).map((r) => r[1]); return B.length < 3 ? [] : how === 'pct' ? [{ n, p: thin(B.map((v) => (v / B[0] - 1) * 100)) }] : [{ n, p: thin(B), u }]; }); if (l.length < 2) continue;
    out.push({ id: `coming:${e.cat}`, w: `${S[0]} on ${WD[new Date(e.d).getUTCDay()]}`, c: 'w', o: l[0].u ? 'last time' : 'in a year', l, k: 'coming', g: 'Coming', n: Number(e.d.replace(/-/g, '')), till: at(e.d, e.t), s: 4 });
  }
  return out;
}
