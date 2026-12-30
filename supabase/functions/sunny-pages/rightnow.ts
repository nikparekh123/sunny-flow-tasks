/**
 * The page Right now (Nik, 29 December 2026): the day as one line, what touched his account and when, and what still comes.
 * Only what touches the account gets in: a big move, an average crossed, a new high or low of the year, a step, the hedge, a report, a number
 * or an auction that moves rates. Nothing here is drawn that was not measured: a market with no prices is left out.
 */
import { booksOf, dayOf, money, nameOf, nyDate, nyParts, sum, type Acct, type Day, type NameDay, type Src } from './src.ts';
import { closes, context, few, pc, plans, quote, r1, r2, type Ctx, type Name } from './blend-base.ts';
import { early, holiday, md, nextDay, plus, trading, wdl } from './blend-cal.ts';
import { canBuy, canSell } from './blend-book.ts';
import { reports } from './blend-world.ts';
import { hedge } from './forecast-sums.ts';
import { CLOSE, hits, nextOf } from './coverage-rules.ts';
import { steps } from './steps.ts';
import { minutes, type Line } from './tape.ts';
import { valueOf } from './home.ts';

/** The markets of the night: the symbol, its name, its gray. China's futures have no free source: FXI, the American fund of big Chinese companies, stands in, from 4:00 (Nik, 29 December 2026). */
const NIGHT: [string, string, string][] = [['NQ=F', 'Nasdaq futures', '#C6C8CD'], ['ES=F', 'S&P futures', '#A3A6AD'], ['^GDAXI', 'Germany', '#8B8E95'], ['^FTSE', 'UK', '#777A82'], ['FXI', 'China, FXI', '#6C6F77'], ['^NSEI', 'India', '#6C6F77']];
export const FROM = 180, BELL = 570;   // 3:00 and 9:30 in New York, in minutes of the day
/** What made the day: how many companies have a row of their own, and from how many dollars up. How many the row of the others opens to, and how many stand under Also today. */
export const ROWS = 5, LEAST = 500, MORE = 10, ALSO = 3;
/** What is written down during the day because the sources forget it: the night's lines, last night's highs and lows of the year, and the minute something was first seen. */
export interface Night { d: string; M: Record<string, [number, number][]>; hl: Record<string, [number, number]>; pm: Record<string, { m: number; l: number }>; hg: number | null }

