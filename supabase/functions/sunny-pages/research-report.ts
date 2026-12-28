/**
 * What a read report adds to a company's page. A report arrives as rows in `report_facts` (part, item, period, value, unit,
 * words, page). A part with a missing number is left out: nothing is guessed. The names are listed in REPORT-FACTS.md.
 */
import { nyDate, r2, type Src } from './src.ts';
import { goalOf } from './stories-more.ts';
import { back } from './stories.ts';
import { prevDay } from './blend-cal.ts';

export interface Fact { part: string; item: string; period: string; value: number | null; unit: string | null; words: string | null }
type Rows = Fact[];
const MD = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const v = (R: Rows, part: string, item: string, period = '') => { const x = R.find((r) => r.part === part && r.item === item && r.period === period)?.value; return x == null ? null : Number(x); };
const w = (R: Rows, part: string, item: string, period = '') => R.find((r) => r.part === part && r.item === item && r.period === period)?.words ?? null;
/** Big dollars as the design writes them: $35.4B, $125B, $820M. */
export const BIG = (x: number) => { const a = Math.abs(x), s = x < 0 ? '−' : ''; return a >= 1e12 ? `${s}$${(a / 1e12).toFixed(2)}T` : a >= 1e11 ? `${s}$${+(a / 1e9).toFixed(1)}B` : a >= 1e9 ? `${s}$${(a / 1e9).toFixed(1)}B` : `${s}$${Math.round(a / 1e6)}M`; };
const show = (x: number, unit: string | null): string => (unit?.startsWith('C$') ? show(x, unit.slice(1)).replace('$', 'C$') : unit === '$B' ? BIG(x) : unit === '$' ? `${x < 0 ? '−' : ''}$${Math.abs(x).toFixed(2)}` : unit === '%' ? `${x < 0 ? '−' : ''}${+Math.abs(x).toFixed(1)}%` : (+x.toFixed(1)).toLocaleString('en-US').replace('-', '−'));
export const latest = (s: Src, t: string) => (s.reports ?? []).filter((r) => r.ticker === t && r.facts?.length).sort((a, b) => (String(a.report_date) < String(b.report_date) ? 1 : -1))[0] ?? null;

/** The one number its latest report calls its fair value. */
export const reportFair = (s: Src, t: string): number | null => { const r = latest(s, t); return r ? v(r.facts as Rows, 'report', 'fair_value') : null; };

