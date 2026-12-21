/**
 * Sundial as the collar page (handoff 2026-12-16, SunnyCollar). Info only: Sundial never sizes and never suggests a strike.
 * The book is a collar: shares, a bought put under every 100 shares, calls sold far out (17 Dec 2027, 21 Jan 2028) only on a
 * day a name is up 5% or more (Nik, 16 Dec 2026: every name, Nvidia and SpaceX too). Bought calls only: Uber, Netflix.
 *
 * One reply per account (a = Sunny, b = Nicolay, ab = Together), two halves:
 *   slow  (kept per NAME in sundial_collar_cache since 21 Dec 2026, read again after the reply once 30 minutes old or a
 *         day behind: keptRows below): a year of closes per name (Theta
 *         EOD) for the 5% days, the 1-year high, the last month's sessions, each name's swing (annual stdev), the links
 *         between names (correlation), the clusters that move together, and the 1-year IV (the ATM call nearest a year out).
 *   live  (every call): the book = IBKR's last nightly report plus every trade since (option_trades, share_lots,
 *         share_sells), priced at the live share price (ticker_quotes_live) and the live option marks
 *         (option_greeks_live); yesterday = the same book less the session's trades, at yesterday's closes and marks
 *         (leg_marks_daily). Every change on the page is now against yesterday.
 * Book metrics follow mode 'metrics' (15 Dec 2026): max loss floors shares at the put strike from IBKR's cost per share,
 * put cost = bought puts ending after 14 days at cost, calls kept = sold less bought back since the book began.
 */
import { addDays, bs, isWeekday, ivFrom } from '../_shared/sundial.ts';
import { BOOKS } from '../_shared/books.ts';

type Row = Record<string, any>;
export interface Deps {
  db(path: string): Promise<Row[]>;
  dbPage(path: string): Promise<Row[]>;
  send(method: string, path: string, body: unknown, prefer?: string): Promise<boolean>;
  eod(sym: string, from: string, to: string): Promise<Map<string, number>>;
  expiries(t: string): Promise<string[]>;
  quotes(t: string, ex: string): Promise<{ K: number; put: boolean; mid: number | null }[]>;
  bookPositions(b: string): Promise<{ asOf: string | null; rows: Row[]; hedge?: Row[] }>;
}
export interface Ctx { day: string; mins: number; closed: Set<string>; closeMins: number; open: boolean }

/** Options on these funds are the index hedge's, never a name (Nik, 21 Dec 2026: the QQQ calls bought with the short show
    "with the hedge only", on Forecast's hedge card and pill; never in bets, Positions, Home, Search or a delta range).
    SPY is held as a name, so SPY options stay with it. sunny-home and sunny-search keep the same list. */
export const HEDGE_OPT = new Set(['QQQ']);
const HEDGE_DAYS = 14, SOON_DAYS = 90, DROP = 0.1, JUMP = 5, SLOW_TTL = 30 * 60_000, LINK = 0.5, R = 0.04;
/** The web page's two lines (handoff 2026-12-16 evening, README §0 and QUESTIONS Q1, Q2), set per name since 17 Dec
    (VOL below). Change them here; the reply carries them so the page can say what they are. */
// Danger (17 Dec handoff, a setting): share delta under this share of the shares held, with calls sold taking more delta than the puts.
// Retired 18 Dec for the delta range (RANGE below); kept only because rules.danger still goes to phones on TestFlight 86 and older.
const DANGER = { under: 0.5 };
/** Each stock's delta range (Nik, 21 Dec 2026, replacing the 18 Dec "−2% of the shares on a big month" range): "I don't
 *  want to be panicking if Tesla jumps by 5% ... I don't want delta to turn negative ... well, I also don't want so much
 *  delta." Every held name, new tickers too, from its own volatility, worked out on every call:
 *    normal week  the 1-year IV (else the usual 30-day IV, else today's, else the last month's real moves) x sqrt(5/252)
 *    bottom       how much delta a normal UP week takes off: every leg repriced (Black-Scholes, the leg's own IV) at the
 *                 price after that rise, a week later. Above the bottom, a normal jump cannot take delta below zero.
 *                 In an earnings week (report within `earnDays`) the rise is the larger of the normal week and what the
 *                 options price in through the report (the first expiry after it: its ATM IV x sqrt(days to it)).
 *    top          the most delta at which a normal DOWN week costs the lean's share of the position (shares x price):
 *                 lean x shares / normal week, never above the shares held. The lean is Nik's per name (sundial_names.lean,
 *                 he sets it from what he reads: less 0.5%, normal 1%, more 2%).
 *  Below the bottom is danger; above the top is too bullish and shows on the cards. A bottom over the top means the sold
 *  calls sit too near the price for this name's swings (further-out calls fix it). */
export const RANGE = { lean: { less: 0.005, normal: 0.01, more: 0.02 } as Record<string, number>, week: 5, later: 7, earnDays: 7, fallback: 0.4 };
export const leanOf = (v: unknown) => (v === 'less' || v === 'more' ? v : 'normal');
/** The last month's real swing, a year's worth (stdev of 21 daily returns x sqrt(252)); null with under 15 returns. */
function monthVol(closes: [string, number][] | undefined): number | null {
  const c = (closes ?? []).slice(-22).map(([, v]) => v), r: number[] = [];
  for (let i = 1; i < c.length; i++) if (c[i - 1] > 0) r.push(c[i] / c[i - 1] - 1);
  if (r.length < 15) return null;
  const mu = r.reduce((s, x) => s + x, 0) / r.length;
  return Math.sqrt(r.reduce((s, x) => s + (x - mu) ** 2, 0) / (r.length - 1) * 252);
}
// Bets on the Allocation tree map: names join a group while their average link is BET_LINK or more (Nik, 17 Dec: 0.3,
// so the groups that make Real bets low show; at 0.5 only Nvidia's and Intuit's did). LINK (0.5) stays for the old chips.
export const BET_LINK = 0.3;
/* Links weigh recent days more (Nik, 20 Dec 2026: "monitor each day how much they're moving; if they move more
   separately it should count and tell me, and if they now move together"). Over the same year of daily returns, a day
   LINK_HALF sessions back counts half as much as the latest. A flat year took months to show a change (on 20 Dec the
   flat year read Real bets 3.61, the weighted one 3.48, the last 3 months alone 3.18: Lululemon and Nike had started
   moving with Intuit, Adobe, PayPal and Netflix). BET_WEEK: the bets are compared with this many sessions back, and
   each name that joined or left a bet is named on the Real bets card. */
export const LINK_HALF = 63, BET_WEEK = 5;
const RULES = { ivHigh: 1.2, earnSoon: 14, putsEnd: 30 };
/** Each name's own lines (Nik, 17 Dec, after the 5-year test in research/vol-signals): a normal day is the name's usual
    30-day volatility / sqrt(252) (its realised year, then today's volatility, when there is no usual yet). Up VOL.k normal
    days or more is a day to sell calls; down VOL.k or more is a chance to add, on the day itself (a second day made no
    difference). The call: 1 a year out, about outRunner% above the price on the runners (far calls lost there in the
    test), outSlow% on the slower names. Names in neither list (new adds, not tested yet) are treated as runners. */
const VOL = { k: 2, outRunner: 70, outSlow: 30, slow: ['FIS', 'INTU', 'PYPL', 'LULU', 'CVS', 'NKE', 'TLT'], fallback: 5 };
const normalDay = (vol: number | null) => (vol != null && vol > 0 ? vol * 100 / Math.sqrt(252) : null);
const lineOf = (nd: number | null) => (nd == null ? VOL.fallback : Math.round(VOL.k * nd * 10) / 10);
export const ACCT: Record<string, { books: string[]; label: string }> = { a: { books: ['S'], label: 'Sunny' }, b: { books: ['N'], label: 'Nicolay' }, ab: { books: ['S', 'N'], label: 'Together' } };
const HI = ['NVDA', 'SPCX'];
/** Theta's closes are not split-adjusted: closes before the first day on the new count are divided (SanDisk 8-for-1, first
    traded split on 20 Nov 2026; Netflix 10-for-1 on 17 Nov 2025). A new split goes here. */
const SPLITS: Record<string, [string, number][]> = { SNDK: [['2026-11-20', 8]], NFLX: [['2025-11-17', 10]] };
const adj = (t: string, d: string, v: number) => (SPLITS[t] ?? []).reduce((x, [on, k]) => (d < on ? x / k : x), v);
const r1 = (x: number) => Math.round(x * 10) / 10, r2 = (x: number) => Math.round(x * 100) / 100, r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dm = (d: string) => `${Number(d.slice(8, 10))} ${MON[Number(d.slice(5, 7)) - 1]}`;
const ORD = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
const ord = (n: number) => ORD[n] ?? `${n}th`;
const sg = (x: number) => `${x < 0 ? '−' : '+'}${Math.abs(x).toFixed(1)}%`;
export const daysTo = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
export const tradingBefore = (d: string, closed: Set<string>) => { let x = addDays(d, -1); while (!isWeekday(x) || closed.has(x)) x = addDays(x, -1); return x; };
export const isTrading = (d: string, closed: Set<string>) => isWeekday(d) && !closed.has(d);
const legKey = (t: string, pc: string, K: number, ex: string) => `${t}|${pc}|${+K}|${ex}`;
/** Black-Scholes delta (no dividends). */
const delta = (S: number, K: number, T: number, v: number, put: boolean) => {
  if (!(T > 1e-6) || !(v > 0)) return put ? (S < K ? -1 : 0) : (S > K ? 1 : 0);
  const d1 = (Math.log(S / K) + (R + v * v / 2) * T) / (v * Math.sqrt(T));
  const n = 0.5 * (1 + erf(d1 / Math.SQRT2));
  return put ? n - 1 : n;
};
function erf(x: number) { const t = 1 / (1 + 0.3275911 * Math.abs(x)); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return x >= 0 ? y : -y; }

// ── The book: IBKR's last report plus the trades since ──
interface Stock { sh: number; cost: number }
interface Leg { t: string; pc: 'C' | 'P'; K: number; ex: string; q: number; cost: number; book: string }
interface Book { st: Map<string, Stock>; legs: Map<string, Leg> }
interface Trade { kind: 'opt' | 'buy' | 'sell'; t: string; date: string; book: string; pc?: 'C' | 'P'; K?: number; ex?: string; dq: number; px: number; short?: boolean }

