/** Homes: sold, started, and what they cost, from the government's own numbers. One line per kind, all since the same month a year ago. */
import { type Closes, type Story, thin } from './base.ts';

const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const HOMES = ['EXHOSLUSM495S', 'HSN1F', 'HOUST', 'PERMIT', 'CSUSHPINSA', 'CUSR0000SAH1'];
export function homes(F: Closes): Story[] {
  const out: Story[] = [], of = (id: string, z: string) => { const L = (F[id] ?? []).filter(([d]) => d <= z), i = L.findIndex(([d]) => d >= `${+z.slice(0, 4) - 1}${z.slice(4)}`); return i < 0 || L[L.length - 1][0] !== z || L.length - i < 6 ? null : L.slice(i).map((r) => r[1]); };
  const last = (id: string) => F[id]?.[F[id].length - 1]?.[0] ?? '', pct = (p: number[]) => thin(p.map((v) => (v / p[0] - 1) * 100)), mon = (z: string) => MON[+z.slice(5, 7) - 1], up = (p: number[]) => Math.sign(p[p.length - 1] - p[p.length - 2]), no = (z: string) => Number(z.replace(/-/g, '').slice(0, 6));
  const two = (id: string, a: string, na: string, b: string, nb: string, say: (x: number, y: number, m: string, low: boolean) => string) => {
    const z = [last(a), last(b)].sort()[0], p = z && of(a, z), q = z && of(b, z); if (!p || !q) return; const x = up(p), y = up(q); if (!x || !y) return;
    out.push({ id: `homes:${id}`, w: say(x, y, mon(z), p[p.length - 1] <= Math.min(...p)), c: x > 0 ? 'g' : 'r', o: 'in a year', l: [{ n: na, p: pct(p) }, { n: nb, p: pct(q) }], k: 'homes', g: 'Homes', n: no(z) });
  };
  two('sold', 'EXHOSLUSM495S', 'Lived-in homes', 'HSN1F', 'New homes', (x, y, m, low) => x < 0 && y < 0 ? (low ? `Home sales fell to a year low in ${m}` : `Fewer homes were sold in ${m}`) : x > 0 && y > 0 ? `More homes were sold in ${m}` : `${x > 0 ? 'More' : 'Fewer'} lived-in homes were sold in ${m}, ${y > 0 ? 'more' : 'fewer'} new ones`);
  two('built', 'HOUST', 'Homes started', 'PERMIT', 'Permits to build', (x, y, m) => x === y ? `${x > 0 ? 'More' : 'Fewer'} homes were started in ${m}, ${y > 0 ? 'more' : 'fewer'} were planned` : `${x > 0 ? 'More' : 'Fewer'} homes were started in ${m}, but ${y > 0 ? 'more' : 'fewer'} were planned`);
  { const z = [last('CSUSHPINSA'), last('CUSR0000SAH1')].sort()[0], p = z && of('CSUSHPINSA', z), q = z && of('CUSR0000SAH1', z); if (p && q) { const a = (p[p.length - 1] / p[0] - 1) * 100, b = (q[q.length - 1] / q[0] - 1) * 100; let run = 0; for (let i = p.length - 1; i > 0 && Math.sign(p[i] - p[i - 1]) === up(p); i--) run++; out.push({ id: 'homes:cost', w: run >= 2 ? `House prices ${up(p) > 0 ? 'rose' : 'fell'} ${run} months in a row to ${mon(z)}` : a > b ? 'House prices rose faster than the cost of housing' : 'The cost of housing rose faster than house prices', c: up(p) !== Math.sign(a) ? 'w' : a > 0 ? 'g' : 'r', o: 'in a year', l: [{ n: 'House prices', p: pct(p) }, { n: 'Cost of housing', p: pct(q) }], k: 'homes', g: 'Homes', n: no(z) }); } }
  return out;
}
