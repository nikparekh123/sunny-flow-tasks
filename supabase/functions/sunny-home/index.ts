/**
 * sunny-home — the new app's Home page in one row (handoff 18, Step 2).
 *
 * ⚠ ONE READ EVERY 30 s (Nik, 12 Oct 2026: "make the new app much faster").
 * This builds every number Home shows after each price pass and stores it as
 * a single row in `home_snapshot`; the app reads that row and nothing else on
 * the tick. Insight words, Performance and the Theta check are NOT on the
 * tick (blocks 22, 20, 07): they are worked out on open, pull and the close.
 *
 * ⚠ THE PAYLOAD IS NEVER RETURNED BY THIS FUNCTION. It is deployed with
 * verify_jwt = false (the scheduler sends an sb_secret key, not a JWT), so
 * anyone can call it; the account data only leaves through `home_snapshot`,
 * which RLS keeps to the book's members, and To do through `home_todo`, which
 * RLS keeps to the book's owners (31 Oct 2026, forOwners below).
 *
 * Sources: option_trades (paged), option_greeks_live, ticker_quotes_live,
 * market_live (Yahoo), account_value_daily / account_positions_daily (IBKR
 * Daily Flex, both accounts), market_calendar, earnings_events,
 * earnings_season, daily_closes, and Theta for an earnings card's priced move.
 *
 * Body: { passes?: 1|2, book?: 'S'|'N' } (cron sends nothing: two passes in market hours and
 * while the index futures trade, 30 s apart, a quiet pass every 10 minutes otherwise;
 * the sunny-home-N cron sends {"book":"N"} for the cousin's book, BOOKS below).
 */
import { buildBrief, company as companyOf } from './brief.ts';
import { buildDoc, type NameDay } from './doc.ts';
import { endedDay, endedFor, techFor, wallsFor } from './positions.ts';
import { checkInvariants, checkOverview } from './invariants.ts';
import { type BookSide, buildOverview, comingIn } from './overview.ts';
import { buildTogether, type Side, type SideEvent, type SideLeg } from './together.ts';
import { buildIncome, chainKey, rollTargets, type Chain, type IncLeg, type IncReal } from './income.ts';
import { type ActEvent, type ActName, activityEvents, levelsOf } from './activity.ts';
import { bsDelta, bsValue, fK, NameBook } from '../_shared/book-engine.ts';
const BUILD = '2026-12-09.1';
import { BOOKS, partsOf } from '../_shared/books.ts';
/* A book's heartbeat feed: book S keeps the old names, others add theirs (sunny-home-N). */
const feedOf = (feed: string, book: string) => (book === 'S' ? feed : `${feed}-${book}`);
const WATCH = ['INTU', 'ADBE', 'PYPL', 'VZ', 'TMUS', 'SPCX', 'TSLA', 'APP'];   // + SPCX TSLA APP (Nik, 14 Oct 2026); keep earnings-sync's WATCH in step
/* ⚠ WRITE RULES FROM RESEARCH (Nik, 14 Oct 2026, docs/TSLA_SPCX_RESEARCH.md).
   A name here does not take the roll sheet: its calls are `cover` of its LEAPs,
   all at the first strike `otmPct`% or more above spot, every week; Inventory
   counts it full at that share. Dormant until the name is held. */
const WRITE_RULES: Record<string, { cover: number; otmPct: number }> = {
  TSLA: { cover: 0.7, otmPct: 3 },   // sideways view: B, 3% out on 70%
  SPCX: { cover: 0.5, otmPct: 5 },   // very bullish: deep LEAP, 5% out on 50%
};
const coverOf = (t: string, leaps: number) =>
  WRITE_RULES[t] ? Math.floor(leaps * WRITE_RULES[t].cover + 0.5) : leaps;
/* Options on these trade to 4:15 ET (block 01). One config; extend here. */
const TRADE_TO_415 = ['SPY', 'QQQ', 'IWM', 'DIA'];
/* The weekly put write as a share of the puts bought (Nik, 13 Oct 2026). */
const PUT_SHARE = 0.3;
/* The in-the-money put overlay (Nik, 15 Oct 2026; forward test in research/itm-puts):
   long puts on half the LEAPs, weekly puts sold on half of those, at the first strike
   at least otmPct% below spot and never above a long put's strike, so each one stays
   covered. Held names only for now. */
/* ⚠ THE CALL RULE (Nik, 20 Oct 2026: "1.5 SD means selling ATM as we agreed and buying
   quarterly 1.5 SD calls, add based on delta and SD"). Replaces 0.6 SD and NKE's read-rule
   strike. Tested 19 Oct as "Q 1.5 SD" (research/target-study/diagq_fwd.py, six_fwd.py):
   every LEAP sold each week at the money, the first strike at or above the price; the
   week a report lands before the expiry, every call at 1 SD and no puts. Delta is kept by
   calls on the next Jan/Apr/Jul/Oct expiry at Q_SD to that expiry, sized so the plan holds
   net delta at or above 0 through a SAFE_SD weekly move by the Thursday before the expiry,
   and at or above the 20% floor today. The other way he fixes it: sell fewer calls. The
   Delta card's band still runs 10 points higher the week a name reports. */
const SAFE_SD = 1.5;
const Q_SD = 1.5;
const DELTA_EARN_BUMP = 10;
/* ⚠ THE READ RULE (NKE weekly rule, trial; Nik 17 Oct 2026; docs/STRATEGIES.md).
   NKE ONLY for now. The week's write comes from the daily reads
   (ticker_technicals.reads, written by ticker-technicals), as tested in
   research/target-study/playbook_replay.py ('candidate, 10% free'):
     IV skip -> nothing that week; earnings before expiry -> every call at 1 SD, no puts;
     else the menu: start 0.6 SD (0.8 if momentum bullish), one step wider if stretched up
     or momentum + technicals both bullish, one step closer (20% at the money + 0.6 SD)
     if stretched down or fundamentals bearish, never past 1 SD; breakout week -> the
     next strike above the 5-day high; ex-dividend before expiry with calls within 2%
     -> two thirds of the calls; puts on half the long puts at 0.6 SD (0.8 if momentum
     bearish), none if stretched down, never above a long put's strike.
   `cover` is the share of the LEAPs sold (54 of 60: 10% kept free). NKE's one exception
   to ONE RULE below. Inventory still counts every LEAP (its max is coverage). Reads
   older than READS_STALE_DAYS fall back to the roll-sheet rule. */
const READ_RULES: Record<string, { cover: number }> = { NKE: { cover: 0.9 } };
const READ_MENU: [number, number][] = [[0.2, 0.6], [0, 0.6], [0, 0.8], [0, 1.0]];   // [at-the-money share, SD of the rest]
const READS_STALE_DAYS = 5;
const PUT_RULES: Record<string, { share: number; otmPct: number }> = {
  NKE: { share: 0.5, otmPct: 2 }, LULU: { share: 0.5, otmPct: 2 },
  BABA: { share: 0.5, otmPct: 2 }, NFLX: { share: 0.5, otmPct: 2 },
  UBER: { share: 0.5, otmPct: 2 },          // added 15 Oct 2026 once UBER had long puts (Nik)
};

const URL_ = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const THETA = Deno.env.get('THETA_URL') ?? '';
const THETA_KEY = Deno.env.get('THETA_PROXY_KEY') ?? '';
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;

async function get(q: string): Promise<Row[]> {
  const r = await fetch(`${URL_}/rest/v1/${q}`, { headers: H });
  if (!r.ok) throw new Error(`${q.split('?')[0]} ${r.status} ${(await r.text()).slice(0, 160)}`);
  return await r.json();
}
/** PostgREST caps a read at 1,000 rows, silently: page anything that grows.
 *  The first page asks for the total, and the rest are fetched side by side
 *  (audit, 13 Oct 2026: sequential pages were most of the build). The query
 *  must carry a deterministic order, or pages can overlap. */
async function page(q: string): Promise<Row[]> {
  const one = async (from: number, count = false) => {
    const r = await fetch(`${URL_}/rest/v1/${q}`, { headers: { ...H, Range: `${from}-${from + 999}`,
      ...(count ? { Prefer: 'count=exact' } : {}) } });
    if (!r.ok) throw new Error(`${q.split('?')[0]} ${r.status} ${(await r.text()).slice(0, 160)}`);
    return { rows: await r.json() as Row[], total: Number((r.headers.get('content-range') ?? '').split('/')[1]) };
  };
  const first = await one(0, true);
  if (first.rows.length < 1000) return first.rows;
  const total = Number.isFinite(first.total) && first.total > 0 ? Math.min(first.total, 100_000) : null;
  if (total == null) {             // no count: fall back to one page at a time
    const out = [...first.rows];
    for (let from = 1000; from < 100_000; from += 1000) {
      const { rows } = await one(from); out.push(...rows); if (rows.length < 1000) break;
    }
    return out;
  }
  const rest = await Promise.all(Array.from({ length: Math.ceil(total / 1000) - 1 }, (_, i) => one((i + 1) * 1000)));
  return [...first.rows, ...rest.flatMap((x) => x.rows)];
}

function ny(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit',
    year: 'numeric', month: '2-digit', day: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return { wd: p.weekday as string, mins: Number(p.hour) * 60 + Number(p.minute),
           date: `${p.year}-${p.month}-${p.day}` };
}
const addDays = (iso: string, n: number) =>
  new Date(Date.parse(iso + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const r2 = (v: number) => Math.round(v * 100) / 100;
const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

// ── Black-Scholes, only for an earnings card's straddle (spot from parity) ──
function impliedSpot(rows: { side: string; k: number; bid: number; ask: number }[], T: number): number | null {
  const by = new Map<number, { c?: number; p?: number }>();
  for (const r of rows) {
    if (!(r.bid > 0 && r.ask > 0)) continue;
    const e = by.get(r.k) ?? {}; const mid = (r.bid + r.ask) / 2;
    if (r.side === 'call') e.c = mid; else e.p = mid; by.set(r.k, e);
  }
  let best: { k: number; c: number; p: number } | null = null;
  for (const [k, e] of by) {
    if (e.c == null || e.p == null) continue;
    if (!best || Math.abs(e.c - e.p) < Math.abs(best.c - best.p)) best = { k, c: e.c, p: e.p };
  }
  return best ? best.c - best.p + best.k * Math.exp(-0.04 * T) : null;
}

async function thetaJson(path: string): Promise<Row[]> {
  const r = await fetch(`${THETA}${path}&format=json`,
    { headers: { 'x-proxy-key': THETA_KEY }, signal: AbortSignal.timeout(12_000) });
  if (!r.ok) return [];
  return ((await r.json())?.response ?? []) as Row[];
}

/** The move options price in for a report: the at-the-money straddle on the
 *  first expiry after it, over the spot (block 04: "±8.2% move"). */
async function pricedMove(ticker: string, reportDate: string, time: string | null): Promise<number | null> {
  if (!THETA) return null;
  const exps = (await thetaJson(`/v3/option/list/expirations?symbol=${ticker}`))
    .map((r) => String(r.expiration ?? r.date ?? '')).filter(Boolean)
    .map((e) => e.includes('-') ? e : `${e.slice(0, 4)}-${e.slice(4, 6)}-${e.slice(6, 8)}`).sort();
  /* A before-the-open report is priced into that day's expiry; after the
     close, only the next one. */
  const exp = exps.find((e) => time === 'bmo' ? e >= reportDate : e > reportDate);
  if (!exp) return null;
  const q = await thetaJson(`/v3/option/snapshot/quote?symbol=${ticker}&expiration=${exp.replaceAll('-', '')}`);
  const rows = q.filter((r) => r.data?.[0]).map((r) => ({
    side: String(r.contract.right).toLowerCase(), k: Number(r.contract.strike),
    bid: Number(r.data[0].bid), ask: Number(r.data[0].ask) }));
  const T = Math.max(1 / 365, (Date.parse(exp + 'T20:00:00Z') - Date.now()) / (365 * 864e5));
  const S = impliedSpot(rows, T);
  if (!S) return null;
  let atm: number | null = null;
  for (const r of rows) if (atm == null || Math.abs(r.k - S) < Math.abs(atm - S)) atm = r.k;
  const c = rows.find((r) => r.k === atm && r.side === 'call'), p = rows.find((r) => r.k === atm && r.side === 'put');
  if (!c || !p || !(c.ask > 0) || !(p.ask > 0)) return null;
  const straddle = (c.bid > 0 ? (c.bid + c.ask) / 2 : c.ask / 2) + (p.bid > 0 ? (p.bid + p.ask) / 2 : p.ask / 2);
  return r2(straddle / S * 100);
}


// ── Black-Scholes for the roll (r = 4%, no dividend: the backend's standard) ──
const RATE = 0.04;
const ncdf = (x: number) => { const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989423 * Math.exp(-x * x / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return x > 0 ? 1 - p : p; };
const npdf = (x: number) => Math.exp(-x * x / 2) / Math.sqrt(2 * Math.PI);
function bsCall(S: number, K: number, T: number, v: number) {
  const d1 = (Math.log(S / K) + (RATE + v * v / 2) * T) / (v * Math.sqrt(T)), d2 = d1 - v * Math.sqrt(T);
  return { price: S * ncdf(d1) - K * Math.exp(-RATE * T) * ncdf(d2), delta: ncdf(d1),
           thetaDay: (-(S * npdf(d1) * v) / (2 * Math.sqrt(T)) - RATE * K * Math.exp(-RATE * T) * ncdf(d2)) / 365 };
}
function ivCall(mid: number, S: number, K: number, T: number): number | null {
  if (!(mid > Math.max(0, S - K * Math.exp(-RATE * T)))) return null;
  let lo = 0.01, hi = 3;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (bsCall(S, K, T, m).price > mid) hi = m; else lo = m; }
  return (lo + hi) / 2;
}

type LegLite = { ticker: string; strike: number; expiry: string; n: number; mark: number | null; iv: number | null;
                 delta: number | null; theta: number | null; underlying: number | null };
/** The roll for a dragging LEAP: next January a year further out, at the
 *  strike nearest 0.725 delta (Nik: "around 70 to 75 delta"). */
const ROLL_DELTA = 0.725;
/* `ratioNow` and `ratioAfter` are the book's 2-week ratio (the Theta card's
   number, the one the 3x line is drawn on), now and with this LEAP's theta
   swapped for the new one's; never today's single-day ratio. */
async function rollFor(l: LegLite, oldTh: number, ratioNow: number | null, ratioAfter: (newTh: number) => number | null,
                       commPer: number, spotNow: number | null): Promise<Row> {
  const exps = (await thetaJson(`/v3/option/list/expirations?symbol=${l.ticker}`))
    .map((r) => String(r.expiration ?? r.date ?? '')).filter(Boolean)
    .map((e) => e.includes('-') ? e : `${e.slice(0, 4)}-${e.slice(4, 6)}-${e.slice(6, 8)}`).sort();
  const wantYear = Number(l.expiry.slice(0, 4)) + 1;
  const exp = exps.find((e) => e.startsWith(`${wantYear}-01`)) ?? exps.filter((e) => e > l.expiry).at(-1);
  if (!exp) return { error: 'no later expiry listed' };
  const ex = exp.replaceAll('-', '');
  const [q, oi, oiOld] = await Promise.all([
    thetaJson(`/v3/option/snapshot/quote?symbol=${l.ticker}&expiration=${ex}`),
    thetaJson(`/v3/option/snapshot/open_interest?symbol=${l.ticker}&expiration=${ex}`),
    thetaJson(`/v3/option/snapshot/open_interest?symbol=${l.ticker}&expiration=${l.expiry.replaceAll('-', '')}`),
  ]);
  const T = Math.max(1 / 365, (Date.parse(exp + 'T20:00:00Z') - Date.now()) / (365 * 864e5));
  const rows = q.filter((r) => r.data?.[0]).map((r) => ({ side: String(r.contract.right).toLowerCase(),
    k: Number(r.contract.strike), bid: Number(r.data[0].bid), ask: Number(r.data[0].ask) }));
  /* ⚠ OUR LIVE SPOT, NOT THIS CHAIN'S PARITY: a year-plus out, dividends
     drag parity (NKE Jan 2029 read 34.01 against 35.33). */
  const S = spotNow ?? l.underlying ?? impliedSpot(rows, T) ?? 0;
  let pick: Row | null = null;
  for (const r of rows.filter((x) => x.side === 'call' && x.bid > 0 && x.ask > 0)) {
    const mid = (r.bid + r.ask) / 2, v = ivCall(mid, S, r.k, T);
    if (v == null) continue;
    const g = bsCall(S, r.k, T, v);
    if (!pick || Math.abs(g.delta - ROLL_DELTA) < Math.abs(Number(pick.delta) - ROLL_DELTA)) pick = { k: r.k, mid, iv: v, ...g };
  }
  if (!pick) return { error: 'no priced call on ' + exp };
  const oiOf = (rs: Row[], k: number) => Number(rs.find((r) => String(r.contract.right).toLowerCase() === 'call'
    && Number(r.contract.strike) === k)?.data?.[0]?.open_interest ?? NaN) || null;
  const n = l.n, oldMark = l.mark ?? 0;
  const newTh = Math.abs(Number(pick.thetaDay)) * n * 100;
  return {
    close: { expiry: l.expiry, strike: l.strike, contracts: n, price: r2(oldMark) },
    open: { expiry: exp, strike: Number(pick.k), contracts: n, price: r2(Number(pick.mid)) },
    net_debit: Math.round((Number(pick.mid) - oldMark) * n * 100),
    commission_fees: r2(commPer * n * 2),
    theta_day: { old: Math.round(oldTh), new: Math.round(newTh) },
    time_value_left: { old: Math.round(Math.max(0, oldMark - Math.max(0, S - l.strike)) * n * 100),
                       new: Math.round(Math.max(0, Number(pick.mid) - Math.max(0, S - Number(pick.k))) * n * 100) },
    iv: { old: l.iv, new: r2(Number(pick.iv)) },
    delta: { old: l.delta, new: r2(Number(pick.delta)) },
    open_interest: { old: oiOf(oiOld, l.strike), new: oiOf(oi, Number(pick.k)) },
    book_ratio: { now: ratioNow, after: (() => { const a = ratioAfter(newTh); return a == null ? null : r2(a); })() },
    spot: r2(S),
  };
}

/* opts.dry (admin, mode 'theta_check'): run the check now and write nothing to
   theta_checks or the heartbeat; opts.price prices the roll for that ticker's
   LEAPs (or '*' for all) whether or not they flag. For checking the check. */
/* opts.clock / opts.holiday (Pass 3 debug menu, 7 Nov 2026): build as if it were that New York day and minute, and
   with a made-up holiday this week or an early close today. A pinned build WRITES NOTHING (no report, no LEAPS
   roll price, no weekly index close, no insight state); the handler returns its page and never stores it. */
async function build(mode: 'tick' | 'theta_check' | 'history' | 'last_week' = 'tick',
                     opts: { dry?: boolean; price?: string; book?: string; clock?: { wd: string; mins: number; date: string };
                             holiday?: 'week' | 'early' | null } = {}): Promise<{ payload: Row; ms: number; steps: Record<string, number> }> {
  const bookId = opts.book ?? 'S', BOOK_START = BOOKS[bookId].start, accountsN = BOOKS[bookId].accounts;
  /* The ledgers' filter: this book, or every real book for Together. */
  const PARTS = partsOf(bookId), group = PARTS.length > 1 || PARTS[0] !== bookId;
  const BQ = group ? `in.(${PARTS.join(',')})` : `eq.${bookId}`;
  let checkSummary: Row[] | null = null;
  /* Where the build's time goes, returned with the timings (no data). */
  const steps: Record<string, number> = {};
  let tStep = Date.now();
  const step = (label: string) => { const n = Date.now(); steps[label] = n - tStep; tStep = n; };
  const t0 = Date.now();
  const now = opts.clock ?? ny();
  const today = now.date;
  const pinned = !!opts.clock || !!opts.holiday;
  const monthsBack = (iso: string, m: number) => {
    const [y, mo] = iso.split('-').map(Number);
    const d = new Date(Date.UTC(y, mo - 1 - m, 1));
    return d.toISOString().slice(0, 10);
  };
  /* Rolling 3 calendar months (block 15), never before the book: Nik took the
     proposal to start the charts on 1 Sep 2026. */
  const winStart = [monthsBack(today, 2), BOOKS[bookId].chart].sort().at(-1)!;
  const marksFrom = [addDays(today, -45), addDays(winStart, -10), addDays(BOOK_START, -5)].sort()[0];

  /* ⚠ THIS BOOK ONLY (31 Oct 2026). Book N (Nik's cousin) syncs into the same ledgers as book S, tagged book_id;
     every ledger read here names the book being built, or one book's trades land in the other's Home. Greeks and
     marks follow option_trades by id; quotes, chains, closes and the calendar are everyone's. */
  const [tradesAll, greeks, quotes, market, acctRows, cal, earn, seasons, closes, runs, sells, lots, savedReports, macro,
         openChecks, divs, posAllRaw, lmd, chainRows, savedHistory, divPast, upQuotes, rungQuotes] = await Promise.all([
    page(`option_trades?voided_at=is.null&book_id=${BQ}&order=id.asc&select=id,book_id,ticker,trade_date,action,option_type,`
      + 'direction,contracts,strike,premium,expiry,executed_at,commission,net_cash,realized_pl,realized_pl_source,note,created_at'),
    /* One row per leg ever marked: grows with every trade, so paged. */
    page('option_greeks_live?order=option_trade_id.asc&select=option_trade_id,last_mark,iv,delta,gamma,theta,vega,underlying,captured_at'),
    get('ticker_quotes_live?select=ticker,spot,day_change_pct,captured_at'),
    get('market_live?select=*'),
    get(`account_value_daily?book_id=${BQ}&report_date=gte.${addDays(BOOK_START, -5)}&order=report_date.desc`),
    get(`market_calendar?date=gte.${addDays(BOOK_START, -40)}&date=lte.${addDays(today, 120)}&order=date.asc`),
    get(`earnings_events?report_date=gte.${addDays(today, -1)}&report_date=lte.${addDays(today, 70)}`
      + '&select=ticker,report_date,report_time,date_estimated,source&order=report_date.asc'),
    get('earnings_season?select=*&order=starts.desc&limit=6'),
    page(`daily_closes?date=gte.${[addDays(today, -45), addDays(BOOK_START, -7)].sort()[0]}&order=date.asc,ticker.asc&select=ticker,date,close_price`),
    get(`ibkr_sync_runs?status=eq.success&book_id=${BQ}&order=finished_at.desc&limit=${group ? 40 : 1}&select=finished_at,book_id`),
    get(`share_sells?voided_at=is.null&book_id=${BQ}&trade_date=gte.${BOOK_START}&select=ticker,trade_date,quantity,price,realized_pl`),
    get(`share_lots?voided_at=is.null&book_id=${BQ}&acquired_date=gte.${BOOK_START}&select=ticker,acquired_date,qty_original,cost_per_share,realized_pl`),
    get(`reports?book_id=eq.${bookId}&shown_on=gte.${addDays(today, -1)}&select=kind,period_start,payload`),
    get(`macro_events?event_date=gte.${today}&event_date=lte.${addDays(today, 21)}&importance=gte.3`
      + '&category=in.(inflation,jobs,rates)&order=event_date.asc&select=event_date,event_time,name'),
    get(`theta_checks?book_id=${BQ}&status=eq.open&select=*&order=found_on.asc`),
    get(`dividends?ex_date=gte.${today}&ex_date=lte.${addDays(today, 45)}&select=ticker,ex_date,pay_date,cash_amount&order=ex_date.asc`),
    /* ⚠ ONE ROUND TRIP (audit, 13 Oct 2026). These used to wait their turn
       mid-build and cost ~0.3 s of a 0.55 s build. IBKR's daily positions
       cover both the live value's anchor and the value side's history. */
    page(`account_positions_daily?book_id=${BQ}&report_date=gte.${[addDays(winStart, -10), addDays(BOOK_START, -3)].sort()[0]}&order=report_date.asc,account_id.asc,conid.asc`
      + '&select=report_date,account_id,conid,symbol,underlying,asset_category,put_call,strike,expiry,multiplier,position,'
      + 'mark_price,position_value,cost_basis_money'),
    page(`leg_marks_daily?day=gte.${marksFrom}&order=day.asc,option_trade_id.asc`
      + '&select=option_trade_id,day,mark,delta,theta,underlying'),
    page('option_chain_next?select=ticker,expiry,side,strike,mid,delta,iv,oi,spot'
      + '&order=ticker.asc,expiry.asc,side.asc,strike.asc'),
    page(`account_history?book_id=eq.${bookId}&order=day.asc&select=day,nav,cash,margin,interest_cum,commission_cum,dividends_cum,`
      + 'realized_cum,unrealized,open_pl,time_value,capital_long,shares_value,groups'),
    get(`dividends?pay_date=gt.${BOOK_START}&pay_date=lte.${today}&select=ticker,ex_date,pay_date,cash_amount&order=pay_date.asc,ticker.asc`),
    /* The 3- and 12-month upside calls the Planner sizes (chain-next, 15 min). */
    get('option_chain_upside?select=ticker,tenor,expiry,strike,mid,delta,iv,spot&order=ticker.asc,tenor.asc,strike.asc'),
    /* The hedge rungs' calls: every monthly 40 to 185 days out, 1x to 1.8x the price (chain-next, 15 min), and since
       3 Nov 2026 the Risk face's chains too (the next weeklies and monthlies, 0.8x to 1.8x). */
    page('option_chain_hedge?side=eq.call&select=ticker,expiry,strike,mid,delta,iv&order=ticker.asc,expiry.asc,strike.asc'),
  ]);
  /* ⚠ THE INDEX HEDGE (20 Dec 2026). A short in QQQ, SPY or IWM is Nik's hedge, never a holding: it is set apart here,
     so no name, part, share count, share value or brief ever counts it. Only the account's own figures (value, today,
     market value, unrealized) carry it, since it is real money in the account. Its trades live in hedge_trades. */
  const HEDGE_TICKERS = new Set(['QQQ', 'SPY', 'IWM']);
  /* 21 Dec 2026 (Nik: the QQQ calls bought with the short go "with the hedge only"): options on QQQ are the hedge's too,
     never a name, leg, part or brief; like the short they count only in the account's value and today. SPY is held as a
     name, so SPY options stay with it. Keep in step with HEDGE_OPT in sundial/collar.ts. */
  const HEDGE_OPT = new Set(['QQQ']);
  const isHedgeRow = (r: Row) => (r.asset_category === 'STK' && Number(r.position) < 0 && HEDGE_TICKERS.has(String(r.symbol).toUpperCase()))
    || (r.asset_category === 'OPT' && HEDGE_OPT.has(String(r.underlying ?? '').toUpperCase().trim()));
  const posAll = (posAllRaw as Row[]).filter((r) => !isHedgeRow(r)), hedgePos = (posAllRaw as Row[]).filter(isHedgeRow);
  const isHedgeOpt = (t: Row) => HEDGE_OPT.has(String(t.ticker).toUpperCase());
  const trades = (tradesAll as Row[]).filter((t) => !isHedgeOpt(t)), hedgeOptTrades = (tradesAll as Row[]).filter(isHedgeOpt);

  step('reads');
  /* Together: IBKR's daily values add up by day (each book is one row a day in account_value_daily); a day is whole
     (accounts 1) once every book that had started had reported in full. The latest IBKR pickup is the oldest of the
     books' latest, so Home never reads fresher than its stalest account. */
  const acctDays: Row[] = !group ? acctRows : (() => {
    const first = new Map<string, string>();
    for (const r of acctRows) { const b = String(r.book_id), d = String(r.report_date); if (!first.has(b) || d < first.get(b)!) first.set(b, d); }
    const byDay = new Map<string, Row[]>();
    for (const r of acctRows) (byDay.get(String(r.report_date)) ?? byDay.set(String(r.report_date), []).get(String(r.report_date))!).push(r);
    const NUM = ['nav', 'cash', 'stock', 'options', 'interest_accruals', 'mtm', 'deposits_withdrawals', 'interest', 'interest_accrued',
      'commissions', 'other_fees', 'commissions_mtd', 'broker_interest_mtd', 'dividends'];
    return [...byDay.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([d, rs]) => {
      const whole = PARTS.every((b) => { const r = rs.find((x) => String(x.book_id) === b);
        return r ? Number(r.accounts) >= BOOKS[b].accounts : !first.has(b) || d < first.get(b)!; });
      const o: Row = { report_date: d, book_id: bookId, accounts: whole ? 1 : 0 };
      for (const k of NUM) o[k] = rs.some((x) => x[k] != null) ? rs.reduce((a, x) => a + Number(x[k] ?? 0), 0) : null;
      return o;
    });
  })();
  if (group && runs.length) {
    const latest = PARTS.map((b) => runs.find((r) => String(r.book_id) === b)?.finished_at ?? null);
    runs.splice(0, runs.length, { finished_at: latest.some((x) => !x) ? latest.filter(Boolean).sort()[0] ?? null : latest.sort()[0] });
  }
  // ── Trading days (calendar-aware) ──
  if (opts.holiday) {
    /* The pinned holiday: an early close today at 1:00 PM, or a closed day this week (the first weekday after today,
       else the last one before it), as Thanksgiving week reads. */
    /* On a weekend the coming week's Thursday; on a weekday the first weekday after today in its week (Thursday
       when today is earlier), else next week's Thursday. */
    const wdI = new Date(today + 'T12:00:00Z').getUTCDay(), mon = addDays(today, -((wdI + 6) % 7));
    const nextThu = addDays(mon, 10);
    const off = wdI === 0 || wdI === 6 ? (wdI === 6 ? addDays(today, 5) : addDays(today, 4))
      : wdI < 4 ? addDays(mon, 3) : wdI === 4 ? addDays(mon, 4) : nextThu;
    (cal as Row[]).push(opts.holiday === 'early'
      ? { date: today, kind: 'early_close', closes: '13:00:00', name: 'Early close' }
      : { date: off, kind: 'closed', closes: null, name: 'Thanksgiving Day' });
  }
  const closed = new Set(cal.filter((c) => c.kind === 'closed').map((c) => String(c.date)));
  const isTrading = (d: string) => {
    const wd = new Date(d + 'T12:00:00Z').getUTCDay();
    return wd !== 0 && wd !== 6 && !closed.has(d);
  };
  const prevTrading = (d: string) => { let x = addDays(d, -1); while (!isTrading(x)) x = addDays(x, -1); return x; };
  const nextTrading = (d: string) => { let x = addDays(d, 1); while (!isTrading(x)) x = addDays(x, 1); return x; };

  // ── Open legs: pooled FIFO per contract, as mp-refresh and the iOS app ──
  /* Each book's trades match on their own (book_id in the key): a close in one account never takes another's open. */
  const keyOf = (t: Row) => `${t.book_id ?? ''}|${String(t.ticker).toUpperCase()}|${t.option_type}|${t.direction}|${Number(t.strike)}|${t.expiry}`;
  const groups = new Map<string, Row[]>();
  for (const t of trades) { const k = keyOf(t); (groups.get(k) ?? groups.set(k, []).get(k)!).push(t); }
  const gBy = new Map(greeks.map((g) => [String(g.option_trade_id), g]));
  type Leg = { ticker: string; type: 'call' | 'put'; side: 'sold' | 'bought'; strike: number; expiry: string;
    n: number; avg: number; opened: string; mark: number | null; iv: number | null; delta: number | null;
    theta: number | null; gamma: number | null; vega: number | null; underlying: number | null; marked_at: string | null;
    mark_wk?: number | null; mark_close?: number | null;
    /** The books that hold it (Together adds the same contract up) and its open lots (option_trades ids), for Income. */
    books: string[]; lots: { id: string; n: number }[] };
  const legs: Leg[] = [];
  for (const rows of groups.values()) {
    const opens = rows.filter((r) => r.action === 'open').sort((a, b) => (a.id < b.id ? -1 : 1));
    let closeQty = rows.filter((r) => r.action === 'close').reduce((s, r) => s + Number(r.contracts), 0);
    const left = opens.map((o) => ({ o, n: Number(o.contracts) }));
    for (const s of left) { const take = Math.min(closeQty, s.n); s.n -= take; closeQty -= take; if (closeQty <= 0) break; }
    const live = left.filter((s) => s.n > 0);
    const f = rows[0];
    if (!live.length || String(f.expiry) < today) continue;
    const n = live.reduce((s, x) => s + x.n, 0);
    const g = live.map((s) => gBy.get(String(s.o.id))).filter(Boolean)
      .sort((a, b) => String(b!.captured_at).localeCompare(String(a!.captured_at)))[0];
    legs.push({
      ticker: String(f.ticker).toUpperCase(), type: f.option_type, side: f.direction === 'short' ? 'sold' : 'bought',
      strike: Number(f.strike), expiry: String(f.expiry), n,
      avg: r2(live.reduce((s, x) => s + x.n * Number(x.o.premium), 0) / n * 10000) / 10000,
      opened: live.map((s) => String(s.o.trade_date)).sort()[0],
      mark: num(g?.last_mark), iv: num(g?.iv), delta: num(g?.delta), theta: num(g?.theta),
      gamma: num(g?.gamma), vega: num(g?.vega), underlying: num(g?.underlying), marked_at: g?.captured_at ?? null,
      books: [String(f.book_id ?? bookId)], lots: live.map((s) => ({ id: String(s.o.id), n: s.n })),
    });
  }
  /* Together: the same contract held in two books is one leg, its counts added, its price the contracts' average, its
     mark the newest (the same contract marks the same). */
  if (group) {
    const one = new Map<string, Leg>();
    for (const l of legs) {
      const k = `${l.ticker}|${l.type}|${l.side}|${l.strike}|${l.expiry}`, o = one.get(k);
      if (!o) { one.set(k, { ...l }); continue; }
      const n = o.n + l.n;
      o.avg = r2((o.avg * o.n + l.avg * l.n) / n * 10000) / 10000;
      o.n = n; if (l.opened < o.opened) o.opened = l.opened;
      o.books = [...new Set([...o.books, ...l.books])]; o.lots = [...o.lots, ...l.lots];
      if (String(l.marked_at ?? '') > String(o.marked_at ?? '')) Object.assign(o, { mark: l.mark, iv: l.iv, delta: l.delta, theta: l.theta,
        gamma: l.gamma, vega: l.vega, underlying: l.underlying, marked_at: l.marked_at });
    }
    legs.splice(0, legs.length, ...one.values());
  }
  legs.sort((a, b) => a.ticker.localeCompare(b.ticker) || a.expiry.localeCompare(b.expiry) || a.strike - b.strike);
  const book = [...new Set(legs.map((l) => l.ticker))].sort();
  /* ⚠ UPSIDE CALLS ARE NOT LEAPS (Nik, 16 Oct 2026). The 3- and 12-month calls
     bought out of the money for a big jump carry no sold call, are not on the
     Inventory shelf or in Payback, and are not part of the delta base; they
     count in long delta only. A bought call is upside if it was 8%+ out of the
     money on the day it was opened, or out of the money with 13 months or less
     to run. Every LEAP was in or at the money when bought (PEP 140 at 140.34). */
  const priceOn = (t: string, d: string) => {
    let b: number | null = null;
    for (const c of closes) if (c.ticker === t && String(c.date) <= d) b = Number(c.close_price);
    return b;
  };
  const upside = new Set(legs.filter((l) => {
    if (l.side !== 'bought' || l.type !== 'call') return false;
    const S = priceOn(l.ticker, l.opened) ?? l.underlying;
    if (!S) return false;
    const months = (Date.parse(l.expiry) - Date.parse(l.opened)) / (30.44 * 864e5);
    return l.strike >= S * 1.08 || (l.strike > S && months <= 13);
  }));
  const isLeap = (l: Leg) => l.side === 'bought' && l.type === 'call' && !upside.has(l);
  const upKeys = new Set([...upside].map((l) => `${l.ticker}|call|${l.strike}|${l.expiry}`));

  /* ── Hourly closes for the Positions Chart cards (handoff 22, block 13) ──
     The last five sessions that have opened (today once it is past 9:30),
     10:00 to 16:00 New York, from our own 30 s quotes (`hourly_closes`).
     `ahead` lists the sessions still to come in the next week, so a sold
     card can run its empty hours into the expiry. Started here, awaited at
     the payload: it runs beside the rest of the build. */
  const sessions: string[] = [];
  for (let d = isTrading(today) && now.mins >= 9 * 60 + 30 ? today : prevTrading(today); sessions.length < 5; d = prevTrading(d)) sessions.unshift(d);
  const ahead: string[] = [];
  /* To next Friday (eleven days from a Monday): the Planner (block 14b)
     runs its empty hours to the Friday it plans for. Positions keeps only
     the days up to each card's own expiry. */
  for (let d = addDays(sessions[4], 1); d <= addDays(today, 11); d = addDays(d, 1)) if (isTrading(d)) ahead.push(d);
  const hoursP: Promise<Row> = book.length
    ? fetch(`${URL_}/rest/v1/rpc/hourly_closes`, { method: 'POST', headers: H,
        body: JSON.stringify({ p_tickers: book, p_days: sessions }) })
      .then(async (r) => {
        if (!r.ok) throw new Error(`hourly_closes ${r.status} ${(await r.text()).slice(0, 160)}`);
        const px: Record<string, (number | null)[]> = Object.fromEntries(book.map((t) => [t, Array(35).fill(null)]));
        for (const x of await r.json() as Row[]) {
          const j = sessions.indexOf(String(x.day));
          if (px[x.ticker] && j >= 0) px[x.ticker][j * 7 + Number(x.hr) - 10] = Math.round(Number(x.spot) * 1000) / 1000;
        }
        return { days: sessions, ahead, px };
      })
      /* A failed read must not stop Home: the cards fall back to the price. */
      .catch((e) => ({ days: sessions, ahead, px: {}, error: String(e).slice(0, 160) }))
    : Promise.resolve({ days: sessions, ahead, px: {} });

  /* ── REALIZED, per docs/PNL_GLOSSARY.md (Nik chose the glossary for the
     header, 12 Oct 2026). Only what closed: sold options bought back or
     expired, bought options sold or expired, and shares sold. IBKR's AVERAGE
     cost (28 Sep ruling), and IBKR's own realized_pl wherever the Daily Flex
     delivered it (it carries commissions and handles assignments: an assigned
     option books 0, its premium lives in the share sale). Booked on the close
     date, or the expiry date for a leg left to expire. Every close after
     31 Aug 2026 counts, whenever the leg was opened, so a month matches
     IBKR's statement (Nik, 19 Oct 2026: the FIS March put bought 26 Aug and
     sold 1 Oct was +$2,546 IBKR had and Sunny didn't). A leg opened before
     31 Aug books nothing on or before it, and stays out of the premium in
     hand and the held cost. */
  /* `leg` names the line on the report ("NKE 36C"), `how` says how it closed,
     `basis` is the credit (sold) or cost (bought) behind it, for "kept 92%". */
  type Ev = { d: string; ticker: string; kind: 'calls sold' | 'puts sold' | 'calls bought' | 'puts bought' | 'shares';
              amt: number; leg: string; how: 'expired' | 'closed' | 'assigned' | 'exercised' | 'sold'; basis: number; exp?: string;
              /** The book it was booked in (Together's Income banner splits by account). */
              book?: string };
  const realized: Ev[] = [];
  /* Premium in hand on open shorts, as dated cash moves: the credit on the
     sale, taken back out when the leg closes or expires (its result is then in
     `realized`). Payback's "made" = realized + this (Nik, 13 Oct 2026). */
  const heldFlows: { d: string; amt: number }[] = [];
  const heldCost = new Map<string, { n: number; cost: number }>();
  for (const [k, rows] of groups) {
    const fills = [...rows].sort((a, b) => String(a.trade_date).localeCompare(String(b.trade_date))
      || String(a.executed_at ?? '').localeCompare(String(b.executed_at ?? ''))
      || (a.action === 'open' ? -1 : 1));
    const firstOpen = fills.find((f) => f.action === 'open');
    if (!firstOpen) continue;
    const pre = String(firstOpen.trade_date) < BOOK_START;
    const f0 = fills[0];
    const short = f0.direction === 'short';
    const kind = `${f0.option_type === 'call' ? 'calls' : 'puts'} ${short ? 'sold' : 'bought'}` as Ev['kind'];
    const leg = `${String(f0.ticker).toUpperCase()} ${r2(Number(f0.strike))}${f0.option_type === 'call' ? 'C' : 'P'}`;
    const exp = String(f0.expiry);
    let qty = 0, cost = 0;
    for (const t of fills) {
      const n = Number(t.contracts), px = Number(t.premium) * 100;
      if (t.action === 'open') { qty += n; cost += n * px; if (short && !pre) heldFlows.push({ d: String(t.trade_date), amt: n * px }); continue; }
      const avg = qty > 0 ? cost / qty : 0;
      if (short && !pre) heldFlows.push({ d: String(t.trade_date), amt: -n * avg });
      const ib = t.realized_pl != null && t.realized_pl_source === 'ibkr' ? Number(t.realized_pl) : null;
      const amt = ib ?? (short ? n * (avg - px) : n * (px - avg));
      const code = String(t.note ?? '').match(/IBKR (A|Ex|Ep) lifecycle/)?.[1];
      const how = code === 'Ep' ? 'expired' : code === 'A' ? 'assigned' : code === 'Ex' ? 'exercised' : 'closed';
      if (!pre || String(t.trade_date) > BOOK_START) {
        realized.push({ d: String(t.trade_date), ticker: String(f0.ticker).toUpperCase(), kind, amt, leg, how,
          basis: n * avg, exp, book: String(f0.book_id ?? bookId) });
      }
      cost -= n * avg; qty -= n;
    }
    if (qty > 0.0001 && String(f0.expiry) < today) {
      if (!pre || exp > BOOK_START) {
        realized.push({ d: exp, ticker: String(f0.ticker).toUpperCase(), kind, amt: short ? cost : -cost, leg,
          how: 'expired', basis: cost, exp, book: String(f0.book_id ?? bookId) });
      }
      if (short && !pre) heldFlows.push({ d: exp, amt: -cost });
    } else if (qty > 0.0001 && !pre) {
      heldCost.set(k, { n: qty, cost });
    }
  }
  /* Every share sale after 31 Aug counts, as IBKR's statement does (the 1 Sep
     sale of the old TLT, FIS and AIG blocks too: Nik, 19 Oct 2026). On
     31 Aug itself only a lot bought that day counts; the rest of that day's
     unwind is August. */
  for (const s of sells) {
    const t = String(s.ticker).toUpperCase(), d = String(s.trade_date);
    if (d <= BOOK_START && !lots.some((l) => String(l.ticker).toUpperCase() === t && String(l.acquired_date) <= d)) continue;
    realized.push({ d, ticker: t, kind: 'shares', amt: Number(s.realized_pl ?? 0), leg: `${t} shares`, how: 'sold',
      basis: 0 });
  }
  /* A buy that closed a short: an assigned call left him short the shares and
     he bought them back. IBKR books the result, the call's premium in it, on
     the buy (KR, 21 Sep 2026: +$42.81). */
  for (const l of lots) {
    const amt = Number(l.realized_pl ?? 0);
    if (!amt) continue;
    const t = String(l.ticker).toUpperCase();
    realized.push({ d: String(l.acquired_date), ticker: t, kind: 'shares', amt, leg: `${t} shares`, how: 'closed', basis: 0 });
  }
  /* Average cost of what is still held, IBKR's method, for every open leg. */
  for (const l of legs) {
    const h = heldCost.get(`${l.ticker}|${l.type}|${l.side === 'sold' ? 'short' : 'long'}|${l.strike}|${l.expiry}`);
    if (h && h.n > 0) l.avg = Math.round(h.cost / h.n / 100 * 10000) / 10000;
  }

  // Contract marks (either side), for valuing IBKR's positions.
  const markOf = new Map<string, { mark: number; at: string }>();
  for (const t of tradesAll as Row[]) {   // the hedge's options too: the account's value marks them
    const g = gBy.get(String(t.id)); if (!g || g.last_mark == null) continue;
    const k = `${String(t.ticker).toUpperCase()}|${t.option_type}|${Number(t.strike)}|${t.expiry}`;
    const cur = markOf.get(k);
    if (!cur || String(g.captured_at) > cur.at) markOf.set(k, { mark: Number(g.last_mark), at: String(g.captured_at) });
  }
  const spotOf = new Map<string, number>();
  for (const q of quotes) if (q.spot != null) spotOf.set(String(q.ticker).toUpperCase(), Number(q.spot));
  /* Yahoo's 'name' rows carry pre-market and after-hours prices for New Home's words; never a spot. */
  for (const m of market) if (m.price != null && m.kind !== 'name' && !spotOf.has(String(m.symbol))) spotOf.set(String(m.symbol), Number(m.price));

  /* ⚠ OUT-OF-HOURS PRICES ARE ESTIMATES (Nik, 18 Nov 2026: "B, build it and push"). Every spot and mark above comes
     from option quotes, and options trade only 9:30 to the close, so the account stood still before the open and
     after the close while the shares kept trading. Outside the regular session each name takes Yahoo's latest
     pre-market or after-hours trade (market_live, kind 'name', every 30 s) when it is newer than the last regular
     close, and each of its options is repriced from that move at the IV it was marked with: mark + BS(new price)
     - BS(price it was marked at), at the same time to expiry so only the stock's move counts (no overnight decay),
     never below intrinsic. Delta and gamma move the same way. As IBKR's app does, the last after-hours trade
     stands overnight and over a weekend, and the first real quotes take over at 9:30.
     Tick builds only, and in this build's payload only: option_greeks, ticker_quotes and leg_marks_daily keep the
     real closing marks, and a report saved this build keeps them (unrealized_close, mark_close). `prices_est` tells
     the app which names are estimated; a name with no extended trade since the close keeps its close.
     A held name on the Watchlist (SPCX, TSLA) has its Yahoo row as kind 'watch', not 'name': both count. */
  const STOCK_ROW = new Set(['name', 'watch']);
  const spotClose = new Map(spotOf);
  const estOf = new Map<string, { price: number; close: number; at: string; session: 'pre' | 'post' }>();
  {
    const closeAt = cal.find((c) => String(c.date) === today && c.kind === 'early_close')?.closes;
    const closeMins = closeAt ? Number(String(closeAt).slice(0, 2)) * 60 + Number(String(closeAt).slice(3, 5)) : 16 * 60;
    const regular = isTrading(today) && now.mins >= 9 * 60 + 30 && now.mins < closeMins;
    if (mode === 'tick' && !pinned && !regular) {
      for (const m of market) {
        if (!STOCK_ROW.has(String(m.kind))) continue;
        const t = String(m.symbol).toUpperCase(), state = String(m.market_state ?? '');
        const pre = state.startsWith('PRE') ? num(m.pre_price) : null, post = num(m.post_price);
        const price = pre ?? post, reg = num(m.regular_price);
        if (!(price && price > 0) || !reg || !m.ext_time || !m.regular_time) continue;
        if (Date.parse(String(m.ext_time)) <= Date.parse(String(m.regular_time))) continue;
        estOf.set(t, { price, close: reg, at: String(m.ext_time), session: pre != null ? 'pre' : 'post' });
      }
    }
  }
  if (estOf.size) {
    const yrsTo = (e: string) => Math.max(1 / (365 * 24), (Date.parse(`${e}T21:00:00Z`) - Date.now()) / (365 * 864e5));
    const gam = (S: number, K: number, T: number, v: number, put: boolean) =>
      (bsDelta(S * 1.001, K, T, v, put) - bsDelta(S * 0.999, K, T, v, put)) / (0.002 * S);
    const est = (l: Leg, S1: number) => {
      const S0 = l.underlying ?? spotOf.get(l.ticker) ?? null, m0 = l.mark;
      if (m0 == null || S0 == null || !(S0 > 0)) return null;
      const put = l.type === 'put', K = l.strike, T = yrsTo(l.expiry), dS = S1 - S0;
      const intrinsic = Math.max(0, put ? K - S1 : S1 - K);
      if (l.iv != null && l.iv > 0) {
        const mark = Math.max(intrinsic, m0 + bsValue(S1, K, T, l.iv, put) - bsValue(S0, K, T, l.iv, put));
        const delta = l.delta == null ? bsDelta(S1, K, T, l.iv, put)
          : Math.max(put ? -1 : 0, Math.min(put ? 0 : 1, l.delta + bsDelta(S1, K, T, l.iv, put) - bsDelta(S0, K, T, l.iv, put)));
        const gamma = l.gamma == null ? null : Math.max(0, l.gamma + gam(S1, K, T, l.iv, put) - gam(S0, K, T, l.iv, put));
        return { mark, delta, gamma };
      }
      if (l.delta != null) {
        const g = l.gamma ?? 0;
        return { mark: Math.max(intrinsic, m0 + l.delta * dS + 0.5 * g * dS * dS),
                 delta: Math.max(put ? -1 : 0, Math.min(put ? 0 : 1, l.delta + g * dS)), gamma: l.gamma };
      }
      return null;
    };
    for (const l of legs) {
      const e = estOf.get(l.ticker); if (!e) continue;
      const x = est(l, e.price);
      l.mark_close = l.mark;
      if (x) {
        l.mark = Math.round(x.mark * 10000) / 10000; l.delta = x.delta; l.gamma = x.gamma;
        /* IBKR's positions are valued through markOf: the same contract, the same estimate. */
        const k = `${l.ticker}|${l.type}|${l.strike}|${l.expiry}`, cur = markOf.get(k);
        if (cur) markOf.set(k, { mark: l.mark, at: cur.at });
      }
      l.underlying = e.price;
    }
    for (const [t, e] of estOf) {
      if (!spotOf.has(t)) continue;
      spotOf.set(t, e.price);
      /* The day's move, as Home's Today reads it: before the open against the last close, after it (and over a
         weekend) against the close before the last session. */
      const q = quotes.find((x) => String(x.ticker).toUpperCase() === t);
      const m = market.find((x) => String(x.symbol).toUpperCase() === t && STOCK_ROW.has(String(x.kind)));
      const base = e.session === 'pre' && isTrading(today) ? e.close : num(m?.prev_close);
      if (q) { q.spot = e.price; if (base) q.day_change_pct = (e.price / base - 1) * 100; }
    }
  }
  /* Only this book's names: its open legs and the shares in IBKR's latest positions. */
  const heldHere = new Set([...legs.map((l) => l.ticker), ...posAll.filter((p) => p.asset_category === 'STK'
    && Number(p.position) !== 0 && String(p.report_date) === String(posAll.at(-1)?.report_date)).map((p) => String(p.symbol).toUpperCase())]);
  const estHere = [...estOf].filter(([t]) => spotOf.has(t) && heldHere.has(t));
  const pricesEst = estHere.length
    ? { session: estHere.some(([, e]) => e.session === 'pre') ? 'pre' : 'post',
        at: estHere.map(([, e]) => e.at).sort().at(-1),
        names: Object.fromEntries(estHere.map(([t, e]) => [t, { price: e.price, close: e.close, at: e.at, session: e.session }])) }
    : null;

  step('legs+realized');
  // ── Account: IBKR's last close, moved by today's prices and fills ──
  const anchor = acctDays.find((d) => Number(d.accounts) >= accountsN) ?? null;
  let account: Row = { ok: false, why: 'no IBKR daily statement yet' };
  /* ⚠ YOUR BOOK (handoff 2026-11-18 §2.1 and §3.3; Nik, 18 Nov 2026). Each name's five parts in Nik's groups of
     11 Nov (he kept them over the handoff's LEAPS-under-Long): Long = sh (shares); Hedge = hc (every call bought,
     LEAPS too) + ip (every put bought); Income = sc (calls sold) + sp (puts sold).
     today: the very pieces Home's today is made of (A1): each IBKR position's mark now against IBKR's mark at its
     last close, and each fill since (its cash and what it holds now), so the parts add up to Home's today to the
     cent. On a weekend or a holiday Home's today is the last session's change in IBKR's value; that session is split
     the same way (position values at both closes, the day's trade cash) and what is left, the day's interest and
     fees, is `other` (37 dollars on book S, 17 Nov 2026).
     value, all: what is held now. Shares at the price against IBKR's cost basis; a leg bought at its mark against
     IBKR's average cost (A2); a leg sold reads what was collected, and all = collected less the cost to close it.
     tbase / abase: what today's and all-time percentages divide by (yesterday's value, or the premium collected for
     what was sold; the cost for what is held), so a group's % is its parts' sums divided. */
  type PKey = 'sh' | 'hc' | 'ip' | 'sc' | 'sp';
  type Part = { value: number; today: number; tbase: number; all: number; abase: number; held: boolean; tv: number; nl: number };
  const partsBy = new Map<string, Map<PKey, Part>>();
  const partOf = (t: string, k: PKey): Part => {
    const m = partsBy.get(t) ?? partsBy.set(t, new Map()).get(t)!;
    return m.get(k) ?? m.set(k, { value: 0, today: 0, tbase: 0, all: 0, abase: 0, held: false, tv: 0, nl: 0 }).get(k)!;
  };
  const posKey = (p: Row): PKey => p.asset_category === 'STK' ? 'sh'
    : Number(p.position) < 0 ? (p.put_call === 'C' ? 'sc' : 'sp') : (p.put_call === 'C' ? 'hc' : 'ip');
  const tradeKey = (t: Row): PKey => t.direction === 'short' ? (t.option_type === 'call' ? 'sc' : 'sp')
    : (t.option_type === 'call' ? 'hc' : 'ip');
  const posTicker = (p: Row) => String(p.asset_category === 'STK' ? p.symbol : p.underlying).toUpperCase();
  let partsOther = 0;
  /* The same figures leg by leg (the Overview's rows open to them): one entry per contract and side, shares one a name. */
  const MONS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const exLabel = (ex: string) => { const [y, m, d] = ex.split('-').map(Number);
    return (Date.parse(ex) - Date.parse(today)) / 864e5 > 183 ? `${MONS[m - 1]} ’${String(y).slice(2)}` : `${MONS[m - 1]} ${d}`; };
  const legParts = new Map<string, SideLeg>();
  const legOf = (t: string, k: PKey, strike: number | null, ex: string | null): SideLeg => {
    const key = k === 'sh' ? `${t}|sh` : `${t}|${k}|${strike}|${ex}`;
    const kind = k === 'sc' || k === 'hc' ? 'calls' : 'puts';
    return legParts.get(key) ?? legParts.set(key, { key, t, k, label: k === 'sh' ? 'shares' : `${Number(strike)} ${kind} · ${exLabel(String(ex))}`,
      ex: k === 'sh' ? null : String(ex), n: 0, today: 0, all: 0, value: 0, base: 0 }).get(key)!;
  };
  const posLeg = (p: Row) => p.asset_category === 'STK' ? legOf(posTicker(p), 'sh', null, null) : legOf(posTicker(p), posKey(p), Number(p.strike), String(p.expiry));
  const tradeLeg = (t: Row) => legOf(String(t.ticker).toUpperCase(), tradeKey(t), Number(t.strike), String(t.expiry));
  if (anchor) {
    const D = String(anchor.report_date);
    const posD = posAll.filter((p) => String(p.report_date) === D);
    let moveHeld = 0, mvNow = 0, unpriced = 0;
    for (const p of posD) {
      const q = Number(p.position), m = Number(p.multiplier ?? 1), was = Number(p.mark_price);
      let nowMark: number | null;
      if (p.asset_category === 'OPT') {
        const type = p.put_call === 'C' ? 'call' : 'put';
        nowMark = String(p.expiry) < today ? 0
          : (markOf.get(`${String(p.underlying).toUpperCase()}|${type}|${Number(p.strike)}|${p.expiry}`)?.mark ?? null);
      } else {
        nowMark = spotOf.get(String(p.symbol).toUpperCase()) ?? null;
      }
      if (nowMark == null) { unpriced++; nowMark = was; }
      moveHeld += q * m * (nowMark - was);
      mvNow += q * m * nowMark;
      partOf(posTicker(p), posKey(p)).today += q * m * (nowMark - was);
      posLeg(p).today += q * m * (nowMark - was);
    }
    /* The index hedge: its move since that close counts in the account's value and today, not in any name. */
    const hedgeD = hedgePos.filter((p) => String(p.report_date) === D);
    let hedgeMove = 0;
    for (const p of hedgeD) {
      const q = Number(p.position), m = Number(p.multiplier ?? 1), was = Number(p.mark_price);
      const now = p.asset_category === 'OPT'
        ? (String(p.expiry) < today ? 0 : markOf.get(`${String(p.underlying).toUpperCase().trim()}|${p.put_call === 'C' ? 'call' : 'put'}|${Number(p.strike)}|${p.expiry}`)?.mark ?? was)
        : spotOf.get(String(p.symbol).toUpperCase()) ?? was;
      hedgeMove += q * m * (now - was); mvNow += q * m * now;
    }
    /* Fills since that close: their cash, plus what they hold now at the mark. */
    let fills = 0, cashIn = 0, commToday = 0, nFills = 0;
    for (const t of trades) {
      if (String(t.trade_date) <= D) continue;
      const sells = (t.direction === 'short') === (t.action === 'open');
      const ct = Number(t.contracts);
      const cash = t.net_cash != null ? Number(t.net_cash) : (sells ? 1 : -1) * Number(t.premium) * ct * 100;
      const qty = (t.action === 'open' ? 1 : -1) * (t.direction === 'short' ? -1 : 1) * ct;
      const k = `${String(t.ticker).toUpperCase()}|${t.option_type}|${Number(t.strike)}|${t.expiry}`;
      const mk = String(t.expiry) < today ? 0 : (markOf.get(k)?.mark ?? Number(t.premium));
      fills += cash + qty * 100 * mk; cashIn += cash; mvNow += qty * 100 * mk;
      commToday += Number(t.commission ?? 0); nFills++;
      partOf(String(t.ticker).toUpperCase(), tradeKey(t)).today += cash + qty * 100 * mk;
      tradeLeg(t).today += cash + qty * 100 * mk;
    }
    /* The hedge's option fills since that close (QQQ, 21 Dec 2026): the account's cash and value, no name's. */
    for (const t of hedgeOptTrades) {
      if (String(t.trade_date) <= D) continue;
      const sells = (t.direction === 'short') === (t.action === 'open'), ct = Number(t.contracts);
      const cash = t.net_cash != null ? Number(t.net_cash) : (sells ? 1 : -1) * Number(t.premium) * ct * 100;
      const qty = (t.action === 'open' ? 1 : -1) * (t.direction === 'short' ? -1 : 1) * ct;
      const mk = String(t.expiry) < today ? 0 : (markOf.get(`${String(t.ticker).toUpperCase()}|${t.option_type}|${Number(t.strike)}|${t.expiry}`)?.mark ?? Number(t.premium));
      hedgeMove += cash + qty * 100 * mk; cashIn += cash; mvNow += qty * 100 * mk; commToday += Number(t.commission ?? 0); nFills++;
    }
    const navD = Number(anchor.nav);
    const value = navD + moveHeld + fills + hedgeMove;
    /* "Today" is against the last close before today. On a weekend or a
       holiday that is the last session's own move. */
    const prevClose = prevTrading(today);
    const tradingToday = isTrading(today);
    let base = navD, baseDate = D, stale = false;
    if (!tradingToday) {
      const before = acctDays.find((d) => String(d.report_date) < D && Number(d.accounts) >= accountsN);
      if (before) {
        base = Number(before.nav); baseDate = String(before.report_date);
        /* Your book on a day off: the last session (before -> D) by part, then the rest (interest, fees). */
        const B = baseDate;
        let split = 0;
        for (const p of posAll) {
          const d = String(p.report_date); if (d !== D && d !== B) continue;
          const v = (d === D ? 1 : -1) * Number(p.position_value ?? Number(p.position) * Number(p.multiplier ?? 1) * Number(p.mark_price));
          partOf(posTicker(p), posKey(p)).today += v; posLeg(p).today += v; split += v;
        }
        for (const t of trades) {
          const d = String(t.trade_date); if (!(d > B && d <= D)) continue;
          const sells = (t.direction === 'short') === (t.action === 'open');
          const cash = t.net_cash != null ? Number(t.net_cash) : (sells ? 1 : -1) * Number(t.premium) * Number(t.contracts) * 100;
          partOf(String(t.ticker).toUpperCase(), tradeKey(t)).today += cash; tradeLeg(t).today += cash; split += cash;
        }
        for (const l of lots) {
          const d = String(l.acquired_date); if (!(d > B && d <= D)) continue;
          const cash = -Number(l.qty_original) * Number(l.cost_per_share);
          partOf(String(l.ticker).toUpperCase(), 'sh').today += cash; legOf(String(l.ticker).toUpperCase(), 'sh', null, null).today += cash; split += cash;
        }
        for (const x of sells) {
          const d = String(x.trade_date); if (!(d > B && d <= D)) continue;
          const cash = Number(x.quantity) * Number(x.price);
          partOf(String(x.ticker).toUpperCase(), 'sh').today += cash; legOf(String(x.ticker).toUpperCase(), 'sh', null, null).today += cash; split += cash;
        }
        partsOther = navD - base - split;
      }
    } else if (D !== prevClose) stale = true;
    /* The parts add up to today less `other`; on a trading day the hedge's move is in `other` (a day off's split
       already leaves the hedge there, since its rows are not in the parts). */
    if (tradingToday) partsOther += hedgeMove;
    const sum = (from: string, f: string) => acctDays
      .filter((d) => String(d.report_date) >= from && String(d.report_date) <= D)
      .reduce((s, d) => s + Number(d[f] ?? 0), 0);
    const monthStart = today.slice(0, 8) + '01';
    const realizedSince = (from: string) => r2(realized.filter((e) => e.d >= from && e.d <= today)
      .reduce((s, e) => s + e.amt, 0));
    /* UNREALIZED, glossary: open positions only, paper only. Bought legs at
       mark against their average cost; sold legs at minus their mark (the
       premium on an open short is NOT in it, it is PREMIUM_UNREALIZED);
       shares at spot against IBKR's cost basis. */
    let unrealized = 0, tvSold = 0, premiumOpen = 0, unrealClose = 0;
    for (const l of legs) {
      const m = l.mark ?? 0, mc = l.mark_close !== undefined ? (l.mark_close ?? 0) : m;
      unrealized += l.side === 'bought' ? (m - l.avg) * l.n * 100 : -m * l.n * 100;
      unrealClose += l.side === 'bought' ? (mc - l.avg) * l.n * 100 : -mc * l.n * 100;
      if (l.side === 'sold') premiumOpen += l.avg * l.n * 100;
      if (l.side === 'sold') {
        const S = spotOf.get(l.ticker) ?? l.underlying ?? 0;
        const intrinsic = l.type === 'call' ? Math.max(0, S - l.strike) : Math.max(0, l.strike - S);
        tvSold += Math.max(0, m - intrinsic) * l.n * 100;
      }
    }
    for (const p of [...posD, ...hedgeD]) {
      if (p.asset_category !== 'STK') continue;
      const spot = spotOf.get(String(p.symbol).toUpperCase()) ?? Number(p.mark_price);
      unrealized += Number(p.position) * spot - Number(p.cost_basis_money ?? 0);
      unrealClose += Number(p.position) * (spotClose.get(String(p.symbol).toUpperCase()) ?? Number(p.mark_price))
        - Number(p.cost_basis_money ?? 0);
    }
    account = {
      ok: true,
      value: r2(value),
      today: { amount: r2(value - base), pct: base ? r2((value - base) / Math.abs(base) * 100) : null, vs: baseDate,
               stale_anchor: stale },
      market_value: r2(mvNow),
      cash: r2(Number(anchor.cash) + cashIn),
      /* Block 02 (handoff 19): Market value is renamed Margin, account value
         plus net borrowed across both accounts (Nik, 13 Oct 2026). */
      margin: r2(value + Math.max(0, -(Number(anchor.cash) + cashIn))),
      /* Both accounts, net (Nik: never one account alone). Commission and
         interest in IBKR's sign: negative is a cost. */
      /* Nik, 12 Oct 2026: Realized = the glossary's REALIZED for the period;
         Unrealized = paper P&L now (the same in both periods); Time value =
         what is left in the options he sold. */
      unrealized: r2(unrealized),
      /* Before or after the session, with any name estimated (prices_est): the same at the real closing marks,
         for what is saved (a report keeps the close, never an estimate). */
      unrealized_close: r2(unrealClose),
      estimated: pricesEst != null,
      /* OPEN P&L (Nik, 17 Nov 2026, replaces Unrealized in Home's stat row, phone and web): what the open
         positions are up or down since they were opened, the premium of an open sale included. Unrealized
         counted a sale just made as a loss of its whole mark (book N: -$26K on the day it sold $28K of puts). */
      open_pl: r2(unrealized + premiumOpen),
      time_value_sold: r2(tvSold),
      month: { from: monthStart, realized: realizedSince(monthStart),
        commission: r2(sum(monthStart, 'commissions') + commToday),
        interest: r2(sum(monthStart, 'interest_accrued')) },
      book: { from: BOOK_START, realized: realizedSince(BOOK_START),
        commission: r2(sum(BOOK_START, 'commissions') + commToday),
        interest: r2(sum(BOOK_START, 'interest_accrued')) },
      ibkr_close: { date: D, value: r2(navD), accounts: Number(anchor.accounts) },
      fills_since_close: nFills, unpriced_positions: unpriced,
    };
    /* Your book, what is held now: shares from IBKR's last positions, legs from the ledger (today's fills in). */
    for (const p of posD) {
      if (p.asset_category !== 'STK' || !(Number(p.position) > 0)) continue;
      const t = posTicker(p), q = Number(p.position), px = spotOf.get(t) ?? Number(p.mark_price), cost = Number(p.cost_basis_money ?? 0);
      const x = partOf(t, 'sh');
      x.value += q * px; x.abase += cost; x.all += q * px - cost; x.held = true; x.nl += 1;
      const y = legOf(t, 'sh', null, null);
      y.n += q; y.value += q * px; y.base += cost; y.all += q * px - cost;
    }
    /* Shares bought or sold after that report (IWM's 100 bought 24 Nov were in no part): the lots at their cost, a sale
       taking its share of the value and cost off, until IBKR's next daily report holds them. */
    {
      const D0 = String(anchor.report_date);
      for (const l of lots) {
        if (!(String(l.acquired_date) > D0)) continue;
        const t = String(l.ticker).toUpperCase(), q = Number(l.qty_original ?? 0), c = Number(l.cost_per_share ?? 0);
        if (!(q > 0) || !(c > 0)) continue;
        const px = spotOf.get(t) ?? c, x = partOf(t, 'sh'), y = legOf(t, 'sh', null, null);
        if (!x.held) x.nl += 1;
        x.value += q * px; x.abase += q * c; x.all += q * (px - c); x.held = true;
        y.n += q; y.value += q * px; y.base += q * c; y.all += q * (px - c);
      }
      for (const sl of sells) {
        if (!(String(sl.trade_date) > D0)) continue;
        const t = String(sl.ticker).toUpperCase(), q = Math.abs(Number(sl.quantity ?? 0)), y = legOf(t, 'sh', null, null);
        if (!(q > 0) || !(y.n > 0)) continue;
        const left = Math.max(0, 1 - q / y.n), x = partOf(t, 'sh');
        for (const o of [x, y] as Row[]) for (const f of ['value', 'all', 'abase', 'base']) if (f in o) o[f] *= left;
        y.n *= left;
        if (y.n < 0.5) { x.held = false; x.nl = Math.max(0, x.nl - 1); }
      }
    }
    for (const l of legs) {
      const n100 = l.n * 100, mark = l.mark ?? l.avg;
      const pk: PKey = l.side === 'sold' ? (l.type === 'call' ? 'sc' : 'sp') : (l.type === 'call' ? 'hc' : 'ip');
      const x = partOf(l.ticker, pk);
      const y = legOf(l.ticker, pk, l.strike, l.expiry);
      y.n += l.n;
      if (l.side === 'sold') { y.value += l.avg * n100; y.base += l.avg * n100; y.all += (l.avg - mark) * n100; }
      else { y.value += mark * n100; y.base += l.avg * n100; y.all += (mark - l.avg) * n100; }
      /* The time value in the leg, sold or bought (Your book shows it on every option leg, Nik 24 Nov 2026). */
      const S = spotOf.get(l.ticker) ?? l.underlying ?? 0;
      x.tv += Math.max(0, mark - Math.max(0, l.type === 'call' ? S - l.strike : l.strike - S)) * n100;
      if (l.side === 'sold') { x.value += l.avg * n100; x.abase += l.avg * n100; x.all += (l.avg - mark) * n100; }
      else { x.value += mark * n100; x.abase += l.avg * n100; x.all += (mark - l.avg) * n100; }
      x.held = true; x.nl += 1;
    }
    for (const [, m] of partsBy) for (const [k, x] of m) x.tbase = k === 'sc' || k === 'sp' ? x.value : x.value - x.today;
  }
  const PKEYS: PKey[] = ['sh', 'hc', 'ip', 'sc', 'sp'];
  const partsOut = (m: Map<PKey, Part> | undefined) => {
    const o: Record<string, Row> = {};
    for (const k of PKEYS) {
      const x = m?.get(k);
      /* A part shows when it is held, or when it moved today (closed out today: its today still counts). */
      if (!x || (!x.held && Math.abs(x.today) < 0.5)) continue;
      o[k] = { value: r2(x.value), today: r2(x.today), tbase: r2(x.tbase), all: r2(x.all), abase: r2(x.abase), held: x.held,
               nl: x.nl, ...(k !== 'sh' ? { tv: r2(x.tv) } : {}) };
    }
    return o;
  };
  const wholeParts = new Map<PKey, Part>();
  for (const [, m] of partsBy) for (const [k, x] of m) {
    const w = wholeParts.get(k) ?? wholeParts.set(k, { value: 0, today: 0, tbase: 0, all: 0, abase: 0, held: false, tv: 0, nl: 0 }).get(k)!;
    w.value += x.value; w.today += x.today; w.tbase += x.tbase; w.all += x.all; w.abase += x.abase; w.held ||= x.held; w.tv += x.tv; w.nl += x.nl;
  }
  const bookParts: Row | null = anchor ? {
    book: partsOut(wholeParts),
    names: Object.fromEntries([...partsBy.keys()].sort().map((t) => [t, partsOut(partsBy.get(t))])
      .filter(([, o]) => Object.keys(o as Row).length)),
    /* Home's today; the parts add up to it, less `other` (a day off's interest and fees). */
    today: account.today?.amount ?? null, other: r2(partsOther), vs: account.today?.vs ?? null,
  } : null;

  step('account');
  // ── Market: Today row, overnight, watchlist ──
  const mk = (s: string) => market.find((m) => m.symbol === s);
  const closeSeries = (t: string) => closes.filter((c) => c.ticker === t).map((c) => ({ d: String(c.date), c: Number(c.close_price) }));
  /* % moves for the shared range filter: today, then the close 5/10/15/20
     sessions back (Portfolio and Watchlist, block 10). */
  const ranges = (t: string, price: number | null, dayPct: number | null) => {
    const s = closeSeries(t).filter((x) => x.d < today);
    const back = (n: number) => (s.length >= n ? s[s.length - n].c : null);
    const pct = (b: number | null) => (price != null && b ? r2((price / b - 1) * 100) : null);
    return { d: dayPct != null ? r2(dayPct) : pct(back(1)), w1: pct(back(5)), w2: pct(back(10)), w3: pct(back(15)), w4: pct(back(20)) };
  };
  const tape = (m: Row | undefined) => m && ({
    symbol: m.symbol, label: m.label, state: m.market_state, price: num(m.price), prev_close: num(m.prev_close),
    change_pct: num(m.regular_change_pct), change: num(m.regular_change),
    pre: num(m.pre_price), pre_pct: num(m.pre_change_pct), post: num(m.post_price), post_pct: num(m.post_change_pct),
    /* The last regular close: before the open it is the 16:00 close the
       morning's moves run from (prev_close is then the day before). */
    regular: num(m.regular_price), regular_at: m.regular_time ?? null,
    at: m.captured_at,
  });
  const indices = ['SPY', 'QQQ', 'IWM', '^VIX'].map((s) => tape(mk(s))).filter(Boolean);
  const overnight = ['^N225', '^GDAXI', '^NSEI', '000001.SS'].map((s) => tape(mk(s))).filter(Boolean);
  /* Futures for the cards from 18:00 to the 9:30 open (handoff 24, block 09; from 18:00 since Nik, 25 Oct
     2026): each card's 16:00 close times (future now / its 16:00 price). The base is the future's 16:00
     price on the SAME day as the card's last regular close, so an evening runs from today's close and a
     morning from yesterday's (it used to take the last one before today, wrong after the close). The app
     judges staleness from `at` (Yahoo runs ~10 min behind; Nik allows 20). VIX has no future here. */
  const nyDay = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  const futures = [['SPY', 'ES=F', 'ES'], ['QQQ', 'NQ=F', 'NQ'], ['IWM', 'RTY=F', 'RTY']].map(([card, sym, pill]) => {
    const m = mk(sym), closeDay = mk(card)?.regular_time ? nyDay(String(mk(card)!.regular_time)) : null;
    const b = closes.filter((c) => c.ticker === sym && (closeDay ? String(c.date) === closeDay : String(c.date) < today))
      .sort((x, y) => String(y.date).localeCompare(String(x.date)))[0];
    return { card, symbol: sym, pill, price: num(m?.price), at: m?.regular_time ?? null,
             base: b ? Number(b.close_price) : null, base_date: b ? String(b.date) : null };
  });
  const watchlist = WATCH.map((s) => {
    const m = mk(s); if (!m) return null;
    return { ticker: s, price: num(m.regular_price), ranges: ranges(s, num(m.regular_price), num(m.regular_change_pct)) };
  }).filter(Boolean);

  // ── Portfolio: exposure per name, moves per range ──
  const sharesNow = new Map<string, number>();
  const shareCost = new Map<string, number>();
  if (anchor) {
    const posD = posAll.filter((p) => String(p.report_date) === String(anchor.report_date) && p.asset_category === 'STK');
    for (const p of posD) {
      const t = String(p.symbol).toUpperCase();
      sharesNow.set(t, (sharesNow.get(t) ?? 0) + Number(p.position));
      shareCost.set(t, (shareCost.get(t) ?? 0) + Number(p.cost_basis_money ?? 0));
    }
  }
  const names = [...new Set([...book, ...sharesNow.keys()])].sort();
  /* ── SHARE AVERAGE (handoff 2026-11-18, round 157a; Nik's rule of 15 Nov 2026, docs/SHARE_AVERAGE_CARD_DESIGN_BRIEF.md)
     Per name holding shares: new average = (shares × average paid − options result) ÷ shares, options result = every
     close of a call or put on the ticker after the book's start, sold or bought, a profit lowering it. Four steps a
     share (calls sold, puts sold, calls bought, puts bought) at the Friday before this week (s1) and now (s2): up is a
     loss. The week's closes for the chart.
     On the weekend Home (doc.ts) and in Search; never on Positions. ── */
  const shareAvg: Row[] = [];
  {
    const wdT = new Date(today + 'T12:00:00Z').getUTCDay();
    const mon = addDays(today, wdT === 0 ? -6 : wdT === 6 ? -5 : 1 - wdT);   // this week's Monday (the week just ended on a weekend)
    const F0 = addDays(mon, -3);
    /* ⚠ EVERY CALL AND PUT, SOLD OR BOUGHT (Nik, 1 Dec 2026: "yes count bought calls and puts too"; his goal is that
       every option lowers the NVDA and SpaceX average). Replaces the 24 Nov "premium kept only" rule. Closed legs only,
       as before: a bought call or put counts when it is sold, expires or is exercised, a sold one when it closes. Shares
       sold still do not move it. The same number as the Income tab's "avg $" (income.ts, `bought`). */
    const KIND = ['calls sold', 'puts sold', 'calls bought', 'puts bought'];
    const r4 = (v: number) => Math.round(v * 10000) / 10000;
    for (const [t, sh] of [...sharesNow].sort((a, b) => a[0].localeCompare(b[0]))) {
      if (!(sh > 0)) continue;
      const paid = (shareCost.get(t) ?? 0) / sh;
      if (!(paid > 0)) continue;
      const evs = realized.filter((e) => e.ticker === t && e.d > BOOK_START && e.d <= today);
      const steps = (to: string) => KIND.map((k) => r4(-evs.filter((e) => e.kind === k && e.d <= to).reduce((a, e) => a + e.amt, 0) / sh));
      const s1 = steps(F0), s2 = steps(today), sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
      const w = [r4(paid + sum(s1)), r4(paid + sum(s2))];
      const px = spotOf.get(t) ?? 0;
      const cl = closes.filter((c) => c.ticker === t && String(c.date) >= F0 && String(c.date) <= today)
        .map((c) => ({ d: String(c.date), v: Number(c.close_price) })).filter((c) => c.v > 0);
      if (px > 0 && (!cl.length || cl[cl.length - 1].d < today) && isTrading(today)) cl.push({ d: today, v: px });
      else if (px > 0 && cl.length && cl[cl.length - 1].d === today) cl[cl.length - 1].v = px;
      shareAvg.push({ t, name: companyOf(t), sh, paid: r4(paid), px: r2(px), days: cl.map((c) => c.d), cl: cl.map((c) => r2(c.v)),
        s1, s2, w, wk: r4(w[1] - w[0]), from: F0 });
    }
  }
  const portfolio = names.map((t) => {
    const ls = legs.filter((l) => l.ticker === t);
    const spot = spotOf.get(t) ?? ls.find((l) => l.underlying)?.underlying ?? null;
    const shareValue = (sharesNow.get(t) ?? 0) * (spot ?? 0);
    const optValue = ls.reduce((s, l) => s + (l.side === 'sold' ? -1 : 1) * (l.mark ?? 0) * l.n * 100, 0);
    const q = quotes.find((x) => String(x.ticker).toUpperCase() === t);
    return { ticker: t, spot, exposure: r2(shareValue + optValue), share_value: r2(shareValue), option_value: r2(optValue),
             ranges: ranges(t, spot, num(q?.day_change_pct)) };
  });

  step('market+portfolio');
  // ── Risk: Theta and Delta now (history comes from the daily roll-up) ──
  const tick = new Map<string, { collect: number; lose: number; longD: number; soldD: number; hedgeD: number;
    scD: number; spD: number; shares: number }>();
  let thShort = 0, thLong = 0, dLong = 0, dSold = 0, dHedge = 0, dSC = 0, dSP = 0, shLong = 0;
  for (const l of legs) {
    const e = tick.get(l.ticker) ?? { collect: 0, lose: 0, longD: 0, soldD: 0, hedgeD: 0, scD: 0, spD: 0, shares: 0 };
    const th = Math.abs(l.theta ?? 0) * l.n * 100;
    if (l.side === 'sold') { thShort += th; e.collect += th; } else { thLong += th; e.lose += th; }
    /* Delta (Nik, 16 Oct 2026): short = everything sold, calls and puts, as
       sizes added; long = every call bought (LEAPs and the upside calls); the
       hedge puts bought are their own number. (Was calls only, 12 Oct.) */
    if (isLeap(l)) { shLong += l.n * 100; e.shares += l.n * 100; }
    /* Judged on next week (Nik, 16 Oct 2026): a leg expiring today is left
       out, so a Friday's expiring calls never read as "buy back". */
    if (l.delta != null && l.expiry > today) {
      const d = Math.abs(l.delta) * l.n * 100;
      if (l.side === 'sold') {
        dSold += d; e.soldD += d;
        if (l.type === 'call') { dSC += d; e.scD += d; } else { dSP += d; e.spD += d; }
      }
      else if (l.type === 'call') { dLong += d; e.longD += d; }
      else { dHedge += d; e.hedgeD += d; }
    }
    tick.set(l.ticker, e);
  }
  const risk = {
    theta: { short: r2(thShort), long: r2(thLong), ratio_now: thLong > 0 ? r2(thShort / thLong) : null,
      by: [...tick].map(([t, e]) => ({ ticker: t, collect: r2(e.collect), lose: r2(e.lose), net: r2(e.collect - e.lose) }))
        .sort((a, b) => Math.abs(b.net) - Math.abs(a.net)) },
    /* NET DELTA LEFT (Nik, 16 Oct 2026): calls bought - calls sold + puts sold
       - hedge puts, as a % of the shares the LEAPs control; the band is one
       for every name: under 15 red, 15-20 amber, 20-30 on target, over 30
       room to sell. Same base as the Planner's 20% cushion. */
    delta: { sold: Math.round(dSold), long: Math.round(dLong), hedge: Math.round(dHedge),
      sold_calls: Math.round(dSC), sold_puts: Math.round(dSP), net: Math.round(dLong - dSC + dSP - dHedge), shares: shLong,
      pct_now: shLong > 0 ? r2((dLong - dSC + dSP - dHedge) / shLong * 100) : null,
      ratio_now: dLong > 0 ? r2(dSold / dLong * 100) : null,
      by: [...tick].filter(([, e]) => e.longD > 0)
        .map(([t, e]) => {
          const net = e.longD - e.scD + e.spD - e.hedgeD, pct = e.shares > 0 ? net / e.shares * 100 : 0;
          /* The tag: Sell over 30, Fine 20-30, Watch 15-20, Buy back under 15;
             10 points higher the week the name reports (Nik, 16 Oct 2026). */
          const earnWeek = earn.some((x) => String(x.ticker).toUpperCase() === t
            && String(x.report_date) >= today && String(x.report_date) <= addDays(today, 7));
          const up = earnWeek ? DELTA_EARN_BUMP : 0;
          const tag = pct < 15 + up ? 'buy_back' : pct < 20 + up ? 'watch' : pct <= 30 + up ? 'fine' : 'sell';
          /* The alert (handoff 25, block 16): red when net short, orange under
             20% (30% the week it reports); nothing else is coloured. */
          const alert = pct < 0 ? 'red' : pct < 20 + up ? 'orange' : null;
          return { ticker: t, sold: Math.round(e.soldD), long: Math.round(e.longD), hedge: Math.round(e.hedgeD),
                   sold_calls: Math.round(e.scD), sold_puts: Math.round(e.spD), net: Math.round(net), shares: e.shares,
                   pct: r2(pct), tag, alert, earnings_week: earnWeek };
        })
        .sort((a, b) => b.pct - a.pct) },
  };

  step('risk');
  // ════════════════════════════════════════════════════════════════════════
  // THE CARDS' HISTORY: one point per trading day, from leg_marks_daily.
  // ════════════════════════════════════════════════════════════════════════
  const days: string[] = [];
  for (let d = winStart; d < today; d = addDays(d, 1)) if (isTrading(d)) days.push(d);
  const markDay = new Map<string, Map<string, Row>>();      // day -> trade id -> row
  for (const r of lmd) {
    const d = String(r.day);
    (markDay.get(d) ?? markDay.set(d, new Map()).get(d)!).set(String(r.option_trade_id), r);
  }
  const closeOn = (t: string, d: string): number | null => {
    let best: number | null = null;
    for (const c of closes) if (c.ticker === t && String(c.date) <= d) best = Number(c.close_price);
    return best;
  };
  type DayLeg = { key: string; ticker: string; type: string; short: boolean; strike: number; expiry: string; n: number; ids: string[] };
  /** The book as it stood at the close of `d`: pooled per contract. */
  const legsAt = (d: string): DayLeg[] => {
    const out: DayLeg[] = [];
    for (const [k, rows] of groups) {
      const f = rows[0];
      if (String(f.expiry) < d) continue;
      let n = 0; const ids: string[] = [];
      for (const t of rows) {
        if (String(t.trade_date) > d) continue;
        if (t.action === 'open') { n += Number(t.contracts); ids.push(String(t.id)); } else n -= Number(t.contracts);
      }
      if (n > 0.0001) out.push({ key: k, ticker: String(f.ticker).toUpperCase(), type: f.option_type,
        short: f.direction === 'short', strike: Number(f.strike), expiry: String(f.expiry), n, ids });
    }
    return out;
  };
  /* A leg's greeks on `d`: that day's last capture, else the latest before. */
  const greekOn = (ids: string[], d: string): Row | null => {
    for (let back = 0; back < 6; back++) {
      const m = markDay.get(addDays(d, -back)); if (!m) continue;
      for (const id of ids) { const r = m.get(id); if (r) return r; }
    }
    return null;
  };
  type Point = { d: string; thS: number; thL: number; dS: number; dL: number; dH: number; dSC: number; dSP: number; sh: number;
                 longMV: number; shortMV: number;
                 thLongBy: Record<string, number>;
                 /** Home's Theta card (handoff 2026-12-07 §1.2): the decay a day from this close on, legs that outlive the
                     day only (an expiring leg's last theta is noise), each leg's day at most what it is worth. */
                 thSf: number; thLf: number };
  const pointOf = (d: string, live: boolean): Point => {
    const p: Point = { d, thS: 0, thL: 0, dS: 0, dL: 0, dH: 0, dSC: 0, dSP: 0, sh: 0, longMV: 0, shortMV: 0, thLongBy: {}, thSf: 0, thLf: 0 };
    const ls = live
      ? legs.map((l) => ({ ticker: l.ticker, type: l.type, short: l.side === 'sold', n: l.n, expiry: l.expiry,
          g: { theta: l.theta, delta: l.delta, mark: l.mark } as Row, key: `${l.ticker}|${l.type}|${l.strike}|${l.expiry}` }))
      : legsAt(d).map((l) => ({ ticker: l.ticker, type: l.type, short: l.short, n: l.n, expiry: l.expiry, g: greekOn(l.ids, d) ?? {},
          key: `${l.ticker}|${l.type}|${l.strike}|${l.expiry}` }));
    for (const l of ls) {
      const th = Math.abs(Number(l.g.theta ?? 0)) * l.n * 100;
      const mv = Number(l.g.mark ?? 0) * l.n * 100;
      if (l.short) { p.thS += th; p.shortMV += mv; } else {
        p.thL += th; p.longMV += mv; p.thLongBy[l.key] = (p.thLongBy[l.key] ?? 0) + th;
      }
      if (l.expiry > d) {
        const mk = Number(l.g.mark ?? NaN), thf = Number.isFinite(mk) && mk >= 0 ? Math.min(th, mk * l.n * 100) : th;
        if (l.short) p.thSf += thf; else p.thLf += thf;
      }
      if (!l.short && l.type === 'call' && !upKeys.has(l.key)) p.sh += l.n * 100;
      if (l.g.delta != null && l.expiry > d) {     // same split and basis as the live card above
        const dl = Math.abs(Number(l.g.delta)) * l.n * 100;
        if (l.short) { p.dS += dl; if (l.type === 'call') p.dSC += dl; else p.dSP += dl; }
        else if (l.type === 'call') p.dL += dl; else p.dH += dl;
      }
    }
    return p;
  };
  const series = days.map((d) => pointOf(d, false));
  /* ⚠ IBKR'S CLOSING VALUES WIN FOR THE VALUE SIDE. Our end-of-day option
     mids put single days of Sold vs Bought thousands off IBKR's (1 Oct: -6.1K
     against IBKR's -1.4K); IBKR's daily statement carries every position's
     closing value, so a day it covers takes those. Greeks have no IBKR twin. */
  const ibkrMV = new Map<string, { long: number; short: number }>();
  for (const r of posAll.filter((x) => String(x.report_date) >= winStart && x.asset_category === 'OPT')) {
    const d = String(r.report_date), e = ibkrMV.get(d) ?? { long: 0, short: 0 };
    if (Number(r.position) > 0) e.long += Number(r.position_value); else e.short -= Number(r.position_value);
    ibkrMV.set(d, e);
  }
  for (const p of series) {
    const e = ibkrMV.get(p.d);
    if (e) { p.longMV = e.long; p.shortMV = e.short; }
  }
  const livePoint = isTrading(today) ? pointOf(today, true) : null;
  const all = livePoint ? [...series, livePoint] : series;
  /* The 2-week average: the mean of the last ten daily ratios (block 15: it
     smooths the Monday-to-Friday sawtooth so only the trend shows). */
  const avg10 = (arr: (number | null)[], i: number) => {
    const xs = arr.slice(Math.max(0, i - 9), i + 1).filter((x): x is number => x != null && isFinite(x));
    return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
  };
  const thetaDaily = all.map((p) => (p.thL > 0 ? p.thS / p.thL : null));
  const deltaDaily = all.map((p) => (p.dL > 0 ? p.dS / p.dL * 100 : null));
  const trendOf = (arr: (number | null)[]) => {
    const now = arr.at(-1), then = arr.length > 5 ? arr[arr.length - 6] : null;
    if (now == null || then == null || then === 0) return 'steady';
    const ch = (now - then) / Math.abs(then);
    return ch < -0.05 ? 'downslope' : ch > 0.05 ? 'climbing' : 'steady';
  };
  const theta2w = all.map((_, i) => avg10(thetaDaily, i));
  const delta2w = all.map((_, i) => avg10(deltaDaily, i));
  const peakAt = theta2w.reduce<number>((b, v, i) => (v != null && (b < 0 || v > (theta2w[b] ?? -1)) ? i : b), -1);
  const history = {
    from: winStart, live_today: !!livePoint,
    days: all.map((p) => p.d),
    theta: { daily: thetaDaily.map((x) => (x == null ? null : r2(x))), avg2w: theta2w.map((x) => (x == null ? null : r2(x))),
      now: theta2w.at(-1) == null ? null : r2(theta2w.at(-1)!), trend: trendOf(theta2w),
      peak: peakAt >= 0 ? { d: all[peakAt].d, v: r2(theta2w[peakAt]!), at_right_edge: peakAt >= all.length * 0.9 } : null,
      short: all.map((p) => Math.round(p.thS)), long: all.map((p) => Math.round(p.thL)) },
    delta: { daily: deltaDaily.map((x) => (x == null ? null : Math.round(x))), avg2w: delta2w.map((x) => (x == null ? null : Math.round(x))),
      now: delta2w.at(-1) == null ? null : Math.round(delta2w.at(-1)!), trend: trendOf(delta2w),
      sold: all.map((p) => Math.round(p.dS)), long: all.map((p) => Math.round(p.dL)), hedge: all.map((p) => Math.round(p.dH)),
      /* Net delta left, % of LEAP shares, each day as it was (no averaging:
         the cushion is a now number). */
      net_pct: all.map((p) => (p.sh > 0 ? r2((p.dL - p.dSC + p.dSP - p.dH) / p.sh * 100) : null)),
      net: all.map((p) => Math.round(p.dL - p.dSC + p.dSP - p.dH)), shares: all.map((p) => p.sh) },
  };

  step('history');
  // ── Payback (block 18): what the LEAPs cost, split, and how it comes back ──
  const leapLots: { ticker: string; k: number; d: string; n: number; tv: number; intr: number }[] = [];
  for (const l of legs.filter(isLeap)) {
    const rows = groups.get(`${l.ticker}|call|long|${l.strike}|${l.expiry}`) ?? [];
    for (const t of rows.filter((r) => r.action === 'open').sort((a, b) => String(a.trade_date).localeCompare(String(b.trade_date)))) {
      const d = String(t.trade_date);
      const S = Number(markDay.get(d)?.get(String(t.id))?.underlying ?? NaN) || closeOn(l.ticker, d) || 0;
      const intr = Math.max(0, S - l.strike), prem = Number(t.premium);
      leapLots.push({ ticker: l.ticker, k: l.strike, d, n: Number(t.contracts), intr, tv: Math.max(0, prem - intr) });
    }
  }
  /* Only what is still held: a LEAP sold leaves both targets (block 18). A
     lot's share of a partly-sold leg is scaled to what remains. */
  for (const l of legs.filter(isLeap)) {
    const mine = leapLots.filter((x) => x.ticker === l.ticker && x.k === l.strike);
    const bought = mine.reduce((s, x) => s + x.n, 0);
    if (bought > l.n) { const f = l.n / bought; for (const x of mine) x.n *= f; }
  }
  const premiumBy = (t: string, from: string, to: string) => realized
    .filter((e) => e.ticker === t && (e.kind === 'calls sold' || e.kind === 'puts sold') && e.d >= from && e.d <= to)
    .reduce((s, e) => s + e.amt, 0);
  const paybackOn = (d: string, live: boolean) => {
    let tvT = 0, inT = 0, inPaid = 0;
    const firstBy = new Map<string, string>();
    for (const x of leapLots) {
      if (x.d > d) continue;
      tvT += x.tv * x.n * 100; inT += x.intr * x.n * 100;
      const S = live ? (spotOf.get(x.ticker) ?? closeOn(x.ticker, d) ?? 0) : (closeOn(x.ticker, d) ?? 0);
      inPaid += (Math.max(0, S - x.k) - x.intr) * x.n * 100;
      if (!firstBy.has(x.ticker) || x.d < firstBy.get(x.ticker)!) firstBy.set(x.ticker, x.d);
    }
    let tvPaid = 0;
    for (const [t, from] of firstBy) tvPaid += premiumBy(t, from, d);
    /* Combined Payback (Nik, 13 Oct 2026): everything made since the first LEAP,
       sold premium, puts and calls bought, shares, any close, book-wide; the card
       adds the intrinsic change and sets it against the whole LEAP cost. */
    const first = [...firstBy.values()].sort()[0];
    const allReal = first ? realized.filter((e) => e.d >= first && e.d <= d).reduce((s, e) => s + e.amt, 0) : 0;
    const held = first ? heldFlows.filter((e) => e.d >= first && e.d <= d).reduce((s, e) => s + e.amt, 0) : 0;
    return { d, tvT: Math.round(tvT), inT: Math.round(inT), tvPaid: Math.round(tvPaid), inPaid: Math.round(inPaid),
      allReal: Math.round(allReal), held: Math.round(held) };
  };
  const firstLeap = leapLots.map((x) => x.d).sort()[0] ?? null;
  const payDays = firstLeap ? [...days.filter((d) => d >= firstLeap)] : [];
  const paySeries = payDays.map((d) => paybackOn(d, false));
  if (firstLeap && isTrading(today)) paySeries.push(paybackOn(today, true));
  const paceOf = (f: 'tvPaid' | 'inPaid' | 'all' | 'made') => {
    if (paySeries.length < 2) return null;
    const v = (p: typeof paySeries[number]) => f === 'all' ? p.allReal + p.inPaid : f === 'made' ? p.allReal + p.held : p[f];
    const now = paySeries.at(-1)!, i0 = Math.max(0, paySeries.length - 1 - 25);
    const weeks = Math.max(1, (paySeries.length - 1 - i0) / 5);
    return Math.round((v(now) - v(paySeries[i0])) / weeks);
  };
  const payback = paySeries.length ? {
    // 0, not null, on a book's first LEAP day (one point, no pace yet): phones up to 3.0 (26) read these two as
    // numbers and the whole Home failed to load (book N, 16 Nov 2026: "Can't reach Sunny").
    now: paySeries.at(-1), pace_tv: paceOf('tvPaid') ?? 0, pace_intr: paceOf('inPaid') ?? 0, pace_all: paceOf('all'),
    pace_made: paceOf('made'),
    series: paySeries.map((p) => [p.d, p.tvT, p.tvPaid, p.inT, p.inPaid, p.allReal, p.held]),
    new_leap_days: [...new Set(leapLots.map((x) => x.d))].sort(),
  } : null;

  /* ── One base and the hedges (handoff 32, Nik's rule 10, 25 Oct 2026) ──
     THE BASE: what the LEAPs held now cost, contracts held at that date times their average buy price (IBKR's
     average cost, commissions out). Yield's week and Payback read this one function.
     HEDGES: every long put, and every long call that is not a LEAP (one held now as the call rule's upside set
     says; a closed one is a LEAP when it ran more than 270 days from its first buy), from the book start. Each
     lot's cost is spread straight from its buy to its expiry; a lot sold early books what was not yet spread less
     what the sale brought, so over its life a hedge charges exactly what it lost (FIFO lots). */
  const dayN = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;
  const leapsCostAsOf = (end: string) => {
    let s = 0;
    for (const l of legs.filter(isLeap)) {
      let q = 0, c = 0;
      const fills = [...(groups.get(`${l.ticker}|call|long|${l.strike}|${l.expiry}`) ?? [])]
        .filter((t) => String(t.trade_date) <= end).sort((a, b) => String(a.trade_date).localeCompare(String(b.trade_date)) || (a.action === 'open' ? -1 : 1));
      for (const t of fills) {
        const n = Number(t.contracts);
        if (t.action === 'open') { q += n; c += n * Number(t.premium) * 100; } else if (q > 0) { c -= c / q * n; q -= n; }
      }
      s += Math.max(0, c);
    }
    return s;
  };
  type HSeg = { o: string; e: string; until: string; n: number; p: number };
  const hSegs: HSeg[] = [], hBook: { d: string; amt: number; net: number }[] = [];
  for (const [, rows] of groups) {
    const f0 = rows[0];
    if (f0.direction !== 'long') continue;
    const fills = [...rows].sort((a, b) => String(a.trade_date).localeCompare(String(b.trade_date))
      || String(a.executed_at ?? '').localeCompare(String(b.executed_at ?? '')) || (a.action === 'open' ? -1 : 1));
    const first = fills.find((f) => f.action === 'open');
    if (!first || String(first.trade_date) < BOOK_START) continue;
    const t = String(f0.ticker).toUpperCase(), exp = String(f0.expiry);
    if (f0.option_type === 'call') {
      const held = legs.find((l) => l.ticker === t && l.type === 'call' && l.side === 'bought' && l.strike === Number(f0.strike) && l.expiry === exp);
      if (held ? isLeap(held) : dayN(String(first.trade_date), exp) > 270) continue;
    }
    const q: { o: string; n: number; p: number }[] = [];
    for (const f of fills) {
      const n = Number(f.contracts), px = Number(f.premium) * 100, d = String(f.trade_date);
      if (f.action === 'open') { q.push({ o: d, n, p: px }); continue; }
      let m = n;
      while (m > 1e-9 && q.length) {
        const L = q[0], use = Math.min(m, L.n), D = Math.max(1, dayN(L.o, exp));
        hSegs.push({ o: L.o, e: exp, until: d, n: use, p: L.p });
        hBook.push({ d, amt: use * L.p * Math.max(0, dayN(d, exp)) / D - use * px, net: use * L.p - use * px });
        L.n -= use; m -= use; if (L.n <= 1e-9) q.shift();
      }
    }
    for (const L of q) {
      hSegs.push({ o: L.o, e: exp, until: exp, n: L.n, p: L.p });
      if (exp < today) hBook.push({ d: exp, amt: 0, net: L.n * L.p });     // expired: fully spread, nothing back
    }
  }
  /* The hedge charge in [a, b): the spread over the part of each lot's life inside, plus what early sales booked. */
  const hedgeIn = (a: string, b: string) => hSegs.reduce((s, h) => {
    const lo = a > h.o ? a : h.o, hi = b < h.until ? b : h.until;
    return hi > lo ? s + h.n * h.p * dayN(lo, hi) / Math.max(1, dayN(h.o, h.e)) : s;
  }, 0) + hBook.filter((x) => x.d >= a && x.d < b).reduce((s, x) => s + x.amt, 0);
  /* Spread so far on the lots still held on d (their result is not yet in `realized`). */
  const hedgeOpen = (d: string) => hSegs.filter((h) => h.o <= d && h.until > d)
    .reduce((s, h) => s + h.n * h.p * dayN(h.o, d) / Math.max(1, dayN(h.o, h.e)), 0);
  /* What closed hedges cost net of what they brought back, to d (Payback's "and $X of hedges"). */
  const hedgeClosed = (from: string, d: string) => hBook.filter((x) => x.d >= from && x.d <= d).reduce((s, x) => s + x.net, 0);
  const baseNow = leapsCostAsOf(today);
  if (payback) {
    const first = paySeries[0].d;
    const madeAt = (p: typeof paySeries[number]) => p.allReal + p.held - hedgeOpen(p.d);
    const now = paySeries.at(-1)!, made = madeAt(now);
    const back = paySeries.filter((p) => p.d <= addDays(today, -28)).at(-1) ?? null;
    const wks = Math.max(1, dayN(first, today) / 7);
    let closing = 0;
    for (const [, rows] of groups) {
      if (rows[0].direction !== 'short') continue;
      for (const t of rows) if (t.action === 'close' && String(t.trade_date) >= first && String(t.trade_date) <= today
        && !/IBKR (A|Ex|Ep) lifecycle/.test(String(t.note ?? ''))) closing += Number(t.contracts) * Number(t.premium) * 100;
    }
    Object.assign(payback, {
      /* Handoff 32 (18): made after closing costs and hedges, one base with Yield, a window of two paces. */
      base: Math.round(baseNow), made: Math.round(made), settled: Math.round(made - now.held), open: Math.round(now.held),
      closing: Math.round(closing), hedges: Math.round(hedgeOpen(today) + hedgeClosed(first, today)),
      pace_start: Math.round(made / wks), pace_recent: back ? Math.round((made - madeAt(back)) / 4) : null,
      leaps_value: Math.round(legs.filter(isLeap).reduce((s, l) => s + (l.mark ?? l.avg) * l.n * 100, 0)),
      /* [day, capital in LEAPs, made] */
      series2: paySeries.map((p) => [p.d, Math.round(leapsCostAsOf(p.d)), Math.round(madeAt(p))]),
    });
  }

  // ── Yield (block 17): every short credit, filed under the week it covers ──
  const weekStartOf = (iso: string) => { const d = new Date(iso + 'T12:00:00Z'); const wd = (d.getUTCDay() + 6) % 7; return addDays(iso, -wd); };
  /* Time value at a trade (Yield's third mode, block 17): the premium less
     what was intrinsic at that day's close. */
  const tvOf = (t: Row, call: boolean) => {
    const px = closeOn(String(t.ticker), String(t.trade_date)), k = Number(t.strike), prem = Number(t.premium);
    const intr = px == null ? 0 : call ? Math.max(0, px - k) : Math.max(0, k - px);
    return Math.max(0, prem - intr) * Number(t.contracts) * 100;
  };
  const yieldWeeks = new Map<string, { cs: number; cb: number; ps: number; pb: number; cst: number; cbt: number;
    pst: number; pbt: number; co: number; po: number; month: string }>();
  for (const [, rows] of groups) {
    const f = rows[0];
    if (f.direction !== 'short') continue;
    const firstOpen = rows.filter((r) => r.action === 'open').map((r) => String(r.trade_date)).sort()[0];
    if (!firstOpen || firstOpen < BOOK_START) continue;
    const exp = String(f.expiry), w = weekStartOf(exp);
    const e = yieldWeeks.get(w) ?? { cs: 0, cb: 0, ps: 0, pb: 0, cst: 0, cbt: 0, pst: 0, pbt: 0, co: 0, po: 0, month: exp.slice(0, 7) };
    let nOpen = 0, nClose = 0, cOpen = 0;
    for (const t of rows) {
      const c = Number(t.contracts) * Number(t.premium) * 100, call = f.option_type === 'call', tv = tvOf(t, call);
      if (t.action === 'open') { nOpen += Number(t.contracts); cOpen += c; } else nClose += Number(t.contracts);
      if (call) { if (t.action === 'open') { e.cs += c; e.cst += tv; } else { e.cb += c; e.cbt += tv; } }
      else { if (t.action === 'open') { e.ps += c; e.pst += tv; } else { e.pb += c; e.pbt += tv; } }
    }
    /* Nik 9 Nov: the credit on contracts still open (not yet expired or bought back), at their average sale price,
       so Home's "Sold · kept" can count closed contracts only. */
    const still = exp >= today ? Math.max(0, nOpen - nClose) : 0;
    if (still > 0 && nOpen > 0) { if (f.option_type === 'call') e.co += cOpen * still / nOpen; else e.po += cOpen * still / nOpen; }
    yieldWeeks.set(w, e);
  }
  /* The divisor is what is invested in the long legs still held, as at the
     end of that week: the current app's rule, so both apps agree. */
  const investedAsOf = (end: string) => {
    let s = 0;
    for (const l of legs.filter((x) => x.side === 'bought')) {
      for (const t of groups.get(`${l.ticker}|${l.type}|long|${l.strike}|${l.expiry}`) ?? []) {
        if (String(t.trade_date) > end) continue;
        s += (t.action === 'open' ? 1 : -1) * Number(t.contracts) * Number(t.premium) * 100;
      }
    }
    return s;
  };
  const investedNow = investedAsOf(today);
  const yieldOut = [...yieldWeeks].sort((a, b) => a[0].localeCompare(b[0])).map(([w, e]) => {
    const inv = investedAsOf(addDays(w, 6)) || investedNow;
    return { week: w, fri: addDays(w, 4), month: e.month, calls_sold: Math.round(e.cs), calls_back: Math.round(e.cb),
             puts_sold: Math.round(e.ps), puts_back: Math.round(e.pb), invested: Math.round(inv),
             /* Handoff 32 (17): the LEAPs base at that week's end (today for this week) and the week's hedge charge. */
             leaps: Math.round(addDays(w, 6) >= today ? baseNow : leapsCostAsOf(addDays(w, 6))), hedge: Math.round(hedgeIn(w, addDays(w, 7))),
             calls_sold_tv: Math.round(e.cst), calls_back_tv: Math.round(e.cbt),
             puts_sold_tv: Math.round(e.pst), puts_back_tv: Math.round(e.pbt),
             calls_open: Math.round(e.co), puts_open: Math.round(e.po) };
  });

  /* ── HOME'S YIELD AND THETA CARDS (handoff 2026-12-07 §1; they replace the Sundial today card). Numbers only: each
     app words and draws them (the privacy mask stays the apps'). Never breaks the build.
     A week runs Saturday to Friday and goes by its Monday; on a weekend "this week" is the one ahead.
     Yield: premium kept on the contracts closed that week (bought back, expired or assigned; sold less bought back,
       see below) ÷ what the shares cost at that week's end, plus the cash behind sold IWM puts. This week is what is
       kept so far and `pot`, what it comes to if every leg expiring by Friday expires.
     Theta: the handoff's stand-ins (kept × 1.06 to 1.20, Black-Scholes burn) are replaced by the real thing: each
       close's theta (leg_marks_daily, the same feed as the history above) carried over the calendar days to the next
       close, sold legs earned, bought legs burned. This week is the days gone by plus, from today to Friday, each open
       leg's Black-Scholes value now less at Friday's close (or at expiry) at today's price and IV. ── */
  let yt: Row | null = null;
  try {
    const wdOf = (d: string) => new Date(d + 'T12:00:00Z').getUTCDay();
    const wkOf = (d: string) => { const w = wdOf(d); return w === 6 ? addDays(d, 2) : w === 0 ? addDays(d, 1) : addDays(d, 1 - w); };
    const days9 = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
    const curMon = wkOf(today), curFri = addDays(curMon, 4);
    /* What the shares cost at a day's close: each account's last IBKR statement on or before it. */
    const stk = new Map<string, [string, number][]>();
    for (const r of posAll) {
      if (r.asset_category !== 'STK') continue;
      const a = String(r.account_id), d = String(r.report_date), xs = stk.get(a) ?? stk.set(a, []).get(a)!;
      if (xs.at(-1)?.[0] !== d) xs.push([d, 0]);
      if (Number(r.position) > 0) xs.at(-1)![1] += Number(r.cost_basis_money ?? 0);
    }
    const sharesAt = (d: string) => [...stk.values()].reduce((a, xs) => a + (xs.filter((x) => x[0] <= d).at(-1)?.[1] ?? 0), 0);
    const iwmAt = (d: string) => (d >= today ? legs.map((l) => ({ ticker: l.ticker, short: l.side === 'sold', type: String(l.type), strike: l.strike, n: l.n }))
      : legsAt(d)).filter((l) => l.ticker === 'IWM' && l.short && l.type === 'put').reduce((a, l) => a + l.strike * 100 * l.n, 0);
    /* ⚠ BY THE WEEK A CONTRACT CLOSED (Nik, 9 Dec 2026). Each buy-back, expiry or assignment lands in the week it
       happened, with what it kept: (the average sale price up to then less the buy-back price) × contracts × 100. An
       expiry or an assignment closes at $0, so all its premium is kept (an assignment's loss is on the shares).
       Filing by expiry week put contracts sold and bought back up to two weeks earlier into "last week": Nov 30 to
       Dec 4 read $68,868 (sold $139,653, bought back $70,785, nearly all traded Nov 16 to 27) and -$71,884 the week
       before. By the week closed: $60,317, near IBKR's realized $59,010 (which takes off commissions and books an
       assignment at $0). Only the Home card moved: the Yield series (block 17) and the Overview's pace still file
       by expiry week. */
    const keptWk = new Map<string, number>();
    for (const [, rows] of groups) {
      if (rows[0].direction !== 'short') continue;
      const opens = rows.filter((r) => r.action === 'open');
      const firstOpen = opens.map((r) => String(r.trade_date)).sort()[0];
      if (!firstOpen || firstOpen < BOOK_START) continue;
      for (const t of rows) {
        if (t.action !== 'close') continue;
        const d = String(t.trade_date), upTo = opens.filter((o) => String(o.trade_date) <= d);
        const n = upTo.reduce((a, o) => a + Number(o.contracts), 0);
        if (!(n > 0)) continue;
        const avg = upTo.reduce((a, o) => a + Number(o.contracts) * Number(o.premium), 0) / n, w = wkOf(d);
        keptWk.set(w, (keptWk.get(w) ?? 0) + (avg - Number(t.premium)) * Number(t.contracts) * 100);
      }
    }
    /* The five weeks before this one, from the first with a close (an empty week in between shows 0); a week with
       no shares under it yet (book N's first sales, 13 Nov) has no yield: left out. */
    const firstWk = [...keptWk.keys()].sort()[0];
    const yDone = !firstWk ? [] : [5, 4, 3, 2, 1].map((k) => addDays(curMon, -7 * k)).filter((w) => w >= firstWk)
      .map((w) => ({ mon: w, fri: addDays(w, 4), kept: Math.round(keptWk.get(w) ?? 0), base: Math.round(sharesAt(addDays(w, 4)) + iwmAt(addDays(w, 4))) }))
      .filter((w) => w.base > 0);
    /* This week: kept so far, and `pot`, that plus the premium on every sold leg expiring by Friday if all expire. */
    const keptNow = keptWk.get(curMon) ?? 0;
    const potNow = keptNow + legs.filter((l) => l.side === 'sold' && l.expiry >= today && l.expiry <= curFri).reduce((a, l) => a + l.avg * l.n * 100, 0);
    const iwmNow = iwmAt(today), baseNow9 = Math.round(sharesAt(today) + iwmNow);
    /* Theta: each close's decay a day over the calendar days to the next close (Friday's covers Sat, Sun, Mon). */
    const E = new Map<string, { e: number; b: number; n: number }>();
    for (let i = 0; i < series.length; i++) {
      const p = series[i], nx = i + 1 < series.length ? series[i + 1].d : nextTrading(p.d);
      for (let c = addDays(p.d, 1); c <= nx && c <= today; c = addDays(c, 1)) {
        const w = wkOf(c), x = E.get(w) ?? E.set(w, { e: 0, b: 0, n: 0 }).get(w)!;
        x.e += p.thSf; x.b += p.thLf; x.n++;
      }
    }
    /* A whole week (7 days carried) with both sides, so its multiple means something; a book that holds nothing
       bought shows its earned weeks alone. */
    const holdsLong = legs.some((l) => l.side === 'bought') || [...E.values()].some((x) => x.b > 0);
    const tDone = [...E].filter(([w, x]) => w < curMon && x.n === 7 && x.e > 0 && (x.b > 0 || !holdsLong)).sort((a, b) => a[0].localeCompare(b[0])).slice(-5)
      .map(([w, x]) => ({ mon: w, fri: addDays(w, 4), e: Math.round(x.e), b: Math.round(x.b) }));
    /* From today to Friday: value now less value then, same price and IV (an expiry's value is what is in the money). */
    const valAt = (l: Leg, T: number): number | null => {
      const S = l.underlying, v = l.iv;
      if (!(S && S > 0)) return null;
      if (T <= 0) return Math.max(0, l.type === 'call' ? S - l.strike : l.strike - S);
      if (!(v && v > 0)) return null;
      const c = bsCall(S, l.strike, T, v).price;
      return Math.max(0, l.type === 'call' ? c : c - S + l.strike * Math.exp(-RATE * T));
    };
    let eAhead = 0, bAhead = 0;
    for (const l of legs) {
      const d0 = days9(today, l.expiry), d1 = Math.max(0, days9(curFri, l.expiry));
      if (d0 <= 0 || d0 === d1) continue;
      const v0 = valAt(l, d0 / 365), v1 = valAt(l, d1 / 365);
      const per = v0 != null && v1 != null ? v0 - v1 : Math.min(Math.abs(l.theta ?? 0) * (d0 - d1), l.mark ?? Infinity);
      const dec = Math.max(0, per) * l.n * 100;
      if (l.side === 'sold') eAhead += dec; else bAhead += dec;
    }
    const tSoFar = E.get(curMon) ?? { e: 0, b: 0, n: 0 };
    yt = {
      week: { mon: curMon, fri: curFri },
      yield: { base: baseNow9, iwm: iwmNow > 0, weeks: yDone,
        cur: { kept: Math.round(keptNow), pot: Math.round(potNow), base: baseNow9 } },
      theta: { longs: legs.some((l) => isLeap(l)) ? 'leaps' : legs.some((l) => l.side === 'bought') ? 'hedges' : 'none', weeks: tDone,
        cur: { e: Math.round(tSoFar.e + eAhead), b: Math.round(tSoFar.b + bAhead), e_so_far: Math.round(tSoFar.e), b_so_far: Math.round(tSoFar.b) } },
    };
  } catch (e) { console.warn('sunny-home yt', String((e as Error)?.message ?? e)); }

  // ── Inventory (block 14): the shelf, now and per week covered ──
  const invNow = new Map<string, { cH: number; cS: number; pH: number; pS: number; credit: number }>();
  for (const l of legs) {
    const e = invNow.get(l.ticker) ?? { cH: 0, cS: 0, pH: 0, pS: 0, credit: 0 };
    if (l.type === 'call') { if (l.side === 'bought') { if (isLeap(l)) e.cH += l.n; } else e.cS += l.n; }
    else { if (l.side === 'bought') e.pH += l.n; else e.pS += l.n; }
    if (l.side === 'sold') e.credit += l.avg * l.n * 100;
    invNow.set(l.ticker, e);
  }
  /* A name with a research rule is full at its share of the LEAPs (WRITE_RULES). */
  const invRows = [...invNow].map(([t, e]) => ({ ticker: t, calls_max: coverOf(t, e.cH), calls_sold: e.cS, puts_max: e.pH,
    puts_sold: e.pS, credit_open: Math.round(e.credit) }));
  /* ROLLS (handoff 24, block 14): a short closed and a short opened on the same
     day, same ticker and type, the new expiry later. Rolled = the smaller side,
     per day; it stays in the week it left (a hatched top on that bar) and the
     new contracts count again in their own week. */
  type Roll = { t: string; type: string; from: string; to: string; n: number };
  const rolls: Roll[] = [];
  {
    const day = new Map<string, { closes: Map<string, number>; opens: Map<string, number> }>();
    for (const r of trades) {
      if (r.direction !== 'short') continue;
      const k = `${String(r.ticker).toUpperCase()}|${r.option_type}|${r.trade_date}`;
      const e = day.get(k) ?? { closes: new Map(), opens: new Map() };
      const side = r.action === 'close' ? e.closes : r.action === 'open' ? e.opens : null;
      if (side) side.set(String(r.expiry), (side.get(String(r.expiry)) ?? 0) + Number(r.contracts));
      day.set(k, e);
    }
    for (const [k, e] of day) {
      const [t, type] = k.split('|');
      const opens = [...e.opens].sort((a, b) => a[0].localeCompare(b[0])).map(([x, n]) => ({ x, n }));
      for (const [from, n0] of [...e.closes].sort((a, b) => a[0].localeCompare(b[0]))) {
        let left = n0;
        for (const o of opens) {
          if (left <= 0) break;
          if (o.x <= from || o.n <= 0) continue;
          const n = Math.min(left, o.n);
          rolls.push({ t, type, from, to: o.x, n }); left -= n; o.n -= n;
        }
      }
    }
  }
  const rolledOut = (w: string, type: string) => rolls.filter((r) => r.type === type && weekStartOf(r.from) === w);
  /* The week the shelf is on now: this Friday's, or the coming one at the weekend. */
  const shelfWeek = (() => { const d = new Date(today + 'T12:00:00Z'), wd = d.getUTCDay();
    return weekStartOf(addDays(today, wd === 6 ? 2 : wd === 0 ? 1 : 0)); })();
  /* Per week covered, the most contracts that were ON at once: a roll closes
     one strike and opens another, so counting every sale would put a fully
     covered week over its own max. Fills replay in order, closes first on a
     tie, and the peak of the running count is the week's bar. */
  const invWeeks = [...yieldWeeks.keys()].sort().map((w) => {
    const peak = (type: string) => {
      const fills: Row[] = [];
      for (const [, rows] of groups) {
        const f = rows[0];
        if (f.direction === 'short' && f.option_type === type && weekStartOf(String(f.expiry)) === w) fills.push(...rows);
      }
      fills.sort((a, b) => String(a.trade_date).localeCompare(String(b.trade_date))
        || String(a.executed_at ?? '').localeCompare(String(b.executed_at ?? ''))
        || (a.action === 'close' ? -1 : 1));
      let on = 0, max = 0;
      for (const t of fills) { on += (t.action === 'open' ? 1 : -1) * Number(t.contracts); max = Math.max(max, on); }
      return max;
    };
    const rc = rolledOut(w, 'call'), rp = rolledOut(w, 'put');
    const out = [...rc, ...rp];
    return { week: w, fri: addDays(w, 4), calls: peak('call'), puts: peak('put'),
             calls_rolled: rc.reduce((s, r) => s + r.n, 0), puts_rolled: rp.reduce((s, r) => s + r.n, 0),
             rolled_to: out.length ? out.map((r) => r.to).sort().slice(-1)[0] : null,
             rolled_names: [...new Set(out.map((r) => r.t))].sort() };
  });
  const inventory = {
    calls_max: invRows.reduce((s, r) => s + r.calls_max, 0), calls_sold: invRows.reduce((s, r) => s + r.calls_sold, 0),
    puts_max: invRows.reduce((s, r) => s + r.puts_max, 0), puts_sold: invRows.reduce((s, r) => s + r.puts_sold, 0),
    credit_open: invRows.reduce((s, r) => s + r.credit_open, 0),
    by: invRows.filter((r) => r.calls_max + r.puts_max > 0)
      .map((r) => ({ ...r, rolled: rolls.filter((x) => x.t === r.ticker && weekStartOf(x.from) === shelfWeek).reduce((s, x) => s + x.n, 0) }))
      .sort((a, b) => (a.calls_max ? a.calls_sold / a.calls_max : 1) - (b.calls_max ? b.calls_sold / b.calls_max : 1)),
    weeks: invWeeks,
  };

  // ── Sold vs Bought (block 19): per trading day, so any period adds up ──
  /* Longs: the change in value of everything bought, plus its cash (a buy is
     not a gain, a sale is not a loss). Shorts: REALIZED premium on calls and
     puts sold, on the day it settled. Each side keeps its own bar. */
  const longCash = new Map<string, number>();
  for (const [, rows] of groups) {
    const f = rows[0];
    /* Every bought leg, whenever opened: the value side counts every long
       held, so its cash must too (an Aug put sold on 1 Oct read -$12K). */
    if (f.direction === 'short') continue;
    for (const t of rows) {
      const d = String(t.trade_date);
      const c = t.net_cash != null ? Number(t.net_cash)
        : (t.action === 'open' ? -1 : 1) * Number(t.contracts) * Number(t.premium) * 100;
      longCash.set(d, (longCash.get(d) ?? 0) + c);
    }
  }
  const sbDays = all.map((p, i) => {
    const prev = i > 0 ? all[i - 1].longMV : null;
    const longs = prev == null ? null : p.longMV - prev + (longCash.get(p.d) ?? 0);
    const shorts = realized.filter((e) => e.d === p.d && (e.kind === 'calls sold' || e.kind === 'puts sold'))
      .reduce((s, e) => s + e.amt, 0);
    return [p.d, longs == null ? null : Math.round(longs), Math.round(shorts)];
  });
  const soldVsBought = {
    days: sbDays,
    open_credit: Math.round(legs.filter((l) => l.side === 'sold').reduce((s, l) => s + l.avg * l.n * 100, 0)),
  };

  // ── Performance (block 20): realized by month, name and kind; open by name ──
  const perfMap = new Map<string, number>();
  for (const e of realized) {
    const k = `${e.d.slice(0, 7)}|${e.ticker}|${e.kind}`;
    perfMap.set(k, (perfMap.get(k) ?? 0) + e.amt);
  }
  const unrealBy = new Map<string, number>();
  for (const l of legs) {
    const m = l.mark ?? 0;
    const u = l.side === 'bought' ? (m - l.avg) * l.n * 100 : (l.avg - m) * l.n * 100;
    const kind = `${l.type === 'call' ? 'calls' : 'puts'} ${l.side}`;
    const k = `${l.opened.slice(0, 7)}|${l.ticker}|${kind}`;
    unrealBy.set(k, (unrealBy.get(k) ?? 0) + u);
  }
  /* Shares too (Nik, 12 Nov 2026: "Shares don't show anything"): IBKR's shares at its last report, at today's price,
     less IBKR's cost basis, the Positions numbers. Filed by the month the shares still held were bought (FIFO sells
     the oldest lots first, so what is held is the newest); shares from before the book's start go in its first month,
     as the card clamps them. */
  for (const [t, q] of sharesNow) {
    const spot = spotOf.get(t) ?? 0;
    if (!(q > 0) || !(spot > 0)) continue;
    const U = q * spot - (shareCost.get(t) ?? 0);
    const own = lots.filter((l) => String(l.ticker).toUpperCase() === t)
      .sort((a, b) => String(b.acquired_date).localeCompare(String(a.acquired_date)));
    const byM = new Map<string, number>();
    let left = q;
    for (const l of own) {
      if (left <= 0) break;
      const n = Math.min(left, Number(l.qty_original ?? 0));
      if (n <= 0) continue;
      left -= n;
      const m = String(l.acquired_date).slice(0, 7);
      byM.set(m, (byM.get(m) ?? 0) + n);
    }
    if (left > 0) byM.set(BOOK_START.slice(0, 7), (byM.get(BOOK_START.slice(0, 7)) ?? 0) + left);
    for (const [m, n] of byM) {
      const k = `${m}|${t}|shares`;
      unrealBy.set(k, (unrealBy.get(k) ?? 0) + (U * n) / q);
    }
  }
  const performance = {
    realized: [...perfMap].map(([k, v]) => [...k.split('|'), Math.round(v)]),
    /* Open P&L by the month each leg was opened (Unrealized filter). Here a
       sold leg counts its credit against its mark, as on the Positions card. */
    unrealized: [...unrealBy].map(([k, v]) => [...k.split('|'), Math.round(v)]),
  };

  // ── Allocation (block 21): one holding per company, plus Cash ──
  const holdings = names.map((t) => {
    const ls = legs.filter((l) => l.ticker === t);
    const sh = sharesNow.get(t) ?? 0;
    const spot = spotOf.get(t) ?? 0;
    const now = sh * spot + ls.reduce((s, l) => s + (l.side === 'sold' ? -1 : 1) * (l.mark ?? 0) * l.n * 100, 0);
    /* Invested nets the credit of open sold legs against the cost of the
       bought ones, so Now minus Invested is the name's open P&L. */
    const invested = ls.reduce((s, l) => s + (l.side === 'sold' ? -1 : 1) * l.avg * l.n * 100, 0) + (shareCost.get(t) ?? 0);
    return { ticker: t, now: Math.round(now), invested: Math.round(invested) };
  }).sort((a, b) => b.now - a.now);
  const allocation = { holdings, cash: account.ok ? Math.round(Number(account.cash)) : null };

  step('cards');
  // ── Deck inputs ──
  const upcomingEarn = new Map<string, Row>();
  for (const e of earn) {
    const t = String(e.ticker).toUpperCase();
    if (!book.includes(t) && !sharesNow.has(t)) continue;
    const cur = upcomingEarn.get(t);
    /* A confirmed date beats an estimate on the same name. */
    if (!cur || (cur.date_estimated && !e.date_estimated) || String(e.report_date) < String(cur.report_date)) upcomingEarn.set(t, e);
  }
  const next1 = nextTrading(today);
  const earnings = await Promise.all([...upcomingEarn.values()].map(async (e) => {
    const t = String(e.ticker).toUpperCase(), d = String(e.report_date);
    const ls = legs.filter((l) => l.ticker === t);
    /* The card comes one trading day ahead (block 04), so only those get a
       priced move; the rest are dates for the season card and the report. */
    const due = (d === today && e.report_time === 'amc') || (d === next1 && e.report_time !== 'amc')
      || (d === today && !e.report_time);
    return {
      ticker: t, date: d, time: e.report_time ?? null, estimated: !!e.date_estimated,
      calls_on: ls.filter((l) => l.type === 'call').reduce((s, l) => s + l.n, 0),
      puts_on: ls.filter((l) => l.type === 'put').reduce((s, l) => s + l.n, 0),
      shares: sharesNow.get(t) ?? 0,
      exposure: portfolio.find((p) => p.ticker === t)?.exposure ?? 0,
      priced_move_pct: due ? await pricedMove(t, d, e.report_time ?? null).catch(() => null) : null,
    };
  }));
  earnings.sort((a, b) => a.date.localeCompare(b.date) || Math.abs(b.exposure) - Math.abs(a.exposure));
  const season = seasons.find((s) => String(s.starts) <= today && today <= String(s.ends))
    ?? seasons.find((s) => String(s.starts) > today && String(s.starts) <= addDays(today, 7)) ?? null;
  let seasonOut: Row | null = null;
  if (season) {
    const inside = earnings.filter((e) => e.date >= String(season.starts) && e.date <= String(season.ends));
    let fifth = String(season.starts); for (let i = 0; i < 4; i++) fifth = nextTrading(fifth);
    seasonOut = { quarter: season.quarter, starts: season.starts, ends: season.ends, show_through: fifth,
      names: inside.length, last: inside.map((e) => e.date).sort().at(-1) ?? null,
      only: inside.length === 1 ? { ticker: inside[0].ticker, date: inside[0].date } : null };
  }

  // ── Freshness, for the Updated pill and the live glow ──
  const maxAt = (rows: Row[], f = 'captured_at') => rows.reduce((m, r) => (String(r[f] ?? '') > m ? String(r[f]) : m), '');
  const fresh = { marks: maxAt(greeks) || null, quotes: maxAt(quotes) || null, market: maxAt(market) || null,
                  trades: runs[0]?.finished_at ?? null, account_close: anchor?.report_date ?? null,
                  /* The newest pre-market or after-hours trade the estimates use (prices_est), else null. */
                  est: pricesEst?.at ?? null };

  step('deck');
  // ════════════════════════════════════════════════════════════════════════
  // REPORTS (block 06): weekly every Monday for the week before, monthly on
  // the 1st for the month before; a Monday the 1st brings the monthly only.
  // Built once, when IBKR's statement for the period's last day is in, and
  // saved, so history can come later. Shown all day on its day.
  // ════════════════════════════════════════════════════════════════════════
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
    'November', 'December'];
  const shortDate = (iso: string) => `${MON[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
  const isoWeek = (iso: string) => {
    const d = new Date(iso + 'T12:00:00Z'); const wd = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - wd + 3);
    const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
    return 1 + Math.round(((d.getTime() - y0.getTime()) / 864e5 - 3 + ((y0.getUTCDay() + 6) % 7)) / 7);
  };
  const lastTradingOnOrBefore = (d: string) => { let x = d; while (!isTrading(x)) x = addDays(x, -1); return x; };
  const due: { kind: 'weekly' | 'monthly'; from: string; to: string; label: string; mark: string }[] = [];
  if (today.endsWith('-01')) {
    const to = addDays(today, -1), from = to.slice(0, 8) + '01';
    due.push({ kind: 'monthly', from, to, label: `${MONTH[Number(from.slice(5, 7)) - 1]} ${from.slice(0, 4)}`,
               mark: MON[Number(from.slice(5, 7)) - 1] });
  } else if (new Date(today + 'T12:00:00Z').getUTCDay() === 1) {
    const from = addDays(today, -7), to = addDays(today, -3);
    due.push({ kind: 'weekly', from, to, label: `Week ${isoWeek(from)} · ${shortDate(from)} - ${shortDate(lastTradingOnOrBefore(to))}`,
               mark: String(isoWeek(from)) });
  }
  const reportsOut: Row[] = [];
  /* What was borrowed at the period's last close, for the receipt's
     interest note ("margin on 21K borrowed"). */
  const borrowedAt = (d: string) => {
    const h = savedHistory.filter((x) => String(x.day) <= d).at(-1);
    return h && Number(h.cash) < 0 ? Math.round(-Number(h.cash)) : 0;
  };
  for (const r of due) {
    const have = savedReports.find((x) => x.kind === r.kind && String(x.period_start) === r.from);
    if (have) { reportsOut.push({ kind: r.kind, label: r.label, mark: r.mark, borrowed: borrowedAt(r.to), ...have.payload }); continue; }
    const lastDay = lastTradingOnOrBefore(r.to);
    if (!acctDays.some((d) => String(d.report_date) >= lastDay && Number(d.accounts) >= accountsN)) {
      reportsOut.push({ kind: r.kind, label: r.label, mark: r.mark, pending: 'waiting for IBKR statement' });
      continue;
    }
    const ev = realized.filter((e) => e.d >= r.from && e.d <= r.to);
    const byLeg = new Map<string, { leg: string; how: string; exp: string | null; amt: number; basis: number; kind: string }>();
    for (const e of ev) {
      const k = `${e.leg}|${e.how}|${e.exp ?? ''}`;
      const x = byLeg.get(k) ?? { leg: e.leg, how: e.how, exp: e.exp ?? null, amt: 0, basis: 0, kind: e.kind };
      x.amt += e.amt; x.basis += e.basis; byLeg.set(k, x);
    }
    const lines = [...byLeg.values()].sort((a, b) => b.amt - a.amt)
      .map((x) => ({ leg: x.leg, how: x.how, exp: x.exp, amount: r2(x.amt), kind: x.kind }));
    const realizedTotal = r2(ev.reduce((s, e) => s + e.amt, 0));
    const inP = acctDays.filter((d) => String(d.report_date) >= r.from && String(d.report_date) <= r.to);
    const commission = r2(inP.reduce((s, d) => s + Number(d.commissions ?? 0), 0));
    const interest = r2(inP.reduce((s, d) => s + Number(d.interest_accrued ?? 0), 0));
    const fills = trades.filter((t) => String(t.trade_date) >= r.from && String(t.trade_date) <= r.to
      && !/lifecycle/.test(String(t.note ?? ''))).length;
    const best = [...byLeg.values()].filter((x) => x.kind === 'calls sold' || x.kind === 'puts sold')
      .sort((a, b) => b.amt - a.amt)[0];
    const horizon = addDays(today, r.kind === 'weekly' ? 7 : 14);
    const payloadR = {
      period: { from: r.from, to: r.to },
      /* Kept: realized after commission and interest, in IBKR's sign. */
      kept: r2(realizedTotal + commission + interest),
      realized: realizedTotal, lines,
      commission, trades: fills, commission_each: fills ? r2(commission / fills) : null,
      interest,
      unrealized_now: account.ok ? (account.unrealized_close ?? account.unrealized) : null,
      best: best ? { leg: best.leg, amount: r2(best.amt), how: best.how, exp: best.exp,
                     kept_pct: best.basis > 0 ? Math.round(best.amt / best.basis * 100) : null } : null,
      coming_up: {
        earnings: earnings.filter((e) => e.date >= today && e.date <= horizon)
          .map((e) => ({ date: e.date, ticker: e.ticker, time: e.time })),
        market: cal.filter((c) => String(c.date) >= today && String(c.date) <= horizon)
          .map((c) => ({ date: c.date, kind: c.kind, name: c.name, closes: c.closes })),
        macro: macro.filter((m) => String(m.event_date) <= horizon)
          .map((m) => ({ date: m.event_date, time: m.event_time, name: m.name })),
        /* Ex-dividend on a name with calls sold: early assignment gets likely
           the day before. */
        ex_dividend: divs.filter((d) => String(d.ex_date) <= horizon && book.includes(String(d.ticker)))
          .map((d) => ({ date: d.ex_date, ticker: d.ticker, amount: num(d.cash_amount),
            calls_sold: legs.filter((l) => l.ticker === d.ticker && l.side === 'sold' && l.type === 'call')
              .reduce((s, l) => s + l.n, 0) })),
        longs: legs.filter((l) => l.side === 'bought').map((l) => ({
          leg: `${l.ticker} ${l.expiry.slice(0, 7)} ${l.strike}${l.type === 'call' ? 'C' : 'P'}`, expiry: l.expiry,
          months: Math.max(0, Math.round((Date.parse(l.expiry) - Date.parse(today)) / (30.44 * 864e5))),
          since_bought_pct: (l.mark_close ?? l.mark) != null && l.avg > 0 ? Math.round(((l.mark_close ?? l.mark)! / l.avg - 1) * 100) : null })),
      },
      built_from: { ibkr_close: lastDay },
    };
    if (!pinned) await fetch(`${URL_}/rest/v1/reports?on_conflict=book_id,kind,period_start`, {
      method: 'POST', headers: { ...H, Prefer: 'resolution=ignore-duplicates,return=minimal' },
      body: JSON.stringify([{ book_id: bookId, kind: r.kind, period_start: r.from, period_end: r.to, shown_on: today, payload: payloadR }]),
    });
    reportsOut.push({ kind: r.kind, label: r.label, mark: r.mark, borrowed: borrowedAt(r.to), ...payloadR });
  }

  step('reports');
  // ════════════════════════════════════════════════════════════════════════
  // WRITES SHEET (block 14): next Friday's write on every name, by TODAY'S
  // roll-sheet rule, not the design's (Nik, 12 Oct 2026: "stays as we have it
  // today"). Calls: a third at the money, the rest at 0.6 SD, the rest at 1 SD
  // after a 15%+ month, 20% at the money when a report falls on or before the
  // expiry. Puts: the nearest strike at or below spot (overlay names: 2% below,
  // capped at the long put strike, half the puts bought; PUT_RULES). Sized on every LEAP
  // (calls); puts at about 30% of the puts bought (Nik, 13 Oct 2026: "around
  // 30%", the put programme's smaller weekly quantity); what is already sold for that
  // Friday counts toward the strike it sits nearer, and only the rest is
  // suggested (partial fills). Chains: option_chain_next, every 15 min.
  // ════════════════════════════════════════════════════════════════════════
  /* Next Friday: Monday to Friday the Friday after this week's; on a weekend
     the coming one. A holiday Friday moves it to that week's last session. */
  const nextFri = (() => { const d = new Date(today + 'T12:00:00Z'), wd = d.getUTCDay();
    d.setUTCDate(d.getUTCDate() + (5 - wd + 7) % 7 + (wd === 6 || wd === 0 ? 0 : 7));
    return d.toISOString().slice(0, 10); })();
  const targetExp = lastTradingOnOrBefore(nextFri);
  type CS = { k: number; mid: number; delta: number | null; iv: number | null; oi: number | null };
  const nearestK = (xs: CS[], target: number) => xs.length
    ? xs.reduce((a, b) => (Math.abs(b.k - target) < Math.abs(a.k - target) ? b : a)) : null;
  /* The latest reads per name (ticker-technicals, every 15 min in the session): the read-rule names pick their
     strike from them; every name's Thesis page shows them (handoff 27). */
  const readsOf = new Map<string, Row>();
  const readNames = [...new Set([...Object.keys(READ_RULES), ...book])];
  if (readNames.length) {
    for (const r of await get(`ticker_technicals?ticker=in.(${readNames.join(',')})&reads=not.is.null`
      + `&day=gte.${addDays(today, -READS_STALE_DAYS)}&select=ticker,day,reads&order=ticker.asc,day.desc`)) {
      if (!readsOf.has(String(r.ticker))) readsOf.set(String(r.ticker), r);
    }
  }
  /* The last completed session's close and 50-day (a row before today), from ticker-technicals: shown
     beside the puts. It no longer pauses them: NO PAUSE (Nik, 11 Nov 2026, "we don't pause at all",
     everywhere). It replaced "puts only above the 50-day" (23 Oct 2026). */
  const above50 = new Map<string, { close: number; sma50: number }>();
  if (book.length) {
    for (const r of await get(`ticker_technicals?ticker=in.(${book.join(',')})&day=lt.${today}&day=gte.${addDays(today, -10)}`
      + `&sma50=not.is.null&select=ticker,day,close,sma50&order=ticker.asc,day.desc`)) {
      if (!above50.has(String(r.ticker))) above50.set(String(r.ticker), { close: Number(r.close), sma50: Number(r.sma50) });
    }
  }
  /* WALLS (handoff 31, 13c): each expiry's walls at its last log (gex-walls, one row per expiry after every
     close), for the To do face's ways: next Friday's on the sells, the quarterly's on the buys. `ago` is the
     same expiry's walls a week earlier, for the panel's "was 33 last week". */
  type WallRow = { day: string; cw: number | null; cwg: number | null; cw2: number | null; cw2g: number | null;
                   pw: number | null; pwg: number | null; pw2: number | null; pw2g: number | null };
  const wallLog = new Map<string, WallRow[]>();
  if (book.length) {
    for (const r of await page(`gex_walls?ticker=in.(${book.join(',')})&expiry=not.is.null&day=gte.${addDays(today, -12)}`
      + '&select=ticker,day,expiry,call_wall,call_wall_gex,call_wall2,call_wall2_gex,put_wall,put_wall_gex,put_wall2,put_wall2_gex'
      + '&order=ticker.asc,expiry.asc,day.desc,id.asc')) {
      const k = `${r.ticker}|${r.expiry}`;
      (wallLog.get(k) ?? wallLog.set(k, []).get(k)!).push({ day: String(r.day),
        cw: num(r.call_wall), cwg: num(r.call_wall_gex), cw2: num(r.call_wall2), cw2g: num(r.call_wall2_gex),
        pw: num(r.put_wall), pwg: num(r.put_wall_gex), pw2: num(r.put_wall2), pw2g: num(r.put_wall2_gex) });
    }
  }
  const wallsAt = (t: string, exp: string) => { const xs = wallLog.get(`${t}|${exp}`) ?? [];
    return { now: xs[0] ?? null, ago: xs.find((x) => x.day <= addDays(today, -7)) ?? null }; };
  /* SHARES (handoff 31: "held shares count at one delta each"): IBKR's last daily positions, plus the share
     buys and sales booked after that report. */
  const lastPosDay = posAll.reduce((m: string, r: Row) => (String(r.report_date) > m ? String(r.report_date) : m), '');
  const sharesHeld = new Map<string, number>();
  const addSh = (t: string, n: number) => sharesHeld.set(t, (sharesHeld.get(t) ?? 0) + n);
  for (const r of posAll) if (String(r.report_date) === lastPosDay && r.asset_category === 'STK') addSh(String(r.symbol).toUpperCase(), Number(r.position ?? 0));
  for (const l of lots) if (String(l.acquired_date) > lastPosDay) addSh(String(l.ticker).toUpperCase(), Number(l.qty_original ?? 0));
  for (const x of sells) if (String(x.trade_date) > lastPosDay) addSh(String(x.ticker).toUpperCase(), -Math.abs(Number(x.quantity ?? 0)));
  /* GAMMA (handoff 32): the latest session's views per name from the tape (gex-walls 'gamma'), each with the
     walls labelled Ceiling, Floor, Accelerator or Unclear. Keyed ticker|view (an expiry, 'weeklies', 'all'). */
  const gviews = new Map<string, Row>(), gday = new Map<string, string>();
  if (book.length) {
    const rows = await page(`gamma_view_day?ticker=in.(${book.join(',')})&day=gte.${addDays(today, -7)}&select=ticker,day,view,data&order=ticker.asc,day.desc,view.asc`);
    for (const r of rows) {
      const t = String(r.ticker), d = String(r.day);
      if (!gday.has(t)) gday.set(t, d);
      if (gday.get(t) === d) gviews.set(`${t}|${r.view}`, r.data as Row);
    }
  }
  /* DAILY CLOSES for the Bought face (handoff 32, 13f): back as far as the hedge has left, a month at least;
     160 days covers a March hedge. Per name, dates and closes in two arrays. */
  const daily: Record<string, { d: string[]; c: number[] }> = {};
  if (book.length) {
    const rows = await page(`daily_closes?ticker=in.(${book.join(',')})&date=gte.${addDays(today, -160)}&order=ticker.asc,date.asc&select=ticker,date,close_price`);
    for (const r of rows) { const e = (daily[String(r.ticker)] ??= { d: [], c: [] }); e.d.push(String(r.date)); e.c.push(Number(r.close_price)); }
  }
  /* FLOW PROFILE (rule 5): each name's five inputs ranked against about 100 names (research/flow-profile/run.py). */
  /* DONE FOR THIS WEEK (Nik, 26 Oct 2026): a name whose week's call sale he finished on purpose with fewer calls
     than one per LEAPS (the app's button, sale_done). That week sells nothing more and the hedge is sized on what
     is sold. */
  const saleDone = new Set((await get(`sale_done?book_id=${BQ}&week=gte.${addDays(today, -7)}&select=ticker,week`))
    .map((r) => `${r.ticker}|${r.week}`));
  const flowProfile: Record<string, Row> = {};
  for (const r of await get('flow_profile?select=ticker,asof,sessions,universe,retail,profile,inputs')) {
    flowProfile[String(r.ticker)] = { asof: r.asof, sessions: r.sessions, universe: r.universe, retail: r.retail, profile: r.profile, inputs: r.inputs };
  }
  /* LEAPS ROLL-DOWN: a LEAPS leg under 0.70 delta rolls down, same expiry, to the strike nearest 0.75 delta (two
     numbers, so it never rolls back and forth). Priced from Theta's quotes at most once an hour (leaps_roll); the order
     waits in To do until the new strike shows in IBKR. */
  const LEAPS_FLOOR = 0.70, LEAPS_TARGET = 0.75;
  /* OFF for every name (Nik, 26 Oct 2026): "Long leaps we should wait for the right moment"; plenty of time value is
     left and nothing to rush. His "B for both" meant the hedge calls and puts, not the LEAPS. A name goes in this set
     only when he picks the moment for it. */
  const LEAPS_ROLL_OK = new Set<string>();
  const rollDown = new Map<string, Row>();
  {
    const low = legs.filter((l) => isLeap(l) && LEAPS_ROLL_OK.has(l.ticker) && l.delta != null && Number(l.delta) < LEAPS_FLOOR && l.expiry > today);
    if (low.length) {
      const saved = await get(`leaps_roll?ticker=in.(${[...new Set(low.map((l) => l.ticker))].join(',')})&select=ticker,expiry,strike,priced_at,data`);
      for (const l of low) {
        const s0 = saved.find((r) => r.ticker === l.ticker && String(r.expiry) === l.expiry && Number(r.strike) === l.strike);
        let d: Row | null = s0 && Date.now() - Date.parse(String(s0.priced_at)) < 3600e3 ? s0.data as Row : null;
        if (!d) {
          try {
            const q = await thetaJson(`/v3/option/snapshot/quote?symbol=${l.ticker}&expiration=${l.expiry.replaceAll('-', '')}`);
            const T = Math.max(1 / 365, (Date.parse(l.expiry + 'T20:00:00Z') - Date.now()) / (365 * 864e5));
            const S = spotOf.get(l.ticker) ?? l.underlying ?? 0;
            let pick: Row | null = null;
            for (const r of q.filter((x) => x.data?.[0] && String(x.contract.right).toLowerCase() === 'call')) {
              const k = Number(r.contract.strike), bid = Number(r.data[0].bid), ask = Number(r.data[0].ask);
              if (!(bid > 0 && ask > 0) || k >= l.strike) continue;
              const mid = (bid + ask) / 2, v = ivCall(mid, S, k, T);
              if (v == null) continue;
              const dl = bsCall(S, k, T, v).delta;
              if (!pick || Math.abs(dl - LEAPS_TARGET) < Math.abs(Number(pick.delta) - LEAPS_TARGET)) pick = { k, mid: r2(mid), delta: r2(dl), iv: r2(v) };
            }
            if (pick && S > 0) {
              const old = l.mark ?? l.avg;
              d = { from: { k: l.strike, mark: r2(old), delta: r2(Number(l.delta)) }, to: pick, n: l.n, spot: r2(S),
                debit: Math.round((Number(pick.mid) - old) * l.n * 100),
                tv: { old: Math.round(Math.max(0, old - Math.max(0, S - l.strike)) * l.n * 100),
                      new: Math.round(Math.max(0, Number(pick.mid) - Math.max(0, S - Number(pick.k))) * l.n * 100) } };
              if (!pinned) await fetch(`${URL_}/rest/v1/leaps_roll?on_conflict=ticker,expiry,strike`, { method: 'POST',
                headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
                body: JSON.stringify([{ ticker: l.ticker, expiry: l.expiry, strike: l.strike, priced_at: new Date().toISOString(), data: d }]) }).catch(() => null);
            }
          } catch { /* a failed quote read must not stop Home */ }
          // Theta busy or slow: the last price saved (within two days) stands.
          if (!d && s0 && Date.now() - Date.parse(String(s0.priced_at)) < 2 * 864e5) d = s0.data as Row;
        }
        if (d) rollDown.set(`${l.ticker}|${l.expiry}|${l.strike}`, { ...d, exp: l.expiry });
      }
    }
  }
  /* Insurance puts per LEAPS by name (Nik, 25 Oct 2026: default 1:2; raise a name to 1:1 for full cover). */
  const PUT_RATIO: Record<string, number> = {};
  const putRatio = (t: string) => PUT_RATIO[t] ?? 0.5;
  /* The To do face's ways per name (handoff 31, 13c), and the week's plan (handoff 32, 13e). */
  const ways: Record<string, Row> = {};
  const plans: Record<string, Row> = {};
  const writes = [];
  /* This week (handoff 28, block 12b): what to roll, buy and sell by Friday, one row per task,
     from the CALL RULE (Nik, 20 Oct 2026: "our live rule, ignore the design rule"; "include
     everything", so next Friday's sale and puts are rows too). */
  const thisWeek: Row[] = [];
  /* The To do face's two bars per name (handoff 30, block 13): calls sold against room (one per
     LEAP, 1:1) and puts sold against the put cap (`putTarget`), for the week being worked: this
     Friday's until it comes, then next Friday's. */
  const todo: Record<string, Row> = {};
  /* Short company names for Insights ("Nike This week"): the first word of the listed name. */
  const shortName = new Map<string, string>();
  if (book.length) {
    for (const r of await get(`ticker_names?ticker=in.(${book.join(',')})&select=ticker,name`)) {
      const w = String(r.name ?? '').replace(/^the\s+/i, '').split(/[\s,]+/)[0] ?? '';
      shortName.set(String(r.ticker), r.ticker === 'FIS' || !w ? String(r.ticker) : w.charAt(0).toUpperCase() + w.slice(1));
    }
  }
  for (const t of book) {
    const ls = legs.filter((l) => l.ticker === t);
    const leapN = ls.filter(isLeap).reduce((s, l) => s + l.n, 0);
    const putsN = ls.filter((l) => l.side === 'bought' && l.type === 'put').reduce((s, l) => s + l.n, 0);
    if (!leapN && !putsN) continue;
    const rows = chainRows.filter((r) => r.ticker === t && String(r.expiry) === targetExp);
    if (!rows.length) { writes.push({ ticker: t, expiry: targetExp, error: 'no chain cached for this Friday' }); continue; }
    const cs = (side: string): CS[] => rows.filter((r) => r.side === side).map((r) => ({ k: Number(r.strike),
      mid: Number(r.mid ?? 0), delta: num(r.delta), iv: num(r.iv), oi: num(r.oi) }));
    const calls = cs('call'), puts = cs('put');
    const spot = spotOf.get(t) ?? Number(rows.find((r) => r.spot)?.spot ?? 0);
    /* One SD from the chain's own IV at the strike nearest spot, over a Friday-to-Friday
       week (5 trading days) whatever day it is: the NKE rule was tested selling Friday for
       the next Friday, and measuring to the expiry made it wider midweek (Nik, 19 Oct 2026:
       Monday's 0.6 SD was 3.8% instead of about 3%). */
    const ivRow = [...calls, ...puts].filter((x) => x.iv).sort((a, b) => Math.abs(a.k - spot) - Math.abs(b.k - spot))[0];
    const sd = ivRow?.iv ? spot * ivRow.iv * Math.sqrt(5 / 252) : null;
    /* The month: today against 20 sessions back (21 once today's close is in). */
    const mo = closeSeries(t).reverse();
    const back = mo.length && mo[0].d === today ? 21 : 20;
    const move21 = mo.length > back && spot > 0 ? (spot / mo[back].c - 1) * 100 : null;
    const earnRow = upcomingEarn.get(t);
    const earnIn = !!earnRow && String(earnRow.report_date) >= today && String(earnRow.report_date) <= targetExp;
    /* An earnings week for next week's sale: the report lands after the calls are sold (this
       Friday's close; an after-the-close report that day counts) and before they expire (an
       after-the-close report on the expiry day lands after it). NFLX reporting on a Monday is
       not next week's earnings week (20 Oct 2026). */
    const saleDay = lastTradingOnOrBefore(addDays(nextFri, -7));
    const earnWk = !!earnRow && (() => {
      const d = String(earnRow.report_date), amc = earnRow.report_time === 'amc';
      return (d > saleDay || (d === saleDay && amc)) && (d < targetExp || (d === targetExp && !amc));
    })();
    const rule = WRITE_RULES[t];
    const coverKs = ls.filter((l) => l.side === 'bought' && l.type === 'put' && l.expiry >= targetExp).map((l) => l.strike);
    const coverK = coverKs.length ? Math.min(...coverKs) : null;
    /* ── THE READ RULE (READ_RULES; NKE only): the week's pick from the reads ── */
    const rr = READ_RULES[t] ? readsOf.get(t) : undefined;
    type Pick = { label: string; why: string; share: number; z: number | null; calls: number; puts: number; pz: number | null;
                  atm: CS | null; out: CS | null; put: CS | null; outNote: string;
                  steps: { read: string; label: string; step: string }[] };
    let pick: Pick | null = null;
    if (rr && sd && spot > 0) {
      const R = rr.reads as Record<string, Row & { read: string; fact: string }>;
      const inp = (R.inputs ?? {}) as Row;
      const live = calls.filter((x) => x.mid > 0).sort((a, b) => a.k - b.k);
      const cAt = (x: number) => live.find((c) => c.k >= x) ?? live.at(-1) ?? null;      // first strike at or above
      const pAt = (x: number) => coverK == null ? null                                    // highest at or below, covered
        : puts.filter((p) => p.mid > 0 && p.k <= x && p.k <= coverK).sort((a, b) => b.k - a.k)[0] ?? null;
      const full = Math.floor(leapN * READ_RULES[t].cover + 0.5);
      const halfPuts = Math.floor(putsN * 0.5 + 0.5);
      const exd = inp.ex_div ? String(inp.ex_div) : null, exIn = !!exd && exd > today && exd <= targetExp;
      const none = { atm: null, out: null, put: null, pz: null };
      if (R.iv?.read === 'skip') {
        pick = { label: 'Skip the week', why: `IV: ${R.iv.fact}`, share: 0, z: null, calls: 0, puts: 0, outNote: '', ...none,
                 steps: [{ read: 'iv', label: `IV · ${R.iv.fact}`, step: 'skip' }] };
      } else if (earnWk) {
        pick = { label: 'Earnings week: every call at 1 SD, no puts', why: `Earnings ${earnRow!.report_date} before the expiry`,
                 share: 0, z: 1, calls: full, puts: 0, ...none, out: cAt(spot + sd), outNote: 'at 1 SD',
                 steps: [{ read: 'events', label: `Events · earnings ${earnRow!.report_date} before expiry`, step: '1 SD' }] };
      } else {
        let idx = R.momentum?.read === 'bullish' ? 2 : 1;
        const why: string[] = [`momentum ${R.momentum?.read}`];
        /* Our thesis (handoff 26, 14c), on the TESTED rule (Nik, 19 Oct 2026): each menu step is 0.2 SD
           (0.6 -> 0.8 -> 1.0); a step closer from 0.6 is 20% at the money + 0.6. Bearish momentum is not a step. */
        const steps: { read: string; label: string; step: string }[] = [];
        if (R.momentum?.read === 'bullish') steps.push({ read: 'momentum', label: 'Momentum · bullish', step: '+0.2' });
        if (R.fundamentals?.read === 'bearish') { idx--; why.push('fundamentals bearish: closer'); steps.push({ read: 'fundamentals', label: 'Fundamentals · bearish', step: 'closer' }); }
        if (R.history?.read === 'stretched up') { idx++; why.push('stretched up: wider'); steps.push({ read: 'history', label: 'History · stretched up', step: '+0.2' }); }
        if (R.history?.read === 'stretched down') { idx--; why.push('stretched down: closer'); steps.push({ read: 'history', label: 'History · stretched down', step: 'closer' }); }
        if (R.momentum?.read === 'bullish' && R.technicals?.read === 'bullish') { idx++; why.push('momentum and technicals bullish: wider'); steps.push({ read: 'technicals', label: 'Technicals · bullish with momentum', step: '+0.2' }); }
        idx = Math.max(0, Math.min(3, idx));
        const [share, z] = READ_MENU[idx];
        let out = cAt(spot + z * sd), outNote = `at ${z} SD`;
        const hi5 = Number(inp.high5 ?? 0);
        if (R.breakout?.read === 'yes' && out && hi5 > 0 && out.k <= hi5) {
          out = cAt(hi5 + 0.01); outNote = 'above the 5-day high'; why.push(`breakout week: above $${hi5.toFixed(2)}`);
          steps.push({ read: 'breakout', label: `Breakout week · above the 5-day high $${hi5.toFixed(2)}`, step: 'strike' });
        }
        const atm = share ? cAt(spot) : null;
        const near = Math.min(atm?.k ?? Infinity, out?.k ?? Infinity) <= spot * 1.02;
        const n = exIn && near ? Math.round(full * 2 / 3) : full;
        if (exIn && near) { why.push(`ex-dividend ${exd} with calls within 2%: two thirds`); steps.push({ read: 'events', label: `Events · ex-dividend ${exd}`, step: 'two thirds' }); }
        const pz = R.momentum?.read === 'bearish' ? 0.8 : 0.6;
        const stretchedDn = R.history?.read === 'stretched down';
        pick = { label: (share ? `${Math.round(share * 100)}% at the money + ${z} SD` : `${z} SD`) + (outNote === 'above the 5-day high' ? ', above the 5-day high' : ''),
                 why: why.join('; '), share, z, calls: n, puts: stretchedDn ? 0 : halfPuts, pz,
                 atm, out, put: stretchedDn ? null : pAt(spot - pz * sd), outNote, steps };
      }
    }
    /* ── THE CALL RULE (CALL RULE above, 20 Oct 2026): every LEAP at the money, the first
       strike at or above the price; the week a report lands before the expiry (an
       after-the-close report on the expiry day lands after it), every call at 1 SD.
       NKE's read rule now sets its puts only. A research name keeps its own strike. */
    const share = 1, out = earnWk ? 1 : 0;
    const callTarget = coverOf(t, leapN);
    const atmN = callTarget;
    /* A research name: one strike, the first at least otmPct% above spot. */
    const ruleK = rule ? calls.filter((x) => x.k >= spot * (1 + rule.otmPct / 100) && x.mid > 0).sort((a, b) => a.k - b.k)[0] ?? null : null;
    const liveC = calls.filter((x) => x.mid > 0).sort((a, b) => a.k - b.k);
    const atm = rule ? ruleK : earnWk ? (sd ? liveC.find((x) => x.k >= spot + sd) ?? null : null) : liveC.find((x) => x.k >= spot) ?? null;
    const otm = null as CS | null;
    const sd1 = sd ? nearestK(calls.filter((x) => x.k > spot), spot + sd) : null;
    /* Overlay names: the highest strike at least otmPct% below spot, capped at the lowest
       long put still open on that Friday; no covering long put, no suggestion. */
    const pRule = PUT_RULES[t];
    /* PUTS AT THE PUT WALL (Nik, 23 Oct 2026: "when we sell we will use the put wall rule"): next Friday's
       put wall below the price (the 1st, else the 2nd once the price has fallen through the 1st), quoted.
       The older rules below are the fallback only, for a Friday with no walls logged. */
    const wk = wallsAt(t, targetExp);
    const wallPut = [wk.now?.pw, wk.now?.pw2].map((k) => k != null && k < spot ? puts.find((x) => Math.abs(x.k - k) < 1e-6 && x.mid > 0) : undefined)
      .find(Boolean) ?? null;
    const put = wallPut ? wallPut : pick ? pick.put : pRule
      ? (coverK == null ? null : puts.filter((x) => x.k <= spot * (1 - pRule.otmPct / 100) && x.k <= coverK && x.mid > 0)
          .sort((a, b) => b.k - a.k)[0] ?? null)
      : puts.filter((x) => x.k <= spot && x.mid > 0).sort((a, b) => b.k - a.k)[0] ?? null;
    /* Already sold for that Friday: each counts toward the nearer strike. */
    const sold = ls.filter((l) => l.side === 'sold' && l.expiry === targetExp);
    let doneAtm = 0, doneOtm = 0;
    for (const l of sold.filter((x) => x.type === 'call')) {
      if (!otm || !atm || Math.abs(l.strike - atm.k) <= Math.abs(l.strike - otm.k)) doneAtm += l.n; else doneOtm += l.n;
    }
    const donePuts = sold.filter((x) => x.type === 'put').reduce((s, l) => s + l.n, 0);
    const left = Math.max(0, callTarget - doneAtm - doneOtm);
    const leftAtm = rule ? left : Math.min(left, Math.max(0, atmN - doneAtm)), leftOtm = left - leftAtm;
    /* Puts: about 30% of the puts bought, rounded half up (NKE 20 -> 6); overlay
       names half (NKE 30 -> 15, BABA 7 -> 4). */
    const putTarget = earnWk ? 0 : pick ? pick.puts : Math.floor(putsN * (pRule?.share ?? PUT_SHARE) + 0.5);
    const leftPuts = Math.max(0, putTarget - donePuts);
    const shelfExp = today >= saleDay ? targetExp : saleDay;
    const soldOn = (ty: string) => ls.filter((l) => l.side === 'sold' && l.type === ty && l.expiry >= shelfExp).reduce((a, l) => a + l.n, 0);
    // NO PAUSE (Nik, 11 Nov 2026): puts sell below the 50-day too. The paused branches below stay unreachable.
    const m50 = above50.get(t), putsPaused = false;
    todo[t] = { cc: leapN, cs: soldOn('call'), pc: putTarget, ps: soldOn('put'),
      ...(putsPaused ? { pp: true, s50: r2(m50!.sma50) } : {}) };
    const plan = [
      atm && leftAtm > 0 ? { type: 'call', n: leftAtm, strike: atm.k, mid: atm.mid, delta: atm.delta, iv: atm.iv,
        note: rule ? `${rule.otmPct}% out of the money` : earnWk ? 'at 1 SD, earnings week' : 'at the money' } : null,
      otm && leftOtm > 0 ? { type: 'call', n: leftOtm, strike: otm.k, mid: otm.mid, delta: otm.delta, iv: otm.iv,
        note: 'out of the money' } : null,
      put && leftPuts > 0 ? { type: 'put', n: leftPuts, strike: put.k, mid: put.mid, delta: put.delta, iv: put.iv,
        note: wallPut ? 'at the put wall' : pick ? `at ${pick.pz} SD` : pRule ? `${pRule.otmPct}% out of the money` : 'at the money' } : null,
    ].filter(Boolean) as { type: string; n: number; strike: number; mid: number; delta: number | null; iv: number | null; note: string }[];
    /* Only what is still open on that Friday: this week's calls expire first,
       and counting them made a plan look delta negative (Nik, 15 Oct 2026). */
    const deltaNow = ls.filter((l) => l.expiry >= targetExp)
      .reduce((s, l) => s + (l.side === 'bought' ? 1 : -1) * (l.delta ?? 0) * l.n * 100, 0);
    const deltaAfter = deltaNow - plan.reduce((s, p) => s + (p.delta ?? 0) * p.n * 100, 0);
    const putK = put?.k ?? sold.find((x) => x.type === 'put')?.strike ?? null;
    /* ── THE SAFETY CHECK (Nik, 20 Oct 2026): everything still on at the plan's Friday plus the
       plan, repriced at the price SAFE_SD weekly SD higher on the Thursday before the expiry
       (the last full day: calls sold in the money are near 1 delta by then). Black-Scholes at
       each leg's own IV (the chain's for the plan). `d15` is its share delta there. */
    const evalDay = prevTrading(targetExp);
    const S15 = sd && spot > 0 ? spot + SAFE_SD * sd : null;
    const yrsTo = (exp: string) => Math.max(1 / 365, (Date.parse(exp) - Date.parse(evalDay)) / 864e5 / 365);
    const dAt = (S: number, K: number, exp: string, iv: number | null, call: boolean) => {
      const v = iv && iv > 0 ? iv : (ivRow?.iv ?? 0.4), dc = bsCall(S, K, yrsTo(exp), v).delta;
      return call ? dc : dc - 1;
    };
    /* ── THE PACKAGE (handoff 25, blocks 14b and 16; the buys replaced 20 Oct 2026): one model
       for the Planner and the Delta tile. Delta in share-equivalents, contracts × 100 × delta:
       long adds, short takes away, and a put's delta is negative, so hedge puts take away and
       short puts add. NOW is the Delta tile's number to the share (legs past today, the
       next-week basis; Nik, 16 Oct 2026). AFTER is everything still on at the target Friday
       plus the suggestions left on; the app redoes it as chips switch off. The sells are the
       CALL RULE. The fix is a pick-one pair whenever the plan falls short at +SAFE_SD SD or
       under the 20% floor (30% the week it reports): N quarterly calls at Q_SD to their
       expiry (default) or M fewer calls sold, each sized to hold delta at or above 0 at
       +SAFE_SD SD and to land on 25% (35%) today. */
    /* The package's inner numbers the To do ways size from (not sent). */
    let pkgIn: { qq: Row | null; d15: number | null; gap: number; thin: boolean; short15: boolean; sh: number } | null = null;
    const pkg = (() => {
      const base = leapN * 100;
      if (!base) return null;
      const tk = tick.get(t), sh = sharesHeld.get(t) ?? 0;
      const nowD = (tk ? tk.longD - tk.scD + tk.spD - tk.hedgeD : 0) + sh;
      const e = earn.some((x) => String(x.ticker).toUpperCase() === t
        && String(x.report_date) >= today && String(x.report_date) <= addDays(today, 7)) ? DELTA_EARN_BUMP : 0;
      const sgn = (l: Leg) => (l.side === 'bought' ? 1 : -1);
      const dOf = (l: Leg) => sgn(l) * (l.delta ?? 0) * l.n * 100;
      const tenorOf = (l: Leg) => ((Date.parse(l.expiry) - Date.parse(l.opened)) / (30.44 * 864e5) > 6 ? '12m' : '3m');
      const held = ls.filter((l) => l.expiry > today).map((l) => {
        const up = upside.has(l), stays = l.expiry >= targetExp;
        const ty = l.type === 'call' ? (l.side === 'sold' ? 'sc' : up ? 'oc' : 'lc') : (l.side === 'sold' ? 'sp' : 'lp');
        return { ty, n: l.n, k: l.strike, exp: l.expiry, d: Math.round(dOf(l)), stays,
                 d15: stays && S15 ? Math.round(sgn(l) * dAt(S15, l.strike, l.expiry, l.iv, l.type === 'call') * l.n * 100) : 0,
                 ...(up ? { tenor: tenorOf(l), roll: l.expiry } : {}) };
      });
      /* Shares held count at one delta each, today and at +1.5 SD (handoff 31). */
      if (sh) held.push({ ty: 'sh', n: sh, k: 0, exp: '', d: sh, stays: true, d15: sh });
      const sug: Row[] = plan.map((p, i) => ({ id: `s${i}`, ty: p.type === 'call' ? 'sc' : 'sp', act: 'Sell',
        n: p.n, k: p.strike, exp: targetExp, mid: r2(p.mid), d: Math.round(-(p.delta ?? 0) * p.n * 100),
        d15: S15 ? Math.round(-dAt(S15, p.strike, targetExp, p.iv, p.type === 'call') * p.n * 100) : 0 }));
      /* The quarterly: chain-next's 'q' chain, or its 3-month one when that is a quarterly month.
         The strike: the first listed at or above the price plus Q_SD SD to its expiry, at the
         IV of the strike nearest the price. */
      const qq = (() => {
        const ok = (r: Row) => r.ticker === t && Number(r.mid) > 0 && r.delta != null;
        let xs = upQuotes.filter((r) => ok(r) && r.tenor === 'q');
        if (!xs.length) xs = upQuotes.filter((r) => ok(r) && r.tenor === '3m' && [1, 3, 6, 9, 12].includes(Number(String(r.expiry).slice(5, 7))));
        if (!xs.length || !(spot > 0)) return null;
        xs = [...xs].sort((a, b) => Number(a.strike) - Number(b.strike));
        const exp = String(xs[0].expiry);
        const Tq = Math.max(1 / 365, (Date.parse(exp) - Date.parse(today)) / 864e5 / 365);
        const ivA = num(xs.reduce((a, b) => (Math.abs(Number(b.strike) - spot) < Math.abs(Number(a.strike) - spot) ? b : a)).iv) ?? ivRow?.iv ?? null;
        if (!ivA) return null;
        const target = spot * (1 + Q_SD * ivA * Math.sqrt(Tq));
        /* THE WALL IS THE DEFAULT (Nik, 22 Oct 2026; handoff 31): new buys go to today's call wall on that
           expiry (its 1st, else its 2nd, above the price and quoted), whatever is already held; the 1.5 SD
           strike only when there is no wall. Replaces "add at the strike held" (20 Oct). */
        const wq = wallsAt(t, exp).now;
        const atWall = [wq?.cw, wq?.cw2].map((k) => k != null && k > spot ? xs.find((x) => Math.abs(Number(x.strike) - k) < 1e-6) : undefined)
          .find(Boolean);
        const sdRow = xs.find((x) => Number(x.strike) >= target) ?? xs.at(-1)!;
        const r = atWall ?? sdRow;
        const heldQ = ls.some((l) => l.side === 'bought' && l.type === 'call' && upside.has(l) && l.expiry === exp);
        return { k: Number(r.strike), exp, mid: Number(r.mid), dl: Number(r.delta), iv: num(r.iv) ?? ivA, target: r2(target), more: heldQ,
                 wall: !!atWall, xs, sdK: Number(sdRow.strike) };
      })();
      const leapValue = ls.filter(isLeap).reduce((s2, l) => s2 + (l.mark ?? 0) * l.n * 100, 0);
      const after0 = held.filter((h) => h.stays).reduce((s2, h) => s2 + h.d, 0) + sug.reduce((s2, x) => s2 + Number(x.d), 0);
      const after0P = after0 / base * 100;
      const d15 = S15 == null ? null
        : held.filter((h) => h.stays).reduce((s2, h) => s2 + h.d15, 0) + sug.reduce((s2, x) => s2 + Number(x.d15), 0);
      const gap = Math.max(0, (25 + e - after0P) / 100 * base), thin = after0P < 20 + e;
      const short15 = d15 != null && d15 < 0;
      const fix: Row[] = [];
      if (thin || short15) {
        if (qq) {
          const dq15 = S15 ? dAt(S15, qq.k, qq.exp, qq.iv, true) : 0;
          const n = Math.max(short15 && dq15 > 0 ? Math.ceil(-d15! / (100 * dq15)) : 0, thin && qq.dl > 0 ? Math.ceil(gap / (100 * qq.dl)) : 0);
          if (n > 0) fix.push({ id: 'fq', ty: 'oc', act: 'Buy', tenor: 'q', n, k: qq.k, exp: qq.exp, mid: r2(qq.mid),
            d: Math.round(qq.dl * n * 100), d15: Math.round(dq15 * n * 100),
            short: short15, at: S15 ? Math.round((S15 / spot - 1) * 1000) / 10 : null });
        }
        /* Selling fewer calls is no longer offered (Nik, 20 Oct 2026: "we agreed that is not a good
           solution"; it gave up about 3x what the quarterly calls cost). */
      }
      pkgIn = { qq, d15, gap, thin, short15, sh };
      return { base, e, now: Math.round(nowD), now_pct: r2(nowD / base * 100), held, sug, fix,
               after0: Math.round(after0), after0_pct: r2(after0P), leap_value: Math.round(leapValue),
               safe: S15 == null || d15 == null ? null
                 : { sd: SAFE_SD, px: r2(S15), by: evalDay, d15: Math.round(d15), pct: r2(d15 / base * 100) },
               q: qq ? { k: qq.k, exp: qq.exp, mid: r2(qq.mid), sd: Q_SD, target: qq.target, more: qq.more } : null,
               iv: ivRow?.iv ?? null };
    })();
    /* ── DELTA AND GAMMA (handoff 28, blocks 13 and 16): every open leg at its own IV, an instant
       jump of m% from today's price with each leg's time left unchanged. Delta in shares (sign ×
       contracts × 100 × delta), dollars at the jumped price. The cost: what the jump gives back
       against holding today's delta (the gamma area). A week of premium: the calls and puts sold
       priced again at today's strikes for 7 days. Thin = under half of today's delta, short =
       below 0, both found in 0.1% steps to 10%. A normal week's move: one weekly SD, to 0.5%. */
    const dg = (() => {
      const open = ls.filter((l) => l.expiry >= today && l.n > 0);
      if ((!open.some((l) => l.side === 'bought') && !(sharesHeld.get(t) ?? 0)) || !(spot > 0)) return null;
      const yr = (e: string) => Math.max(0.5 / 365, (Date.parse(e) - Date.parse(today)) / 864e5 / 365);
      const ivA = ivRow?.iv ?? null;
      const lg = open.map((l) => ({ sg: l.side === 'sold' ? -1 : 1, call: l.type === 'call', K: l.strike, q: l.n, T: yr(l.expiry),
        v: l.iv && l.iv > 0 ? l.iv : (ivA ?? 0.4) }));
      const opt = (S: number, x: typeof lg[number], T = x.T) => { const c = bsCall(S, x.K, T, x.v);
        return x.call ? { p: c.price, d: c.delta } : { p: c.price - S + x.K * Math.exp(-RATE * T), d: c.delta - 1 }; };
      const o0 = lg.map((x) => opt(spot, x));
      /* Shares held: one delta each on the bought side, no gamma (handoff 31). */
      const shN = sharesHeld.get(t) ?? 0;
      const at = (m: number) => { const S = spot * (1 + m / 100); let b = shN, s2 = 0, gb = 0, pl = shN * (S - spot);
        lg.forEach((x, i) => { const o1 = opt(S, x), dd = x.sg * x.q * 100 * o1.d; if (x.sg < 0) s2 += dd; else b += dd;
          gb += x.sg * x.q * 100 * (o0[i].d * (S - spot) - (o1.p - o0[i].p));
          pl += x.sg * x.q * 100 * (o1.p - o0[i].p); });
        return { S, b, s: s2, d: b + s2, gb: Math.max(0, gb), pl }; };
      const d0 = at(0).d;
      const wk = lg.filter((x) => x.sg < 0).reduce((a, x) => a + x.q * 100 * opt(spot, x, 7 / 365).p, 0);
      let thin: number | null = null, sh: number | null = null;
      for (let i = 0; i <= 100; i++) { const a = at(i / 10); if (thin == null && a.d < d0 / 2) thin = i / 10; if (sh == null && a.d < 0) sh = i / 10; }
      const sdPct = ivA ? ivA * Math.sqrt(5 / 252) * 100 : null, m1 = sdPct ? Math.round(sdPct * 2) / 2 : null;
      return { px: r2(spot), sd: sdPct == null ? null : r2(sdPct), d0: Math.round(d0), d0_usd: Math.round(d0 * spot), wk: Math.round(wk),
        thin, sh, m1, needs: m1 != null && at(m1).d < d0 / 2,
        /* [move %, bought $, sold $, net $, cost $] every 0.5% from 0 to 10%. */
        ser: Array.from({ length: 21 }, (_, i) => { const a = at(i / 2);
          return [i / 2, Math.round(a.b * a.S), Math.round(a.s * a.S), Math.round(a.d * a.S), Math.round(a.gb)]; }),
        /* Handoff 32 (13g): 10% down to 10% up, every 0.5%, [move %, bought, sold, net] in shares of delta. Thin
           = net under 25% of today's LONG delta (Nik, 25 Oct 2026: a stable base), short = below zero. The 5th
           column is the cost of the move, as in `ser`; the 6th the P&L of the move, every leg re-priced at once
           plus the shares (Nik, 26 Oct 2026: delta alone hides what a fall costs). */
        ser2: Array.from({ length: 41 }, (_, i) => { const m = -10 + i / 2, a = at(m); return [m, Math.round(a.b), Math.round(a.s), Math.round(a.d), Math.round(a.gb), Math.round(a.pl)]; }),
        long0: Math.round(at(0).b),
        thin25: (() => { const b0 = at(0).b; for (let i = 0; i <= 100; i++) if (at(i / 10).d < 0.25 * b0) return i / 10; return null; })() };
    })();
    /* ── THIS WEEK's rows for this name (the CALL RULE): this Friday's in-the-money calls rolled
       to next Friday's strike, the quarterly buy (or sell fewer), next Friday's calls and puts.
       Delta added in dollars (shares × price); a sale takes delta away. */
    /* Each row carries `held`: what is already on for it (calls held at that quarter, calls or puts sold
       for next Friday, in-the-money calls still open). The app hides a ticked row for the day only while
       `held` is unchanged, so a fill that leaves more to do ("Buy 15 more") shows straight away, and a
       price move that only nudges the size does not bring a ticked row back (Nik, 21 Oct 2026). */
    const usdK = (k: number) => '$' + (Math.abs(k - Math.round(k)) < 0.005 ? String(Math.round(k)) : String(+k.toFixed(2)));
    const mdy = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    const mon = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
    if (!rule) {
      const itm = ls.filter((l) => l.side === 'sold' && l.type === 'call' && l.expiry === saleDay && l.strike < spot);
      const nItm = itm.reduce((a, l) => a + l.n, 0);
      const rolledTo = atm ? Math.min(nItm, leftAtm) : 0;
      if (nItm > 0) {
        const low = Math.min(...itm.map((l) => l.strike));
        const back = itm.reduce((a, l) => a + (l.mark ?? 0) * l.n * 100, 0), credit = rolledTo * (atm?.mid ?? 0) * 100;
        const dOld = itm.reduce((a, l) => a + (l.delta ?? 1) * l.n * 100, 0), dNew = rolledTo * (atm?.delta ?? 0) * 100;
        const act = rolledTo > 0 ? `Roll ${nItm} ${usdK(low)} calls to ${usdK(atm!.k)}` : `Buy back ${nItm} ${usdK(low)} calls`;
        thisWeek.push({ id: `${t}|roll|${saleDay}`, t, kind: 'roll', face: 'sold', held: nItm, action: act, act,
          why: rolledTo > 0 ? `In the money · to ${mdy(targetExp)}` : 'In the money',
          cost: Math.round(Math.abs(back - credit)), credit: back - credit < 0, delta: Math.round((dOld - dNew) * spot), sh: dg?.sh ?? null });
      }
      /* `act` and `why` are the To do face's two lines (handoff 30); `action` stays for builds
         before it, which show one line with the date in it. */
      const fq = pkg?.fix.find((x) => x.id === 'fq');
      if (fq) {
        const heldQ = ls.filter((l) => l.side === 'bought' && l.type === 'call' && upside.has(l) && l.expiry === String(fq.exp)).reduce((a, l) => a + l.n, 0);
        const act = `Buy ${fq.n}${pkg?.q?.more ? ' more' : ''} ${mon(String(fq.exp))} ${usdK(Number(fq.k))} calls`;
        thisWeek.push({ id: `${t}|buy|${fq.exp}`, t, kind: 'buy', face: 'dg', held: heldQ, action: act, act, alt: null,
          why: `${fq.short && fq.at != null ? `Makes the most at ↑${Number(fq.at).toFixed(1)}%` : 'Thin after Friday'} · ${mon(String(fq.exp))} calls ${heldQ} → ${heldQ + Number(fq.n)}`,
          cost: Math.round(Number(fq.n) * Number(fq.mid) * 100), credit: false, delta: Math.round(Number(fq.d) * spot), sh: dg?.sh ?? null });
      }
      /* Next Friday's sales wait for Friday (Nik, 20 Oct 2026: "should come on Friday or when one of
         them is closed, this is too early"). Before Friday only LEAPs with no call this week (one closed
         early, or never sold) get a row, for just that many; from Friday, everything left to sell. */
      const saleTime = today >= saleDay;
      const openWk = ls.filter((l) => l.side === 'sold' && l.type === 'call' && l.expiry === saleDay).reduce((a, l) => a + l.n, 0);
      const sellN = saleTime ? Math.max(0, leftAtm - rolledTo) : Math.max(0, Math.min(leftAtm, callTarget - openWk - doneAtm));
      if (atm && sellN > 0) thisWeek.push({ id: `${t}|sell|${targetExp}`, t, kind: 'sell', face: 'sold', held: doneAtm + doneOtm,
        action: `Sell ${sellN} ${usdK(atm.k)} calls · ${mdy(targetExp)}${earnWk ? ' · 1 SD, earnings' : ''}`,
        act: `Sell ${sellN} ${usdK(atm.k)} ${sellN === 1 ? 'call' : 'calls'}`,
        why: `${mdy(targetExp)}${earnWk ? ' · 1 SD, earnings' : ''} · fills calls to ${todo[t].cs + sellN}`,
        cost: Math.round(sellN * atm.mid * 100), credit: true, delta: Math.round(-(atm.delta ?? 0) * sellN * 100 * spot), sh: dg?.sh ?? null });
      /* Puts the same way: from Friday everything left; before it only what has no put this week. */
      const openWkP = ls.filter((l) => l.side === 'sold' && l.type === 'put' && l.expiry === saleDay).reduce((a, l) => a + l.n, 0);
      const putN = saleTime ? leftPuts : Math.max(0, Math.min(leftPuts, putTarget - openWkP - donePuts));
      if (put && putN > 0 && !putsPaused) thisWeek.push({ id: `${t}|put|${targetExp}`, t, kind: 'put', face: 'sold', held: donePuts,
        action: `Sell ${putN} ${usdK(put.k)} puts · ${mdy(targetExp)}`,
        act: `Sell ${putN} ${usdK(put.k)} ${putN === 1 ? 'put' : 'puts'}`,
        why: `${mdy(targetExp)} · fills puts to ${todo[t].ps + putN}`,
        cost: Math.round(putN * put.mid * 100), credit: true, delta: Math.round(-(put.delta ?? 0) * putN * 100 * spot), sh: dg?.sh ?? null });
      /* ── THE WAYS (handoff 31, 13c): the To do face as two blocks. Sell: next Friday's calls at the money
         (one per LEAP; on Friday that includes this week's in-the-money calls being rolled) and its puts at
         the put wall, each with that Friday's 1st and 2nd walls beside it. Buy: the delta still needed, at
         the quarterly's call wall by default, with its 2nd wall, the 1.5 SD strike and shares as other ways,
         each covering all of it; and that expiry's put walls, data only (Nik, 23 Oct 2026: "just show the
         data I can decide"). Delta is the whole book's, puts and shares in it. Each tile carries its own
         numbers: `d` the option's own delta (puts negative), `d15` it at the move price by Thursday. */
      ways[t] = (() => {
        const r4 = (v: number | null | undefined) => v == null ? null : Math.round(v * 1e4) / 1e4;
        const S15dn = sd && spot > 0 ? spot - SAFE_SD * sd : null;
        const quoted = (xs: CS[], k: number | null | undefined) => k == null ? null : xs.find((x) => Math.abs(x.k - k) < 1e-6 && x.mid > 0) ?? null;
        const gm = (v: number | null | undefined) => v == null ? null : Math.round(Math.abs(v));
        const tile = (id: string, c: CS | null, call: boolean, S: number | null, gx: number | null, was: number | null) => !c ? null : {
          id, k: c.k, mid: r2(c.mid), d: r4(c.delta), d15: S ? r4(dAt(S, c.k, targetExp, c.iv, call)) : null, g: gx, was };
        const wkNow = wk.now, wkAgo = wk.ago;
        /* Every name shows next Friday's walls, trade or not (Nik, 23 Oct 2026: "we can say nothing to
           trade in the grey box but still need to show for all"): a side with nothing left to sell sends
           n 0 and its walls, no pick (`pick` '' keeps builds 6 and 7 decoding). */
        const nCalls = atm ? sellN + (saleTime ? rolledTo : 0) : 0;
        const callWalls = [tile('w', quoted(calls, wkNow?.cw), true, S15, gm(wkNow?.cwg), wkAgo?.cw ?? null),
                           tile('w2', quoted(calls, wkNow?.cw2), true, S15, gm(wkNow?.cw2g), wkAgo?.cw2 ?? null)].filter(Boolean);
        const putWalls = [tile('w', quoted(puts, wkNow?.pw), false, S15dn, gm(wkNow?.pwg), wkAgo?.pw ?? null),
                          tile('w2', quoted(puts, wkNow?.pw2), false, S15dn, gm(wkNow?.pw2g), wkAgo?.pw2 ?? null)].filter(Boolean);
        const sellCalls = nCalls > 0 ? { n: nCalls, sold: doneAtm + doneOtm, rule: earnWk ? '1 SD' : 'ATM', pick: 'at',
            tiles: [tile('at', atm, true, S15, null, null), ...callWalls] }
          : callWalls.length ? { n: 0, sold: doneAtm + doneOtm, rule: earnWk ? '1 SD' : 'ATM', pick: '', tiles: callWalls } : null;
        const sellPuts = putsPaused && putTarget > 0 ? { paused: true, s50: r2(m50!.sma50), n: 0, sold: donePuts, pick: '', tiles: putWalls }
          : put && putN > 0 ? { n: putN, sold: donePuts, rule: wallPut ? '1st wall' : 'rule', pick: wallPut ? 'w' : 'at',
              tiles: [wallPut ? null : tile('at', put, false, S15dn, null, null), ...putWalls].filter(Boolean) }
          : putWalls.length ? { n: 0, sold: donePuts, pick: '', tiles: putWalls } : null;
        /* Buy calls: the need is the delta short at +1.5 SD by Thursday, or what lifts today's delta back to
           the floor, whichever is bigger (the fix's own sizing, so the wall tile equals the fix row). */
        const P = pkgIn, qq = P?.qq;
        let buyCalls: Row | null = null;
        if (P && qq && (P.short15 || P.thin)) {
          const thuNeed = P.short15 && P.d15 != null ? -P.d15 : 0, nowNeed = P.thin ? P.gap : 0;
          const basis = thuNeed >= nowNeed ? 'thu' : 'now', left = Math.ceil(Math.max(thuNeed, nowNeed));
          const hedges = pkg?.held.filter((h) => h.ty === 'oc' && h.stays) ?? [];
          const inn = Math.round(hedges.reduce((a, h) => a + (basis === 'thu' ? h.d15 : h.d), 0) + P.sh);
          const qw = wallsAt(t, String(qq.exp)), xs = qq.xs as Row[];
          const rowAt = (k: number | null | undefined) => k == null ? null : xs.find((x) => Math.abs(Number(x.strike) - k) < 1e-6) ?? null;
          const bt = (id: string, r: Row | null, gx: number | null, was: number | null) => {
            if (!r) return null;
            const k = Number(r.strike), mid = Number(r.mid), dl = Number(r.delta), iv = num(r.iv) ?? qq.iv;
            const dq15 = S15 ? dAt(S15, k, String(qq.exp), iv, true) : 0;
            const n = Math.max(thuNeed > 0 && dq15 > 0 ? Math.ceil(thuNeed / (100 * dq15)) : 0, nowNeed > 0 && dl > 0 ? Math.ceil(nowNeed / (100 * dl)) : 0);
            return n > 0 ? { id, k, mid: r2(mid), d: r4(dl), d15: r4(dq15), de: r4(basis === 'thu' ? dq15 : dl), n, cost: Math.round(n * mid * 100), g: gx, was } : null;
          };
          const tiles = [bt('w', rowAt(qw.now?.cw), gm(qw.now?.cwg), qw.ago?.cw ?? null), bt('w2', rowAt(qw.now?.cw2), gm(qw.now?.cw2g), qw.ago?.cw2 ?? null),
            bt('sd', rowAt(qq.sdK), null, null), { id: 'sh', k: 0, n: left, cost: Math.round(left * spot) }].filter(Boolean) as Row[];
          if (left > 0) buyCalls = { exp: qq.exp, need: inn + left, inn, left, basis, pick: tiles.some((x) => x.id === 'w') ? 'w' : 'sd', tiles };
        }
        /* Nothing to buy: the quarterly's call walls anyway, as data (left 0, no pick). */
        if (!buyCalls) {
          const qRows = upQuotes.filter((r) => r.ticker === t && r.tenor === 'q' && Number(r.mid) > 0);
          const qExp = qRows.length ? String(qRows[0].expiry) : null;
          const qw = qExp ? wallsAt(t, qExp) : null;
          const ct = (id: string, k: number | null | undefined, gx: number | null, was: number | null) => {
            const r = k == null ? null : qRows.find((x) => Math.abs(Number(x.strike) - k) < 1e-6);
            return r ? { id, k: Number(r.strike), mid: r2(Number(r.mid)), d: r4(num(r.delta)), g: gx, was } : null;
          };
          const tiles = qw ? [ct('w', qw.now?.cw, gm(qw.now?.cwg), qw.ago?.cw ?? null), ct('w2', qw.now?.cw2, gm(qw.now?.cw2g), qw.ago?.cw2 ?? null)].filter(Boolean) : [];
          if (tiles.length) buyCalls = { exp: qExp, need: 0, inn: 0, left: 0, basis: 'now', pick: '', tiles };
        }
        /* Buy puts: that expiry's put walls under the price, priced (chain-next 'qp'). No count, no pick. */
        const pExp = qq ? String(qq.exp) : null;
        const pRows = pExp ? upQuotes.filter((r) => r.ticker === t && r.tenor === 'qp' && String(r.expiry) === pExp && Number(r.mid) > 0) : [];
        const pw = pExp ? wallsAt(t, pExp) : null;
        const pt = (id: string, k: number | null | undefined, gx: number | null, was: number | null) => {
          const r = k == null || k >= spot ? null : pRows.find((x) => Math.abs(Number(x.strike) - k) < 1e-6);
          return r ? { id, k: Number(r.strike), mid: r2(Number(r.mid)), d: r4(num(r.delta)), g: gx, was } : null;
        };
        const ptiles = pw ? [pt('w', pw.now?.pw, gm(pw.now?.pwg), pw.ago?.pw ?? null), pt('w2', pw.now?.pw2, gm(pw.now?.pw2g), pw.ago?.pw2 ?? null)].filter(Boolean) : [];
        const buyPuts = ptiles.length ? { exp: pExp, held: ls.filter((l) => l.side === 'bought' && l.type === 'put').reduce((a, l) => a + l.n, 0), tiles: ptiles } : null;
        return { sell: { exp: targetExp, by: evalDay, mv: S15 == null ? null : r2(S15), mv_dn: S15dn == null ? null : r2(S15dn),
                         calls: sellCalls, puts: sellPuts },
                 buy: { calls: buyCalls, puts: buyPuts } };
      })();
      const wp = weekPlan(); if (wp) plans[t] = wp;
    }
    /* ── THE WEEK'S PLAN (handoff 32, 13e, 13g, 13h; Nik's rules, 25 Oct 2026). One function sizes the hedge so
       Gamma, To do and Δ Γ read the same numbers.
       The week being worked: this Friday's calls until Friday, then next Friday's. Its sale: one call per LEAP at
       the money, never gated by the walls (Nik: walls decide the hedge, not the sale); none in an earnings week.
       HEDGE CALLS at the hedge expiry's 1st call wall: the fewest that keep net delta at or above zero at every
       price from today up to +1.5 weekly SD (+2 SD when an Accelerator sits within one weekly SD above the
       strike), measured as of that week's Thursday close, counting what is held ("covered" when nothing more is
       needed, never a sell). INSURANCE PUTS at its 1st put wall: the name's ratio of the LEAPs (default 1:2)
       less the long puts held, cost in weeks of premium, a warning past 4. WEEKLY PUTS only above the 50-day,
       not in an earnings week, and by the nearest put wall under the price: a Floor sells the put cap just
       above it, Unclear sells half, an Accelerator pauses them (it gets hit first). HEDGE BUDGET: hedge calls
       and puts spread to their expiry under 25% of a week's premium, the puts named first when over. */
    function weekPlan(): Row | null {
      if (!(spot > 0) || !leapN) return null;
      const W = today >= saleDay ? targetExp : saleDay, byW = prevTrading(W);
      /* Earnings in W's week: the report lands after that week's sale (the Friday before W's, an after-the-close
         report that day counts) and before W's expiry (one after the close on the expiry day lands after it). */
      const saleW = lastTradingOnOrBefore(addDays(W, -7));
      const earnW = !!earnRow && (() => { const d = String(earnRow.report_date), amc = earnRow.report_time === 'amc';
        return (d > saleW || (d === saleW && amc)) && (d < W || (d === W && !amc)); })();
      const yrsW = (exp: string) => Math.max(1 / 365, (Date.parse(exp) - Date.parse(byW)) / 864e5 / 365);
      const dW = (S: number, K: number, exp: string, iv: number | null, call: boolean) => {
        const v = iv && iv > 0 ? iv : (ivRow?.iv ?? 0.4), dc = bsCall(S, K, yrsW(exp), v).delta; return call ? dc : dc - 1; };
      const rowsW = chainRows.filter((r) => r.ticker === t && String(r.expiry) === W && Number(r.mid) > 0);
      const csW = (side: string) => rowsW.filter((r) => r.side === side).map((r) => ({ k: Number(r.strike), mid: Number(r.mid), delta: num(r.delta), iv: num(r.iv) }))
        .sort((a, b) => a.k - b.k);
      const callsW = csW('call'), putsW = csW('put');
      const gW = gviews.get(`${t}|${W}`) ?? gviews.get(`${t}|weeklies`) ?? null;
      const wallsW = (gW?.walls ?? []) as Row[];
      const sdW = sd ?? (ivRow?.iv ? spot * ivRow.iv * Math.sqrt(5 / 252) : null);
      // The sale this week: what is left of one call per LEAP for W.
      const soldW = ls.filter((l) => l.side === 'sold' && l.type === 'call' && l.expiry === W).reduce((a, l) => a + l.n, 0);
      const doneW = saleDone.has(`${t}|${W}`);
      const nCalls = coverOf(t, leapN), leftW = earnW || doneW ? 0 : Math.max(0, nCalls - soldW);
      const atmW = callsW.find((x) => x.k >= spot) ?? null;
      const otmW = atmW ? callsW.find((x) => x.k >= Math.max(atmW.k * 1.0001, spot * 1.02)) ?? null : null;
      // An Accelerator within one weekly SD above the strike raises the target to 2 SD.
      const kSell = atmW?.k ?? (soldW ? Math.min(...ls.filter((l) => l.side === 'sold' && l.type === 'call' && l.expiry === W).map((l) => l.strike)) : spot);
      const accelAbove = sdW ? wallsW.find((w) => w.side === 'call' && w.label === 'accelerator' && w.k > kSell && w.k <= kSell + sdW) ?? null : null;
      const tSd = accelAbove ? 2 : SAFE_SD, tPx = sdW ? spot + tSd * sdW : null;
      // Everything still on at W's Thursday, plus the shares.
      const sh = sharesHeld.get(t) ?? 0;
      const onW = ls.filter((l) => l.expiry >= W);
      const sgn = (l: Leg) => (l.side === 'bought' ? 1 : -1);
      const netW = (S: number, sale: { k: number; n: number; iv: number | null }[]) => sh
        + onW.reduce((a, l) => a + sgn(l) * dW(S, l.strike, l.expiry, l.iv, l.type === 'call') * l.n * 100, 0)
        - sale.reduce((a, x) => a + dW(S, x.k, W, x.iv, true) * x.n * 100, 0);
      // The hedge expiry's walls and chains.
      const q = upQuotes.filter((r) => r.ticker === t && r.tenor === 'q' && Number(r.mid) > 0), qExp = q.length ? String(q[0].expiry) : null;
      const qp = qExp ? upQuotes.filter((r) => r.ticker === t && r.tenor === 'qp' && String(r.expiry) === qExp && Number(r.mid) > 0) : [];
      const gQ = qExp ? gviews.get(`${t}|${qExp}`) ?? null : null;
      const wq = (gQ?.walls ?? []) as Row[];
      const cWall = wq.find((w) => w.side === 'call' && w.rank === 1) ?? null, pWall = wq.find((w) => w.side === 'put' && w.rank === 1) ?? null;
      const oiQ = qExp ? wallsAt(t, qExp).now : null;   // the open-interest walls, when the tape has no view yet
      const hk0 = cWall?.k ?? (oiQ?.cw != null && oiQ.cw > spot ? oiQ.cw : null), pk0 = pWall?.k ?? (oiQ?.pw != null && oiQ.pw < spot ? oiQ.pw : null);
      /* A WALL TOO FAR IS NO HEDGE (Nik, 26 Oct 2026): the 1st wall only when it sits within twice the 1.5 SD move
         (the target's move for calls, 1.5 SD down for puts); otherwise the strike nearest that price. FIS's January
         1st call wall was 60 with FIS at 36.71 (delta 0.01, "Buy 34"); NFLX's put wall was 41 at 63. */
      const nearK = (rows: Row[], px: number) => rows.map((r) => Number(r.strike)).sort((a, b) => Math.abs(a - px) - Math.abs(b - px))[0] ?? null;
      const upMv = tPx != null ? tPx - spot : null, dnMv = sdW ? SAFE_SD * sdW : null;
      const hFar = hk0 != null && upMv != null && hk0 - spot > 2 * upMv, pFar = pk0 != null && dnMv != null && spot - pk0 > 2 * dnMv;
      const hk = hFar ? nearK(q, tPx!) : hk0, pk = pFar ? nearK(qp, spot - dnMv!) : pk0;
      const wallOf = (k: number | null, side: string) => k == null ? null : wq.find((w) => w.side === side && Math.abs(Number(w.k) - k) < 1e-6) ?? null;
      const hWall = hFar ? wallOf(hk, 'call') : cWall, pWall2 = pFar ? wallOf(pk, 'put') : pWall;
      const hRow = hk != null ? q.find((r) => Math.abs(Number(r.strike) - hk) < 1e-6) ?? null : null;
      const pRow = pk != null ? qp.find((r) => Math.abs(Number(r.strike) - pk) < 1e-6) ?? null : null;
      const grid = tPx ? Array.from({ length: 41 }, (_, i) => spot + (tPx - spot) * i / 40) : [spot];
      /* THE HEDGE FUNCTION: extra calls at the wall so the lowest net delta from today to the target is >= 0. */
      const hedgeFor = (sale: { k: number; n: number; iv: number | null }[]) => {
        if (!hRow) return null;
        const K = Number(hRow.strike), iv = num(hRow.iv);
        let add = 0, low = { px: spot, d: Infinity };
        for (const S of grid) {
          const n0 = netW(S, sale);
          if (n0 < low.d) low = { px: S, d: n0 };
          const dq = dW(S, K, String(hRow.expiry), iv, true);
          if (n0 < 0 && dq > 0) add = Math.max(add, Math.ceil(-n0 / (100 * dq)));
        }
        let lowAfter = Infinity;
        for (const S of grid) lowAfter = Math.min(lowAfter, netW(S, sale) + add * 100 * dW(S, K, String(hRow.expiry), iv, true));
        /* The curve for the Hedges card: net delta at that Thursday from 1.5 SD down to the target, now and with the
           calls added, [price, now, after]. */
        const lo = sdW ? spot - 1.5 * sdW : spot * 0.9, hi = tPx ?? spot * 1.1;
        const curve = Array.from({ length: 33 }, (_, i) => { const S = lo + (hi - lo) * i / 32, n0 = netW(S, sale);
          return [r2(S), Math.round(n0), Math.round(n0 + add * 100 * dW(S, K, String(hRow.expiry), iv, true))]; });
        return { add, low: { px: r2(low.px), d: Math.round(low.d) }, lowAfter: Math.round(lowAfter), curve };
      };
      const atmSale = atmW && leftW ? [{ k: atmW.k, n: leftW, iv: atmW.iv }] : [];
      const h = hedgeFor(atmSale);
      const heldQ = ls.filter((l) => l.side === 'bought' && l.type === 'call' && upside.has(l) && l.expiry > today).reduce((a, l) => a + l.n, 0);
      const weekPrem = (atmW ? atmW.mid * nCalls * 100 : 0) || 0;
      const weeksTo = (exp: string) => Math.max(1, (Date.parse(exp) - Date.parse(today)) / (7 * 864e5));
      // The sale's ways: ATM, slightly OTM, a split; each with the hedge calls it needs.
      const way = (id: string, legs: { k: number; n: number; mid: number; iv: number | null }[]) => {
        const hh = hedgeFor(legs.map((x) => ({ k: x.k, n: x.n, iv: x.iv })));
        return { id, legs: legs.map((x) => ({ k: x.k, n: x.n })), pct: r2((legs[0].k / spot - 1) * 100),
                 premium: Math.round(legs.reduce((a, x) => a + x.mid * x.n * 100, 0)), hedge: hh?.add ?? null };
      };
      const ways2 = !atmW || !leftW ? [] : [way('atm', [{ ...atmW, n: leftW }]),
        ...(otmW ? [way('otm', [{ ...otmW, n: leftW }])] : []),
        ...(otmW && leftW >= 2 ? [way('split', [{ ...atmW, n: Math.ceil(leftW / 2) }, { ...otmW, n: Math.floor(leftW / 2) }])] : [])];
      const wallAt = (k: number) => wallsW.find((w) => Math.abs(w.k - k) < 1e-6) ?? null;
      // Insurance puts.
      const ratio = putRatio(t), putsHeld = ls.filter((l) => l.side === 'bought' && l.type === 'put' && l.expiry > today).reduce((a, l) => a + l.n, 0);
      const putsTarget = Math.ceil(ratio * leapN - 1e-9), putsAdd = Math.max(0, putsTarget - putsHeld);
      const pCost = pRow ? Math.round(putsAdd * Number(pRow.mid) * 100) : null;
      const pWeeks = pCost != null && weekPrem > 0 ? r2(pCost / weekPrem) : null;
      // Weekly puts, by the nearest put wall under the price.
      const below = wallsW.filter((w) => w.side === 'put' && w.k < spot).sort((a, b) => b.k - a.k);
      const near = below[0] ?? null;
      const floorK = near && (near.label === 'floor' || near.label === 'unclear') ? near.k : null;
      const putK = floorK != null ? putsW.find((x) => x.k > floorK && x.k < spot) ?? null : null;
      const putWhy: string[] = [];
      if (putsPaused) putWhy.push('below50');
      if (earnW) putWhy.push('earnings');
      if (!near) putWhy.push('nowall');
      else if (near.label === 'accelerator') putWhy.push('accelerator');
      const half = near?.label === 'unclear';
      // The put cap for W's week (today's rule: 30% of the puts bought, overlay names half), none in its earnings week.
      const capW = earnW ? 0 : Math.floor(putsN * (pRule?.share ?? PUT_SHARE) + 0.5);
      const putsLeft = Math.max(0, capW - ls.filter((l) => l.side === 'sold' && l.type === 'put' && l.expiry === W).reduce((a, l) => a + l.n, 0));
      const putN = putWhy.length || !putK || putsLeft <= 0 ? 0 : Math.max(1, half ? Math.floor(putsLeft / 2) : putsLeft);
      // The hedge budget: both spread to their expiry, against a week's premium.
      const hCost = hRow && h ? h.add * Number(hRow.mid) * 100 : 0;
      const perWeek = (qExp ? hCost / weeksTo(qExp) + (pCost ?? 0) / weeksTo(qExp) : 0);
      const budgetPct = weekPrem > 0 ? perWeek / weekPrem * 100 : null;
      /* THIS WEEK (13f): the premium on what W's expiry sold against a week of decay on everything bought, each
         leg at its own IV (Black-Scholes now and 7 days on, same price). */
      const legPx = (l: Leg, T: number) => { const v = l.iv && l.iv > 0 ? l.iv : (ivRow?.iv ?? 0.4), c = bsCall(spot, l.strike, T, v).price;
        return l.type === 'call' ? c : c - spot + l.strike * Math.exp(-RATE * T); };
      const premWk = ls.filter((l) => l.side === 'sold' && l.expiry === W).reduce((a, l) => a + l.avg * l.n * 100, 0);
      const decWk = ls.filter((l) => l.side === 'bought' && l.expiry > today && l.n > 0).reduce((a, l) => {
        const T = Math.max(1 / 365, (Date.parse(l.expiry) - Date.parse(today)) / 864e5 / 365);
        return a + Math.max(0, legPx(l, T) - legPx(l, Math.max(1 / 365, T - 7 / 365))) * l.n * 100; }, 0);
      /* THE ROLL STORY (Nik, 28 Oct 2026: "more like a story... we don't select, we don't suggest"). The roll to
         next Friday (targetExp: what this Friday's sale writes; the same week as W from the sale day on), on the
         hedge rule's terms: one call per LEAP at the money, every leg still on at that week's Thursday, the target
         +1.5 weekly SD (+2 with an Accelerator just above the strike). Told in his order: the calls sold and what
         they could be at the target, what is bought, what insurance takes away, the net, then the delta still
         needed (the lowest point from today to the target, as the hedge rule counts it) and each hedge monthly's
         call walls with how many calls there would cover it. No pick. Delta in shares, signed. */
      const story = ((R: string) => {
        if (!sdW) return null;
        const byR = prevTrading(R), saleR = lastTradingOnOrBefore(addDays(R, -7));
        const yrsR = (exp: string) => Math.max(1 / 365, (Date.parse(exp) - Date.parse(byR)) / 864e5 / 365);
        const dR = (S: number, K: number, exp: string, iv: number | null, call: boolean) => {
          const v = iv && iv > 0 ? iv : (ivRow?.iv ?? 0.4), dc = bsCall(S, K, yrsR(exp), v).delta; return call ? dc : dc - 1; };
        const earnR = !!earnRow && (() => { const d = String(earnRow.report_date), amc = earnRow.report_time === 'amc';
          return (d > saleR || (d === saleR && amc)) && (d < R || (d === R && !amc)); })();
        const callsR = chainRows.filter((r) => r.ticker === t && String(r.expiry) === R && r.side === 'call' && Number(r.mid) > 0)
          .map((r) => ({ k: Number(r.strike), mid: Number(r.mid), delta: num(r.delta), iv: num(r.iv) })).sort((a, b) => a.k - b.k);
        const atmR = callsR.find((x) => x.k >= spot) ?? null;
        const soldR = ls.filter((l) => l.side === 'sold' && l.type === 'call' && l.expiry === R).reduce((a, l) => a + l.n, 0);
        const leftR = earnR || saleDone.has(`${t}|${R}`) ? 0 : Math.max(0, nCalls - soldR);
        const sale = atmR && leftR ? [{ k: atmR.k, n: leftR, iv: atmR.iv }] : [];
        const wallsR = ((gviews.get(`${t}|${R}`) ?? gviews.get(`${t}|weeklies`))?.walls ?? []) as Row[];
        const kR = atmR?.k ?? spot;
        const accR = wallsR.find((w) => w.side === 'call' && w.label === 'accelerator' && w.k > kR && w.k <= kR + sdW) ?? null;
        const sdR = accR ? 2 : SAFE_SD, pxR = spot + sdR * sdW;
        const onR = ls.filter((l) => l.expiry >= R);
        const netR = (S: number) => sh + onR.reduce((a, l) => a + sgn(l) * dR(S, l.strike, l.expiry, l.iv, l.type === 'call') * l.n * 100, 0)
          - sale.reduce((a, x) => a + dR(S, x.k, R, x.iv, true) * x.n * 100, 0);
        const gridR = Array.from({ length: 41 }, (_, i) => spot + (pxR - spot) * i / 40);
        const dNow = (l: Leg) => num(l.delta) ?? dR(spot, l.strike, l.expiry, l.iv, l.type === 'call');
        const grp = (xs: Leg[]) => xs.length ? { n: xs.reduce((a, l) => a + l.n, 0),
          now: Math.round(xs.reduce((a, l) => a + sgn(l) * dNow(l) * l.n * 100, 0)),
          at: Math.round(xs.reduce((a, l) => a + sgn(l) * dR(pxR, l.strike, l.expiry, l.iv, l.type === 'call') * l.n * 100, 0)) } : null;
        const sc0 = grp(onR.filter((l) => l.side === 'sold' && l.type === 'call'));
        const saleNow = sale.reduce((a, x) => a - (atmR?.delta ?? dR(spot, x.k, R, x.iv, true)) * x.n * 100, 0);
        const saleAt = sale.reduce((a, x) => a - dR(pxR, x.k, R, x.iv, true) * x.n * 100, 0);
        const soldCalls = { n: (sc0?.n ?? 0) + (sale[0]?.n ?? 0), held: sc0?.n ?? 0, sale: sale[0] ? { n: sale[0].n, k: sale[0].k } : null,
          now: Math.round((sc0?.now ?? 0) + saleNow), at: Math.round((sc0?.at ?? 0) + saleAt) };
        const leaps = grp(onR.filter(isLeap)), hedgeC = grp(onR.filter((l) => l.side === 'bought' && l.type === 'call' && upside.has(l)));
        const ins = grp(onR.filter((l) => l.side === 'bought' && l.type === 'put')), soldP = grp(onR.filter((l) => l.side === 'sold' && l.type === 'put'));
        const net = { now: Math.round(soldCalls.now + (leaps?.now ?? 0) + (hedgeC?.now ?? 0) + (ins?.now ?? 0) + (soldP?.now ?? 0) + sh),
                      at: Math.round(netR(pxR)) };
        let low = { px: spot, d: Infinity };
        for (const S of gridR) { const n0 = netR(S); if (n0 < low.d) low = { px: S, d: n0 }; }
        const need = low.d < 0 ? Math.ceil(-low.d) : 0;
        /* Each monthly's call walls above the price (the tape's view, else open interest), the two highest ranked
           within twice the target's move; per call, its delta at the low and at the target, and the count that
           keeps every price from today to the target at or above zero. */
        // The rungs only, 40 to 185 days: chain-next also stores the Risk face's nearer chains there (3 Nov 2026).
        const rungDays = (e: string) => (Date.parse(e) - Date.parse(today)) / 864e5;
        const exps = [...new Set(rungQuotes.filter((r) => r.ticker === t).map((r) => String(r.expiry)))]
          .filter((e) => rungDays(e) >= 39 && rungDays(e) <= 186).sort();
        const months = exps.map((exp) => {
          const qs = rungQuotes.filter((r) => r.ticker === t && String(r.expiry) === exp && Number(r.mid) > 0);
          const quote = (k: number) => qs.find((r) => Math.abs(Number(r.strike) - k) < 1e-6) ?? null;
          const gv = gviews.get(`${t}|${exp}`);
          const ws = (gv
            ? ((gv.walls ?? []) as Row[]).filter((w) => w.side === 'call' && w.k > spot).sort((a, b) => a.rank - b.rank)
                .map((w) => ({ k: Number(w.k), label: (w.label ?? null) as string | null, conf: num(w.conf), rank: Number(w.rank) }))
            : (() => { const o = wallsAt(t, exp).now; return [o?.cw, o?.cw2].filter((k): k is number => k != null && k > spot)
                .map((k, i) => ({ k, label: null as string | null, conf: null as number | null, rank: i + 1 })); })())
            .filter((w) => w.k - spot <= 2 * (pxR - spot) && quote(w.k)).slice(0, 2);
          const walls = ws.map((w) => {
            const q0 = quote(w.k)!, iv = num(q0.iv), mid = Number(q0.mid);
            let n = 0;
            for (const S of gridR) { const n0 = netR(S), dq = dR(S, w.k, exp, iv, true);
              if (n0 < 0 && dq > 0) n = Math.max(n, Math.ceil(-n0 / (100 * dq))); }
            return { ...w, mid: r2(mid), d_now: Math.round(100 * (num(q0.delta) ?? 0)), d_low: Math.round(100 * dR(low.px, w.k, exp, iv, true)),
                     d_at: Math.round(100 * dR(pxR, w.k, exp, iv, true)), n, cost: Math.round(n * mid * 100) };
          });
          const held = ls.filter((l) => l.side === 'bought' && l.type === 'call' && upside.has(l) && l.expiry === exp).map((l) => ({ k: l.strike, n: l.n }));
          return { exp, days: Math.round((Date.parse(exp) - Date.parse(today)) / 864e5), walls, held, oi_only: !gv };
        }).filter((m) => m.walls.length || m.held.length);
        return { week: R, by: byR, earnings: earnR, target: { sd: sdR, px: r2(pxR), pct: r2((pxR / spot - 1) * 100) },
          accel: accR ? { k: accR.k } : null, spot: r2(spot),
          sold_calls: soldCalls, sold_puts: soldP, leaps, hedge_calls: hedgeC, insurance: ins, shares: sh || null, net,
          low: { px: r2(low.px), d: Math.round(low.d) }, need, months,
          by_shares: { n: need, cost: Math.round(need * spot) } };
      })(targetExp);
      /* RISK (block 13i; Nik, 3 Nov 2026: "your hedge rule", "your hedge pick"). The Positions Risk face reads the
         hedge function's own terms, so the two never disagree: net delta at W's Thursday close on the hedge grid,
         today's price to the target (+1.5 weekly SD, +2 with an Accelerator just above the sale), W's planned sale
         counted while it is not placed. The low, the need (the low turned positive, plus 1) and the first price
         where it goes short. Then the saved walls on the next three weeklies and four monthlies from W on: the
         biggest call wall, the biggest put wall and the biggest Accelerator besides, each under its tape label
         (open interest when the tape has no view); per wall the calls at its strike that keep the whole line at or
         above zero (the hedge function's count), their cost and the line after. Yours = what is sold or held on
         that chain, LEAPS left out. The default way is the hedge's own pick. */
      const risk = (() => {
        if (!tPx || !sdW) return null;
        const line = grid.map((S) => netW(S, atmSale));
        let li = 0; line.forEach((v, i) => { if (v < line[li]) li = i; });
        const low = line[li], lowPx = grid[li], need = low < 0 ? Math.ceil(-low) + 1 : 0;
        const firstShort = line.findIndex((v) => v < 0);
        // The expiries the name lists (its chains or its saved walls) from W on: a calendar Friday it does not list
        // (NKE has no February monthly) is not a column.
        const wdOf = (e: string) => new Date(e + 'T12:00:00Z').getUTCDay();
        const isMonthly = (e: string) => { const d = Number(e.slice(8, 10)), wd = wdOf(e); return (wd === 5 && d >= 15 && d <= 21) || (wd === 4 && d >= 14 && d <= 20); };
        const listed = [...new Set([...rungQuotes.filter((r) => r.ticker === t).map((r) => String(r.expiry)),
          ...[...gviews.keys()].filter((k) => k.startsWith(t + '|')).map((k) => k.slice(t.length + 1)).filter((v) => /^\d{4}-\d{2}-\d{2}$/.test(v))])]
          .filter((e) => e >= W && (wdOf(e) === 5 || wdOf(e) === 4)).sort();
        const weeklies = listed.filter((e) => !isMonthly(e)).slice(0, 3), monthlies = listed.filter(isMonthly).slice(0, 4);
        const quote = (e: string, k: number) => rungQuotes.find((r) => r.ticker === t && String(r.expiry) === e && Math.abs(Number(r.strike) - k) < 1e-6 && Number(r.mid) > 0)
          ?? chainRows.find((r) => r.ticker === t && String(r.expiry) === e && r.side === 'call' && Math.abs(Number(r.strike) - k) < 1e-6 && Number(r.mid) > 0) ?? null;
        const byRank = (a: Row, b: Row) => Number(a.rank) - Number(b.rank);
        const col = (e: string, weekly: boolean) => {
          const gv = gviews.get(`${t}|${e}`);
          const vw = (gv?.walls ?? []) as Row[];
          const cw = vw.filter((w) => w.side === 'call').sort(byRank)[0], pw = vw.filter((w) => w.side === 'put').sort(byRank)[0];
          // The biggest Accelerator besides, unless the biggest call or put wall is one already.
          const aw = [cw, pw].some((w) => w?.label === 'accelerator') ? null
            : vw.filter((w) => w.label === 'accelerator' && w !== cw && w !== pw).sort(byRank)[0];
          const o = gv ? null : wallsAt(t, e).now;
          const ws: Row[] = gv ? ([cw, aw, pw].filter(Boolean) as Row[]).map((w) => ({ k: Number(w.k), side: w.side, label: w.label ?? 'unclear', conf: num(w.conf) }))
            : [o?.cw != null ? { k: Number(o.cw), side: 'call', label: 'ceiling', conf: null } : null,
               o?.pw != null ? { k: Number(o.pw), side: 'put', label: 'floor', conf: null } : null].filter(Boolean) as Row[];
          const walls: Row[] = ws.map((w) => {
            const q0 = quote(e, Number(w.k)), iv = q0 ? num(q0.iv) : null, mid = q0 ? Number(q0.mid) : null;
            const K = Number(w.k), dLow = q0 ? dW(lowPx, K, e, iv, true) : null;
            let n = 0;
            if (q0 && need > 0) for (let i = 0; i < grid.length; i++) {
              const dq = dW(grid[i], K, e, iv, true);
              if (line[i] < 0 && dq > 0) n = Math.max(n, Math.ceil(-line[i] / (100 * dq)));
            }
            // No call quote at that strike (outside the stored band): no count, said so; a quote whose delta at the
            // low is under .02 is too far out to cover it.
            const far = need > 0 && !!q0 && (!(dLow != null && dLow >= 0.02) || n > 500);
            if (far || !q0) n = 0;
            const after = n ? line.map((v, i) => Math.round(v + n * 100 * dW(grid[i], K, e, iv, true))) : null;
            const held = ls.filter((l) => l.side === 'bought' && l.type === 'call' && l.expiry === e && Math.abs(l.strike - K) < 1e-6).reduce((a, l) => a + l.n, 0);
            return { ...w, quoted: !!q0, mid: mid == null ? null : r2(mid), d_low: dLow == null ? null : Math.round(dLow * 100) / 100, n, far, cost: mid == null ? null : Math.round(n * mid * 100),
                     after, low_after: after ? Math.min(...after) : null, held };
          });
          const yours = ls.filter((l) => l.expiry === e && !isLeap(l)).map((l) => ({ k: l.strike, n: l.n, side: l.side, type: l.type }));
          return { e, days: Math.round((Date.parse(e) - Date.parse(today)) / 864e5), weekly, oi: !gv && walls.length > 0, walls, yours };
        };
        const cols = [...weeklies.map((e) => col(e, true)), ...monthlies.map((e) => col(e, false))];
        const pe = hRow ? String(hRow.expiry) : null, pc = pe ? cols.find((c) => c.e === pe) : null;
        const pw0 = pc ? pc.walls.find((w) => Math.abs(Number(w.k) - Number(hk)) < 1e-6) ?? pc.walls.find((w) => w.side === 'call') ?? null : null;
        return { week: W, by: byW, spot: r2(spot), target: { sd: tSd, px: r2(tPx) }, accel: accelAbove ? { k: accelAbove.k } : null,
          sale: atmSale[0] ? { k: atmSale[0].k, n: atmSale[0].n } : null,
          px: grid.map(r2), d: line.map((v) => Math.round(v)),
          low: { px: r2(lowPx), d: Math.round(low) }, need, short: firstShort >= 0 ? r2(grid[firstShort]) : null,
          cols, pick: pc && pw0 ? { e: pc.e, k: Number(pw0.k) } : null,
          shares: need ? { n: need, cost: Math.round(need * spot) } : null };
      })();
      return {
        story, risk,
        week: W, by: byW, sd: sdW == null ? null : r2(sdW), earnings: earnW,
        sell: { n: nCalls, sold: soldW, left: leftW, done: doneW, pick: 'atm', ways: ways2,
                wall: atmW ? wallAt(atmW.k) : null, accel: accelAbove ? { k: accelAbove.k, conf: accelAbove.conf } : null },
        hedge: hRow ? { exp: String(hRow.expiry), k: Number(hRow.strike), mid: r2(Number(hRow.mid)), delta: num(hRow.delta),
          label: hWall?.label ?? null, conf: hWall?.conf ?? null, oiOnly: !hFar && !cWall, held: heldQ, add: h?.add ?? 0, covered: (h?.add ?? 0) === 0,
          /* 'sd' when the 1st wall was too far and the strike is the one nearest the target price. */
          pick: hFar ? 'sd' : 'wall', wallK: hk0,
          target: { sd: tSd, px: tPx == null ? null : r2(tPx), pct: tPx == null ? null : r2((tPx / spot - 1) * 100) },
          low: h?.low ?? null, lowAfter: h?.lowAfter ?? null, curve: h?.curve ?? null, cost: Math.round(hCost),
          weeks: weekPrem > 0 ? r2(hCost / weekPrem) : null,
          /* The calls needed with nothing more sold this week: the app shows it the moment Done for this week is
             tapped, before this run sees the row. */
          addNow: hedgeFor([])?.add ?? 0 } : null,
        insurance: pRow ? { exp: String(pRow.expiry), k: Number(pRow.strike), mid: r2(Number(pRow.mid)), delta: num(pRow.delta),
          label: pWall2?.label ?? null, conf: pWall2?.conf ?? null, oiOnly: !pFar && !pWall, ratio, target: putsTarget, held: putsHeld, add: putsAdd,
          pick: pFar ? 'sd' : 'wall', wallK: pk0,
          cost: pCost, weeks: pWeeks, warn: pWeeks != null && pWeeks > 4 } : null,
        puts: { n: putN, k: putK?.k ?? null, mid: putK ? r2(putK.mid) : null, half, why: putWhy, cap: capW,
                wall: near ? { k: near.k, label: near.label, conf: near.conf } : null, s50: m50 ? r2(m50.sma50) : null },
        budget: budgetPct == null ? null : { pct: r2(budgetPct), over: budgetPct > 25, perWeek: Math.round(perWeek), premium: Math.round(weekPrem) },
        recheck: { above: wallsW.find((w) => w.side === 'call' && w.rank === 1)?.k ?? null, below: near?.k ?? null },
        /* W's walls for Δ Γ's axis: strike, side, label (top two each side). */
        walls: wallsW.filter((w) => w.rank <= 2).map((w) => ({ k: w.k, side: w.side, label: w.label, rank: w.rank })),
        wk: { prem: Math.round(premWk), dec: Math.round(decWk) },
        /* LEAPS under 0.70 delta: the roll-down to about 0.75 (option B). */
        leaps: [...rollDown.entries()].filter(([k]) => k.startsWith(t + '|')).map(([, v]) => v),
        regime: gW?.regime ?? null, flip: gW?.flip ?? null, coverage: gW?.coverage ?? null, gday: gday.get(t) ?? null,
      };
    }
    /* ── INSIGHTS (handoff 28, 14c): six plain points from the reads, written by fixed sentence
       rules (Nik, 20 Oct 2026), in the order the strategy cares about, the last always delta, read
       from the same book as the card (`dg`). _Underscores_ mark the few words the app underlines. */
    const insights = (() => {
      const r0 = readsOf.get(t);
      if (!r0 || !(spot > 0)) return null;
      const R = r0.reads as Row, T = (R.thesis ?? {}) as Row, I = (R.inputs ?? {}) as Row;
      const nm = shortName.get(t) ?? t, usd = (v: number) => '$' + (v >= 100 ? Math.round(v).toString() : v.toFixed(2));
      const usd0 = (v: number) => '$' + Math.round(v).toString(), pc = (v: number) => `${Math.round(Math.abs(v))}%`;
      const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
      const and = (xs: string[]) => xs.length < 2 ? (xs[0] ?? '') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1);
      const weeksTo = (iso: string) => Math.round((Date.parse(iso) - Date.parse(today)) / (7 * 864e5));
      const F0 = R.fundamentals as Row | undefined;
      const fund = (): [string, string] => {
        if (!F0) return ['Fundamentals are not in yet.', 'There is no analyst target or model value for this name.'];
        const lead = F0.read === 'bullish' ? 'Fundamentals are bullish.' : F0.read === 'bearish' ? 'Fundamentals are bearish.' : 'Fundamentals are neutral.';
        const a = num(F0.analyst), m = num(F0.model), v = num(F0.value);
        let b = a != null && m != null ? `Analysts see about _${usd0(a)}_ and our model about _${usd0(m)}_.` : a != null ? `Analysts see about _${usd0(a)}_.` : m != null ? `Our model sees about _${usd0(m)}_.` : '';
        if (v != null) { const d = (v / spot - 1) * 100;
          b += `${b ? ' ' : ''}Fair value sits at ${usd(v)}, ${Math.abs(d) < 1 ? 'about today\'s price' : `_${pc(d)} ${d >= 0 ? 'above' : 'below'}_ today's price`}.`; }
        return [lead, b];
      };
      const tech = (): [string, string] => {
        const rd = (R.technicals as Row | undefined)?.read;
        const lead = rd === 'bullish' ? 'Technicals are bullish.' : rd === 'bearish' ? 'Technicals are bearish.' : 'Technicals are mixed.';
        const xs = [[10, num(T.sma10)], [50, num(T.sma50)], [100, num(T.sma100)], [200, num(T.sma200)]].filter((x) => x[1] != null) as [number, number][];
        const up = xs.filter((x) => spot > x[1]).map((x) => String(x[0])), dn = xs.filter((x) => spot <= x[1]).map((x) => String(x[0]));
        const b = !xs.length ? '' : !dn.length ? `${nm} trades above all its ${and(up)}-day averages.`
          : !up.length ? `${nm} trades _below_ its ${and(dn)}-day averages.`
          : `${nm} trades above its ${and(up)}-day average${up.length > 1 ? 's' : ''} but still _below the ${and(dn)}-day_.`;
        return [lead, b];
      };
      const trend = (): [string, string] => {
        const rd = (R.momentum as Row | undefined)?.read;
        const lead = rd === 'bearish' ? 'The trend is still down.' : rd === 'bullish' ? 'The trend is up.' : 'The trend is mixed.';
        const w5 = num(I.w5), y = num(T.chg252), s200 = num(T.sma200), s200a = num(T.sma200_21);
        const wk = w5 != null ? `It is ${w5 >= 0 ? 'up' : 'down'} ${pc(w5 * 100)} this week` : '';
        const yr = y != null ? `_${y >= 0 ? 'up' : 'down'} ${pc(y)} over the year_` : '';
        const line = s200 != null && s200a != null ? ` ${spot < s200 ? 'under' : 'over'} a ${s200 < s200a ? 'falling' : 'rising'} 200-day line` : '';
        const joint = wk && yr ? (Math.sign(w5!) !== Math.sign(y!) ? ', but ' : ', and ') : '';
        return [lead, wk || yr ? cap(`${wk}${joint}${yr}${line}.`) : ''];
      };
      const hist = (): [string, string] => {
        const rd = String((R.history as Row | undefined)?.read ?? '');
        const lead = rd === 'stretched up' ? 'It is stretched up.' : rd === 'stretched down' ? 'It is stretched down.'
          : rd === 'flat' ? 'It is moving sideways.' : rd === 'down' ? 'It is drifting lower.' : rd === 'up' ? 'It is drifting higher.'
          : rd ? cap(`It is ${rd}.`) : 'History is not in yet.';
        const c5 = num(T.close5), lo = num(T.m_lo), hi = num(T.m_hi);
        /* The lead and its first sentence say the same thing: a stretched read is about the last 5
           days, any other about the month (LULU read "moving sideways" over "+6% in 5 days"). */
        const fact = String((R.history as Row | undefined)?.fact ?? '');
        let b = rd.startsWith('stretched') ? (c5 != null ? `${usd(c5)} to ${usd(spot)} in 5 days.` : '') : fact ? cap(fact.replace(/\.$/, '')) + '.' : '';
        if (lo != null && hi != null && hi > lo) { const f = (spot - lo) / (hi - lo);
          b += `${b ? ' ' : ''}It sits at the _${f >= 2 / 3 ? 'top' : f <= 1 / 3 ? 'bottom' : 'middle'} of the month's range_, ${usd(lo)} to ${usd(hi)}.`; }
        return [lead, b];
      };
      const opts = (): [string, string] => {
        const iv = num(I.iv), rich = num(I.rich), u = num(T.iv_usual), skip = (R.iv as Row | undefined)?.read === 'skip', rank = num(I.iv_rank);
        const lead = skip || (rich != null && rich < 0.9) ? 'Options pay little.' : rich != null && rich >= 1.2 ? 'Options pay well.' : 'Options pay fairly.';
        if (iv == null) return [lead, ''];
        /* Low for the name over the year: say so, never "rich" under "pay little". */
        if (skip) return [lead, `Implied volatility is ${pc(iv * 100)}${u != null ? ` against a usual ${pc(u * 100)}` : ''}, _near the low end of its year_${rank != null ? ` (rank ${Math.round(rank)})` : ''}.`];
        const how = rich == null ? '' : rich >= 1.2 ? ', so premium is _rich_ for how much it really moves' : rich < 0.9 ? ', so premium is _thin_ for how much it moves' : ', about fair for how much it moves';
        return [lead, `Implied volatility is ${pc(iv * 100)}${u != null ? ` against a usual ${pc(u * 100)}` : ''}${how}.`];
      };
      const events = (): [string, string] => {
        const ne = I.next_earnings ? String(I.next_earnings) : null, ex = I.ex_div ? String(I.ex_div) : null;
        if (earnWk && earnRow) return ['Earnings land before the expiry.', `${nm} reports on _${mdy(String(earnRow.report_date))}_, before the ${mdy(targetExp)} expiry.`];
        if (ex && ex > today && ex <= targetExp) return ['It goes ex-dividend before the expiry.', `The ex-dividend date is _${mdy(ex)}_${I.ex_div_estimated ? ' (estimated)' : ''}.`];
        const next = [ne ? { d: ne, t: 'earnings' } : null, ex && ex > today ? { d: ex, t: 'ex-dividend' } : null].filter(Boolean).sort((a, b) => a!.d.localeCompare(b!.d))[0];
        return ['No events this week.', `Nothing lands before Friday.${next ? ` The next one is ${next.t} on _${mdy(next.d)}_, about ${weeksTo(next.d)} week${weeksTo(next.d) === 1 ? '' : 's'} away.` : ''}`];
      };
      const delta = (): [string, string] => {
        if (!dg) return ['Delta is not in yet.', ''];
        const f1 = (v: number) => (v % 1 ? v.toFixed(1) : String(v));
        if (dg.needs) return [dg.sh != null ? 'Delta is too thin.' : 'Delta is getting thin.',
          `A normal week's move, about +${f1(dg.m1!)}%, leaves _less than half_ of today's delta${dg.sh != null ? `, and _each rise past +${f1(dg.sh)}% costs you_.` : '. It still gains through a 10% rise.'}`];
        if (dg.sh != null) return ['Delta holds this week.', `It stays long through a normal week's move of about +${f1(dg.m1 ?? 0)}% and _makes the most at +${f1(dg.sh)}%_.`];
        if (dg.thin != null) return ['Delta holds this week.', `It stays long through a normal week's move of about +${f1(dg.m1 ?? 0)}%, gets _thin after +${f1(dg.thin)}%_ and still gains through 10%.`];
        return ['Delta is on target.', 'It stays _long all the way to a 10% jump_.'];
      };
      /* ── Handoff 32 (14d): six tagged points in the design's order (events, range, hedge, walls, premium,
         trend), each tagged for selling calls: Helps · Watch · Neutral · Hurts puts. Rules decide the facts, the
         tags and the verdict (Nik's rule 9); a model may write the sentences later and a check keeps its numbers.
         `kind` names the variant, so the All page can tell what changed since the last session. */
      const p = plans[t] as Row | undefined;
      const f1 = (v: number) => (Math.abs(v % 1) > 1e-9 ? v.toFixed(1) : String(v));
      type P2 = { key: string; kind: string; tag: string; lead: string; body: string };
      const v2: P2[] = [];
      { const [, body] = events();
        const ex = I.ex_div ? String(I.ex_div) : null;
        const kind = earnWk && earnRow ? 'earnings' : ex && ex > today && ex <= targetExp ? 'exdiv' : 'none';
        v2.push({ key: 'events', kind, tag: kind === 'none' ? 'Helps' : 'Watch',
          lead: kind === 'earnings' ? 'Earnings land before the expiry' : kind === 'exdiv' ? 'Ex-dividend before the expiry' : 'No events this week',
          body: kind === 'earnings' ? `${body} No weeklies that week.` : kind === 'exdiv' ? `${body} Calls in the money can be assigned the day before.` : body }); }
      { const rd = String((R.history as Row | undefined)?.read ?? ''), lo = num(T.m_lo), hi = num(T.m_hi), c5 = num(T.close5);
        const f = lo != null && hi != null && hi > lo ? (spot - lo) / (hi - lo) : null;
        const where = f == null ? '' : ` and sits at the _${f >= 2 / 3 ? 'top' : f <= 1 / 3 ? 'bottom' : 'middle'} of the month's range_, ${usd(lo!)} to ${usd(hi!)}`;
        const moved = c5 != null ? `${nm} ${spot < c5 ? 'fell' : 'rose'} from ${usd(c5)} to ${usd(spot)} in 5 days` : `${nm} is at ${usd(spot)}`;
        // A real move is 3% or more in 5 days; less is the range talking, not a stretch.
        const m5 = c5 != null && c5 > 0 ? (spot / c5 - 1) * 100 : 0;
        if (rd === 'stretched down' || (f != null && f <= 1 / 3 && m5 <= -3))
          v2.push({ key: 'range', kind: 'bounce', tag: 'Watch', lead: 'A bounce is the main risk', body: `${moved}${where}. Stocks this stretched often snap back, and a snap-back is what hurts short calls.` });
        else if (rd === 'stretched up' || (f != null && f >= 2 / 3 && m5 >= 3))
          v2.push({ key: 'range', kind: 'run', tag: 'Watch', lead: 'It is running at the calls', body: `${moved}${where}. A run that keeps going is what hurts short calls.` });
        else if (f != null && f >= 2 / 3)
          v2.push({ key: 'range', kind: 'high', tag: 'Neutral', lead: 'It sits near the top of its range', body: `${moved}${where}. A break above the month's high would press on the calls.` });
        else v2.push({ key: 'range', kind: 'sideways', tag: 'Helps', lead: 'It is moving sideways', body: `${moved}${where}. Sideways weeks are where short calls earn most.` }); }
      if (p?.hedge) { const h = p.hedge as Row, tg = h.target as Row;
        const thr = `+${f1(Number(tg.sd))} SD${tg.pct != null ? ` (+${f1(Number(tg.pct))}%)` : ''}`;
        if (Number(h.add) > 0) v2.push({ key: 'hedge', kind: 'thin', tag: 'Watch',
          lead: dg?.thin25 != null ? `Your hedge is thin past +${f1(dg.thin25)}%` : 'Your hedge is thin',
          body: `You stay long through ${dg?.m1 != null ? `a normal week's move, +${f1(dg.m1)}%` : 'a normal week'}.${dg?.sh != null ? ` Past +${f1(dg.sh)}% each rise costs you.` : ''}`
            + ` Buying ${h.add} ${mdy(String(h.exp))} calls, about ${fK(Number(h.cost))}, keeps you safe through ${thr}. It is in To do.` });
        else v2.push({ key: 'hedge', kind: 'covered', tag: 'Helps', lead: 'The hedge covers a big week',
          body: `With the ${h.held} ${mdy(String(h.exp))} calls held, delta stays positive through ${thr}.` }); }
      { const ws = (p?.walls ?? []) as Row[], c1 = ws.find((w) => w.side === 'call' && w.rank === 1);
        const pw = ws.filter((w) => w.side === 'put' && w.rank <= 2).sort((a, b) => b.k - a.k);
        if (c1 || pw.length) {
          const lbl = (l: string) => l === 'ceiling' ? 'Ceiling' : l === 'floor' ? 'Floor' : l === 'accelerator' ? 'Accelerator' : 'Unclear';
          const vs = (k: number) => `${f1(Math.round(Math.abs(k / spot - 1) * 1000) / 10)}% ${k >= spot ? 'above' : 'below'}`;
          const cl = String(c1?.label ?? ''), pl = String(pw[0]?.label ?? '');
          const lid = cl === 'ceiling' ? 'Calls have a lid' : cl === 'accelerator' ? 'Rallies can run' : 'No clear lid';
          const flo = pl === 'floor' ? 'puts have a floor' : pl === 'accelerator' ? 'puts have no floor' : 'no clear floor';
          let body = c1 ? `The ${c1.k} call wall is ${cl === 'unclear' ? 'Unclear' : `a _${lbl(cl)}_`}, ${vs(Number(c1.k))}`
            + (cl === 'ceiling' ? ', so rallies should stall there.' : cl === 'accelerator' ? ', so a rally can speed up through it.' : '.') : '';
          if (pw.length) { const grp = pw.filter((w) => w.label === pl), ks = grp.map((w) => String(w.k)), many = ks.length > 1;
            body += `${body ? ' ' : ''}The ${and(ks)} put wall${many ? 's' : ''} below price ${many ? 'are' : 'is'} ${pl === 'unclear' ? 'Unclear' : many ? lbl(pl) + 's' : 'a ' + lbl(pl)}`
              + (pl === 'accelerator' ? ', so a further drop can speed up.' : pl === 'floor' ? ', so drops should slow there.' : '.'); }
          v2.push({ key: 'walls', kind: `${cl}|${pl}`, tag: cl === 'accelerator' || pl === 'accelerator' ? 'Watch' : cl === 'ceiling' && pl === 'floor' ? 'Helps' : 'Neutral',
            lead: `${lid}, ${flo}`, body }); } }
      { const iv = num(I.iv), rich = num(I.rich), u = num(T.iv_usual), skip = (R.iv as Row | undefined)?.read === 'skip';
        if (iv != null) { const hv = rich ? iv / rich : null;
          const vsU = u == null ? '' : Math.abs(iv - u) < 0.02 ? `, about its usual ${pc(u * 100)}` : `, ${iv < u ? 'below' : 'above'} its usual ${pc(u * 100)}`;
          const kind = skip || (rich != null && rich < 0.9) ? 'thin' : rich != null && rich >= 1.2 ? 'rich' : 'fair';
          v2.push({ key: 'premium', kind, tag: kind === 'rich' ? 'Helps' : kind === 'thin' ? 'Watch' : 'Neutral',
            lead: kind === 'rich' ? 'Premium is rich' : kind === 'thin' ? 'Premium is thin' : 'Premium is fair, not rich',
            body: `Implied volatility is ${pc(iv * 100)}${vsU}.` + (hv != null ? ` ${nm} has actually moved _${pc(hv * 100)}_ a year, so selling ${iv >= hv ? 'still pays' : 'pays less than the moves cost'}.` : '') }); } }
      { const xs = [[10, num(T.sma10)], [50, num(T.sma50)], [100, num(T.sma100)], [200, num(T.sma200)]].filter((x) => x[1] != null) as [number, number][];
        const below = xs.filter((x) => spot <= x[1]).map((x) => String(x[0])), above = xs.filter((x) => spot > x[1]).map((x) => String(x[0]));
        const s50 = num((p?.puts as Row | undefined)?.s50) ?? num(T.sma50);
        if (s50 != null && spot < s50) v2.push({ key: 'trend', kind: 'down', tag: 'Hurts puts', lead: 'The trend is down',
          body: `${nm} trades _below_ its ${and(below)}-day average${below.length > 1 ? 's' : ''}, under the 50-day at ${usd(s50)}.` });
        else if (xs.length && !below.length) v2.push({ key: 'trend', kind: 'up', tag: 'Helps', lead: 'The trend is up',
          body: `${nm} trades above its ${and(above)}-day averages, so weekly puts can sell at the Floor.` });
        else if (xs.length) v2.push({ key: 'trend', kind: 'mixed', tag: 'Neutral', lead: 'The trend is mixed',
          body: `${nm} trades above its ${and(above)}-day average${above.length > 1 ? 's' : ''} but below the ${and(below)}-day.` }); }
      const longTerm = (() => { const a = num(F0?.analyst); if (a == null) return null; const d = (a / spot - 1) * 100;
        return `Analysts' average target is _${usd0(a)}_, ${pc(d)} ${d >= 0 ? 'above' : 'below'} today. That ${d >= 0 ? 'supports holding' : 'is a warning for'} your long calls, but it says nothing about this week's short calls.`; })();
      // The verdict and its chips, from the week's plan.
      const sellL = Number(p?.sell?.left ?? 0), sold = Number(p?.sell?.sold ?? 0), putN = Number(p?.puts?.n ?? 0);
      const calls = !p ? 'none' : p.earnings ? 'earnings' : sellL > 0 ? 'todo' : sold > 0 ? 'done' : 'none';
      const puts = !p ? 'none' : putN > 0 ? 'todo' : ((p.puts?.why ?? []) as string[]).length ? 'paused' : 'none';
      const hedgeS = !p?.hedge ? 'none' : Number(p.hedge.add) > 0 ? 'thin' : 'covered';
      const evK = v2.find((x) => x.key === 'events')?.kind ?? 'none';
      const parts = [calls === 'todo' ? `sell ${sellL} call${sellL === 1 ? '' : 's'}` : calls === 'done' ? `hold the ${sold} calls you sold` : calls === 'earnings' ? 'skip the weeklies for earnings' : null,
        puts === 'todo' ? `sell ${putN} put${putN === 1 ? '' : 's'}` : puts === 'paused' ? 'keep puts paused' : null,
        hedgeS === 'thin' ? 'top up the hedge' : null].filter(Boolean) as string[];
      const chips = [
        { k: 'Calls', v: calls === 'todo' ? `${sellL} to sell` : calls === 'earnings' ? 'skip, earnings' : calls, tone: calls === 'done' ? 'good' : calls === 'todo' ? 'todo' : 'quiet' },
        { k: 'Puts', v: puts === 'todo' ? `${putN} to sell` : puts, tone: puts === 'todo' ? 'todo' : 'quiet' },
        { k: 'Hedge', v: hedgeS, tone: hedgeS === 'thin' ? 'todo' : hedgeS === 'covered' ? 'good' : 'quiet' },
        { k: 'Events', v: evK === 'earnings' ? 'earnings' : evK === 'exdiv' ? 'ex-dividend' : 'none', tone: evK === 'none' ? 'good' : 'todo' }];
      const view2 = { verdict: parts.length ? cap(and(parts)) + '.' : 'Nothing to do this week.', chips, points: v2, longTerm,
        orders: (calls === 'todo' ? 1 : 0) + (hedgeS === 'thin' ? 1 : 0) + (Number(p?.insurance?.add ?? 0) > 0 ? 1 : 0) + (puts === 'todo' ? 1 : 0),
        acts: { calls: calls === 'todo', puts: puts === 'todo', hedge: hedgeS === 'thin', insurance: Number(p?.insurance?.add ?? 0) > 0 } };
      /* Every point written; the strategy's order picks six once the tags are known (below). */
      const pt = (f: () => [string, string]) => { const [lead, body] = f(); return { lead, body }; };
      return { name: nm, day: r0.day, v2: view2, all: { fund: pt(fund), tech: pt(tech), trend: pt(trend), hist: pt(hist), opts: pt(opts),
        events: pt(events), delta: pt(delta) } as Record<string, { lead: string; body: string }> };
    })();
    writes.push({
      ticker: t, expiry: targetExp, spot: r2(spot), sd: sd == null ? null : r2(sd), dg, insights,
      /* The Planner (block 14b) caps calls at the LEAPs held and puts at the
         puts bought, less what is already sold for that Friday, and names the
         next report even when it falls after the expiry. */
      leaps: leapN,
      next_earnings: earnRow ? { date: earnRow.report_date, time: earnRow.report_time ?? null } : null,
      move_21d_pct: move21 == null ? null : r2(move21),
      split: { atm_share: r2(share), out_sd: out, why: rule ? 'research' : earnWk ? 'earnings' : 'atm' },
      /* Retired 20 Oct 2026 (the CALL RULE): NKE's reads no longer pick its call strike. */
      read_rule: null,
      /* The Thesis page (14c), every name: the CALL RULE in receipt lines, with the name's reads
         and facts. Nothing in the reads moves the strike now; an earnings week does (1 SD). */
      thesis: (() => {
        const r0 = readsOf.get(t);
        if (!r0 || !sd || !(spot > 0) || !atm) return null;
        const R0 = r0.reads as Row;
        const md = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
        const wd = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleString('en-US', { weekday: 'short', timeZone: 'UTC' });
        const usd = (v: number) => '$' + (Math.abs(v - Math.round(v)) < 0.005 ? String(Math.round(v)) : v.toFixed(2));
        const sf = pkg?.safe, fq = pkg?.fix.find((x) => x.id === 'fq');
        const lines = [
          { label: earnWk ? 'Weekly calls · earnings week' : 'Weekly calls', value: earnWk ? '1 SD' : 'At the money' },
          ...(pkg?.q ? [{ label: `Quarterly calls · ${Q_SD} SD to ${md(pkg.q.exp)}`, value: usd(pkg.q.k) }] : []),
          ...(sf ? [{ label: `Delta at +${SAFE_SD} SD · ${usd(sf.px)} by ${wd(sf.by)}`, value: `${Math.abs(Math.round(sf.pct))}%`,
                      tone: sf.pct < 0 ? 'red' : 'ink' }] : []),
          ...(sf && fq ? [{ label: `With ${fq.n} quarterly call${fq.n === 1 ? '' : 's'}`,
                            value: `${Math.abs(Math.round((sf.d15 + Number(fq.d15)) / pkg!.base * 100))}%`,
                            tone: sf.d15 + Number(fq.d15) < 0 ? 'red' : 'ink' }] : []),
        ];
        return { name: 'At the money + quarterly 1.5 SD', pick: earnWk ? '1 SD' : 'At the money', calls: callTarget, of: leapN,
          atm_share: 1, baseline: null, pick_sd: earnWk ? 1 : 0, spot: r2(spot), sd: r2(sd),
          steps: earnWk ? [{ read: 'events', label: `Events · earnings ${earnRow!.report_date} before expiry`, step: '1 SD' }] : [],
          strike: atm.k, strike_pct: r2((atm.k / spot - 1) * 100), reads_day: r0.day, lines,
          reads: Object.fromEntries(['fundamentals', 'technicals', 'iv', 'history', 'momentum', 'events', 'breakout', 'thesis', 'inputs']
            .map((k) => [k, R0[k] ?? null])) };
      })(),
      earnings: earnIn ? { date: earnRow!.report_date, time: earnRow!.report_time ?? null } : null,
      ex_dividend: (() => { const d = divs.find((x) => x.ticker === t && String(x.ex_date) <= targetExp);
        return d ? { date: d.ex_date, amount: num(d.cash_amount) } : null; })(),
      plan: plan.map((p) => ({ ...p, mid: r2(p.mid), credit: Math.round(p.mid * p.n * 100) })),
      expected: Math.round(plan.reduce((s, p) => s + p.mid * p.n * 100, 0)),
      already: sold.map((l) => ({ type: l.type, n: l.n, strike: l.strike, credit: Math.round(l.avg * l.n * 100) })),
      collected: Math.round(sold.reduce((s, l) => s + l.avg * l.n * 100, 0)),
      calls: { sold: doneAtm + doneOtm, of: callTarget }, puts: { sold: donePuts, of: putTarget, bought: putsN },
      written: left === 0 && leftPuts === 0,
      delta: { now: Math.round(deltaNow), after: Math.round(deltaAfter) },
      pkg,
      /* The By Fri bar: put strike, price, the call strike, the 1 SD call. */
      bar: { put: putK, spot: r2(spot), call: (atm ?? otm)?.k ?? sold.find((x) => x.type === 'call')?.strike ?? null,
             sd1: sd1?.k ?? null, breakeven: (atm ?? otm) ? r2((atm ?? otm)!.k + (atm ?? otm)!.mid) : null,
             to_put_pct: putK ? r2((spot - putK) / spot * 100) : null,
             to_sd1_pct: sd1 ? r2((sd1.k - spot) / spot * 100) : null },
    });
  }
  /* Least filled first, as the chips run (block 14). */
  writes.sort((a: Row, b: Row) => ((a.calls?.of ? a.calls.sold / a.calls.of : 1) - (b.calls?.of ? b.calls.sold / b.calls.of : 1)));

  step('writes');
  // ════════════════════════════════════════════════════════════════════════
  // LAST WEEK (block 09): Friday 4:00 PM to Monday 4:00 AM, each index's week
  // against the move its weekly straddle priced in at the close before.
  // ════════════════════════════════════════════════════════════════════════
  /* mode 'last_week' (admin only) builds the week before this one on any
     day, so the priced-move pipeline can be checked away from a weekend. */
  const weekend = (now.wd === 'Fri' && now.mins >= 16 * 60) || now.wd === 'Sat' || now.wd === 'Sun'
    || (now.wd === 'Mon' && now.mins < 4 * 60) || mode === 'last_week';
  let lastWeek: Row | null = null;
  if (weekend) {
    const anchorDay = mode === 'last_week' ? addDays(today, -7) : now.wd === 'Mon' ? addDays(today, -3) : today;
    const wk = weekStartOf(anchorDay);
    const lastT = lastTradingOnOrBefore(addDays(wk, 4));
    const priorT = prevTrading(wk);
    const stored = await get(`index_weekly?week_start=eq.${wk}&select=*`);
    const rowsLW: Row[] = [];
    for (const sym of ['SPY', 'QQQ', 'IWM']) {
      let row = stored.find((x) => x.symbol === sym);
      if (!row) {
        const pc = closes.find((c) => c.ticker === sym && String(c.date) === priorT);
        const cl = closes.find((c) => c.ticker === sym && String(c.date) === lastT);
        const closeNow = cl ? Number(cl.close_price) : num(mk(sym)?.regular_price);
        if (!pc || closeNow == null) continue;
        const prior = Number(pc.close_price);
        let straddle: number | null = null, atmK: number | null = null;
        const q = await thetaJson(`/v3/option/history/eod?symbol=${sym}&expiration=${lastT.replaceAll('-', '')}`
          + `&start_date=${priorT.replaceAll('-', '')}&end_date=${priorT.replaceAll('-', '')}`).catch(() => []);
        const quotesLW = q.filter((x) => x.data?.[0]).map((x) => ({ side: String(x.contract.right).toLowerCase(),
          k: Number(x.contract.strike), bid: Number(x.data[0].bid), ask: Number(x.data[0].ask) }));
        for (const x of quotesLW) if (atmK == null || Math.abs(x.k - prior) < Math.abs(atmK - prior)) atmK = x.k;
        const c = quotesLW.find((x) => x.k === atmK && x.side === 'call'), p = quotesLW.find((x) => x.k === atmK && x.side === 'put');
        if (c && p && c.ask > 0 && p.ask > 0) straddle = (c.bid + c.ask) / 2 + (p.bid + p.ask) / 2;
        row = { week_start: wk, symbol: sym, prior_close_date: priorT, close_date: lastT, prior_close: prior,
          close: closeNow, change_pct: r2((closeNow / prior - 1) * 100), expiry: lastT, atm_strike: atmK,
          straddle: straddle == null ? null : r2(straddle),
          priced_move_pct: straddle == null ? null : r2(straddle / prior * 100) };
        /* Kept only once the week's close is final; a Friday evening before the
           17:30 close capture uses the tape and tries again. */
        if (cl && straddle != null && !pinned) {
          await fetch(`${URL_}/rest/v1/index_weekly?on_conflict=week_start,symbol`, {
            method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify([row]) });
        }
      }
      rowsLW.push({ symbol: sym, change_pct: num(row.change_pct), priced_move_pct: num(row.priced_move_pct),
                    close: num(row.close) });
    }
    const vix = closeSeries('^VIX');
    const vEnd = vix.find((x) => x.d === lastT)?.c ?? num(mk('^VIX')?.regular_price);
    const vPrior = vix.find((x) => x.d === priorT)?.c ?? null;
    lastWeek = { week_start: wk, from: wk, to: lastT, rows: rowsLW,
      vix: vEnd == null ? null : { close: vEnd, change_pct: vPrior ? r2((vEnd / vPrior - 1) * 100) : null } };
  }

  // ════════════════════════════════════════════════════════════════════════
  // THETA CHECK (block 07), mode 'theta_check', after every close. Asleep
  // until a LEAP drags: its theta a day up 50% or more on a month ago, or it
  // alone pulls the book's 2-week ratio under 3× (Nik took both proposals; the
  // line moved from 2× to 3× on 13 Oct 2026 after the risk-bands backtest).
  // A finding carries its fix: the roll to the next January a year further
  // out at 70 to 75 delta (Nik, 12 Oct 2026: "around 70 to 75 delta, not
  // 90"; 0.9 put NKE into a $47,550 debit, new capital, not a roll).
  // ════════════════════════════════════════════════════════════════════════
  step('last_week');
  /* Once per trading day, after the close. pg_cron speaks UTC, so it fires at
     20:25 and 21:25 to cover EDT and EST; whichever lands after 4:15 New York
     runs, and only once (the heartbeat says whether today already ran). */
  const ranToday = mode === 'theta_check'
    ? (await get(`sync_heartbeat?feed=eq.${feedOf('theta-check', bookId)}&select=ran_at`))[0]?.ran_at : null;
  const dry = mode === 'theta_check' && !!opts.dry;
  const checkDue = dry || (mode === 'theta_check' && isTrading(today) && now.mins >= 16 * 60 + 15
    && !(ranToday && ny(new Date(String(ranToday))).date === today));
  if (mode === 'theta_check' && !checkDue) checkSummary = [{ skipped: 'not after the close, or already ran today' }];
  if (checkDue) {
    const THETA_LINE = 3;   // the Theta card's warning line (block 15), same number in the app
    const ratioNow = history.theta.now;
    const thL = livePoint?.thL ?? all.at(-1)?.thL ?? 0;
    /* ⚠ ONE BASIS (audit, 13 Oct 2026). The ratio trigger compared the 2-week
       ratio against a single-day "without": the daily ratio swings through the
       week as the weeklies near Friday, so under 3x a strong day would have
       flagged every LEAP and a weak one none, and the receipt said KR "alone"
       moved theta 8.05x to 7.76x when its share was 0.03x. Without-this-LEAP
       and after-the-roll are now the 2-week ratio too: the last ten points with
       the leg's theta removed or swapped (today's swap held across the ten). */
    const last10 = all.slice(-10);
    const ratio2w = (key: string, swap: (old: number) => number) => {
      const xs = last10.map((p) => {
        const L = p.thL - (p.thLongBy[key] ?? 0) + swap(p.thLongBy[key] ?? 0);
        return L > 0 ? p.thS / L : null;
      }).filter((x): x is number => x != null && isFinite(x));
      return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
    };
    const monthAgo = days.length > 21 ? days[days.length - 21] : days[0];
    const commPerContract = (() => {
      const c = trades.filter((t) => t.commission != null);
      const n = c.reduce((s, t) => s + Number(t.contracts), 0);
      return n ? Math.abs(c.reduce((s, t) => s + Number(t.commission), 0)) / n : 0.7;
    })();
    /* ⚠ SMOOTHED AND SIZED (Nik, 13 Oct 2026). KR's one LEAP flagged on
       noise: $0.27 a day on 14 Sep against $0.72 now (+167%), while its theta
       bounced between $0.18 and $0.78 day to day on a thin deep-ITM quote, and
       it was 0.4% of the book's long decay. Growth now compares 5-session
       averages, not two single days, and only a LEAP carrying 10% or more of
       the book's long decay can flag on growth. The ratio trigger is as before. */
    const GROWTH_MIN_SHARE = 0.10;
    const monthIdx = days.indexOf(monthAgo);
    const avgTh = (vals: (number | null)[]) => {
      const xs = vals.filter((v): v is number => v != null);
      return xs.length >= 3 ? xs.reduce((s, v) => s + v, 0) / xs.length : null;
    };
    const found: Row[] = [];
    for (const l of legs.filter((x) => x.side === 'bought' && x.type === 'call')) {
      const ids = (groups.get(`${l.ticker}|call|long|${l.strike}|${l.expiry}`) ?? [])
        .filter((t) => t.action === 'open').map((t) => String(t.id));
      const thOn = (d: string | undefined) => {
        const g = d ? greekOn(ids, d) : null;
        return g && g.theta != null ? Math.abs(Number(g.theta)) * l.n * 100 : null;
      };
      const liveTh = Math.abs(l.theta ?? 0) * l.n * 100;
      // Today live plus the four sessions before it; then the five ending a month ago.
      const nowTh = avgTh([liveTh, ...days.slice(-4).map(thOn)]) ?? liveTh;
      const thenTh = monthIdx >= 0 ? avgTh(days.slice(Math.max(0, monthIdx - 4), monthIdx + 1).map(thOn)) : null;
      const thenDay = thenTh != null ? monthAgo : null;
      const growth = thenTh && thenTh > 0 ? nowTh / thenTh - 1 : null;
      const share = thL > 0 ? nowTh / thL : 0;
      const key = `${l.ticker}|call|${l.strike}|${l.expiry}`;
      const without = ratio2w(key, () => 0);
      const trigger = growth != null && growth >= 0.5 && share >= GROWTH_MIN_SHARE ? 'growth'
        : (ratioNow != null && ratioNow < THETA_LINE && without != null && without >= THETA_LINE) ? 'ratio' : null;
      found.push({ l, key, nowTh, liveTh, thenTh, thenDay, growth, share, without, trigger });
    }
    const existing = openChecks;
    for (const c of existing) {
      const f = found.find((x) => x.l.ticker === c.ticker && x.l.strike === Number(c.strike) && x.l.expiry === String(c.expiry));
      const why = !f ? 'closed or rolled' : !f.trigger ? 'back under the trigger' : null;
      const body = why ? { status: 'resolved', resolved_on: today, resolved_why: why, last_checked: today }
        /* Comes back to Home only a step worse: another 0.25× off the book. */
        : { last_checked: today, theta_now: r2(f!.nowTh), ratio_now: ratioNow, ratio_without: f!.without && r2(f!.without),
            ...(ratioNow != null && c.ratio_at_card != null && ratioNow <= Number(c.ratio_at_card) - 0.25
              ? { card_on: today, ratio_at_card: ratioNow } : {}) };
      if (!dry) await fetch(`${URL_}/rest/v1/theta_checks?id=eq.${c.id}`, { method: 'PATCH', headers: H, body: JSON.stringify(body) });
    }
    const priced: Row[] = [];
    for (const f of found.filter((x) => x.trigger || (dry && (opts.price === '*' || opts.price === x.l.ticker)))) {
      const l = f.l as Leg;
      if (!dry && existing.some((c) => c.ticker === l.ticker && Number(c.strike) === l.strike && String(c.expiry) === l.expiry)) continue;
      const roll = await rollFor(l, f.liveTh, ratioNow, (newTh) => ratio2w(f.key, () => newTh), commPerContract,
        spotOf.get(l.ticker) ?? null).catch((e) => ({ error: String(e).slice(0, 120) }));
      if (dry) { priced.push({ leg: `${l.ticker} ${l.strike}C ${l.expiry}`, roll }); continue; }
      await fetch(`${URL_}/rest/v1/theta_checks`, {
        method: 'POST', headers: { ...H, Prefer: 'return=minimal' },
        body: JSON.stringify([{ book_id: bookId, ticker: l.ticker, option_type: 'call', strike: l.strike, expiry: l.expiry, contracts: l.n,
          trigger: f.trigger, found_on: today, card_on: today, theta_now: r2(f.nowTh), theta_then: f.thenTh && r2(f.thenTh),
          then_date: f.thenDay, growth_pct: f.growth == null ? null : Math.round(f.growth * 100),
          ratio_now: ratioNow, ratio_without: f.without && r2(f.without), ratio_at_card: ratioNow, roll, last_checked: today }]),
      });
    }
    if (!dry) await fetch(`${URL_}/rest/v1/sync_heartbeat?on_conflict=feed`, {
      method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ feed: feedOf('theta-check', bookId), ran_at: new Date().toISOString(),
        rows_written: found.filter((x) => x.trigger).length,
        detail: `${found.length} LEAPs · ${found.filter((x) => x.trigger).length} dragging` }]),
    });
    checkSummary = found.map((f) => ({ leg: `${f.l.ticker} ${f.l.strike}C ${f.l.expiry}`, theta: r2(f.nowTh),
      then: f.thenTh && r2(f.thenTh), growth_pct: f.growth == null ? null : Math.round(f.growth * 100),
      share_pct: Math.round(f.share * 1000) / 10, without: f.without && r2(f.without), trigger: f.trigger }));
    if (dry) checkSummary = [{ dry: true, ratio_now: ratioNow, priced }, ...checkSummary];
  }

  // ── Theta check (block 07): what the after-close run found ──
  const checksNow = mode === 'theta_check' ? await get(`theta_checks?book_id=eq.${bookId}&status=eq.open&select=*&order=found_on.asc`) : openChecks;
  const thetaChecks = checksNow.map((c) => ({
    ticker: c.ticker, leg: `${c.ticker} ${String(c.expiry).slice(0, 7)} ${Number(c.strike)}${c.option_type === 'call' ? 'C' : 'P'}`,
    trigger: c.trigger, found_on: c.found_on, card_today: String(c.card_on) === today,
    theta_now: num(c.theta_now), theta_then: num(c.theta_then), growth_pct: num(c.growth_pct),
    ratio_now: num(c.ratio_now), ratio_without: num(c.ratio_without), roll: c.roll,
  }));

  // ════════════════════════════════════════════════════════════════════════
  // ACCOUNT CHART (block 02b, handoff 19). One point per trading day since
  // 1 Sep 2026, from IBKR's closes (both accounts) and IBKR's closing position
  // values; mode 'history' rebuilds the stored rows each morning, every tick
  // reads them and adds today's live point. Nik's rulings, 13 Oct 2026:
  //   Margin = account value + net borrowed (both accounts' cash netted)
  //   Unrealized and Time value are levels at the day, not changes
  //   Sold and Bought return on capital divide by the money in long options
  //     (the Yield card's divisor); Shares and Dividends by the shares' value
  //   Kept full credit = a position that expired or closed at $0.00
  //   TLT's shares count from 1 Sep
  // A group's line is its P&L since the close before 1 Sep: the change in
  // value of what it holds plus the cash its trades moved. Only differences
  // are ever shown, so the base cancels out of every range.
  // ════════════════════════════════════════════════════════════════════════
  const CHART_START = BOOKS[bookId].chart;
  type GK = 'cs' | 'ps' | 'cb' | 'pb' | 'sh';
  const GK_LIST: GK[] = ['cs', 'ps', 'cb', 'pb', 'sh'];
  const zero = (): Record<GK, number> => ({ cs: 0, ps: 0, cb: 0, pb: 0, sh: 0 });
  const gOf = (type: string, short: boolean): GK => (type === 'call' ? (short ? 'cs' : 'cb') : (short ? 'ps' : 'pb'));
  const kindG: Record<string, GK> = { 'calls sold': 'cs', 'puts sold': 'ps', 'calls bought': 'cb', 'puts bought': 'pb', shares: 'sh' };
  /* Cash each group's trades moved, by day, after the base close. */
  const cashBy = new Map<string, Record<GK, number>>();
  const addCash = (d: string, g: GK, c: number) => { const e = cashBy.get(d) ?? zero(); e[g] += c; cashBy.set(d, e); };
  /* ⚠ SEPTEMBER'S FILLS CARRY NO COMMISSION OF THEIR OWN (IBKR's per-fill
     commission is stored from 12 Oct on). IBKR's daily statement has each
     day's total, so the part no fill carries is spread over that day's
     uncommissioned fills by contracts (a share trade counts as one), and every
     day's lines then match IBKR's account change less interest and fees. */
  const isLife = (t: Row) => /lifecycle/.test(String(t.note ?? ''));
  const dayComm = new Map(acctDays.map((d) => [String(d.report_date), Number(d.commissions ?? 0)]));
  const carried = new Map<string, number>(), units = new Map<string, number>();
  for (const t of trades) {
    const d = String(t.trade_date); if (d <= BOOK_START || isLife(t)) continue;
    if (t.commission != null) carried.set(d, (carried.get(d) ?? 0) + Number(t.commission));
    else units.set(d, (units.get(d) ?? 0) + Number(t.contracts));
  }
  for (const l of lots) if (String(l.acquired_date) > BOOK_START) units.set(String(l.acquired_date), (units.get(String(l.acquired_date)) ?? 0) + 1);
  for (const s of sells) if (String(s.trade_date) > BOOK_START) units.set(String(s.trade_date), (units.get(String(s.trade_date)) ?? 0) + 1);
  const commPerUnit = (d: string) => {
    const u = units.get(d) ?? 0; if (!u || !dayComm.has(d)) return 0;
    return Math.min(0, dayComm.get(d)! - (carried.get(d) ?? 0)) / u;
  };
  for (const t of trades) {
    const d = String(t.trade_date); if (d <= BOOK_START) continue;
    const short = t.direction === 'short', sells = short === (t.action === 'open');
    const cash = t.net_cash != null ? Number(t.net_cash)
      : (sells ? 1 : -1) * Number(t.premium) * Number(t.contracts) * 100
        + (t.commission == null && !isLife(t) ? commPerUnit(d) * Number(t.contracts) : Number(t.commission ?? 0));
    addCash(d, gOf(t.option_type, short), cash);
  }
  for (const l of lots) if (String(l.acquired_date) > BOOK_START) addCash(String(l.acquired_date), 'sh', -Number(l.qty_original ?? 0) * Number(l.cost_per_share ?? 0) + commPerUnit(String(l.acquired_date)));
  for (const s of sells) if (String(s.trade_date) > BOOK_START) addCash(String(s.trade_date), 'sh', Number(s.quantity ?? 0) * Number(s.price ?? 0) + commPerUnit(String(s.trade_date)));
  const cashBetween = (a: string, b: string) => {        // (a, b]
    const out = zero();
    for (const [d, e] of cashBy) if (d > a && d <= b) for (const g of GK_LIST) out[g] += e[g];
    return out;
  };
  const realBy = (upTo: string) => {
    const out = zero();
    for (const e of realized) if (e.d <= upTo && e.d > BOOK_START) out[kindG[e.kind]] += e.amt;
    return out;
  };
  const posByDay = new Map<string, Row[]>();
  for (const p of posAll) (posByDay.get(String(p.report_date)) ?? posByDay.set(String(p.report_date), []).get(String(p.report_date))!).push(p);
  /* What each group held at a close, at IBKR's marks and cost. */
  const snapOf = (d: string) => {
    const mv = zero(), un = zero(), tv = zero(), op = zero(); let capLong = 0, shVal = 0; const tick = new Set<string>();
    for (const p of posByDay.get(d) ?? []) {
      const q = Number(p.position), m = Number(p.multiplier ?? 1), v = Number(p.position_value ?? 0), cb = Number(p.cost_basis_money ?? 0);
      if (p.asset_category === 'OPT') {
        const type = p.put_call === 'C' ? 'call' : 'put', g = gOf(type, q < 0);
        mv[g] += v; un[g] += q < 0 ? v : v - cb;
        op[g] += v - cb;   // Open P&L: a sale's cost basis is minus its premium (IBKR, net of fees)
        const S = closeOn(String(p.underlying).toUpperCase(), d) ?? 0, K = Number(p.strike);
        const intr = type === 'call' ? Math.max(0, S - K) : Math.max(0, K - S);
        tv[g] += Math.abs(q) * m * Math.max(0, Number(p.mark_price ?? 0) - intr);
        if (q > 0) capLong += cb;
      } else if (p.asset_category === 'STK' && q !== 0) {
        mv.sh += v; un.sh += v - cb; op.sh += v - cb; shVal += v; tick.add(String(p.symbol));
      }
    }
    return { mv, un, tv, op, capLong, shVal, tickers: tick.size, has: posByDay.has(d) };
  };
  const navDays = acctDays.filter((d) => Number(d.accounts) >= accountsN).map((d) => String(d.report_date)).sort();
  const lastClose = navDays.at(-1) ?? null;
  const baseDay = [...navDays].reverse().find((d) => d < CHART_START) ?? null;
  const base = baseDay ? snapOf(baseDay) : null;
  const navOf = new Map(acctDays.map((d) => [String(d.report_date), d]));
  /* A day's row waits for IBKR's positions that day; a day with nothing held has none to send, and its NAV is
     its cash and accrued interest (book N while it is all cash, 31 Oct 2026). */
  const nothingHeld = (d: string) => { const a = navOf.get(d);
    return !!a && a.nav != null && Math.abs(Number(a.nav) - Number(a.cash ?? 0) - Number(a.interest_accruals ?? 0)) < 1; };
  const cum = (f: string, upTo: string) => acctDays
    .filter((d) => String(d.report_date) > BOOK_START && String(d.report_date) <= upTo)
    .reduce((s, d) => s + Number(d[f] ?? 0), 0);
  const rowFor = (d: string) => {
    const a = navOf.get(d)!, sn = snapOf(d), cash = Number(a.cash ?? 0), nav = Number(a.nav);
    const cashSum = cashBetween(baseDay ?? BOOK_START, d), rl = realBy(d);
    const groups: Record<string, Record<string, number>> = {};
    for (const g of GK_LIST) {
      groups[g] = { line: r2(sn.mv[g] - (base?.mv[g] ?? 0) + cashSum[g]), real: r2(rl[g]), unreal: r2(sn.un[g]),
                    open: r2(sn.op[g]), tv: r2(sn.tv[g]), mv: r2(sn.mv[g]) };
    }
    groups.sh.tickers = sn.tickers;
    return { day: d, nav: r2(nav), cash: r2(cash), margin: r2(nav + Math.max(0, -cash)),
      interest_cum: r2(cum('interest_accrued', d)), commission_cum: r2(cum('commissions', d)),
      dividends_cum: r2(cum('dividends', d)), realized_cum: r2(GK_LIST.reduce((s, g) => s + rl[g], 0)),
      unrealized: r2(GK_LIST.reduce((s, g) => s + sn.un[g], 0)), open_pl: r2(GK_LIST.reduce((s, g) => s + sn.op[g], 0)),
      time_value: r2(sn.tv.cs + sn.tv.ps), capital_long: r2(sn.capLong), shares_value: r2(sn.shVal), groups };
  };
  let chartRows: Row[] = savedHistory;
  if (mode === 'history') {
    const built = navDays.filter((d) => d >= CHART_START && isTrading(d) && (posByDay.has(d) || nothingHeld(d))).map(rowFor);
    if (built.length) {
      const w = await fetch(`${URL_}/rest/v1/account_history?on_conflict=book_id,day`, {
        method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(built.map((b) => ({ ...b, book_id: bookId, built_at: new Date().toISOString() }))) });
      if (!w.ok) throw new Error(`account_history ${w.status} ${(await w.text()).slice(0, 160)}`);
    }
    chartRows = built;
    checkSummary = [{ history_days: built.length, from: built[0]?.day ?? null, to: built.at(-1)?.day ?? null }];
    await fetch(`${URL_}/rest/v1/sync_heartbeat?on_conflict=feed`, {
      method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([{ feed: feedOf('account-history', bookId), ran_at: new Date().toISOString(), rows_written: built.length,
        detail: `${built.length} days to ${built.at(-1)?.day ?? 'none'}` }]) });
  }
  /* Today's point, live until IBKR's statement replaces it next morning. */
  let livePt: Row | null = null;
  const lastRow = chartRows.at(-1);
  if (account.ok && isTrading(today) && lastRow && String(lastRow.day) < today) {
    const mv = zero(), un = zero(), tv = zero(), op = zero();
    for (const l of legs) {
      const g = gOf(l.type, l.side === 'sold'), m = l.mark ?? 0, sgn = l.side === 'sold' ? -1 : 1;
      mv[g] += sgn * m * l.n * 100;
      un[g] += l.side === 'sold' ? -m * l.n * 100 : (m - l.avg) * l.n * 100;
      op[g] += sgn * (m - l.avg) * l.n * 100;
      const S = spotOf.get(l.ticker) ?? l.underlying ?? 0;
      tv[g] += Math.max(0, m - (l.type === 'call' ? Math.max(0, S - l.strike) : Math.max(0, l.strike - S))) * l.n * 100;
    }
    let shVal = 0, shCost = 0;
    for (const [t, q] of sharesNow) { shVal += q * (spotOf.get(t) ?? 0); shCost += shareCost.get(t) ?? 0; }
    mv.sh = shVal; un.sh = shVal - shCost; op.sh = shVal - shCost;
    const since = cashBetween(String(lastRow.day), today), rl = realBy(today);
    const groups: Record<string, Record<string, number>> = {};
    for (const g of GK_LIST) {
      const prev = (lastRow.groups as Record<string, Record<string, number>>)[g];
      groups[g] = { line: r2(Number(prev.line) + (mv[g] - Number(prev.mv)) + since[g]), real: r2(rl[g]),
                    unreal: r2(un[g]), open: r2(op[g]), tv: r2(tv[g]), mv: r2(mv[g]) };
    }
    groups.sh.tickers = sharesNow.size;
    const commToday = trades.filter((t) => String(t.trade_date) > String(lastRow.day)).reduce((s, t) => s + Number(t.commission ?? 0), 0);
    livePt = { day: today, nav: account.value, cash: account.cash,
      margin: r2(Number(account.value) + Math.max(0, -Number(account.cash))),
      interest_cum: lastRow.interest_cum, commission_cum: r2(Number(lastRow.commission_cum) + commToday),
      dividends_cum: lastRow.dividends_cum, realized_cum: r2(GK_LIST.reduce((s, g) => s + rl[g], 0)),
      unrealized: account.unrealized, open_pl: account.open_pl, time_value: account.time_value_sold,
      capital_long: r2(legs.filter((l) => l.side === 'bought').reduce((s, l) => s + l.avg * l.n * 100, 0)),
      shares_value: r2(shVal), groups };
  }
  const pts = livePt ? [...chartRows, livePt] : chartRows;
  /* Closed positions, for Kept full credit (sold) and Closed in profit
     (bought): one per position, dated when it went flat or expired. */
  const closedPos: (string | number)[][] = [];
  for (const [, rows] of groups) {
    const f = rows[0], short = f.direction === 'short';
    const firstOpen = rows.filter((r) => r.action === 'open').map((r) => String(r.trade_date)).sort()[0];
    if (!firstOpen) continue;
    const net = rows.reduce((s, r) => s + (r.action === 'open' ? 1 : -1) * Number(r.contracts), 0);
    const closes = rows.filter((r) => r.action === 'close');
    let when: string | null = null;
    if (net <= 0 && closes.length) when = closes.map((r) => String(r.trade_date)).sort().at(-1)!;
    else if (net > 0 && String(f.expiry) < today) when = String(f.expiry);
    /* Opened before 31 Aug: in only when it went flat after it, as realized is. */
    if (!when || (firstOpen < BOOK_START && when <= BOOK_START)) continue;
    const leg = `${String(f.ticker).toUpperCase()} ${r2(Number(f.strike))}${f.option_type === 'call' ? 'C' : 'P'}`;
    const amt = realized.filter((e) => e.leg === leg && e.exp === String(f.expiry) && e.kind === `${f.option_type === 'call' ? 'calls' : 'puts'} ${short ? 'sold' : 'bought'}`)
      .reduce((s, e) => s + e.amt, 0);
    const flag = short ? (closes.every((r) => Number(r.premium) === 0) ? 1 : 0) : (amt > 0 ? 1 : 0);
    closedPos.push([when, gOf(f.option_type, short), flag, Math.round(amt)]);
  }
  closedPos.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  /* Dividends: paid days from IBKR, trailing-year yield on the shares held,
     and the next declared payment on a held name. */
  const paidDays = acctDays.filter((d) => Number(d.dividends ?? 0) > 0 && String(d.report_date) > BOOK_START)
    .map((d) => [String(d.report_date), r2(Number(d.dividends))]);
  const yearPaid = acctDays.filter((d) => String(d.report_date) > addDays(today, -365)).reduce((s, d) => s + Number(d.dividends ?? 0), 0);
  const shNow = Number(livePt?.shares_value ?? lastRow?.shares_value ?? 0);
  /* Who paid (02b "Payers"): IBKR's daily cash has no ticker, so a payment
     counts for a name that held shares at the close before its ex-date. */
  const stkDays = [...new Set(posAll.filter((p) => p.asset_category === 'STK').map((p) => String(p.report_date)))].sort();
  const posDays = [...new Set(posAll.map((p) => String(p.report_date)))].sort();
  const payers = divPast.filter((d) => {
    const before = posDays.filter((x) => x < String(d.ex_date)).at(-1);
    return !!before && stkDays.length > 0 && posAll.some((p) => String(p.report_date) === before && p.asset_category === 'STK'
      && String(p.symbol).toUpperCase() === String(d.ticker) && Number(p.position) > 0);
  }).map((d) => [String(d.pay_date), String(d.ticker)]);
  const nextDiv = divs.filter((d) => sharesNow.has(String(d.ticker))).sort((a, b) => String(a.pay_date ?? a.ex_date).localeCompare(String(b.pay_date ?? b.ex_date)))[0];
  const col = (f: string) => pts.map((p) => (p[f] == null ? null : Number(p[f])));
  const gcol = (g: GK, f: string) => pts.map((p) => Number((p.groups as Record<string, Record<string, number>>)[g]?.[f] ?? 0));
  const chart = pts.length ? {
    from: String(pts[0].day), to: String(pts.at(-1)!.day), last_close: lastClose, live_last: !!livePt,
    days: pts.map((p) => String(p.day)),
    nav: col('nav'), margin: col('margin'), realized_cum: col('realized_cum'), unrealized: col('unrealized'),
    open_pl: col('open_pl'),
    time_value: col('time_value'), interest_cum: col('interest_cum'), commission_cum: col('commission_cum'),
    dividends_cum: col('dividends_cum'), capital_long: col('capital_long'), shares_value: col('shares_value'),
    /* Money paid in and out, running total (IBKR's deposits_withdrawals). Data answer, 6 Nov 2026: a deposit
       shows as its own line and is never a gain, so the change line takes the range's deposits out. */
    deposits_cum: pts.map((p) => r2(cum('deposits_withdrawals', String(p.day)))),
    groups: Object.fromEntries(GK_LIST.map((g) => [g, { line: gcol(g, 'line'), real: gcol(g, 'real'),
      unreal: gcol(g, 'unreal'), open: gcol(g, 'open'), tv: gcol(g, 'tv') }])),
    shares_tickers: pts.map((p) => Number((p.groups as Record<string, Record<string, number>>).sh?.tickers ?? 0)),
    closed: closedPos,
    dividends: { paid: paidDays, payers, yield_pct: shNow > 0 ? r2(yearPaid / shNow * 100) : null,
      next: nextDiv ? { ticker: nextDiv.ticker, ex_date: nextDiv.ex_date, pay_date: nextDiv.pay_date ?? null,
                        amount: num(nextDiv.cash_amount) } : null },
  } : null;

  step('theta_check');
  const hours = await hoursP;
  /* Each leg's mark at the close before the Chart cards' first session, so a
     card's line colours by the week it shows (Nik, 14 Oct 2026: a LEAP whose
     price rose all week drew red because it is still down since bought). A leg
     opened inside the week starts from what it was opened at. */
  {
    const before = prevTrading(sessions[0]);
    for (const l of legs) {
      const ids = (groups.get(`${l.ticker}|${l.type}|${l.side === 'sold' ? 'short' : 'long'}|${l.strike}|${l.expiry}`) ?? [])
        .filter((t) => t.action === 'open').map((t) => String(t.id));
      const g = l.opened > before ? null : greekOn(ids, before);
      l.mark_wk = g?.last_mark != null ? r2(Number(g.last_mark) * 100) / 100 : g?.mark != null ? r2(Number(g.mark) * 100) / 100 : l.avg;
    }
  }
  step('hours');
  // ── AFTERSHOCK (handoff 26, blocks 26 and 03b) and each name's strategy (13b) ──
  /* The page and the deck card read the last scans and the crashes of the last two weeks; the app
     works out the state (waiting, countdown, scanning, results, Day 2) from the New York clock.
     Day 2 moves come with the next scan (Nik, 19 Oct 2026: option 1; our Polygon plan has no live
     prices for names not held). */
  const [aUni, aScans, aEvents, aTaken] = await Promise.all([
    get('crash_universe?select=ticker'),
    get('crash_scans?order=day.desc&limit=3&select=day,scanned_at,universe,crashes'),
    get(`crash_events?day=gte.${addDays(today, -14)}&order=day.desc,drop_pct.asc&select=ticker,day,prev_close,close,drop_pct,entry_day,day2_close,day2_pct`),
    get(`crash_events?taken=eq.true&book_id=${BQ}&select=ticker,entry_day&order=entry_day.desc`),
  ]);
  const aftershock = {
    universe: aUni.length,
    scans: aScans.map((x) => ({ day: x.day, crashes: Number(x.crashes), scanned_at: x.scanned_at })),
    events: aEvents.map((e) => ({ ticker: e.ticker, day: e.day, prev_close: num(e.prev_close), close: num(e.close),
      drop_pct: num(e.drop_pct), day2: e.entry_day, day2_close: num(e.day2_close), day2_pct: num(e.day2_pct) })),
    /* Today until today's scan is in, then the next trading day. */
    next_scan_day: isTrading(today) && String(aScans[0]?.day ?? '') !== today ? today : nextTrading(today),
  };
  /* By name (Nik, 19 Oct 2026): TSLA is Ladder; a name whose crash trade was taken (puts sold on its
     Day 2, seen by crash-scan) is Aftershock; every other held name is Rebound. */
  const LADDER = ['TSLA'];
  const takenOn = new Map<string, string>();
  for (const e of aTaken) if (!takenOn.has(String(e.ticker))) takenOn.set(String(e.ticker), String(e.entry_day));
  const strategies: Record<string, string> = {};
  for (const l of legs) {
    if (strategies[l.ticker]) continue;
    const tk = takenOn.get(l.ticker);
    strategies[l.ticker] = LADDER.includes(l.ticker) ? 'ladder'
      : tk && legs.some((x) => x.ticker === l.ticker && x.opened >= tk) ? 'aftershock' : 'rebound';
  }
  /* Insights (14c): six points in the order the strategy cares about, the last always delta.
     Ladder starts with Fundamentals, Aftershock with Events, Rebound with Price. */
  const INSIGHT_ORDER: Record<string, string[]> = {
    ladder: ['fund', 'tech', 'trend', 'opts', 'events', 'delta'],
    aftershock: ['events', 'tech', 'hist', 'opts', 'fund', 'delta'],
    rebound: ['tech', 'hist', 'fund', 'opts', 'events', 'delta'],
  };
  for (const w of writes as Row[]) {
    if (!w.insights) continue;
    const st = strategies[w.ticker] ?? null, all = w.insights.all as Record<string, Row>;
    w.insights = { name: w.insights.name, day: w.insights.day, strategy: st, v2: w.insights.v2,
      points: (INSIGHT_ORDER[st ?? 'rebound'] ?? INSIGHT_ORDER.rebound).map((k) => all[k]) };
  }
  /* ── INSIGHTS ALL (handoff 32, 14d) ── What changed since the last session: a point is new when its tag or its
     variant (`kind`) differs from the last session's (insight_state keeps the first read of each day). Each name
     shows its most pressing new point; the hedge comes after the name's other Watch points (Nik, 26 Oct 2026:
     Insights is everything that needs attention, not only the hedge). Names with nothing new fold into one line. */
  let insightsAll: Row | null = null;
  {
    const ws = (writes as Row[]).filter((w) => w.insights?.v2 && w.ticker !== 'TSLA');
    if (ws.length) {
      const st = await get(`insight_state?ticker=in.(${ws.map((w) => w.ticker).join(',')})&day=gte.${addDays(today, -14)}&select=ticker,day,key,kind,tag&order=day.desc`);
      const hasToday = new Set(st.filter((r) => String(r.day) === today).map((r) => String(r.ticker)));
      const fresh = ws.filter((w) => !hasToday.has(w.ticker));
      if (fresh.length && !pinned) await fetch(`${URL_}/rest/v1/insight_state?on_conflict=ticker,day,key`, {
        method: 'POST', headers: { ...H, Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(fresh.flatMap((w) => (w.insights.v2.points as Row[]).map((x) => ({ ticker: w.ticker, day: today, key: x.key, kind: x.kind, tag: x.tag })))),
      }).catch(() => null);
      const rank = (x: Row) => x.tag === 'Watch' ? (x.key === 'hedge' ? 2 : 0) : x.tag === 'Hurts puts' ? 1 : x.tag === 'Helps' ? 3 : 4;
      const rows: Row[] = [], quietNames: string[] = [];
      for (const w of ws) {
        const prevDay = st.filter((r) => r.ticker === w.ticker && String(r.day) < today).map((r) => String(r.day))[0];
        const before = new Map(st.filter((r) => r.ticker === w.ticker && String(r.day) === prevDay).map((r) => [String(r.key), r]));
        const pts: Row[] = (w.insights.v2.points as Row[]).map((x): Row => ({ ...x, isNew: !prevDay || !before.has(x.key) || before.get(x.key)!.kind !== x.kind || before.get(x.key)!.tag !== x.tag }));
        w.insights.v2.points = pts;
        const pick = pts.filter((x) => x.isNew && x.tag !== 'Neutral').sort((a, b) => rank(a) - rank(b))[0];
        if (pick) rows.push({ t: w.ticker, key: pick.key, tag: pick.tag, lead: pick.lead, body: pick.body, rank: rank(pick), todo: w.insights.v2.orders > 0 });
        else quietNames.push(w.ticker);
      }
      rows.sort((a, b) => a.rank - b.rank || Number(b.todo) - Number(a.todo));
      const todoN = ws.filter((w) => w.insights.v2.orders > 0).length;
      const watchN = ws.filter((w) => w.insights.v2.orders === 0 && (w.insights.v2.points as Row[]).some((x) => x.tag === 'Watch' || x.tag === 'Hurts puts')).length;
      // The verdict: the names that need you, the most specific action first; hedge top-ups grouped.
      // Grouped by action: sell calls on A and B; sell puts on C; top up the hedge on D (names already selling are not repeated).
      const callsOn = ws.filter((w) => w.insights.v2.acts.calls).map((w) => w.ticker);
      const putsOn = ws.filter((w) => w.insights.v2.acts.puts).map((w) => w.ticker);
      const hedgeOn = ws.filter((w) => (w.insights.v2.acts.hedge || w.insights.v2.acts.insurance) && !w.insights.v2.acts.calls && !w.insights.v2.acts.puts).map((w) => w.ticker);
      const and2 = (xs: string[]) => xs.length < 2 ? (xs[0] ?? '') : xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1);
      const names = (xs: string[]) => xs.length <= 4 ? and2(xs) : `${xs.slice(0, 3).join(', ')} and ${xs.length - 3} more`;
      const words = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
      const list = [callsOn.length ? `sell calls on ${names(callsOn)}` : '', putsOn.length ? `sell puts on ${names(putsOn)}` : '',
        hedgeOn.length ? `top up the hedge on ${names(hedgeOn)}` : ''].filter(Boolean);
      const verdict = todoN === 0 ? 'Every name is on plan this week.'
        : `${words[todoN] ?? String(todoN)} name${todoN === 1 ? ' needs' : 's need'} you: ${list.join('; ')}.${todoN < ws.length ? ' The rest are on plan.' : ' All of it is in To do.'}`;
      insightsAll = { verdict, todo: todoN, watch: watchN, quiet: ws.length - todoN - watchN, rows, folded: quietNames };
    }
  }
  step('aftershock');
  /* ── THE BRIEF (handoff 6 Nov 2026, Pass 2): New Home and Positions from the one book engine (brief.ts,
     _shared/book-engine.ts). Each option's own IV, a 4% rate, dividends counted (declared ones, then each
     name's regular one carried forward). It never breaks the build: a failure leaves `brief.error`. */
  let brief: Row = { v: 1, error: 'not built' }, briefInputs: Row | null = null;
  try {
    const divNames = [...new Set([...book, ...[...sharesHeld].filter(([, n]) => n > 0).map(([t]) => t)])];
    const divHist = divNames.length ? await get(`dividends?ticker=in.(${divNames.join(',')})&ex_date=gte.${addDays(today, -400)}`
      + '&select=ticker,ex_date,cash_amount,frequency&order=ex_date.asc') : [];
    /* The average paid: IBKR's last daily report, plus the lots bought after it, so a name bought today has its
       real cost the same day (IWM, 24 Nov 2026: 100 at $267.70 read "at $0.00"). A sale keeps the average. */
    const shareAvg = new Map<string, number>();
    {
      const q = new Map(sharesNow), c = new Map(shareCost);
      for (const l of lots) {
        if (!(String(l.acquired_date) > lastPosDay)) continue;
        const t = String(l.ticker).toUpperCase(), n = Number(l.qty_original ?? 0);
        q.set(t, (q.get(t) ?? 0) + n);
        c.set(t, (c.get(t) ?? 0) + n * Number(l.cost_per_share ?? 0));
      }
      for (const [t, n] of q) if (n > 0 && (c.get(t) ?? 0) > 0) shareAvg.set(t, (c.get(t) ?? 0) / n);
    }
    const out = buildBrief({ today, wd: now.wd, mins: now.mins, isTrading, addDays, cal, legs, isLeap: (l) => isLeap(l as Leg),
      shares: sharesHeld, shareAvg, spot: spotOf, closes, chain: chainRows, earnings: earn as Row[], divRows: divHist, strategies, posDaily: posAll,
      dayPct: new Map(quotes.filter((q) => q.day_change_pct != null).map((q) => [String(q.ticker).toUpperCase(), Number(q.day_change_pct)])) });
    brief = out.brief; briefInputs = out.inputs;
    /* Positions (positions.ts): each name's walls by chain, its 20-day line and month's range, and on the
       weekend the sold legs that ended Friday. sunny-positions hands them to the phone with the grid. */
    const pctx = { today, moment: String(brief.moment), isTrading, addDays, gviews, daily, groups };
    const eDay = endedDay(pctx);
    for (const n of (briefInputs?.names ?? []) as Row[]) {
      const t = String(n.t);
      n.walls = wallsFor(t, pctx); n.tech = techFor(t, pctx); n.ended = endedFor(t, eDay, pctx);
    }
    if (briefInputs) { briefInputs.ended_day = eDay; briefInputs.prices_est = pricesEst; briefInputs.parts = bookParts; }
  } catch (e) { brief = { v: 1, error: String((e as Error)?.message ?? e) }; }
  step('brief');
  /* ── INCOME (income.ts; handoff 2026-11-24 §1 and the Income handoff of the same day): every open call and put sold,
     what it has kept, where a ready one rolls (on a strike the chain lists), the ladders' delta line, the calendars,
     the totals and the realized-income banner. The chains a roll needs come from Theta, cached 10 minutes in
     option_roll_cache (listed expiries 6 hours). Never breaks the build. ── */
  let income: Row | null = null;
  try {
    const soldLegs: IncLeg[] = legs.filter((l) => l.side === 'sold' && l.expiry >= today && l.n > 0).map((l) => ({
      t: l.ticker, ty: l.type, K: l.strike, ex: l.expiry, n: l.n, at: l.avg, mk: l.mark, iv: l.iv, books: l.books, lots: l.lots }));
    // Where each open lot sat when sold (option_fill_context, written by option-fill-context).
    const ids = soldLegs.flatMap((l) => l.lots.map((o) => o.id));
    const z0 = new Map<string, number>();
    for (let i = 0; i < ids.length; i += 80) {
      for (const r of await get(`option_fill_context?option_trade_id=in.(${ids.slice(i, i + 80).join(',')})&select=option_trade_id,z0`)) {
        if (r.z0 != null) z0.set(String(r.option_trade_id), Number(r.z0));
      }
    }
    const cacheGet = async (key: string, maxMin: number, fetchIt: () => Promise<unknown>): Promise<unknown> => {
      const [c] = await get(`option_roll_cache?key=eq.${encodeURIComponent(key)}&select=data,at`);
      if (c && Date.now() - Date.parse(String(c.at)) < maxMin * 60_000) return c.data;
      const data = await fetchIt();
      if (!pinned && data != null) {
        await fetch(`${URL_}/rest/v1/option_roll_cache?on_conflict=key`, { method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify([{ key, data, at: new Date().toISOString() }]) }).catch(() => null);
      }
      return data ?? c?.data ?? null;
    };
    const ladders = [...new Set(soldLegs.map((l) => l.t))].filter((t) => new Set(soldLegs.filter((l) => l.t === t).map((l) => l.ex)).size >= 3);
    const kpOf = (l: IncLeg) => (l.at > 0 && l.mk != null ? Math.round((1 - l.mk / l.at) * 100) : null);
    const itmOf = (l: IncLeg) => { const S = spotOf.get(l.t) ?? 0; return S > 0 && (l.ty === 'call' ? S > l.K : S < l.K); };
    const readyT = [...new Set(soldLegs.filter((l) => (kpOf(l) ?? 0) >= 90 && !itmOf(l)).map((l) => l.t))];
    const expiries = new Map<string, string[]>();
    if (THETA) {
      // Every name with a call or put sold: the calendar shows where each one's next rung lands (cached 6 h).
      for (const t of [...new Set([...soldLegs.map((l) => l.t), ...ladders, ...readyT])]) {
        const xs = await cacheGet(`exp|${t}`, 360, async () => {
          const rows = await thetaJson(`/v3/option/list/expirations?symbol=${t}`);
          const out = rows.map((r) => String(r.expiration ?? r.date ?? '')).filter(Boolean)
            .map((e) => (e.includes('-') ? e : `${e.slice(0, 4)}-${e.slice(4, 6)}-${e.slice(6, 8)}`)).sort();
          return out.length ? out : null;
        }) as string[] | null;
        expiries.set(t, (xs ?? []).filter((e) => e > today));
      }
    }
    const chains = new Map<string, Chain>();
    if (THETA) {
      for (const { t, ex } of rollTargets({ today, legs: soldLegs, expiries, addDays, kp: kpOf, itm: itmOf })) {
        const rows = await cacheGet(`chain|${t}|${ex}`, 10, async () => {
          const r = await thetaJson(`/v3/option/snapshot/quote?symbol=${t}&expiration=${ex.replaceAll('-', '')}`);
          const out = r.map((q) => ({ s: String(q.contract?.right ?? '').toLowerCase() === 'call' ? 'c' : 'p', K: Number(q.contract?.strike),
            b: Number(q.data?.[0]?.bid), a: Number(q.data?.[0]?.ask) })).filter((q) => q.K > 0);
          return out.length ? out : null;
        }) as { s: string; K: number; b: number; a: number }[] | null;
        if (!rows) continue;
        const mid = new Map<string, number>();
        for (const q of rows) if (q.b > 0 && q.a > 0) mid.set(`${q.s}|${q.K}`, (q.b + q.a) / 2);
        chains.set(chainKey(t, ex), { strikes: { c: rows.filter((q) => q.s === 'c' && mid.has(`c|${q.K}`)).map((q) => q.K).sort((a, b) => a - b),
          p: rows.filter((q) => q.s === 'p' && mid.has(`p|${q.K}`)).map((q) => q.K).sort((a, b) => a - b) }, mid });
      }
    }
    // The ladders' delta line: where the name's whole book turns short as the price rises, today.
    const flips = new Map<string, { price: number; now: boolean } | null>();
    for (const n of ((briefInputs?.names ?? []) as Row[]).filter((n) => ladders.includes(String(n.t)))) {
      try {
        const nb = new NameBook({ t: n.t, S0: n.S0, P0: n.P0, iv: n.iv, legs: n.legs, divs: n.divs, r: briefInputs?.r ?? 0.04, noIv: n.noIv, earn: n.earn });
        flips.set(String(n.t), nb.turnsShort(0, Number(n.S0) * 1.4));
      } catch { flips.set(String(n.t), null); }
    }
    const dayPct = new Map(quotes.filter((q) => q.day_change_pct != null).map((q) => [String(q.ticker).toUpperCase(), Number(q.day_change_pct)]));
    const prev = new Map<string, number>();
    for (const [t, S] of spotOf) { const pct = dayPct.get(t); if (pct != null && Number.isFinite(pct)) prev.set(t, S / (1 + pct / 100)); }
    const sh = new Map<string, { sh: number; cost: number }>();
    for (const [t, n] of sharesNow) sh.set(t, { sh: n, cost: shareCost.get(t) ?? 0 });
    income = buildIncome({ today, start: BOOK_START, isTrading, addDays, legs: soldLegs, spot: spotOf, prev, company: companyOf,
      bookName: Object.fromEntries(Object.entries(BOOKS).map(([k, v]) => [k, v.name])), z0, expiries, chains, flips,
      realized: realized.filter((e) => e.kind === 'calls sold' || e.kind === 'puts sold')
        .map((e) => ({ d: e.d, t: e.ticker, kind: e.kind as IncReal['kind'], amt: e.amt, book: e.book ?? bookId })),
      bought: realized.filter((e) => e.kind === 'calls bought' || e.kind === 'puts bought').map((e) => ({ d: e.d, t: e.ticker, amt: e.amt })),
      shares: sh });
  } catch (e) { income = { v: 1, error: String((e as Error)?.message ?? e) }; }
  step('income');
  /* ── ACTIVITY (activity.ts; handoff 2026-11-18, round 161): the events as of now, written to activity_events (one row
     per key, updated when it changes the same day), then the last eight days, the sync state and the Levels card's
     figures in the payload. Tick builds only; a pinned build writes nothing. Never breaks the build. ── */
  let activity: Row | null = null;
  try {
    const since = addDays(today, -8);
    const held = [...new Set([...legs.map((l) => l.ticker), ...[...sharesNow].filter(([, n]) => n > 0).map(([t]) => t)])].sort();
    const [runsW, techs, saved] = await Promise.all([
      get(`ibkr_sync_runs?book_id=${BQ}&status=eq.success&rows_inserted=gt.0&started_at=gte.${since}&order=started_at.desc&select=id,started_at,finished_at,rows_inserted`),
      held.length ? get(`ticker_technicals?ticker=in.(${held.join(',')})&day=gte.${addDays(today, -10)}&order=day.desc&select=ticker,day,sma20,sma50,sma200`) : Promise.resolve([]),
      get(`activity_events?book_id=eq.${bookId}&day=gte.${since}&order=at.desc&select=key,day,at,kind,t,title,body,opens,data`),
    ]);
    const inp = new Map(((briefInputs?.names ?? []) as Row[]).map((n) => [String(n.t), n]));
    const fri = String(brief.friday ?? today);
    const prevDay = prevTrading(today);
    const names: ActName[] = held.map((t) => {
      const n = inp.get(t), w0 = ((n?.walls ?? []) as Row[]).filter((w) => String(w.ex) >= today)[0];
      const tc = (techs as Row[]).find((x) => x.ticker === t);
      const at = (side: 'call' | 'put') => Object.fromEntries(legs.filter((l) => l.ticker === t && l.side === 'sold' && l.type === side && l.expiry <= fri)
        .map((l) => [String(Number(l.strike) % 1 ? (Math.round(l.strike * 100) % 10 ? l.strike.toFixed(2) : l.strike.toFixed(1)) : l.strike), l.n]));
      return { t, name: companyOf(t), px: spotOf.get(t) ?? 0, prev: priceOn(t, prevDay), iv: num(n?.iv), shares: sharesNow.get(t) ?? 0,
        sma: { 20: num(tc?.sma20), 50: num(tc?.sma50), 200: num(tc?.sma200) }, ceiling: num(w0?.c?.k), floor: num(w0?.f?.k),
        callsAt: at('call'), putsAt: at('put') };
    });
    const expiredBy = new Map<string, { n: number; asg: number }>();
    for (const t of trades) {
      const code = String(t.note ?? '').match(/IBKR (A|Ep) lifecycle/)?.[1];
      if (!code || t.action !== 'close' || t.direction !== 'short' || String(t.trade_date) < since) continue;
      const e = expiredBy.get(String(t.trade_date)) ?? expiredBy.set(String(t.trade_date), { n: 0, asg: 0 }).get(String(t.trade_date))!;
      e.n += Number(t.contracts); if (code === 'A') e.asg += Number(t.contracts);
    }
    const closeAt = cal.find((c) => String(c.date) === today && c.kind === 'early_close')?.closes;
    const evs: ActEvent[] = mode === 'tick' && !pinned ? activityEvents({
      today, mins: now.mins, trading: isTrading(today), nowISO: new Date().toISOString(),
      closeMins: closeAt ? Number(String(closeAt).slice(0, 2)) * 60 + Number(String(closeAt).slice(3, 5)) : 16 * 60,
      names, runs: (runsW as Row[]).map((r) => ({ id: String(r.id), started: String(r.started_at), finished: String(r.finished_at ?? r.started_at), inserted: Number(r.rows_inserted) })),
      trades: trades.filter((t) => t.created_at && String(t.created_at) >= since),
      expired: [...expiredBy].map(([d, e]) => ({ d, ...e })),
      divsPaid: (divPast as Row[]).filter((d) => String(d.pay_date) === today && (sharesNow.get(String(d.ticker)) ?? 0) > 0 && num(d.cash_amount))
        .map((d) => ({ t: String(d.ticker), amount: Number(d.cash_amount), shares: sharesNow.get(String(d.ticker)) ?? 0 })),
      seen: Object.fromEntries((saved as Row[]).filter((r) => String(r.day) === today && r.kind === 'lvl').map((r) => [String(r.key), String(r.title)])),
    }) : [];
    // Write what is new or changed (a level crossed back, a move grown, a wall gone through); the first time keeps its time.
    const byKey = new Map((saved as Row[]).map((r) => [String(r.key), r]));
    const write = evs.filter((e) => { const o = byKey.get(e.key); return !o || o.title !== e.title || (o.body ?? '') !== e.body; })
      .map((e) => { const o = byKey.get(e.key); return { book_id: bookId, key: e.key, day: e.day, at: o && e.kind !== 'ibkr' ? o.at : e.at, kind: e.kind, t: e.t,
        title: e.title, body: e.body, opens: e.opens, data: e.data ?? null, updated_at: new Date().toISOString() }; });
    if (write.length) {
      const w = await fetch(`${URL_}/rest/v1/activity_events?on_conflict=book_id,key`, {
        method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(write) });
      if (!w.ok) console.warn('sunny-home activity write', w.status, (await w.text()).slice(0, 160));
      for (const r of write) byKey.set(r.key, r);
    }
    const events = [...byKey.values()].sort((a, b) => String(b.at).localeCompare(String(a.at)))
      .map((r) => ({ key: r.key, day: String(r.day), at: r.at, kind: r.kind, t: r.t ?? null, title: r.title, body: r.body ?? '', opens: r.opens ?? '', data: r.data ?? null }));
    /* The sync line: IBKR's last good run; stopped when the market is open and two runs (5 minutes apart) have been missed. */
    const lastRun = runs[0]?.finished_at ?? null;
    const open = isTrading(today) && now.mins >= 9 * 60 + 30 && now.mins < 16 * 60;
    const stopped = !!lastRun && open && Date.now() - Date.parse(String(lastRun)) > 12 * 60_000;
    activity = { sync: { at: lastRun, stopped }, events, levels: levelsOf(names) };
  } catch (e) { console.warn('sunny-home activity', bookId, String((e as Error)?.message ?? e)); }
  /* ── NEW HOME'S PAGE (doc.ts): the sections and cards for the moment, from the same reads. The whole page
     goes to owners (home_todo); the copy without orders to the snapshot (forOwners). ── */
  let briefDocOpen: Row | null = null;
  if (!brief.error) {
    try {
      const sectorRows = await get('market_sectors?select=symbol,sector,etf,name,market_cap,price,day_pct,week_base,sp_weight');
      const econRows = await get('econ_cards?select=id,ord,card,watch,last_period,landed_at&order=ord.asc');
      /* README 9.4 (Audit 7): a feed with no run for 50 h has stopped (health-monitor's critical line); its cards hide. */
      const beats = await get('sync_heartbeat?select=feed,ran_at&feed=in.(dividends-sync,earnings-sync,macro-sync,econ-sync)');
      const FEED_KEY: Record<string, string> = { 'dividends-sync': 'dividends', 'earnings-sync': 'earnings', 'macro-sync': 'macro', 'econ-sync': 'econ' };
      const stoppedFeeds = Object.entries(FEED_KEY).filter(([f]) => {
        const b = beats.find((r) => r.feed === f);
        return !b || Date.now() - Date.parse(String(b.ran_at)) > 50 * 3_600_000;
      }).map(([, k]) => k);
      if (stoppedFeeds.length) console.warn('sunny-home feeds stopped', stoppedFeeds.join(','));
      // The index prices' own time (Yahoo runs ~10 min behind; Nik allows 20), for "Live" or "As of".
      const marketAt = market.filter((m) => ['SPY', 'QQQ', 'IWM'].includes(String(m.symbol))).map((m) => String(m.regular_time ?? '')).filter(Boolean).sort().at(-1) ?? null;
      const lastSession = isTrading(today) ? today : prevTrading(today);
      const dPrev = prevTrading(lastSession), monday = addDays(today, -((new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7));
      /* What a leg is worth at the last close before the session: that day's mark, or what it cost if opened after. */
      const prevMark = (l: Leg) => {
        const rows = groups.get(`${l.ticker}|${l.type}|${l.side === 'sold' ? 'short' : 'long'}|${l.strike}|${l.expiry}`) ?? [];
        if (l.opened > dPrev) return l.avg;
        const g = greekOn(rows.filter((r) => r.action === 'open').map((r) => String(r.id)), dPrev);
        return g?.mark != null ? Number(g.mark) : l.avg;
      };
      const yahooName = (t: string) => market.find((m) => m.symbol === t && m.kind === 'name');
      const nameDays: NameDay[] = (brief.names as Row[]).map((b) => {
        const t = String(b.t), ls = legs.filter((l) => l.ticker === t);
        const td = { sh: Number(b.h?.sh?.[1] ?? 0), lp: 0, oc: 0, ip: 0, sc: 0, sp: 0 };
        for (const l of ls) {
          if (l.mark == null) continue;
          const v = (l.side === 'sold' ? -1 : 1) * l.n * 100 * (l.mark - prevMark(l));
          const k = l.side === 'sold' ? (l.type === 'call' ? 'sc' : 'sp') : l.type === 'put' ? 'ip' : isLeap(l) ? 'lp' : 'oc';
          td[k] += v;
        }
        for (const k of Object.keys(td) as (keyof typeof td)[]) td[k] = Math.round(td[k]);
        const y = yahooName(t), st = String(y?.market_state ?? '');
        const ext = st.startsWith('PRE') && y?.pre_change_pct != null ? Number(y.pre_change_pct)
          : y?.post_change_pct != null ? Number(y.post_change_pct) : null;
        // The last close before this week, and only if it is from the week before (a name whose closes stopped,
        // as NVDA's on Oct 9, has none: 12 Nov 2026).
        const wb = closes.filter((c) => c.ticker === t && String(c.date) < monday).at(-1);
        const wbOk = wb && String(wb.date) >= addDays(monday, -7) ? wb : null;
        return { t, shares: sharesHeld.get(t) ?? 0, leaps: ls.filter((l) => isLeap(l)).reduce((a, l) => a + l.n, 0),
          opts: ls.reduce((a, l) => a + l.n, 0),
          S0: Number(b.S0), P0: Number(b.P0), weekBase: wbOk ? Number(wbOk.close_price) : null, ext, today: td,
          soldCalls: ls.filter((l) => l.side === 'sold' && l.type === 'call').map((l) => ({ K: l.strike, n: l.n, ex: l.expiry })) };
      });
      /* README 9.2: the yield and payback base is the shares at cost plus what the LEAPS and OTM calls cost, as at
         that day (insurance is a cost, not capital; a closed week keeps the base it had). */
      const posDays = [...new Set(posAll.filter((r) => r.asset_category === 'STK').map((r) => String(r.report_date)))].sort();
      const baseAt = (d: string) => {
        const pd = posDays.filter((x) => x <= d).at(-1);
        let sh = 0;
        if (pd) for (const r of posAll) if (String(r.report_date) === pd && r.asset_category === 'STK' && Number(r.position) > 0) sh += Number(r.cost_basis_money ?? 0);
        let calls = 0;
        for (const [, rows] of groups) {
          const f = rows[0];
          if (f.direction !== 'long' || f.option_type !== 'call' || String(f.expiry) < d) continue;
          let on = 0, cost = 0, off = 0;
          for (const r of rows) { if (String(r.trade_date) > d) continue; if (r.action === 'open') { on += Number(r.contracts); cost += Number(r.contracts) * Number(r.premium) * 100; } else off += Number(r.contracts); }
          if (on > off) calls += (on - off) * (cost / on);
        }
        return Math.round(sh + calls);
      };
      // NO TO DO ORDERS (Nik, 11 Nov 2026: "Remove To do, we don't need it"): Home no longer says what to sell or buy
      // this week. The plan is still worked out (home_todo) but nothing reads it on Home, the Overview or Search.
      const docOrders: Row[] = [];
      // SPY's last two years of closes: the market sentence's context (best day since, a run of days, the week).
      const spyHist = await page(`daily_closes?ticker=eq.SPY&date=gte.${addDays(today, -800)}&order=date.asc&select=date,close_price`).catch(() => []);
      const docs = buildDoc({ moment: brief.moment, today, mins: now.mins, isTrading, addDays, cal, brief, names: nameDays, spy: spyHist, shareAvg, activity,
        market, sectors: sectorRows, futures, watch: watchlist as Row[], chart, yieldWeeks: yieldOut, payback, history,
        earnings, macro, divs, trades, orders: docOrders, aftershock, baseNow: baseAt(today), baseAt, econ: econRows, closes,
        perf: performance, perfFrom: CHART_START, feeds: { stopped: stoppedFeeds, marketAt } });
      /* README 12: the same number reads the same everywhere. Checked on every build; failures kept with the
         brief (and logged) so a mismatch shows the day it happens, not when Nik spots it. */
      const failed = checkInvariants({ brief, full: docs.full, open: docs.open, inputs: briefInputs, orders: docOrders });
      if (failed.length) console.warn('sunny-home invariants', bookId, JSON.stringify(failed.slice(0, 10)));
      /* Pace (Overview): what this week keeps if Friday goes to plan (sold less bought back), on the base as at
         that Friday, and the average of the four weeks before it, each on its own base (a closed week keeps the
         base it had). */
      const keptOf = (w: Row) => Number(w.calls_sold) - Number(w.calls_back) + Number(w.puts_sold) - Number(w.puts_back);
      const fWeek = addDays(String(brief.friday), -((new Date(String(brief.friday) + 'T12:00:00Z').getUTCDay() + 6) % 7));
      const yNow = (yieldOut as Row[]).find((w) => w.week === fWeek), yPrev = (yieldOut as Row[]).filter((w) => w.week < fWeek).slice(-4);
      const yOn = (w: Row) => { const b = baseAt(String(w.fri)); return b > 0 ? keptOf(w) / b * 100 : 0; };
      const pace = { week: yNow ? +yOn(yNow).toFixed(4) : null, avg4: yPrev.length ? +(yPrev.reduce((a, w) => a + yOn(w), 0) / yPrev.length).toFixed(4) : null };
      brief = { ...brief, doc: docs.full, base: baseAt(today), pace, checks: { ok: !failed.length, failed: failed.slice(0, 20) } };
      briefDocOpen = docs.open;
    } catch (e) { brief = { ...brief, doc: { v: 1, error: String((e as Error)?.message ?? e) } }; }
  }
  step('doc');
  /* ── THIS BOOK'S SIDE OF THE OVERVIEW (together.ts; handoff 2026-11-18 §4): its value by day, its legs (Your book's
     figures), realized and dividends by month since its start, and what is coming up for it. Every book writes one;
     book S's build reads N's and puts the two together. Never breaks the build. ── */
  let side: Side | null = null;
  try {
    const full = acctDays.filter((d) => Number(d.accounts) >= accountsN);
    const depOf = new Map(full.map((d) => [String(d.report_date), Number(d.deposits_withdrawals ?? 0)]));
    const byMonth = (xs: { d: string; amt: number }[]) => {
      const m = new Map<string, number>();
      for (const x of xs) m.set(x.d.slice(0, 7), (m.get(x.d.slice(0, 7)) ?? 0) + x.amt);
      return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, v]) => [k, r2(v)] as [string, number]);
    };
    const heldT = new Set([...legs.map((l) => l.ticker), ...[...sharesNow].filter(([, n]) => n > 0).map(([t]) => t)]);
    const evs: SideEvent[] = [];
    for (const e of earn) {
      const t = String(e.ticker).toUpperCase();
      if (heldT.has(t) && String(e.report_date) >= today) evs.push({ d: String(e.report_date), kind: 'earnings', t, shares: sharesNow.get(t) ?? 0 });
    }
    for (const d of divs) {
      const t = String(d.ticker).toUpperCase(), sh = sharesNow.get(t) ?? 0;
      if (sh > 0) evs.push({ d: String(d.ex_date), kind: 'exdiv', t, shares: sh, amount: num(d.cash_amount) });
    }
    const exps = new Map<string, { calls: number; puts: number }>();
    for (const l of legs.filter((x) => x.side === 'sold' && x.expiry >= today && x.expiry <= addDays(today, 14))) {
      const e = exps.get(l.expiry) ?? exps.set(l.expiry, { calls: 0, puts: 0 }).get(l.expiry)!;
      if (l.type === 'call') e.calls += l.n; else e.puts += l.n;
    }
    for (const [d, e] of exps) evs.push({ d, kind: 'expiry', calls: e.calls, puts: e.puts });
    for (const m of macro) evs.push({ d: String(m.event_date), kind: 'macro', title: String(m.name), time: m.event_time ?? null });
    for (const c of cal) if (c.kind === 'closed' && String(c.date) >= today && String(c.date) <= addDays(today, 45)) evs.push({ d: String(c.date), kind: 'market', title: String(c.name ?? 'Market holiday') });
    side = {
      id: bookId, name: BOOKS[bookId].name, start: BOOK_START,
      nav: (savedHistory as Row[]).filter((h) => h.nav != null).map((h) => [String(h.day), Number(h.nav), depOf.get(String(h.day)) ?? 0] as [string, number, number]),
      live: account.ok ? { d: today, v: Number(account.value), today: Number(account.today?.amount ?? 0) } : null,
      legs: [...legParts.values()].filter((l) => l.n > 0 || Math.abs(l.today) >= 0.5)
        .map((l) => ({ ...l, n: r2(l.n), today: r2(l.today), all: r2(l.all), value: r2(l.value), base: r2(l.base) })),
      realized: byMonth(realized.filter((e) => e.d >= BOOK_START && e.d <= today)),
      dividends: byMonth(full.filter((d) => String(d.report_date) >= BOOK_START).map((d) => ({ d: String(d.report_date), amt: Number(d.dividends ?? 0) }))),
      events: evs, built: today,
    };
  } catch (e) { console.warn('sunny-home side', bookId, String((e as Error)?.message ?? e)); }
  /* ── OVERVIEW (overview.ts): both books, built in book S's build from S's brief and N's latest one. Owners only
     (OWNER_TOP): it counts the trades to place. Never breaks the build. ── */
  let overview: Row | null = null, together: Row | null = null;
  if (bookId === 'S' && !brief.error) {
    try {
      const other = 'N';
      const [snapN] = await Promise.all([
        get(`home_snapshot?book_id=eq.${other}&select=brief:payload->brief,inputs:payload->brief_inputs,side:payload->side,built_at`),
      ]);
      const sides: BookSide[] = [
        // No To do orders (11 Nov 2026): the Overview counts none.
        { id: 'S', name: 'Sunny', brief, inputs: briefInputs, orders: [] },
        { id: other, name: 'Nicolay', brief: snapN[0]?.brief ?? null, inputs: snapN[0]?.inputs ?? null, orders: [] },
      ];
      const ov: Row = { ...buildOverview(sides, today, now.mins, companyOf), comingIn: comingIn(sides, divs, companyOf), other_built: snapN[0]?.built_at ?? null };
      const failedO = checkOverview(ov, sides, divs);
      if (failedO.length) console.warn('sunny-home overview invariants', JSON.stringify(failedO.slice(0, 10)));
      overview = { ...ov, audit: { ok: !failedO.length, failed: failedO.slice(0, 20) } };
      /* The new Overview (165a): both sides together; N's side is its latest build's. */
      const sideN = snapN[0]?.side as Side | null;
      if (side) together = buildTogether(sideN ? [side, sideN] : [side], today, companyOf);
    } catch (e) { overview = { v: 1, error: String((e as Error)?.message ?? e) }; }
  }
  /* ⚠ TOGETHER'S SPLIT (handoff 2026-11-24 §2.2: "the account chart is both added, with Sunny $X · Nicolay $Y under the
     number"; headings add up with each account's part in a muted line). Each book's own latest build gives its part:
     its value and today (Home's own), and its side for the both-accounts pieces (the value line by book, realized
     P&L by month by book, coming up). Never breaks the build. */
  let split: Row[] | null = null;
  if (group) {
    try {
      const snaps = await get(`home_snapshot?book_id=${BQ}&select=book_id,built_at,account:payload->account,side:payload->side,`
        + 'parts:payload->brief_inputs->parts,chart:payload->chart,tv:payload->brief->timeValue->tvLeft,secs:payload->brief->doc->sections,'
        + 'names:payload->brief_inputs->names');
      const by = new Map(snaps.map((r) => [String(r.book_id), r]));
      /* A section headline's key figure on that account ("$13.7K", "6.2%"): the first run that carries a dollar or a
         percent. Together's headlines add a muted "Sunny $13.7K · Nicolay $4.2K" from these (handoff 2026-11-24 §2.2). */
      const keyFig = (spans: Row[] | undefined) => {
        const all = (spans ?? []).map((x) => String(x?.t ?? '')).join('');
        /* Never the sentence's comma or full stop: "$892, most of it Alibaba" is $892, not "$892,". */
        const money = all.match(/\$\d+(?:,\d{3})*(?:\.\d+)?[KM]?|\d+(?:\.\d+)?%/);
        if (money) return money[0];
        /* A plain count ("Friday 4 sales expire", the design's "Sunny 4 · Nicolay 1"), never a date's day ("Nov 27"). */
        const cnt = all.match(/(?<!(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s)\b\d{1,4}\b(?!\s*(?:AM|PM|:))/);
        return cnt ? cnt[0] : null;
      };
      split = PARTS.map((b) => { const r = by.get(b), a = (r?.account ?? {}) as Row;
        const heads: Row = {};
        for (const sec of (r?.secs ?? []) as Row[]) { const f = keyFig(sec?.headline); if (f && sec?.kicker) heads[String(sec.kicker)] = f; }
        return { id: b, name: BOOKS[b].name, value: a.ok ? num(a.value) : null, today: a.ok ? num(a.today?.amount) : null,
          pct: a.ok ? num(a.today?.pct) : null, built_at: r?.built_at ?? null,
          /* Your book's parts on that account (brief_inputs.parts.book): the phone's Your book puts S and N under every
             total on Together (handoff 2026-11-24 §2.2); each name's parts for the name's own book. */
          parts: r?.parts?.book ?? null, nameParts: r?.parts?.names ?? null,
          /* The stats row and the change lines on Together read each account's share from these, as they read Home's. */
          chart: r?.chart ?? null, open_pl: a.ok ? num(a.open_pl) : null, margin: a.ok ? num(a.margin) : null,
          time_value_sold: a.ok ? num(a.time_value_sold) : null, tvLeft: num(r?.tv),
          heads, names: ((r?.names ?? []) as Row[]).map((n) => String(n.t)) }; });
      const sidesP = PARTS.map((b) => by.get(b)?.side as Side | null).filter(Boolean) as Side[];
      if (sidesP.length) together = buildTogether(sidesP, today, companyOf);
    } catch (e) { console.warn('sunny-home together split', String((e as Error)?.message ?? e)); }
  }
  step('overview');
  const payload = {
    build: BUILD, built_at: new Date().toISOString(), today, trading_today: isTrading(today),
    calendar: cal.filter((c) => String(c.date) >= today)
      .map((c) => ({ date: c.date, kind: c.kind, closes: c.closes, name: c.name })),
    trade_to_415: TRADE_TO_415.filter((t) => book.includes(t)),
    /* `up`: a hedge call (the quarterly calls under the call rule), apart from the LEAPs in the
       Positions totals (handoff 30). */
    fresh, prices_est: pricesEst, account, side, together, split, income, book_of: { id: bookId, name: BOOKS[bookId].name, parts: group ? PARTS : null },
    share_avg: shareAvg, activity,
    /* Per-screen loading (18 Nov 2026): Home's own Activity, the sync line, the Levels figures and each event's title,
       without bodies or the trades inside a pickup; the phones and the web read `activity` whole only with the page
       open. */
    activity_lite: activity ? { sync: activity.sync, levels: activity.levels,
      events: ((activity.events ?? []) as Row[]).map((e) => ({ key: e.key, day: e.day, at: e.at, kind: e.kind, t: e.t, title: e.title })) } : null,
    indices, overnight, futures, watchlist, portfolio, hours, risk,
    legs: legs.map((l) => (upside.has(l) ? { ...l, up: true } : l)),
    /* Home's Yield and Theta cards (handoff 2026-12-07 §1). */
    yt,
    chart, history, payback, yield: yieldOut, inventory, sold_vs_bought: soldVsBought, performance, allocation,
    deck: { earnings, season: seasonOut, reports: reportsOut, theta_checks: thetaChecks.filter((c) => c.card_today) },
    /* A name with no chain cached for that Friday is listed apart, so one
       missing chain can never break the payload's shape. */
    writes: { expiry: targetExp, names: writes.filter((w: Row) => !w.error),
              missing: writes.filter((w: Row) => w.error).map((w: Row) => w.ticker) },
    theta_checks: thetaChecks, last_week: lastWeek, ...(checkSummary ? { theta_check_run: checkSummary } : {}),
    aftershock, strategies,
    /* This week (block 12b): rolls first, then buys, then next Friday's sales; within each, the
       name that goes short soonest first. */
    this_week: [...thisWeek].sort((a, b) => (['roll', 'buy', 'sell', 'put'].indexOf(a.kind) - ['roll', 'buy', 'sell', 'put'].indexOf(b.kind))
      || ((a.sh ?? 99) - (b.sh ?? 99)) || String(a.t).localeCompare(String(b.t))),
    todo,
    /* The To do face's ways (handoff 31, 13c). */
    ways,
    /* The week's plan per name (handoff 32): the sale, hedge calls, insurance puts, weekly puts, budget. */
    plan: plans,
    /* Insights, the All page (14d). */
    insights_all: insightsAll,
    /* Flow profile per name (rule 5). */
    flow_profile: flowProfile,
    /* Daily closes per name for the Bought face (13f). */
    daily,
    /* New Home and Positions (handoff 6 Nov 2026): the brief, and the engine inputs sunny-positions prices on a grid. */
    brief, brief_inputs: briefInputs, brief_doc_open: briefDocOpen, overview,
  };
  return { payload, ms: Date.now() - t0, steps };
}

/* ⚠ WHO MAY CALL (audit, 13 Oct 2026). verify_jwt is off so pg_cron can call
   in, so the function checks instead: the scheduler's x-cron-key (vault
   `cron_secret`, secret CRON_SECRET; sent as x-admin-key for a manual
   admin call), the service-role key, or, where `users`
   is set, a signed-in user of the app or website. Anyone else gets a 401. */
async function callerOk(req: Request, users: boolean): Promise<boolean> {
  const cron = Deno.env.get('CRON_SECRET');
  if (cron && (req.headers.get('x-cron-key') === cron || req.headers.get('x-admin-key') === cron)) return true;
  const auth = req.headers.get('authorization') ?? '';
  if (auth && auth === `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`) return true;
  if (!users || !auth.startsWith('Bearer ')) return false;
  const r = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`,
    { headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '', Authorization: auth } });
  await r.body?.cancel();
  return r.ok;
}
const refused = () => new Response(JSON.stringify({ ok: false, error: 'not allowed' }),
  { status: 401, headers: { 'Content-Type': 'application/json' } });

/* ⚠ TO DO IS FOR OWNERS ONLY (Nik, 21 and 31 Oct 2026: his cousin views book N and must not see it).
   Everything that says what to trade leaves `home_snapshot`, which every member of the book reads, for
   `home_todo`, which RLS keeps to the book's owners: the To do face (this_week, todo, ways, plan), the
   Insights verdict, chips, order counts and the hedge point that names a buy, the All page's verdict and
   counts, and each name's write plan. The app (HomeStore.layOver) and sunny-search (lookups.ts layOver)
   lay `owner` back over `open` (objects merge, anything else replaces, names matched by ticker), which
   gives back this exact payload; a viewer's never carries an order. A new key that says what to trade
   goes in here too. */
const OWNER_TOP = ['this_week', 'todo', 'ways', 'plan', 'overview', 'together'];
/* ⚠ SPEED (18 Nov 2026, Nik picked 1 and 2 of the speed review): what every phone and the web download every 15 s.
   Pieces no screen reads any more (the old app's tabs and Home, retired in October and on 13 Nov) leave both rows;
   Search still answers from plan and flow_profile, so those go to home_search, which only sunny-search reads. */
const NO_SCREEN = ['daily', 'ways', 'payback', 'this_week', 'insights_all', 'last_week', 'plan', 'flow_profile'];
const FOR_SEARCH = ['plan', 'flow_profile', 'risk'];
/* ⚠ SPEED, the leftovers (18 Nov 2026): pieces the app's decoder still asks for (3.0 (32) and older) but no screen
   reads go out hollow: their shape kept (objects and numbers), every list empty, so every build still decodes them.
   `writes` keeps per name only what the web's Every name reads (the next earnings and ex-dividend); Search has the
   whole of it in home_search. */
const HOLLOW = ['inventory', 'yield', 'history', 'risk', 'sold_vs_bought', 'allocation'];
const hollow = (v: unknown): unknown => Array.isArray(v) ? [] : v && typeof v === 'object'
  ? Object.fromEntries(Object.entries(v as Row).map(([k, x]) => [k, hollow(x)])) : v;
const slimWrites = (w: Row | undefined): Row | undefined => w && { ...w, names: ((w.names ?? []) as Row[]).map((n) => ({
  // ticker, expiry, already and collected are what the app's decoder requires (HomeModels Writes.Name).
  ticker: n.ticker, expiry: n.expiry, already: [], collected: n.collected ?? 0, spot: n.spot ?? null, sd: n.sd ?? null, next_earnings: n.next_earnings ?? null,
  thesis: { reads: { inputs: { next_earnings: n.thesis?.reads?.inputs?.next_earnings ?? null, ex_div: n.thesis?.reads?.inputs?.ex_div ?? null } } } })) };
const OWNER_NAME = ['plan', 'expected', 'calls', 'puts', 'written', 'delta', 'bar', 'split', 'thesis', 'read_rule'];
const OWNER_V2 = ['verdict', 'chips', 'orders', 'acts'];
/* A point or row that names an order: the thin hedge's "Buying N calls ... It is in To do." */
const isOrder = (x: Row) => x.key === 'hedge' && (x.kind === 'thin' || x.tag === 'Watch');
function forOwners(p: Row): { open: Row; owner: Row } {
  const open: Row = { ...p }, top: Row = {}, names: Row = {};
  for (const k of OWNER_TOP) if (k in open) { top[k] = open[k]; delete open[k]; }
  /* New Home's page: the whole one (orders, To decide's question) for owners, the copy without them for everyone. */
  delete open.brief_doc_open;
  if (p.brief?.doc) { top.brief = { doc: p.brief.doc }; open.brief = { ...p.brief, doc: p.brief_doc_open ?? null }; }
  if (p.insights_all) {
    const { verdict: _v, todo: _t, ...rest } = p.insights_all as Row;
    top.insights_all = p.insights_all;
    open.insights_all = { ...rest, rows: ((rest.rows ?? []) as Row[]).filter((r) => !isOrder(r)).map(({ todo: _x, ...r }) => r) };
  }
  open.writes = { ...p.writes, names: ((p.writes?.names ?? []) as Row[]).map((n) => {
    const o: Row = { ...n }, x: Row = {};
    for (const k of OWNER_NAME) if (k in o) { x[k] = o[k]; delete o[k]; }
    // The Walls screen tags the hedge calls held from `pkg.held`; the rest of the package is the Planner's.
    if (o.pkg) { x.pkg = o.pkg; o.pkg = { held: o.pkg.held ?? [] }; }
    const v2 = o.insights?.v2 as Row | undefined;
    if (v2) {
      const v: Row = { ...v2 }, xv: Row = {};
      for (const k of OWNER_V2) if (k in v) { xv[k] = v[k]; delete v[k]; }
      if (((v.points ?? []) as Row[]).some(isOrder)) { xv.points = v.points; v.points = (v.points as Row[]).filter((q) => !isOrder(q)); }
      o.insights = { ...o.insights, v2: v };
      x.insights = { v2: xv };
    }
    if (Object.keys(x).length) names[n.ticker] = x;
    return o;
  }) };
  return { open, owner: { top, names } };
}
/* A book's snapshot loses its orders while the book has a viewer. Book S has only owners, so its row stays
   whole for the phones on a build that reads home_snapshot alone (TestFlight 32 and older), which cannot read
   a row without its orders; once those are gone this can strip every book. Unknown counts as a viewer. */
async function hasViewer(book: string): Promise<boolean> {
  const r = await fetch(`${URL_}/rest/v1/book_members?book_id=eq.${book}&role=neq.owner&select=user_id&limit=1`, { headers: H });
  if (!r.ok) { await r.body?.cancel(); return true; }
  return ((await r.json()) as Row[]).length > 0;
}

/* The web's four tabs over the eight moments: before the bell, the session, after the close, the weekend. */
const TAB_OF: Record<string, string> = { futures: 'pre', pre: 'pre', bell: 'open', open: 'open', last20: 'open', last5: 'open', post: 'post', weekend: 'weekend' };
async function logBrief(book: string, p: Row): Promise<void> {
  const doc = p.brief?.doc as Row | undefined, tab = doc ? TAB_OF[String(doc.moment)] : undefined;
  if (!doc || !tab || !doc.built_for) return;
  const row = (audience: string, d: unknown) => ({ book_id: book, tab, audience, moment: doc.moment, built_for: doc.built_for,
    doc: d, built_at: p.built_at, build: BUILD });
  const r = await fetch(`${URL_}/rest/v1/home_brief_log?on_conflict=book_id,tab,audience`, {
    method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([row('all', p.brief_doc_open ?? null), row('owners', doc)]),
  });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 160)}`);
}

/* ── THE DEBUG MENU'S PAGE (Pass 3, README 2: "a debug menu that pins the clock, the account and the holiday") ──
   POST { mode: 'doc', book, moment, holiday? } from the app with the user's token: New Home built as if it were that
   moment (today if it trades, else the last session; the weekend = this week's Saturday), written nowhere. A member
   of the book only (their own book_members row, read as them); the whole page for an owner, the copy without orders
   for anyone else. */
const PIN_MINS: Record<string, number> = { futures: 210, pre: 490, bell: 571, open: 680, last20: 941, last5: 956, post: 1030, weekend: 630 };
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
async function pinnedDoc(req: Request, body: Row): Promise<Response> {
  const res = (s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
  const book = String(body.book ?? 'S'), moment = String(body.moment ?? ''), holiday = body.holiday === 'week' || body.holiday === 'early' ? body.holiday : null;
  if (!BOOKS[book] || !(moment in PIN_MINS)) return res(400, { error: 'send book and moment' });
  let owner = await callerOk(req, false);   // the scheduler or the service key: an admin check
  if (!owner) {
    if (!(await callerOk(req, true))) return refused();
    const r = await fetch(`${URL_}/rest/v1/book_members?book_id=eq.${book}&select=role`,
      { headers: { apikey: Deno.env.get('SUPABASE_ANON_KEY') ?? '', Authorization: req.headers.get('authorization') ?? '' } });
    const rows = r.ok ? await r.json() as Row[] : [];
    if (!rows.length) return res(403, { error: 'not a member of this book' });
    owner = rows.some((x) => x.role === 'owner');
  }
  const n = ny(), wdOf = (d: string) => new Date(d + 'T12:00:00Z').getUTCDay();
  /* The day: the weekend = this week's Saturday; a weekday moment = today, or on a weekend the coming Monday (the
     book as it stands is next week's), and Post-market on a Friday = Thursday (Friday after the close is the weekend). */
  let date = n.date;
  if (moment === 'weekend') { const w = wdOf(date); date = w === 6 ? date : w === 0 ? addDays(date, -1) : addDays(date, 6 - w); }
  else {
    while ([0, 6].includes(wdOf(date))) date = addDays(date, 1);
    if (moment === 'post' && wdOf(date) === 5) date = addDays(date, -1);
  }
  // On an early close the last 20 and 5 minutes come before 1:00 PM (12:41, 12:56), as on the day itself.
  const pinMins = holiday === 'early' && (moment === 'last20' || moment === 'last5') ? PIN_MINS[moment] - 180 : PIN_MINS[moment];
  const clock = { wd: WD[wdOf(date)], mins: pinMins, date };
  try {
    const { payload } = await build('tick', { book, clock, holiday });
    const b = payload.brief as Row;
    return res(200, { v: 1, pinned: { moment, holiday, date, mins: clock.mins }, built_at: payload.built_at,
      brief: owner ? b : { ...b, doc: payload.brief_doc_open ?? null }, overview: owner ? payload.overview ?? null : null });
  } catch (e) { return res(500, { error: String((e as Error)?.message ?? e) }); }
}

Deno.serve(async (req) => {
  let body: { passes?: number; mode?: 'theta_check' | 'history' | 'last_week' | 'doc'; dry?: boolean; price?: string; book?: string } = {};
  try { if (req.method === 'POST') body = await req.clone().json(); } catch { /* cron sends {} */ }
  if (body.mode === 'doc') return await pinnedDoc(req, body as Row);
  if (req.method !== 'OPTIONS' && !(await callerOk(req, false))) return refused();
  /* One book per call: the cron sends nothing for book S and {"book":"N"} for the cousin's (sunny-home-N). */
  const book = body.book ?? 'S';
  if (!BOOKS[book]) return new Response(JSON.stringify({ ok: false, error: `no book ${book}` }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  try {
    const n = ny();
    /* Every 30 s while the index futures trade too (Sunday 18:00 to Friday 17:00, less 17:00-18:00):
       the Today cards show them from 18:00 (Nik, 25 Oct 2026). */
    const futuresOpen = (n.wd === 'Sun' && n.mins >= 18 * 60)
      || (['Mon', 'Tue', 'Wed', 'Thu'].includes(n.wd) && !(n.mins >= 17 * 60 && n.mins < 18 * 60))
      || (n.wd === 'Fri' && n.mins < 17 * 60);
    const live = (!['Sat', 'Sun'].includes(n.wd) && n.mins >= 4 * 60 && n.mins < 20 * 60) || futuresOpen;
    /* ⚠ EVERY 15 S IN THE REGULAR SESSION (Nik, 14 Oct 2026): mp-refresh
       prices at :00 :15 :30 :45 from 9:30 to 16:00 New York, so four builds,
       each just after a price pass; every 30 s otherwise. */
    const regular = live && n.mins >= 9 * 60 + 30 && n.mins < 16 * 60;
    const passes = body.mode ? 1 : body.passes ?? (regular ? 4 : live ? 2 : (n.mins % 10 === 0 ? 1 : 0));
    const out: Row[] = [];
    const strip = passes > 0 && await hasViewer(book);
    for (let i = 0; i < passes; i++) {
      /* mp-refresh writes on its pass and takes 2-4 s; build just after. */
      if (live && !body.passes && !body.mode) {
        const at = 6_000 + i * (passes === 4 ? 15_000 : 30_000);
        const wait = (at - (Date.now() % 60_000) + 60_000) % 60_000;
        if (wait < (passes === 4 ? 16_000 : 40_000)) await new Promise((r) => setTimeout(r, wait));
      }
      const { payload: whole, ms, steps } = await build(body.mode ?? 'tick', { dry: body.dry, price: body.price, book });
      const search: Row = {}, payload: Row = { ...whole };
      for (const k of FOR_SEARCH) if (k in whole) search[k] = whole[k];
      // Search's writes: the whole for owners, the copy without orders for everyone (as forOwners splits it).
      if (whole.writes) { search.writes = whole.writes; search.writes_open = forOwners(whole as Row).open.writes; }
      for (const k of NO_SCREEN) delete payload[k];
      for (const k of HOLLOW) if (k in payload) payload[k] = hollow(payload[k]);
      if (payload.writes) payload.writes = slimWrites(payload.writes as Row);
      const { open, owner } = forOwners(payload);
      /* Search's part, then the owners' part, so a phone that reads between the writes never lays an older plan
         over a newer snapshot for long; all carry built_at. A failed Search write never fails the build. */
      await fetch(`${URL_}/rest/v1/home_search?on_conflict=book_id`, {
        method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ book_id: book, payload: search, built_at: payload.built_at, build: BUILD }]),
      }).then(async (r) => { if (!r.ok) console.error('home_search', r.status, (await r.text()).slice(0, 160)); }).catch((e) => console.error('home_search', e));
      /* ⚠ SPEED 1 (18 Nov 2026): a book with no viewer keeps its snapshot whole, so its owners' part only repeated
         it (about 93 KB a build for book S): its row is empty then, and the phones' and web's lay-over leave the
         snapshot as it is. */
      const wt = await fetch(`${URL_}/rest/v1/home_todo?on_conflict=book_id`, {
        method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ book_id: book, payload: strip ? owner : {}, built_at: payload.built_at, build: BUILD }]),
      });
      if (!wt.ok) throw new Error(`home_todo ${wt.status} ${(await wt.text()).slice(0, 160)}`);
      const w = await fetch(`${URL_}/rest/v1/home_snapshot?on_conflict=id`, {
        method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ id: BOOKS[book].id, book_id: book, payload: strip ? open : (({ brief_doc_open: _o, ...whole }) => whole)(payload as Row), built_at: payload.built_at, build: BUILD, ms }]),
      });
      if (!w.ok) throw new Error(`home_snapshot ${w.status} ${(await w.text()).slice(0, 160)}`);
      /* ⚠ THE WEB'S MOMENT TABS (Nik, 9 Nov 2026: "save each brief"): each tab keeps the last brief of its moment
         in home_brief_log, the copy without orders for every member and the whole one for owners (RLS, as
         home_snapshot and home_todo). Every 5 minutes in the session, every build otherwise, so a tab's brief is
         at most 5 minutes older than the moment's last; a failed write never fails the build. */
      if (i === 0 && (n.mins % 5 === 0 || !live)) await logBrief(book, payload as Row).catch((e) => console.error('home_brief_log', e));
      out.push({ ms, steps, legs: (payload.legs as unknown[]).length, value: (payload.account as Row).value ?? null });
    }
    if (out.length) {
      await fetch(`${URL_}/rest/v1/sync_heartbeat?on_conflict=feed`, {
        method: 'POST', headers: { ...H, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify([{ feed: feedOf('sunny-home', book), ran_at: new Date().toISOString(), rows_written: out.length,
          detail: out.map((o) => `${o.ms}ms`).join(' / ') }]),
      });
    }
    /* Timings only: the payload leaves through home_snapshot, never here. */
    return new Response(JSON.stringify({ ok: true, build: BUILD, passes: out.map((o) => ({ ms: o.ms, steps: o.steps, legs: o.legs })) }),
      { headers: { 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, build: BUILD, error: String(e).slice(0, 300) }),
      { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
});
