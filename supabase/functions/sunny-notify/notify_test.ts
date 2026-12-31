/** The 18 days of the design's notify-rules.test.js, with the changes he said yes to, and the days of the guide's check list. Made-up companies. */
import { assertEquals as is } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { before, type Day, evening, facts, futures, type In, morning, nextDay, type Row, shutOn } from './facts.ts';
import { type Co, type Mem, next, type Now } from './rules.ts';

const co = (o: Partial<Co>): Co => ({ k: 'A', n: 'Alpha', chg: 0, share: 5, held5: 9, rivals: 0, step: null, calls: [], ...o });
const now = (o: Partial<Now>): Now => ({ day: '2026-12-01', min: 600, market: 'open', age: 0, total: 0, qqq: 0, companies: [], hedge: { state: 'on' }, ...o });
const run = (L: Partial<Now>[]) => { let m: Mem = {}; return L.map((x) => { const r = next(now(x), m); m = JSON.parse(JSON.stringify(r.mem)); return r.send.map((s) => `${s.kind}:${s.key}`).join(' '); }); };
const D = (n: number) => `2026-12-${String(n).padStart(2, '0')}`, S = { id: 's1', shares: 267, price: 131, puts: 2 };
const call = (px: number, strike = 100, id = 'c1', ends = false) => ({ id, px, strike, ends }), at = (px: number, ...more: ReturnType<typeof call>[]) => ({ companies: [co({ calls: [call(px), ...more] })] });