function applyTrade(b: Book, x: Trade, sign: 1 | -1) {
  if (x.kind === 'opt') {
    const k = legKey(x.t, x.pc!, x.K!, x.ex!) + '|' + x.book;
    const l = b.legs.get(k) ?? { t: x.t, pc: x.pc!, K: x.K!, ex: x.ex!, q: 0, cost: 0, book: x.book };
    const dq = sign * x.dq;
    // opening (same sign as the holding, or from flat) adds the price paid or taken in; closing takes off the average
    if (l.q === 0 || Math.sign(dq) === Math.sign(l.q)) l.cost += dq * x.px * 100;
    else l.cost -= (l.cost / l.q) * Math.min(Math.abs(dq), Math.abs(l.q)) * Math.sign(l.q);
    l.q += dq;
    if (Math.abs(l.q) < 1e-9) b.legs.delete(k); else b.legs.set(k, l);
  } else {
    const s = b.st.get(x.t) ?? { sh: 0, cost: 0 };
    const dq = sign * (x.kind === 'buy' ? x.dq : -x.dq);
    if (dq > 0 || s.sh <= 0) s.cost += dq * x.px; else s.cost -= (s.cost / s.sh) * Math.min(-dq, s.sh);
    s.sh += dq;
    if (Math.abs(s.sh) < 1e-9) b.st.delete(x.t); else b.st.set(x.t, s);
  }
}
const cloneBook = (b: Book): Book => ({ st: new Map([...b.st].map(([k, v]) => [k, { ...v }])), legs: new Map([...b.legs].map(([k, v]) => [k, { ...v }])) });

async function bookOf(d: Deps, books: string[], today: string) {
  const book: Book = { st: new Map(), legs: new Map() };
  const trades: Trade[] = [];
  const asOf: Record<string, string | null> = {};
  /* prev = the contract's value going into today (IBKR's last nightly mark, fills since at their price); cashT = paid today
     (negative = taken in); opened = the day the contracts now open were first bought or sold (21 Dec 2026, the hedge card) */
  type HOpt = { pc: 'P' | 'C'; K: number; ex: string; q: number; cost: number; prev: number; cashT: number; opened: string | null };
  /* t0 = the short going into today; cash0 = the cash from today's hedge trades (in for a short, out for a cover) */
  const hedge: { t: string; book: string; shares: number; avg: number | null; opened: string | null; realized: number; t0: number; cash0: number; opts: HOpt[] }[] = [];
  // 18 Dec (Nik: "the Sundial page is very very slow"): the books are read side by side, not one after the other
  const per = await Promise.all(books.map(async (b) => {
    const pos = await d.bookPositions(b);
    const since = pos.asOf ?? addDays(today, -7);
    const [ot, lots, sells, hts, hot] = await Promise.all([
      d.dbPage(`option_trades?book_id=eq.${b}&voided_at=is.null&trade_date=gt.${since}&order=executed_at.asc.nullslast,id.asc&select=ticker,trade_date,action,option_type,direction,contracts,strike,premium,expiry`),
      d.dbPage(`share_lots?book_id=eq.${b}&voided_at=is.null&acquired_date=gt.${since}&select=ticker,acquired_date,qty_original,cost_per_share`),
      d.dbPage(`share_sells?book_id=eq.${b}&voided_at=is.null&trade_date=gt.${since}&select=ticker,trade_date,quantity,price`),
      d.dbPage(`hedge_trades?book_id=eq.${b}&voided_at=is.null&order=trade_date.asc,executed_at.asc.nullslast,id.asc&select=ticker,side,quantity,price,trade_date,realized_pl`).catch(() => [] as Row[]),
      // every trade in the hedge's options, for the day each contract now open was opened
      d.dbPage(`option_trades?book_id=eq.${b}&voided_at=is.null&ticker=in.(${[...HEDGE_OPT].join(',')})&order=trade_date.asc,executed_at.asc.nullslast,id.asc&select=ticker,trade_date,action,option_type,direction,contracts,strike,expiry`).catch(() => [] as Row[]),
    ]);
    return { b, pos, ot, lots, sells, hts, hot };
  }));
  for (const { b, pos, hts, ot, hot } of per) {
    /* The index hedge (20 Dec 2026): IBKR's last nightly short plus the hedge trades since, apart from the book.
       opened = the day the short now open was put on (the last time it went from none to some). */
    const by = new Map<string, { t: string; book: string; sh: number; cost: number; opened: string | null; realized: number; t0: number; cash0: number; opts: Map<string, HOpt> }>();
    const hOf = (t: string) => by.get(t) ?? by.set(t, { t, book: b, sh: 0, cost: 0, opened: null, realized: 0, t0: 0, cash0: 0, opts: new Map() }).get(t)!;
    // the hedge's options (HEDGE_OPT): IBKR's nightly rows plus the trades since, one entry a contract
    const opt = (t: string, pc: 'P' | 'C', K: number, ex: string, q: number, cost: number, prev: number, cashT: number) => {
      const m = hOf(t).opts, k = `${pc}|${K}|${ex}`, o = m.get(k) ?? m.set(k, { pc, K, ex, q: 0, cost: 0, prev: 0, cashT: 0, opened: null }).get(k)!;
      o.q += q; o.cost += cost; o.prev += prev; o.cashT += cashT;
    };
    for (const r of pos.hedge ?? []) {
      if (r.asset_category === 'OPT') {
        const q = Number(r.position);
        opt(String(r.underlying).toUpperCase().trim(), r.put_call === 'P' ? 'P' : 'C', Number(r.strike), String(r.expiry), q, Number(r.cost_basis_money) || 0, q * (Number(r.mark_price) || 0) * (Number(r.multiplier) || 100), 0);
        continue;
      }
      const h = hOf(String(r.symbol || r.underlying).toUpperCase()); h.sh += -Number(r.position); h.cost += -Number(r.cost_basis_money || 0); h.t0 += -Number(r.position);
    }
    for (const r of ot) {
      const t = String(r.ticker).toUpperCase(); if (!HEDGE_OPT.has(t)) continue;
      const q = (r.action === 'open' ? 1 : -1) * (r.direction === 'long' ? 1 : -1) * Number(r.contracts), usd = q * (Number(r.premium) || 0) * 100, td = String(r.trade_date) === today;
      opt(t, r.option_type === 'put' ? 'P' : 'C', Number(r.strike), String(r.expiry), q, usd, td ? 0 : usd, td ? usd : 0);
    }
    // the day each open contract was opened: the last time it went from none to some
    const oq = new Map<string, number>();
    for (const r of hot) {
      const t = String(r.ticker).toUpperCase(), pc = r.option_type === 'put' ? 'P' : 'C', k = `${t}|${pc}|${Number(r.strike)}|${String(r.expiry)}`;
      const was = oq.get(k) ?? 0, nowQ = was + (r.action === 'open' ? 1 : -1) * (r.direction === 'long' ? 1 : -1) * Number(r.contracts);
      oq.set(k, nowQ);
      const o = by.get(t)?.opts.get(`${pc}|${Number(r.strike)}|${String(r.expiry)}`);
      if (o && Math.round(was) === 0 && Math.round(nowQ) !== 0) o.opened = String(r.trade_date);
    }
    const run = new Map<string, number>();
    for (const r of hts as Row[]) {
      const t = String(r.ticker).toUpperCase(), q = Number(r.quantity), h = hOf(t), was = run.get(t) ?? 0, nowQ = was + (r.side === 'short' ? q : -q);
      if (was <= 0 && nowQ > 0) h.opened = String(r.trade_date);
      run.set(t, nowQ);
      if (r.side === 'cover') h.realized += Number(r.realized_pl || 0);
      if (pos.asOf && String(r.trade_date) <= pos.asOf) continue;   // already in IBKR's nightly report
      if (String(r.trade_date) === today) h.cash0 += (r.side === 'short' ? 1 : -1) * q * Number(r.price);
      else h.t0 += r.side === 'short' ? q : -q;
      if (r.side === 'short') { h.sh += q; h.cost += q * Number(r.price); }
      else if (h.sh > 0) { h.cost -= h.cost / h.sh * Math.min(q, h.sh); h.sh -= Math.min(q, h.sh); }
    }
    for (const h of by.values()) hedge.push({ t: h.t, book: h.book, shares: Math.round(h.sh), avg: h.sh > 0 ? Math.round(h.cost / h.sh * 100) / 100 : null, opened: h.sh > 0 ? h.opened : null, realized: Math.round(h.realized),
      t0: Math.round(h.t0), cash0: Math.round(h.cash0),
      opts: [...h.opts.values()].filter((o) => Math.round(o.q) !== 0).map((o) => ({ ...o, q: Math.round(o.q), cost: Math.round(o.cost), prev: Math.round(o.prev), cashT: Math.round(o.cashT) })) });
  }
  for (const { b, pos, ot, lots, sells } of per) {
    asOf[b] = pos.asOf;
    for (const r of pos.rows) {
      const t = String(r.underlying || r.symbol), q = Number(r.position), cost = Number(r.cost_basis_money) || 0;
      if (r.asset_category === 'STK') { const s = book.st.get(t) ?? { sh: 0, cost: 0 }; s.sh += q; s.cost += cost; book.st.set(t, s); continue; }
      if (r.asset_category !== 'OPT' || !q || HEDGE_OPT.has(t.toUpperCase().trim())) continue;
      const pc = r.put_call === 'P' ? 'P' : 'C', k = legKey(t, pc, Number(r.strike), String(r.expiry)) + '|' + b;
      const l = book.legs.get(k) ?? { t, pc, K: Number(r.strike), ex: String(r.expiry), q: 0, cost: 0, book: b };
      l.q += q; l.cost += cost; book.legs.set(k, l);
    }
    for (const r of ot) if (!HEDGE_OPT.has(String(r.ticker).toUpperCase())) trades.push({ kind: 'opt', t: String(r.ticker), date: String(r.trade_date), book: b, pc: r.option_type === 'put' ? 'P' : 'C', K: Number(r.strike), ex: String(r.expiry),
      dq: (r.action === 'open' ? 1 : -1) * (r.direction === 'long' ? 1 : -1) * Number(r.contracts), px: Number(r.premium) || 0, short: r.direction === 'short' });
    for (const r of lots) trades.push({ kind: 'buy', t: String(r.ticker), date: String(r.acquired_date), book: b, dq: Number(r.qty_original), px: Number(r.cost_per_share) || 0 });
    for (const r of sells) trades.push({ kind: 'sell', t: String(r.ticker), date: String(r.trade_date), book: b, dq: Number(r.quantity), px: Number(r.price) || 0 });
  }
  for (const x of trades) applyTrade(book, x, 1);
  return { book, trades, asOf, hedge: hedge.filter((h) => h.shares > 0 || h.realized !== 0 || h.opts.length > 0) };
}

/** Timings of the last collar build (admin `timing: true` only). */
export let MARKS: [string, number][] | null = null;
/* ── Kept rows (21 Dec 2026, Nik: "Sundial is very slow ... takes too long to load") ──
   The slow half was kept per SET of names: every new ticker (he was adding names that morning) threw the whole store away,
   and the next caller waited 25-35 s while every name was read again from Theta. Now each piece is kept on its own row of
   sundial_collar_cache (one per name, shared by the three accounts), tagged with what it was read for (the last close and
   the day). A row that fits and is under its age limit is used as it is. A row that is old or was read for another day is
   used as it is too, and read again AFTER the reply has gone (EdgeRuntime.waitUntil), so no caller waits for a refresh. Only
   a piece never kept before (a brand-new name) is read while the caller waits, and only that piece. A `lease|` row stops
   two calls refreshing the same row at once. A refresh that comes back with nothing (Theta did not answer) never replaces a
   good row. */
declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void } | undefined;
const LEASE = 3 * 60_000;
/** Work to finish after the reply: kept alive by the runtime, never awaited by the caller. */
export const after = (p: Promise<unknown>) => {
  const q = p.catch(() => {});
  try { if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(q); } catch { /* runs on with the request */ }
};
const inKeys = (ks: string[]) => `in.(${ks.map((k) => encodeURIComponent(`"${k}"`)).join(',')})`;
export async function keptRows<T>(d: Deps, keys: string[], o: { tag: string; ttl: number; build: (key: string) => Promise<T>; good?: (v: T) => boolean; force?: boolean; par?: number }): Promise<Map<string, T>> {
  const out = new Map<string, T>();
  if (!keys.length) return out;
  const good = o.good ?? (() => true), par = o.par ?? 4, now = Date.now();
  const rows = o.force ? [] : await d.db(`sundial_collar_cache?key=${inKeys([...keys, ...keys.map((k) => 'lease|' + k)])}&select=key,at,body`).catch(() => [] as Row[]);
  const by = new Map(rows.map((r) => [String(r.key), r]));
  const missing: string[] = [], due: string[] = [];
  for (const k of keys) {
    const r = by.get(k), v = r?.body?.v as T | undefined;
    if (!r || v === undefined) { missing.push(k); continue; }
    out.set(k, v);
    const old = r.body.tag !== o.tag || now - Date.parse(String(r.at)) >= o.ttl;
    const leased = by.get('lease|' + k), busy = leased && now - Date.parse(String(leased.at)) < LEASE;
    if (old && !busy) due.push(k);
  }
  const read = async (ks: string[], had: boolean) => {
    const save: Row[] = [];
    for (let i = 0; i < ks.length; i += par) {
      await Promise.all(ks.slice(i, i + par).map(async (k) => {
        const v = await o.build(k).catch(() => undefined);
        if (v === undefined) return;
        if (had && !good(v)) return;   // Theta did not answer: the kept row stays
        out.set(k, v);
        save.push({ key: k, at: new Date().toISOString(), body: { tag: o.tag, v } });
      }));
    }
    if (save.length) await d.send('POST', 'sundial_collar_cache?on_conflict=key', save, 'resolution=merge-duplicates,return=minimal').catch(() => false);
  };
  if (due.length) {
    const at = new Date().toISOString();
    after(d.send('POST', 'sundial_collar_cache?on_conflict=key', due.map((k) => ({ key: 'lease|' + k, at, body: {} })), 'resolution=merge-duplicates,return=minimal')
      .then(() => read(due, true)));
  }
  if (missing.length) await read(missing, false);
  return out;
}

// ── The slow half: a year of closes, the swing, the IVs, the next report, per name; the links between them ──
interface Slow {
  key: string; at: string; sess: string; prev: string;
  names: Record<string, { closes: [string, number][]; sig: number | null; iv1y: number | null; iv30?: number | null; ivLast?: number | null; ivUsual?: number | null; ivDays?: number; earn?: { d: string; est: boolean } | null;
    earnMove?: { ex: string; move: number; iv: number } | null }>;
  links: Record<string, number>; linksPrev: Record<string, number>; linksWeek: Record<string, number>;
}
type SlowName = Slow['names'][string];
/** One name's slow piece: a year of closes to `to` (Theta EOD, a year at most per read: a 400-day ask came back empty), the
    swing (stdev of a year of daily returns), the 1-year and 30-day IV from the live mids, the usual IV (the median of a year
    of daily 30-day ATM readings in ticker_iv_daily, 20 sessions at least) and the last one, the next report, and in a
    report week (RANGE.earnDays) what the options price in through it. */
async function nameSlow(d: Deps, c: Ctx, t: string, to: string, S: number | undefined): Promise<SlowName> {
  const m = await d.eod(t, t === 'SPCX' ? '2026-06-12' : addDays(to, -365), to);
  const ds = [...m.keys()].filter((x) => isTrading(x, c.closed)).sort();
  const closes: [string, number][] = ds.map((x) => [x, r4(adj(t, x, m.get(x)!))]);
  const rs: number[] = [];
  for (let j = 1; j < closes.length; j++) rs.push(closes[j][1] / closes[j - 1][1] - 1);
  const yr = rs.slice(-252), mu = yr.reduce((s, x) => s + x, 0) / (yr.length || 1);
  const sig = yr.length > 20 ? Math.sqrt(yr.reduce((s, x) => s + (x - mu) ** 2, 0) / (yr.length - 1) * 252) : null;
  const S0 = S ?? closes.at(-1)?.[1] ?? 0, q = encodeURIComponent(t);
  const [iv1y, ivM, ivRows, earn] = await Promise.all([
    ivYear(d, t, c.day, S0).catch(() => null),
    iv30(d, t, c.day, S0).catch(() => null),
    d.db(`ticker_iv_daily?ticker=eq.${q}&snapshot_date=gte.${addDays(c.day, -365)}&atm_iv=not.is.null&order=snapshot_date.asc&select=atm_iv`).catch(() => [] as Row[]),
    d.db(`earnings_events?ticker=eq.${q}&report_date=gte.${c.day}&order=report_date.asc&limit=1&select=report_date,date_estimated`).catch(() => [] as Row[]),
  ]);
  const v = ivRows.map((r) => Number(r.atm_iv)).filter((x) => x > 0 && x < 5), s = [...v].sort((a, b) => a - b), n = s.length;
  const e = earn[0] ? { d: String(earn[0].report_date), est: !!earn[0].date_estimated } : null;
  const k = e ? daysTo(c.day, e.d) : -1;
  const earnMove = e && k >= 0 && k <= RANGE.earnDays ? await earnMoveOf(d, t, c.day, e.d, S0).catch(() => null) : null;
  return {
    closes: closes.slice(-260), sig: sig == null ? null : r4(sig), iv1y, iv30: ivM,
    ivLast: n ? r4(v[n - 1]) : null, ivDays: n, ivUsual: n >= 20 ? r4(n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null,
    earn: e, earnMove,
  };
}
async function slowOf(d: Deps, c: Ctx, acct: string, names: string[], sess: string, prev: string, force: boolean, spot: Map<string, number>): Promise<Slow> {
  const to = sess === c.day ? addDays(sess, -1) : sess;
  // the closes wanted end on the last session before `to`'s day ends: the same for a Monday before and after the open
  const lastSess = isTrading(to, c.closed) ? to : tradingBefore(to, c.closed);
  const got = await keptRows(d, names.map((t) => `n1|${t}`), {
    tag: `${lastSess}|${c.day}`, ttl: SLOW_TTL, force, good: (v: SlowName) => v.closes.length > 0,
    build: (k) => { const t = k.slice(3); return nameSlow(d, c, t, lastSess, spot.get(t)); },
  });
  const out: Slow = { key: `v5|${acct}|${sess}`, at: new Date().toISOString(), sess, prev, names: {}, links: {}, linksPrev: {}, linksWeek: {} };
  const rets = new Map<string, Map<string, number>>();
  for (const t of names) {
    const sn = got.get(`n1|${t}`) ?? { closes: [], sig: null, iv1y: null, iv30: null, ivLast: null, ivUsual: null, ivDays: 0, earn: null, earnMove: null };
    out.names[t] = sn;
    const rs = new Map<string, number>();
    for (let j = 1; j < sn.closes.length; j++) rs.set(sn.closes[j][0], sn.closes[j][1] / sn.closes[j - 1][1] - 1);
    rets.set(t, rs);
  }
  // the links: a year of daily returns to the last close, recent days weighted more (LINK_HALF), the same a session
  // earlier (the "was" on Real bets) and BET_WEEK sessions earlier (which bets changed)
  const pair = (a: string, b: string, upTo: string) => {
    const A = rets.get(a)!, B = rets.get(b)!, xs: number[] = [], ys: number[] = [];
    for (const [dt, x] of A) { if (dt > upTo) continue; const y = B.get(dt); if (y != null) { xs.push(x); ys.push(y); } }
    const n = Math.min(xs.length, 252), X = xs.slice(-n), Y = ys.slice(-n);
    if (n < 60) return null;
    const w = X.map((_, i) => 0.5 ** ((n - 1 - i) / LINK_HALF)), W = w.reduce((s, v) => s + v, 0);
    const mx = X.reduce((s, v, i) => s + w[i] * v, 0) / W, my = Y.reduce((s, v, i) => s + w[i] * v, 0) / W;
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxy += w[i] * (X[i] - mx) * (Y[i] - my); sxx += w[i] * (X[i] - mx) ** 2; syy += w[i] * (Y[i] - my) ** 2; }
    return sxx > 0 && syy > 0 ? r4(sxy / Math.sqrt(sxx * syy)) : null;
  };
  const lastClose = to, before = tradingBefore(to, c.closed);
  let weekAgo = to; for (let i = 0; i < BET_WEEK; i++) weekAgo = tradingBefore(weekAgo, c.closed);
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const k = pk(names[i], names[j]), a = pair(names[i], names[j], lastClose), b = pair(names[i], names[j], before), wk = pair(names[i], names[j], weekAgo);
    if (a != null) out.links[k] = a;
    if (b != null) out.linksPrev[k] = b;
    if (wk != null) out.linksWeek[k] = wk;
  }
  return out;
}
/** The session the page is about: today from the open (and after the close), else the last session. */
export const sessOf = (c: Ctx) => (c.open && c.mins >= 570 ? c.day : tradingBefore(c.day, c.closed));
export const pk = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
/** The 1-year IV: at the money on the listed expiry nearest a year out (8 to 16 months), from the live mids. */
async function ivYear(d: Deps, t: string, day: string, S: number): Promise<number | null> {
  if (!(S > 0)) return null;
  const exs = (await d.expiries(t)).filter((e) => { const n = daysTo(day, e); return n >= 240 && n <= 490; });
  if (!exs.length) return null;
  const ex = exs.sort((a, b) => Math.abs(daysTo(day, a) - 365) - Math.abs(daysTo(day, b) - 365))[0];
  // the call and the put at the strike nearest the price, averaged (a dividend, as on TLT, pulls one down and the other up)
  const all = (await d.quotes(t, ex)).filter((q) => q.mid);
  const T = daysTo(day, ex) / 365;
  const ivs = [false, true].map((put) => {
    const q = all.filter((x) => x.put === put).sort((a, z) => Math.abs(a.K - S) - Math.abs(z.K - S))[0];
    return q ? ivFrom(q.mid!, S, q.K, T, put) : null;
  }).filter((x): x is number => x != null);
  return ivs.length ? r4(ivs.reduce((a, x) => a + x, 0) / ivs.length) : null;
}
/** What the options price in through an earnings report: on the first expiry after the report day (an expiry on the day
    itself may end before an after-close report), the ATM call and put IV averaged, x sqrt(days to that expiry / 365). */
