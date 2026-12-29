/** What companies earned against what was expected, quarter by quarter, and who reports soon. */
import type { Facts } from './ask.ts';
import { plus, type Story, type World, nameIn, GROUPSOF } from './base.ts';

const c = (v: number) => Math.round(v * 100), WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
type Told = Story & { s: number; co: string };
export function earnings(w: World, F: Record<string, Facts>, core: string[]): Told[] {
  const nm = nameIn(w), out: Told[] = [], own = new Set(core);
  for (const [t, f] of Object.entries(F)) {
    const H = f.hist.filter((h) => h.act != null && h.est != null).slice(-5) as { d: string; act: number; est: number }[], z = H[H.length - 1]; if (H.length < 3 || z.d < plus(w.day, -160) || (z.act === 0 && Math.abs(z.est) >= 0.05)) continue;   // a bare 0 is a number that is missing, not a result
    const up = c(z.act) > c(z.est), same = c(z.act) === c(z.est), side = (h: { act: number; est: number }) => Math.sign(c(h.act) - c(h.est)); let run = 0, was = 0; for (let i = H.length - 1; i >= 0 && side(H[i]) === side(z); i--) run++; for (let i = H.length - 1 - run; i >= 0 && side(H[i]) === -side(z); i--) was++;
    const by = z.est > 0.1 ? z.act / z.est : null, more = by == null ? 0 : Math.round(Math.abs(by - 1) * 100), n = nm(t);
    const [say, s] = same ? ['earned just what was expected', 0.6] : z.act > 0 && z.est < 0 ? ['made money, a loss was expected', 2.2] : z.act < 0 && z.est > 0 ? ['lost money, a profit was expected', 2.2] : z.act < 0 ? (run >= 3 ? [`did ${up ? 'better' : 'worse'} than expected ${run} quarters in a row`, 1.4] : [`lost ${up ? 'less' : 'more'} than expected`, 1])
      : up && by != null && by >= 1.9 && by <= 2.2 ? ['earned twice what was expected', 2] : up && by != null && by > 2.2 ? ['earned far more than expected', 1.9] : run >= 3 ? [`${up ? 'beat' : 'missed'} ${run} quarters in a row`, up ? 1.3 : 1.8] : !up && by != null && by <= 0.35 ? ['earned far less than expected', 1.9] : !up && by != null && by >= 0.45 && by <= 0.55 ? ['earned about half of what was expected', 1.9] : was >= 2 ? [up ? `beat again after ${was} misses` : `missed after ${was} beats`, 1.6] : more >= 10 ? [`earned ${more}% ${up ? 'more' : 'less'} than expected`, 1.2] : was === 1 && up ? ['beat again after one miss', 1] : [`earned a little ${up ? 'more' : 'less'} than expected`, 0.5];
    // a company that reports in another money is drawn without a dollar sign
    const u = f.cur === 'USD' ? '$' as const : 'n' as const, col = same ? 'w' : up ? 'g' : 'r', l: Story['l'] = [{ n: 'Earned', p: H.map((h) => Math.round(h.act * 100) / 100), u }, { n: 'Expected', p: H.map((h) => Math.round(h.est * 100) / 100), u }];
    const base = { k: 'earn', g: GROUPSOF(t) ?? w.ind[t] ?? '', co: t, l, ...(col === 'w' ? {} : { t: col as 'g' | 'r' }), n: Number(z.d.replace(/-/g, '').slice(0, 6)) };
    if (u !== '$' && z.act.toFixed(1) === z.est.toFixed(1) && !same) continue;
    out.push({ ...base, id: `earn:${t}`, w: `${n} ${say}`, c: col, o: 'last quarter', s: Number(s) + (own.has(t) ? 2 : Math.log10((w.q[t]?.cap || 1e9) / 1e9) / 3) });
    const q = w.q[t]; if (q?.rep && !q.est && q.rep > w.day && q.rep <= plus(w.day, 7)) out.push({ ...base, id: `soon:${t}`, w: `${n} reports on ${WD[new Date(q.rep).getUTCDay()]}`, c: 'w', o: 'last quarter', till: `${q.rep}T21:00:00Z`, n: Number(q.rep.replace(/-/g, '')), s: 2 + (own.has(t) ? 2 : 0) });
  }
  return out;
}
