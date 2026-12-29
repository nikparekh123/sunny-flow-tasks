/**
 * Steps to cover: where shares are added on the way up when more calls are sold than shares cover. One account, one company.
 * The rules are Nik's (28 December 2026). It only shows: nothing here places an order or says when to sell calls.
 * No imports, so the server, the website and the tests use this one file.
 */
export type View = -2 | -1 | 0 | 1 | 2;
/** The five marks on the way to the strike, the same for every company, in percent of the way. His view only says at which one it starts:
 *  extremely bullish at the first, extremely bearish at the last (Nik, 29 December 2026). */
export const MARKS = [20, 40, 60, 80, 90];
export const FAR: Record<string, number[]> = Object.fromEntries([2, 1, 0, -1, -2].map((v, i) => [String(v), MARKS.slice(i)]));
/** All steps of a company together may not risk more than this part of the account's own money. */
export const LIMIT = 0.2;
/** The put is this far under the step. */
export const DROP = 0.15;

/** A strike with calls sold: [strike, calls, the close on the day they were last sold, that day's place in time]. */
export type Sold = [number, number, number, number];
/** Shares added on a step: its price, the shares, the strike its set aims at. `of` = what the step asked for, when it is only partly filled. */
export interface Added { p: number; q: number; k: number; of?: number }
export interface In {
  sh: number; cb: number; sold: Sold[]; close: number; px: number; view: View | null; own: number;
  /** the close when his view last changed, by the strike a set aims at */ base?: Record<string, number>;
  added?: Added[];
  /** what a share costs to protect and carry for a year, as parts of its price */ put: number; rate: number;
  /** what the calls he sold are worth now, all together, in dollars */ left?: number;
}
export type State = 'done' | 'reached' | 'next' | 'waiting';
/** `n` = its number in the race, done ones too, lowest price first. */
export interface Step { p: number; q: number; u: number; st: State; k: number; n: number }
/** The profit from today if every step is added at its price and the stock ends exactly at the furthest strike. A plan, never called expected. */
export interface Goal { p: number; held: number; add: number; left: number; fee: number; all: number }
export interface Out {
  state: 'none' | 'covered' | 'noview' | 'steps' | 'past'; awake: boolean; say: string; tone: '' | 'y' | 'r';
  cs: number; miss: number; sets: { k: number; q: number; f: number }[]; steps: Step[]; done: Step[]; out: number; cost: number;
  /** how far the next step is from the price now, in percent */ away: number | null; warm: boolean; goal: Goal | null;
}

export const whole = (p: number) => (p >= 100 ? Math.round(p) : Math.round(p * 10) / 10);
const n0 = (v: number) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ',');
export const dollars = (p: number) => `$${p >= 100 || p % 1 === 0 ? n0(p) : p.toFixed(2)}`;
/** In whole shares, what does not divide goes to the first steps. */
const split = (n: number, k: number) => { const b = Math.floor(n / k), r = n - b * k; return Array.from({ length: k }, (_, i) => b + (i < r ? 1 : 0)); };

/** The open calls as sets: shares and calls bought cover the lowest strike first, strikes within 10% of the lowest open one share a set. */
export function setsOf(i: Pick<In, 'sh' | 'cb' | 'sold' | 'added'>) {
  const A = i.added ?? []; let left = i.sh - A.reduce((a, x) => a + x.q, 0) + 100 * i.cb;   // shares added on a step stay with their own set
  const sets: { k: number; q: number; f: number; d: number }[] = [];
  for (const [k, c, f, d] of [...i.sold].sort((a, b) => a[0] - b[0])) {
    const n = c * 100, u = Math.min(Math.max(0, left), n); left -= u; if (n <= u) continue;
    const s = sets[sets.length - 1];
    if (s && k <= s.k * 1.1 + 1e-9) { s.q += n - u; if (d > s.d) { s.d = d; s.f = f; } } else sets.push({ k, q: n - u, f, d });
  }
  sets.forEach((s, j) => { const hi = sets[j + 1]?.k ?? Infinity; for (const x of A) if ((x.k >= s.k && x.k < hi) || (!j && x.k < s.k)) s.q -= x.q; s.q = Math.max(0, s.q); });
  return sets.filter((s) => s.q > 0);
}

/** Every share worth the furthest strike, less what each sold call costs there, less what the shares are worth now and what the
 *  added ones cost. Then what is left to earn on the calls, the puts and a year of interest. Not counted: puts he already owns,
 *  calls he bought, the hedge, taxes. Nothing once the price is past the furthest strike. */
function goalOf(i: In, L: Step[]): Goal | null {
  const G = Math.max(...i.sold.map((c) => c[0])); if (!(G > i.px)) return null;
  const add = L.reduce((a, x) => a + x.p * x.q, 0), q = L.reduce((a, x) => a + x.q, 0), all = (i.sh + q) * G - i.sold.reduce((a, c) => a + c[1] * 100 * (G - c[0]), 0) - i.px * i.sh - add;
  let tk = i.sh, held = 0; for (const c of [...i.sold].sort((a, b) => a[0] - b[0])) { const n = Math.min(tk, c[1] * 100); tk -= n; held += n * (c[0] - i.px); } held += tk * (G - i.px);
  const left = i.left ?? 0, fee = -add * (i.put + i.rate); return { p: G, held, add: all - held, left, fee, all: all + left + fee };
}

