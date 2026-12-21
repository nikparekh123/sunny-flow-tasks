// Sundial Forecast and Planner, the server half (handoff 2026-12-20-sundial-forecast-planner, with Nik's answers of
// 20 Dec 2026). Info only: the page never places orders. It says what the hedge rule wants and Nik trades in IBKR.
//
// forecast(): the hedge (the rule read from QQQ's closes; the short read from IBKR through the collar's `hedge`), the
// book as What if needs it (every name's shares and option legs, each name's beta to everything you can move), Past
// periods, and the Planner's inputs (a year of each name's returns, the Real bets weights and links, the replayed days).
// The What if and Planner sums run on the page (src/web/sundial/forecastModel.ts) so the slider answers at once.
//
// The hedge rule (agreed 20 Dec 2026, memory project_index_hedge_rule): short QQQ from the close of any day QQQ closes
// down 3% or more, for the next 20 sessions; a new -3% day starts the 20 again; off = buy the whole short back. Size =
// the smallest short in hundreds that keeps every replayed day of today's book under a $22.5K loss (the limit is $25K).
// Weekly calls while it is on, one per 100 shares short, 3% above, the next weekly expiry (Nik can switch them off).
import { addDays, bs, ivFrom, N } from '../_shared/sundial.ts';
import { collar, daysTo, isTrading, keptRows, LINK_HALF, sessOf, tradingBefore, type Ctx, type Deps } from './collar.ts';

type Row = Record<string, any>;
const r1 = (x: number) => Math.round(x * 10) / 10, r2 = (x: number) => Math.round(x * 100) / 100, r4 = (x: number) => Math.round(x * 1e4) / 1e4;
const r5 = (x: number) => Math.round(x * 1e5) / 1e5;
export const HEDGE = { drop: -0.03, days: 20, lim: 25_000, sizeLim: 22_500, out: 0.03, max: 5_000, before: 18, after: 22 };
/** What you can move. Factors are read over six months (the design: "how the book has usually moved when gold moved,
    over six months"); bets and indexes over the year the links use. */
const INDEXES = [{ id: 'qqq', t: 'QQQ', sub: 'Nasdaq 100' }, { id: 'spy', t: 'SPY', sub: 'S&P 500' }, { id: 'iwm', t: 'IWM', sub: 'Russell 2000' }];
const FACTORS = [
  { id: 'usd', l: 'Dollar', sub: 'US dollar', sym: 'UUP', pts: false, at: -5 },
  { id: 'y10', l: '10-yr yield', sub: 'in points', fred: 'DGS10', pts: true, at: -0.5 },
  { id: 'gld', l: 'Gold', sub: 'spot', sym: 'GLD', pts: false, at: 10 },
  { id: 'slv', l: 'Silver', sub: 'spot', sym: 'SLV', pts: false, at: 15 },
  { id: 'oil', l: 'Oil', sub: 'WTI', sym: 'USO', pts: false, at: -20 },
];
const YEAR = 252, HALF = 126, MIN_DAYS = 40;
/** Past periods (the design's five; the last runs to the last close). Today's book takes each name's whole move over the
    stretch at once; the hedge is the rule replayed day by day, in today's QQQ dollars. */
const PAST: [string, string, string | null][] = [['2008 crash', '2007-10-31', '2009-03-09'], ['2020 Covid', '2020-02-19', '2020-03-23'],
  ['2022 rate rise', '2022-01-03', '2022-12-28'], ['2025 tariffs', '2025-02-19', '2025-04-08'], ['Late 2026', '2026-10-28', null]];
// the slow half (closes, factors, Past periods) changes once a session; the key carries the session, so it lives the day
const FC_TTL = 12 * 3600_000;
const UA = { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  Accept: 'application/json, text/plain, */*', 'Accept-Language': 'en-US,en;q=0.9' };