Deno.test('a move: once a day, 5%, for 5 minutes, not for a tiny part', () => {
  is(run([{ companies: [co({ chg: -5.2 })] }, { min: 700, companies: [co({ chg: -7 })] }]), ['move:A', '']);
  is(run([{ companies: [co({ chg: 4.9 })] }]), ['']);
  is(run([{ companies: [co({ chg: 6, held5: 2 })] }, { min: 604, companies: [co({ chg: 6, held5: 6 })] }]), ['', 'move:A']);
  is(run([{ companies: [co({ chg: -20, share: 0.5 })] }]), ['']);
});
Deno.test('the same move again only after a week, the other way or at 10% at once', () => {
  is(run([{ companies: [co({ chg: -5.2 })] }, { day: D(2), companies: [co({ chg: -5.4 })] }, { day: D(3), companies: [co({ chg: 5.4 })] }, { day: D(4), companies: [co({ chg: 11 })] }, { day: D(11), companies: [co({ chg: 5.1 })] }]), ['move:A', '', 'move:A', 'move:A', 'move:A']);
});
Deno.test('a step wins over the move and comes once', () => {
  is(run([{ companies: [co({ chg: -5.2, step: S })] }, { min: 700, companies: [co({ chg: -5.5, step: S })] }]), ['step:A', '']);
  is(run([{ companies: [co({ step: S })] }, { day: D(2), companies: [co({ step: S })] }]), ['step:A', '']);
});
Deno.test('close to a call: only when the price came closer, again after it was 12% away', () => {
  is(run([at(92), { min: 700, ...at(93) }]), ['', '']);   // sold that close: no news
  is(run([at(80), { day: D(2), ...at(92) }, { day: D(3), ...at(89.5) }, { day: D(4), ...at(92) }, { day: D(5), ...at(80) }, { day: D(6), ...at(92) }]), ['', 'near:A', '', '', '', 'near:A']);
});
Deno.test('above a call: also when the company was told today, one message for all its strikes, never the same again', () => {
  is(run([at(80), { min: 610, ...at(95) }, { min: 615, ...at(101) }, { min: 640, ...at(99.5) }, { min: 660, ...at(101) }]), ['', 'near:A', 'above:A', '', '']);
  const two = (px: number) => at(px, call(px, 102, 'c2')); is(run([two(80), { min: 700, ...two(103) }, { day: D(2), ...two(103) }]), ['', 'above:A', '']);
  is(run([at(90, call(90, 103, 'c2')), { min: 700, ...at(101, call(101, 103, 'c2')) }, { day: D(2), ...at(104, call(104, 103, 'c2')) }]), ['', 'above:A', '']);   // 3% higher: he knows
  is(run([at(90, call(90, 112, 'c2')), { min: 700, ...at(101, call(101, 112, 'c2')) }, { day: D(2), ...at(113, call(113, 112, 'c2')) }]), ['', 'above:A', 'above:A']);   // 12% higher: new
  is(run([at(90), { day: D(2), ...at(101) }, { day: D(3), ...at(90) }, { day: D(4), ...at(101) }]), ['', 'above:A', '', 'above:A']);
});
Deno.test('a call that ends today and stands above: once, in the last half hour, also after three others', () => {
  const x = (px: number) => ({ close: 960, companies: [co({ calls: [call(px, 100, 'c1', true)] }), co({ k: 'B', n: 'Beta', calls: [call(px, 100, 'c9', true)] })] });
  is(run([{ min: 900, ...x(101) }, { min: 930, ...x(101) }, { min: 940, ...x(101) }]), ['', 'ends:ends', '']); is(run([{ min: 930, ...x(99) }]), ['']);
  is(run([{ min: 751, ...x(101), close: 780 }]), ['ends:ends']);   // a day that closes at 1:00 PM
  const q = next(now({ min: 930, ...x(101) }), {}).send[0]; is([q.t, q.b], ['2 companies are above calls that end today', 'Alpha and Beta.']);
});
Deno.test('shares that were called away, once', () => { const g = { companies: [co({ gone: [{ id: 'g', shares: 200, strike: 45 }] })] }; is(run([g, { day: D(2), ...g }]), ['gone:A', '']); is(next(now(g), {}).send[0].b, '200 shares at $45.'); });
Deno.test('the hedge, once until it is fine again', () => { is(run([{ hedge: { state: 'drifted' } }, { min: 700, hedge: { state: 'drifted' } }, { day: D(2) }, { day: D(3), hedge: { state: 'drifted' } }]), ['hedge:hedge', '', '', 'hedge:hedge']); is(run([{ hedge: { state: 'drifted' } }, { min: 700, hedge: { state: null } }, { min: 720, hedge: { state: 'drifted' } }]), ['hedge:hedge', '', '']); });
Deno.test('everything down: 3%, again at 6%, not before 9:45, and then no single moves', () => {
  is(run([{ total: -3.1 }, { min: 700, total: -3.6 }, { min: 800, total: -6.2 }]), ['all:all', '', 'all:all']); is(run([{ min: 575, total: -9 }, { min: 586, total: -2.6 }]), ['', '']);
  const L = ['A', 'B', 'C', 'D'].map((k) => co({ k, chg: -6 })); is(run([{ total: -3.4, companies: L }, { min: 620, total: -3.5, companies: L }]), ['all:all', '']);
});
Deno.test('three a day, the last place is kept, ten minutes between two, what had no place comes later', () => {
  is(run([{ companies: [co({ k: 'A', chg: 6 }), co({ k: 'B', chg: 9 }), co({ k: 'C', chg: 7 })] }, { min: 615, companies: [co({ k: 'A', chg: 6 }), co({ k: 'C', chg: 7 })] }, { min: 640, companies: [co({ k: 'A', chg: 6 })] }, { min: 660, companies: [co({ k: 'D', step: S })] }, { min: 700, companies: [co({ k: 'E', step: { id: 's2', shares: 1, price: 1 } })] }]), ['move:B', 'move:C', '', 'step:D', '']);
  const st = (L: number[]) => L.map((i) => co({ k: 'ABCD'[i], step: { id: `s${i}`, shares: 1, price: 1 } })); is(run([{ companies: st([0, 1, 2, 3]) }, { min: 620, companies: st([1, 2, 3]) }, { min: 640, companies: st([2, 3]) }, { min: 700, companies: st([3]) }, { day: D(2), companies: st([3]) }]), ['step:A', 'step:B', 'step:C', '', 'step:D']);
  const K = 'ABCDEFG'.split(''), up = (px: number) => K.map((k) => co({ k, calls: [call(px, 100, k)] })); is(run([{ companies: up(90) }, { min: 700, companies: up(101) }]), ['', 'above:A above:B above:C above:D above:E']);   // five is the roof
});
Deno.test('IBKR stopped: once until it is back, nothing else on old numbers but the calls', () => {
  is(run([{ age: 31, companies: [co({ chg: 9 })] }, { min: 640, age: 60 }, { min: 660, age: 1 }, { min: 720, age: 35 }]), ['ibkr:', '', '', 'ibkr:']); is(run([{ age: 40 }, { min: 660, companies: [co({ step: S })] }]), ['ibkr:', 'step:A']);
  is(run([{ min: 590, ...at(80) }, { min: 660, age: 60, pageAge: 0, min0: 90, companies: [co({ chg: 9, calls: [call(101)] })] }]), ['', 'ibkr: above:A']);
});
Deno.test('Sunny itself stopped: the prices for 10 minutes or the pages for 16, once until it is back', () => {
  is(run([{ min0: 60, pageAge: 11, built: 2 }, { min0: 80, pageAge: 31, built: 2, companies: [co({ chg: 9 })] }, { min0: 90, pageAge: 0, built: 2 }, { min0: 99, pageAge: 0, built: 16 }]), ['feed:', '', '', 'feed:']);
  is(next(now({ min0: 20, pageAge: 0, built: 21, lastAt: 'Monday' }), {}).send.map((s) => s.b), ['The last pages are from Monday.']);   // 29 December: only the pages stood still
});
Deno.test('closed, switched off, the words', () => {
  is(run([{ market: 'closed', age: 900, total: -5, companies: [co({ chg: 9 })] }]), ['']); is(run([{ on: { move: false }, total: -3.5, companies: [co({ chg: 9 })] }, { min: 640, ...at(80) }, { min: 700, on: { calls: false }, ...at(101) }]), ['', '', '']);
  const w = (c: Partial<Co>) => { const q = next(now({ companies: [co(c)] }), {}).send[0]; return [q.t, q.b]; };
  is(w({ chg: -5.2, rivals: -3 }), ['Alpha is down 5.2%', 'Its rivals are down 3.0%.']); is(w({ chg: -5.2, rivals: null })[1], ''); is(w({ step: S })[1], '267 shares at $131, and 2 puts.'); is(w({ step: { ...S, shares: 1200, puts: 1 } })[1], '1,200 shares at $131, and 1 put.');
});

