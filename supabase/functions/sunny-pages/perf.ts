/**
 * Performance, the page of 28 Dec 2026: every line is dollars made since a day he picks.
 *
 * Two packages. `perfdays` holds every day IBKR has reported (it changes once a day): what each company made in shares,
 * calls bought, calls and puts sold, and puts bought, the same realized, the hedge, the money in the account and the 15
 * funds he can compare with. `perf` is small and changes through the day: the companies in order of size, his bets, and
 * the day IBKR has not reported yet, taken from the one sum Home and Sundial show (`dayOf`), to the dollar.
 *
 * Amounts are whole numbers of ten cents, rounded on the running total, so any stretch of days still adds up.
 */
import { closes, quote } from './blend-base.ts';
import { label, sectorOf } from './performance.ts';
import { booksOf, dayOf, nameOf, nyParts, sum, type Acct, type Build, type Src } from './src.ts';

const LEG: Record<string, number> = { shares: 0, calls_bought: 1, calls_sold: 2, puts_sold: 2, puts_bought: 3 };
/** The funds he can compare with. Never a single company. */
export const FUNDS = ['QQQ', 'SPY', 'IWM', 'XLK', 'XLF', 'XLV', 'XLY', 'XLI', 'XLC', 'XLE', 'TLT', 'SMH', 'IGV', 'XRT', 'KWEB'];
const R = Math.round, c2 = (x: number) => R(x * 100) / 100;

/** The trading days of these accounts that IBKR has reported. */
function reported(s: Src, books: string[], last: { day: string; closed: boolean }) {
  const D = new Set<string>();
  for (const l of s.legDays) if (books.includes(l[0]) && (last.closed ? l[1] <= last.day : l[1] < last.day)) D.add(l[1]);
  return [...D].sort();
}
/** Running total rounded to ten cents, sent as one step a day: [first day, step, step, ...]. */
function line(a: number[]): number[] {
  const o: number[] = []; let c = 0, was = 0, first = -1, end = 0;
  a.forEach((x, i) => { c += x; const q = R(c * 10), d = q - was; was = q; if (d && first < 0) first = i; if (first >= 0) { o.push(d); if (d) end = o.length; } });
  return first < 0 ? [] : [first, ...o.slice(0, end)];
}
/** The same, only the days it moved: [day, step, day, step, ...]. */
function steps(a: number[]): number[] { const o: number[] = []; let c = 0, was = 0; a.forEach((x, i) => { c += x; const q = R(c * 10), d = q - was; was = q; if (d) o.push(i, d); }); return o; }

export const perfdays: Build = (s, acct) => {
  const books = booksOf(acct) as string[], last = dayOf(s, acct), D = reported(s, books, last), n = D.length, ix = new Map(D.map((d, i) => [d, i])), z = () => new Array<number>(n).fill(0);
  interface Co { m: number[][]; r: number[][]; b: number[]; s: number[]; v0: number; ps: boolean }
  const C = new Map<string, Co>(), hm = z(), hr = z();
  for (const [b, d, t, leg, , value, cash, , made, realized] of s.legDays) {
    const i = ix.get(d); if (i == null || !books.includes(b)) continue;
    if (leg === 'hedge') { hm[i] += made; hr[i] += realized; continue; }
    let c = C.get(t); if (!c) C.set(t, (c = { m: [z(), z(), z(), z()], r: [z(), z(), z(), z()], b: z(), s: z(), v0: 0, ps: false }));
    const k = LEG[leg]; c.m[k][i] += made; c.r[k][i] += realized; if (leg === 'puts_sold') c.ps = true;
    // the money in it: shares, calls bought and puts bought. What was there before the first day, then what was put in and taken out
    if (k !== 2) { if (cash < 0) c.b[i] -= cash; else c.s[i] += cash; if (!i) c.v0 += value + cash - made; }
  }
  const co: Record<string, unknown> = {};
  for (const [t, c] of C) {
    const f: number[] = []; c.b.forEach((b, i) => { if (R(b) || R(c.s[i])) f.push(i, R(b), R(c.s[i])); });
    co[t] = { m: c.m.map(line), r: c.r.map(steps), f, v: R(c.v0), ...(c.ps ? { ps: 1 } : {}) };
  }

  // ---- the account: what it was worth when each day began, money moved in or out, and what is in no line
  const own = z(), mv: number[] = [], inc: number[] = [], at = (d: string) => { const i = D.findIndex((x) => x >= d); return i < 0 ? n : i; }, M = new Map<number, number>(), I = new Map<number, number[]>();
  for (const b of books) {
    const A = s.accountDays.filter((a) => a.book_id === b).sort((p, q) => (p.day < q.day ? -1 : 1));
    A.forEach((a, j) => {
      const i = at(a.day), begins = !j && a.day > (D[0] ?? '');   // an account that opens later comes in as money moved in
      if (i < n && D[i] === a.day && !begins) own[i] += a.start_value;
      if (a.day >= (D[0] ?? '')) { const x = a.moved_in + (begins ? a.start_value : 0); if (x) M.set(i, (M.get(i) ?? 0) + x); if (a.dividends || a.interest || a.fees) { const k = Math.min(i, n - 1), o = I.get(k) ?? [0, 0, 0]; I.set(k, [o[0] + a.dividends, o[1] + a.interest, o[2] + a.fees]); } }
    });
  }
  [...M].sort((p, q) => p[0] - q[0]).forEach(([i, x]) => mv.push(i, R(x)));
  [...I].sort((p, q) => p[0] - q[0]).forEach(([i, o]) => inc.push(i, ...o.map(c2)));

  // ---- the funds: the close before the first day, then the close of every day (null: that close is not in yet)
  const px: Record<string, (number | null)[]> = {};
  for (const t of FUNDS) {
    const L = closes(s, t), by = new Map(L), prev = L.filter(([d]) => d < (D[0] ?? '')).at(-1)?.[1] ?? null;
    px[t] = [prev, ...D.map((d) => by.get(d) ?? null)].map((v) => (v == null ? null : c2(v)));
    const q = px[t].length - 1; if (q > 0 && px[t][q] == null) { const now = quote(s, t); if (now.on === D[n - 1] && now.px) px[t][q] = c2(now.px); }
  }
  return { v: 2, D, co, he: [line(hm), steps(hr)], own: own.map(R), mv, inc, px, books: books.length };
};