// ── outside data: Yahoo (Past periods, the Planner's search) and FRED (the 10-year yield) ──
let ySess: { cookie: string; crumb: string } | null = null;
async function yahooSession() {
  const c = await fetch('https://fc.yahoo.com', { headers: UA, redirect: 'manual' });
  await c.body?.cancel();
  const cookie = (c.headers.get('set-cookie') ?? '').split(';')[0];
  if (!cookie) throw new Error('yahoo: no cookie');
  const r = await fetch('https://query2.finance.yahoo.com/v1/test/getcrumb', { headers: { ...UA, Cookie: cookie } });
  const crumb = (await r.text()).trim();
  if (!r.ok || !crumb || crumb.length > 40) throw new Error(`yahoo crumb ${r.status}`);
  return { cookie, crumb };
}
async function yahoo(path: string): Promise<Row> {
  for (let i = 0; i < 2; i++) {
    if (!ySess) ySess = await yahooSession();
    const r = await fetch(`https://query2.finance.yahoo.com${path}${path.includes('?') ? '&' : '?'}crumb=${encodeURIComponent(ySess.crumb)}`,
      { headers: { ...UA, Cookie: ySess.cookie }, signal: AbortSignal.timeout(12_000) });
    if (r.status === 401 || r.status === 403) { await r.body?.cancel(); ySess = null; continue; }
    if (!r.ok) { await r.body?.cancel(); throw new Error(`yahoo ${r.status}`); }
    return await r.json();
  }
  throw new Error('yahoo refused');
}
/** Daily closes adjusted for splits and dividends, date -> close. */
async function yDaily(sym: string, from: string): Promise<Map<string, number>> {
  const p1 = Math.floor(Date.parse(from + 'T00:00:00Z') / 1000), p2 = Math.floor(Date.now() / 1000);
  const res = (await yahoo(`/v8/finance/chart/${encodeURIComponent(sym)}?period1=${p1}&period2=${p2}&interval=1d&includePrePost=false&events=div,split`))?.chart?.result?.[0];
  const ts: number[] = res?.timestamp ?? [], c: (number | null)[] = res?.indicators?.adjclose?.[0]?.adjclose ?? res?.indicators?.quote?.[0]?.close ?? [];
  const m = new Map<string, number>();
  ts.forEach((t, i) => { const v = c[i]; if (v != null && v > 0) m.set(new Date(t * 1000).toISOString().slice(0, 10), v); });
  return m;
}
async function fred(id: string, from: string): Promise<Map<string, number>> {
  const r = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${from}`, { headers: { 'User-Agent': UA['User-Agent'] }, signal: AbortSignal.timeout(12_000) });
  if (!r.ok) { await r.body?.cancel(); throw new Error(`fred ${r.status}`); }
  const m = new Map<string, number>();
  for (const line of (await r.text()).split('\n').slice(1)) { const [d, v] = line.trim().split(','); const x = Number(v); if (d && v && v !== '.' && Number.isFinite(x)) m.set(d, x); }
  return m;
}

// ── sums ──
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
const sd = (xs: number[]) => { const m = mean(xs); return xs.length > 1 ? Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1)) : 0; };
function pairs(y: Map<string, number>, x: Map<string, number>, days: string[]) {
  const xs: number[] = [], ys: number[] = [];
  for (const d of days) { const a = x.get(d), b = y.get(d); if (a != null && b != null) { xs.push(a); ys.push(b); } }
  return { xs, ys };
}
/** The slope of y on x: how much y moves for one unit of x. */
function beta(y: Map<string, number>, x: Map<string, number>, days: string[]): number | null {
  const { xs, ys } = pairs(y, x, days);
  if (xs.length < MIN_DAYS) return null;
  const mx = mean(xs), my = mean(ys); let sxy = 0, sxx = 0;
  for (let i = 0; i < xs.length; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; }
  return sxx > 0 ? sxy / sxx : null;
}
function corr(y: number[], x: number[]): number | null {
  if (x.length < MIN_DAYS) return null;
  const mx = mean(x), my = mean(y); let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}
/** y on two xs at once: the slope on the second with the first held (a factor's part once QQQ's move is taken out). */
function partial(y: number[], a: number[], b: number[]): number | null {
  if (y.length < MIN_DAYS) return null;
  const ma = mean(a), mb = mean(b), my = mean(y); let saa = 0, sbb = 0, sab = 0, say = 0, sby = 0;
  for (let i = 0; i < y.length; i++) { const A = a[i] - ma, B = b[i] - mb, Y = y[i] - my; saa += A * A; sbb += B * B; sab += A * B; say += A * Y; sby += B * Y; }
  const det = saa * sbb - sab * sab;
  return det > 0 ? (saa * sby - sab * say) / det : null;
}
const retsOf = (cl: [string, number][]) => { const m = new Map<string, number>(); for (let i = 1; i < cl.length; i++) m.set(cl[i][0], cl[i][1] / cl[i - 1][1] - 1); return m; };
const diffsOf = (m: Map<string, number>) => { const ks = [...m.keys()].sort(), o = new Map<string, number>(); for (let i = 1; i < ks.length; i++) o.set(ks[i], m.get(ks[i])! - m.get(ks[i - 1])!); return o; };
/** The smallest QQQ short in hundreds that keeps every replayed day inside the limit; if none does, the one with the
    smallest worst day. P = the book's day in dollars, q = QQQ's move, Q = QQQ's price. */
export function sizeOf(P: number[], q: number[], Q: number, lim = HEDGE.sizeLim): { h: number; ok: boolean; worst: number } {
  const worst = (h: number) => Math.min(...P.map((p, i) => p - h * Q * q[i]));
  for (let h = 0; h <= HEDGE.max; h += 100) { const w = worst(h); if (w >= -lim) return { h, ok: true, worst: w }; }
  let best = 0, bw = -Infinity;
  for (let h = 0; h <= HEDGE.max; h += 100) { const w = worst(h); if (w > bw) { bw = w; best = h; } }
  return { h: best, ok: false, worst: bw };
}
/** The weekly expiry after today: a Friday, or the Thursday before a Friday holiday. */
function weekly(exs: string[], day: string, closed: Set<string>): string | null {
  return exs.find((e) => {
    if (e <= day) return false;
    const w = new Date(e + 'T12:00:00Z').getUTCDay();
    return w === 5 || (w === 4 && closed.has(addDays(e, 1)));
  }) ?? null;
}
/** A book's move, every leg repriced (Black-Scholes at each leg's IV, r 4%): `mv` = each name's move, D = calendar days. */
export function bookMove(names: Row[], mv: (t: string) => number, D: number) {
  let tot = 0; const by = new Map<string, number>();
  for (const n of names) {
    const r = Math.max(-0.95, mv(n.t)), S = n.S, S2 = S * (1 + r);
    let v = n.sh * (S2 - S);
    for (const l of n.legs as Row[]) { const T = l.d / 365, T2 = Math.max(0, (l.d - D) / 365); v += l.q * 100 * (bs(S2, l.K, T2, l.iv, l.put) - bs(S, l.K, T, l.iv, l.put)); }
    by.set(n.t, v); tot += v;
  }
  return { tot, by };
}

// ── the page ──
/** The options held with the hedge (HEDGE_OPT in collar.ts; Nik, 21 Dec 2026: his 12 QQQ calls bought with the short show
    "with the hedge only"). Each contract at its live mid, with its delta from that mid; net = the short and the options
    together, in shares (negative = short). Paid = IBKR's cost for last night's rows plus the fills since. today = worth now
    less worth going into today and less paid today (the hedge card, 21 Dec 2026); opened = the earliest open day. */
async function heldOf(d: Deps, c: Ctx, hq: Row[], short: number): Promise<Row | null> {
  const m = new Map<string, Row>();
  for (const h of hq) for (const o of (h.opts ?? []) as Row[]) {
    const k = `${o.pc}|${o.K}|${o.ex}`, x = m.get(k) ?? m.set(k, { pc: o.pc, K: Number(o.K), ex: String(o.ex), q: 0, cost: 0, prev: 0, cashT: 0, opened: null }).get(k)!;
    x.q += Number(o.q); x.cost += Number(o.cost); x.prev += Number(o.prev || 0); x.cashT += Number(o.cashT || 0);
    if (o.opened && (!x.opened || String(o.opened) < x.opened)) x.opened = String(o.opened);
  }
  const ls = [...m.values()].filter((o) => o.q !== 0).sort((a, b) => (a.ex < b.ex ? -1 : a.ex > b.ex ? 1 : a.K - b.K));
  if (!ls.length) return null;
  const S = Number((await d.db('ticker_quotes_live?ticker=eq.QQQ&select=spot'))[0]?.spot) || 0;
  const qs = new Map(await Promise.all([...new Set(ls.map((o) => o.ex))].map(async (ex) => [ex, await d.quotes('QQQ', ex).catch(() => [])] as const)));
  let net = -short, now = 0, have = true;
  const legs = ls.map((o) => {
    const put = o.pc === 'P', dd = Math.max(daysTo(c.day, o.ex), 1), T = dd / 365;
    const mid = (qs.get(o.ex) ?? []).find((x) => x.put === put && Math.abs(x.K - o.K) < 0.01)?.mid ?? null;
    const iv0 = mid != null && S > 0 ? ivFrom(mid, S, o.K, T, put) : null, iv = iv0 != null && iv0 > 0.01 ? iv0 : 0.2;
    const d1 = S > 0 ? (Math.log(S / o.K) + (0.04 + iv * iv / 2) * T) / (iv * Math.sqrt(T)) : 0, dl = S > 0 ? (put ? N(d1) - 1 : N(d1)) : 0;
    net += o.q * 100 * dl;
    if (mid == null) have = false; else now += o.q * 100 * mid;
    const nowV = mid == null ? null : o.q * 100 * mid;
    return { n: o.q, put, K: o.K, ex: o.ex, d: dd, mid: mid == null ? null : r2(mid), iv: r4(iv), delta: r4(dl), paid: Math.round(o.cost), now: nowV == null ? null : Math.round(nowV),
      today: nowV == null ? null : Math.round(nowV - o.prev - o.cashT), opened: o.opened };
  });
  const opened = ls.map((o) => o.opened).filter(Boolean).sort()[0] ?? null;
  return { legs, n: ls.reduce((a, o) => a + o.q, 0), paid: Math.round(ls.reduce((a, o) => a + o.cost, 0)), now: have ? Math.round(now) : null, net: Math.round(net), S: r2(S),
    delta: Math.round(net + short), today: have ? legs.reduce((a, l) => a + (l.today ?? 0), 0) : null, opened };
}

export async function forecast(d: Deps, c: Ctx, owned: string[], acctIn: string, build: string) {
  /* 21 Dec 2026 (speed): what needs only the session is read while the book is built: the kept indexes and factors (kept
     rows as on Today, collar.ts keptRows: one row for every account with the indexes' and factors' year and QQQ's side of
     Past periods; each name's Past periods return on its own row, so a new name reads only its own history; it was one
     row per set of names, and every new ticker read all of it again) and QQQ's weekly call chain. */
  const sess = sessOf(c), to = sess === c.day ? tradingBefore(c.day, c.closed) : sess, from = addDays(to, -365);
  const baseP = keptRows(d, ['fc2'], { tag: sess, ttl: FC_TTL, good: (v: Row) => (v.idx?.QQQ?.length ?? 0) > 0, build: async () => {
    const b: Row = { idx: {}, fac: {} };
    const idxCl = await Promise.all(INDEXES.map((x) => d.eod(x.t, from, to).catch(() => new Map<string, number>())));
    INDEXES.forEach((x, i) => { b.idx[x.t] = [...idxCl[i].entries()].filter(([k]) => isTrading(k, c.closed)).sort((a, z) => (a[0] < z[0] ? -1 : 1)); });
    const fcl = await Promise.all(FACTORS.map((f) => (f.fred ? fred(f.fred, addDays(to, -270)) : d.eod(f.sym!, addDays(to, -270), to)).catch(() => new Map<string, number>())));
    FACTORS.forEach((f, i) => { b.fac[f.id] = [...fcl[i].entries()].filter(([k]) => k <= to).sort((a, z) => (a[0] < z[0] ? -1 : 1)); });
    b.past = await pastBase(sess).catch((e) => ({ error: String(e?.message ?? e) }));
    return b;
  } }).then((m) => m.get('fc2') ?? { idx: {}, fac: {} } as Row);
  // the weekly calls' chain: the next weekly expiry, its calls, for 3% above the last close
  const chainP = (async () => {
    const ex = weekly(await d.expiries('QQQ'), c.day, c.closed);
    return ex ? { ex, q: await d.quotes('QQQ', ex) } : null;
  })();
  baseP.catch(() => {}); chainP.catch(() => {});
  const col = await collar(d, c, owned, acctIn, build, false, true) as Row;
  if (col.error) return col;
  const { acct } = col;
  const N = (col.names ?? []) as Row[], slow = (col._slow ?? {}) as Row, rbW = (col._rb ?? []) as { t: string; w: number }[];
  const wOf = new Map(rbW.map((x) => [x.t, x.w]));
  const tick = N.map((n) => String(n.t)).sort();
  const base = await baseP;
  const pn = await keptRows(d, tick.map((t) => `fp1|${t}`), { tag: sess, ttl: FC_TTL, par: 5, good: (v: (number | null)[]) => v.some((x) => x != null), build: (k) => pastName(k.slice(4), sess) });
  const sl: Row = { ...base, past: !base.past || base.past.error ? base.past : { per: (base.past.per as Row[]).map((p, i) => ({ ...p, r: Object.fromEntries(tick.flatMap((t) => { const v = pn.get(`fp1|${t}`)?.[i]; return v == null ? [] : [[t, v]]; })) })) } };
  const qcl = (sl.idx.QQQ ?? []) as [string, number][];
  const qR = retsOf(qcl), Q = qcl.at(-1)?.[1] ?? 0;

  // ── each name: price, shares, legs with their IV, a year of returns ──
  const rets = new Map<string, Map<string, number>>();
  for (const t of tick) { const cl = (slow[t]?.closes ?? []) as [string, number][]; if (cl.length > 1) rets.set(t, retsOf(cl)); }
  const legsOf = (n: Row) => {
    const S = Number(n.price), out: Row[] = [];
    const add = (l: Row, put: boolean, sign: number) => {
      const dd = daysTo(c.day, String(l.ex)); if (dd < 0) return;
      const iv = Number(l.now) > 0 && dd > 0 ? ivFrom(Number(l.now), S, Number(l.K), dd / 365, put) : null;
      out.push({ put, K: Number(l.K), d: dd, ex: String(l.ex), q: sign * Number(l.q), iv: r4(iv != null && iv > 0.01 && iv < 5 ? iv : Number(n.iv) > 0.01 && Number(n.iv) < 5 ? Number(n.iv) : 0.4) });
    };
    for (const l of (n.putLegs ?? []) as Row[]) add(l, true, 1);
    for (const l of (n.boughtLegs ?? []) as Row[]) add(l, false, 1);
    for (const l of (n.callLegs ?? []) as Row[]) add(l, false, -1);
    return out;
  };
  const betOf = new Map<string, string>();
  for (const b of (col.bets ?? []) as Row[]) for (const t of b.names as string[]) betOf.set(t, String(b.id));

  // ── the days: the last year of QQQ's sessions; the replay keeps the days most of the book had a price ──
  const year = [...qR.keys()].sort().slice(-YEAR), half = year.slice(-HALF);
  const E = new Map(N.map((n) => [String(n.t), Number(n.delta?.shares ?? 0) * Number(n.price)]));
  const gross = N.filter((n) => rets.has(n.t)).reduce((s, n) => s + Math.abs(E.get(n.t)!), 0);
  const replay = year.filter((dd) => N.reduce((s, n) => s + (rets.get(n.t)?.has(dd) ? Math.abs(E.get(n.t)!) : 0), 0) >= 0.9 * gross);
  const Pd = replay.map((dd) => N.reduce((s, n) => s + E.get(n.t)! * (rets.get(n.t)?.get(dd) ?? 0), 0));
  const qd = replay.map((dd) => qR.get(dd) ?? 0);
  const rule = sizeOf(Pd, qd, Q);

  // ── the hedge: the rule on QQQ's closes, the short from IBKR ──
  // Together adds both books' QQQ short (shares, cost, the earliest open day) and their QQQ options (21 Dec 2026)
  const hq = ((col.hedge ?? []) as Row[]).filter((h) => h.t === 'QQQ');
  const hSh = hq.reduce((a, h) => a + Number(h.shares || 0), 0);
  const hs = hSh > 0 ? {
    shares: hSh, avg: r2(hq.reduce((a, h) => a + Number(h.shares || 0) * Number(h.avg || 0), 0) / hSh),
    opened: hq.filter((h) => h.shares > 0 && h.opened).map((h) => String(h.opened)).sort()[0] ?? null,
    t0: hq.reduce((a, h) => a + Number(h.t0 || 0), 0), cash0: hq.reduce((a, h) => a + Number(h.cash0 || 0), 0),
  } : null;
  // QQQ now, for the hedge card's results (the short's today = worth now less worth at the last close, plus today's cash)
  const qNowP = d.db('ticker_quotes_live?ticker=eq.QQQ&select=spot').then((r) => Number(r[0]?.spot) || 0).catch(() => 0);
  const heldP = heldOf(d, c, hq, hSh);
  heldP.catch(() => {});
  const qs = qcl.map(([dd, v], i) => ({ d: dd, q: i ? v / qcl[i - 1][1] - 1 : 0 }));
  const L = qs.length - 1;
  let ti = -1; for (let i = L; i >= 1; i--) if (qs[i].q <= HEDGE.drop) { ti = i; break; }
  const gone = ti < 0 ? null : L - ti, active = ti >= 0 && gone! < HEDGE.days;
  const state = active ? (hs ? 'run' : 'start') : hs ? 'close' : 'none';
  const nth = (start: string, k: number) => { let x = start, n = 0; while (n < k) { x = addDays(x, 1); if (isTrading(x, c.closed)) n++; } return x; };
  const end = ti >= 0 ? nth(qs[ti].d, HEDGE.days) : null;
  const recent = ti >= 0 && gone! <= HEDGE.after;
  const s0 = recent ? ti - HEDGE.before : L - (HEDGE.before + HEDGE.after);
  const slots = HEDGE.before + 1 + HEDGE.after;
  const bars: Row[] = [];
  for (let k = 0; k < slots; k++) {
    const i = s0 + k;
    if (i < 0) bars.push({ d: null, q: null });
    else if (i <= L) bars.push({ d: qs[i].d, q: r2(qs[i].q * 100) });
    else bars.push({ d: nth(qs[L].d, i - L), q: null });
  }
  // the hedge's sessions so far: IBKR's day result for the books (mtm, the short included) less the short's own day
  let days: Row[] = [];
  if (hs?.opened) {
    const avd = await d.db(`account_value_daily?book_id=in.(${(acct === 'ab' ? ['S', 'N'] : acct === 'a' ? ['S'] : ['N']).filter((b) => owned.includes(b)).join(',')})&report_date=gte.${hs.opened}&select=book_id,report_date,mtm&order=report_date.asc`).catch(() => [] as Row[]);
    const net = new Map<string, number>(); for (const r of avd) net.set(String(r.report_date), (net.get(String(r.report_date)) ?? 0) + Number(r.mtm || 0));
    for (let i = 1; i <= L; i++) {
      const dd = qs[i].d; if (dd < hs.opened) continue;
      const hedge = dd === hs.opened ? -hs.shares * (qcl[i][1] - (hs.avg ?? qcl[i - 1][1])) : -hs.shares * (qcl[i][1] - qcl[i - 1][1]);
      const n = net.get(dd);
      days.push({ d: dd, hedge: Math.round(hedge), net: n == null ? null : Math.round(n), book: n == null ? null : Math.round(n - hedge) });
    }
  }
  days = days.slice(-HEDGE.days);
  // the weekly calls: one per 100 shares short, 3% above Friday's close, the next weekly expiry
  const H = state === 'run' || state === 'close' ? hs!.shares : rule.h;
  let calls: Row | null = null;
  if (Q > 0 && H > 0) {
    try {
      const ch = await chainP, ex = ch?.ex;
      if (ch && ex) {
        const K0 = Math.round(Q * (1 + HEDGE.out)), qq = ch.q.filter((x) => !x.put && x.mid).sort((a, b) => Math.abs(a.K - K0) - Math.abs(b.K - K0))[0];
        const dd = Math.max(daysTo(c.day, ex), 1);
        if (qq) { const iv = ivFrom(qq.mid!, Q, qq.K, dd / 365, false); calls = { n: Math.round(H / 100), K: qq.K, ex, d: dd, mid: r2(qq.mid!), cost: Math.round(Math.round(H / 100) * 100 * qq.mid!), iv: r4(iv != null && iv > 0.01 ? iv : 0.2) }; }
      }
    } catch { /* no chain: the calls are left off */ }
  }

  // ── What if: what you can move, and each name's and index's usual move with it ──
  const series = new Map<string, Map<string, number>>();
  const blend = (ts: string[]) => {
    const m = new Map<string, number>();
    for (const dd of year) { let s = 0, w = 0; for (const t of ts) { const r = rets.get(t)?.get(dd), x = wOf.get(t) ?? 0; if (r != null && x > 0) { s += r * x; w += x; } } if (w > 0) m.set(dd, s / w); }
    return m;
  };
  const betsIn = ((col.bets ?? []) as Row[]).filter((b) => (b.names as string[]).length);
  const nameOf = new Map(N.map((n) => [String(n.t), String(n.name)]));
  const drivers: Row[] = [];
  let bi = 0;
  for (const b of betsIn) {
    const own = b.id === 'own', ts = b.names as string[];
    series.set(b.id, blend(ts));
    drivers.push({ id: b.id, kind: 'bet', own, l: own ? 'On their own' : ts.slice(0, 2).map((t) => nameOf.get(t) ?? t).join(', '), n: own ? null : ++bi,
      tk: ts, nm: ts.map((t) => nameOf.get(t) ?? t).join(', '), money: b.money, pts: false, at: -10, mx: 20, step: 1 });
  }
  const allT = rbW.map((x) => x.t);
  series.set('all', blend(allT));
  drivers.push({ id: 'all', kind: 'all', l: 'Whole portfolio', tk: [...allT].sort((a, b) => (wOf.get(b) ?? 0) - (wOf.get(a) ?? 0)), nm: `All ${N.length} names move together`, pts: false, at: -10, mx: 20, step: 1 });
  for (const x of INDEXES) { series.set(x.id, retsOf(sl.idx[x.t] ?? [])); drivers.push({ id: x.id, kind: 'index', l: x.t, nm: x.sub, pts: false, at: -10, mx: 20, step: 1 }); }
  for (const f of FACTORS) {
    const m = new Map((sl.fac[f.id] ?? []) as [string, number][]);
    series.set(f.id, f.pts ? diffsOf(m) : retsOf([...m.entries()]));
    drivers.push({ id: f.id, kind: 'factor', l: f.l, nm: f.sub, pts: f.pts, at: f.at, mx: f.pts ? 1 : 20, step: f.pts ? 0.25 : 1 });
  }
  const winOf = (dr: Row) => (dr.kind === 'factor' ? half : year);
  const replaySet = new Set(replay), Pby = new Map(replay.map((dd, i) => [dd, Pd[i]]));
  for (const dr of drivers) {
    const X = series.get(dr.id) ?? new Map(), win = winOf(dr), xs = win.map((dd) => X.get(dd)).filter((v): v is number => v != null);
    dr.sig = xs.length >= MIN_DAYS ? r5(sd(xs)) : null;   // a usual day, as a fraction (points for the yield)
    dr.days = xs.length;
    dr.ix = Object.fromEntries(INDEXES.map((x) => [x.t, x.id === dr.id ? 1 : r4(beta(series.get(x.id) ?? new Map(), X, win) ?? 0)]));
    if (dr.kind === 'factor') {
      const ds = win.filter((dd) => replaySet.has(dd) && X.has(dd) && qR.has(dd));
      const P = ds.map((dd) => Pby.get(dd)!), F = ds.map((dd) => X.get(dd)!), q = ds.map((dd) => qR.get(dd)!);
      const k = corr(P, F), b1 = beta(new Map(ds.map((dd, i) => [dd, P[i]])), new Map(ds.map((dd, i) => [dd, F[i]])), ds), b2 = partial(P, q, F);
      dr.link = k == null ? null : r2(k);
      dr.mkt = b1 && b2 != null && Math.abs(b1) > 0 ? r2(Math.max(0, Math.min(1, 1 - b2 / b1))) : null;   // share of the usual move that is the market
    }
  }
  // each name's beta to each driver; a name with no year of prices takes its bet's average (by weight)
  const B: Record<string, Record<string, number>> = {};
  for (const n of N) B[n.t] = {};
  for (const dr of drivers) {
    const X = series.get(dr.id) ?? new Map(), win = winOf(dr);
    for (const n of N) { const y = rets.get(n.t); const b = y ? beta(y, X, win) : null; if (b != null) B[n.t][dr.id] = r4(b); }
    for (const n of N) if (B[n.t][dr.id] == null) {
      const peers = N.filter((m) => m.t !== n.t && B[m.t][dr.id] != null && (betOf.get(m.t) ?? 'own') === (betOf.get(n.t) ?? 'own'));
      const pool = peers.length ? peers : N.filter((m) => B[m.t][dr.id] != null);
      const w = pool.reduce((s, m) => s + (wOf.get(m.t) ?? 0), 0);
      B[n.t][dr.id] = r4(w > 0 ? pool.reduce((s, m) => s + B[m.t][dr.id] * (wOf.get(m.t) ?? 0), 0) / w : 0);
    }
  }
  const names = N.map((n) => ({ t: n.t, name: n.name, bet: betOf.get(n.t) ?? null, S: r4(Number(n.price)), sh: Number(n.shares) || 0, legs: legsOf(n), b: B[n.t], hist: rets.has(n.t), w: wOf.get(n.t) ?? 0 }));

  // ── Past periods: today's book through five real stretches ──
  let past: Row[] | null = null;
  if (sl.past && !sl.past.error) {
    past = (sl.past.per as Row[]).map((p) => {
      const known = new Map<string, number>(Object.entries(p.r as Record<string, number>));
      const avgOf = (ts: string[]) => { let s = 0, w = 0; for (const t of ts) { const r = known.get(t), x = wOf.get(t) ?? 0; if (r != null && x > 0) { s += r * x; w += x; } } return w > 0 ? s / w : null; };
      const bookAvg = avgOf(allT) ?? p.q;
      const mv = (t: string) => known.get(t) ?? avgOf(((col.bets ?? []) as Row[]).find((b) => (b.names as string[]).includes(t))?.names ?? []) ?? bookAvg;
      const a = bookMove(names, mv, 0).tot;
      const hedge = -H * Q * (p.onSum as number);   // the short, on only on the rule's days, in today's QQQ dollars
      return { t: p.t, from: p.from, to: p.to, q: r1(p.q * 100), a: Math.round(a), b: Math.round(a + hedge), on: p.on, missing: tick.filter((t) => !known.has(t)) };
    });
  }

  // ── the Planner's inputs: a year of each name's returns on one calendar, the Real bets weights and links ──
  const yr = year.slice(-YEAR), qNow = await qNowP;
  return {
    build, at: new Date().toISOString(), day: c.day, sess, acct, label: col.label, state: col.state,
    book: { value: col.book?.value ?? 0 },
    hedge: {
      state, lim: HEDGE.lim, sizeLim: HEDGE.sizeLim, size: H, sizeRule: rule.h, sizeOk: rule.ok, Q: r2(Q), qAt: qcl.at(-1)?.[0] ?? null,
      trig: ti >= 0 ? { d: qs[ti].d, q: r2(qs[ti].q * 100) } : null, gone, left: active ? HEDGE.days - gone! : 0, end, quiet: ti < 0 ? L : gone,
      S: r2(qNow), short: hs ? { shares: hs.shares, avg: hs.avg, opened: hs.opened, since: qNow > 0 ? Math.round(-hs.shares * (qNow - hs.avg)) : null,
        today: qNow > 0 && Q > 0 ? Math.round(-hs.shares * qNow + hs.t0 * Q + hs.cash0) : null } : null,
      calls, held: await heldP.catch(() => null),
      bars, trI: recent ? HEDGE.before : -1, todayI: L - s0, endI: recent ? HEDGE.before + HEDGE.days : -1, days,
    },
    drivers, names,
    bets: betsIn.map((b) => ({ id: b.id, names: b.names, money: b.money })),
    past, pastErr: sl.past?.error ?? null,
    plan: {
      days: yr, rets: Object.fromEntries(tick.filter((t) => rets.has(t)).map((t) => [t, yr.map((dd) => { const v = rets.get(t)!.get(dd); return v == null ? null : r5(v); })])),
      rb: rbW, links: col._links ?? {}, linkAvg: col._linkAvg ?? null, half: LINK_HALF,
      replay, P: Pd.map((x) => Math.round(x)), q: qd.map(r5), E: Object.fromEntries([...E].map(([t, v]) => [t, Math.round(v)])),
    },
  };
}

/** Past periods' raw data, once a session: each name's move over each stretch (Yahoo, adjusted closes) and the days the
    rule had the short on with QQQ's move those days. */
const atOn = (m: Map<string, number>, d: string) => { let best: string | null = null; for (const k of m.keys()) if (k <= d && (!best || k > best)) best = k; return best ? m.get(best)! : null; };
/** Past periods, QQQ's side (the same for every account): its move over each period, and the rule over QQQ's whole
    history, on for the 20 sessions after each close down 3% or more. */
async function pastBase(sess: string) {
  const qm = await yDaily('QQQ', '2007-06-01');
  const qk = [...qm.keys()].sort(), qv = qk.map((k) => qm.get(k)!);
  const onDay = new Map<string, boolean>(); let left = 0;
  for (let i = 1; i < qk.length; i++) { onDay.set(qk[i], left > 0); const q = qv[i] / qv[i - 1] - 1; if (q <= HEDGE.drop) left = HEDGE.days; else if (left) left--; }
  const per = PAST.map(([t, from, to0]) => {
    const to = to0 ?? sess;
    const a = atOn(qm, from)!, b = atOn(qm, to)!;
    let onSum = 0, on = 0;
    for (let i = 1; i < qk.length; i++) if (qk[i] > from && qk[i] <= to && onDay.get(qk[i])) { onSum += qv[i] / qv[i - 1] - 1; on++; }
    return { t, from, to, q: r5(b / a - 1), onSum: r5(onSum), on };
  });
  return { per };
}
/** One name's move over each Past period (null where it was not listed yet, or Yahoo has no history: its bet's average). */
async function pastName(t: string, sess: string): Promise<(number | null)[]> {
  const m = await yDaily(t === 'SPCX' ? 'SPCX' : t.replace('.', '-'), '2007-06-01').catch(() => new Map<string, number>());
  const first = [...m.keys()].sort()[0];
  return PAST.map(([, from, to0]) => {
    if (!first || first > from) return null;
    const a = atOn(m, from), b = atOn(m, to0 ?? sess);
    return a && b ? r5(b / a - 1) : null;
  });
}

// ── the Planner ──
/** Matches for what is typed: US stocks and ETFs, with the last close (Yahoo's search, then Theta's close). */
export async function planFind(d: Deps, q: string, to: string) {
  const s = q.trim();
  if (!s || s.length > 24) return { q: s, matches: [] };
  const j = await yahoo(`/v1/finance/search?q=${encodeURIComponent(s)}&quotesCount=8&newsCount=0&listsCount=0&enableFuzzyQuery=false`).catch(() => ({}));
  const US = new Set(['NMS', 'NYQ', 'NGM', 'NCM', 'ASE', 'PCX', 'BTS', 'NAS', 'NYS']);
  const xs = ((j as Row).quotes ?? []).filter((x: Row) => (x.quoteType === 'EQUITY' || x.quoteType === 'ETF') && US.has(String(x.exchange)) && /^[A-Z.\-]{1,6}$/.test(String(x.symbol))).slice(0, 6);
  const out = await Promise.all(xs.map(async (x: Row) => {
    const t = String(x.symbol).replace('-', '.');
    const m = await d.eod(t, addDays(to, -10), to).catch(() => new Map<string, number>());
    const last = [...m.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).at(-1);
    return { t, name: clean(String(x.longname ?? x.shortname ?? t)), kind: x.quoteType === 'ETF' ? 'ETF' : 'Stock', price: last ? r2(last[1]) : null };
  }));
  return { q: s, matches: out.filter((x) => x.price != null) };
}
/** One name to plan: a year of returns on the page's calendar, the price, and the put (at the money, Dec 2027, or the
    furthest listed when there is no Dec 2027). */
export async function planOne(d: Deps, c: Ctx, t0: string, name0: string | null) {
  const t = t0.trim().toUpperCase();
  if (!/^[A-Z.]{1,6}$/.test(t)) return { t, err: 'not found' };
  const to = tradingBefore(c.day, c.closed), from = addDays(to, -365);
  const m = await d.eod(t, from, to).catch(() => new Map<string, number>());
  const cl = [...m.entries()].filter(([k]) => isTrading(k, c.closed)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
  if (cl.length < 2) return { t, err: 'not found' };
  const S = cl.at(-1)![1], R = retsOf(cl);
  let name = name0;
  if (!name) {
    const j = await yahoo(`/v1/finance/search?q=${encodeURIComponent(t)}&quotesCount=3&newsCount=0`).catch(() => ({}));
    const hitQ = ((j as Row).quotes ?? []).find((x: Row) => String(x.symbol).replace('-', '.') === t);
    name = hitQ ? clean(String(hitQ.longname ?? hitQ.shortname ?? t)) : t;
  }
  let put: Row | null = null, note: string | null = null;
  try {
    const exs = (await d.expiries(t)).filter((e) => e > c.day);
    const want = '2027-12-17';
    const ex = exs.includes(want) ? want : exs.filter((e) => e.startsWith('2027-12')).sort().at(-1) ?? exs.at(-1) ?? null;
    if (ex && !ex.startsWith('2027-12')) note = 'furthest';
    if (ex) {
      const qq = (await d.quotes(t, ex)).filter((x) => x.put && x.mid).sort((a, b) => Math.abs(a.K - S) - Math.abs(b.K - S))[0];
      if (qq) {
        const T = daysTo(c.day, ex) / 365, iv = ivFrom(qq.mid!, S, qq.K, T, true) ?? 0.4;
        const d1 = (Math.log(S / qq.K) + (0.04 + iv * iv / 2) * T) / (iv * Math.sqrt(T));
        const Nd = (x: number) => 0.5 * (1 + erf(x / Math.SQRT2));
        put = { K: qq.K, ex, mid: r2(qq.mid!), iv: r4(iv), delta: r4(Nd(d1) - 1) };
      }
    }
  } catch { /* no chain */ }
  if (!put) note = 'no puts';
  return { t, name, S: r2(S), at: cl.at(-1)![0], put, note, rets: Object.fromEntries([...R].map(([k, v]) => [k, r5(v)])), days: cl.length - 1 };
}
/** A company's name without its legal ending: "Costco Wholesale Corporation" -> "Costco Wholesale". */
function clean(n: string) {
  let s = n.trim(), was = '';
  while (s !== was) { was = s; s = s.replace(/[,.]?\s+(Inc\.?|Incorporated|Corporation|Corp\.?|Company|Co\.?|Holdings?|Ltd\.?|Limited|plc|PLC|N\.V\.|S\.A\.|AG|SE|L\.P\.|Class [A-C])$/i, '').trim(); }
  s = s.replace(/^The\s+/i, '');
  return s || n;
}
function erf(x: number) { const s = Math.sign(x), a = Math.abs(x), t = 1 / (1 + 0.3275911 * a); return s * (1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-a * a)); }
