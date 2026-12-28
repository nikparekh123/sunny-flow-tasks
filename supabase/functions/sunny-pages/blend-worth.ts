/** What his companies are worth: growth against price, fair value, what analysts do, and his calls sold against their targets. */
import { closes, few, r2, r4, type Ctx, type Name } from './blend-base.ts';
import { targetOf } from './src.ts';

const px = (x: Ctx, n: Name): number | null => n.c.price ?? closes(x.s, n.t).at(-1)?.[1] ?? null;
/** % under the lowest fair value, a minus is over the highest, 0 is between them. The old numbers on file in `names` are not his fair values and are never shown. */
function under(x: Ctx, n: Name) { const v = x.s.views?.[n.t], lo = Number(v?.fair_low ?? v?.fair_high) || null, hi = Number(v?.fair_high ?? v?.fair_low) || null, p = px(x, n); return lo && hi && p ? r4(p < lo ? (1 - p / lo) * 100 : p > hi ? (1 - p / hi) * 100 : 0) : null; }

export function value(x: Ctx) {
  const F = x.N.map((n) => ({ n, f: under(x, n) })), has = F.filter((q) => q.f != null) as { n: Name; f: number }[], un = has.filter((q) => q.f > 2).sort((p, q) => q.f - p.f), ov = has.filter((q) => q.f < -2).sort((p, q) => p.f - q.f), at = has.filter((q) => Math.abs(q.f) <= 2), no = F.filter((q) => q.f == null).map((q) => q.n.nm), nm = (L: { n: Name }[]) => L.map((q) => q.n.nm);
  // growth is what analysts expect for next year, the price is against the last year's earnings; a fund or a company without earnings has no place here
  const P = F.map(({ n, f }) => { const a = x.s.facts[n.t], g = a?.growth1, pe = a?.pe; return g == null || !(pe > 0) ? null : [r2(Math.max(0, Math.min(70, g * 100))), r2(Math.max(6, Math.min(54, pe))), r2(n.w), n.u, f]; }).filter(Boolean);
  const be = (L: string[]) => `${few(L, 2)} ${L.length > 1 ? 'are' : 'is'}`, say = [!has.length ? 'None of your companies has a fair value yet.' : ov.length ? `${ov.length === 1 ? 'Only ' : ''}${be(nm(ov))} over.` : 'None is above its fair value.', at.length ? `${be(nm(at))} about at it.` : '', has.length && no.length ? (no.length <= 3 ? `${few(no)} ${no.length > 1 ? 'have' : 'has'} none set.` : `${no.length} have none set.`) : ''].filter(Boolean).join(' ');
  const AN = x.U.filter((u) => u.kind !== 'calls').map((u) => {
    let up = 0, no2 = 0, cut = 0; for (const t of u.tk) { const a = x.s.facts[t]; if (a?.eps90 == null || a.epsNow == null || !a.eps90) continue; const d = (a.epsNow - a.eps90) / Math.abs(a.eps90); if (d > 0.01) up++; else if (d < -0.01) cut++; else no2++; }
    return { u: x.U.indexOf(u), r: up, f: no2, c: cut };
  }).filter((q) => q.r + q.f + q.c);
  return { P, D: has.map((q) => q.f), n: un.length + at.filter((q) => q.f > 0).length, of: has.length, say, AN,
    L: [...(un.length ? [{ z: 0, t: 'Most under fair value', n: '', R: un.slice(0, 3).map((q) => ({ l: q.n.nm, v: `${Math.round((1 / (1 - q.f / 100) - 1) * 100)}% to go` })) }] : []), ...(ov.length ? [{ z: 1, t: 'Over fair value', n: String(ov.length), R: ov.slice(0, 3).map((q) => ({ l: q.n.nm, v: `${Math.round(-q.f)}% over` })) }] : [])] };
}

/** The wall: the lowest strike he sold a call at, per company, against the average analyst target. */
export function wall(x: Ctx) {
  const W = x.N.map((n) => { const K = Math.min(...(n.c.callLegs as any[]).map((l) => l.K)), t = targetOf(x.s, n.t); return Number.isFinite(K) && t ? { n, K, t, d: r4((K / t - 1) * 100) } : null; }).filter(Boolean) as { n: Name; K: number; t: number; d: number }[];
  if (!W.length) return null;
  const lo = W.filter((q) => q.d < 0).sort((p, q) => p.d - q.d), hi = W.filter((q) => q.d >= 0).sort((p, q) => q.d - p.d), usd = (v: number) => `$${v % 1 && v < 20 ? v.toFixed(2) : Math.round(v).toLocaleString('en-US')}`, row = (q: (typeof W)[number]) => ({ l: `${q.n.nm} · wall ${usd(q.K)}`, v: `target ${usd(q.t)}` });
  return { h: lo.length, say: `of your ${W.length} walls sit${lo.length === 1 ? 's' : ''} below the average analyst target. If analysts are right, ${lo.length ? (lo.length === 1 ? 'that one gets' : 'those get') : 'none gets'} called.`, D: W.map((q) => q.d),
    L: [...(lo.length ? [{ z: 1, t: 'Wall furthest below the target', n: '', R: lo.slice(0, 3).map(row) }] : []), ...(hi.length ? [{ z: 0, t: 'Wall furthest above the target', n: '', R: hi.slice(0, 3).map(row) }] : [])] };
}