export function plan(i: In): Out {
  const A = i.added ?? [], sets = setsOf(i), cs = i.sold.reduce((a, c) => a + c[1], 0), miss = sets.reduce((a, s) => a + s.q, 0), part = DROP + i.put + i.rate, risk = (p: number, q: number) => p * q * part;
  const L: Step[] = [], held = new Set<Step>();
  if (i.view != null) for (const s of sets) {
    const base = i.base?.[String(s.k)] ?? -1, mine = A.filter((x) => x.k === s.k), full = mine.filter((x) => x.of == null).map((x) => x.p), half = mine.find((x) => x.of != null);
    let P = FAR[String(i.view)].map((c) => whole(s.f + ((s.k - s.f) * c) / 100)).filter((p) => p > base && !full.includes(p));
    if (!P.length) P = [whole(s.f + (s.k - s.f) * 0.9)];
    // a step that is partly filled asks only for the rest, the others share what is left
    const j = half ? P.indexOf(half.p) : -1, rest = j >= 0 ? Math.min(s.q, Math.max(0, half!.of! - half!.q)) : 0, O = P.filter((_, x) => x !== j), Q = split(s.q - (O.length ? rest : s.q), Math.max(1, O.length)); let o = 0;
    P.forEach((p, x) => { const z: Step = { p, q: x === j ? (O.length ? rest : s.q) : Q[o++], u: 0, st: 'waiting', k: s.k, n: 0 }; if (x === j) held.add(z); L.push(z); });
  }
  L.sort((a, b) => a.p - b.p);
  // the limit counts every step, the done ones too. Over it, every step that is left gets smaller by the same part
  const dr = A.reduce((a, x) => a + risk(x.p, x.q), 0), all = L.reduce((a, x) => a + risk(x.p, x.q), 0), lim = i.own * LIMIT, over = miss > 0 && L.length > 0 && dr + all > lim;
  if (over) { const kept = [...held].reduce((a, x) => a + risk(x.p, x.q), 0), f = kept < all ? Math.min(1, Math.max(0, lim - dr - kept) / (all - kept)) : 1; for (const x of L) if (!held.has(x)) x.q = Math.floor(x.q * f); }
  // one put for every full 100 shares, counted as the shares add up from step to step
  const count = (S: Step[], from: number) => { let h = from; for (const x of S) { x.u = Math.floor((h + x.q) / 100) - Math.floor(h / 100); h += x.q; } };
  const done: Step[] = A.map((x) => ({ p: x.p, q: x.q, u: 0, st: 'done', k: x.k, n: 0 }));
  count(L, i.sh); count(done, i.sh - A.reduce((a, x) => a + x.q, 0));
  let next: Step | null = null; for (const x of L) if (i.close > x.p) x.st = 'reached'; else if (!next) { x.st = 'next'; next = x; }
  const R = L.filter((x) => x.st === 'reached'), out = over ? miss - L.reduce((a, x) => a + x.q, 0) : 0, lo = sets[0], start = whole(Math.min(...sets.map((s) => s.f)));
  const r: Out = { state: 'steps', awake: R.length > 0, say: '', tone: '', cs, miss, sets: sets.map(({ k, q, f }) => ({ k, q, f })), steps: L, done, out, cost: Math.round([...done, ...L].reduce((a, x) => a + x.p * x.q, 0)), away: next ? (next.p / i.px - 1) * 100 : null, warm: false, goal: cs && miss && L.length ? goalOf(i, L) : null };
  [...done, ...L].sort((a, b) => a.p - b.p).forEach((x, j) => { x.n = j + 1; });
  if (!cs) { r.state = 'none'; r.say = 'No calls sold'; r.awake = false; } else if (!miss) { r.state = 'covered'; r.say = 'All calls covered, nothing to add'; r.awake = false; } else if (i.view == null) { r.state = 'noview'; r.say = 'Set your view to see the steps'; r.awake = false; }
  else if (i.close > lo.k) { r.state = 'past'; r.awake = true; r.tone = 'r'; r.say = `Closed above the ${dollars(lo.k)} strike, ${n0(miss)} shares still missing`; }
  else if (R.length && i.px < R[R.length - 1].p) { r.tone = 'y'; r.say = `Closed above ${dollars(R[R.length - 1].p)}. If it closes below today, it goes back to waiting${over ? `. Over the limit, so ${n0(out)} shares are left out` : ''}`; }
  else if (over) { r.tone = 'y'; r.say = `Over the limit. Every step is smaller, ${n0(out)} shares are left out`; }
  else if (!R.length && whole(i.px) < start) r.say = `Below ${dollars(start)}, where the line starts`;
  // within 2% under the next step the card turns warm. It still sleeps: only a close wakes it
  r.warm = !r.awake && r.state === 'steps' && r.away != null && r.away > 0 && r.away <= 2;
  return r;
}
