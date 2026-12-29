/**
 * Companies he may add (his list, 28 Dec 2026). Facts to decide with, never "buy": does it move with what he owns, what did
 * it do on the market's worst days, and did its price and its expected profit go the same way. Only for his own two views:
 * a guest's page is never told what is on the list.
 */
import type { Facts } from './ask.ts';
import { months, nameIn, type Story, sum, thin, type World } from './base.ts';

type Told = Story & { s: number; co: string };
const back = (w: World, t: string) => { const m = new Map<string, number>(), L = w.y[t] ?? []; for (let i = 1; i < L.length; i++) m.set(L[i][0], L[i][1] / L[i - 1][1] - 1); return m; };
/** How much two of them move together: one year of days, the last ones weigh most (half after 63 sessions), as Real bets counts it. */
function link(a: Map<string, number>, b: Map<string, number>): number | null {
  const X: number[] = [], Y: number[] = []; for (const [d, v] of a) { const z = b.get(d); if (z != null) { X.push(v); Y.push(z); } }
  const n = Math.min(X.length, 252), o = X.length - n; if (n < 60) return null; const w = Array.from({ length: n }, (_, i) => 0.5 ** ((n - 1 - i) / 63)), W = sum(w); let mx = 0, my = 0; for (let i = 0; i < n; i++) { mx += w[i] * X[o + i] / W; my += w[i] * Y[o + i] / W; }
  let xy = 0, xx = 0, yy = 0; for (let i = 0; i < n; i++) { const p = X[o + i] - mx, q = Y[o + i] - my; xy += w[i] * p * q; xx += w[i] * p * p; yy += w[i] * q * q; } return xx > 0 && yy > 0 ? xy / Math.sqrt(xx * yy) : null;
}
export interface Look { t: string; /** how much it moves with everything he owns, -1 to 1 */ link: number; /** Real bets now, and with it added at the usual size */ now: number; then: number; /** together over the ten worst days of QQQ, percent */ worst: number | null; q: number; own: number; price: number | null; profit: number | null }
/** `own`: what he owns, in dollars of shares and bought calls per company. */
export function might(w: World, F: Record<string, Facts>, own: Record<string, number>, list: string[]): { S: Told[]; L: Look[] } {
  const nm = nameIn(w), T = Object.keys(own).filter((t) => own[t] > 0 && w.y[t]?.length > 20), all = sum(T.map((t) => own[t])), W = T.map((t) => own[t] / all); if (T.length < 2) return { S: [], L: [] };
  const R = new Map([...T, ...list, 'QQQ'].map((t) => [t, back(w, t)])), days = (w.y.QQQ ?? []).slice(1).map((r) => r[0]), mine = new Map(days.map((d) => { let v = 0, z = 0; T.forEach((t, i) => { const r = R.get(t)!.get(d); if (r != null) { v += W[i] * r; z += W[i]; } }); return [d, z ? v / z : 0]; }));
  const K = T.map((a) => T.map((b) => (a === b ? 1 : link(R.get(a)!, R.get(b)!)))), flat = K.flatMap((r, i) => r.slice(i + 1)).filter((v): v is number => v != null), avg = sum(flat) / (flat.length || 1);
  const bets = (X: number[], M: (number | null)[][]) => { let q = 0; X.forEach((a, i) => X.forEach((b, j) => { q += a * b * (M[i][j] ?? avg); })); return 1 / q; }, now = bets(W, K), size = 1 / T.length;
  const q = R.get('QQQ')!, bad = [...days].sort((a, b) => q.get(a)! - q.get(b)!).slice(0, 10).sort(), run = (m: Map<string, number>, D: string[]) => { let v = 1; return [0, ...D.map((d) => ((v *= 1 + (m.get(d) ?? 0)) - 1) * 100)]; }, end = (p: number[]) => p[p.length - 1], q3 = months(w.day, -3), D3 = days.filter((d) => d > q3), since = 'in 3 months';
  const S: Told[] = [], L: Look[] = [];
  for (const t of list) {
    const r = R.get(t)!, k = T.map((x) => link(r, R.get(x)!)), z = link(r, mine); if (z == null) continue; const n = nm(t), then = bets([...W.map((v) => v * (1 - size)), size], [...K.map((row, i) => [...row, k[i]]), [...k, 1]]);
    const full = bad.every((d) => r.has(d)), a = full ? run(r, bad) : null, b = run(q, bad), c = run(mine, bad), f = F[t], eps = f?.now != null && f.was != null && f.was > 0.3 && f.now > 0 ? (f.now / f.was - 1) * 100 : null, p3 = run(r, D3), px = r.has(D3[0]) ? end(p3) : null;
    L.push({ t, link: z, now, then, worst: a ? end(a) : null, q: end(b), own: end(c), price: px, profit: eps });
    const put = (id: string, words: string, col: Story['c'], o: string, l: Story['l'], s: number, v: number) => S.push({ id: `${id}:${t}`, co: t, w: words, c: col, o, l: l.map((x) => ({ ...x, p: thin(x.p) })), k: 'might', g: 'Might add', n: v, s });
    if (px != null && (z < 0.12 || z > 0.55)) put('own', z < 0.12 ? `${n} hardly moves with what you own` : `${n} moves much like what you own`, z < 0.12 ? 'g' : 'w', since, [{ n, p: p3 }, { n: 'What you own', p: run(mine, D3) }, { n: 'QQQ', p: run(q, D3) }], 1 + Math.abs(z - 0.33), Math.round(z * 10));
    if (a) { const x = end(a), y = end(b), h = x / y, as = h > 0.38 && h <= 0.62 ? 'about half as much' : h > 0.9 && h <= 1.15 ? 'just as much' : h >= 1.75 && h <= 2.3 ? 'twice as much' : '';
      const say = x > 0.5 ? 'rose' : x > -0.5 ? 'stood still' : h <= 0.15 ? 'hardly fell' : h <= 0.38 ? 'fell far less' : h < 0.9 ? 'fell less' : h < 1.75 ? 'fell more' : 'fell far more';
      put('worst', as ? `${n} fell ${as} as QQQ on its 10 worst days` : `${n} ${say} on QQQ’s 10 worst days of the year`, x > 0.5 ? 'g' : h > 0.38 ? 'r' : 'w', 'those 10 days', [{ n, p: a }, { n: 'QQQ', p: b }, { n: 'What you own', p: c }], 1 + Math.abs(1 - h) / 2, Math.round(x / 5)); }
    if (eps != null && px != null && Math.abs(px - eps) >= 8 && Math.abs(px) >= 5) { const e = Math.abs(eps) < 1 ? 'its expected profit did not' : `its expected profit ${eps > 0 ? 'rose' : 'fell'} ${Math.round(Math.abs(eps))}%`; put('worth', `${n}${/s$/.test(n) ? (/’s$/.test(n) ? '' : '’') : '’s'} price ${px > 0 ? 'rose' : 'fell'} ${Math.round(Math.abs(px))}%, ${e}`, px > 0 ? 'g' : 'r', since, [{ n: 'Its price', p: p3 }, { n: 'Expected profit', p: f.trend.filter((v): v is number => v != null).map((v) => (v / f.was! - 1) * 100) }], 1 + Math.min(1.5, Math.abs(px - eps) / 30), Math.round((px - eps) / 5)); }
  }
  return { S, L };
}