/** The prices of one symbol on a day: minute of the day in New York, price. A five-minute price is the one at the end of its five minutes. */
function path(q: Line | undefined, day: string): [number, number][] {
  if (!q?.dayT || q.day.length < 2) return [];
  const a = nyParts(new Date(q.dayT[0] * 1000).toISOString()), M = minutes(q), end = M[M.length - 1], shift = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${a.day}T00:00:00Z`)) / 60000);
  return q.day.map((p, i): [number, number] => [a.min + Math.min(end, M[i] + 5) - shift, p]).filter(([m]) => m >= 0 && m < 1440);
}
/** Written down again at every build; pure, so the same prices give the same record. */
export function nightNow(s: Src, was: Night | null): Night | null {
  const { day, min } = nyParts(s.now); if (!trading(day) || min < FROM) return was;
  const o: Night = was?.d === day ? { ...was, M: { ...was.M }, hl: { ...was.hl }, pm: { ...was.pm } } : { d: day, M: {}, hl: {}, pm: {}, hg: null };
  if (min < BELL + 15) for (const [t] of NIGHT) { const q = s.tape[t], P = q?.prev ? path(q, day).filter(([m]) => m >= FROM && m <= BELL).map(([m, p]): [number, number] => [Math.round(m) - FROM, r2((p / q.prev! - 1) * 100)]).filter((x, i, A) => i === A.length - 1 || A[i + 1][0] !== x[0]) : []; if (P.length > 1 && P.length >= (o.M[t]?.length ?? 0)) o.M[t] = P; }
  // before the bell: the highs and lows of the year without today
  if (min < BELL && !Object.keys(o.hl).length) for (const [t, f] of Object.entries(s.facts)) if (f?.hi && f?.lo) o.hl[t] = [f.hi, f.lo];
  if (min >= 240 && min < BELL) for (const [t, m] of Object.entries(s.market)) { const v = Number(m?.pre_change_pct), l = Math.abs(v) >= 10 ? 10 : Math.abs(v) >= 5 ? 5 : 0; if (l && m.ext_time && nyDate(m.ext_time) === day && !(o.pm[t] && o.pm[t].l * Math.sign(v) >= l * Math.sign(v) && Math.sign(o.pm[t].l) === Math.sign(v))) o.pm[t] = { m: min, l: l * Math.sign(v) }; }
  if (o.hg == null && hedge(s, 'T')?.drift) o.hg = min;
  return o;
}

/** `g` good for him: his whole position is up today. `x` what happened, in the few words of a row, and `r` how rare that is (1 the rarest). */
export interface Ev { m: number; k: string; n: string; t: string; s: string; v: number | null; p: number | null; tc?: 1; w?: string; g?: 0 | 1; x?: string; r?: number }
const hm = (t: string) => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const EVN: Record<string, [string, string]> = { inflation: ['Inflation numbers', 'Inflation'], jobs: ['The jobs report', 'Jobs'], rates: ['The Fed decides', 'The Fed'], pce: ['Inflation numbers', 'Inflation'], gdp: ['Growth numbers', 'Growth'], retail: ['Shops report sales', 'Shops'], producer: ['Producer prices', 'Prices'] };
const $K = (k: number) => `$${k.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;

export function rightNow(s: Src, acct: Acct) {
  const x = context(s, acct); if (!x) return null;
  const d = dayOf(s, acct), on = d.day, len = early(on) ? 210 : 390, live = x.mo === 'open', shut = x.mo === 'weekend', pre = x.mo === 'pre', min = live ? Math.max(1, x.min - BELL) : len, known = on === x.lday;
  const value = acct === 'T' ? valueOf(s, 'S') + valueOf(s, 'N') : valueOf(s, acct), E = pre || shut || !known ? [] : events(x, d, on, min), N = night(s, pre ? x.day : on);
  if (pre) E.push(...before(x));
  E.sort((p, q) => p.m - q.m || Math.abs(p.p ?? 0) - Math.abs(q.p ?? 0));
  const R = steps(s, acct, x.N.map((n) => ({ t: n.t, price: Number(n.c.price), iv: n.c.ivUsual ?? n.c.iv ?? null, move: n.c.iv ?? n.c.ivUsual ?? n.c.iv1y ?? null })));
  const step = Object.entries(R).map(([k, L]) => ({ k, n: x.by.get(k)!.nm, q: sum(L.filter((o) => o.awake), (o) => sum(hits(o), (h) => h.q)) })).filter((o) => o.q > 0).sort((p, q) => x.by.get(q.k)!.w - x.by.get(p.k)!.w);
  const when = pre ? 'pre' : shut ? 'weekend' : live ? (E.length ? 'open' : 'quiet') : 'post', q = quote(s, 'QQQ').d, v = d.pct == null ? null : r1(d.pct), u = q == null ? null : r1(q);
  for (const e of E) { const o = d.names.find((n) => n.t === e.k), w = o && !pre ? whole(o) : 0; e.g = (Math.abs(w) >= 1 ? w : e.v || (e.p ?? 0)) > 0 ? 1 : 0; }
  const C = comes(x, pre ? 0 : live ? min : null, len), M = known && !pre && !shut ? madeOf(x, d, E, new Set(step.map((o) => o.k))) : null;
  const close = near(x, R, E, pre || shut || !known), held = [...E, ...close, ...step, ...(M ? [...M.rows, ...M.rest.L] : [])].map((o) => o.k).filter((k, i, A) => x.by.has(k) && A.indexOf(k) === i);
  return {
    when, day: on, dl: on === x.day ? 'today' : `on ${wdl(on)}`, om: pre ? Math.min(BELL, Math.max(FROM + 1, x.min)) - FROM : BELL - FROM, now: min, len, value, usd: known ? d.usd : null, pct: v, own: d.own == null ? null : Math.round(d.own),
    say: shut ? `Closed until ${wdl(nextDay(x.lday))}.` : when === 'post' && v != null ? `You ended ${v === 0 ? 'flat' : `${v > 0 ? 'up' : 'down'} ${pc(Math.abs(v), false)}`}${u == null ? '' : v === u ? ', the same as QQQ' : v > u ? ', better than QQQ' : ', worse than QQQ'}.` : when === 'quiet' ? (step.length ? `${step[0].n} has a step ready.` : 'Nothing needs you.') : '',
    L: pre || shut || !known ? [] : line(s, acct, on, min, d.usd), M: shut ? [] : N, E, soon: shut ? week(x) : C.rings, step, next: C.next, near: close,
    /** which accounts hold a company, so a press opens it in one that has it */ in: Object.fromEntries(held.map((k) => [k, [...new Set(s.holdings.filter((h) => h.ticker === k && h.leg !== 'hedge' && h.qty).map((h) => h.book_id))].sort().join('')])),
    ...((when === 'open' || when === 'post') && known ? { drive: drive(x, d), vs: v == null || u == null ? null : { t: pc(r1(v - u)), s: `You are ${v === 0 ? 'flat' : `${v > 0 ? 'up' : 'down'} ${pc(Math.abs(v), false)}`}, QQQ ${u === 0 ? 'is flat' : `${Math.sign(u) === Math.sign(v) ? '' : u > 0 ? 'is up ' : 'is down '}${pc(Math.abs(u), false)}`}`, b: [Math.abs(v), Math.abs(u)] } } : {}),
    /** The list that adds up to `usd`, and who did it. */ made: M,
    h: pre ? 'Overnight' : shut ? 'This weekend' : live ? 'Today so far' : 'How the day went',
    none: live ? 'A quiet day. Nothing moved more than 5% or crossed an average.' : pre || shut ? 'Nothing happened that touches your book.' : 'A quiet day. Nothing moved more than 5% or crossed an average.',
  };
}
const whole = (n: NameDay) => n.sh + n.cb + n.cs + n.pb + n.ps;
/** Every company of a day: its shares, its options and both together, in whole dollars, biggest first, up or down. */
export interface One { k: string; n: string; sh: number; op: number; v: number; /** its move, in percent */ p: number | null; only: string }
const good = (v: number, p: number | null): 0 | 1 => ((v || (p ?? 0)) > 0 ? 1 : 0);
export function allOf(x: Ctx, d: Day): One[] {
  const only = (t: string, op: number, sh: number) => { const H = (x.by.get(t)?.H ?? []).filter((h) => h.qty), c = H.some((h) => h.kind === 'call'), p = H.some((h) => h.kind === 'put'); return !(op || c || p) ? 'Shares only' : sh || H.some((h) => h.kind === 'share') ? '' : p ? 'Options only' : 'Calls only'; };
  return d.names.map((n) => { const m = x.by.get(n.t)?.mv.d, sh = Math.round(n.sh), v = Math.round(whole(n)), op = v - sh; return { k: n.t, n: x.by.get(n.t)?.nm ?? nameOf(x.s, n.t), sh, op, v, p: m == null ? null : r1(m), only: only(n.t, op, sh) }; })
    .filter((n) => n.v || n.sh || x.by.has(n.k)).sort(first5);
}
export const first5 = (p: One, q: One) => Math.abs(q.v) - Math.abs(p.v) || (p.n < q.n ? -1 : 1);
/** Which companies get a row, and what stays for the row of the others. Nothing is scaled: what is lost by rounding to whole dollars (one or two) goes to the smallest ones. */
export function rowsOf(A: One[], usd: number, he: number) {
  const top = A.filter((n) => Math.abs(n.v) >= LEAST).slice(0, ROWS).map((n) => ({ ...n })), has = new Set(top.map((n) => n.k)), rest = A.filter((n) => !has.has(n.k)), L = rest.filter((n) => Math.abs(n.v) >= LEAST).slice(0, MORE);
  let left = usd - he - sum(top, (n) => n.v); if (!rest.length && left && top.length) { top[0].v += left; top[0][top[0].op ? 'op' : 'sh'] += left; left = 0; }
  if (rest.length === L.length && L.length) L[0] = { ...L[0], v: L[0].v + left - sum(L, (n) => n.v) };
  return { top, has, rest: { c: rest.length, v: left, L: L.map((n) => ({ k: n.k, n: n.n, v: n.v })), few: rest.length - L.length, fv: rest.length > L.length ? left - sum(L, (n) => n.v) : 0 } };
}
/** One thing a row, the rarest first. A big move needs no words where the move itself stands (`big`). */
export const evOf = (E: Ev[], t: string, big: boolean, more: { x: string; r: number }[] = []) => [...E.filter((e) => e.k === t && e.x && (big || e.r !== 6)).map((e) => ({ x: e.x!, r: e.r! })), ...more].sort((p, q) => p.r - q.r)[0] ?? null;
/** Companies without a row where something happened, the rarest first. */
export const alsoOf = (E: Ev[], A: One[], has: Set<string>, ev: (t: string) => { x: string; r: number } | null) => [...new Set(E.map((e) => e.k))].filter((k) => !has.has(k) && A.some((n) => n.k === k)).map((k) => ({ o: A.find((n) => n.k === k)!, e: ev(k)! })).sort((p, q) => p.e.r - q.e.r || Math.abs(q.o.p ?? 0) - Math.abs(p.o.p ?? 0)).slice(0, ALSO).map(({ o, e }) => ({ k: o.k, n: o.n, p: o.p, g: good(o.v, o.p), t: e.x }));
export const hedged = (s: Src, a: Acct, he: number) => !!he || s.holdings.some((h) => h.leg === 'hedge' && h.qty && (booksOf(a) as string[]).includes(h.book_id));
/** What made the day: every row is the whole position (shares, calls and puts), and all rows together are exactly the account's change. */
function madeOf(x: Ctx, d: Day, E: Ev[], ready: Set<string>) {
  const A = allOf(x, d), he = d.hedge, { top, has, rest } = rowsOf(A, d.usd, he);
  /** The rarest first: a step ready, a year's high or low, its 200-day average, enough to sell or buy calls, its 50-day average. */
  const ev = (t: string, big: boolean) => {
    const n = x.by.get(t), L: { x: string; r: number }[] = []; if (ready.has(t)) L.push({ x: 'Step ready', r: 1 });
    if (n && canSell(n, 'd')) L.push({ x: 'Enough to sell calls', r: 4 }); else if (n && canBuy(n, 'd')) L.push({ x: 'Enough to buy calls', r: 4 }); return evOf(E, t, big, L);
  };
  // who did it: the biggest ones that went the way of the day, two when the second one did at least half as much
  const way = Math.sign(d.usd), P = [...A.map((n) => ({ n: n.n, v: n.v })), { n: 'the hedge', v: he }].filter((n) => Math.sign(n.v) === way && Math.abs(n.v) >= LEAST).sort((p, q) => Math.abs(q.v) - Math.abs(p.v)), by = P.slice(0, P[1] && Math.abs(P[1].v) >= Math.abs(P[0].v) / 2 ? 2 : 1).map((n) => n.n).join(' and ');
  return {
    by, rows: top.map((n) => { const e = ev(n.k, false); return { ...n, ev: e ? { t: e.x, g: good(n.v, n.p) } : null }; }),
    hedge: hedged(x.s, x.a, he) ? { v: he, ev: E.some((e) => e.k === 'hedge') ? { t: 'It has drifted', g: 0 } : null } : null, rest, also: alsoOf(E, A, has, (k) => ev(k, true)),
  };
}
/** The account's change since the last close, reading by reading (every five minutes). It starts at nothing, which is last night's close, and ends on the same number every page shows. */
function line(s: Src, a: Acct, day: string, min: number, usd: number): [number, number][] {
  const B = booksOf(a) as string[], at = new Map<number, number[]>();
  // the reading of 9:30 itself is left out: options have no real prices yet in that minute
  for (const k of s.ticks ?? []) { if (!B.includes(k.book_id)) continue; const p = nyParts(k.at), m = p.min - BELL; if (p.day === day && m >= 5 && m <= min) at.set(m, [...(at.get(m) ?? []), Number(k.made) || 0]); }
  const L = [...at].filter(([m, v]) => v.length === B.length && m < min).sort((p, q) => p[0] - q[0]).map(([m, v]): [number, number] => [m, Math.round(v.reduce((x, y) => x + y, 0))]);
  return [[0, 0], ...L, [min, usd]];
}
/** The markets from 3:00 to 9:30, in percent since their own last close. `e` = its market closed before that. FXI trades little before the bell, so a pause is not its close. */
function night(s: Src, day: string) {
  const K = s.night?.d === day ? s.night.M : {}, now = nyParts(s.now), top = now.day === day ? Math.min(BELL, now.min) - FROM : BELL - FROM;
  return NIGHT.map(([t, n, c]) => { const p = K[t] ?? []; return { n, c, p, e: t !== 'FXI' && p.length > 1 && p[p.length - 1][0] < top - 40 ? 1 : 0 }; }).filter((l) => l.p.length > 1 && (!l.e || l.n === 'India'));
}
/** The averages of a company as the day began, the way Home counts them: over its average means the last price is at or over it, with today inside. */
function averages(x: Ctx, n: Name, still: boolean) {
  const L = closes(x.s, n.t).filter((c) => still || c[0] < x.sess).map((c) => c[1]), last = L[L.length - 1], mean = (A: number[]) => sum(A, (v) => v) / A.length;
  return [50, 200].filter((k) => L.length >= k).map((k) => { const y = mean(L.slice(-k)); return { k, at: still ? y : mean(L.slice(-(k - 1))), over: last >= y }; });
}
/** Two prices in a row on the other side, so five minutes: that is a crossing. Gives the minute of the first one. */
const first = (P: [number, number][], ok: (p: number) => boolean, now: number | null) => { const i = P.findIndex(([, p], j) => ok(p) && (j < P.length - 1 ? ok(P[j + 1][1]) : now != null && ok(now))); return i < 0 ? null : Math.max(0, Math.round(P[i][0]) - BELL - 5); };
const paid = (n: Name) => { const c = n.sh > 0 ? n.c.avgCost : null, p = c ? Math.round((n.c.price / c - 1) * 100) : null; return p == null ? '' : p === 0 ? 'About what you paid' : `${Math.abs(p)}% ${p > 0 ? 'over' : 'under'} what you paid`; };

function events(x: Ctx, d: ReturnType<typeof dayOf>, on: string, min: number): Ev[] {
  const s = x.s, made = new Map(d.names.map((n) => [n.t, n])), O: Ev[] = [], hl = s.night?.d === on ? s.night.hl : s.factsAt && nyDate(s.factsAt) === on && nyParts(s.factsAt).min < BELL ? Object.fromEntries(Object.entries(s.facts).map(([t, f]) => [t, [f?.hi, f?.lo]])) : {};
  for (const n of x.N) {
    const q = s.tape[n.t], P = path(q, on).filter(([m]) => m >= BELL && m <= BELL + min + 5), m = n.mv.d, prev = q?.prev; if (P.length < 2 || !prev || m == null) continue;
    const px = n.c.price as number, me = made.get(n.t), mine = me ? (n.sh ? me.sh : me.sh + me.cb + me.cs + me.pb + me.ps) : null;
    const big = [10, -10, 5, -5].map((l) => ({ l, m: first(P, (p) => { const g = (p / prev - 1) * 100; return l > 0 ? g >= l : g <= l; }, (1 + m / 100) * prev) })).filter((b) => b.m != null).sort((p, w) => Math.abs(w.l) - Math.abs(p.l) || w.m! - p.m!)[0] ?? null;
    const A = averages(x, n, false).map((a) => ({ ...a, m: first(P, (p) => p >= a.at !== a.over, px) })).filter((a) => a.m != null).sort((p, w) => w.k - p.k), H = closes(s, n.t).length >= 245 ? hl[n.t] : null;
    const year = H ? [{ up: true, m: first(P, (p) => p > H[0], px) }, { up: false, m: first(P, (p) => p < H[1], px) }].find((y) => y.m != null) ?? null : null;
    if (!big && !A.length && !year) continue;
    const a = A[0], back = a && (px >= a.at) === a.over, say: string[] = [];
    if (big && year) say.push(`A new 52-week ${year.up ? 'high' : 'low'}`);
    if (a && (big || year)) say.push(back ? `Crossed its ${a.k}-day average and came back` : `${a.over ? 'Under' : 'Over'} its ${a.k}-day average`);
    if (big && me && say.length < 2) {
      const lost = -me.sh, by = ([['puts', me.pb], ['calls', me.cs]] as [string, number][]).sort((p, w) => w[1] - p[1])[0];
      if (canSell(n, 'd')) say.push('Up enough to sell calls'); else if (m < 0 && by[1] >= Math.max(100, lost * 0.1)) say.push(`Its ${by[0]} made ${money(by[1])}`); else if (canBuy(n, 'd')) say.push('Down enough to buy');
    }
    if (!say.length) say.push(big ? paid(n) || (n.sh ? '' : 'You hold calls only') : year ? `It was ${year.up ? 'under' : 'over'} it yesterday` : back ? `It is back ${a.over ? 'over' : 'under'} it now` : `It was ${a.over ? 'over' : 'under'} it yesterday`);
    const t = big ? `${n.nm} ${big.l > 0 ? 'rose' : 'fell'} more than ${Math.abs(big.l)}%` : year ? `${n.nm} made a new 52-week ${year.up ? 'high' : 'low'}` : `${n.nm} ${a.over ? 'fell under' : 'rose over'} its ${a.k}-day average`;
    const few = year ? [`A new 52-week ${year.up ? 'high' : 'low'}`, 2] : a ? [`${back ? 'Back ' : ''}${px >= a.at ? (back ? 'over' : 'Over') : back ? 'under' : 'Under'} its ${a.k}-day average`, a.k === 200 ? 3 : 5] : [`${big!.l > 0 ? 'Rose' : 'Fell'} more than ${Math.abs(big!.l)}%`, 6];
    O.push({ x: few[0] as string, r: few[1] as number, m: Math.min(min, (big ?? year ?? a)!.m!), k: n.t, n: n.nm, t, s: say.filter(Boolean).join('. '), v: mine == null ? null : Math.round(mine), p: r1(m), ...(big ? {} : { tc: 1 as const }) });
  }
  // a step counts only at a close above it, so it can only come at the close
  // a report before the bell shows at the bell: its minute is not known, and the bell is when it reaches his line
  for (const r of s.earnings.filter((r) => r.d === on && x.by.has(r.t) && (r.when === 'bmo' || (r.when === 'amc' && (s.facts[r.t]?.said ?? []).includes(on))))) {
    const n = x.by.get(r.t)!, me = made.get(r.t), am = r.when === 'bmo', was = O.find((o) => o.k === r.t); if (!am && min < 390) continue;
    if (was && am) { was.s = `It reported before the open. ${was.s}`.trim(); continue; }
    O.push({ x: `Reported ${am ? 'before the open' : 'after the close'}`, r: 7, m: am ? 0 : min, k: r.t, n: n.nm, t: `${n.nm} reported`, s: am ? 'Before the open' : 'After the close', v: me ? Math.round(me.sh) : null, p: n.mv.d == null ? null : r1(n.mv.d), tc: 1, w: am ? 'Before the open' : 'After the close' });
  }
  O.push(...rates(x, on, min, made.get('TLT')?.sh ?? null));
  const h = s.night?.d === on && s.night.hg != null && x.a !== 'S' ? hedge(s, x.a) : null; if (h?.drift) O.push({ m: Math.max(0, s.night!.hg! - BELL), k: 'hedge', n: 'The hedge', t: 'The hedge has drifted', s: `${Math.abs(h.asked - h.has).toLocaleString('en-US')} ${h.has > h.asked ? 'more' : 'less'} QQQ than it should be`, v: null, p: null });
  return O;
}
/** The numbers and the auctions of a day that move rates, once their minute has passed. They are here because of TLT. */
function rates(x: Ctx, on: string, min: number, tlt: number | null): Ev[] {
  if (!x.by.has('TLT')) return [];
  const n = x.by.get('TLT')!, P = path(x.s.tape.TLT, on), then = (m: number) => { const i = P.findIndex(([t]) => t >= BELL + m); return i < 0 ? null : P[i][1]; };
  const since = (m: number) => { const a = m < 0 ? x.s.tape.TLT?.prev : then(m), g = a ? (n.c.price / a - 1) * 100 : null; return g == null || m > min - 5 ? 'Rates matter most to TLT' : Math.abs(g) < 0.05 ? 'TLT has barely moved since' : `TLT is ${g > 0 ? 'up' : 'down'} ${pc(Math.abs(g), false)} since`; };
  return coming(x, on).filter((o) => o.m <= min && o.m >= -BELL + FROM).map((o) => ({ x: o.n0, r: 8, m: o.m, k: 'TLT', n: o.n0, t: o.y != null ? `The ${o.n.replace(' auction', '')} sold at ${o.y.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 })}%` : o.done, s: since(o.m), v: tlt == null ? null : Math.round(tlt), p: n.mv.d == null ? null : r1(n.mv.d), tc: 1 as const }));
}
/** What is planned on a day that moves rates: the government's numbers and Treasury's auctions, by the minute after the bell. */
function coming(x: Ctx, day: string) {
  const G = plans(x.s).filter((r) => r.d === day && r.t && EVN[r.cat]).map((r) => ({ m: hm(r.t) - BELL, n: EVN[r.cat][0], n0: EVN[r.cat][1], y: null as number | null, done: r.cat === 'rates' ? 'The Fed decided' : `${EVN[r.cat][0]} came out` }));
  const A = (x.by.has('TLT') ? x.s.auctions ?? [] : []).filter((a) => a.d === day).map((a) => ({ m: hm(a.t) - BELL, n: `${a.n} auction`, n0: `${a.n.split('-')[0]}-year auction`, y: a.y, done: `The ${a.n} auction is over` }));
  return [...G, ...A].sort((p, q) => p.m - q.m);
}
/** Before the bell: his companies that already moved by five percent, at the minute it was first seen, and a number that came out. */
function before(x: Ctx): Ev[] {
  const pm = x.s.night?.d === x.day ? x.s.night.pm : {}, m0 = x.min - BELL;
  const O = x.N.filter((n) => n.mv.p != null && Math.abs(n.mv.p) >= 5 && pm[n.t]).map((n): Ev => { const p = n.mv.p!, l = Math.abs(p) >= 10 ? 10 : 5, r = x.s.earnings.some((e) => e.t === n.t && e.d === x.day && e.when === 'bmo'), v = n.sh * n.c.price * (p / 100); return { m: Math.min(m0, pm[n.t].m - BELL), k: n.t, n: n.nm, t: `${n.nm} is ${p > 0 ? 'up' : 'down'} more than ${l}%`, s: r ? 'It reports this morning' : 'Before the open', v: n.sh ? Math.round(v) : null, p: r1(p) }; });
  return [...O, ...coming(x, x.day).filter((o) => o.m <= m0).map((o): Ev => ({ m: o.m, k: 'TLT', n: o.n0, t: o.done, s: 'Rates matter most to TLT', v: null, p: null, tc: 1 }))];
}
/** The rings on the line (what still comes today) and the card Coming up. `m` null: the day is over. */
function comes(x: Ctx, m: number | null, len: number) {
  const day = x.mo === 'post' ? x.lday : x.day, today = m == null ? [] : coming(x, day).filter((o) => o.m > (x.mo === 'pre' ? x.min - BELL : m) && o.m <= len), at = (k: number) => { const t = BELL + k, h = Math.floor(t / 60); return `${((h + 11) % 12) + 1}:${String(t % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
  const rings = m == null ? [] : [...(x.mo === 'pre' ? [{ m: 0, t: '9:30 AM', n: 'The open', s: 'Open', c: 'i' }] : []), ...today.map((o) => ({ m: o.m, t: at(o.m), n: o.n, s: o.n.includes('auction') ? 'Auction' : o.n0, c: 'y' })), { m: len, t: at(len), n: 'The close', s: 'Close', c: 'd' }];
  const wh = (d: string) => (d === x.day ? 'Today' : d === plus(x.day, 1) ? 'Tomorrow' : d < plus(x.day, 7) ? wdl(d) : md(d)), K: { o: string; w: string; t: string; s: string; y?: 1; m?: number }[] = today.map((o) => ({ o: `${day}${String(1000 + o.m)}`, w: at(o.m), t: o.n, s: 'Rates matter most to TLT', y: 1, m: o.m }));
  // the next days: numbers and auctions, reports, puts that end, days the market is closed or short
  let far = plus(day, 0); for (let i = 0; i < 40; i++) { far = plus(far, 1); const c = coming(x, far)[0]; if (c) { K.push({ o: `${far}${String(1000 + c.m)}`, w: wh(far), t: c.n, s: `At ${at(c.m)}`, y: 1 }); break; } }
  const R = reports(x).filter((r) => r.d > x.lday || (r.d === x.day && x.mo !== 'post') || (r.d === x.lday && r.when === 'amc' && x.mo !== 'post')), r0 = R[0], S = r0 ? R.filter((r) => r.d === r0.d) : [];
  if (r0) { const n = x.by.get(r0.t)!, sh = Math.round(n.sh); K.push({ o: `${r0.d}${r0.when === 'bmo' ? '0900' : '1900'}`, w: wh(r0.d), t: S.length === 1 ? `${n.nm} reports` : `${few(S.map((r) => x.by.get(r.t)!.nm), 2)} report`, s: r0.d === x.day && r0.when ? (r0.when === 'bmo' ? 'Before the open' : 'After the close') : S.length > 1 ? `${S.length} of your companies` : sh ? `You have ${sh.toLocaleString('en-US')} shares` : 'You hold calls only' }); }
  const pe = x.N.flatMap((n) => n.H.filter((h) => h.kind === 'put' && h.qty && h.expiry && (h.expiry > day || (h.expiry === day && x.mo !== 'post'))).map((h) => ({ d: h.expiry!, n: n.nm }))).sort((p, q) => (p.d < q.d ? -1 : 1)), p0 = pe[0]?.d;
  if (p0 && p0 <= plus(day, 21)) K.push({ o: `${p0}1950`, w: wh(p0), t: 'Puts end', s: few([...new Set(pe.filter((p) => p.d === p0).map((p) => p.n))], 2) });
  for (let i = 1, q = plus(day, 1); i < 8; i++, q = plus(q, 1)) { const h = holiday(q); if (h || (early(q) && trading(q))) { K.push({ o: `${q}0000`, w: wh(q), t: h ? 'Markets closed' : 'Markets close early', s: h ?? 'At 1:00 PM' }); break; } }
  return { rings, next: K.sort((p, q) => (p.o < q.o ? -1 : 1)).slice(0, 3).map(({ o: _o, ...k }) => k) };
}
/** The days of the next week, for the short line while everything is closed. One thing a day: the one that matters most. */
function week(x: Ctx) {
  const O: { m: number; t: string; n: string; s: string; c: string }[] = []; let d = nextDay(x.lday); while (new Date(`${d}T12:00:00Z`).getUTCDay() > 1 && plus(d, -1) > x.lday) d = plus(d, -1);
  for (let i = 0, q = d; i < 5; i++, q = plus(q, 1)) {
    const wd = new Date(`${q}T12:00:00Z`).getUTCDay(); if (wd === 0 || wd === 6) continue;
    const R = reports(x).filter((r) => r.d === q).map((r) => x.by.get(r.t)!.nm), c = coming(x, q)[0], f = (wd - 1) / 4, h = holiday(q);
    const o = h ? { n: 'Closed', s: 'Closed', c: 'd' } : R.length ? { n: R.length === 1 ? `${R[0]} reports` : `${R.length} report`, s: R.length === 1 ? R[0] : `${R.length} report`, c: 'y' } : c && !c.n.includes('auction') ? { n: c.n, s: c.n0, c: 'y' } : early(q) ? { n: 'Closes early', s: '1:00 PM', c: 'd' } : c ? { n: c.n, s: 'Auction', c: 'y' } : null;
    if (o) O.push({ m: f, t: wdl(q), ...o });
  }
  return O;
}
/** Within two percent of a step, of a strike he sold calls at, or of its 50 or 200-day average. Nearest first, three at most, one line a company. */
function near(x: Ctx, R: ReturnType<typeof steps>, E: Ev[], still: boolean) {
  const L = x.N.map((n) => {
    const px = n.c.price as number, O: { g: number; s: string }[] = [], put = (at: number, s: string) => { const g = Math.abs(at / px - 1) * 100; if (g <= CLOSE) O.push({ g, s }); }, up = E.find((e) => e.k === n.t);
    for (const o of R[n.t] ?? []) { const z = nextOf(o); if (z && o.away != null && o.away > 0 && o.away <= CLOSE) O.push({ g: o.away, s: `Next step ${$K(z.p)}` }); }
    for (const l of (n.c.callLegs ?? []) as any[]) put(+l.K, `Calls sold at ${$K(+l.K)}`);
    for (const a of averages(x, n, still)) { const over = px >= a.at; if (!still && over !== a.over) continue; if (up && up.t.includes(`${a.k}-day`)) continue; put(a.at, `${over ? 'Over' : 'Under'} its ${a.k}-day average`); }
    return { n, o: O.sort((p, q) => p.g - q.g)[0] };
  }).filter((q) => q.o).sort((p, q) => p.o.g - q.o.g).slice(0, 3);
  return L.map(({ n, o }) => ({ k: n.t, n: n.nm, s: o.s, p: r1(o.g) }));
}
/** Who made the day. When the options or the hedge went against the shares and decided it, they are the answer. */
function drive(x: Ctx, d: ReturnType<typeof dayOf>) {
  const L = d.names.filter((n) => Math.abs(n.sh) >= 1), z = d.parts.sh < 0 ? -1 : 1, S = L.filter((n) => n.sh * z > 0).sort((p, q) => (q.sh - p.sh) * z), all = sum(S, (n) => Math.abs(n.sh)), way = d.usd < 0 ? -1 : 1;
  const P: Record<string, [string, string]> = { cs: ['Calls sold', 'The calls you sold'], pb: ['Your puts', 'Your puts'], cb: ['Calls bought', 'The calls you bought'], ps: ['Puts sold', 'The puts you sold'], he: ['The hedge', 'The hedge'] }, O = Object.keys(P).map((k) => ({ k, v: d.parts[k as 'cs'] })).filter((q) => q.v * way >= 1).sort((p, q) => (q.v - p.v) * way), oa = sum(O, (q) => Math.abs(q.v));
  if (O.length && d.parts.sh * way <= 0 && oa > 0) return { t: P[O[0].k][0], s: `${P[O[0].k][1]} ${way < 0 ? 'cost' : 'made'} ${money(Math.abs(O[0].v))}`, b: O.slice(0, 4).map((q) => r1(Math.abs(q.v) / oa * 100)), z: way };
  if (!S.length || !all) return null;
  const B = S.slice(0, 3).map((n) => Math.abs(n.sh) / all * 100), rest = 100 - sum(B, (v) => v);
  return { t: x.by.get(S[0].t)?.nm ?? S[0].t, s: S.length === 1 ? `All of the ${money(all)} your shares ${z < 0 ? 'lost' : 'made'}` : `${money(Math.abs(S[0].sh))} of the ${money(all)} your ${S.length === L.length ? 'shares' : z < 0 ? 'fallers' : 'risers'} ${z < 0 ? 'lost' : 'made'}`, b: [...B, rest].map(r1).filter((v) => v > 0.4), z };
}