// ---- from the rows of the database
const row = (o: Partial<Row>): Row => ({ book_id: 'S', ticker: 'A', leg: 'shares', strike: null, expiry: null, qty: 100, value: 10_000, made: 0, ...o });
const T = '2026-12-01T15:00:00Z', base = (o: Partial<In> = {}): In => ({ at: new Date(T), opens: 570, closes: 960, market: 'open', holdings: [row({ made: -4000 }), row({ book_id: 'N', leg: 'calls_sold', strike: 100, expiry: '2026-12-01', qty: -2, value: -500 }), row({ book_id: 'N', ticker: 'QQQ', leg: 'hedge', qty: -8, made: 1000 })], quotes: [{ ticker: 'A', spot: 101, day_change_pct: 6, captured_at: '2026-12-01T14:59:45Z' }], trades: [{ symbol: 'QQQ', regular_price: 600, regular_change_pct: -0.6, regular_time: '2026-12-01T14:59:00Z' }], own: { S: 40_000, N: 60_000 }, synced: { S: '2026-12-01T14:58:00Z', N: '2026-12-01T14:40:00Z' }, names: { A: 'Alpha' }, steps: { A: [{ b: 'S', steps: [{ p: 103, q: 270, u: 2, st: 'next', k: 110, n: 1 }] }] }, hedge: 'on', built: '2026-12-01T14:55:06Z', held: { A: [592, 1] }, ...o });
Deno.test('the facts: both accounts together, the hedge in the day but never a company', () => {
  const { now: f, held } = facts(base()); is([f.day, f.min, f.min0, f.total, f.qqq, f.companies.length, held], ['2026-12-01', 600, 30, -3, -0.6, 1, { A: [592, 1] }]);
  is([f.companies[0].held5, f.companies[0].share, f.companies[0].step, f.companies[0].calls[0]], [8, 9.5, null, { id: 'N|A|100|2026-12-01', px: 101, strike: 100, ends: true }]); is([Math.round(f.age), Math.round(f.built!), f.pageAge! < 1, f.lastAt], [20, 5, true, '9:55 AM']);
});
Deno.test('yesterday’s prices never count today, and the night makes nothing late', () => {
  const f = facts(base({ at: new Date('2026-12-01T14:31:00Z'), quotes: [{ ticker: 'A', spot: 101, day_change_pct: 9, captured_at: '2026-11-30T21:59:00Z' }], trades: [], synced: { S: '2026-11-30T21:20:00Z', N: null }, built: '2026-11-30T22:00:00Z', held: {} })).now; is([f.companies.length, f.age, f.pageAge, f.built, f.qqq], [0, 2, 2, 2, null]);
  is(next(f, {}).send, []);
});
Deno.test('a value that is not known says nothing', () => is(facts(base({ own: { S: 40_000 } })).now.total, null));
Deno.test('called away: one message for a company, however many strikes', () => is(facts(base({ gone: [{ book_id: 'S', day: '2026-11-30', ticker: 'A', strike: 45, expiry: 'x', qty: 2 }, { book_id: 'S', day: '2026-11-30', ticker: 'A', strike: 46, expiry: 'x', qty: 5 }] })).now.companies[0].gone, [{ id: 'A|2026-11-30', shares: 700, strike: null }]));
Deno.test('8:00 AM and after the close', () => {
  const d = { ends: [], reports: [], events: [], auctions: [], soon: [], early: null }; is(morning(-0.5, d), { t: 'Nasdaq futures are down 0.5%', b: 'Nothing on the calendar today.' }); is(morning(null, d), null);
  is(morning(0.02, { ...d, ends: ['Nike', 'Pepsi'], early: '13:00:00' }), { t: 'Nasdaq futures are flat', b: 'Options on Nike and Pepsi end today.' }); is(morning(1, { ...d, reports: [{ n: 'JPMorgan', t: 'bmo' }] })!.b, 'JPMorgan reports before the open.');
  is(morning(1, { ...d, events: [{ t: '08:30:00', name: 'x', cat: 'jobs' }] })!.b, 'The jobs report is at 8:30 AM.'); is(morning(1, { ...d, early: '13:00:00' })!.b, 'The market closes early, at 1:00 PM.'); is(morning(1, { ...d, auctions: [{ t: '13:00:00', n: '2-year note' }] })!.b, 'The 2-year note auction is at 1:00 PM.');
  is(morning(1, { ...d, soon: [{ n: 'QQQ', what: 'options', left: 14, on: 'Mar 19' }] })!.b, 'Your QQQ options end on Mar 19.');
  is(evening(-2.4, -0.8), { t: 'You ended down 2.4%', b: 'QQQ fell 0.8%.' }); is(evening(null, 1), null);
});

