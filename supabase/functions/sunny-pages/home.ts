/** The top of Home: the account and its line, the stories, the six numbers and the row of six prices. */
import { booksOf, dayOf, monthOf, r2, sum, weekOf, type Acct, type Build, type Src } from './src.ts';
import { ownMoney } from './forecast-sums.ts';
import { closeOn, closes, quote } from './blend-base.ts';
import { early, md, monday, prevDay, type Mo } from './blend-cal.ts';
import { stories } from './stories.ts';
import { paths } from './stories-who.ts';
import { short } from './stories-phone.ts';
import { byClock } from './stories-clock.ts';
import { moneyStories } from './stories-money.ts';
import { voice } from './stories-words.ts';
/** Before the open the clock tells these itself (the futures, Asia and Europe, oil and gold, the day's numbers): only the older apps still take them from the rounds. */
const PRE = new Set(['24', '25', '27', '28', '29']);

/** What the account is worth, the same figure as today's app: live while the market is open, the after-hours estimate when
 *  it is closed (Nik, 27 December). While the market is open it is IBKR's last record plus the day, so the value less today's change is
 *  always what the account closed with. */
export const valueOf = (s: Src, a: Acct) => { const h = s.home?.[a]?.p?.account, v = Number(h?.value), d = v && h.estimated ? null : dayOf(s, a), live = d && !d.closed && d.own != null; return Math.round(live ? d.own! + d.usd : v || ownMoney(s, a)); };

export const home: Build = (s, a) => {
  const St = stories(s, a); if (!St) return { none: true };
  const { rounds, x } = St, books = booksOf(a), sess = x.sess, m0 = `${sess.slice(0, 7)}-01`, two = a === 'T';
  // the small line and the resting line: this month before the open, today while and after the market is open, this week on the weekend
  const lines = (b: Acct) => { const D = dayOf(s, b), W = weekOf(s, b), M = monthOf(s, b); return { pre: { v: M.usd, p: M.pct }, day: x.today ? { v: D.usd, p: D.pct } : null, weekend: { v: W.usd, p: W.pct } }; };
  // the value takes turns where both are seen, each with their own small line and resting line. One account's package holds that account alone
  const line = lines(a), rest = paths(s, a, x), who = two ? { S: { line: lines('S'), rest: paths(s, 'S', x) }, N: { line: lines('N'), rest: paths(s, 'N', x) } } : null;
  const accts = two ? { S: valueOf(s, 'S'), N: valueOf(s, 'N'), T: valueOf(s, 'S') + valueOf(s, 'N') } : { [a]: valueOf(s, a) };

  // the six numbers. Realized, interest and fees: this month, and since the account's first day. Realized comes from every
  // position's own record; interest and fees are the account's. Unrealized = what the open positions are up or down now
  // (after hours at the same estimate as the account value, as in today's app). Margin = borrowed. Time value = what the calls sold are worth.
  const of = (b: 'S' | 'N') => {
    const A = s.accountDays.filter((d) => d.book_id === b), L = s.legDays.filter((l) => l[0] === b), start = A[0]?.day ?? sess, mo = <T,>(r: T[], d: (r: T) => string) => r.filter((z) => d(z) >= m0), h = s.home[b].p.account, k = s.sd[b].collar.kpi.callsKept;
    // a day IBKR has not reported yet: its trades' own results
    const lastDay = L.length ? L[L.length - 1][1] : '', today = sum(s.trades.filter((t) => t.book_id === b && t.day > lastDay && t.day <= sess), (t) => t.realized ?? 0);
    return { start, realized: [sum(mo(L, (l) => l[1]), (l) => l[9]) + today, sum(L, (l) => l[9]) + today], open: h.open_pl, tv: k?.worth ?? 0, margin: Math.max(0, -(A[A.length - 1]?.cash ?? 0)), interest: [-sum(mo(A, (d) => d.day), (d) => d.interest), -sum(A, (d) => d.interest)], fees: [-sum(mo(A, (d) => d.day), (d) => d.fees), -sum(A, (d) => d.fees)] };
  };
  const B = books.map(of), cell = (f: (r: ReturnType<typeof of>) => number | null, all?: (r: ReturnType<typeof of>) => number) => ({ v: Math.round(sum(B, f as any)), ...(two ? { S: Math.round(f(B[0]) ?? 0), N: Math.round(f(B[1]) ?? 0) } : all ? { all: Math.round(all(B[0])) } : {}) });
  const stats = { since: md(B[0].start), realized: cell((r) => r.realized[0], (r) => r.realized[1]), open: cell((r) => r.open), tv: cell((r) => r.tv), margin: cell((r) => r.margin), interest: cell((r) => r.interest[0], (r) => r.interest[1]), fees: cell((r) => r.fees[0], (r) => r.fees[1]) };

  // the sentences in two parts (`v`). When they cannot be made the stories go out as they were
  const V = (() => { try { return voice(s, a, x); } catch (e) { console.error('words', e); return null; } })(), words = <T,>(f: (v: typeof V) => T): T => { try { return f(V); } catch (e) { console.error('words', e); return f(null); } };
  // the phone's short words go beside the long ones
  const each = (R: Record<string, { id: string; w: string }[]>, old?: Set<string>) => Object.fromEntries(Object.entries(R).map(([m, L]) => [m, L.map((q) => { const pw = short(q.w); return { ...q, ...(pw ? { pw } : {}), ...(old?.has(q.id) ? { old: 1 } : {}) }; })])), told = words((V) => byClock(s, a, x, V)), goal = rounds[x.mo]?.[0];
  if (goal?.id === 'goal') told.big.unshift({ ...goal, k: 'goal', day: x.day });   // a goal reached today comes before what moved
  return { at: s.now, mo: x.mo, sess, accts, line, rest, ...(who ? { who } : {}), stats, money: moneyStories(s, a, x), ix: row(s, sess, x.today, x.mo), rounds: each(words((V) => (V ? Object.fromEntries(Object.entries(rounds).map(([m, L]) => [m, L.map((q) => { const v = V.ways(q); return v ? { ...q, v } : q; })])) : rounds)), x.mo === 'pre' && told.clock.pre ? PRE : undefined), clock: each(told.clock), big: each({ big: told.big }).big };
};

