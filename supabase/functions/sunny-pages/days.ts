/**
 * The days before, on the page Right now (Nik, 30 December 2026). Each market day is written down once, twenty minutes after the close, as the finished
 * page: the line, how he ended, what made the day, against the market. The next morning IBKR's report is in: the amounts become IBKR's own, the
 * same as on Performance, and the day is locked (table `saved_days`). Nothing here is ever made up: a day that was not written down is not there.
 */
import { booksOf, closedDay, dayOf, nameOf, nyParts, reported, sum, type Acct, type Src } from './src.ts';
import { closes, closeOn, context, pc, quote, r1 } from './blend-base.ts';
import { early, prevDay } from './blend-cal.ts';
import { allOf, alsoOf, evOf, first5, hedged, LEAST, type One, rightNow, rowsOf, type Ev } from './rightnow.ts';

interface Raw { day: string; len: number; /** the value at the close before, and that evening */ own: number; value: number; usd: number; /** QQQ, in percent */ q: number | null; he: number | null; L: [number, number][]; E: Ev[]; all: One[]; in: Record<string, string> }
export type Saved = ReturnType<typeof dress>;

/** How he ended, in one sentence: the biggest one that went the way of the day, two when the second did nearly as much. The hedge can be the answer too. */
function ended(r: Raw, v: number): string {
  const P = [...r.all.map((n) => ({ n: n.n, v: n.v })), ...(r.he ? [{ n: 'the hedge', v: r.he }] : [])].filter((n) => Math.abs(n.v) >= LEAST).sort((a, b) => b.v - a.v), up = P[0]?.v > 0 ? P[0] : null, dn = P[P.length - 1]?.v < 0 ? P[P.length - 1] : null;
  if (!v) return up && dn ? `You ended flat, ${up.n} up and ${dn.n} down.` : 'You ended flat.';
  const W = P.filter((n) => Math.sign(n.v) === Math.sign(v)).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), two = W[1] && Math.abs(W[1].v) >= Math.abs(W[0].v) * 0.7, who = W.slice(0, two ? 2 : 1), names = who.map((n) => n.n).join(' and ');
  return `You ended ${v > 0 ? 'up' : 'down'} ${pc(Math.abs(v), false)}${!who.length ? '' : sum(who, (n) => Math.abs(n.v)) >= Math.abs(r.usd) / 2 ? `, mostly ${names}` : `, ${names} the most`}.`;
}
/** From the plain numbers to the page. Pure, so the evening and the morning use the same words and the same sums. */
function dress(r: Raw) {
  const pct = r.own > 0 ? r1((r.usd / r.own) * 100) : null, u = r.q == null ? null : r1(r.q), A = [...r.all].sort(first5), { top, has, rest } = rowsOf(A, r.usd, r.he ?? 0), of = new Map(A.map((n) => [n.k, n]));
  const E = r.E.map((e) => { const n = of.get(e.k); return n ? { ...e, v: e.v == null ? null : n.sh || n.v || null, g: ((n.v || (e.p ?? 0)) > 0 ? 1 : 0) as 0 | 1 } : e; }), was = (v: number) => (v === 0 ? 'flat' : `${v > 0 ? 'up' : 'down'} ${pc(Math.abs(v), false)}`);
  return {
    ...r, v: 1, all: A, E, pct, say: pct == null ? '' : ended(r, pct),
    vs: pct == null || u == null ? null : { t: r1(pct - u) ? pc(r1(pct - u)) : 'The same', s: `You were ${was(pct)}, QQQ ${was(u)}`, b: [Math.abs(pct), Math.abs(u)] },
    made: { rows: top.map((n) => { const e = evOf(E, n.k, false); return { ...n, ev: e ? { t: e.x, g: (n.v > 0 ? 1 : 0) as 0 | 1 } : null }; }), hedge: r.he == null ? null : { v: r.he, ev: E.some((e) => e.k === 'hedge') ? { t: 'It has drifted', g: 0 } : null }, rest, also: alsoOf(E, A, has, (k) => evOf(E, k, true)) },
  };
}
/** The day as it stands twenty minutes after the close, or null when it is not that time. */
export function evening(s: Src, acct: Acct): Saved | null {
  const now = nyParts(s.now), p = rightNow(s, acct), x = context(s, acct); if (!p || !x || p.when !== 'post' || p.usd == null || p.own == null || p.L.length < 3) return null;
  if (now.day === p.day && now.min < 570 + p.len + 20) return null;
  const d = dayOf(s, acct), q = quote(s, 'QQQ').d, all = allOf(x, d), books = booksOf(acct) as string[];
  return dress({ day: p.day, len: p.len, own: p.own, value: p.own + p.usd, usd: p.usd, q: q ?? null, he: hedged(s, acct, d.hedge) ? d.hedge : null, L: p.L, E: p.E, all, in: Object.fromEntries(all.map((n) => [n.k, books.filter((b) => s.holdings.some((h) => h.book_id === b && h.ticker === n.k && h.leg !== 'hedge' && h.qty)).sort().join('')])) });
}
/** The same day with IBKR's own amounts, or null while its report is not in. The readings of the day stay as they were; the line ends on IBKR's number. */
export function morning(r: Saved, s: Src, acct: Acct): Saved | null {
  const B = booksOf(acct), day = r.day, acc = s.accountDays.filter((a) => a.day === day && (B as string[]).includes(a.book_id)); if (!closedDay(s, day, B) || acc.length < B.length) return null;
  const D = B.map((b) => reported(s, b, day)), usd = sum(D, (d) => d.usd), he = sum(D, (d) => d.hedge), by = new Map<string, { sh: number; v: number }>(), was = new Map(r.all.map((n) => [n.k, n]));
  for (const n of D.flatMap((d) => d.names)) { const o = by.get(n.t) ?? { sh: 0, v: 0 }; o.sh += n.sh; o.v += n.sh + n.cb + n.cs + n.pb + n.ps; by.set(n.t, o); }
  const move = (t: string) => { const L = closes(s, t), a = closeOn(L, prevDay(day)), z = closeOn(L, day); return a && z ? r1((z / a - 1) * 100) : null; };
  const all = [...by].map(([k, o]): One => { const e = was.get(k), sh = Math.round(o.sh), v = Math.round(o.v); return { k, n: e?.n ?? nameOf(s, k), sh, op: v - sh, v, p: e?.p ?? move(k), only: e?.only ?? (v - sh ? '' : 'Shares only') }; }).filter((n) => n.v || n.sh || was.has(n.k));
  return dress({ day, len: early(day) ? 210 : 390, own: Math.round(sum(acc, (a) => a.start_value)), value: Math.round(sum(acc, (a) => a.value)), usd, q: r.q, he: r.he != null || he ? he : null, L: [...r.L.slice(0, -1), [r.len, usd]], E: r.E, all, in: r.in });
}