Deno.test('the futures: fresh and with a percent, or nothing', () => {
  const t = Date.parse('2026-12-31T13:00:00Z'), q = (pct: number | null, at: string | null) => ({ symbol: 'NQ=F', regular_price: 27662.5, regular_change_pct: pct, regular_time: at });
  is([futures(q(-1.28, '2026-12-31T12:50:00Z'), t), futures(q(0, '2026-12-31T12:50:00Z'), t)], [-1.28, 0]);
  is([futures(q(null, '2026-12-31T12:59:00Z'), t), futures(q(-1.28, '2026-12-31T12:04:56Z'), t), futures(q(-1.28, null), t), futures(undefined, t)], [null, null, null, null]);
});

Deno.test('before a holiday, and QQQ when the futures stand still', () => {
  const d = (o: Partial<Day> = {}): Day => ({ ends: [], soon: [], reports: [], events: [], auctions: [], early: null, ...o }), t = Date.parse('2026-12-31T13:00:00Z');
  is([nextDay('2026-12-31'), nextDay('2027-01-15'), nextDay('2026-12-29')], ['2027-01-01', '2027-01-18', '2026-12-30']); is([shutOn('2026-12-31', '2027-01-01'), shutOn('2027-01-15', '2027-01-18')], ['tomorrow', 'on Monday']);
  is(morning(-1.28, d({ shut: 'tomorrow' })), { t: 'Nasdaq futures are down 1.3%', b: 'The market is closed tomorrow.' }); is(morning(0.4, d()), { t: 'Nasdaq futures are up 0.4%', b: 'Nothing on the calendar today.' });
  is(morning(0, d({ shut: 'on Monday', ends: ['Alpha'] }), -0.7), { t: 'Nasdaq futures are flat', b: 'Options on Alpha end today. The market is closed on Monday.' });
  is(morning(0, d({ shut: 'tomorrow', early: '13:00' }))!.b, 'The market closes early, at 1:00 PM. It is closed tomorrow.');
  is([morning(null, d(), -0.66)!.t, morning(null, d(), 0.02)!.t, morning(null, d(), null)], ['QQQ is down 0.7% before the open', 'QQQ is flat before the open', null]);
  const q = (p: number | null, at: string | null) => ({ symbol: 'QQQ', regular_price: 669.63, regular_change_pct: -0.75, regular_time: '2026-12-30T21:00:00Z', pre_change_pct: p, ext_time: at });
  is([before(q(-0.66, '2026-12-31T12:59:00Z'), t), before(q(-0.66, '2026-12-31T12:30:00Z'), t), before(q(null, '2026-12-31T12:59:00Z'), t), before(q(-0.66, '2026-12-30T21:30:00Z'), t), before(undefined, t)], [-0.66, null, null, null, null]);
});
