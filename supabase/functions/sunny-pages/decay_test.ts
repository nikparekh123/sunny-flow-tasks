import { assert, assertAlmostEquals, assertEquals } from 'jsr:@std/assert@1';
import { ahead, ivOf, price, yearsTo } from './decay.ts';
const NOW = '2026-12-30T17:52:00Z', R = 0.0425, sum = (L: number[]) => L.reduce((a, v) => a + v, 0);
const C = (px: number | null, k: number, e: string, n: number, now: number | null) => ({ px, k, e, n, now });

Deno.test('the bars are what the calls cost now, and the first ones are the biggest while the strikes are far', () => {
  const E = ['2027-12-17', '2028-01-21'], a = ahead([C(82, 130, E[0], 4000, 16000), C(95, 150, E[1], 2500, 17812)], E, NOW, R)!;
  assertEquals(a.g[0], 33812); assertEquals(sum(a.M), 33812); assertEquals(a.g.at(-1), 0); assertEquals(a.M.length, 13); assertEquals(a.m0, 0); assertEquals(a.miss, 0);
  assert(a.ends[0] < a.ends[1] && Math.abs(a.ends[1] - a.last) < 0.01); assertAlmostEquals(a.day * 30.4, a.M[0], a.M[0] * 0.03);
});
Deno.test('the volatility found from a price gives that price back', () => { const T = yearsTo('2028-01-21', NOW), v = ivOf(7.125, 95, 150, T, R)!; assertAlmostEquals(price(95, 150, T, v, R), 7.125, 1e-6); });
Deno.test('a call without a price is left out and counted, never guessed', () => { const E = ['2028-01-21'], a = ahead([C(95, 150, E[0], 2500, 17812), C(40, 60, E[0], 300, null), C(null, 60, E[0], 200, 900)], E, NOW, R)!; assertEquals(a.g[0], 17812); assertEquals(a.miss, 5); assertEquals(ahead([C(95, 150, E[0], 100, null)], E, NOW, R), null); });
Deno.test('over its strike only the time value becomes his', () => { const E = ['2028-01-21'], a = ahead([C(120, 100, E[0], 100, 3400)], E, NOW, R)!; assertEquals(a.g[0], 3400); assertEquals(sum(a.M), 1400); });
Deno.test('a price no volatility explains stays until the end', () => { const E = ['2027-03-19'], a = ahead([C(120, 100, E[0], 100, 1900)], E, NOW, R)!; assertEquals(sum(a.M), 0); assertEquals(a.g[10], 1900); });
Deno.test('the last day itself, and a price from before the holiday', () => { const E = ['2026-12-30'], a = ahead([C(95, 100, E[0], 100, 40)], E, '2026-12-30T20:30:00Z', R)!; assertEquals(a.M, [40]); assert(a.last > 0); });
Deno.test('the month under the first bar is the one most of it lies in', () => { const E = ['2027-06-18'], m = (d: string) => ahead([C(95, 100, E[0], 100, 400)], E, `${d}T17:00:00Z`, R)!.m0; assertEquals([m('2026-12-21'), m('2027-01-04'), m('2027-01-20')], [0, 0, 1]); });
