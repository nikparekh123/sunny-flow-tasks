/** The widgets' package: a day from before the open to the weekend. Made-up companies. */
import { assertEquals as is } from 'https://deno.land/std@0.224.0/assert/mod.ts';
import { dayOf, type NowPage, pack, type SavedDay } from './widget.ts';

const T = '2026-12-01', utc = (d: string, m: number) => new Date(Date.parse(`${d}T05:00:00Z`) + m * 6e4).toISOString(), tk = (n: string) => ({ Alpha: 'A' })[n] ?? null;
const L: [number, number][] = [[0, 0], [30, 500], [60, -250], [110, -100]];
const page = (o: Partial<NowPage> = {}): NowPage => ({ when: 'open', day: T, len: 390, now: 110, pct: -0.1, own: 100000, say: '', L, made: { by: 'Alpha', rows: [{ k: 'C', n: 'Gamma', p: 1.26 }] },
  E: [{ k: 'A', n: 'Alpha', m: 20, t: 'Alpha rose more than 5%', p: 6.1, g: 1 }, { k: 'B', n: 'Beta', m: 100, t: 'Beta fell more than 5%', p: -5.2, g: 0 }, { k: 'D', n: 'Delta', m: 105, t: 'Delta fell under its 50-day average', p: -1, tc: 1 }],
  soon: [{ m: 210, t: '1:00 PM', n: '2-year note auction', c: 'y' }, { m: 390, t: '4:00 PM', n: 'The close', c: 'd' }], step: [{ k: 'A', n: 'Alpha', q: 267 }], next: [{ w: 'Tomorrow', t: 'Alpha reports', s: 'You have 60 shares' }, { w: 'Jan 8', t: 'The jobs report', s: 'At 8:30 AM' }, { w: 'Jan 15', t: 'Puts end', s: '' }], ...o });
const saved: SavedDay = { day: '2026-11-30', len: 390, pct: 1.2, own: 100000, say: 'You ended up 1.2%, mostly Alpha.', L: [[0, 0], [390, 1200]], E: [], made: null };
const run = (p: NowPage, min: number, today = T, s: SavedDay | null = saved) => pack(p, 'B', s, today, min, utc, tk);

Deno.test('open: what just happened, the line in percent, what still comes', () => {
  const r = run(page(), 680);
  is([r.mode, r.say, r.pct, r.when, r.now], ['open', 'Beta fell more than 5%.', -0.1, '11:20 AM', 110]); is(r.L, [[0, 0], [30, 0.5], [60, -0.25], [110, -0.1]]); is(r.E, [[20, 1], [100, 0]]); is(r.R, [{ m: 210, c: 'y' }, { m: 390, c: 'd' }]);
  is(r.top, [{ n: 'Beta', p: -5.2 }, { n: 'Alpha', p: 6.1 }, { n: 'Gamma', p: 1.3 }]); is(r.step, { n: 'Alpha', q: 267 });
  is(r.next.map((x) => [x.w, x.t, x.today, x.to]), [['1:00 PM', '2-year note auction', true, '/now'], ['Tomorrow', 'Alpha reports', false, '/research/A'], ['Jan 8', 'The jobs report', false, '/now']]); is([r.next[0].at, r.next[2].at], [utc(T, 780), utc('2027-01-08', 510)]);
});
Deno.test('open, nothing for half an hour: the sentence of the day', () => { is(run(page({ now: 140 }), 710).say, 'You are down 0.1%, mostly Alpha.'); is(run(page({ now: 140, when: 'quiet', say: 'Nothing needs you.' }), 710).say, 'Nothing needs you.'); });
Deno.test('after the close the finished day, with its hour', () => { const r = run(page({ when: 'post', now: 390, soon: [], pct: -2.4 }), 1000); is([r.mode, r.when, r.say, r.R.length, r.pct], ['done', '4:00 PM', 'You ended down 2.4%, mostly Alpha.', 0, -2.4]); });
Deno.test('an early close', () => { is(run(page({ when: 'post', len: 210, now: 210, soon: [] }), 800).when, '1:00 PM'); });
Deno.test('before 8:00 AM still yesterday, by its name', () => { const r = run(page({ when: 'pre', L: [], E: [], pct: null }), 450); is([r.mode, r.when, r.say, r.pct], ['done', 'Monday', 'You ended up 1.2%, mostly Alpha.', 1.2]); });
Deno.test('from 8:00 AM the new day, no line yet', () => { const r = run(page({ when: 'pre', L: [], E: [], pct: null, soon: [{ m: 0, t: '9:30 AM', n: 'The open', c: 'i' }, { m: 210, t: '1:00 PM', n: 'An auction', c: 'y' }, { m: 390, t: '4:00 PM', n: 'The close', c: 'd' }] }), 483); is([r.mode, r.when, r.pct, r.L.length], ['pre', '8:00 AM', null, 0]); is(r.R, [{ m: 210, c: 'y' }, { m: 390, c: 'd' }]); is(r.next[0].t, 'An auction'); });
Deno.test('at the weekend the last market day', () => { const r = run(page({ when: 'weekend', L: [], E: [], say: 'Closed until Monday.', soon: [{ m: 0, t: 'Mon', n: 'x', c: 'y' }] }), 700, '2026-12-05', { ...saved, day: '2026-12-04' }); is([r.mode, r.when, r.pct, r.next[0].t], ['done', 'Friday', 1.2, 'Alpha reports']); });
Deno.test('a day in words back to its date', () => { is([dayOf('Friday', '2026-12-30'), dayOf('Wednesday', '2026-12-30'), dayOf('Jan 8', '2026-12-30'), dayOf('Tomorrow', '2026-12-31'), dayOf('later', T)], ['2027-01-01', '2027-01-06', '2027-01-08', '2027-01-01', null]); });
Deno.test('no money in it', () => { is(/\$|made|value|usd|own/.test(JSON.stringify(run(page(), 680))), false); });
Deno.test('when it asks again', () => {
  const g = (r: { again: string }) => r.again; is([g(run(page(), 680)), g(run(page(), 955))], [utc(T, 695), utc(T, 966)]);
  is(g(run(page({ when: 'post' }), 962)), utc(T, 986)); is(g(run(page({ when: 'post' }), 1000)), utc('2026-12-02', 481)); is(g(run(page({ when: 'weekend' }), 700, '2026-12-05')), utc('2026-12-07', 481)); is(g(run(page({ when: 'pre' }), 450)), utc(T, 481));
});
Deno.test('a page from the day before: its days are still right', () => {
  const p = page({ when: 'weekend', next: [{ w: 'Friday', t: 'Markets closed', s: '' }, { w: 'Tomorrow', t: 'Alpha reports', s: '' }, { w: 'Tuesday', t: 'An auction', s: '' }] }), r = pack(p, 'B', saved, '2026-12-05', 700, utc, tk, undefined, '2026-12-03');
  is(r.next.map((x) => [x.t, x.at]), [['An auction', utc('2026-12-08', 0)]]);
});
