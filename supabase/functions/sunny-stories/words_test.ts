/**
 * The rules the words must keep, checked on every sentence. With made-up prices here; with saved ones when WORDS names a file of ours
 * (`{S: {S: Story[], more: Story[]}, N: …, T: …}`), so nothing about an account ever stands in this file.
 *   deno test -A words_test.ts        WORDS=/path/m29.json deno test -A words_test.ts
 */
import { assertEquals } from 'jsr:@std/assert@1';
import { mind, opened, prices } from './mind.ts';
import { comingWays, run } from './numbers.ts';
import { LONG, speak, TREND, type Way } from './say.ts';
import { shelve, withToday } from './voice.ts';
import { words } from './words.ts';

const BAN = /\b(while|crash\w*|soar\w*|plung\w*|plummet\w*|struggl\w*|worr\w*|great|disappoint\w*|surpris\w*|amazing|sadly|unfortunately|skyrocket\w*|tumbl\w*|surg(?:e|ed|es|ing)|should|consider|opportunit\w*|buy|sell now|a quarter of|undefined|NaN|null|Infinity|Only no|1 points|1 days|1 months|one months|one weeks|one days)\b|—|–|!|\$-| {2}|\.\.|%%|'|’s’|\b0%|\b0 points/i;
export function faults(id: string, v: Way[]): string[] {
  const bad: string[] = [], seen = new Set<string>(), say = (k: string, t: string) => bad.push(`${k} | ${id} | ${t}`); if (!v.length || v.length > 4) say('HOW MANY', String(v.length));
  for (const [l, a, b] of v) {
    const t = `${a} ${b}`, m = t.match(BAN); if (m) say(m[0], t); if (a.length > LONG.a) say('LONG', a); if (b.length > LONG.b) say('LONG', b); if (!'RTBYSN'.includes(l) || seen.has(l)) say('LABEL', l); seen.add(l);
    if (/^(You hold (it|them)|It’s yours|You own it|That one is yours|It’s in your book)\.?$/.test(b)) say('EMPTY', t); if (/\btoday\b/.test(a) && !TREND.test(t)) say('TODAY', t); if (!/^(?:eBay|[A-Z0-9$])/.test(a) || !/[.?]$/.test(a) || (b && (!/^(?:eBay|[A-Z0-9$])/.test(b) || !/[.?]$/.test(b)))) say('SHAPE', t); if (seen.has(t)) say('TWICE', t); seen.add(t);
  }
  return bad;
}
const days = (n: number) => { const o: string[] = []; for (let t = Date.UTC(2026, 11, 29); o.length < n; t -= 864e5) { const d = new Date(t); if (d.getUTCDay() % 6) o.unshift(d.toISOString().slice(0, 10)); } return o; }, D = days(300);
/** A walk that is the same every time. */
const walk = (seed: number, drift: number) => { let v = 100, r = seed; return D.map((d): [string, number] => { r = (r * 16807) % 2147483647; v *= 1 + drift + (r / 2147483647 - 0.5) * 0.04; return [d, v]; }); };

Deno.test('made-up prices: every sentence keeps the rules', () => {
  const T = ['NVDA', 'AMD', 'INTC', 'MRVL', 'QCOM', 'AVGO', 'ARM', 'TXN', 'SMH', 'SPY', 'QQQ', 'GC=F', 'CL=F', 'TLT', '^VIX', 'FXI', 'EWY', 'BABA'], y = Object.fromEntries(T.map((t, i) => [t, walk(i * 7919 + 11, ((i % 5) - 2) * 0.001)])), P = prices({ day: D[299], y, rep: {} }), M = mind(P, [{ ticker: 'NVDA', leg: 'shares', value: 9000, strike: null, qty: 90 }, { ticker: 'BABA', leg: 'shares', value: 4000, strike: null, qty: 30 }], []);
  const S = ['d', 'm', 'q', 'y'].flatMap((s) => [`${s}:NVDA`, `${s}:vs:NVDA:AMD`, `${s}:vs:Chips`, `${s}:all:Chips`, `${s}:lead:Chips`, `${s}:last:Chips`, `${s}:pair:SMH:QQQ`, `${s}:things`, `${s}:vix`, `${s}:land:FXI`]).concat(['hi:NVDA', 'lo:BABA', 'run:NVDA']).map((id) => ({ id, w: '', l: [] })), syms = Object.fromEntries(S.map((s) => [s.id, /things/.test(s.id) ? ['GC=F', 'CL=F'] : ['NVDA', 'AMD']]));
  const V = words(S, speak(M, {}, {}, null), { syms, q: {}, open: {}, fr: {}, cal: [] }); assertEquals(Object.entries(V).flatMap(([id, v]) => faults(id, v)), []); if (Object.keys(V).length < 25) throw new Error(`only ${Object.keys(V).length} stories got words`);
});
Deno.test('a call sold again after it was bought back counts from the second time', () => {
  const t = (day: string, opens: boolean, qty: number, book_id = 'S') => ({ book_id, day, ticker: 'A', strike: 10, expiry: '2027-01-15', opens, qty });
  assertEquals(opened([t('2026-01-05', true, 2), t('2026-01-06', false, 2), t('2026-01-08', true, 1), t('2026-01-09', true, 1), t('2026-01-02', true, 1, 'N')], ['S']), [{ ticker: 'A', strike: 10, d: '2026-01-08' }]);
});
Deno.test('a run stops at a reading that was never published', () => {
  assertEquals(run([['2026-01-01', 1], ['2026-02-01', 2], ['2026-03-01', 3], ['2026-04-01', 4]]), 3); assertEquals(run([['2026-01-01', 1], ['2026-02-01', 2], ['2026-04-01', 3], ['2026-05-01', 4], ['2026-06-01', 5]]), 2);
});
Deno.test('what is coming: only what is on the calendar', () => {
  const F = { UNRATE: walk(3, 0).slice(0, 20), PAYEMS: walk(5, 0).slice(0, 20) } as Record<string, [string, number][]>; assertEquals(comingWays('jobs', F, [], '2026-12-29'), null);
});
Deno.test('the closes of the minute job: a price that does not fit is left out', () => {
  const y = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`T${i}`, walk(i + 5, 0).slice(-260)])), sh = shelve(y, D[299]), q = Object.fromEntries(Object.entries(y).map(([t, L], i) => [t, { px: L.at(-1)![1] * (i === 7 ? 0.5 : 1.01), d: 1, hi: 0, lo: 0, cap: 0, y: null, rep: null, est: null }])), Y = withToday(sh, { day: '2026-12-30', q, y: {}, names: {}, ind: {} } as never)!;
  assertEquals([Object.keys(Y).length, 'T7' in Y, Y.T0.at(-1)![0]], [59, false, '2026-12-30']); assertEquals(withToday(sh, { day: '2027-01-12', q, y: {}, names: {}, ind: {} } as never), null);
});
const file = Deno.env.get('WORDS');
Deno.test({ name: `saved stories: ${file ?? 'none given'}`, ignore: !file, fn: () => {
  const J = JSON.parse(Deno.readTextFileSync(file!)) as Record<string, Record<string, { id: string; v?: Way[] }[]>>, bad: string[] = []; for (const [b, p] of Object.entries(J)) for (const L of Object.values(p)) if (Array.isArray(L)) for (const s of L) if (s.v) bad.push(...faults(`${b} ${s.id}`, s.v)); assertEquals(bad, []);
} });
