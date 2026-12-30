/**
 * Hands the words what they need, one view at a time, and puts them on the stories as `v`. Everything of an account that goes in here is of the
 * accounts of that view alone: Nicolay's view never sees what the other account holds, sold, made, or which reports it follows.
 */
import { type Closes, months, nameIn, plus, type Story, type World } from './base.ts';
import type { Coming } from './coming.ts';
import type { View } from './make.ts';
import { type Held, mind, opened, prices, type Sale } from './mind.ts';
export type { Sale };
import type { Open } from './open.ts';
import { dated, speak } from './say.ts';
import { beatsTale, words } from './words.ts';

export interface Own { book_id: string; ticker: string; leg: string; strike: number | string | null; expiry?: string | null; qty: number | string; value: number | string }
/** What the words want to know of the accounts, besides the holdings. All of it may be missing: then the sentences that need it are left out. */
export interface Past { /** every trade in calls he sold, oldest first */ sales: Sale[]; /** what each company made per day over the last month, without the hedge */ made: { book_id: string; ticker: string; made: number | string }[]; /** each company's own record (pages_kept `facts`) */ facts: Record<string, any>; /** whether it reports before the open or after the close */ when: Record<string, string> }
export const NOTHING: Past = { sales: [], made: [], facts: {}, when: {} };
const BOOKS: Record<View['id'], string[]> = { S: ['S'], N: ['N'], T: ['S', 'N'] };

export function heldBy(H: Own[], books: string[]): Held[] { return H.filter((h) => books.includes(h.book_id)).map((h) => ({ ticker: h.ticker, leg: h.leg, value: Number(h.value) || 0, strike: h.strike == null ? null : Number(h.strike), qty: Number(h.qty) || 0 })); }
/** What each company made, best first. */
export const madeBy = (M: Past['made'], books: string[]): [string, number][] | null => { const o = new Map<string, number>(); for (const r of M) if (books.includes(r.book_id)) o.set(r.ticker, (o.get(r.ticker) ?? 0) + (Number(r.made) || 0)); return o.size ? [...o].sort((p, q) => q[1] - p[1]) : null; };

/** The prices of a session, shared by the three views. */
export const priced = (w: World, y: Closes) => prices({ day: w.day, y, rep: Object.fromEntries(Object.entries(w.q).filter(([, q]) => q.rep).map(([t, q]) => [t, { d: q.rep!, sure: q.est === false }])) });
export interface Tell { P: ReturnType<typeof priced>; w: World; holdings: Own[]; past: Past; open: Record<string, Open>; fr: Closes; cal: Coming[]; syms: Record<string, string[]> }
/** `more`: stories only the new screens have. The older ones never look there. */
export function tell(v: View, S: Story[], X: Tell): { S: Story[]; more: Story[] } {
  const B = BOOKS[v.id], own = new Set(v.held), F = v.id === 'N' ? Object.fromEntries(Object.entries(X.past.facts).filter(([t]) => own.has(t))) : X.past.facts, M = mind(X.P, heldBy(X.holdings, B), opened(X.past.sales, B)); if (!M.rank.length) return { S, more: [] };
  const K = speak(M, F, X.past.when, madeBy(X.past.made, B), nameIn(X.w)), V = words(S, K, { syms: X.syms, q: X.w.q, open: X.open, fr: X.fr, cal: X.cal }), beats = beatsTale(S, K, V), eve = M.days('SPY').at(-2)?.[0];
  if (eve) for (const id in V) V[id] = dated(V[id], M.TODAY, eve);
  return { S: S.map((s) => (V[s.id]?.length ? { ...s, v: V[s.id] } : s)), more: beats ? [beats as Story] : [] };
}

// ---- the closes the minute job reads: a year of them, one list of days for all ----
export interface Shelf { day: string; days: string[]; y: Record<string, (number | null)[]> }
const six = (v: number) => Number(v.toPrecision(6));
export function shelve(y: Closes, day: string): Shelf { const C = new Map<string, number>(); for (const L of Object.values(y)) for (const [d] of L) C.set(d, (C.get(d) ?? 0) + 1); const n = Object.keys(y).length, days = [...C].filter(([d, k]) => d <= day && d > months(day, -13) && k > n * 0.5).map((r) => r[0]).sort(); return { day, days, y: Object.fromEntries(Object.entries(y).map(([t, L]) => { const m = new Map(L); return [t, days.map((d) => (m.has(d) ? six(m.get(d)!) : null))]; })) }; }
/** The shelf with today's price at the end. A company whose change since the last close is not the one the market shows (a split, a day that is missing) is left out:
 *  then nothing is said about it. When that is so for many of them the shelf is old, and there are no words at all. */
export function withToday(sh: Shelf | null, w: World): Closes | null {
  if (!sh?.days?.length || sh.day > w.day) return null; const out: Closes = {}, D = sh.days.filter((d) => d < w.day), last = D[D.length - 1]; if (!last || last < plus(w.day, -6)) return null; let bad = 0, all = 0;
  for (const [t, p] of Object.entries(sh.y)) {
    const q = w.q[t]; if (!q) continue; const L = D.map((d, i) => [d, p[i]]).filter((r): r is [string, number] => r[1] != null); if (L.length < 2) continue; const own = /[=^-]/.test(t); if (!own) all++;
    if (L[L.length - 1][0] !== last || Math.abs((q.px / L[L.length - 1][1] - 1) * 100 - q.d) > (own ? 1.5 : 0.35)) { if (!own) bad++; continue; } out[t] = [...L, [w.day, six(L[L.length - 1][1] * (1 + q.d / 100))]];
  }
  return all < 50 || bad > all * 0.25 ? null : out;
}
