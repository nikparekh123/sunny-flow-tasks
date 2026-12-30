/**
 * What each company of Planner would do to Real bets, his score (Nik, 29 December 2026: "checking every time is just hard"). Once a day after the
 * close, in the same go as `look`, which has the year of prices anyway. The sum is Planner's own (src/app/sundial/CalcModel.ts, realBets and linkOf):
 * the same money in every company, so a dear share does not look better than a cheap one. Kept apart for each account, because the score is.
 */
/** The rules of the list. Only here. `each`: the twenty are chosen with the same money in every company, so a dear share never wins for being dear.
 *  `lot`: what Planner starts a pick with, and so what every number it shows stands for (Nik, 30 December 2026: 100 shares and one put). */
export const RULE = { lot: 100, each: 25_000, many: 20, kind: 2, drop: 20, days: 230, price: 5, still: 0.1, helps: 2 };
/** The shares that money buys: whole ones, from 100 on in tens. */
export const sharesFor = (px: number) => { const n = RULE.each / px; return n >= 100 ? Math.round(n / 10) * 10 : Math.max(1, Math.round(n)); };
export interface Year { day: string[]; c: number[] }
interface Plan { days: string[]; r: Record<string, string>; ts: string[]; L: number[]; avg: number; half: number; rb: [string, number][]; list: [string, string, string][] }
export interface Score { /** hundredths, by ticker */ d: Record<string, number>; top: string[]; drop: string[]; /** the score with all of them */ all: [number, number] }
/** `sc`: with $25,000 of each, for the apps from before 30 December. `s1`: with 100 shares of each. */
export interface Scores { sc: Score; s1: Score }

