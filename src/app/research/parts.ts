// Shapes and sums the company page shares.
export interface Pos { l: string; v?: string; usd?: number; s?: string; x?: number }
export interface Rep {
  at: string; atS: string; old: number | null; lastS: string | null; now: string; fair: number | null; high: number | null; headline: string | null;
  last: { l: string; v: string; s: string; x: number; good: 0 | 1 }[]; biz: { l: string; v: string; s: string; y: [string, number][] }[];
  dollar: { kept: number; p: number[] } | null; mix: { l: string; v: number }[] | null; score: { l: string; v: number }[] | null;
  ratio: Partial<Record<'pe' | 'ps' | 'pfcf', [string, number, 0 | 1][]>> | null; analysts: { buy: number; hold: number; sell: number; up: number | null; cut: number | null } | null;
  pro: string[]; con: string[]; news: { d: string; h: string; c: number }[];
}
export const G = '#8CB29B', R = '#D0868A', INK = '#E4E5E8', MU = '#8B8E95', Q = '#46484E';
/** Points on one line from the lowest price to the highest. The labels under them are kept apart when two prices are close. */
export function along(D: [string, number, string][], edge: number | ((a: string, b: string) => number), mid: number) {
  const n = D.length - 1, lo = D[0][1], hi = D[n][1], X = D.map((q) => ((q[1] - lo) / (hi - lo || 1)) * 100), L = X.slice();
  for (let k = 0; k < 60; k++) for (let i = 1; i < L.length; i++) {
    const o = (i === 1 || i === L.length - 1 ? (typeof edge === 'number' ? edge : edge(D[i - 1][0], D[i][0])) : mid) - (L[i] - L[i - 1]); if (o <= 0) continue;
    const l0 = i - 1 === 0, r0 = i === n;
    if (l0 && !r0) L[i] += o; else if (r0 && !l0) L[i - 1] -= o; else if (!l0) { L[i] += o / 2; L[i - 1] -= o / 2; } else break;
  }
  return D.map((q, i) => ({ l: q[0], v: q[1], c: q[2], x: `${X[i].toFixed(1)}%`, lx: `${L[i].toFixed(1)}%`, at: X[i], tf: i === 0 ? 'translateX(-6px)' : i === n ? 'translateX(calc(-100% + 6px))' : 'translateX(-50%)', al: i === 0 ? 'flex-start' : i === n ? 'flex-end' : 'center' }));
}
/** A soft line through a few yearly values, in a box of 240 by 56. */
export function spark(A: number[]) {
  const m = Math.max(...A, 0), lo = Math.min(...A, 0), P = A.map((v, i) => [(i / (A.length - 1)) * 240, 52 - ((v - lo) / (m - lo || 1)) * 48]);
  let d = `M${P[0].map((v) => v.toFixed(1)).join(' ')}`;
  for (let i = 0; i < P.length - 1; i++) { const h = (P[i + 1][0] - P[i][0]) / 2; d += `C${[P[i][0] + h, P[i][1], P[i + 1][0] - h, P[i + 1][1], P[i + 1][0], P[i + 1][1]].map((v) => v.toFixed(1)).join(' ')}`; }
  return { d, y: `${P[P.length - 1][1].toFixed(1)}px` };
}
