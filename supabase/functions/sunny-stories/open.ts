/** Open contracts: how many calls and puts are open on the next big expiry of a company, day by day. Kept from the first night on. */
import { months, nameIn, plus, type Story, thin, type World } from './base.ts';

/** [day, calls, puts], for one expiry. A new expiry starts a new list. */
export interface Open { x: string; d: [string, number, number][] }
const third = (y: number, m: number) => { const d = new Date(Date.UTC(y, m, 1)); return new Date(Date.UTC(y, m, 1 + ((5 - d.getUTCDay() + 7) % 7) + 14)).toISOString().slice(0, 10); };
/** The third Friday that is at least eight days away. */
export const nextBig = (day: string) => { const [y, m] = day.split('-').map(Number); for (let i = 0; i < 3; i++) { const t = third(y, m - 1 + i); if (t >= plus(day, 8)) return t; } return third(y, m + 2); };
export const add = (O: Record<string, Open>, day: string, x: string, N: Record<string, [number, number]>): Record<string, Open> => { const out: Record<string, Open> = {}; for (const [t, o] of Object.entries(O)) if (o.x >= day) out[t] = o; for (const [t, [c, p]] of Object.entries(N)) { const o = out[t]?.x === x ? out[t] : { x, d: [] }; out[t] = { x, d: [...o.d.filter((r) => r[0] < day), [day, c, p] as [string, number, number]].slice(-30) }; } return out; };
export function open(w: World, O: Record<string, Open>): (Story & { s: number; co: string })[] {
  const nm = nameIn(w), out: (Story & { s: number; co: string })[] = [], MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  for (const [t, o] of Object.entries(O)) {
    const D = o.d.filter((r) => r[0] >= months(w.day, -1)); if (D.length < 5 || D[D.length - 1][0] < plus(w.day, -4) || D[0][1] < 2000 || D[0][2] < 2000) continue;
    const a = D[0], z = D[D.length - 1], c = (z[1] / a[1] - 1) * 100, p = (z[2] / a[2] - 1) * 100, n = nm(t), S = 3, k = z[1] / z[2]; if (Math.max(Math.abs(c), Math.abs(p)) < 8) continue;
    const say = c > S && p < -S ? `More calls on ${n} are open, fewer puts` : c < -S && p > S ? `More puts on ${n} are open, fewer calls` : Math.abs(p) <= S ? `${c > 0 ? 'More' : 'Fewer'} calls on ${n} are open, puts stayed level` : Math.abs(c) <= S ? `${p > 0 ? 'More' : 'Fewer'} puts on ${n} are open, calls stayed level` : c > 0 ? (c > p * 1.5 ? `Open calls on ${n} grew faster than puts` : p > c * 1.5 ? `Open puts on ${n} grew faster than calls` : `More calls and puts on ${n} are open`) : `Fewer calls and puts on ${n} are open`;
    out.push({ id: `open:${t}`, co: t, w: say, c: 'w', o: `for ${MON[+o.x.slice(5, 7) - 1]} ${+o.x.slice(8)}`, l: [{ n: 'Calls open', p: thin(D.map((r) => (r[1] / a[1] - 1) * 100)) }, { n: 'Puts open', p: thin(D.map((r) => (r[2] / a[2] - 1) * 100)) }, ...(w.y[t] ? [{ n: n.length > 14 ? 'Its price' : `${n} itself`, p: thin(own(w, t, a[0])) }] : [])], k: 'open', g: 'Open contracts', n: Math.round(c / 10) * 100 + Math.round(p / 10), s: 1 + Math.abs(c - p) / 40 + (k > 3 || k < 0.4 ? 0.3 : 0) });
  }
  return out;
}
const own = (w: World, t: string, on: string) => { const L = w.y[t], i = Math.max(0, L.findIndex((r) => r[0] >= on)), b = L[i][1]; return L.slice(i).map((r) => (r[1] / b - 1) * 100); };