async function earnMoveOf(d: Deps, t: string, day: string, report: string, S: number): Promise<{ ex: string; move: number; iv: number } | null> {
  if (!(S > 0)) return null;
  const ex = (await d.expiries(t)).filter((e) => e > report).sort()[0];
  if (!ex || daysTo(day, ex) > 45) return null;
  const T = Math.max(daysTo(day, ex), 1) / 365;
  const all = (await d.quotes(t, ex)).filter((q) => q.mid);
  const ivs = [false, true].map((put) => {
    const q = all.filter((x) => x.put === put).sort((a, z) => Math.abs(a.K - S) - Math.abs(z.K - S))[0];
    return q ? ivFrom(q.mid!, S, q.K, T, put) : null;
  }).filter((x): x is number => x != null && x > 0.01 && x < 6);
  if (!ivs.length) return null;
  const iv = ivs.reduce((a, x) => a + x, 0) / ivs.length;
  return { ex, iv: r4(iv), move: r4(iv * Math.sqrt(T)) };
}
/** The 30-day IV, read the way ticker-iv-snapshot reads it each evening (so now and usual compare like with like): the
    expiry nearest 30 days (16 to 44), the call at the strike nearest the price, from the live mid. */
async function iv30(d: Deps, t: string, day: string, S: number): Promise<number | null> {
  if (!(S > 0)) return null;
  const exs = (await d.expiries(t)).filter((e) => { const n = daysTo(day, e); return n >= 16 && n <= 44; });
  if (!exs.length) return null;
  const ex = exs.sort((a, b) => Math.abs(daysTo(day, a) - 30) - Math.abs(daysTo(day, b) - 30))[0];
  const q = (await d.quotes(t, ex)).filter((x) => x.mid && !x.put).sort((a, z) => Math.abs(a.K - S) - Math.abs(z.K - S))[0];
  const v = q ? ivFrom(q.mid!, S, q.K, daysTo(day, ex) / 365, false) : null;
  return v != null && v > 0.01 && v < 5 ? r4(v) : null;
}

// ── The page ──
/** keep (Forecast, 20 Dec 2026): also hand back what the page's reply leaves out, the year of closes per name (`_slow`),
    the Real bets weights (`_rb`) and links (`_links`, `_linkAvg`). Never sent as the collar reply. */
