/**
 * Steps to cover, worked out from the real accounts. The rules are in steps-rules.ts; this file only collects what they need.
 * Every account alone. The hedge never gets steps. Sizes change once a day (they use last night's prices), so a card never
 * jiggles while he reads it. What he did since the steps began is read back from the trades and from the log of his views.
 */
import { booksOf, type Acct, type Holding, type Src, type Trade } from './src.ts';
import { bs, ivOf } from './forecast-sums.ts';
import { DROP, plan, setsOf, type Added, type In, type Out, type Sold, type View } from './steps-rules.ts';

/** The steps went live after the close of 28 December: shares he bought before that are simply shares he holds. */
const BEGAN = '2026-12-29', RATE = 0.053;
const VIEW: Record<string, View> = { extremely_bullish: 2, bullish: 1, neutral: 0, bearish: -1, extremely_bearish: -2 };
const vOf = (x: string | null | undefined): View | null => (x == null ? null : VIEW[x] ?? null);
/** `iv` = how much the stock usually moves in a year, in percent, from the option prices of the next month. */
/** `was` = the close before the last one, only while the last close is today's: a step above it closed above for the first time today. */
export type Row = Out & { b: 'S' | 'N'; in: In; iv: number; was: number | null };
type Ev = { at: string; day: string } & ({ e: 'trade'; t: Trade } | { e: 'view'; was: View | null; now: View | null });