export const perf: Build = (s, acct) => {
  const books = booksOf(acct) as string[], last = dayOf(s, acct), board = s.sd[acct].collar, now = nyParts(s.now), names = board.names as any[];
  const info = new Map(names.map((n) => [n.t as string, n])), moved = new Map<string, number>();
  for (const l of s.legDays) if (books.includes(l[0]) && l[3] !== 'hedge') moved.set(l[2], (moved.get(l[2]) ?? 0) + Math.abs(l[8]));
  for (const n of last.names) if (!moved.has(n.t)) moved.set(n.t, 0);
  const T = [...moved.keys()].sort((a, b) => (info.get(b)?.money ?? -1) - (info.get(a)?.money ?? -1) || moved.get(b)! - moved.get(a)!), in_ = new Set(T);
  const bets = (board.bets as any[]).filter((b) => b.id !== 'own').map((b) => T.filter((t) => (b.names as string[]).includes(t))).filter((g) => g.length > 1).map((g) => [`${nameOf(s, g[0])} bet`, g]);

  // ---- the day IBKR has not reported yet
  let day: unknown = null;
  if (!last.closed) {
    const c = new Map<string, number[]>(), at = (t: string) => { let r = c.get(t); if (!r) c.set(t, (r = new Array(10).fill(0))); return r; }, tr = s.trades.filter((x) => x.day === last.day && books.includes(x.book_id));
    for (const n of last.names) { const r = at(n.t); [n.sh, n.cb, n.cs + n.ps, n.pb].forEach((v, k) => { r[k] = R(v * 10); }); }
    let hr = 0;
    for (const x of tr) {
      if (x.leg === 'hedge') { hr += x.realized ?? 0; continue; }
      const r = at(x.ticker), k = LEG[x.leg]; r[4 + k] += R((x.realized ?? 0) * 10);
      if (k !== 2) { if (x.cash < 0) r[8] -= R(x.cash); else r[9] += R(x.cash); }
    }
    // the day is Home's number to the dollar: what is left over belongs to a company he sold out of today, else it is rounding.
    // Each account keeps its own, on the same company as in its own view, so Sunny plus Nicolay is Together there too
    for (const b of books) {
      const l = books.length > 1 ? dayOf(s, b as typeof acct) : last, N = s.sd[b as typeof acct].collar.names as any[], held = new Set(N.map((n) => n.t));
      const gap = (l.usd - l.hedge) * 10 - sum(l.names as any[], (n) => R(n.sh * 10) + R(n.cb * 10) + R((n.cs + n.ps) * 10) + R(n.pb * 10));
      const gone = tr.find((x) => x.book_id === b && x.leg !== 'hedge' && !held.has(x.ticker))?.ticker ?? ([...N].sort((x, y) => (y.money ?? -1) - (x.money ?? -1))[0]?.t ?? T[0]);
      if (gap && gone) at(gone)[0] += R(gap);
    }
    const left = R((last.usd - last.hedge) * 10 - sum([...c.values()], (r) => r[0] + r[1] + r[2] + r[3])); if (left && T[0]) at(T[0])[0] += left;
    for (const t of c.keys()) if (!in_.has(t)) { T.push(t); in_.add(t); }
    const px: Record<string, number | null> = {}; for (const t of FUNDS) { const q = quote(s, t); px[t] = q.px == null ? null : c2(q.px); }
    day = { c: Object.fromEntries([...c].filter(([, r]) => r.some(Boolean))), he: [last.hedge * 10, R(hr * 10)], own: last.own == null ? null : R(last.own), px, ps: [...new Set(tr.filter((x) => x.leg === 'puts_sold').map((x) => x.ticker))] };
  }
  return { v: 2, day: last.day, live: board.state === 'open' && last.day === now.day, today: day, co: T.map((t) => [t, label(s, t), sectorOf(s, t), (info.get(t)?.money ?? 0) > 0 ? 1 : 0]), bets };
};