export async function collar(d: Deps, c: Ctx, owned: string[], acctIn: string, build: string, force = false, keep = false) {
  const t0 = Date.now(); MARKS = []; const mark = (l: string) => MARKS?.push([l, Date.now() - t0]);
  const acct = ACCT[acctIn] ? acctIn : 'ab';
  const books = ACCT[acct].books.filter((b) => owned.includes(b));
  if (!books.length) return { build, error: 'no book' };
  const label = books.length === 2 ? 'Together' : BOOKS[books[0]].name;
  // the session the moves are for: today from the open, else the last session; yesterday = the session before it
  const live = c.open && c.mins >= 570 && c.mins < c.closeMins;
  const afterClose = c.open && c.mins >= c.closeMins;
  const sess = sessOf(c);
  const prev = tradingBefore(sess, c.closed);
  const state = live ? 'open' : afterClose ? 'closed' : c.open ? 'premarket' : isWeekday(c.day) ? 'holiday' : 'weekend';

  // read now what needs only the books and the session, so they come back while the book is built (18 Dec, speed)
  const mStart = sess.slice(0, 8) + '01';
  const keptP = Promise.all(books.map((b) => d.dbPage(`option_trades?book_id=eq.${b}&option_type=eq.call&direction=eq.short&voided_at=is.null&trade_date=gte.${BOOKS[b].start}&select=ticker,trade_date,action,contracts,premium`)));
  const avdP = d.db(`account_value_daily?book_id=in.(${books.join(',')})&report_date=gte.${mStart}&report_date=lt.${sess}&select=book_id,report_date,mtm,stock,options&order=report_date.asc`).catch(() => [] as Row[]);
  keptP.catch(() => {});   // handled where it is awaited; this only stops an early failure counting as unhandled
  const { book: now, trades, hedge } = await bookOf(d, books, c.day);
  mark('book');
  /* The day's money for Sundial's read (21 Dec 2026, Nik: "It says quiet day, but the portfolio lost like 3.5%"): IBKR
     measures the day against the account's own money (net liquidation at the last report), not the positions, so that is
     read here; and the index hedge's day, as IBKR counts it in the account: the short (worth now less worth at the last
     close, plus today's cash) and its options (worth now less worth going into today less paid today). The hedge only on
     a trading day (t0 and cash0 are counted from today). Both read while the book is built. */
  const navP = d.db(`account_value_daily?book_id=in.(${books.join(',')})&report_date=lt.${sess}&report_date=gte.${addDays(sess, -14)}&select=book_id,report_date,nav&order=report_date.desc`)
    .then((rs) => {
      let s = 0;
      for (const b of books) {
        const r = rs.filter((x) => x.book_id === b); if (!r.length) return null;
        const top = String(r[0].report_date); s += r.filter((x) => String(x.report_date) === top).reduce((a, x) => a + Number(x.nav || 0), 0);
      }
      return s > 0 ? s : null;
    }).catch(() => null);
  const hedgeDayP = (async () => {
    if (!hedge.length || c.day !== sess) return null;
    let usd = 0;
    for (const h of hedge) {
      const exs = [...new Set(h.opts.map((o) => o.ex))];
      const [ql, qc, ...qs] = await Promise.all([d.db(`ticker_quotes_live?ticker=eq.${h.t}&select=spot`), d.db(`daily_closes?ticker=eq.${h.t}&date=lt.${sess}&order=date.desc&limit=1&select=date,close_price`),
        ...exs.map((ex) => d.quotes(h.t, ex).catch(() => []))]);
      const qN = Number(ql[0]?.spot) || 0, qP = Number(qc[0]?.close_price) || 0;
      if ((h.shares || h.t0 || h.cash0) && !(qN > 0 && qP > 0)) return null;
      usd += -h.shares * qN + h.t0 * qP + h.cash0;
      for (const o of h.opts) {
        const mid = (qs[exs.indexOf(o.ex)] as Row[] ?? []).find((x) => x.put === (o.pc === 'P') && Math.abs(x.K - o.K) < 0.01)?.mid;
        if (mid == null) return null;
        usd += o.q * 100 * mid - o.prev - o.cashT;
      }
    }
    return Math.round(usd);
  })().catch(() => null);
  // calls and puts that ended before the session are gone (a leg ending on the session day was alive at its open)
  for (const [k, l] of now.legs) if (l.ex < sess) now.legs.delete(k);
  const was = cloneBook(now);
  for (const x of [...trades].reverse()) if (x.date >= sess) applyTrade(was, x, -1);
  for (const [k, l] of was.legs) if (l.ex < sess) was.legs.delete(k);   // like for like: only what is still held is compared

  const tick = [...new Set([...now.st.keys(), ...[...now.legs.values()].map((l) => l.t), ...was.st.keys(), ...[...was.legs.values()].map((l) => l.t)])]
    .filter((t) => (now.st.get(t)?.sh ?? 0) > 0 || [...now.legs.values()].some((l) => l.t === t)).sort();
  const inQ = (xs: string[]) => `in.(${xs.map(encodeURIComponent).join(',')})`;
  const [nm, quotes, legIds, sync] = await Promise.all([
    tick.length ? d.db(`sundial_names?ticker=${inQ(tick)}&select=*`) : Promise.resolve([] as Row[]),
    tick.length ? d.db(`ticker_quotes_live?ticker=${inQ(tick)}&select=ticker,spot,captured_at`) : Promise.resolve([] as Row[]),
    tick.length ? d.dbPage(`option_trades?book_id=in.(${books.join(',')})&voided_at=is.null&action=eq.open&expiry=gte.${prev}&ticker=${inQ(tick)}&select=id,ticker,option_type,strike,expiry,book_id`) : Promise.resolve([] as Row[]),
    Promise.all(books.map((b) => d.db(`ibkr_sync_runs?book_id=eq.${b}&status=eq.success&order=finished_at.desc&limit=1&select=book_id,finished_at`))).then((x) => x.flat()),
  ]);
  mark('names');
  // the slow half is read alongside the option marks (21 Dec 2026, speed): it needs only the names and the live prices
  const spot = new Map(quotes.filter((q) => Number(q.spot) > 0).map((q) => [String(q.ticker), { S: Number(q.spot), at: String(q.captured_at) }]));
  const slowP = slowOf(d, c, acct, tick, sess, prev, force, new Map([...spot].map(([k, v]) => [k, v.S])));
  slowP.catch(() => {});
  const info = new Map(nm.map((r) => [String(r.ticker), r]));
  const name = (t: string) => String(info.get(t)?.name ?? (t === 'SPCX' ? 'SpaceX' : t));
  // option marks: live (option_greeks_live) and yesterday's close (leg_marks_daily), found through the contract's trade ids
  const idsOf = new Map<string, string[]>();
  for (const r of legIds) { const k = legKey(String(r.ticker), r.option_type === 'put' ? 'P' : 'C', Number(r.strike), String(r.expiry)); idsOf.set(k, [...(idsOf.get(k) ?? []), String(r.id)]); }
  const ids = [...idsOf.values()].flat();
  const [gl, lm] = await Promise.all([
    ids.length ? chunked(ids, (xs) => d.db(`option_greeks_live?option_trade_id=in.(${xs.join(',')})&select=option_trade_id,last_mark,delta,iv,captured_at`)) : [],
    ids.length ? chunked(ids, (xs) => d.db(`leg_marks_daily?option_trade_id=in.(${xs.join(',')})&day=eq.${prev}&select=option_trade_id,mark`)) : [],
  ]);
  mark('marks');
  const liveBy = new Map(gl.map((r) => [String(r.option_trade_id), r])), prevBy = new Map(lm.map((r) => [String(r.option_trade_id), Number(r.mark)]));
  const markOf = (k: string) => { for (const id of idsOf.get(k) ?? []) { const r = liveBy.get(id); if (r && Number(r.last_mark) > 0) return { m: Number(r.last_mark), dl: r.delta == null ? null : Number(r.delta), iv: r.iv == null ? null : Number(r.iv) }; } return null; };
  const markPrev = (k: string) => { for (const id of idsOf.get(k) ?? []) { const v = prevBy.get(id); if (v != null && v >= 0) return v; } return null; };

  // share prices: live, and the closes of the session and the one before (Theta EOD, through the slow half)
  const slow = await slowP;
  mark('slow');
  const closeOn = (t: string, day: string) => slow.names[t]?.closes.find(([x]) => x === day)?.[1] ?? null;
  const lastClose = (t: string) => slow.names[t]?.closes.at(-1)?.[1] ?? 0;
  const priceNow = (t: string) => {
    const q = spot.get(t);
    // before the open and on days off, the session's close (a live price left over from another day is not used)
    if (live || afterClose) return q && q.at.slice(0, 10) >= addDays(c.day, -1) ? q.S : lastClose(t);
    return closeOn(t, sess) ?? q?.S ?? lastClose(t);
  };
  const pricePrev = (t: string) => closeOn(t, prev) ?? lastClose(t);

  // ── per name, now and yesterday ──
  const hedgeEnd = addDays(c.day, HEDGE_DAYS);
  const per = (b: Book, t: string, S: number, mark: (k: string, l: Leg) => number) => {
    const s = b.st.get(t), sh = Math.max(0, s?.sh ?? 0), cost = sh > 0 ? s!.cost : 0, cps = sh > 0 ? cost / sh : 0;
    const legs = [...b.legs.values()].filter((l) => l.t === t);
    const puts = legs.filter((l) => l.pc === 'P' && l.q > 0 && l.ex > hedgeEnd), allPuts = legs.filter((l) => l.pc === 'P' && l.q > 0);
    const cb = legs.filter((l) => l.pc === 'C' && l.q > 0), cs = legs.filter((l) => l.pc === 'C' && l.q < 0);
    const v = (l: Leg) => mark(legKey(l.t, l.pc, l.K, l.ex), l) * l.q * 100;
    let rem = sh, floor = 0; const rungs: Row[] = [];
    for (const p of [...puts].sort((a, z) => z.K - a.K)) { const k = Math.min(rem, p.q * 100); floor += (cps - p.K) * k; rem -= k; rungs.push({ K: p.K, ex: p.ex, sh: k }); }
    const putCost = puts.reduce((a, l) => a + l.cost, 0), callCost = cb.reduce((a, l) => a + l.cost, 0);
    return {
      sh, cost, cps, legs, puts, allPuts, cb, cs, rungs, rem,
      putsN: allPuts.reduce((a, l) => a + l.q, 0), cbN: cb.reduce((a, l) => a + l.q, 0), csN: cs.reduce((a, l) => a - l.q, 0),
      putCost, putWorth: puts.reduce((a, l) => a + v(l), 0), callCost, callWorth: cb.reduce((a, l) => a + v(l), 0),
      soldIn: cs.reduce((a, l) => a - l.cost, 0), soldWorth: cs.reduce((a, l) => a - v(l), 0),
      maxLoss: floor + putCost + callCost, noFloor: rem * S,
      value: sh * S + legs.reduce((a, l) => a + v(l), 0),
      // each kind of leg at its mark (sold legs count negative), for the day's split by leg
      kv: { cb: cb.reduce((a, l) => a + v(l), 0), cs: cs.reduce((a, l) => a + v(l), 0),
        pb: legs.filter((l) => l.pc === 'P' && l.q > 0).reduce((a, l) => a + v(l), 0), ps: legs.filter((l) => l.pc === 'P' && l.q < 0).reduce((a, l) => a + v(l), 0) },
      // what can still be lost from here: floored shares down to their strike, puts and bought calls down to nothing
      atRisk: rungs.reduce((a, g) => a + (S - g.K) * g.sh, 0) + puts.reduce((a, l) => a + v(l), 0) + cb.reduce((a, l) => a + v(l), 0),
    };
  };
  const tYear = (ex: string, day: string) => Math.max(daysTo(day, ex), 0.25) / 365;
  const markNowFn = (S: number) => (k: string, l: Leg) => markOf(k)?.m ?? bs(S, l.K, tYear(l.ex, c.day), slow.names[l.t]?.iv1y ?? 0.4, l.pc === 'P');
  const markPrevFn = (S: number) => (k: string, l: Leg) => markPrev(k) ?? markOf(k)?.m ?? bs(S, l.K, tYear(l.ex, prev), slow.names[l.t]?.iv1y ?? 0.4, l.pc === 'P');

  // calls kept since the book began (sold less bought back), and the part done in the session
  const kept = await keptP;
  mark('kept');
  const keptBy = new Map<string, { all: number; sess: number }>();
  for (const r of kept.flat()) { const t = String(r.ticker), v = keptBy.get(t) ?? { all: 0, sess: 0 }, usd = (r.action === 'open' ? 1 : -1) * Number(r.premium) * Number(r.contracts) * 100; v.all += usd; if (String(r.trade_date) >= sess) v.sess += usd; keptBy.set(t, v); }

  // the day's dollars for one name, split by what made them: shares, calls bought, calls sold, puts bought, puts sold.
  // Each part = its value now less its value at yesterday's close less the cash the session's trades in it put in
  // (21 Dec: Nik wants to see why the book moved, not only that it did). The parts add up to the book's day.
  const dayOf = (t: string, a: Row, y: Row, S: number, P: number) => {
    const c = { sh: 0, cb: 0, cs: 0, pb: 0, ps: 0 };
    for (const tr of trades) {
      if (tr.t !== t || tr.date < sess) continue;
      if (tr.kind === 'opt') c[tr.pc === 'C' ? (tr.short ? 'cs' : 'cb') : (tr.short ? 'ps' : 'pb')] += tr.dq * tr.px * 100;
      else c.sh += (tr.kind === 'buy' ? 1 : -1) * tr.dq * tr.px;
    }
    const sh = a.sh * S - y.sh * P - c.sh, cb = a.kv.cb - y.kv.cb - c.cb, cs = a.kv.cs - y.kv.cs - c.cs, pb = a.kv.pb - y.kv.pb - c.pb, ps = a.kv.ps - y.kv.ps - c.ps;
    return { usd: Math.round(sh + cb + cs + pb + ps), sh: Math.round(sh), cb: Math.round(cb), cs: Math.round(cs), pb: Math.round(pb), ps: Math.round(ps) };
  };
  const N: Row[] = [];
  for (const t of tick) {
    const S = priceNow(t), P = pricePrev(t), a = per(now, t, S, markNowFn(S)), y = per(was, t, P, markPrevFn(P));
    const iv1y = slow.names[t]?.iv1y ?? null;
    // dollar delta now (shares and every leg), for the share of the risk
    // share delta (17 Dec handoff): how many shares the whole position moves like = shares + every leg's delta x 100
    // (broker's live delta, Black-Scholes when none). Puts bought pull it down, calls sold pull it down, calls bought add.
    const dOf = (l: Leg) => { const m = markOf(legKey(l.t, l.pc, l.K, l.ex)); return (m?.dl ?? delta(S, l.K, tYear(l.ex, c.day), m?.iv ?? iv1y ?? 0.4, l.pc === 'P')) * l.q * 100; };
    const legD = a.legs.reduce((s, l) => s + dOf(l), 0), netD = a.sh + legD;
    const soldD = -a.cs.reduce((s, l) => s + dOf(l), 0), putD = a.allPuts.reduce((s, l) => s + dOf(l), 0);
    // the delta range (RANGE above): danger is under the bottom; over the top shows on the cards
    const snR = slow.names[t], lean = leanOf(info.get(t)?.lean);
    const vol = [snR?.iv1y, snR?.ivUsual, snR?.iv30, snR?.ivLast, monthVol(snR?.closes), snR?.sig].find((x): x is number => x != null && x > 0) ?? RANGE.fallback;
    const wk = vol * Math.sqrt(RANGE.week / 252);
    const eDays = snR?.earn ? daysTo(c.day, snR.earn.d) : null;
    const em = eDays != null && eDays >= 0 && eDays <= RANGE.earnDays ? snR?.earnMove?.move ?? null : null;
    const upMv = Math.max(wk, em ?? 0);
    const legIv = (l: Leg) => { const v = markOf(legKey(l.t, l.pc, l.K, l.ex))?.iv; return v != null && v > 0 ? v : vol; };
    const bsNet = (Sx: number, later: number) => a.sh + a.legs.reduce((s, l) => s + delta(Sx, l.K, Math.max(daysTo(c.day, l.ex) - later, 0) / 365, legIv(l), l.pc === 'P') * l.q * 100, 0);
    const lost = a.sh > 0 ? Math.max(0, bsNet(S, 0) - bsNet(S * (1 + upMv), RANGE.later)) : 0;
    const dLo = a.sh > 0 ? Math.round(lost) : null, dHi = a.sh > 0 ? Math.min(Math.round(a.sh), Math.round(RANGE.lean[lean] * a.sh / wk)) : null;
    const zone = a.sh <= 0 ? (a.cbN > 0 ? 'co' : 'none') : netD < dLo! ? 'low' : netD > dHi! ? 'high' : 'ok';
    const dz = zone === 'low';
    const dd = S * netD;
    const closes = slow.names[t]?.closes ?? [];
    const hist = closes.filter(([x]) => x < sess);   // sessions before the session
    const yr = hist.slice(-252);
    const hi = Math.max(...yr.map(([, v]) => v), S);
    const move = P > 0 ? (S / P - 1) * 100 : 0;
    const rs: { d: string; r: number }[] = [];
    for (let j = 1; j < hist.length; j++) rs.push({ d: hist[j][0], r: (hist[j][1] / hist[j - 1][1] - 1) * 100 });
    const up5 = rs.slice(-251).filter((x) => x.r >= JUMP).length + (move >= JUMP ? 1 : 0);
    const dn5 = rs.slice(-251).filter((x) => x.r <= -JUMP).length + (move <= -JUMP ? 1 : 0);
    const days = [...rs.slice(-9), { d: sess, r: move }].map((x) => ({ d: x.d, r: r2(x.r) }));
    const month = [...rs.filter((x) => x.d.slice(0, 7) === sess.slice(0, 7)), { d: sess, r: move }];
    const inf = info.get(t) ?? {};
    const fair = inf.fair == null ? null : Number(inf.fair), eps = inf.eps_ttm == null ? null : Number(inf.eps_ttm);
    const keptT = keptBy.get(t) ?? { all: 0, sess: 0 };
    // the web page (16 Dec evening): every strike, the 30-day IV against its usual, the sell line, earnings
    const sn = slow.names[t] ?? {} as Slow['names'][string], mk = markNowFn(S);
    const legsOf = (ls: Leg[]) => {
      const m = new Map<string, { K: number; ex: string; q: number; cost: number; val: number }>();
      for (const l of ls) { const k = `${l.K}|${l.ex}`, g = m.get(k) ?? { K: l.K, ex: l.ex, q: 0, cost: 0, val: 0 }; g.q += Math.abs(l.q); g.cost += Math.abs(l.cost); g.val += Math.abs(mk(legKey(l.t, l.pc, l.K, l.ex), l) * l.q * 100); m.set(k, g); }
      return [...m.values()].sort((x, z) => x.K - z.K || (x.ex < z.ex ? -1 : 1)).map((g) => ({ K: g.K, ex: g.ex, q: g.q, paid: r2(g.cost / (g.q * 100)), now: r2(g.val / (g.q * 100)) }));
    };
    const ivNow = sn.iv30 ?? sn.ivLast ?? null, ivUsual = sn.ivUsual ?? null;
    const nd = normalDay(ivUsual ?? sn.sig ?? ivNow), line = lineOf(nd), slowN = VOL.slow.includes(t);
    N.push({
      putLegs: legsOf(a.allPuts), callLegs: legsOf(a.cs), boughtLegs: legsOf(a.cb), kept: Math.round(keptT.all),
      iv: ivNow, ivUsual, ivDays: sn.ivDays ?? 0, line, nd: nd == null ? null : r2(nd), runner: !slowN, callOut: slowN ? VOL.outSlow : VOL.outRunner,
      sell: a.sh >= 100 && move >= line, buy: move <= -line,
      earn: sn.earn ?? null, earnDays: sn.earn ? daysTo(c.day, sn.earn.d) : null, why2: why2Of(days, month, move),
      t, name: name(t), price: r2(S), prev: r2(P), move: r2(move),
      shares: a.sh, callsSold: a.csN, callsBought: a.cbN, puts: a.putsN, putsNeed: Math.floor(a.sh / 100),
      putsSoon: (() => { const s = a.allPuts.filter((l) => daysTo(c.day, l.ex) <= SOON_DAYS).sort((x, z) => (x.ex < z.ex ? -1 : 1)); return s.length ? { n: s.filter((l) => l.ex === s[0].ex).reduce((q, l) => q + l.q, 0), ex: s[0].ex } : null; })(),
      up5, dn5, offHigh: hi > 0 ? r1((1 - S / hi) * 100) : null,
      fair, buyBelow: fair == null ? null : r2(fair * 0.7), noFair: inf.no_fair ?? (fair == null ? 'No fair value yet' : null),
      pe: eps && eps > 0 ? r1(S / eps) : null, noPe: eps && eps > 0 ? null : (inf.no_pe ?? 'No earnings on file'),
      sector: inf.sector ?? null, iv1y,
      cost: Math.round(a.cost), avgCost: a.sh > 0 ? r2(a.cps) : null, since: a.sh > 0 && a.cps > 0 ? r2((S / a.cps - 1) * 100) : null, sinceUsd: Math.round((S - a.cps) * a.sh),
      callsCost: Math.round(a.callCost), callsWorth: Math.round(a.callWorth), callsSince: a.callCost > 0 ? r2((a.callWorth / a.callCost - 1) * 100) : null,
      putCost: Math.round(a.putCost), putWorth: Math.round(a.putWorth), soldIn: Math.round(a.soldIn), soldWorth: Math.round(a.soldWorth),
      covered: a.sh > 0 ? r1(a.csN * 100 / a.sh * 100) : a.cbN > 0 ? r1(a.csN / a.cbN * 100) : null,
      value: Math.round(a.sh * S), why: whyOf(days, month, move, hi > 0 ? Math.round((1 - S / hi) * 100) : null),
      delta: { shares: Math.round(netD), sold: Math.round(soldD), puts: Math.round(putD), danger: dz, short: a.sh > 0 && netD < 0, per: a.sh > 0 ? r2(netD / a.sh) : null,
        lo: dLo, hi: dHi, zone, jump: r1(upMv * 100),
        // how the range was set: the normal week and the vol it came from, the earnings-week rise, the lean
        wk: r1(wk * 100), vol: r4(vol), earnWeek: em != null && em > wk, earnMove: em == null ? null : r1(em * 100), lean, leanPct: RANGE.lean[lean] * 100 },
      days, day: dayOf(t, a, y, S, P), _: { a, y, dd, S, P, keptAll: keptT.all, keptSess: keptT.sess },
    });
  }

  // ── shares of the money (now and at buy) and of the risk ──
  const totV = N.reduce((s, n) => s + n.value, 0), totC = N.reduce((s, n) => s + (n.shares > 0 ? n.cost : 0), 0);
  const x = new Map(N.map((n) => [n.t, n._.dd * (slow.names[n.t]?.sig ?? 0.4)]));
  const L = (a: string, b: string, prevL = false) => (a === b ? 1 : (prevL ? slow.linksPrev : slow.links)[pk(a, b)] ?? avgOf(slow.links) ?? 0);
  let varB = 0; for (const a of N) for (const b of N) varB += x.get(a.t)! * x.get(b.t)! * L(a.t, b.t);
  for (const n of N) {
    n.money = totV > 0 && n.shares > 0 ? r1(n.value / totV * 100) : null;
    n.moneyBuy = totC > 0 && n.shares > 0 ? r1(n.cost / totC * 100) : null;
    const cx = N.reduce((s, b) => s + L(n.t, b.t) * x.get(b.t)!, 0);
    n.risk = varB > 0 ? r1(Math.max(0, x.get(n.t)! * cx / varB) * 100) : null;
  }
  // sectors: the share of the money in the name's sector, and the other names in it
  for (const n of N) {
    const peers = N.filter((m) => m.sector && m.sector === n.sector && m.shares > 0);
    n.sectorShare = n.shares > 0 && n.sector ? r1(peers.reduce((s, m) => s + (m.money ?? 0), 0)) : null;
    n.sectorPeers = peers.filter((m) => m.t !== n.t).map((m) => m.name);
  }

  // bets (web Allocation, 16 Dec evening): names that move together, from the same links as Real bets. Average linkage:
  // two groups join while the average link between their names is BET_LINK (0.3) or more. A group of one is "on its own".
  const shN = N.filter((n) => n.shares > 0);
  const groupsOf = (links: Record<string, number>) => {
    let g: string[][] = shN.map((n) => [n.t]);
    const avg = (A: string[], B: string[]) => { let s = 0, k = 0; for (const a of A) for (const b of B) { const v = links[pk(a, b)]; if (v != null) { s += v; k++; } } return k ? s / k : -1; };
    for (;;) {
      let bi = -1, bj = -1, bv = BET_LINK;
      for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const v = avg(g[i], g[j]); if (v >= bv) { bv = v; bi = i; bj = j; } }
      if (bi < 0) break;
      g = g.filter((_, k) => k !== bi && k !== bj).concat([[...g[bi], ...g[bj]]]);
    }
    return g;
  };
  const cl = groupsOf(slow.links);
  const avgL = (A: string[], B: string[]) => { let s = 0, k = 0; for (const a of A) for (const b of B) { const v = slow.links[pk(a, b)]; if (v != null) { s += v; k++; } } return k ? s / k : -1; };
  const moneyOf = (t: string) => N.find((n) => n.t === t)?.money ?? 0, buyOf = (t: string) => N.find((n) => n.t === t)?.moneyBuy ?? 0;
  const betList = cl.filter((g) => g.length > 1).map((g) => g.sort((a, b) => moneyOf(b) - moneyOf(a)))
    .sort((a, b) => b.reduce((s, t) => s + moneyOf(t), 0) - a.reduce((s, t) => s + moneyOf(t), 0))
    .map((g, i) => ({ id: `b${i + 1}`, names: g, money: r1(g.reduce((s, t) => s + moneyOf(t), 0)), moneyBuy: r1(g.reduce((s, t) => s + buyOf(t), 0)), corr: r2(avgL(g, g)) }));
  const ownK = shN.map((n) => n.t).filter((t) => !betList.some((b) => b.names.includes(t))).sort((a, b) => moneyOf(b) - moneyOf(a));
  if (ownK.length) betList.push({ id: 'own', names: ownK, money: r1(ownK.reduce((s, t) => s + moneyOf(t), 0)), moneyBuy: r1(ownK.reduce((s, t) => s + buyOf(t), 0)), corr: 0 });
  for (const n of N) n.bet = betList.find((b) => b.names.includes(n.t))?.id ?? null;
  /* What changed since BET_WEEK sessions back (names held now only): each bet of today against the bet of then it
     shares most names with. Joined = in today's bet, not in that one; left = in that one, not in today's. A bet that
     came apart says so once. Biggest names first, at most three lines. */
  const betChanges: string[] = [];
  if (Object.keys(slow.linksWeek ?? {}).length) {
    const nm = (t: string) => N.find((n) => n.t === t)?.name ?? t, bySize = (a: string[]) => [...a].sort((x, y) => moneyOf(y) - moneyOf(x));
    const and = (a: string[]) => { const b = bySize(a).map(nm); return b.length < 2 ? b.join('') : b.length > 3 ? `${b.slice(0, 2).join(', ')} and ${b.length - 2} more` : `${b.slice(0, -1).join(', ')} and ${b.at(-1)}`; };
    const then = groupsOf(slow.linksWeek).filter((g) => g.length > 1), now = cl.filter((g) => g.length > 1), used = new Set<number>();
    const sizeOf = (g: string[]) => g.reduce((a, t) => a + moneyOf(t), 0), overlap = (g: string[], o: string[]) => o.filter((t) => g.includes(t)).length;
    // each bet of today, matched to the bet of then it shares most names with; a bet of then that split goes to the
    // part keeping most of it (the primary), so the split is said once, from that side
    const best = now.map((g) => { let bi = -1, bo = 0; then.forEach((o, i) => { const k = overlap(g, o); if (k > bo) { bo = k; bi = i; } }); return bi; });
    const primary = new Map<number, number>();
    best.forEach((bi, gi) => { if (bi < 0) return; const p = primary.get(bi); if (p == null || overlap(now[gi], then[bi]) > overlap(now[p], then[bi]) || (overlap(now[gi], then[bi]) === overlap(now[p], then[bi]) && sizeOf(now[gi]) > sizeOf(now[p]))) primary.set(bi, gi); });
    for (const gi of now.map((_, i) => i).sort((a, b) => sizeOf(now[b]) - sizeOf(now[a]))) {
      const g = now[gi], bi = best[gi];
      if (bi < 0) { betChanges.push(`${and(g)} now move together.`); continue; }
      used.add(bi);
      const o = then[bi], core = g.filter((t) => o.includes(t)), joined = g.filter((t) => !o.includes(t)), left = o.filter((t) => !g.includes(t));
      const with2 = and(bySize(core).slice(0, 2));
      if (joined.length) betChanges.push(`${and(joined)} now ${joined.length > 1 ? 'move' : 'moves'} with ${with2}.`);
      if (left.length && primary.get(bi) === gi) betChanges.push(`${and(left)} no longer ${left.length > 1 ? 'move' : 'moves'} with ${with2}.`);
    }
    then.forEach((o, i) => { if (!used.has(i)) betChanges.push(`${and(o)} no longer move together.`); });
  }

  // the month (Together card): one bar per session, IBKR's day profit (mtm) over the book's stock and options that
  // morning; a session a book has no report for yet is left empty; the session itself is the live day
  const avd = await avdP;
  mark('avd');
  const monthBars: { d: string; usd: number | null; pct: number | null }[] = [];
  for (let x = mStart; x < sess; x = addDays(x, 1)) {
    if (!isTrading(x, c.closed)) continue;
    const rs = avd.filter((r) => String(r.report_date) === x);
    if (rs.length < books.length) { monthBars.push({ d: x, usd: null, pct: null }); continue; }
    const usd = rs.reduce((s, r) => s + Number(r.mtm || 0), 0), base = rs.reduce((s, r) => s + Number(r.stock || 0) + Number(r.options || 0), 0) - usd;
    monthBars.push({ d: x, usd: Math.round(usd), pct: base > 0 ? r2(usd / base * 100) : null });
  }
  // ── the book's four numbers, now and yesterday ──
  const sum = (f: (n: Row) => number) => N.reduce((s, n) => s + f(n), 0);
  const maxLoss = sum((n) => n._.a.maxLoss), maxLossY = sum((n) => n._.y.maxLoss);
  const atRisk = sum((n) => n._.a.atRisk), gone = maxLoss - atRisk;
  const putCost = sum((n) => n._.a.putCost), putCostY = sum((n) => n._.y.putCost), putWorth = sum((n) => n._.a.putWorth);
  const keptAll = sum((n) => n._.keptAll), keptSess = sum((n) => n._.keptSess);
  const soldWorth = sum((n) => n._.a.soldWorth), soldWorthY = sum((n) => n._.y.soldWorth), soldOpen = sum((n) => n._.a.soldIn);
  const value = sum((n) => n._.a.value), valueY = sum((n) => n._.y.value);
  // the day's money: value now less yesterday's value less the cash put in by the session's trades
  let cash = 0;
  for (const tr of trades) if (tr.date >= sess) cash += tr.kind === 'opt' ? tr.dq * tr.px * 100 : (tr.kind === 'buy' ? 1 : -1) * tr.dq * tr.px;
  const dayChg = value - valueY - cash;
  // links: average, real bets at equal size, real bets by size (weights = shares and bought calls at value)
  const held = N.filter((n) => n.value > 0 || n._.a.callWorth > 0);
  const bets = (prevL: boolean) => {
    const ls: number[] = []; for (let i = 0; i < held.length; i++) for (let j = i + 1; j < held.length; j++) { const v = (prevL ? slow.linksPrev : slow.links)[pk(held[i].t, held[j].t)]; if (v != null) ls.push(v); }
    const avg = ls.length ? ls.reduce((s, v) => s + v, 0) / ls.length : null;
    const w = held.map((n) => (prevL ? n._.y.sh * n._.P + n._.y.callWorth : n.value + n._.a.callWorth)), W = w.reduce((s, v) => s + v, 0);
    let wRw = 0; held.forEach((a, i) => held.forEach((b, j) => { wRw += (w[i] / W) * (w[j] / W) * L(a.t, b.t, prevL); }));
    const n = held.length;
    return { avg: avg == null ? null : r2(avg), equal: avg == null || n < 2 ? null : r1(n / (1 + (n - 1) * avg)), size: W > 0 && wRw > 0 ? r1(1 / wRw) : null };
  };
  const bNow = bets(false), bWas = bets(true);
  // a 10% fall at once: shares, puts and bought calls repriced (each leg's IV from its mark), sold calls left out
  let drop = 0;
  for (const n of N) {
    const S = n._.S, S2 = S * (1 - DROP);
    drop += -DROP * S * n.shares;
    for (const l of [...n._.a.puts, ...n._.a.cb] as Leg[]) {
      const k = legKey(l.t, l.pc, l.K, l.ex), m = markOf(k)?.m ?? 0, T = tYear(l.ex, c.day), put = l.pc === 'P';
      const iv = (m > 0 ? ivFrom(m, S, l.K, T, put) : null) ?? markOf(k)?.iv ?? n.iv1y ?? 0.4;
      drop += (bs(S2, l.K, T, iv, put) - bs(S, l.K, T, iv, put)) * l.q * 100;
    }
  }
  const ends = N.flatMap((n) => (n._.a.rungs as Row[]).filter((g) => g.sh > 0 && daysTo(c.day, g.ex) <= SOON_DAYS).map((g) => ({ t: n.t, name: n.name, ex: g.ex, shares: g.sh }))).sort((a, b) => (a.ex < b.ex ? -1 : 1));
  const noFloor = sum((n) => n._.a.noFloor);
  const shS = sum((n) => n.shares), csS = sum((n) => (n.shares > 0 ? n.callsSold : 0)), phS = sum((n) => (n.shares > 0 ? n.puts : 0));

  // ── groups for the Allocation chips: Nvidia and SpaceX, the names that move together, bought calls only ──
  const grp: Row[] = [];
  const hiK = HI.filter((t) => N.some((n) => n.t === t && n.shares > 0));
  if (hiK.length) grp.push({ id: 'hi', label: hiK.map(name).join(' and '), names: hiK });
  const shK = N.filter((n) => n.shares > 0).map((n) => n.t);
  const seen = new Set<string>(); let best: string[] = [];
  for (const t of shK) {
    if (seen.has(t)) continue;
    const comp: string[] = [], st = [t]; seen.add(t);
    while (st.length) { const u = st.pop()!; comp.push(u); for (const v of shK) if (!seen.has(v) && (slow.links[pk(u, v)] ?? 0) >= LINK) { seen.add(v); st.push(v); } }
    if (comp.length > best.length) best = comp;
  }
  if (best.length >= 2) grp.push({ id: 'tog', label: 'Moves together', names: best.sort((a, b) => (N.find((n) => n.t === b)!.money ?? 0) - (N.find((n) => n.t === a)!.money ?? 0)), sub: 'They move together, so count them as one bet.' });
  const bcK = N.filter((n) => n.shares === 0 && n.callsBought > 0).map((n) => n.t);
  if (bcK.length) grp.push({ id: 'bc', label: 'Bought calls only', names: bcK, sub: 'Calls bought and sold. No shares held.' });
  // the one-line read with nothing picked: the names whose risk most outweighs their money
  const gap = (ks: string[]) => { const ms = N.filter((n) => ks.includes(n.t)); return { m: ms.reduce((s, n) => s + (n.money ?? 0), 0), r: ms.reduce((s, n) => s + (n.risk ?? 0), 0), nm: ms.map((n) => n.name) }; };
  const join = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);
  let read = 'Where the money sits now.';
  const cand = [...(hiK.length ? [hiK] : []), ...N.filter((n) => n.shares > 0).map((n) => [n.t])].map((ks) => ({ ks, ...gap(ks) })).filter((g) => g.m > 0 && g.r > g.m * 1.2).sort((a, b) => (b.r - b.m) - (a.r - a.m));
  if (cand.length) { const g = cand[0]; read = `${join(g.nm)} ${g.nm.length > 1 ? 'are' : 'is'} ${Math.round(g.m)}% of the money but ${Math.round(g.r)}% of the risk.`; }

  // the session's own bar, then the month so far (dollars added up; the percent against the stock and options the
  // month started with)
  const putWorthY = sum((n) => n._.y.putWorth);
  // the market's part of the day on the two cards: the session's own trades taken out (puts bought today are not puts
  // gaining; calls sold today are not calls getting dearer to buy back)
  let putCash = 0, callCash = 0;
  for (const tr of trades) {
    if (tr.date < sess || tr.kind !== 'opt') continue;
    if (tr.pc === 'P' && !tr.short && tr.ex! > hedgeEnd) putCash += tr.dq * tr.px * 100;
    if (tr.pc === 'C' && tr.short) callCash += -tr.dq * tr.px * 100;
  }
  if (sess.slice(0, 7) === mStart.slice(0, 7)) monthBars.push({ d: sess, usd: Math.round(dayChg), pct: valueY > 0 ? r2(dayChg / Math.abs(valueY) * 100) : null });
  const firstR = avd.filter((r) => String(r.report_date) === monthBars.find((b) => b.usd != null && b.d !== sess)?.d);
  const mBase = firstR.length === books.length ? firstR.reduce((s, r) => s + Number(r.stock || 0) + Number(r.options || 0) - Number(r.mtm || 0), 0) : valueY;
  const mUsd = monthBars.reduce((s, b) => s + (b.usd ?? 0), 0);

  // Sundial's read (web, 16 Dec evening, README §3): at most three sentences from the day, then a row of facts. Each
  // rule is a line here so more can be added; the page shows them in order.
  const sells = N.filter((n) => n.sell).sort((a, b) => (b.iv ?? 0) - (a.iv ?? 0) || b.move - a.move), buys = N.filter((n) => n.buy).sort((a, b) => a.move - b.move);
  const hiIv = (n: Row) => n.iv != null && n.ivUsual != null && n.iv > n.ivUsual * RULES.ivHigh;
  const ivS = (n: Row) => (n.iv == null ? 'volatility not read yet' : `volatility at ${Math.round(n.iv * 100)}%${hiIv(n) ? ', high for it' : ''}`);
  const more = (xs: string[]) => (xs.length > 4 ? `${xs.slice(0, 3).join(', ')} and ${xs.length - 3} more` : join(xs));
  const said: string[] = [];
  if (sells.length === 1) said.push(`${sells[0].name} is up ${Math.abs(sells[0].move).toFixed(1)}% with ${ivS(sells[0])}.`);
  else if (sells.length) said.push(`${more(sells.map((n) => n.name))} are up past their lines.` + (sells[0].iv != null ? ` ${sells[0].name} has the highest volatility at ${Math.round(sells[0].iv * 100)}%.` : ''));
  for (const n of buys) said.push(`${n.name} is down ${Math.abs(n.move).toFixed(1)}%, ${n.buyBelow == null ? 'with no fair value to judge it by.' : n.price <= n.buyBelow ? 'now under its buy-below price.' : 'still above its buy-below price.'}`);
  const lines = said.slice();
  if (!said.length) said.push('A quiet day. Nothing has moved past its line, up or down.');
  const soonE = N.filter((n) => n.earnDays != null && n.earnDays <= 7).sort((a, b) => a.earnDays - b.earnDays);
  const hiN = N.filter(hiIv).sort((a, b) => b.iv / b.ivUsual - a.iv / a.ivUsual).slice(0, 3);
  const endN = N.map((n) => ({ n, ex: (n.putLegs as Row[]).filter((l) => daysTo(c.day, l.ex) <= RULES.putsEnd).map((l) => String(l.ex)).sort()[0] })).filter((x) => x.ex).sort((a, b) => (a.ex < b.ex ? -1 : 1));
  const shortN = N.filter((n) => n.shares > 0 && n.puts < n.putsNeed).sort((a, b) => (b.money ?? 0) - (a.money ?? 0));
  const paidPct = putCost > 0 ? Math.round(keptAll / putCost * 100) : null;
  // 18 Dec: positions under their safe delta range lead the facts (furthest under first, by share of their shares)
  const dzN = N.filter((n) => n.delta.danger).sort((x, z) => (x.delta.per ?? 9) - (z.delta.per ?? 9));
  const facts: Row[] = [
    dzN.length ? { l: 'Delta in danger', v: join(dzN.map((n) => n.name)), tone: 'red' } : null,
    { l: 'Calls sold have paid for', v: paidPct == null ? 'no puts to pay for' : `${paidPct}% of the puts bought`, tone: 'grn' },
    soonE.length ? { l: 'Earnings in the next week', v: join(soonE.map((n) => n.name)), tone: 'amb' } : { l: 'Earnings in the next week', v: 'None', tone: 'mu' },
    hiN.length ? { l: 'Volatility running high', v: join(hiN.map((n) => n.name)), tone: 'amb' } : { l: 'Volatility', v: 'Normal across the book', tone: 'mu' },
    endN.length ? { l: `Puts ending ${dm(endN[0].ex)}`, v: join([...new Set(endN.map((x) => x.n.name))]), tone: 'amb' } : null,
    shortN.length ? { l: 'Short of puts', v: shortN.length > 3 ? `${shortN.slice(0, 3).map((n) => n.name).join(', ')} and ${shortN.length - 3} more` : join(shortN.map((n) => n.name)), tone: 'red' } : null,
  ].filter(Boolean) as Row[];

  /* The read with money in it (21 Dec 2026): the day in dollars and as a share of the account's own money (what IBKR
     shows), the name that did the most of it and which of its legs, and the hedge. Dollars go out as {$1234} for the page
     to write and hide behind the privacy switch. Quiet = under 0.5% of the own money. The line sentences follow. */
  const [hDay, nav] = await Promise.all([hedgeDayP, navP]);
  const dayUsd = dayChg + (hDay ?? 0), dayPct = nav ? dayUsd / nav * 100 : null;
  const quiet = dayPct != null ? Math.abs(dayPct) < 0.5 : Math.abs(dayUsd) < Math.abs(valueY) * 0.001;
  const tok = (v: number) => `{$${Math.round(Math.abs(v))}}`;
  const whenW = c.day === sess ? 'today' : `on ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(`${sess}T12:00:00Z`).getUTCDay()]}`;
  const ofW = dayPct == null ? '' : `, ${Math.abs(dayPct).toFixed(1)}% of ${books.length > 1 ? "the two accounts'" : "the account's"} own money`;
  const told: string[] = [];
  if (quiet) told.push(`A quiet day, ${dayUsd < 0 ? 'down' : 'up'} ${tok(dayUsd)}${ofW}.`);
  else {
    told.push(`${dayUsd < 0 ? 'Down' : 'Up'} ${tok(dayUsd)} ${whenW}${ofW}.`);
    const sg = Math.sign(dayUsd), LW: Record<string, string> = { sh: 'shares', cb: 'bought calls', cs: 'sold calls', pb: 'bought puts', ps: 'sold puts' };
    const lead = N.filter((n) => Math.sign(n.day.usd) === sg).sort((a, b) => Math.abs(b.day.usd) - Math.abs(a.day.usd))[0];
    if (lead && Math.abs(lead.day.usd) >= Math.abs(dayUsd) * 0.2) {
      const top = Object.keys(LW).filter((k) => Math.sign(lead.day[k]) === sg).sort((a, b) => Math.abs(lead.day[b]) - Math.abs(lead.day[a]))[0];
      const most = top && Math.abs(lead.day[top]) >= Math.abs(lead.day.usd) * 0.5 ? `, mostly its ${LW[top]}` : '';
      const m = Math.abs(lead.move).toFixed(1);
      const mv = Number(m) === 0 ? ', with the stock flat' : lead.move < 0 ? (sg < 0 ? `, on a ${m}% ${lead.move <= -2 ? 'drop' : 'dip'}` : `, with the stock down ${m}%`) : (sg > 0 ? `, on a ${m}% rise` : `, with the stock up ${m}%`);
      told.push(`${lead.name} ${sg < 0 ? 'lost' : 'made'} ${tok(lead.day.usd)}${most}${mv}.`);
    }
    if (hDay != null && Math.abs(hDay) >= Math.max(500, Math.abs(dayUsd) * 0.2)) told.push(`The QQQ hedge ${hDay < 0 ? 'lost' : 'made'} ${tok(hDay)}.`);
  }
  const LG: [string, string][] = [['sh', 'Shares'], ['cb', 'Calls bought'], ['cs', 'Calls sold'], ['pb', 'Puts bought'], ['ps', 'Puts sold']];
  const dayLegs = LG.map(([k, l]) => ({ l, usd: Math.round(sum((n) => n.day[k])) })).filter((x) => Math.abs(x.usd) >= 50);
  if (hDay != null) dayLegs.push({ l: 'Hedge', usd: hDay });
  const today = { usd: Math.round(dayUsd), pct: dayPct == null ? null : r2(dayPct), nav: nav == null ? null : Math.round(nav), hedge: hDay, when: whenW, legs: dayLegs,
    said: [...told, ...(lines.length ? lines.slice(0, 2) : quiet ? ['Nothing has moved past its line, up or down.'] : [])].join(' ') };

  const lastSync = books.map((b) => sync.find((r) => r.book_id === b)?.finished_at ?? null);
  const syncAt = lastSync.some((v) => !v) ? null : lastSync.map(String).sort()[0];
  const bookD = { usd: Math.round(N.reduce((s, n) => s + n._.dd, 0)), shares: Math.round(N.reduce((s, n) => s + n.value, 0)), danger: dzN.map((n) => n.t),
    low: dzN.map((n) => n.t), neg: N.filter((n) => n.shares > 0 && n.delta.shares < 0).map((n) => n.t),
    high: N.filter((n) => n.delta.zone === 'high').map((n) => n.t) };
  const keptOut = keep ? { _slow: slow.names, _rb: held.map((n) => ({ t: n.t, w: n.value + n._.a.callWorth })), _links: slow.links, _linkAvg: avgOf(slow.links) } : {};
  for (const n of N) delete n._;
  return {
    build, at: new Date().toISOString(), day: c.day, acct, label, state, sess, prev, syncAt,
    // the index hedge, apart from the book (shares = shares short now; avg = the price it was sold at)
    hedge, today,
    book: { value: Math.round(value), change: Math.round(dayChg), pct: valueY > 0 ? r2(dayChg / Math.abs(valueY) * 100) : null },
    kpi: {
      maxLoss: { v: Math.round(maxLoss), was: Math.round(maxLossY), gone: Math.round(Math.max(gone, 0)), gonePct: maxLoss > 0 ? r1(Math.max(gone, 0) / maxLoss * 100) : 0 },
      putCost: { v: Math.round(putCost), was: Math.round(putCostY), worth: Math.round(putWorth), worthWas: Math.round(putWorthY), worthDay: Math.round(putWorth - putWorthY - putCash) },
      // open: what the calls still open were sold for (Nik, 17 Dec: card 3's 'Sold for' sits beside the cost to buy those back)
      callsKept: { v: Math.round(keptAll), was: Math.round(keptAll - keptSess), open: Math.round(soldOpen), worth: Math.round(soldWorth), worthWas: Math.round(soldWorthY), worthDay: Math.round(soldWorth - soldWorthY - callCash) },
      bets: { v: bNow.size, was: bWas.size, corr: bNow.avg, corrWas: bWas.avg, changes: betChanges.slice(0, 3), since: BET_WEEK },
    },
    metrics: {
      maxLoss: Math.round(maxLoss), noFloor: Math.round(noFloor),
      putCost: Math.round(putCost), callsKept: Math.round(keptAll),
      covered: { putCost: putCost > 0 ? r1(keptAll / putCost * 100) : null, maxLoss: maxLoss > 0 ? r1(keptAll / maxLoss * 100) : null },
      drop10: Math.round(drop), floorEnds: ends, corr: bNow,
      callsRatio: { shares: shS, calls: csS }, putCover: { puts: phS, shares: shS },
      // what the book moves like after its puts and calls, in shares' worth, against the shares' own worth
      delta: bookD,
    },
    names: N.sort((a, b) => Math.abs(b.move) - Math.abs(a.move)), groups: grp, read,
    // the web page (16 Dec evening)
    rules: { ...RULES, danger: DANGER.under, range: { lean: RANGE.lean, week: RANGE.week, later: RANGE.later, earnDays: RANGE.earnDays }, betLink: BET_LINK, k: VOL.k, outRunner: VOL.outRunner, outSlow: VOL.outSlow,
      // the old shape, for phones on TestFlight 84 and older: the lowest and highest line today, and no fixed buy line
      sell: N.length ? [{ under: 1e9, line: Math.min(...N.map((n) => n.line)) }, { under: 1e9, line: Math.max(...N.map((n) => n.line)) }] : [], buy: null }, positions: N.length, bets: betList, said: said.slice(0, 3).join(' '), facts,
    month: { label: MONTHS[Number(sess.slice(5, 7)) - 1], usd: Math.round(mUsd), pct: mBase > 0 ? r2(mUsd / mBase * 100) : null, bars: monthBars },
    ...keptOut,
  };
}
const avgOf = (o: Record<string, number>) => { const v = Object.values(o); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
/** Reads by id, 60 to a request (the address length), all at once (21 Dec 2026: one after another took ~0.4 s). */
async function chunked(ids: string[], f: (xs: string[]) => Promise<Row[]>) {
  const parts: string[][] = [];
  for (let i = 0; i < ids.length; i += 60) parts.push(ids.slice(i, i + 60));
  return (await Promise.all(parts.map(f))).flat();
}

/** Why a 5% move matters (handoff §4.2): the first rule that fits, from the ten sessions and the month so far. */
function whyOf(days: { d: string; r: number }[], month: { d: string; r: number }[], move: number, offHigh: number | null) {
  const up = move >= 0, pr = days.slice(0, -1).map((x) => x.r), s5 = pr.slice(-5).reduce((a, x) => a + x, 0);
  const big = month.filter((x) => (up ? x.r >= JUMP : x.r <= -JUMP));
  let streak = 0; for (let i = days.length - 1; i >= 0 && (up ? days[i].r > 0 : days[i].r < 0); i--) streak++;
  const a1 = Math.abs(move).toFixed(1), a5 = Math.abs(s5).toFixed(1);
  const head = up
    ? (s5 <= -4 ? `Up ${a1}% after falling ${a5}% in five days` : s5 >= 6 ? `Up ${a1}% on top of ${a5}% in five days` : big.length > 1 ? `${ord(big.length)} 5% jump this month` : `Up ${a1}% out of a quiet stretch`)
    : (s5 >= 4 ? `Down ${a1}% after rising ${a5}% in five days` : streak >= 3 ? `${ord(streak)} day down in a row, ${Math.abs(days.slice(-streak).reduce((a, x) => a + x.r, 0)).toFixed(1)}% in all` : big.length > 1 ? `${ord(big.length)} 5% drop this month` : `Down ${a1}% out of a quiet stretch`);
  const last = big.length > 1 ? big[big.length - 2] : null, w = up ? 'jump' : 'drop';
  const sub = (last ? `${ord(big.length)} 5% ${w} this month. The last was ${sg(last.r)} on ${dm(last.d)}. ` : `First 5% ${w} this month. `) + (offHigh != null ? `Now ${offHigh}% off its 1-year high.` : '');
  return { head, sub: sub.trim() };
}

/** The web page's sentence about a move (README §5.4): the first rule that fits, from the ten sessions; a second (or
    later) 5% move the same way this month is added on. */
function why2Of(days: { d: string; r: number }[], month: { d: string; r: number }[], move: number) {
  const up = move >= 0, s5 = days.slice(0, -1).slice(-5).reduce((a, x) => a + x.r, 0);
  let streak = 0; for (let i = days.length - 1; i >= 0 && (up ? days[i].r > 0 : days[i].r < 0); i--) streak++;
  const a1 = Math.abs(move).toFixed(1), a5 = Math.abs(s5).toFixed(1);
  const head = up
    ? (s5 <= -4 ? `Up ${a1}% after falling ${a5}% in five days.` : s5 >= 6 ? `Up ${a1}% on top of ${a5}% in five days.` : `Up ${a1}% out of a quiet stretch.`)
    : (s5 >= 4 ? `Down ${a1}% after rising ${a5}% in five days.` : streak >= 3 ? `${ord(streak)} day down in a row, ${Math.abs(days.slice(-streak).reduce((a, x) => a + x.r, 0)).toFixed(1)}% in all.` : `Down ${a1}% out of a quiet stretch.`);
  const big = month.filter((x) => (up ? x.r >= JUMP : x.r <= -JUMP)).length;
  return big > 1 ? `${head} ${ord(big)} 5% ${up ? 'jump' : 'drop'} this month.` : head;
}