/** Six prices for the part of the day: [name, price, change, kind of change]. The change is a percent, in points for the 10-year rate. */
type Cell = [name: string, px: number | null, ch: number | null, kind: 'px' | 'int' | 'rate' | 'one'];
function row(s: Src, sess: string, today: boolean, mo: Mo) {
  const y = (t: string) => { const L = closes(s, t); return closeOn(L, prevDay(sess)); };
  // on the day: his live feed; once the day is over the feed's "change" starts again from zero, so it is the close against the close before
  const px = (t: string) => { const q = quote(s, t); return q.on === sess && (mo === 'open' || !t.startsWith('^') && !t.includes('.')) ? q.px : closeOn(closes(s, t), sess) ?? q.px; };
  const dayCell = (n: string, t: string, k: Cell[3]): Cell => { const q = quote(s, t), c = px(t), b = y(t); return [n, c, k === 'px' && q.on === sess && s.market[t]?.kind === 'index' ? q.d : c != null && b ? (k === 'rate' ? c - b : (c / b - 1) * 100) : null, k]; };
  const wkCell = (n: string, t: string, k: Cell[3]): Cell => { const c = px(t), b = closeOn(closes(s, t), prevDay(monday(sess))); return [n, c, c != null && b ? (k === 'rate' ? c - b : (c / b - 1) * 100) : null, k]; };
  const fut = (n: string, t: string, k: Cell[3]): Cell => { const q = s.tape[t]; return [n, q?.px ?? null, q?.px != null && q.prev ? (k === 'rate' ? q.px - q.prev : (q.px / q.prev - 1) * 100) : null, k]; };
  const clean = (R: Cell[]) => R.map(([n, p, c, k]) => [n, p == null ? null : r2(p), c == null ? null : Math.round(c * 1e4) / 1e4, k]);
  const six = (f: typeof dayCell) => clean([f('SPY', 'SPY', 'px'), f('QQQ', 'QQQ', 'px'), f('IWM', 'IWM', 'px'), f('10-year rate', '^TNX', 'rate'), f('VIX', '^VIX', 'px'), f('Dollar', 'DX-Y.NYB', 'one')]);
  const d = six(dayCell), w = six(wkCell), wk = `${md(monday(sess))} to ${md(sess).slice(0, 3) === md(monday(sess)).slice(0, 3) ? +sess.slice(8) : md(sess)}`;
  return {
    pre: { l: 'Futures · implied at the open', r: clean([fut('S&P 500', 'ES=F', 'int'), fut('Nasdaq 100', 'NQ=F', 'int'), fut('Small companies', 'RTY=F', 'int'), fut('10-year rate', '^TNX', 'rate'), fut('VIX', '^VIX', 'px'), fut('Dollar', 'DX-Y.NYB', 'one')]) },
    open: today ? { l: 'The market · now', h: now(d), r: d } : null,
    post: today ? { l: `The close · ${early(sess) ? '1:00' : '4:00'} PM`, h: closed(d), r: d } : null,
    weekend: { l: `The week · ${wk}`, h: week(w), r: w },
  };
}
const size = (v: number) => (Math.abs(v) < 0.1 ? 0 : Math.abs(v) < 1 ? 1 : Math.abs(v) < 2 ? 2 : 3);
const trio = (r: any[][]) => { const [p, q, i] = r.slice(0, 3).map((z) => z[2] as number | null); return p == null || q == null || i == null ? null : { m: (p + q) / 2, i, lo: Math.min(p, q), hi: Math.max(p, q), big: Math.max(Math.abs(p), Math.abs(q)) }; };
function now(r: any[][]) {
  const t = trio(r); if (!t) return null; const k = size(t.m), up = t.m > 0, w = ['Stocks are flat', `Stocks are ${up ? 'up' : 'down'} a little`, `Stocks are ${up ? 'up' : 'down'}`, `Stocks are ${up ? 'up' : 'down'} a lot`][k];
  return [`${w}${size(t.i) && (!k || Math.sign(t.i) !== Math.sign(t.m)) ? `, small companies are ${t.i > 0 ? 'up' : 'down'}` : Math.abs(t.i) > t.big ? ', small companies most' : ''}.`, ''];
}
function closed(r: any[][]) {
  const t = trio(r); if (!t) return null; const k = size(t.m), up = t.m > 0;
  return [['Closed flat.', `Closed a little ${up ? 'higher' : 'lower'}.`, `Closed ${up ? 'higher' : 'lower'}.`, `Closed much ${up ? 'higher' : 'lower'}.`][k], small(t)];
}
function week(r: any[][]) {
  const t = trio(r); if (!t) return null; const k = size(t.m), up = t.m > 0;
  return [['Stocks were flat for the week.', `Stocks ${up ? 'rose' : 'fell'} a little for the week.`, `Stocks ${up ? 'rose' : 'fell'} for the week.`, `Stocks ${up ? 'rose' : 'fell'} a lot for the week.`][k], small(t)];
}
/** Small companies beside the other two: said only when they did worse, or better, than both. */
const small = ({ m, i, lo, hi }: { m: number; i: number; lo: number; hi: number }) => (size(i) && (Math.sign(i) !== Math.sign(m) || !size(m)) ? `Small companies ${i > 0 ? 'rose' : 'fell'}.` : i < lo - 0.15 ? 'Small companies lagged.' : i > hi + 0.15 ? 'Small companies did better.' : '');