const AB = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((x) => x !== '\\').join('').slice(0, 90), IX = new Map([...AB].map((x, i) => [x, i]));
const unpack = (s: string) => { const r: (number | null)[] = []; for (let i = 0; i < s.length; i += 2) { const a = IX.get(s[i]), b = IX.get(s[i + 1]); r.push(a == null || b == null ? null : (a * 90 + b - 4050) / 1e4); } return r; };
/** A year of moves turned so that two of them multiplied give their link: recent days count more, a missing day counts as an ordinary one. */
function turn(x: ArrayLike<number | null>, w: Float64Array): { z: Float64Array; n: number } | null {
  let W = 0, m = 0, n = 0; for (let i = 0; i < x.length; i++) { const v = x[i]; if (v == null || v !== v) continue; W += w[i]; m += w[i] * v; n++; }
  if (n < 60) return null; m /= W; let s = 0; const z = new Float64Array(x.length);
  for (let i = 0; i < x.length; i++) { const v = x[i]; if (v == null || v !== v) continue; s += w[i] * (v - m) ** 2; }
  if (!(s > 0)) return null; const k = 1 / Math.sqrt(s); for (let i = 0; i < x.length; i++) { const v = x[i]; z[i] = v == null || v !== v ? 0 : Math.sqrt(w[i]) * (v - m) * k; }
  return { z, n };
}
const dot = (a: Float64Array, b: Float64Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
const r2 = (v: number) => Math.round(v * 100) / 100;

/** The moves of every company on the plan's days, turned once and used for all three accounts. */
export function moves(Y: Map<string, Year>, days: string[], half: number) {
  const n = days.length, at = new Map(days.map((d, i) => [d, i])), w = Float64Array.from({ length: n }, (_, i) => 0.5 ** ((n - 1 - i) / half)), Z = new Map<string, { z: Float64Array; n: number; still: boolean }>(), x = new Float64Array(n);
  for (const [t, y] of Y) {
    x.fill(NaN); for (let i = 1; i < y.c.length; i++) { const k = at.get(y.day[i]); if (k != null) x[k] = y.c[i] / y.c[i - 1] - 1; }
    // a price that hardly moves any more is a company being bought at a fixed price: it helps the score, and says nothing
    let s = 0, q = 0; for (let i = Math.max(0, n - 40); i < n; i++) if (x[i] === x[i]) { s += x[i] ** 2; q++; }
    const o = turn(x, w); if (o) Z.set(t, { ...o, still: q < 20 || Math.sqrt((s / q) * 252) < RULE.still });
  }
  return { w, Z };
}
/** `px` the last close, `was` the change over three months in percent, `kind` what a company does. */
export function score(P: Plan, M: ReturnType<typeof moves>, px: (t: string) => number | null, was: (t: string) => number | null, kind: (t: string) => string): Scores {
  const N = P.ts.length, I = new Map(P.ts.map((t, i) => [t, i])), B = P.rb.filter((x) => x[1] > 0), H = new Set(P.rb.map((x) => x[0])), own = new Map(B.map(([t]) => [t, P.r[t] ? turn(unpack(P.r[t]), M.w)?.z ?? null : null]));
  const link = (a: string, b: string) => { let i = I.get(a) ?? -1, j = I.get(b) ?? -1; if (i < 0 || j < 0) { const x = own.get(a), y = own.get(b); return x && y ? dot(x, y) : P.avg; } if (i > j) [i, j] = [j, i]; const v = P.L[i * N - (i * (i + 1)) / 2 + j - i - 1]; return v === 9999 ? P.avg : v / 1e3; };
  let W = 0, q = 0; for (const [a, x] of B) { W += x; for (const [b, y] of B) q += x * y * (a === b ? 1 : link(a, b)); }
  const out: Score = { d: {}, top: [], drop: [], all: [0, 0] }, one: Score = { d: {}, top: [], drop: [], all: [0, 0] }; if (!(W > 0)) return { sc: out, s1: one };
  const now = r2((W * W) / q), n = M.w.length, sum = new Float64Array(n); let blind = 0; for (const [t, x] of B) { const z = own.get(t); if (z) for (let i = 0; i < n; i++) sum[i] += x * z[i]; else blind += x; }
  // Planner takes the board's own year of moves for a company that has one there
  const Z = new Map(M.Z); for (const [t, r] of Object.entries(P.r)) { const o = turn(unpack(r), M.w); if (o) Z.set(t, { ...o, still: Z.get(t)?.still ?? false }); }
  const S = new Map<string, { s: number; u: number; h: number }>(), adds = (u: number, s: number) => Math.round((r2((W + u) ** 2 / (q + 2 * u * s + u * u)) - now) * 100);
  for (const [t, m] of Z) {
    const p = px(t); if (!p) continue; const u = sharesFor(p) * p, h = RULE.lot * p;
    // for a company of the board, one he has too, the board's own links are taken
    const s = I.has(t) ? B.reduce((a, [b, y]) => a + y * (b === t ? 1 : I.has(b) ? link(t, b) : own.get(b) ? dot(m.z, own.get(b)!) : P.avg), 0) : dot(sum, m.z) + blind * P.avg; S.set(t, { s, u, h }); out.d[t] = adds(u, s); one.d[t] = adds(h, s);
  }
  const good = [...S.keys()].filter((t) => { const m = Z.get(t)!; return !H.has(t) && out.d[t] >= RULE.helps && m.n >= RULE.days && !m.still && px(t)! >= RULE.price && kind(t) !== 'Funds'; });
  // one after the other: each next one is worked out with the ones before it in the book, so twenty times the same bet never fills the list
  const pick = (L: string[]): [string[], number] => {
    let w = W, k = q, best = ''; const s = new Map(L.map((t) => [t, S.get(t)!.s])), got: string[] = [], has = new Map<string, number>(), left = new Set(L);
    while (got.length < RULE.many) {
      let top = -1; best = ''; for (const t of left) { const u = S.get(t)!.u, v = (w + u) ** 2 / (k + 2 * u * s.get(t)! + u * u); if (v > top) { top = v; best = t; } } if (!best) break;
      const u = S.get(best)!.u, z = Z.get(best)!.z, c = kind(best), h = (has.get(c) ?? 0) + 1; k += 2 * u * s.get(best)! + u * u; w += u; got.push(best); left.delete(best); has.set(c, h);
      for (const t of left) { if (h >= RULE.kind && kind(t) === c) left.delete(t); else s.set(t, s.get(t)! + u * dot(z, Z.get(t)!.z)); }
    }
    return [got.sort((a, b) => out.d[b] - out.d[a] || (a < b ? -1 : 1)), Math.round((r2((w * w) / k) - now) * 100)];
  };
  [out.top, out.all[0]] = pick(good); [out.drop, out.all[1]] = pick(good.filter((t) => { const v = was(t); return v != null && v <= -RULE.drop; }));
  // the same companies, with 100 shares of each
  const lots = (L: string[]): [string[], number] => {
    let w = W, k = q; L.forEach((t, i) => { const { s, h } = S.get(t)!; w += h; k += 2 * h * s + h * h; for (let j = 0; j < i; j++) k += 2 * h * S.get(L[j])!.h * dot(Z.get(t)!.z, Z.get(L[j])!.z); });
    return [[...L].sort((a, b) => one.d[b] - one.d[a] || (a < b ? -1 : 1)), Math.round((r2((w * w) / k) - now) * 100)];
  };
  [one.top, one.all[0]] = lots(out.top); [one.drop, one.all[1]] = lots(out.drop);
  return { sc: out, s1: one };
}