/** The day in New York and whether it is after the close, so a change at night counts from that evening's close. */
const parts = (iso: string) => { const d = new Date(iso); return { day: d.toLocaleDateString('en-CA', { timeZone: 'America/New_York' }), hm: d.toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' }) }; };

/** What he pays IBKR for borrowed money in a year: the middle of the last month's days, from the account that has no short sale in it. */
function rateOf(s: Src) {
  const a = s.accountDays.filter((d) => d.book_id === 'S' && d.market_open && d.cash < 0 && d.interest < 0).slice(-20).map((d) => (d.interest * 365) / d.cash).sort((x, y) => x - y), m = a[Math.floor(a.length / 2)];
  return m > 0.02 && m < 0.12 ? m : RATE;
}

/** A year of protection 15% under the price, as a part of the price: the volatility comes from his own option there that is nearest to that strike, at last night's price. */
function putPart(H: Holding[], close: number, before: string, iv: number | null) {
  const L = H.filter((h) => h.kind !== 'share' && h.strike && h.expiry && h.value_before && h.qty).map((h) => {
    const T = Math.max(1, (Date.parse(h.expiry!) - Date.parse(before)) / 864e5) / 365, px = Math.abs(h.value_before / (h.qty * h.multiplier));
    return { off: Math.abs(h.strike! / close - (1 - DROP)) + (h.kind === 'put' ? 0 : 0.5), T, v: ivOf(px, close, h.strike!, T, h.kind === 'put') };
  }).filter((x) => x.T > 0.2 && x.v > 0.05 && x.v < 2.5).sort((a, b) => a.off - b.off);
  const v = L[0]?.v ?? (iv && iv > 0.05 ? Math.round(iv * 20) / 20 : 0.4);
  return Math.round(bs(1, 1 - DROP, 1, v, true) * 1e4) / 1e4;
}

function one(s: Src, b: 'S' | 'N', t: string, px: number, iv: number | null, rate: number): Omit<Row, 'iv'> | null {
  const H = s.holdings.filter((h) => h.book_id === b && h.ticker === t && h.leg !== 'hedge' && h.qty), C = s.closes[t] ?? [], last = C[C.length - 1]; if (!H.length || !last) return null;
  const closeBefore = (at: string) => { const { day, hm } = parts(at); for (let i = C.length - 1; i >= 0; i--) if (C[i][0] < day || (C[i][0] === day && hm >= '16:00')) return C[i][1]; return last[1]; };
  const T = s.trades.filter((x) => x.book_id === b && x.ticker === t && x.leg !== 'hedge').sort((x, y) => (x.at < y.at ? -1 : 1)), key = (k: number, ex: string) => `${k}|${ex}`;
  // the last day calls were sold, strike by strike, and that day's close. Until a day has its close, the price now stands in for it
  const fromOf = (list: Trade[], K: number, open: Set<string>) => { let d = ''; for (const x of list) if (x.kind === 'call' && x.leg === 'calls_sold' && x.opens && x.strike === K && open.has(key(K, x.expiry!)) && x.day > d) d = x.day; const c = d && [...C].reverse().find((y) => y[0] <= d); return { f: !d ? last[1] : c && c[0] === d ? c[1] : d > last[0] ? px : c ? c[1] : last[1], n: d ? Date.parse(d) / 864e5 : 0 }; };
  // where the account stands now, then the events since the steps began taken back out, then played forward one by one
  const now = { sh: 0, cb: 0, sold: new Map<string, { k: number; n: number }>() };
  for (const h of H) if (h.kind === 'share') now.sh += h.qty; else if (h.leg === 'calls_bought') now.cb += h.qty; else if (h.leg === 'calls_sold') now.sold.set(key(h.strike!, h.expiry!), { k: h.strike!, n: Math.abs(h.qty) });
  const put = (o: typeof now, x: Trade, sg: 1 | -1) => {
    const q = (x.opens ? 1 : -1) * sg * x.qty;
    if (x.kind === 'share') o.sh += q; else if (x.leg === 'calls_bought') o.cb += q;
    else if (x.leg === 'calls_sold') { const k = key(x.strike!, x.expiry!), n = (o.sold.get(k)?.n ?? 0) + q; if (n > 0) o.sold.set(k, { k: x.strike!, n }); else o.sold.delete(k); }
  };
  const view = vOf(s.views?.[t]?.view), log = ((s as any).viewLog ?? []) as { t: string; at: string; was: string | null; now: string | null }[];
  const E: Ev[] = [...T.filter((x) => x.day >= BEGAN).map((x) => ({ at: x.at, day: x.day, e: 'trade' as const, t: x })), ...log.filter((x) => x.t === t && parts(x.at).day >= BEGAN).map((x) => ({ at: x.at, day: parts(x.at).day, e: 'view' as const, was: vOf(x.was), now: vOf(x.now) }))].sort((x, y) => (x.at < y.at ? -1 : 1));
  const own = [...s.accountDays].reverse().find((d) => d.book_id === b), money = own?.value ?? 0, hold = putPart(H, last[1], last[0], iv), left = Math.round(H.reduce((a, h) => a + (h.leg === 'calls_sold' ? Math.abs(h.value) : 0), 0));
  const st = { sh: now.sh, cb: now.cb, sold: new Map(now.sold) }; for (const x of [...E].reverse()) if (x.e === 'trade') put(st, x.t, -1);
  const first = E.find((x) => x.e === 'view') as Extract<Ev, { e: 'view' }> | undefined; let look = first ? first.was : view, added: Added[] = [], base: Record<string, number> = {};
  // cash that is really his pays for the shares first. Only the rest is borrowed
  const shorts = s.holdings.filter((h) => h.book_id === b && h.leg === 'hedge' && h.kind === 'share' && h.qty < 0).reduce((a, h) => a - h.value, 0), free = Math.max(0, (own?.cash ?? 0) - shorts);
  const input = (o: typeof st, upto: string | null, close: number, p: number): In => {
    const open = new Set(o.sold.keys()), by = new Map<number, number>(); for (const x of o.sold.values()) by.set(x.k, (by.get(x.k) ?? 0) + x.n);
    const list = upto ? T.filter((x) => x.at <= upto) : T, sold: Sold[] = [...by].sort((a, c) => a[0] - c[0]).map(([k, n]) => { const { f, n: d } = fromOf(list, k, open); return [k, n, f, d]; });
    const need = setsOf({ sh: o.sh, cb: o.cb, sold, added }).reduce((a, x) => a + x.q * x.k, 0);
    return { sh: o.sh, cb: o.cb, sold, close, px: p, view: look, own: money, base, added, put: hold, rate: Math.round(rate * (need > 0 ? Math.max(0, 1 - free / need) : 1) * 1e4) / 1e4, left };
  };
  for (const x of E) {
    const c = closeBefore(x.at);
    if (x.e === 'view') { look = x.now; base = {}; for (const z of setsOf(input(st, x.at, c, c))) base[String(z.k)] = c; continue; }
    const y = x.t;
    if (y.kind === 'share' && y.opens) {
      // shares he adds fill the lowest step first, then the one above it. What no step asked for is simply shares he holds
      let q = y.qty; const P = plan(input(st, x.at, c, y.price));
      for (const z of P.steps) { if (q <= 0) break; if (!z.q) continue; const g = Math.min(q, z.q), h = added.find((a) => a.p === z.p && a.k === z.k && a.of != null), all = (h?.q ?? 0) + g, of = h?.of ?? z.q; if (h) { h.q = all; if (all >= of) delete h.of; } else added.push({ p: z.p, q: g, k: z.k, ...(g < z.q ? { of } : {}) }); q -= g; }
    } else if (y.kind === 'share') { let q = y.qty; while (q > 0 && added.length) { const z = added[added.length - 1], g = Math.min(q, z.q); z.of = z.of ?? z.q; z.q -= g; q -= g; if (!z.q) added.pop(); } }
    put(st, y, 1);
    if (y.leg === 'calls_sold') {
      const i = input(st, y.at, c, y.price);
      if (y.opens) { const z = setsOf(i).find((w) => y.strike! >= w.k && y.strike! <= w.k * 1.1 + 1e-9); if (z) { added = added.filter((a) => a.k < z.k || a.k > z.k * 1.1 + 1e-9); for (const k of Object.keys(base)) if (+k >= z.k && +k <= z.k * 1.1 + 1e-9) delete base[k]; } }   // new calls in a set: its line starts again
      else added = added.filter((a) => i.sold.some((w) => w[0] >= a.k * 0.999));   // the calls it aimed at are gone
    }
    // a set can aim at another strike once its lowest one is covered or closed: the shares already added move with it
    const Z = setsOf(input(st, x.at, c, c)); for (const a of added) { const z = Z.find((w) => w.k === a.k) ?? [...Z].reverse().find((w) => w.k <= a.k) ?? null; if (z && a.k <= z.k * 1.1 + 1e-9) { if (base[String(a.k)] != null && base[String(z.k)] == null) base[String(z.k)] = base[String(a.k)]; a.k = z.k; } }
  }
  look = view; const i = input(st, null, last[1], px);
  return { b, in: i, ...plan(i), was: last[0] === parts(s.now).day ? C[C.length - 2]?.[1] ?? null : null };
}

/** Every position's steps, by ticker: one row for each account that holds it, Sunny first. */
export function steps(s: Src, acct: Acct, names: { t: string; price: number; iv: number | null; move?: number | null }[]): Record<string, Row[]> {
  const rate = rateOf(s), o: Record<string, Row[]> = {};
  for (const n of names) { const iv = Math.round((n.move ?? n.iv ?? 0) * 1e4) / 100, R = booksOf(acct).map((b) => { const o = one(s, b, n.t, n.price, n.iv, rate); return o && { ...o, iv }; }).filter(Boolean) as Row[]; if (R.length) o[n.t] = R; }
  return o;
}