export function reportOf(s: Src, t: string, price: number) {
  const r = latest(s, t); if (!r) return null;
  const R = r.facts as Rows, F = s.facts[t] ?? {}, T = s.targets[t] ?? {}, day = String(r.report_date), today = nyDate(s.now), age = Math.round((Date.parse(today) - Date.parse(day)) / 864e5);
  // last report: the tick is what was expected, or what it was before; the dot is what came in
  const last = [...new Set(R.filter((x) => x.part === 'quarter').map((x) => x.item))].map((item) => {
    const now = R.find((x) => x.part === 'quarter' && x.item === item && x.period === 'now'), exp = v(R, 'quarter', item, 'expected'), was = v(R, 'quarter', item, 'before'), ref = exp ?? was;
    if (now?.value == null || ref == null || !ref) return null;
    const good = v(R, 'quarter', item, 'good') ?? 1, pp = now.unit === '%', chg = r2(pp ? now.value - ref : ((now.value - ref) / Math.abs(ref)) * 100), a = show(ref, now.unit), say = w(R, 'quarter', item, 'before');
    return { l: now.words ?? item, v: show(now.value, now.unit), s: exp != null ? `${a} expected` : `${say === 'was' || !say ? `was ${a}` : `${a} ${say}`}${v(R, 'quarter', item, 'next') != null ? `, ${show(v(R, 'quarter', item, 'next')!, now.unit)} is next` : ''}`, x: chg, good: (chg >= 0 ? 1 : -1) === (good >= 0 ? 1 : -1) ? 1 : 0, o: v(R, 'quarter', item, 'order') ?? 99 };
  }).filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => a.o - b.o || Math.abs(b.x) - Math.abs(a.x)).slice(0, 5).map(({ o: _, ...x }) => x);
  // the business: sales and profit by year, what is kept of each dollar, where sales come from
  const years = (item: string) => R.filter((x) => x.part === 'year' && x.item === item && x.value != null && /^\d{4}$/.test(x.period)).sort((a, b) => +a.period - +b.period).slice(-4).map((x) => [x.period, Number(x.value)] as [string, number]);
  const biz = (['sales', 'profit'] as const).map((k) => {
    const Y = years(k); if (Y.length < 2) return null;
    const a = Y[Y.length - 2][1], z = Y[Y.length - 1][1], g = a > 0 ? (z / a - 1) * 100 : null, name = k === 'sales' ? 'Sales' : 'Profit', unit = R.find((x) => x.part === 'year' && x.item === k)?.unit ?? '$B';
    // the last full year is named: for most it is not the year we are in
    const yr = Y[Y.length - 1][0], on = yr < day.slice(0, 4) ? `in ${yr}` : `in its ${yr} year`;
    return { l: name, v: show(z, unit), y: Y, s: g == null ? (z >= 0 ? 'A profit, after a loss' : a < 0 && z > a ? `A smaller loss than in ${Y[Y.length - 2][0]}` : `A loss ${on}`) : z < 0 ? `A loss ${on}` : g >= 90 && g < 110 ? (g < 100 ? 'Nearly double the year before' : 'Double the year before') : Math.round(Math.abs(g)) ? `${g >= 0 ? 'Up' : 'Down'} ${Math.round(Math.abs(g))}% ${on}` : `Flat ${on}` };
  });
  const kept = v(R, 'dollar', 'kept'), dol = ['make', 'run', 'other'].map((k) => v(R, 'dollar', k)), fine = kept != null && dol.every((x) => x != null && x >= 0) && Math.abs(kept + dol.reduce((a, b) => a! + b!, 0)! - 100) <= 2;
  const mix = R.filter((x) => x.part === 'mix' && x.value != null).map((x) => ({ l: x.words ?? x.item, v: Math.round(Number(x.value)) })).sort((a, b) => b.v - a.v).slice(0, 4), mixOk = mix.length > 1 && Math.abs(mix.reduce((a, x) => a + x.v, 0) - 100) <= 3;
  const score = (['growth', 'profit', 'cash'] as const).map((k) => ({ l: k[0].toUpperCase() + k.slice(1), v: v(R, 'score', k) })).filter((x) => x.v != null);
  // price for $1: the report's own years, with this year and the forecasts worked out again at today's price
  const was = v(R, 'report', 'price'), again = was ? price / was : 1;
  const ratio = Object.fromEntries((['pe', 'ps', 'pfcf'] as const).map((k) => [k, R.filter((x) => x.part === 'ratio' && x.item === k && x.value != null).sort((a, b) => (a.period < b.period ? -1 : 1)).slice(0, 5).map((x) => { const y = x.period.slice(0, 4), live = v(R, 'report', 'year') ?? +day.slice(0, 4); return [y, +(Number(x.value) * (+y >= live ? again : 1)).toFixed(2), x.period.endsWith('e') ? 1 : 0]; })]).filter((x) => (x[1] as unknown[]).length >= 3));
  const fair = v(R, 'report', 'fair_value'), high = v(R, 'report', 'target_high') ?? T.high ?? F.tHigh ?? null;
  const buy = v(R, 'rating', 'buy') ?? T.buy ?? null, hold = (v(R, 'rating', 'hold') ?? T.hold ?? 0) as number, sell = (v(R, 'rating', 'sell') ?? T.sell ?? 0) as number, up = v(R, 'rating', 'raised') ?? F.up30 ?? null, cut = v(R, 'rating', 'cut') ?? F.down30 ?? null;
  const side = (p: string) => R.filter((x) => x.part === p && x.words).sort((a, b) => +a.item - +b.item).slice(0, 4).map((x) => x.words!);
  const news = R.filter((x) => x.part === 'news' && x.words && /^\d{4}-\d\d-\d\d$/.test(x.period)).sort((a, b) => +a.item - +b.item).slice(0, 3).map((x) => ({ d: MD(x.period), h: x.words!, c: Math.sign(x.value ?? 0) }));
  const next = nextOf(s, t, today), usual = v(R, 'report', 'usual_move');
  if (next) news.unshift({ d: MD(next.d), h: `Next report${next.est ? ', a guess at the day' : ''}.${usual ? ` It usually moves the price about ${Math.round(usual)}%` : ''}`.replace(/\.$/, ''), c: 2 });
  const G = R.find((x) => x.part === 'goal' && x.period === 'now' && x.value != null), before = G ? v(R, 'goal', G.item, 'before') : null;
  const path = G ? R.filter((x) => x.part === 'goal' && x.item === G.item && /^\d{4}$/.test(x.period) && x.value != null).sort((a, b) => +a.period - +b.period).map((x) => Number(x.value) / 1e9) : [];
  const profit = G ? R.filter((x) => x.part === 'goal' && x.item === G.item && /^\d{4}$/.test(x.period) && x.value != null).map((x) => x.period).sort().map((p) => v(R, 'year', 'profit', p)).filter((x): x is number => x != null).map((x) => Number(x) / 1e9) : [];
  const when = G ? w(R, 'goal', G.item, 'when') ?? 'next year' : '';
  const goal = G && before != null && path.length >= 2 ? { words: `It now expects ${BIG(Number(G.value))} of ${G.words ?? 'sales'} ${when}, not ${BIG(before)}`, name: (G.words ?? 'Sales').replace(/^./, (x) => x.toUpperCase()), now: Number(G.value) / 1e9, before: before / 1e9, unit: 'B', path: [...path, Number(G.value) / 1e9], profit: profit.length === path.length ? profit : null, from: null, to: (path.length - 1) / path.length, when } : step(s, t);
  const lastDay = w(R, 'report', 'last_quarter');
  return {
    at: day, old: age > 10 ? age : null, atS: MD(day), lastS: lastDay ? MD(lastDay) : null, last, biz: biz.filter(Boolean), dollar: fine ? { kept: Math.round(kept!), p: dol.map((x) => Math.round(x!)) } : null, mix: mixOk ? mix : null, score: score.length === 3 ? score : null,
    ratio: Object.keys(ratio).length ? ratio : null, now: String(v(R, 'report', 'year') ?? day.slice(0, 4)), fair, high, analysts: buy != null && buy + hold + sell > 0 ? { buy, hold, sell, up, cut } : null, pro: side('for'), con: side('against'), news, goal, headline: w(R, 'report', 'headline'),
  };
}
/** A goal it raised or cut, when the report has no earlier years to draw it from: the goal before, and since the day it said so. */
function step(s: Src, t: string) {
  const G = goalOf(s, t); if (!G) return null;
  const N = 60, day = Date.parse(G.day), z = Date.parse(nyDate(s.now)), since = back(G.day, 3), from = prevDay(since), a = Date.parse(since), k = Math.max(3, Math.min(N - 4, Math.round(((day - a) / (z - a)) * N)));
  return { words: `It ${G.up ? 'raised' : 'cut'} its ${G.words} to ${G.txt[0]}, from ${G.txt[1]}`, name: G.name, now: G.good ? 1 : 0, before: G.good ? 0 : 1, level: G.was, now1: G.now, val: G.val, unit: G.u as string, path: Array.from({ length: N }, (_, i) => (i < k ? G.was : G.now)), profit: null, from: from as string | null, to: undefined as number | undefined, when: MD(since) };
}
/** Its next report: the day, and whether the day is only a guess. */
export function nextOf(s: Src, t: string, today: string): { d: string; est: boolean; when: string | null } | null {
  const e = s.earnings.filter((x) => x.t === t && x.d >= today).sort((a, b) => (a.d < b.d ? -1 : 1))[0];
  return e ? { d: e.d, est: e.est, when: e.when } : null;
}
