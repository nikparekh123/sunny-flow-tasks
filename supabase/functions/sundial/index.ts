/**
 * sundial: Sundial 1.0, the selling engine (docs/SUNDIAL.md; the rules live in _shared/sundial.ts). For each name it
 * covers (NVDA and SpaceX in book N, Nik 25 Nov 2026) it reads the book as it stands, the price, the closes, the saved
 * IV and the next expiry's live chain, and answers in the Income board's five columns (Nik, 25 Nov 2026):
 *   toSell   what to sell: every trading day (NVDA, SpaceX, TLT; Fridays for the weekly names) the calls (count by the
 *            +20% test) and the puts per expiry (none for NVDA and SpaceX since 5 Dec 2026, Controls; TLT 10 a week over
 *            its three expiries) on the slot's expiry (slotOf: the next three in a row for NVDA, SpaceX and TLT, the nearest
 *            Friday at least 2 trading days away for the weekly names), live all day; once
 *            a name has no sale left today, its next sale (Nik, 1 Dec 2026); on a big drop TLT's extra puts (NVDA and
 *            SpaceX none since 7 Dec 2026)
 *   close    calls worth half or less of their sale price on trading day 1 or 2 after the sale: buy back
 *   working  every other open sold leg, with the share of its premium kept so far (in the money ones flagged; hold)
 *   expiring legs that expire today and what happens to each at the close
 *   banked   sold legs closed or expired since Monday, with what each kept
 * Nik decides what to buy; the one purchase suggested here is the stay-long buy (NVDA, _shared/staylong.ts, Nik 29 Nov
 * 2026): toBuy on the board, a 'buy' run and one push the first time a day NVDA crosses the rally or dip line.
 *
 * POST { mode, account?, name? }:
 *   'audit' (the scheduler) the check at 10 AM, 12 PM, 2 PM and 4 PM New York: is anything over or under suggested?
 *   'board' (an owner of book N) the Sundial board for account a | b | ab and name all | a ticker (README 2026-11-27 §4).
 *   'board2' { account } (an owner) the board of handoff 2026-12-07: name cards, To buy, To sell by date, To close,
 *           Working, Banked and each name's Size and Expiries; kept 9 s in sundial_board_cache ({fresh: true} skips it).
 *   'settings_save' { t, size?, expiries?, account? } (Nik's logins only): Size and Expiries for one ticker, logged,
 *           acting at once; the reply carries the rebuilt board.
 *   'view'  (an owner of the book, or the scheduler's key) works it out and returns it, nothing saved or sent.
 *   'tick'  (the scheduler, every minute 13-21 UTC on weekdays): outside the session it returns at once. In the session
 *           it watches each name for the big drop (live price at or under yesterday's close less 2 daily SD) and, the
 *           first time a day, saves a 'drop' run and pushes Nik. From 15 minutes before the close (3:45 PM, 12:45 PM on
 *           an early-close day) it saves the day's 'plan' run once (a record; the board no longer locks to it) and
 *           pushes the early buy-backs due then. No push for the sale itself (Nik, 1 Dec 2026).
 *   'controls'          (any owner) Controls (handoff 2026-12-01 §1): every name the login may see by account, each with
 *                       its four values, their steps and words, the next sale and the last five changes.
 *   'controls_preview'  { t, values }: one line a changed value, what it does at the next sale (the engine itself).
 *   'controls_save'     { t, values } (Nik's logins only, an owner of book S): checks, stores, logs, returns the name.
 *   'collar' { account } (any owner) the Sundial page; 'lean_save' { t, lean: less|normal|more } (Nik's logins only) sets
 *           a name's lean, the top of its delta range (collar.ts RANGE, 21 Dec 2026).
 *   'metrics' (any owner; backend only, Nik 15 Dec 2026) the book's five metrics a name and in total: Correlation, Max
 *           loss (+ the no-floor line), Put cost, Calls sold kept, Covered; each book the login owns and Together.
 *           Plus five more the same day: gain so far (shares, puts, bought calls), room before the put takes over, a 10%
 *           fall from here, and when each floor ends.
 * Runs are saved in sundial_runs (one row per book, name, kind and day; owners of the book may read them).
 * Pushes go to Nik's login only (meta.user_id), not to every member of book N.
 *
 * ⚠ DEPLOY WITH verify_jwt = false: the scheduler sends x-cron-key (vault cron_secret), not a JWT. The function checks
 * it, or a signed-in user who owns the book. Anyone else gets a 401.
 * No em dashes in any words written here (Nik).
 */
import { addDays, atmCall, bookAt, bs, callSd, dropLine, FIX, fixPlan, isWeekday, ivFrom, needCalls, needShares, putSd, room, RULES, safeTo, signals, strikeAt, tdays, test20, yrs, type Leg, type Signals } from '../_shared/sundial.ts';
import { collar, HEDGE_OPT, MARKS, tradingBefore as tbefore } from './collar.ts';
import { forecast, planFind, planOne } from './forecast.ts';
const tradingBeforeDay = (c: { day: string; closed: Set<string> }) => tbefore(c.day, c.closed);
import { BOOKS } from '../_shared/books.ts';
import { hasMood, MOOD_LINES, moodOf, nameReads, type Mood, type MoodIn } from '../_shared/mood.ts';
import { delta as dlt, lines as stayLines, monthlyAfter, STAY } from '../_shared/staylong.ts';

const BUILD = '2026-12-21.5';
// ⚠ SELLS OFF (Nik, 16 Dec 2026: "We won't be selling calls anymore, as agreed for all tickers. It will only be on demand,
// like 5%"; "turn off the To do sells and alerts"). To do shows no sale, no buy and no Time to buy; the minute tick sends no room, fix,
// drop, buy or 3:45 PM pushes. Kept: the buy-back rows and the expiry-day guard and in-the-money warnings, so calls
// already sold are not assigned. The new Sundial (collar page, handoff 2026-12-16) replaces this board.
const SELLS_OFF = true;
// ⚠ DANGER BUYS ONLY (Nik, 10 Dec 2026: "leave the opportunity buy for now"; "don't suggest to buy 900 shares of TLT for
// now"; "Do suggest when Nvidia or SpaceX really jump up and we have to buy to cover up"). A share buy shows only when the
// book is under its line, sized to bring the legs already sold back to it, or on NVDA's rally card (the book short if it
// keeps rising). Off until he asks: the buy that frees more sales (TLT's 900 shares for 12 more calls, the extra in a
// danger buy) and the dip card. true brings both back.
const OPP_BUYS = false;
// Every name Sundial covers, each with its own settings (Nik, 27 Nov 2026; docs/SUNDIAL.md). Tickers, never names.
//   cad      'daily' sells on any listed expiry (NVDA, SpaceX, and TLT since 6 Dec 2026: Nik, "It should follow the same
//            cadence as SpaceX and Nvidia"); 'weekly' on Fridays only (one expiry, no cap). WHEN is not
//            a day of the week but a slot (slotOf, Nik 1 Dec 2026: "You have to time the expiry, not the notification")
//   up       the test size: no loss on any rise up to it at any close in the next 5 sessions
//   puts     puts sold on each new expiry; putCap the most open sold puts ('target': the shares still wanted, in puts)
//   putsWeek puts is a WEEK's count, split over the week's expiries (TLT, Nik 6 Dec 2026: "10 puts across 3 expiries"):
//            a third (rounded down) on Monday's and on Wednesday's, the rest on Friday's (or the Thursday before a Friday
//            holiday): 3, 3 and 4 for 10. A week whose Monday is a holiday sells 7.
//   earn     an expiry spanning a report: 'puts1sd' no calls, puts at 1 SD (NVDA, SPCX); 'nothing' (the weekly names)
//   early    the 50% close in the first 2 days (NVDA, SPCX only: it lost on the weekly names and TLT, 27 Nov test; TLT
//            kept without it on the next three, Nik 6 Dec 2026)
//   drop     extra puts on a big down day (2 daily SD), up to the put cap
// FIS is off (Nik 27 Nov: hold the shares, sell nothing), so it is not listed. Sunny's names first (Together's order).
//   dropPuts  [at 2 daily SD, at 3 daily SD]: the extra puts a big drop sells in all that day (none: up to the put cap)
//   stay      the stay-long buys (NVDA only, Nik 29 Nov 2026; _shared/staylong.ts)
//   floor     the Floor card (NVDA, SPCX: shares with 2029 puts, Nik 2 Dec 2026); not TLT
//   atm, size calls at the money, and size x the expiry cap (NVDA, SPCX since 7 Dec 2026, Nik: "We can do third on both";
//            "yes to both"): a third of the cap (half the empty room) on each expiry, rounded. The 11 Nov strike tables
//            (week, trend, rich/cheap) no longer move their strike. Tested 6 Dec: a third at the money against full and
//            0.75 SD full, real NVDA Feb-Dec 2026 and 3-month forward paths on both names (research/sizing-ideas,
//            nvda-sd-levels, spcx-sd-levels); 0.75 SD full was last or near last in every test. Close and re-sale rules
//            unchanged (Nik 7 Dec: yes, keep them).
//   exp       Expiries open (Controls): the slots, how many expiries carry sales at once. Daily names 3, Friday names 1.
//   (Loss limit: removed 2 Dec 2026, Nik: "Remove the loss limit in controls find it not useful". The Floor card shows
//   the worst case only; the sundial_controls.loss_limit column is no longer read or written.)
// The four Controls values (up, puts, putCap or target, exp) are read from sundial_controls on every run
// (loadControls); the values below are the defaults when the table cannot be read.
interface Name { free?: boolean; book: string; t: string; label: string; cad: 'daily' | 'weekly'; up: number; puts: number; putsWeek?: boolean; putCap: number | 'target'; target?: number; earn: 'puts1sd' | 'nothing'; early: boolean; drop: boolean; dropPuts?: [number, number]; stay?: boolean; floor?: boolean; atm?: boolean; size?: number; sizeKey?: SizeKey; exp?: number; expPick?: number | null }
// The Friday names at the money, sized by the MOOD since 8 Dec 2026 (Nik: "apply the same logic of selling 1/3, 25%, 35%
// to all the other stocks", FIS still off; "One Friday, as now"; earnings weeks 50% at the money; "At the money"): one
// Friday at a time as before, its size the mood's share of what the book carries with no calls sold (Normal 35%), no
// puts on an earnings week as before.
const W6 = { book: 'S', cad: 'weekly', earn: 'nothing', early: false, drop: false, putCap: 1000, atm: true, size: 0.35 } as const;
const BASE: Name[] = [
  { ...W6, t: 'NFLX', label: 'NFLX', up: 0.15, puts: 10 },
  { ...W6, t: 'UBER', label: 'UBER', up: 0.15, puts: 10 },
  { ...W6, t: 'BABA', label: 'BABA', up: 0.20, puts: 4 },
  { ...W6, t: 'LULU', label: 'LULU', up: 0.17, puts: 6 },
  { ...W6, t: 'NKE', label: 'NKE', up: 0.11, puts: 5 },
  // NVDA and SpaceX: no big-drop puts (Nik, 7 Dec 2026: "Stop the big-drop puts for NVDA and SpaceX"); calls only
  // NVDA, SpaceX and SPY: at the money, sized by the MOOD since 8 Dec 2026 (_shared/mood.ts; Nik: "build it")
  // SHARES FREE (Nik, 14 Dec 2026: "I only want to sell calls on calls bought and not on shares... I want my shares to be
  // free and able to run"; "For SPCX and NVDA"; he picked the strict way): calls are sized by the +20% test on the
  // options alone, the shares counted as none. Safe to, the fix and the buy still read the whole book.
  { book: 'N', t: 'NVDA', label: 'NVDA', cad: 'daily', up: 0.20, puts: 2, putCap: 30, earn: 'puts1sd', early: true, drop: false, stay: true, floor: true, atm: true, size: 0.35, free: true },
  { book: 'N', t: 'SPCX', label: 'SPCX', cad: 'daily', up: 0.20, puts: 2, putCap: 30, earn: 'puts1sd', early: true, drop: false, floor: true, atm: true, size: 0.35, free: true },
  // SPY in book N (Nik, 8 Dec 2026: "SPY in book N"; "daily calls for the next 3 days"; the +10% line from his 7 Dec
  // test, "Always be 10% positive upside"): calls only, at the money, the next three daily expiries, the moods at most 75%
  { book: 'N', t: 'SPY', label: 'SPY', cad: 'daily', up: 0.10, puts: 0, putCap: 30, earn: 'puts1sd', early: true, drop: false, atm: true, size: 0.35 },
  // TLT keeps the 6 Dec rule: the next three, full size, the SD tables' strike (7 Dec 2026, Nik first moved it to a third at
  // the money, then the same day: "keep tlt how it was before not SPCX and NVDA style"; "The 6 Dec rule")
  // ⚠ NO PUTS ON ANY NAME (Nik, 10 Dec 2026: "remove the put selling for all stocks. I don't want to sell puts anymore. I
  // think I want to wait"): every name's Controls puts set to 0 (back on there), and TLT's big-drop puts off here.
  { book: 'N', t: 'TLT', label: 'TLT', cad: 'daily', up: 0.065, puts: 10, putsWeek: true, putCap: 'target', target: 5000, earn: 'nothing', early: false, drop: false, dropPuts: [10, 20] },
];
let NAMES: Name[] = BASE;
// ⚠ SIZE (Controls, handoff 2026-12-07 §3; Nik: "1/3, half, three-fourth, full and 0.75 SD"): NVDA, SpaceX and SPY only,
// at once. The other names save it and keep their own rule (TLT the 6 Dec rule, full at the SD tables; the Friday names
// one Friday at a time). ⚠ MOOD AND PERCENT (Nik, 8 Dec 2026: "33 seems odd ... even in the multiplication of 5"; the
// moods, "build it"): 'mood' (the default) sizes each date by the market (_shared/mood.ts); the fixed sizes stay as
// overrides, in percent, and the third is 35%. The stored keys are unchanged ('1/3' is 35%). 0.75 SD sells 35% at 0.75 SD
// out of the money.
type SizeKey = 'mood' | '1/3' | '1/2' | '3/4' | 'full' | '0.75sd';
const SIZES: Record<SizeKey, { frac: number; label: string; words: string; of: string }> = {
  'mood': { frac: 0.35, label: 'Mood', words: 'the mood', of: '35% is ' },
  '1/3': { frac: 0.35, label: '35%', words: '35%', of: '35% is ' },
  '1/2': { frac: 0.5, label: '50%', words: '50%', of: '50% is ' },
  '3/4': { frac: 0.75, label: '75%', words: '75%', of: '75% is ' },
  'full': { frac: 1, label: '100%', words: '100%', of: '100% is ' },
  '0.75sd': { frac: 0.35, label: '0.75 SD', words: '35%', of: '35% is ' },
};
const isSize = (x: unknown): x is SizeKey => typeof x === 'string' && x in SIZES;
const NO_CAP = 1000;   // "No limit" on Most puts open (Sunny's Friday names)
const defExp = (n: { cad: string }) => (n.cad === 'daily' ? 3 : 1);
/** The saved Controls over the code's defaults (Nik, 1 Dec 2026). A missing row or an unreadable table keeps the default. */
async function loadControls() {
  const rows = await db('sundial_controls?select=ticker,up,puts,put_cap,target,expiries,size,expiries_pick');
  const by = new Map(rows.map((r) => [String(r.ticker), r]));
  NAMES = BASE.map((n) => {
    const r = by.get(n.t);
    if (!r) return n;
    const up = Number(r.up), puts = Number(r.puts), exp = Number(r.expiries);
    const target = r.target == null ? null : Number(r.target), cap = r.put_cap == null ? null : Number(r.put_cap);
    return {
      ...n,
      up: up > 0 && up < 1 ? up : n.up,
      puts: Number.isInteger(puts) && puts >= 0 ? puts : n.puts,
      ...(n.putCap === 'target' ? { target: target != null && target >= 0 ? target : n.target } : { putCap: cap != null && cap >= 0 ? cap : NO_CAP }),
      exp: Number.isInteger(exp) && exp >= 1 ? exp : defExp(n),
      ...(n.atm && isSize(r.size) ? { sizeKey: r.size, size: SIZES[r.size].frac } : {}),
      expPick: r.expiries_pick == null ? null : Number(r.expiries_pick),
    };
  });
}
const upWord = (up: number) => `Safe to +${String(+(up * 100).toFixed(1))}%`;
const NIK = '85dd190f-9381-4acf-b123-7f1f6f778947';   // nik@sunnyfi.co: Sundial's pushes go to his phones only
const URL_ = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const THETA_URL = Deno.env.get('THETA_URL') ?? '';
const THETA_KEY = Deno.env.get('THETA_PROXY_KEY') ?? '';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-key, x-admin-key' };
const json = (s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
type Row = Record<string, any>;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const md = (d: string) => `${MON[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(8, 10))}`;
const my = (d: string) => `${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const wd = (d: string) => new Date(d + 'T12:00:00Z').getUTCDay();
const r2 = (x: number) => Math.round(x * 100) / 100;
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const kfmt = (K: number) => (K % 1 ? K.toFixed(K * 2 % 1 ? 2 : 1) : String(K));

// ── Who may call ──
// editor: may change Controls (Nik, 1 Dec 2026, question C2: "Only me"): an owner of book S (his logins), or the
// scheduler's key. uid: the login's user id, for the Controls history.
async function caller(req: Request): Promise<{ cron: boolean; books: string[]; full: boolean; editor: boolean; uid: string | null } | null> {
  const cron = Deno.env.get('CRON_SECRET');
  if (cron && (req.headers.get('x-cron-key') === cron || req.headers.get('x-admin-key') === cron)) return { cron: true, books: [...new Set(BASE.map((n) => n.book))], full: true, editor: true, uid: null };
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return null;
  // ⚠ RESULTS ONLY FOR NICOLAY (Nik, 29 Nov 2026: "I trade it he has no view of it. He is not involved in day to day"):
  // every owner sees the board, but a login the database's sundial_allowed() says no to (Nicolay's) gets it without
  // the action cards (To buy, To sell, Close, the big drop), so the two of them can never act on one plan.
  // the two questions side by side (21 Dec 2026, speed)
  const ask = (fn: string) => fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: ANON, Authorization: auth, 'Content-Type': 'application/json' }, body: '{}' });
  const [ok, r] = await Promise.all([ask('sundial_allowed'), ask('my_owned_books')]);
  if (!ok.ok || !r.ok) { await ok.body?.cancel(); await r.body?.cancel(); return null; }
  const full = (await ok.json()) === true;
  const books = (await r.json()) as unknown[];
  const ids = books.map((b) => (typeof b === 'string' ? b : (b as Row)?.my_owned_books));
  const own = [...new Set(BASE.map((n) => n.book))].filter((b) => ids.includes(b));
  // the token was just accepted by the database, so its subject is the login
  let uid: string | null = null;
  try { uid = String(JSON.parse(atob(auth.slice(7).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub ?? '') || null; } catch { uid = null; }
  return own.length ? { cron: false, books: own, full, editor: own.includes('S'), uid } : null;
}
// A Controls preview works one name out several times (once as saved, once per changed value): within that request each
// read is fetched once (memo), so the extra runs cost no more database or Theta reads.
let MEMO: Map<string, Promise<Row[]>> | null = null;
const memo = (key: string, f: () => Promise<Row[]>): Promise<Row[]> => {
  if (!MEMO) return f();
  let p = MEMO.get(key);
  if (!p) { p = f(); MEMO.set(key, p); }
  return p;
};
const db = (path: string): Promise<Row[]> => memo('db:' + path, async () => {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: SK, Authorization: `Bearer ${SK}` } });
  if (!r.ok) { await r.body?.cancel(); return []; }
  return await r.json();
});
const dbPage = (path: string): Promise<Row[]> => memo('page:' + path, () => dbPageRaw(path));
const dbPageRaw = async (path: string): Promise<Row[]> => {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: SK, Authorization: `Bearer ${SK}`, Range: `${from}-${from + 999}` } });
    if (!r.ok) { await r.body?.cancel(); return out; }
    const rows = await r.json() as Row[]; out.push(...rows);
    if (rows.length < 1000) return out;
  }
};
const send = async (method: string, path: string, body: unknown, prefer = 'return=minimal') => {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { method, headers: { apikey: SK, Authorization: `Bearer ${SK}`, 'Content-Type': 'application/json', Prefer: prefer }, body: JSON.stringify(body) });
  const ok = r.ok; await r.body?.cancel(); return ok;
};

// ── New York's clock and the exchange calendar ──
const nyNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, mins: (Number(p.hour) % 24) * 60 + Number(p.minute) };
};
async function calendar(day: string) {
  // a year back, so the closes can skip the holidays (the close job stored a close on them until 27 Nov 2026)
  const rows = await db(`market_calendar?date=gte.${addDays(day, -400)}&date=lte.${addDays(day, 60)}&select=date,kind,closes`);
  const closed = new Set(rows.filter((r) => r.kind === 'closed').map((r) => String(r.date)));
  // early-close days (1 PM), so a sale on one is at 12:45 PM
  const early = new Map(rows.filter((r) => r.kind === 'early_close' && r.closes).map((r) => [String(r.date), Number(String(r.closes).slice(0, 2)) * 60 + Number(String(r.closes).slice(3, 5))]));
  const closeMins = early.get(day) ?? 16 * 60;
  const open = isWeekday(day) && !closed.has(day);
  return { closed, closeMins, open, early };
}

// ── Theta: expiries and one expiry's live quotes ──
// ⚠ A FAILED READ IS NOT "NOTHING THERE" (Nik, 10 Dec 2026: "it showed me to sell some SpaceX calls, but then it just
// kind of disappeared ... it came back, again, it's disappearing"). A read that Theta did not answer in 15 s (or answered
// with a server error or too many requests) used to come back empty, so the name had no expiries or no chain, and its To
// do row vanished until the next check. Now a failed read gives the last good answer (THETA_LAST, kept in the instance):
// the expiry list, open interest and closes for 6 hours, a live chain for 2 minutes. Only Theta's own "no data" (472) or
// "not on the plan" (403) is a real empty. A failed read with nothing to fall back on marks the symbol (THETA_MISS), and
// board2Cached then answers with the last good board instead of one with that name missing.
const THETA_LAST = new Map<string, { at: number; rows: Row[] }>();
const THETA_MISS = new Map<string, number>();
const thetaKeep = (path: string) => (path.includes('/snapshot/quote') ? 2 * 60_000 : 6 * 3600_000);
/** What is kept of a read: a chain keeps only its strikes, sides and bid/ask (quotes() reads nothing else). */
const thetaSlim = (path: string, rows: Row[]) => (path.includes('/snapshot/quote')
  ? rows.map((r) => ({ contract: { strike: r.contract?.strike, right: r.contract?.right }, data: r.data?.[0] ? [{ bid: r.data[0].bid, ask: r.data[0].ask }] : [] }))
  : rows);
function theta(path: string): Promise<Row[]> {
  return memo('theta:' + path, async () => {
    if (!THETA_URL) return [];
    const r = await fetch(`${THETA_URL}${path}&format=json`, { headers: { 'x-proxy-key': THETA_KEY }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (r && r.ok) {
      const rows = (await r.json().catch(() => null))?.response;
      if (Array.isArray(rows)) {
        if (THETA_LAST.size > 120) { const now = Date.now(); for (const [k, v] of THETA_LAST) if (now - v.at > thetaKeep(k)) THETA_LAST.delete(k); }
        if (THETA_LAST.size > 120) THETA_LAST.delete(THETA_LAST.keys().next().value!);
        THETA_LAST.set(path, { at: Date.now(), rows: thetaSlim(path, rows as Row[]) });
        return rows as Row[];
      }
    } else if (r && r.status < 500 && r.status !== 429) { await r.body?.cancel(); return []; }
    else await r?.body?.cancel();
    const last = THETA_LAST.get(path);
    if (last && Date.now() - last.at <= thetaKeep(path)) return last.rows;
    const sym = /[?&]symbol=([^&]+)/.exec(path)?.[1];
    if (sym) THETA_MISS.set(sym, Date.now());
    return [];
  });
}
async function expiries(t: string): Promise<string[]> {
  const rows = await theta(`/v3/option/list/expirations?symbol=${t}`);
  return [...new Set(rows.map((x) => String(x.expiration ?? x.date ?? '')).filter(Boolean).map((e) => (e.includes('-') ? e : `${e.slice(0, 4)}-${e.slice(4, 6)}-${e.slice(6, 8)}`)))].sort();
}
interface Q { K: number; put: boolean; mid: number | null }
async function quotes(t: string, ex: string): Promise<Q[]> {
  const rows = await theta(`/v3/option/snapshot/quote?symbol=${t}&expiration=${ex.replaceAll('-', '')}`);
  return rows.filter((r) => r.data?.[0]).map((r) => {
    const b = Number(r.data[0].bid), a = Number(r.data[0].ask);
    return { K: Number(r.contract.strike), put: String(r.contract.right).toLowerCase() !== 'call', mid: b > 0 && a > 0 ? (a + b) / 2 : null };
  });
}

/** One expiry's call open interest by strike (Theta's overnight count). */
async function callOI(t: string, ex: string): Promise<Map<number, number>> {
  const rows = await theta(`/v3/option/snapshot/open_interest?symbol=${t}&expiration=${ex.replaceAll('-', '')}`);
  const m = new Map<number, number>();
  for (const r of rows) if (String(r.contract?.right).toLowerCase() === 'call') m.set(Number(r.contract.strike), Number(r.data?.[0]?.open_interest) || 0);
  return m;
}

// ── Stay long (NVDA): today's lines and the timing card when one is crossed (timing only since 2 Dec 2026) ──
interface StayIn {
  nm: Name; c: Ctx; day: string; S: number; prevClose: number; ivPrev: number; iv30: number; closes: number[];
  trades: Row[]; legs: Leg[]; shares: number; stayLots: Row[]; minsLeft: number; buyRun: Row | null;
}
// ⚠ TIMING ONLY (Nik, 2 Dec 2026: "Timing only, I size it"; "Dip and that 1 SD rule will still remain"): the card says it
// is a good moment to add, shares or 6-month calls about 10% out, with no count and no amount. Gone: the 500-a-month plan
// and its limits, the calls by delta, calls out at 45 days, the puts sold against the buys, the fence and the score.
function stayOf(x: StayIn) {
  const { day, S, c } = x;
  const ln = stayLines(x.prevClose, x.ivPrev), hi63 = Math.max(...x.closes.slice(-STAY.dipLook)), m21 = x.closes.at(-21) ?? x.closes[0];
  // only in the session: after the close the day's card is the saved run, never worked out again
  const inSession = c.open && c.mins >= 9 * 60 + 30 && c.mins < c.closeMins;
  const kind: 'rally' | 'dip' | null = !inSession ? null : S >= ln.up ? 'rally' : S <= ln.down && S <= (1 - STAY.dipOff) * hi63 ? 'dip' : null;
  // The whole book's delta at +1 weekly SD; a rally is only news when the book would be short there
  const S1 = S * (1 + x.iv30 * Math.sqrt(5 / 252));
  const bookD = (P: number) => x.shares + x.legs.reduce((a, l) => a + l.side * l.n * 100 * dlt(P, l.K, yrs(day, l.ex, c.closed, x.minsLeft), l.iv, l.type === 'put'), 0);
  const need = Math.max(0, -bookD(S1));
  let why: string | null = null;
  if (kind === 'rally' && S / m21 - 1 >= STAY.brake) why = 'brake';
  else if (kind === 'rally' && need <= 0) why = 'not short';
  const saved = (x.buyRun?.payload?.stay?.buy ?? null) as Row | null;
  // a run saved before 2 Dec 2026 carries shares and calls: only its timing is read
  let buy: Row | null = saved ? { kind: saved.kind, at: saved.at, price: saved.price, line: saved.line, need: saved.need ?? 0 } : null;
  // ⚠ COVERED (Nik, 1 Dec 2026: "yes make it clear itself"): a rally card clears once the trades since leave the whole
  // book no longer short at +1 weekly SD.
  const covered = !!buy && buy.kind === 'rally' && need <= 0;
  if (x.buyRun) why = x.buyRun.payload?.stay?.why ?? why;
  else if (kind && !why) buy = { kind, at: new Date().toISOString(), price: r2(S), line: r2(kind === 'rally' ? ln.up : ln.down), need: Math.round(need) };
  if (buy?.kind === 'dip' && !OPP_BUYS) buy = null;   // the dip card is an opportunity buy: off (OPP_BUYS)
  // Bought today: NVDA shares (a lot at a sold put's strike within 3 days of its expiry is an assignment, not a buy) or
  // calls opened today. Either marks the card Bought.
  const soldPuts = x.trades.filter((r) => r.option_type === 'put' && r.direction !== 'long' && r.action === 'open');
  const assigned = (l: Row) => soldPuts.some((p) => { const g = Math.round((Date.parse(String(l.acquired_date)) - Date.parse(String(p.expiry))) / 86_400_000); return g >= 0 && g <= 3 && Math.abs(Number(p.strike) - Number(l.cost_per_share)) < 0.01; });
  const today = {
    shares: x.stayLots.filter((l) => String(l.acquired_date) === day && !assigned(l)).reduce((a, l) => a + Number(l.qty_original), 0),
    calls: x.trades.filter((r) => r.action === 'open' && r.direction === 'long' && r.option_type === 'call' && String(r.trade_date) === day).reduce((a, r) => a + Number(r.contracts), 0),
  };
  return { lines: { up: r2(ln.up), down: r2(ln.down), hi63: r2(hi63), dipUnder: r2((1 - STAY.dipOff) * hi63) }, kind, why, buy, covered, need: Math.round(need), today };
}

// ── The book: every open lot of every leg (first in, first out), shares, and what closed since Monday ──
interface Lot { type: 'call' | 'put'; side: 1 | -1; K: number; ex: string; n: number; px: number; day: string }
interface Bank { type: 'call' | 'put'; K: number; ex: string; n: number; kept: number; day: string; at: number; est?: boolean }
function lotsOf(trades: Row[], since: string) {
  const open = new Map<string, Lot[]>(); const banked: Bank[] = [];
  for (const t of trades) {
    const type = t.option_type === 'put' ? 'put' : 'call', side = t.direction === 'long' ? 1 : -1;
    const key = `${type}|${side}|${Number(t.strike)}|${t.expiry}`, n = Number(t.contracts), px = Number(t.premium);
    const q = open.get(key) ?? [];
    if (t.action === 'open') { q.push({ type, side, K: Number(t.strike), ex: String(t.expiry), n, px, day: String(t.trade_date) }); open.set(key, q); continue; }
    let left = n;
    while (left > 0 && q.length) {
      const l = q[0], m = Math.min(left, l.n);
      if (side < 0 && String(t.trade_date) >= since) banked.push({ type, K: l.K, ex: l.ex, n: m, kept: (l.px - px) * m * 100, day: String(t.trade_date), at: px });
      l.n -= m; left -= m; if (l.n <= 0) q.shift();
    }
  }
  return { lots: [...open.values()].flat().filter((l) => l.n > 0), banked };
}

// ── The name's expiries: daily names any listed expiry, Friday names a Friday (or the Thursday before a Friday holiday) ──
const isFriEx = (e: string, closed: Set<string>) => wd(e) === 5 || (wd(e) === 4 && closed.has(addDays(e, 1)));
const cadList = (nm: Name, exps: string[], day: string, closed: Set<string>) => exps.filter((e) => e > day && (nm.cad === 'daily' || isFriEx(e, closed)));
/** The puts an expiry gets: nm.puts, or for a putsWeek name (TLT) its share of the week's count: a third on Monday's and
    Wednesday's, the rest on Friday's (Nik, 6 Dec 2026: "10 puts across 3 expiries"; 3, 3 and 4). */
const putsOn = (nm: Name, ex: string, closed: Set<string>) => (!nm.putsWeek || !ex ? nm.puts : isFriEx(ex, closed) ? nm.puts - 2 * Math.floor(nm.puts / 3) : Math.floor(nm.puts / 3));

// ── THE SLOTS (Nik, 1 Dec 2026: "You have to time the expiry, not the notification"; "yes build it"; "this should even
// apply when I close the calls early"; "not add more than 3 ... ask to add to the third day vs adding a 4th day").
// A name keeps up to Expiries open expiries with sales on them (3 NVDA and SpaceX, 1 the Friday names). An expiry holds
// its slot while any sold leg on it is open; one expiring today lets go at 3:45 PM if out of the money (in the money it
// is in Close from midnight and lets go once bought back), and at the close in any case. A buy-back (early or not)
// frees the slot at once. With a slot free, any day and hour: a new sale on the nearest Friday at least 2 trading days
// away with no sold calls on it ('new'; the Friday names since 7 Dec 2026, was a week out; the daily names keep THE NEXT
// THREE below). Today's sale part sold keeps its expiry until it is done. All slots held: a daily name
// is offered more on its last (furthest) expiry when the test has room for 2 or more ('add'), never a new expiry; a
// Friday name waits ('null').
// ⚠ THE NEXT THREE (NVDA, SpaceX and TLT; Nik 7 Dec 2026: "think about it as the next three expiries always"; "If it's
// on Monday, then it should be Wednesday. If it's on Tuesday, it should be Friday. And then if it's on Wednesday, it
// should still be Friday. And if it's on Thursday, it should be Monday"; "yes to TLT, SPCX and NVDA"). The daily names'
// calls sit on the next Expiries open listed expiries that are at least 2 trading days away: an expiry tomorrow (or
// today) is skipped. Monday: Wed, Fri, Mon. Tuesday: Fri, Mon, Wed. Wednesday: Fri, Mon, Wed. Thursday: Mon, Wed, Fri.
// Friday and the weekend: Wed, Fri, Mon. The first of them with no calls on it gets a new sale, whatever else is open:
// calls on an expiry that has dropped out of the row are held to expiry, so for a day calls can sit on 4 expiries.
// A buy-back frees its expiry at once (re-sold while it is still in the row). The strike comes from that expiry's own
// time and the price now. Only calls hold a place in the row (puts are held to expiry and never re-sold). A sale part
// sold today keeps its expiry until done; with every expiry in the row carrying calls, more goes on the last one (2 or
// more). This replaces the 5 Dec rule (counted from the nearest expiry still carrying calls), which let an early
// buy-back push the row out to a week with nothing expiring. ──
type Slot = { mode: 'new' | 'add' | null; target: string | null; held: string[]; exp: number; row?: string[] };
function slotOf(nm: Name, sold: { type: string; K: number; ex: string; n: number; day?: string }[], soldToday: string[], exps: string[], S: number, c: { day: string; mins: number; closeMins: number; open: boolean; closed: Set<string> }): Slot {
  const exp = nm.exp ?? defExp(nm), day = c.day;
  // ⚠ THIS FRIDAY UNLESS TOO CLOSE (the Friday names; Nik 7 Dec 2026, asked why BABA showed Dec 18 on a Monday, picked
  // "This Friday unless too close"): the nearest Friday at least 2 trading days away, the same skip as the daily names.
  // Mon, Tue, Wed sell this Friday; Thu and Fri next Friday. Until then: the first Friday a week out or more, which on a
  // Monday with nothing open skipped this Friday and sold 11 days out.
  const near = (e: string) => tdays(day, e, c.closed) >= 2;
  const itm = (l: { type: string; K: number }) => (l.type === 'call' ? S > l.K : S < l.K);
  const holds = (l: { type: string; K: number; ex: string; n: number }) => l.n > 0 && (l.ex > day || (l.ex === day && c.open && c.mins < c.closeMins && (c.mins < c.closeMins - 15 || itm(l))));
  const heldBut = (x: string | null) => [...new Set(sold.filter(holds).map((l) => l.ex))].filter((e) => e !== x).sort();
  const callsOn = (e: string) => sold.some((l) => l.n > 0 && l.type === 'call' && l.ex === e);
  if (nm.cad === 'daily') {
    const heldC = [...new Set(sold.filter((l) => l.type === 'call' && holds(l)).map((l) => l.ex))].sort();
    const on = (e: string) => heldC.includes(e);
    const row = cadList(nm, exps, day, c.closed).filter((e) => tdays(day, e, c.closed) >= 2).slice(0, exp);
    const gap = row.find((e) => !on(e));
    if (gap) return { mode: 'new', target: gap, held: heldBut(gap), exp, row };
    // today's sale part sold: all the calls on that expiry were sold today
    const fresh = (e: string) => soldToday.includes(e) && sold.filter((l) => l.type === 'call' && l.ex === e && l.n > 0).every((l) => !l.day || l.day === day);
    const going = row.find((e) => on(e) && fresh(e));
    if (going) return { mode: 'new', target: going, held: heldBut(going), exp, row };
    const last = row.at(-1);
    return last ? { mode: 'add', target: last, held: heldBut(null), exp, row } : { mode: null, target: null, held: heldBut(null), exp, row };
  }
  const going = soldToday.filter(near).sort()[0] ?? null;
  if (going && heldBut(going).length < exp) return { mode: 'new', target: going, held: heldBut(going), exp };
  const fresh = cadList(nm, exps, day, c.closed).find((e) => near(e) && !callsOn(e)) ?? null;
  if (fresh && heldBut(fresh).length < exp) return { mode: 'new', target: fresh, held: heldBut(fresh), exp };
  return { mode: null, target: fresh, held: heldBut(null), exp };
}

// ── Which legs the +20% test counts (Nik, 1 Dec 2026: "Want the test to count same-day calls until 3:45 PM? yes"):
// every leg expiring after today, and today's own until 15 minutes before the close. Once the sale could start at the
// open, a leg expiring today still has the whole day for a rise to reach it; from 3:45 PM it settles at the close and the
// Close column carries it if it is in the money. ──
const inTest = (ex: string, c: { day: string; mins: number; closeMins: number; open: boolean }) => ex > c.day || (ex === c.day && c.open && c.mins < c.closeMins - 15);

// ── One name, worked out ──
interface Ctx { day: string; mins: number; closed: Set<string>; closeMins: number; open: boolean; early?: Map<string, number> }
// ── THE MOODS' READS (Nik, 8 Dec 2026; _shared/mood.ts) ──
// The tide (Nik: "a tide turns all boats ... The tide is one step nudge. Yes"): NVDA reads the other big chip names (not
// SMH, where NVDA is a big piece), SpaceX the Nasdaq (QQQ); SPY is the tide itself. Their average move over the same five
// sessions as the name's own week; rising with it = the name up this week and the tide up at least `min`.
const TIDE: Record<string, { words: string; peers: string[]; min: number }> = {
  NVDA: { words: 'Chips', peers: ['AMD', 'AVGO', 'MU'], min: 0.03 },
  SPCX: { words: 'The Nasdaq', peers: ['QQQ'], min: 0.015 },
};
// a big chip peer's report inside an expiry counts like a Fed day (25%)
const PEER_REPORTS: Record<string, string[]> = { NVDA: ['AMD', 'AVGO', 'MU', 'TSM'] };
const EV_WORD: Record<string, string> = { rates: 'Fed decision', inflation: 'Inflation report', jobs: 'Jobs report' };
const EOD = new Map<string, Promise<Map<string, number>>>();
/** A stock's closes from Theta, by session date, kept for the instance (past closes do not change; an empty read is not kept). */
function eodOf(sym: string, from: string, to: string) {
  const k = `${sym}|${from}|${to}`;
  let p = EOD.get(k);
  if (!p) {
    if (EOD.size > 40) EOD.clear();
    p = theta(`/v3/stock/history/eod?symbol=${sym}&start_date=${from.replaceAll('-', '')}&end_date=${to.replaceAll('-', '')}`)
      .then((rows) => new Map(rows.map((r) => [String(r.created ?? r.last_trade ?? '').slice(0, 10), Number(r.close)] as [string, number]).filter(([d, v]) => !!d && v > 0)));
    EOD.set(k, p);
    p.then((m) => { if (!m.size) EOD.delete(k); });
  }
  return p;
}
/** The tide's move this week: each peer's price now (or its last session's close before the open) against its close on
    the name's base day, averaged. */
async function tideOf(t: string, baseDate: string, lastDate: string, live: boolean) {
  const T = TIDE[t];
  if (!T) return null;
  const [eods, ms, tq] = await Promise.all([
    Promise.all(T.peers.map((p) => eodOf(p, baseDate, lastDate))),
    live ? db(`market_sectors?symbol=in.(${T.peers.join(',')})&select=symbol,price`) : Promise.resolve([] as Row[]),
    live ? db(`ticker_quotes_live?ticker=in.(${T.peers.join(',')})&select=ticker,spot`) : Promise.resolve([] as Row[]),
  ]);
  const peers: Record<string, number> = {};
  T.peers.forEach((p, i) => {
    const base = eods[i].get(baseDate);
    const now = live ? (Number(tq.find((r) => r.ticker === p)?.spot) || Number(ms.find((r) => r.symbol === p)?.price) || 0) : (eods[i].get(lastDate) ?? 0);
    if (base && now > 0) peers[p] = Math.round((now / base - 1) * 10000) / 10000;
  });
  const v = Object.values(peers);
  return v.length ? { words: T.words, min: T.min, wk: Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10000) / 10000, peers } : null;
}
/** The events the moods read, each with the test for an expiry: the Fed, inflation and jobs reports (importance 3, US)
    still to come, at or before the expiry; NVDA's big chip peers reporting between now and the expiry's close. */
async function eventsOf(t: string, c: Ctx) {
  const to = addDays(c.day, 30), peers = PEER_REPORTS[t] ?? [];
  const [mac, er] = await Promise.all([
    db(`macro_events?country=eq.US&importance=eq.3&category=in.(rates,inflation,jobs)&event_date=gte.${c.day}&event_date=lte.${to}&order=event_date.asc&select=event_date,event_time,category`),
    peers.length ? db(`earnings_events?ticker=in.(${peers.join(',')})&report_date=gte.${c.day}&report_date=lte.${to}&order=report_date.asc&select=ticker,report_date,report_time`) : Promise.resolve([] as Row[]),
  ]);
  const out: { d: string; words: string; inside: (ex: string) => boolean }[] = [], seen = new Set<string>();
  for (const r of mac) {
    const d = String(r.event_date), cat = String(r.category), at = r.event_time ? Number(String(r.event_time).slice(0, 2)) * 60 + Number(String(r.event_time).slice(3, 5)) : null;
    if (seen.has(`${cat}|${d}`) || (d === c.day && at != null && c.mins >= at)) continue;   // one a day; out already
    seen.add(`${cat}|${d}`);
    out.push({ d, words: `${EV_WORD[cat]} ${WD[wd(d)]} ${md(d)}.`, inside: (ex) => d <= ex });
  }
  for (const r of er) {
    const d = String(r.report_date), tm = String(r.report_time ?? 'amc');
    if (seen.has(`${r.ticker}|${d}`)) continue;
    seen.add(`${r.ticker}|${d}`);
    out.push({ d, words: `${r.ticker} reports ${WD[wd(d)]} ${md(d)}.`, inside: (ex) => (d > c.day && d < ex) || (d === c.day && tm !== 'bmo') || (d === ex && tm === 'bmo') });
  }
  return out.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}

async function work(nm: Name, c: Ctx, frozen: Row[] | null = null, dropAt: string | null = null, buyRun: Row | null = null) {
  const { t, book } = nm, day = c.day, minsLeft = c.open ? Math.max(0, c.closeMins - c.mins) : 0;
  const monday = addDays(day, -((wd(day) + 6) % 7)), monthStart = day.slice(0, 8) + '01';
  const [quote, closesR, ivR, earnR, trades, marks, sharesR, exps, stayLots] = await Promise.all([
    db(`ticker_quotes_live?ticker=eq.${t}&select=spot,captured_at`),
    db(`daily_closes?ticker=eq.${t}&date=lt.${day}&order=date.desc&limit=260&select=date,close_price`),
    db(`ticker_iv_daily?ticker=eq.${t}&atm_iv=gt.0&snapshot_date=gte.${addDays(day, -365)}&order=snapshot_date.asc&select=snapshot_date,atm_iv`),
    db(`earnings_events?ticker=eq.${t}&report_date=gte.${day}&order=report_date.asc&limit=1&select=report_date,report_time`),
    dbPage(`option_trades?book_id=eq.${book}&ticker=eq.${t}&voided_at=is.null&order=executed_at.asc,id.asc&select=id,trade_date,executed_at,created_at,action,direction,option_type,strike,expiry,contracts,premium`),
    dbPage(`option_greeks_live?select=option_trade_id,iv,last_mark,captured_at&order=captured_at.desc`),
    db(`share_lots?book_id=eq.${book}&ticker=eq.${t}&voided_at=is.null&qty_remaining=gt.0&select=qty_remaining,cost_per_share,acquired_date`),
    expiries(t),
    nm.stay ? db(`share_lots?book_id=eq.${book}&ticker=eq.${t}&voided_at=is.null&acquired_date=gte.${STAY.from}&select=acquired_date,qty_original,qty_remaining,cost_per_share`) : Promise.resolve([] as Row[]),
  ]);
  // sessions only: a close stored on a holiday (Thanksgiving 2026 and others) would make a week four sessions long
  const closesD = closesR.slice().reverse().filter((r) => !c.closed.has(String(r.date))), closes = closesD.map((r) => Number(r.close_price));
  const S = Number(quote[0]?.spot) || closes.at(-1)!, prevClose = closes.at(-1)!;
  const ivs = ivR.map((r) => ({ d: String(r.snapshot_date), v: Number(r.atm_iv) }));
  const ivOn = (d: string) => [...ivs].reverse().find((x) => x.d <= d)?.v ?? ivs.at(-1)?.v ?? 0.5;
  const iv30 = ivOn(day), ivPrev = ivs.filter((x) => x.d < day).at(-1)?.v ?? iv30;
  const d5 = String(closesD[closesD.length - 4]?.date ?? closesD[0]?.date);
  const sig: Signals = signals({ S, prevClose, closes, iv30, iv5: ivOn(d5), ivHist: ivs.map((x) => x.v) });

  // The book
  const { lots, banked: bankedAll } = lotsOf(trades, monthStart < monday ? monthStart : monday);
  // Sold legs past their expiry (or expiring today after the close) that IBKR has not reported yet: they settled at the
  // close, so they count as banked now (expired or assigned, the premium kept), until the real record replaces them.
  const afterClose = !c.open || c.mins >= c.closeMins;
  const closeOn = new Map(closesD.map((r) => [String(r.date), Number(r.close_price)]));
  const pxOn = (d: string) => (d === day ? S : closeOn.get(d) ?? S);
  const itmAt = (b: { type: string; K: number; ex: string }) => (b.type === 'call' ? pxOn(b.ex) > b.K : pxOn(b.ex) < b.K);
  for (const l of lots) if (l.side < 0 && (l.ex < day || (l.ex === day && afterClose))) bankedAll.push({ type: l.type, K: l.K, ex: l.ex, n: l.n, kept: l.px * l.n * 100, day: l.ex, at: 0, est: true });
  const howOf = (b: Bank) => (b.at > 0 || b.day < b.ex ? 'Bought back' : itmAt(b) ? 'Assigned' : 'Expired');
  const banked = bankedAll.filter((b) => b.day >= monday);
  const monthKept = Math.round(bankedAll.filter((b) => b.day >= monthStart).reduce((a, b) => a + b.kept, 0));
  // The week's banked legs for the board: one row per contract and ending, the biggest loss first
  const bankMap = new Map<string, { qty: number; strike: number; type: string; expiry: string; how: string; kept: number }>();
  for (const b of banked) {
    const how = howOf(b), k = `${b.type}|${b.K}|${b.ex}|${how}`, e = bankMap.get(k);
    if (e) { e.qty += b.n; e.kept += b.kept; } else bankMap.set(k, { qty: b.n, strike: b.K, type: b.type, expiry: b.ex, how, kept: b.kept });
  }
  const bankLegs = [...bankMap.values()].map((x) => ({ ...x, kept: Math.round(x.kept) })).sort((a, b) => a.kept - b.kept);
  // Today's trades, so the board can clear a card once its trade arrives from IBKR
  const todays = trades.filter((x) => String(x.trade_date) === day).map((x) => ({ action: String(x.action), side: x.direction === 'long' ? 1 : -1, type: x.option_type === 'put' ? 'put' : 'call', K: Number(x.strike), ex: String(x.expiry), n: Number(x.contracts), px: Number(x.premium), at: String(x.executed_at ?? '') }));
  const byId = new Map<string, Row>(); for (const m of marks) if (!byId.has(m.option_trade_id)) byId.set(m.option_trade_id, m);
  const markOf = new Map<string, { iv: number; mark: number; at: string }>();
  for (const tr of trades) {
    const m = byId.get(tr.id); if (!m) continue;
    const key = `${tr.option_type}|${tr.direction === 'long' ? 1 : -1}|${Number(tr.strike)}|${tr.expiry}`, prev = markOf.get(key);
    if (!prev || String(m.captured_at) > prev.at) markOf.set(key, { iv: Number(m.iv) || 0, mark: Number(m.last_mark), at: String(m.captured_at) });
  }
  const live = lots.filter((l) => l.ex >= day);
  const shares = sharesR.reduce((a, r) => a + Number(r.qty_remaining), 0);
  // the shares the call sizing counts: none on a shares-free name (14 Dec 2026), so calls are sold on calls bought only
  const sellSh = nm.free ? 0 : shares;
  // and the puts bought go aside with them (they protect the shares; 14 Dec 2026: a rise cuts them, which left NVDA's
  // calls bought no room at all): on a shares-free name the call sizing sees calls bought against calls sold
  const sz = (ls: Leg[]) => (nm.free ? ls.filter((l) => !(l.side > 0 && l.type === 'put')) : ls);
  const avg = shares ? sharesR.reduce((a, r) => a + Number(r.qty_remaining) * Number(r.cost_per_share), 0) / shares : null;
  const yearOld = sharesR.filter((r) => String(r.acquired_date) <= addDays(day, -365)).reduce((a, r) => a + Number(r.qty_remaining), 0);
  const ivLeg = (l: { type: string; side: number; K: number; ex: string }) => { const m = markOf.get(`${l.type}|${l.side}|${l.K}|${l.ex}`); return m && m.iv > 0.05 ? m.iv : iv30; };
  const valueNow = (l: Lot) => { const m = markOf.get(`${l.type}|${l.side}|${l.K}|${l.ex}`); return m && m.mark >= 0 && m.at.slice(0, 10) === day ? m.mark : bs(S, l.K, yrs(day, l.ex, c.closed, minsLeft), ivLeg(l), l.type === 'put'); };
  // Legs for the test: lots of the same contract added up, today's expiries until 3:45 PM (inTest)
  const legMap = new Map<string, Leg>();
  for (const l of live.filter((x) => inTest(x.ex, c))) {
    const k = `${l.type}|${l.side}|${l.K}|${l.ex}`, e = legMap.get(k);
    if (e) e.n += l.n; else legMap.set(k, { type: l.type, K: l.K, ex: l.ex, n: l.n, side: l.side, iv: ivLeg(l) });
  }
  const legs = [...legMap.values()];
  const soldPutsOpen = live.filter((l) => l.side < 0 && l.type === 'put' && !(l.ex === day && c.mins >= c.closeMins)).reduce((a, l) => a + l.n, 0);

  // The sale's expiry (slotOf), its live chain and its own IV
  const fri = (e: string) => wd(e) === 5 || (wd(e) === 4 && c.closed.has(addDays(e, 1)));
  const slot = slotOf(nm, live.filter((l) => l.side < 0), todays.filter((x) => x.action === 'open' && x.side < 0 && x.type === 'call').map((x) => x.ex), exps, S, c);
  const target = slot.target;
  const er = earnR[0] ? { d: String(earnR[0].report_date), t: String(earnR[0].report_time ?? 'amc') } : null;
  const spans = (ex: string) => !!er && ((er.d > day && er.d < ex) || (er.d === day && er.t !== 'bmo') || (er.d === ex && er.t === 'bmo'));
  let chain: Q[] = [], ivEx = iv30, est = true;
  if (target) {
    chain = await quotes(t, target);
    const T = yrs(day, target, c.closed, minsLeft);
    const near = (put: boolean) => chain.filter((q) => q.put === put && q.mid).sort((a, b) => Math.abs(a.K - S) - Math.abs(b.K - S))[0];
    const v = [near(false), near(true)].map((q) => (q ? ivFrom(q.mid!, S, q.K, T, q.put) : null)).filter((x): x is number => !!x);
    if (v.length) { ivEx = v.reduce((a, b) => a + b, 0) / v.length; est = false; }
  }
  const listed = (put: boolean) => [...new Set(chain.filter((q) => q.put === put).map((q) => q.K))].sort((a, b) => a - b);
  const priceAt = (K: number, put: boolean, T: number) => { const q = chain.find((x) => x.put === put && x.K === K && x.mid); return q ? q.mid! : bs(S, K, T, ivEx, put); };

  // ── Stay long (NVDA; _shared/staylong.ts): the one buy Sundial suggests ──
  const stay = nm.stay ? stayOf({ nm, c, day, S, prevClose, ivPrev, iv30, closes, trades, legs, shares, stayLots, minsLeft, buyRun }) : null;
  // ⚠ NO FENCE (Nik, 2 Dec 2026: "read it every minute and suggest what more we can sell"): shares and calls bought count
  // in the call sizing the same minute (until 2 Dec a week's stay-long buys waited for the next week).

  // ── Close, Working, Expiring today (lots of one contract grouped; Close only takes the lots in their first 2 days) ──
  type G = { type: 'call' | 'put'; K: number; ex: string; n: number; cash: number; sold: string; now: number };
  const group = (xs: Lot[]): G[] => {
    const m = new Map<string, G>();
    for (const l of xs) {
      const k = `${l.type}|${l.K}|${l.ex}`, e = m.get(k);
      if (e) { e.n += l.n; e.cash += l.n * l.px; if (l.day < e.sold) e.sold = l.day; }
      else m.set(k, { type: l.type, K: l.K, ex: l.ex, n: l.n, cash: l.n * l.px, sold: l.day, now: valueNow(l) });
    }
    return [...m.values()].sort((a, b) => (a.ex === b.ex ? a.K - b.K : a.ex < b.ex ? -1 : 1));
  };
  const rowOf = (g: G) => {
    const at = g.cash / g.n, itm = g.type === 'call' ? S > g.K : S < g.K;
    const T = yrs(day, g.ex, c.closed, minsLeft), v = ivLeg({ type: g.type, side: -1, K: g.K, ex: g.ex });
    const sd = T > 0 && v > 0 ? Math.abs(Math.log(g.K / S)) / (v * Math.sqrt(T)) : null;
    return { type: g.type, K: g.K, ex: g.ex, n: g.n, sold: g.sold, at: r2(at), now: r2(g.now), kept: at > 0 ? Math.round((1 - g.now / at) * 100) / 100 : 0, itm,
      sd: sd == null ? null : Math.round(sd * 10) / 10, days: tdays(day, g.ex, c.closed), age: tdays(g.sold, day, c.closed), toGo: Math.round(g.now * g.n * 100),
      // how far the strike is from the price, in % (Nik 29 Nov: a third line on Working, SD and % together)
      pct: Math.round(Math.abs(g.K / S - 1) * 1000) / 10 };
  };
  const sold = live.filter((x) => x.side < 0);
  const isEarly = (l: Lot) => nm.early && l.type === 'call' && l.ex > day && (() => { const age = tdays(l.day, day, c.closed); return age >= 1 && age <= RULES.earlyDays; })() && l.px > 0 && 1 - valueNow(l) / l.px >= RULES.earlyKept;
  // After 3:45 PM the Close list is the one the day's plan saved (frozen), so a tick after the decision cannot add or drop
  // a card; a card clears when its lots are bought back.
  const inFrozen = (l: Lot) => !!frozen && l.type === 'call' && l.ex > day && frozen.some((f) => Number(f.K) === l.K && String(f.ex) === l.ex) && (() => { const age = tdays(l.day, day, c.closed); return age >= 1 && age <= RULES.earlyDays; })();
  const closeLots = frozen ? sold.filter(inFrozen) : sold.filter(isEarly);
  let close: Row[] = group(closeLots).map((g) => ({ ...rowOf(g), action: 'buy back' }));
  const expiring: Row[] = group(sold.filter((l) => l.ex === day && !afterClose)).map((g) => {
    const r = rowOf(g);
    // ⚠ ALWAYS A BUY-BACK (Nik, 9 Dec 2026, handoff 2026-12-09 Q2: "Always a buy-back row"): a sold call in the money on
    // its last day is a red buy-back row, shares held over a year or not (until 9 Dec those were let go)
    const action = !r.itm ? 'expires worthless, kept' : g.type === 'call'
      ? 'in the money: buy back at the close and sell again'
      : (avg != null && g.K < avg ? 'in the money: take the shares (under your average)' : 'in the money: buy back at the close and sell again');
    const outcome = !r.itm ? 'Expires worthless' : action.includes('buy back') ? 'Buy back and sell again' : g.type === 'call' ? 'Shares held over a year go' : 'Shares come in, under your average';
    const dist = Math.abs(S - g.K), pad = Math.max(dist * 0.6, S * 0.01);
    return { ...r, action, outcome, S: r2(S), distance: r2(dist), buyBack: outcome === 'Buy back and sell again' ? Math.round(g.now * g.n * 100) : null,
      line: { lo: r2(Math.min(S, g.K) - pad), hi: r2(Math.max(S, g.K) + pad) } };
  });
  // ⚠ FROM MIDNIGHT (Nik, 1 Dec 2026: "even anything in the money that needs to be closed or rolled needs to be on the day
  // of expiry not at 3:45pm but from midnight on the day of the expiry"; "it should change and look at the position every
  // min"): from midnight to the close of its expiry day, a sold leg in the money whose way out is a buy-back (a call not
  // covered by shares held over a year, a put over the share average) leaves Expiring today for Close. Worked out on
  // every board call, so each refresh (every minute) moves a leg in or out as the price crosses its strike.
  // ⚠ IN THE MONEY ON EXPIRY DAY (Nik, 30 Nov 2026, after 10 SpaceX Nov 30 $136 calls closed $1.92 in the money with no
  // warning: "I specifically said that I am not looking to close my shares before a year"; he picked the push at 3:30 and
  // the Close column). From 30 minutes before the close (3:30 PM, 12:30 PM on a half day) a sold call expiring today that
  // is in the money, or within 1% of its strike, leaves Expiring today for Close: due now, buy back before the close.
  // Not when shares held over a year cover it (those may go). The tick pushes it then, and again when one crosses in.
  // ⚠ SOLD CALLS IN THE MONEY: HOLD TO THE LAST 30 MINUTES (Nik, 10 Dec 2026, after buying back 18 SpaceX calls in the
  // morning and watching SpaceX fall: closing early "burns premium and just gets us into this trap for no reason"; "yes
  // build it"). A sold call in the money is bought back only on its last day, from 30 minutes before the close (3:30 PM,
  // 12:30 PM on a half day), so its time value is gone first. Before that it stays in Expiring today, "in the money, buy
  // back after 3:30 PM". This replaces the from-midnight rule below for calls; sold puts keep it. The cheap early
  // buy-backs (calls worth half or less, isEarly) are out of the money and stay. His record since 31 Aug: 30 NVDA calls
  // bought back in the money early (23 Nov) cost $63.8K and were worth $18.3K at their last close.
  const dayLeft = c.open && c.mins < c.closeMins, warnNow = dayLeft && c.mins >= c.closeMins - 30;
  const callWarn = (x: Row) => x.type === 'call' && (x.itm || S >= x.K * 0.99);
  const itmOut = (x: Row) => !!x.itm && x.outcome === 'Buy back and sell again' && (x.type !== 'call' || warnNow);
  const expWarn = dayLeft ? expiring.filter((x) => itmOut(x) || (warnNow && callWarn(x))) : [];
  const expiringShown = (expWarn.length ? expiring.filter((x) => !expWarn.includes(x)) : expiring).map((x) =>
    (dayLeft && x.type === 'call' && x.itm && x.outcome === 'Buy back and sell again' ? { ...x, hold: true, holdTill: c.closeMins - 30 } : x));
  const working: Row[] = group(sold.filter((l) => l.ex > day && !closeLots.includes(l))).map(rowOf);

  const sizeKey: SizeKey = nm.sizeKey ?? (nm.atm ? 'mood' : 'full'), frac = nm.atm ? (nm.size ?? 0.35) : 1;
  // ── THE MOOD (Nik, 8 Dec 2026: "if the stock is running, let it run", and collect income when it is quiet;
  // _shared/mood.ts): NVDA, SpaceX, SPY and the Friday names on Mood size each date by the market, a step of 10, 25, 35,
  // 50, 75, 100% of its cap. A fixed size in Controls overrides it. The +test still caps every sale.
  const moodOn = !!nm.atm && sizeKey === 'mood' && hasMood(t);
  const liveM = c.open && c.mins >= 9 * 60 + 30;
  const baseDate = String(closesD[Math.max(0, closesD.length - (liveM ? 5 : 6))]?.date ?? day), lastDate = String(closesD.at(-1)?.date ?? day);
  const [tideW, evM] = moodOn ? await Promise.all([tideOf(t, baseDate, lastDate, liveM), eventsOf(t, c)]) : [null, [] as Awaited<ReturnType<typeof eventsOf>>];
  // IV low needs 60 days of IV saved; with less, IV high is the 30%-over-the-real-moves read alone (SpaceX listed 12 Jun 2026)
  const richM = ivs.length === 0 ? false : ivs.length >= 60 ? sig.rich : sig.hv20 != null && sig.hv20 <= sig.iv30 && sig.iv30 / sig.hv20 >= 1.3;
  let moodName: Mood | null = null, moodReads: Row | null = null;

  // ── To sell ──
  const toSell: Row[] = [];
  const saleDay = slot.mode !== null;   // a slot is free (or a daily name has room on its last expiry): any day, any hour
  const earn = target ? spans(target) : false, quiet = earn && nm.earn === 'nothing';   // the weekly names sell nothing then
  const capPuts = nm.putCap === 'target' ? Math.max(0, Math.floor(((nm.target ?? 0) - shares) / 100)) : nm.putCap;
  let calls: Row | null = null, puts: Row | null = null, putsDrop: Row | null = null;
  const T = target ? yrs(day, target, c.closed, minsLeft) : 0;
  // at the money for the atm names (NVDA and SPCX since 7 Dec 2026, the Friday names since 8 Dec); across earnings only on
  // Mood (the Friday names 50% then, no puts as before), never on a fixed size (callSd's null)
  const kc = quiet && !moodOn ? null : nm.atm ? (earn && !moodOn ? null : 0) : callSd(sig, earn), kp = putSd(sig, earn);
  // The sale is sized as if the Close list is bought back first.
  const legsAfter: Leg[] = legs.map((l) => ({ ...l, n: l.n - (l.side < 0 && l.type === 'call' ? closeLots.filter((x) => x.K === l.K && x.ex === l.ex).reduce((a, x) => a + x.n, 0) : 0) })).filter((l) => l.n > 0);
  if (target) {
    // Puts first (2 an expiry, inside the cap), so the calls are sized with them on the book.
    // ⚠ 2 puts an EXPIRY (Nik 27 Nov: he sold the 2 Dec 4 SPCX puts in the morning and the board asked for 2 more): puts
    // already sold on the target expiry count toward the 2.
    const putsOnTarget = live.filter((l) => l.side < 0 && l.type === 'put' && l.ex === target).reduce((a, l) => a + l.n, 0);
    // (the stay-long puts, 1 per 100 delta of the stay-long buys, went with the timing-only cards on 2 Dec 2026: Sundial's
    // own 2 an expiry and the big-drop puts are the only puts sold)
    const room0 = Math.max(0, capPuts - soldPutsOpen);
    const nP = quiet ? 0 : Math.min(Math.max(0, putsOn(nm, target, c.closed) - putsOnTarget), room0);
    const Kp = strikeAt(S, kp, ivEx, T, true, listed(true));
    puts = { kind: 'put', n: nP, K: Kp, ex: target, sd: kp, mid: r2(priceAt(Kp, true, T)), earnings: earn };
    const legsP: Leg[] = [...legsAfter, ...(saleDay && nP > 0 ? [{ type: 'put' as const, K: Kp, ex: target, n: nP, side: -1 as const, iv: ivEx }] : [])];
    if (nm.cad === 'daily') { /* the dates below */ } else if (kc != null) {
      // at the money = the first strike at least $0.50 over the price, never in the money (atmCall, Nik 7 Dec 2026)
      const Kc = nm.atm && kc === 0 ? atmCall(S, listed(false)) : strikeAt(S, kc, ivEx, T, false, listed(false));
      const legsPC = legsP;
      const r = room(S, sellSh, sz(legsPC), Kc, target, ivEx, day, c.closed, minsLeft, 150, nm.up);
      // ⚠ THE EXPIRY CAP (data, 25 Nov 2026): at most half of what the test allows a book with no calls sold.
      const empty = room(S, sellSh, sz(legsPC.filter((l) => !(l.side < 0 && l.type === 'call'))), Kc, target, ivEx, day, c.closed, minsLeft, 150, nm.up);
      // The cap is for the whole expiry: calls already sold on it (and staying on) count toward it.
      const onEx = legsAfter.filter((l) => l.side < 0 && l.type === 'call' && l.ex === target).reduce((a, l) => a + l.n, 0);
      // The Friday names at the money (8 Dec 2026): the mood's share (or the fixed size) of what the book carries with no
      // calls sold, less the calls already on the Friday. Nike, Alibaba and Lululemon (9 Dec 2026) take only 50 or 75%, and
      // their mood leaves out earnings and events (mood.ts `two`): an earnings Friday sells calls at that size, no puts. Room tight (all that fits now under 75% of 35% of it) is the
      // room row, as on the daily names.
      let th: number | null = null, mo: Mood | null = null;
      if (nm.atm) {
        if (moodOn) {
          const need = Math.round(empty.n * 0.35);
          const roomPct = need >= 2 && onEx + r.n < 0.75 * need ? Math.round(((onEx + r.n) / need) * 20) * 5 : null;
          const mi: MoodIn = { t, closes, S, live: liveM, rank: ivs.length >= 60 ? Math.round(sig.rank) : null, rich: richM, tide: null, room: roomPct };
          const rd = nameReads(mi);
          if (tideW && rd.wk > 0 && tideW.wk >= tideW.min) mi.tide = { words: tideW.words };
          mo = moodOf(mi, { earnings: earn && er ? `${FULL[t] ?? t} reports ${WD[wd(er.d)]} ${md(er.d)}` : null, events: evM.filter((v) => v.inside(target)).map((v) => v.words) }, rd);
          moodName = mo;
          moodReads = {
            week: Math.round(rd.wk * 10000) / 100, upDays: rd.upDays, crossed: rd.crossed, base: baseDate, live: liveM,
            ma: Object.fromEntries(Object.entries(rd.ma).map(([k, v]) => [k, v == null ? null : r2(v)])),
            rank: mi.rank, rich: richM, room: roomPct, need, held: onEx, fit: r.n, tide: null, events: evM.map((v) => v.words),
          };
        }
        th = Math.round(empty.n * ((mo ? mo.pct : Math.round(frac * 100)) / 100));
      }
      const cap = th ?? Infinity, nAll = Math.min(r.n, Math.max(0, cap - onEx));
      const n = slot.mode === 'add' && nAll < 2 ? 0 : nAll;   // more on the last expiry only when it is 2 or more
      const tst = n === r.n ? r.test : test20(S, sellSh, sz([...legsPC, { type: 'call', K: Kc, ex: target, n, side: -1, iv: ivEx }]), day, c.closed, minsLeft, nm.up);
      calls = { kind: 'call', n, room: r.n, cap: th ?? cap, onEx, K: Kc, ex: target, sd: kc, mid: r2(priceAt(Kc, false, T)), test: { worst: Math.round(tst.worst), at: tst.at, day: tst.day },
        ...(th != null ? { M: empty.n, th, pct: mo ? mo.pct : Math.round(frac * 100), had: onEx, want: Math.max(0, th - onEx), short: saleDay ? Math.max(0, th - onEx) - n : 0, ...(mo ? { mood: mo } : {}), ...(earn ? { earnAtm: true } : {}) } : {}) };
    } else calls = { kind: 'call', n: 0, ex: target, earnings: true, why: `No calls${quiet ? ' or puts' : ''}: ${er ? md(er.d) : ''} earnings before ${md(target)}` };
    if (saleDay && calls && nm.cad !== 'daily') {
      // ⚠ NETTED: buying back calls and selling the same contract again in one go only pays the spread twice. The overlap
      // stays on: the Close row and the sale both shrink by it ("keep N").
      let nC = calls.n;
      if (nC > 0 && !frozen) close = close.map((x) => {
        if (x.type !== 'call' || x.K !== calls!.K || x.ex !== calls!.ex) return x;
        const keep = Math.min(x.n, nC); nC -= keep;
        return { ...x, n: x.n - keep, kept_on: keep };
      }).filter((x) => x.n > 0 || x.kept_on);
      if (nC > 0) toSell.push({ ...calls, n: nC, credit: Math.round(nC * calls.mid * 100), ...(nC !== calls.n ? { of: calls.n } : {}) });
      if (nP > 0) toSell.push({ ...puts, credit: Math.round(nP * puts.mid * 100) });
    }
    // The big drop: live price at or under yesterday's close less 2 daily SD
    // Two lines: 2 daily SD (the big drop) and 3 daily SD (a bigger one, where TLT sells 20 in all, Nik 27 Nov). The count is
    // for the day: puts sold since the first drop today (dropAt) come off it.
    const line = dropLine(prevClose, ivPrev), line3 = prevClose * (1 - 3 * ivPrev / Math.sqrt(252));
    const level = S <= line3 ? 3 : S <= line ? 2 : 0;
    const dayTotal = nm.dropPuts ? (level === 3 ? nm.dropPuts[1] : level === 2 ? nm.dropPuts[0] : 0) : Infinity;
    const soldDrop = dropAt ? todays.filter((x) => x.action === 'open' && x.side < 0 && x.type === 'put' && Date.parse(x.at) >= Date.parse(dropAt)).reduce((a, x) => a + x.n, 0) : 0;
    const nD = Math.max(0, Math.min(dayTotal - soldDrop, capPuts - soldPutsOpen));
    if (nm.drop && level && c.open) {
      const Kd = strikeAt(S, kp, ivEx, T, true, listed(true));
      putsDrop = { kind: 'put', drop: true, level, n: nD, K: Kd, ex: target, sd: kp, mid: r2(priceAt(Kd, true, T)), credit: Math.round(nD * priceAt(Kd, true, T) * 100), line: r2(level === 3 ? line3 : line) };
      if (nD > 0) toSell.unshift(putsDrop);
    }
  }
  // ── THE DATES (handoff 2026-12-07 §2.5 and §4; Nik 7 Dec 2026: "At the money, next 3 expiries, 1/3 size") ──
  // The daily names: every date in the row sized on its own, the nearest first. M = the most calls at that date's strike
  // the book carries with no calls sold (shares, calls and puts bought, puts sold, this run's puts included); the cap is
  // half of M; the size is the cap x Size (NVDA and SpaceX, rounded; TLT full, the 6 Dec rule); less the calls already
  // on the date (the Close list counts as bought back). A top-up on a date first sold before today needs 2 or more.
  // Then the whole book with the earlier dates' sales on it: what fits is sold now, the rest (short) waits on a buy
  // (Nik, 7 Dec 2026: "Sell what fits, offer buy"). The Friday names: their next three Fridays, the sale on the slot's.
  const legsW: Leg[] = legsAfter.map((l) => ({ ...l }));
  const saleC = new Set<Leg>(), saleP = new Set<Leg>();   // this run's sale legs: To do shows the calls and the puts apart
  const noCalls = (ls: Leg[]) => ls.filter((l) => !(l.side < 0 && l.type === 'call'));
  const winRow = nm.cad === 'daily' ? (slot.row ?? []) : cadList(nm, exps, day, c.closed).slice(0, 3);
  const plans: { ex: string; calls: Row | null; puts: Row | null; iv: number; mood?: Mood | null }[] = [];
  if (nm.cad === 'daily') {
    let putRoom = Math.max(0, capPuts - soldPutsOpen);
    const chains = await Promise.all(winRow.map((e) => (e === target ? Promise.resolve(chain) : quotes(t, e))));
    // Pass 1, each date: its chain and IV, its puts, its strike, M and the cap (the calls wait for the moods)
    type DA = { e: string; ivE: number; pxAt: (K: number, put: boolean) => number; putsE: Row; pu: number; earnE: boolean; quietE: boolean; kcE: number | null; Kc: number; M: number; cap: number };
    const da: DA[] = [], putLegs: Leg[] = [], callLegs: Leg[] = [];
    for (const [i, e] of winRow.entries()) {
      const ch = chains[i], Te = yrs(day, e, c.closed, minsLeft);
      const nearQ = (put: boolean) => ch.filter((q) => q.put === put && q.mid).sort((a, b) => Math.abs(a.K - S) - Math.abs(b.K - S))[0];
      const vs = [nearQ(false), nearQ(true)].map((q) => (q ? ivFrom(q.mid!, S, q.K, Te, q.put) : null)).filter((x): x is number => !!x);
      const ivE = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : ivEx;
      const lst = (put: boolean) => [...new Set(ch.filter((q) => q.put === put).map((q) => q.K))].sort((a, b) => a - b);
      const pxAt = (K: number, put: boolean) => { const q = ch.find((x) => x.put === put && x.K === K && x.mid); return q ? q.mid! : bs(S, K, Te, ivE, put); };
      const earnE = spans(e), quietE = earnE && nm.earn === 'nothing';
      // puts first, so the calls are sized with them on (TLT 3, 3 and 4 a week; NVDA, SpaceX and SPY none on a normal day)
      const kpE = putSd(sig, earnE), onP = live.filter((l) => l.side < 0 && l.type === 'put' && l.ex === e).reduce((a, l) => a + l.n, 0);
      const nP = quietE ? 0 : Math.min(Math.max(0, putsOn(nm, e, c.closed) - onP), putRoom);
      putRoom -= nP;
      const Kp = strikeAt(S, kpE, ivE, Te, true, lst(true));
      const putsE: Row = { kind: 'put', n: nP, K: Kp, ex: e, sd: kpE, mid: r2(pxAt(Kp, true)), earnings: earnE };
      if (nP > 0) putLegs.push({ type: 'put', K: Kp, ex: e, n: nP, side: -1, iv: ivE });
      // at the money; across earnings no calls on a fixed size, 25% at the money on Mood (Nik, 8 Dec 2026)
      const kcE = quietE ? null : nm.atm ? (earnE && !moodOn ? null : sizeKey === '0.75sd' ? 0.75 : 0) : callSd(sig, earnE);
      const Kc = kcE == null ? 0 : nm.atm && kcE === 0 ? atmCall(S, lst(false)) : strikeAt(S, kcE, ivE, Te, false, lst(false));
      const M = kcE == null ? 0 : room(S, sellSh, sz(noCalls([...legsW, ...putLegs])), Kc, e, ivE, day, c.closed, minsLeft, 150, nm.up).n;
      da.push({ e, ivE, pxAt, putsE, pu: putLegs.length, earnE, quietE, kcE, Kc, M, cap: Math.floor(M * RULES.expiryCap) });
    }
    // The moods: the name's reads once (its week, the run of up days, the averages crossed, IV, the tide, the room), then
    // each date's own earnings and events. Room tight: the calls the row holds plus what fits now at the first date's
    // strike, against 35% of every date's cap; under 75% of it is the room row.
    const moods: (Mood | null)[] = da.map(() => null);
    if (moodOn) {
      const need = da.reduce((a, x) => a + (x.kcE != null ? Math.round(x.cap * 0.35) : 0), 0);
      const heldRow = legsAfter.filter((l) => l.side < 0 && l.type === 'call' && winRow.includes(l.ex)).reduce((a, l) => a + l.n, 0);
      const f0 = da.find((x) => x.kcE != null);
      const fitNow = f0 ? room(S, sellSh, sz([...legsW, ...putLegs]), f0.Kc, f0.e, f0.ivE, day, c.closed, minsLeft, 150, nm.up).n : 0;
      const roomPct = need >= 2 && heldRow + fitNow < 0.75 * need ? Math.round(((heldRow + fitNow) / need) * 20) * 5 : null;
      const mi: MoodIn = { t, closes, S, live: liveM, rank: ivs.length >= 60 ? Math.round(sig.rank) : null, rich: richM, tide: null, room: roomPct };
      const rd = nameReads(mi);
      if (tideW && rd.wk > 0 && tideW.wk >= tideW.min) mi.tide = { words: tideW.words };
      for (const [i, x] of da.entries()) {
        moods[i] = moodOf(mi, { earnings: x.earnE && er ? `${FULL[t] ?? t} reports ${WD[wd(er.d)]} ${md(er.d)}` : null, events: evM.filter((v) => v.inside(x.e)).map((v) => v.words) }, rd);
      }
      moodName = moods[0] ?? null;
      moodReads = {
        week: Math.round(rd.wk * 10000) / 100, upDays: rd.upDays, crossed: rd.crossed, base: baseDate, live: liveM,
        ma: Object.fromEntries(Object.entries(rd.ma).map(([k, v]) => [k, v == null ? null : r2(v)])),
        rank: mi.rank, rich: richM, room: roomPct, need, held: heldRow, fit: fitNow,
        tide: tideW ? { words: tideW.words, week: Math.round(tideW.wk * 10000) / 100, min: tideW.min * 100, peers: tideW.peers, rising: !!mi.tide } : null,
        events: evM.map((v) => v.words),
      };
    }
    // Pass 2, each date's calls: the size is the cap x the date's mood (or the fixed size), less the calls on it
    for (const [i, x] of da.entries()) {
      const e = x.e, mo = moods[i];
      let callsE: Row;
      if (x.kcE == null) callsE = { kind: 'call', n: 0, ex: e, earnings: true, why: `No calls${x.quietE ? ' or puts' : ''}: ${er ? md(er.d) : ''} earnings before ${md(e)}` };
      else {
        const pctE = mo ? mo.pct : Math.round(frac * 100);
        const th = nm.atm ? Math.round(x.cap * (pctE / 100)) : x.cap;
        const onE = live.filter((l) => l.side < 0 && l.type === 'call' && l.ex === e);
        const had = legsAfter.filter((l) => l.side < 0 && l.type === 'call' && l.ex === e).reduce((a, l) => a + l.n, 0);
        const fresh = onE.length > 0 && onE.every((l) => l.day === day);
        let want = Math.max(0, th - had);
        if (had > 0 && !fresh && want < 2) want = 0;   // a top-up on a date sold before today: 2 or more
        const fit = want > 0 ? room(S, sellSh, sz([...legsW, ...putLegs.slice(0, x.pu), ...callLegs]), x.Kc, e, x.ivE, day, c.closed, minsLeft, 150, nm.up).n : 0;
        const n = Math.min(want, fit);
        if (n > 0) callLegs.push({ type: 'call', K: x.Kc, ex: e, n, side: -1, iv: x.ivE });
        callsE = { kind: 'call', n, want, short: want - n, M: x.M, cap: x.cap, th, pct: pctE, had, fresh, room: fit, K: x.Kc, ex: e, sd: x.kcE, mid: r2(x.pxAt(x.Kc, false)), ...(mo ? { mood: mo } : {}), ...(x.earnE ? { earnAtm: true } : {}) };
      }
      plans.push({ ex: e, calls: callsE, puts: x.putsE, iv: x.ivE, mood: mo });
    }
    legsW.push(...putLegs, ...callLegs);
    for (const l of putLegs) saleP.add(l);
    for (const l of callLegs) saleC.add(l);
    // To sell: every date's sale. ⚠ NETTED as before: a Close row on the same contract as a date's sale stays on.
    for (const p of plans) {
      const pc = p.calls!, n0_ = Number(pc.n ?? 0);
      let nC = n0_;
      if (nC > 0 && !frozen) close = close.map((x) => {
        if (x.type !== 'call' || x.K !== pc.K || x.ex !== p.ex) return x;
        const keep = Math.min(x.n, nC); nC -= keep;
        return { ...x, n: x.n - keep, kept_on: keep };
      }).filter((x) => x.n > 0 || x.kept_on);
      if (nC > 0) toSell.push({ ...pc, n: nC, credit: Math.round(nC * pc.mid * 100), ...(nC !== n0_ ? { of: n0_ } : {}) });
      if (Number(p.puts?.n) > 0) toSell.push({ ...p.puts, credit: Math.round(p.puts!.n * p.puts!.mid * 100) });
    }
    const tp = plans.find((p) => p.ex === target) ?? plans[0];
    if (tp) {
      const tst = test20(S, sellSh, sz(legsW), day, c.closed, minsLeft, nm.up);
      calls = { ...tp.calls, test: { worst: Math.round(tst.worst), at: tst.at, day: tst.day } };
      puts = tp.puts;
    }
  } else {
    for (const e of winRow) {
      const cS = toSell.find((x) => x.kind === 'call' && !x.drop && x.ex === e) ?? (e === target ? calls : null);
      plans.push({ ex: e, calls: cS ? { ...cS } : null, puts: toSell.find((x) => x.kind === 'put' && !x.drop && x.ex === e) ?? null, iv: ivEx, mood: e === target ? moodName : null });
    }
    for (const x of toSell) if (!x.drop && x.n > 0) {
      const l: Leg = { type: x.kind, K: x.K, ex: x.ex, n: x.n, side: -1, iv: ivEx };
      legsW.push(l);
      (x.kind === 'put' ? saleP : saleC).add(l);
    }
  }
  close = [...close.filter((x) => x.n > 0), ...expWarn.map((x) => ({ ...x, action: 'buy back before the close', warn: true }))];
  const wk = sig.freak ? 'Up 20% today' : sig.z >= 2 ? 'Big up week' : sig.z >= 1 ? 'Up week' : sig.z <= -2 ? 'Big down week' : sig.z <= -1 ? 'Down week' : 'Flat week';
  const tr = sig.trend === 'down' ? 'under the 50-day' : sig.trend === 'up' ? 'over the 200-day' : sig.ma50 ? 'over the 50-day' : null;
  const reason = [nm.atm ? `At the money, ${moodName ? `${moodName.key} ${moodName.pct}%` : `${Math.round(frac * 100)}%`}` : null, wk, tr, sig.rich ? 'options rich' : sig.cheap ? 'options cheap' : 'options fair', earn && er ? `earnings ${md(er.d)}` : null].filter(Boolean).join(' · ');
  const bankedTot = banked.reduce((a, b) => a + b.kept, 0);
  const bookTest = test20(S, shares, legs, day, c.closed, minsLeft, nm.up);
  // ⚠ THE FIX (Nik, 1 Dec 2026, _shared/sundial.ts fixPlan): the whole book against its test, every time it is worked
  // out; when it loses more than FIX.tol at some rise, the two ways back inside: buy back the nearest calls, or buy
  // 6-month calls 10% above (2 Dec 2026, was 3 months). Priced at today's marks and that chain.
  let fix: Row | null = null;
  if (bookTest.worst < -FIX.tol) {
    const ex3 = monthlyAfter(exps, day, FIX.buyDays);   // the monthly 6 months out
    let buy: { K: number; ex: string; iv: number; price: number } | null = null;
    if (ex3) {
      const ch = await quotes(t, ex3), T3 = yrs(day, ex3, c.closed, minsLeft);
      const ks = [...new Set(ch.filter((q) => !q.put && q.mid).map((q) => q.K))].sort((a, b) => a - b);
      const K3 = ks.find((k) => k >= S * (1 + FIX.buyOtm)) ?? Math.ceil(S * (1 + FIX.buyOtm));
      const q3 = ch.find((q) => !q.put && q.K === K3 && q.mid);
      const iv3 = (q3 ? ivFrom(q3.mid!, S, K3, T3, false) : null) ?? iv30;
      buy = { K: K3, ex: ex3, iv: iv3, price: q3?.mid ?? bs(S, K3, T3, iv3, false) };
    }
    fix = fixPlan(S, shares, legs, day, c.closed, minsLeft, nm.up, (l) => valueNow({ ...l, px: 0, day } as Lot), buy);
  }
  // ── The Floor (Nik, 2 Dec 2026; NVDA and SPCX, not TLT) ──
  // Every share buy gets puts on the far expiry near the buy price (2029); some shares stay naked by choice. The worst
  // case: shares the year-plus puts cover, down to the put strike, plus what those puts are worth now (spent by then);
  // the naked shares at -50%; the calls bought at -50%. Sold legs are left out (they are days out; the +20% test and the
  // put cap watch them). No loss limit and no puts suggested (Nik, 2 Dec 2026: the limit removed from Controls).
  let floor: Row | null = null;
  if (nm.floor && shares > 0) {
    const yearOut = (ex: string) => Date.parse(ex) - Date.parse(day) >= 365 * 864e5;
    const fp = live.filter((l) => l.side > 0 && l.type === 'put' && yearOut(l.ex)).sort((a, b) => b.K - a.K);
    const fpMap = new Map<string, { n: number; K: number; ex: string }>();
    let left = shares, covLoss = 0;
    for (const l of fp) {
      const sh = Math.min(left, l.n * 100);
      covLoss += sh * Math.max(0, S - l.K + valueNow(l));
      left -= sh;
      const k = `${l.K}|${l.ex}`, e = fpMap.get(k);
      if (e) e.n += l.n; else fpMap.set(k, { n: l.n, K: l.K, ex: l.ex });
    }
    const covered = shares - left, naked = left, nakedLoss = naked * 0.5 * S;
    const bc = live.filter((l) => l.side > 0 && l.type === 'call');
    const callsLoss = bc.reduce((a, l) => a + l.n * 100 * Math.max(0, valueNow(l) - bs(0.5 * S, l.K, yrs(day, l.ex, c.closed, minsLeft), ivLeg(l), false)), 0);
    const worst = covLoss + nakedLoss + callsLoss;
    floor = {
      shares, covered, naked, pct: Math.round((covered / shares) * 100), puts: [...fpMap.values()], calls: bc.reduce((a, l) => a + l.n, 0),
      covLoss: Math.round(covLoss), nakedLoss: Math.round(nakedLoss), callsLoss: Math.round(callsLoss), worst: Math.round(worst),
    };
  }
  // ── Each date as the board shows it (handoff 2026-12-07 §2.5): made so far, the To do steps, rounds, notes ──
  const bankAll = lotsOf(trades, '2000-01-01').banked, closeSet = new Set(closeLots);
  const howOfSale = (x: Row) => (nm.atm ? `${sizeKey === '0.75sd' ? '0.75 SD out' : 'At the money'} · ${x.pct ?? Math.round(frac * 100)}%` : `${x.sd} SD out${nm.cad === 'daily' ? ' · full size' : ''}`);
  const dates = plans.map((p) => {
    const e = p.ex, onE = live.filter((l) => l.side < 0 && l.ex === e);
    const working = group(onE.filter((l) => !closeSet.has(l) && l.day !== day)).map(rowOf)
      .map((x) => ({ type: x.type, n: x.n, K: x.K, at: x.at, now: x.now, keptPct: Math.round(x.kept * 100), premium: Math.round(x.at * x.n * 100) }));
    const soldToday = todays.filter((x) => x.action === 'open' && x.side < 0 && x.ex === e)
      .map((x) => ({ type: x.type, n: x.n, K: x.K, px: r2(x.px), at: x.at, credit: Math.round(x.n * x.px * 100) }));
    const closing = close.filter((x) => x.ex === e && x.n > 0)
      .map((x) => ({ type: x.type, n: x.n, K: x.K, at: x.at, now: x.now, keptPct: Math.round(x.kept * 100), buyBack: Math.round(x.n * x.now * 100), premium: Math.round(x.at * x.n * 100), day: Math.max(1, Math.min(RULES.earlyDays, x.age ?? RULES.earlyDays)) }));
    const banked = bankAll.filter((b) => b.ex === e).map((b) => ({ type: b.type, n: b.n, K: b.K, kept: Math.round(b.kept), at: r2(b.at), day: b.day }));
    const made = Math.round(onE.reduce((a, l) => a + l.px * l.n * 100, 0) + banked.reduce((a, b) => a + b.kept, 0));
    const sC = toSell.find((x) => x.kind === 'call' && !x.drop && x.ex === e && x.n > 0) ?? null;
    const sP = toSell.find((x) => x.kind === 'put' && !x.drop && x.ex === e && x.n > 0) ?? null;
    const pc = p.calls ?? {}, short = Number(pc.short ?? 0);
    // a sale on a date with calls in Close waits on that buy-back (they count as bought back in its size)
    const waits = !!sC && closing.some((x) => x.type === 'call');
    const soldC = soldToday.filter((x) => x.type === 'call').reduce((a, x) => a + x.n, 0);
    const status = waits ? 'Buy back' : sC ? `Sell ${sC.n}` : sP ? `Sell ${sP.n} ${sP.n === 1 ? 'put' : 'puts'}` : short > 0 ? 'Waits' : soldC ? `${soldC} sold` : closing.length ? 'Buy back' : 'None';
    const steps: Row[] = [];
    if (waits) for (const x of closing.filter((y) => y.type === 'call')) steps.push({ kind: 'buyback', type: 'call', n: x.n, K: x.K, amount: -x.buyBack, line: `Kept ${x.keptPct}% · day ${x.day} of ${RULES.earlyDays}${x.day >= RULES.earlyDays ? ` · by ${ampm(c.closeMins - 15)}` : ''}` });
    if (sC) {
      const soldK = soldToday.filter((x) => x.type === 'call' && x.K === sC.K).reduce((a, x) => a + x.n, 0);
      const sizeLine = pc.M != null ? `Book carries ${pc.M}${nm.cad === 'daily' ? `, half is ${pc.cap}` : ''}${nm.atm ? `, ${pc.pct ?? Math.round(frac * 100)}% is ${pc.th}` : ''}${pc.had ? ` · ${pc.had} sold already` : ''}${pc.had > pc.th ? `, ${pc.had - pc.th} over` : ''}` : null;
      steps.push({ kind: 'sell', type: 'call', n: sC.n, K: sC.K, mid: sC.mid, credit: sC.credit, how: howOfSale(sC), wait: waits, sold: soldK, of: soldK + sC.n, sizeLine, ...(sC.of ? { keep: sC.of - sC.n } : {}) });
    }
    if (sP) steps.push({ kind: 'sell', type: 'put', n: sP.n, K: sP.K, mid: sP.mid, credit: sP.credit, how: `${sP.sd} SD out`, wait: false, sold: 0, of: sP.n, sizeLine: null });
    const buyBackCost = waits ? closing.filter((x) => x.type === 'call').reduce((a, x) => a + x.buyBack, 0) : 0;
    const saleCredit = (sC?.credit ?? 0) + (sP?.credit ?? 0);
    // rounds (228a): a date sold, bought back and selling again
    const rounds = banked.length > 0 && (!!sC || closing.length > 0);
    const notes: Row[] = [];
    if (spans(e) && er) notes.push({ tag: 'Earnings', text: `Earnings ${WD[wd(er.d)]} ${md(er.d)} fall before this date` });
    if (wd(e) === 4 && c.closed.has(addDays(e, 1))) notes.push({ tag: 'Holiday', text: `${WD[wd(e)]} ${md(e)}, because markets are shut ${WD[wd(addDays(e, 1))]} ${md(addDays(e, 1))}` });
    if (pc.th != null && pc.th > 0 && pc.had >= pc.th && !sC) notes.push({ tag: 'Full', text: `Holds its share: ${pc.had} sold, ${pc.th} is the size` });
    // a date whose mood differs from the name's (the first date's): its own size and why
    const mo = p.mood ?? null;
    // (the notes carry no closing full stop: the clients add it)
    if (mo && moodName && (mo.pct !== moodName.pct || mo.why !== moodName.why)) notes.push({ tag: mo.key, text: `${mo.pct}%: ${mo.why}${mo.tide ? ` ${mo.tide}` : ''}`.replace(/\.$/, '') });
    return {
      ex: e, lab: `${WD[wd(e)]} ${md(e)}`, made, status, need: waits || !!sC || !!sP || short > 0, waits, short,
      steps, working, soldToday, closing, banked, notes, rounds,
      after: rounds || waits ? { made: made - buyBackCost + saleCredit, buyBack: buyBackCost, credit: saleCredit } : null,
      plan: p.calls ? { M: pc.M ?? null, cap: pc.cap ?? null, th: pc.th ?? null, pct: pc.pct ?? null, had: pc.had ?? null, want: pc.want ?? null, n: pc.n ?? 0, K: pc.K ?? null, mid: pc.mid ?? null, earnings: !!pc.earnings } : null,
      mood: mo,
    };
  });
  // the book after this sale: Safe to, the ladder, delta sold, this sale at the test's rise (the Close list bought back)
  // Safe to reads zero or better (the ladder's own numbers); the red and Buy now only past FIX.tol ($100) short, so a
  // few dollars of drift after a sale does not light the board
  const after = safeTo(S, shares, legsW, nm.up, day, c.closed, minsLeft, 0);
  const under = !after.capped && after.pct < nm.up - 1e-9 && safeTo(S, shares, legsW, nm.up, day, c.closed, minsLeft, FIX.tol).pct < nm.up - 1e-9;
  const ladder = [0.3, 0.2, 0.1, -0.1, -0.2, -0.3].map((m) => ({ m, v: Math.round(bookAt(S, shares, legsW, m, day, c.closed, minsLeft)) }));
  // the To do page (handoff 2026-12-09 §4.3): +5% to +30% in steps of 5, the whole book a week out, after this sale;
  // and Safe to as the book stands now (The book's column; a row's detail shows the after)
  const ladder5 = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3].map((m) => ({ m, v: Math.round(bookAt(S, shares, legsW, m, day, c.closed, minsLeft)) }));
  const nowSafe = safeTo(S, shares, legs, nm.up, day, c.closed, minsLeft, 0);
  // the same ladder for the book as it stands (The book's pop-up, a buy-back's detail), so each ladder matches the Safe to
  // printed beside it (9 Dec 2026: the book said +13% now while its pop-up showed the book after the next sale, +9.4%)
  const ladderNow = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3].map((m) => ({ m, v: Math.round(bookAt(S, shares, legs, m, day, c.closed, minsLeft)) }));
  const underNow = !nowSafe.capped && nowSafe.pct < nm.up - 1e-9 && safeTo(S, shares, legs, nm.up, day, c.closed, minsLeft, FIX.tol).pct < nm.up - 1e-9;
  // calls and puts are two To do rows (Nik, 9 Dec 2026: "Keep puts separate"), so each row's Safe to and ladder is the book
  // after that row's sale alone; worked out only when the sale has both (otherwise the whole sale is the one row)
  let split: Row | null = null;
  if (toSell.some((x) => x.n > 0 && x.kind === 'call') && toSell.some((x) => x.n > 0 && x.kind === 'put' && !x.drop) && saleC.size && saleP.size) {
    const one = (ls: Leg[]) => {
      const a = safeTo(S, shares, ls, nm.up, day, c.closed, minsLeft, 0);
      return { pct: Math.round(a.pct * 1000) / 10, capped: a.capped, ladder: [0.05, 0.1, 0.15, 0.2, 0.25, 0.3].map((m) => ({ m, v: Math.round(bookAt(S, shares, ls, m, day, c.closed, minsLeft)) })) };
    };
    split = { calls: one(legsW.filter((l) => !saleP.has(l))), puts: one(legsW.filter((l) => !saleC.has(l))) };
  }
  const ivOfEx = (e: string) => plans.find((p) => p.ex === e)?.iv ?? ivEx;
  const saleCalls = toSell.filter((x) => x.kind === 'call' && !x.drop && x.n > 0);
  const deltaSold = Math.round(saleCalls.reduce((a, x) => a + x.n * 100 * dlt(S, x.K, yrs(day, x.ex, c.closed, minsLeft), ivOfEx(x.ex), false), 0));
  const saleAtUp = Math.round(saleCalls.reduce((a, x) => a + x.n * 100 * (x.mid - Math.max(0, S * (1 + nm.up) - x.K)), 0));
  // ⚠ THE BUY (Nik, 7 Dec 2026: "Sell what fits, offer buy"): when the book is under its line, or a date's sale was cut
  // short, the shares (rounded up to 100) that let the whole book carry every sale with no loss up to the line, or about
  // 6-month at-the-money calls of the same delta, checked by the same test.
  const shortTot = plans.reduce((a, p) => a + Math.max(0, Number(p.calls?.short ?? 0)), 0);
  let buy2: Row | null = null;
  if (under || (OPP_BUYS && shortTot > 0)) {
    const frees = OPP_BUYS ? shortTot : 0;
    const legsAll: Leg[] = [...legsW, ...(OPP_BUYS ? plans.filter((p) => Number(p.calls?.short) > 0).map((p) => ({ type: 'call' as const, K: p.calls!.K, ex: p.ex, n: Number(p.calls!.short), side: -1 as const, iv: p.iv })) : [])];
    const sh = needShares(S, shares, legsAll, day, c.closed, minsLeft, nm.up);
    if (sh != null) {
      let calls6: Row | null = null;
      const ex6 = monthlyAfter(exps, day, FIX.buyDays);
      if (ex6) {
        const ch6 = await quotes(t, ex6), T6 = yrs(day, ex6, c.closed, minsLeft);
        const K6 = atmCall(S, [...new Set(ch6.filter((q) => !q.put && q.mid).map((q) => q.K))]);
        const q6 = ch6.find((q) => !q.put && q.K === K6 && q.mid);
        const iv6 = (q6 ? ivFrom(q6.mid!, S, K6, T6, false) : null) ?? iv30;
        const d6 = dlt(S, K6, T6, iv6, false), px6 = q6?.mid ?? bs(S, K6, T6, iv6, false);
        const n6 = needCalls(S, shares, legsAll, K6, ex6, iv6, day, c.closed, minsLeft, nm.up);
        if (n6 != null) calls6 = { n: n6, K: K6, ex: ex6, delta: r2(d6), price: r2(px6), cost: Math.round(n6 * px6 * 100) };
      }
      // the book after the buy (and the sales it frees): its own Safe to and ladder for the buy row's detail
      const aft = safeTo(S, shares + sh, legsAll, nm.up, day, c.closed, minsLeft, 0);
      const ladB = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3].map((m) => ({ m, v: Math.round(bookAt(S, shares + sh, legsAll, m, day, c.closed, minsLeft)) }));
      buy2 = { kind: under ? 'now' : 'more', delta: sh, shares: { n: sh, price: r2(S), cost: Math.round(sh * S) }, calls: calls6, frees,
        safeAfter: Math.round(aft.pct * 1000) / 10, safeCap: aft.capped, ladder5: ladB,
        dates: frees ? plans.filter((p) => Number(p.calls?.short) > 0).map((p) => ({ ex: p.ex, n: Number(p.calls!.short) })) : [] };
    }
  }
  const startOf = BOOKS[book]?.start ?? '2026-08-31', firstDay = String(trades[0]?.trade_date ?? day);
  const from = firstDay > startOf ? firstDay : startOf;
  const weeksIn = Math.max(1, Math.ceil((Date.parse(day) - Date.parse(from)) / (7 * 864e5)));
  const dates4 = cadList(nm, exps, day, c.closed).filter((e) => tdays(day, e, c.closed) >= 2).slice(0, 4);
  // The chip's move (handoff 2026-12-01 §1.1, Nik: the arrow is today's move): in the session the live price against
  // yesterday's close; before the open, on a weekend or a holiday, the last session's own move.
  const lastC = closes.at(-1)!, prevC = closes.at(-2) ?? lastC;
  const liveNow = c.open && c.mins >= 9 * 60 + 30, stale = Math.abs(S / lastC - 1) < 0.0005;
  const chg = Math.round(((liveNow || !stale ? S / lastC : lastC / prevC) - 1) * 10000) / 100;
  return {
    t, label: nm.label, book, up: nm.up, cad: nm.cad, exp: nm.exp ?? defExp(nm), cfg: { puts: nm.puts, putsWeek: !!nm.putsWeek, atm: !!nm.atm, size: nm.size ?? 1, putCap: nm.putCap, target: nm.target ?? null, earn: nm.earn, early: nm.early, drop: nm.drop, dropPuts: nm.dropPuts ?? null, stay: nm.stay ? STAY : null }, S: r2(S), prevClose: r2(prevClose), chg, est,
    signals: { z: r2(sig.z), trend: sig.trend, iv30: r2(sig.iv30), hv20: sig.hv20 && r2(sig.hv20), rank: Math.round(sig.rank), rich: sig.rich, cheap: sig.cheap, freak: sig.freak, ivEx: r2(ivEx) },
    earnings: er, target, saleDay, slot,
    plan: { calls, puts },
    drop: { line: r2(putsDrop?.line ?? dropLine(prevClose, ivPrev)), level: putsDrop?.level ?? 0, fired: !!putsDrop, puts: putsDrop },
    toSell, close, working, expiring: expiringShown,
    banked: { total: Math.round(bankedTot), rows: banked.map((b) => ({ ...b, kept: Math.round(b.kept) })), legs: bankLegs },
    monthKept, reason, todays, closeMins: c.closeMins,
    holds: { shares, avg: avg && r2(avg), callsBought: live.filter((l) => l.side > 0 && l.type === 'call').reduce((a, l) => a + l.n, 0), putsBought: live.filter((l) => l.side > 0 && l.type === 'put').reduce((a, l) => a + l.n, 0), soldPutsOpen, putCap: capPuts },
    test: { ok: bookTest.ok, worst: Math.round(bookTest.worst), at: bookTest.at, day: bookTest.day },
    fix,
    stay,
    floor,
    // the board (handoff 2026-12-07): the dates, Safe to after this sale, the ladder, the buy
    size: { key: sizeKey, label: SIZES[sizeKey].label, frac, acts: !!nm.atm, mood: moodOn }, dates, dates4, weeksIn,
    // the mood (Nik, 8 Dec 2026): the first date's, and the reads behind it
    mood: moodName, moodReads,
    safe: { pct: Math.round(after.pct * 1000) / 10, capped: after.capped, price: r2(S * (1 + after.pct)), under },
    ladder, deltaSold, saleAtUp, buy2,
    // the To do page (handoff 2026-12-09): Safe to now, the 5% ladder, calls sold and still open (today's until the
    // close), made this week (banked since Monday plus the premium of legs sold since Monday and still open), the bought
    // puts that protect shares, every trade's arrival time (Seen and Based on)
    safeNow: { pct: Math.round(nowSafe.pct * 1000) / 10, capped: nowSafe.capped, under: underNow }, ladder5, ladderNow, split,
    openCalls: live.filter((l) => l.side < 0 && l.type === 'call' && !(l.ex === day && afterClose)).reduce((a, l) => a + l.n, 0),
    weekMade: Math.round(bankedTot + live.filter((l) => l.side < 0 && l.day >= monday).reduce((a, l) => a + l.px * l.n * 100, 0)),
    protect: (() => { const lp = live.filter((l) => l.side > 0 && l.type === 'put').sort((a, b) => b.K - a.K); const n = lp.reduce((a, l) => a + l.n, 0); return n ? { shares: Math.min(shares, n * 100), K: lp[0].K } : null; })(),
    tradesSeen: trades.filter((x) => String(x.trade_date) >= addDays(day, -45)).map((x) => ({ id: String(x.id), action: String(x.action), side: x.direction === 'long' ? 1 : -1, type: x.option_type === 'put' ? 'put' : 'call', K: Number(x.strike), ex: String(x.expiry), n: Number(x.contracts), px: Number(x.premium), at: String(x.executed_at ?? ''), seen: String(x.created_at ?? x.executed_at ?? '') })),
  };
}

// ── Pushes (Nik's phones only) ──
async function push(key: string, title: string, body: string, t: string) {
  return send('POST', 'alert_dispatch?on_conflict=dedup_key', [{ category: 'sundial', dedup_key: key, ticker: t, title, body, deep_link: 'sunny://sundial', book_id: 'N', meta: { user_id: NIK, src: 'sundial' } }], 'resolution=ignore-duplicates,return=minimal');
}
const kind = (n: number, type: string) => (type === 'call' ? (n === 1 ? 'call' : 'calls') : (n === 1 ? 'put' : 'puts'));
const lineOf = (x: Row, label: string) => `${label} ${x.n} $${kfmt(x.K)} ${kind(x.n, x.kind)} · ${md(x.ex)}`;
const k1 = (x: number) => (Math.abs(x) >= 1000 ? `$${String(Number((Math.abs(x) / 1000).toFixed(1)))}K` : `$${Math.round(Math.abs(x)).toLocaleString('en-US')}`);
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** The Fix push: how far short, and the two ways back inside the test (fixPlan). */
function fixMsg(label: string, f: Row) {
  const back = f.back as Row, buy = f.buy as Row | null;
  const legs = (back.legs as Row[]).map((x) => `${x.n} ${md(x.ex)} $${kfmt(x.K)}`).join(', ');
  const ways = [
    back.n > 0 ? `${back.passes ? '' : 'not enough alone: '}buy back ${back.n} ${kind(back.n, 'call')} (${legs}), about ${k1(back.cost)}` : null,
    buy && buy.n ? `buy ${buy.n} ${md(buy.ex)} $${kfmt(buy.K)} ${kind(buy.n, 'call')}, about ${k1(buy.cost)}` : null,
  ].filter(Boolean);
  const up = String(+(Number(f.up ?? RULES.up) * 100).toFixed(1));
  return { title: `${label}: short of the +${up}% test`, body: `Loses ${k1(-f.worst)} at +${f.at}%. Back inside: ${ways.join('. Or ') || 'nothing found'}.` };
}
/** The book straight from IBKR's trades, netted per contract (the cheap read the minute watch uses before working a
    name out in full): the live price, the shares, every leg expiring after today with its latest IV. Null when no sold
    call is open (a rise cannot hurt that book). */
async function rawBook(nm: Name, c: Ctx): Promise<{ S: number; shares: number; legs: Leg[] } | null> {
  const [tr, sh, q, ivR] = await Promise.all([
    dbPage(`option_trades?book_id=eq.${nm.book}&ticker=eq.${nm.t}&voided_at=is.null&expiry=gte.${c.day}&select=id,action,direction,option_type,strike,expiry,contracts`),
    db(`share_lots?book_id=eq.${nm.book}&ticker=eq.${nm.t}&voided_at=is.null&qty_remaining=gt.0&select=qty_remaining`),
    db(`ticker_quotes_live?ticker=eq.${nm.t}&select=spot`),
    db(`ticker_iv_daily?ticker=eq.${nm.t}&atm_iv=gt.0&order=snapshot_date.desc&limit=1&select=atm_iv`),
  ]);
  const S = Number(q[0]?.spot), iv0 = Number(ivR[0]?.atm_iv) || 0.4;
  if (!(S > 0)) return null;
  const net = new Map<string, Leg & { ids: string[] }>();
  for (const x of tr) {
    const side = (x.direction === 'long' ? 1 : -1) as 1 | -1, type = x.option_type === 'put' ? 'put' : 'call';
    const k = `${type}|${side}|${Number(x.strike)}|${x.expiry}`, e = net.get(k) ?? { type, K: Number(x.strike), ex: String(x.expiry), n: 0, side, iv: iv0, ids: [] };
    e.n += (x.action === 'open' ? 1 : -1) * Number(x.contracts); e.ids.push(String(x.id)); net.set(k, e);
  }
  const open = [...net.values()].filter((l) => l.n > 0 && inTest(l.ex, c));
  if (!open.some((l) => l.side < 0 && l.type === 'call')) return null;
  const ids = open.flatMap((l) => l.ids);
  const gk = ids.length ? await dbPage(`option_greeks_live?option_trade_id=in.(${ids.join(',')})&select=option_trade_id,iv,captured_at&order=captured_at.desc`) : [];
  const ivOf = new Map<string, number>(); for (const g of gk) if (!ivOf.has(g.option_trade_id) && Number(g.iv) > 0.05) ivOf.set(g.option_trade_id, Number(g.iv));
  const legs: Leg[] = open.map((l) => ({ type: l.type, K: l.K, ex: l.ex, n: l.n, side: l.side, iv: l.ids.map((i) => ivOf.get(i)).find((v) => v != null) ?? iv0 }));
  return { S, shares: sh.reduce((a, r) => a + Number(r.qty_remaining), 0), legs };
}

// ── The Sundial board (handoff 2026-11-27 README §4): one call per account and name, every number worked out here ──
// Account a (Sunny) is empty: Sundial 1.0 covers Nicolay's NVDA and SpaceX only (Nik, 27 Nov); his names come later.
type W = Awaited<ReturnType<typeof work>>;
async function board(acct: string, name: string, c: Ctx, books: string[], one = false) {
  const who = acct === 'a' ? 'Sunny' : acct === 'ab' ? 'Sunny and Nicolay' : 'Nicolay';
  // `one`: only that name is worked out (the inspection asks one name at a time since 10 Dec 2026)
  const scope = NAMES.filter((n) => books.includes(n.book) && (acct === 'ab' || n.book === (acct === 'a' ? 'S' : 'N')) && (!one || n.t === name));
  const finalAt = c.closeMins - 15, final = !c.open || c.mins >= finalAt;
  // today's runs, after the close too (the day's stay-long buy card stays up to the evening)
  const runs = scope.length && isWeekday(c.day) ? await db(`sundial_runs?day=eq.${c.day}&book_id=in.(S,N)&select=book_id,ticker,kind,run_at,payload`) : [];
  const run = (t: string, k: string) => (c.open || k === 'buy' ? runs.find((r) => r.ticker === t && r.kind === k) ?? null : null);
  // Every name at once (Nik 27 Nov: the page was slow), and every chip's view in the same reply, so a chip switches
  // without asking again.
  const ws: W[] = await Promise.all(scope.map((n) => { const plan = final ? run(n.t, 'plan') : null; return work(n, c, plan ? (plan.payload?.close ?? []) : null, run(n.t, 'drop')?.run_at ?? null, run(n.t, 'buy')); }));
  // ⚠ NO PLAN STAGE, NO 3:45 PM LOCK (Nik, 1 Dec 2026: "just show the next selling as soon as it's ready not need to
  // push at a certain time"): To sell is the live sale whenever a slot is free (slotOf), worked out again on every call.
  const view = (name: string) => {
    const pick = ws.filter((w) => name === 'all' || w.t === name);
    // sales of one contract the saved run did not see (a sale clears a To sell or drop leg). Counted against the run's
    // own list of today's trades, not its time: IBKR sends a fill minutes later, so a sale just before the plan locked
    // can arrive after it (BABA, 27 Nov: 5 $94 calls sold 12:44, plan locked 12:45 without them, card kept showing 5).
    const soldOf = (list: Row[], type: string, K: number, ex: string) =>
      list.filter((x) => x.action === 'open' && x.side < 0 && x.type === type && x.K === K && x.ex === ex).reduce((a, x) => a + x.n, 0);
    const since = (w: W, saved: Row, at: number, type: string, K: number, ex: string) => Array.isArray(saved?.todays)
      ? Math.max(0, soldOf(w.todays, type, K, ex) - soldOf(saved.todays, type, K, ex))
      : soldOf(w.todays.filter((x) => Date.parse(x.at) >= at), type, K, ex);
    const legOf = (x: Row, n: number) => ({ qty: n, expiry: x.ex, strike: x.K, type: x.kind, sd: x.sd, price: x.mid, credit: Math.round(n * x.mid * 100), ...(x.stay ? { stay: true } : {}) });

    const sellCards: Row[] = [], drops: Row[] = [], closeCards: Row[] = [], expCards: Row[] = [], workGroups: Row[] = [], bankGroups: Row[] = [];
    const buyCards: Row[] = [], fixCards: Row[] = [], floorCards: Row[] = [];
    for (const w of pick) {
      // Fix (Nik, 1 Dec 2026): the book as it stands fails its test; the two ways back inside, worked out by the test
      if (w.fix) fixCards.push({ t: w.t, price: w.S, up: w.up, ...(w.fix as Row) });
      // The Floor card (Nik, 2 Dec 2026): how much of the stock the 2029 puts cover, and the worst case
      if (w.floor) floorCards.push({ t: w.t, ...(w.floor as Row) });
      // To buy (timing only since 2 Dec 2026): the day's dip or rally card from the saved run (or live in the minute
      // before it is saved). No counts, no amount: a good moment to add, shares or 6-month calls, Nik's size. Bought
      // once NVDA shares or calls are bought that day; a rally card clears once the book is no longer short.
      if (w.stay) {
        const st = w.stay, br = run(w.t, 'buy'), b = st.buy as Row | null;
        if (b && !st.covered) {
          const bought = st.today.shares > 0 || st.today.calls > 0;
          const what = [st.today.shares ? `${n0(st.today.shares)} shares` : null, st.today.calls ? pl(st.today.calls, 'call', 'calls') : null].filter(Boolean).join(' and ');
          buyCards.push({
            t: w.t, kind: b.kind, at: br?.run_at ?? b.at, price: b.price, line: b.line, need: b.need ?? 0, timing: true,
            title: 'A good moment to add',
            sub: bought ? `${what} bought today` : 'Shares or 6-month calls, your size',
            reason: `${b.kind === 'rally' ? 'Up 1 daily SD, over' : 'Down 1 daily SD, under'} $${kfmt(b.line)}${b.kind === 'rally' ? ' · the book is short if it keeps rising' : ' · 10%+ under the 3-month high'}`,
            shares: null, calls: [], puts: null, putsPlanned: 0, cost: null, score: null, done: bought,
          });
        }
      }
      // To sell: the live sale (it nets what has arrived from IBKR: the cap and the 2 puts count what is on the expiry)
      const src: Row = w, add = w.slot?.mode === 'add';
      const legs = ((src.toSell ?? []) as Row[]).filter((x) => !x.drop && x.n > 0)
        .map((x) => ({ ...legOf(x, x.n), keep: x.of && x.of > x.n ? { qty: x.of - x.n, total: x.of } : null }));
      // What the plan was worked out at (Nik, 27 Nov): before the final time the live price now, worked out again every
      // minute; after it the price and time the saved plan locked at.
      const basis = { price: r2(Number(src.S ?? w.S)), at: new Date().toISOString(), locked: false };
      // Done (Nik 27 Nov: he sold the morning plan and the card changed under him): what was sold today on the plan's
      // expiry stays on the card for the rest of the day, marked Done; anything still to sell is New.
      const target = String(src.target ?? w.target ?? '');
      const doneMap = new Map<string, Row>();
      for (const x of w.todays) {
        if (x.action !== 'open' || x.side > 0 || x.ex !== target) continue;
        const k = `${x.type}|${x.K}`, e = doneMap.get(k);
        if (e) { e.cash += x.n * x.px; e.qty += x.n; if (x.at < e.at) e.at = x.at; }
        else doneMap.set(k, { qty: x.n, strike: x.K, type: x.type, expiry: x.ex, cash: x.n * x.px, at: x.at });
      }
      const done = [...doneMap.values()].map((d) => ({ qty: d.qty, strike: d.strike, type: d.type, expiry: d.expiry, price: r2(d.cash / d.qty), credit: Math.round(d.cash * 100), at: Number.isFinite(Date.parse(d.at)) ? new Date(Date.parse(d.at)).toISOString() : null }))
        .sort((a, b) => (a.type === b.type ? a.strike - b.strike : a.type === 'call' ? -1 : 1));
      if (legs.length || done.length) sellCards.push({ t: w.t, ...(add ? { add: true } : {}), credit: legs.reduce((a, l) => a + l.credit, 0), reason: add && legs.length ? `More room: add to ${md(target)} instead of a ${w.slot.exp + 1}${w.slot.exp + 1 === 2 ? 'nd' : w.slot.exp + 1 === 3 ? 'rd' : 'th'} expiry · ${src.reason ?? ''}` : src.reason ?? w.reason, safe: upWord(w.up), basis, legs, done, doneCredit: done.reduce((a, d) => a + d.credit, 0) });
      // The big drop: the day's saved drop run, or the live one in the minute before the scheduler saves it
      const dr = run(w.t, 'drop'), live = !!w.drop?.fired, d = live ? w.drop : dr?.payload?.drop;
      if (w.cfg.drop && d?.fired && d.puts && d.puts.n > 0) {
        const dAt = dr ? Date.parse(dr.run_at) : Date.now(), n = d.puts.n - (!live && dr ? since(w, dr.payload, dAt, 'put', d.puts.K, d.puts.ex) : 0);
        if (n > 0) { const l = legOf(d.puts, n); drops.push({ t: w.t, at: new Date(dAt).toISOString(), price: r2(Number(dr?.payload?.S ?? w.S)), line: `Under $${kfmt(d.line)}`, credit: l.credit, legs: [l] }); }
      }
      for (const x of w.close as Row[]) closeCards.push(x.warn
        // in the money (or within 1%) on expiry day: due now, the buy-back before the close
        ? { t: w.t, qty: x.n, expiry: x.ex, strike: x.K, type: x.type, soldAt: x.at, now: x.now, keptPct: Math.round(x.kept * 100), buyBack: Math.round(x.n * x.now * 100), deadline: hm(c.closeMins), due: true, day: 1, of: 1, itm: !!x.itm, expiring: true, price: x.S }
        : { t: w.t, qty: x.n, expiry: x.ex, strike: x.K, type: 'call', soldAt: x.at, now: x.now, keptPct: Math.round(x.kept * 100), buyBack: Math.round(x.n * x.now * 100), deadline: hm(finalAt), due: final, day: Math.max(1, Math.min(RULES.earlyDays, x.age ?? RULES.earlyDays)), of: RULES.earlyDays });
      const wl = (w.working as Row[]).map((x) => ({ qty: x.n, strike: x.K, type: x.type, expiry: x.ex, daysLeft: x.days, keptPct: Math.round(x.kept * 100), sd: x.sd, pct: x.pct, itm: x.itm, toGo: x.toGo }));
      if (wl.length) workGroups.push({ t: w.t, total: wl.reduce((a, x) => a + x.toGo, 0), legs: wl });
      for (const x of w.expiring as Row[]) expCards.push({ t: w.t, qty: x.n, strike: x.K, type: x.type, expiry: x.ex, price: x.S, distance: x.distance, sd: x.sd, itm: x.itm, outcome: x.outcome, buyBack: x.buyBack, line: x.line });
      const bl = w.banked.legs;
      if (bl.length) bankGroups.push({ t: w.t, total: bl.reduce((a, x) => a + x.kept, 0), legs: bl });
    }
    const sum = (a: Row[], f: (x: Row) => number) => a.reduce((p, x) => p + (f(x) || 0), 0);
    const mon = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][Number(c.day.slice(5, 7)) - 1];
    return {
      // final: true always (no plan stage since 1 Dec 2026), so neither board dims the card or shows "final at 3:45 PM"
      build: BUILD, asOf: new Date().toISOString(), account: acct, book: who, name, day: c.day, open: c.open, final: true,
      closeAt: hm(c.closeMins), finalAt: hm(finalAt),
      month: { label: `${mon} so far`, amount: sum(pick, (w) => w.monthKept) },
      // each chip carries the name's latest price (Nik 29 Nov: "show the latest stock prices in the chips")
      names: ws.map((w) => ({ t: w.t, name: w.label, price: w.S, chg: w.chg })),
      fix: { cards: fixCards },
      toBuy: { total: 0, cards: buyCards, progress: [], out: [] },
      floor: { cards: floorCards },
      toSell: { total: sum(sellCards, (x) => x.credit) + sum(drops, (x) => x.credit), done: sum(sellCards, (x) => x.doneCredit), cards: sellCards },
      drop: drops[0] ?? null, drops,
      close: { total: sum(closeCards, (x) => x.buyBack), cards: closeCards },
      working: { total: sum(workGroups, (x) => x.total), groups: workGroups },
      expiring: { total: sum(expCards, (x) => x.buyBack), cards: expCards },
      banked: { total: sum(bankGroups, (x) => x.total), groups: bankGroups },
    };
  };
  return { ...view(name), views: Object.fromEntries(['all', ...ws.map((w) => w.t)].map((k) => [k, view(k)])) };
}

// ── THE BOARD (handoff 2026-12-07 §2 and §3): name cards, To buy, To sell by date, To close, Working, Banked and each
// name's settings, one reply per account. Kept 9 seconds in sundial_board_cache, so the phone and the web share a build
// (both update every 10 seconds while the board is on screen). ──
const BOARD_TTL = 9000;
const del = async (path: string) => { const r = await fetch(`${URL_}/rest/v1/${path}`, { method: 'DELETE', headers: { apikey: SK, Authorization: `Bearer ${SK}`, Prefer: 'return=minimal' } }); await r.body?.cancel(); return r.ok; };
const k1b = (x: number) => (Math.abs(x) >= 1000 ? `$${(Math.abs(x) / 1000).toFixed(1).replace(/\.0$/, '')}K` : `$${Math.round(Math.abs(x))}`);
const defSize = (n: Name): SizeKey => (n.atm ? 'mood' : 'full');
function nextTd(d: string, closed: Set<string>) { let x = addDays(d, 1); while (!isWeekday(x) || closed.has(x)) x = addDays(x, 1); return x; }
async function board2(acct: string, c: Ctx, books: string[], full: boolean, prev: Row | null = null) {
  const who = acct === 'a' ? 'Sunny' : acct === 'ab' ? 'Sunny and Nicolay' : 'Nicolay';
  const scope = NAMES.filter((n) => books.includes(n.book) && (acct === 'ab' || n.book === (acct === 'a' ? 'S' : 'N')));
  const finalAt = c.closeMins - 15, final = !c.open || c.mins >= finalAt;
  const runs = scope.length && isWeekday(c.day) ? await db(`sundial_runs?day=eq.${c.day}&book_id=in.(S,N)&select=book_id,ticker,kind,run_at,payload`) : [];
  const run = (t: string, k: string) => (c.open || k === 'buy' ? runs.find((r) => r.ticker === t && r.kind === k) ?? null : null);
  const [ws, snaps, seen, ctlRows] = await Promise.all([
    Promise.all(scope.map((n) => { const plan = final ? run(n.t, 'plan') : null; return work(n, c, plan ? (plan.payload?.close ?? []) : null, run(n.t, 'drop')?.run_at ?? null, run(n.t, 'buy')); })),
    db('home_snapshot?book_id=in.(S,N)&select=book_id,share_avg:payload->share_avg'),
    db(`sundial_seen?day=eq.${c.day}&select=key,at`),
    db('sundial_controls?select=ticker,size,expiries,expiries_pick,updated_at,updated_by'),
  ]);
  const earnLab = (er: Row | null) => (er ? { d: String(er.d), when: er.t === 'bmo' ? 'before the open' : 'after the close', label: `Earnings ${WD[wd(String(er.d))]} ${md(String(er.d))}` } : null);
  const avgOf = (b: string, t: string) => ((snaps.find((r) => r.book_id === b)?.share_avg ?? []) as Row[]).find((x) => x.t === t) ?? null;

  // Name cards (§2.3): Share avg is the Home snapshot's (paid less every closed call and put, Positions' and Income's number)
  const names = ws.map((w) => {
    const sa = avgOf(w.book, w.t), avgNow = sa ? Number(sa.w?.[1] ?? sa.paid) : null;
    return {
      k: w.t, name: w.label, full: FULL[w.t] ?? w.label, book: w.book, account: ACCT[w.book], price: w.S, chg: w.chg, shares: w.holds.shares,
      shareAvg: avgNow != null ? r2(avgNow) : w.holds.avg, collected: sa ? Math.round((Number(sa.paid) - avgNow!) * Number(sa.sh)) : 0, weeksIn: w.weeksIn,
      safe: w.safe, line: Math.round(w.up * 1000) / 10, under: w.safe.under, buyNow: w.buy2?.kind === 'now', earnings: earnLab(w.earnings),
      mood: w.mood ? { key: w.mood.key, pct: w.mood.pct } : null,
    };
  });
  const nextEarn = names.filter((n) => n.earnings).sort((a, b) => (a.earnings!.d < b.earnings!.d ? -1 : 1))[0] ?? null;
  const all = {
    names: names.length, shares: names.reduce((a, n) => a + n.shares, 0), collected: names.reduce((a, n) => a + n.collected, 0),
    weeksIn: Math.max(0, ...names.map((n) => n.weeksIn)), safeLo: Math.min(...names.map((n) => n.safe.pct)), safeHi: Math.max(...names.map((n) => n.safe.pct)),
    under: names.some((n) => n.under), earnings: nextEarn ? { k: nextEarn.k, ...nextEarn.earnings! } : null,
  };

  // To buy (§2.4): Buy now (under its line), the offer for a sale cut short, then the stay-long timing card
  const seenAt = new Map(seen.map((r) => [String(r.key), String(r.at)]));
  const fresh: Row[] = [];
  const buyCards: Row[] = [];
  for (const w of ws) {
    const b = w.buy2 as Row | null;
    if (!b) continue;
    const key = `${w.t}:buy:${b.kind}`;
    if (!seenAt.has(key)) { const at = new Date().toISOString(); seenAt.set(key, at); fresh.push({ day: c.day, key, at }); }
    const byDate = (b.dates as Row[]).map((d) => `${d.n} on ${md(d.ex)}`).join(' · ');
    buyCards.push({
      k: w.t, name: w.label, kind: b.kind, since: seenAt.get(key), delta: b.delta, shares: b.shares, calls: b.calls, frees: b.frees, dates: b.dates,
      title: b.kind === 'now' ? 'Buy now' : 'To sell the rest',
      line: b.kind === 'now' ? `Safe to +${w.safe.pct}%. Your line is +${Math.round(w.up * 1000) / 10}%.` : `Frees ${pl(b.frees, 'more call', 'more calls')}: ${byDate}`,
    });
  }
  if (fresh.length && full) await send('POST', 'sundial_seen?on_conflict=day,key', fresh, 'resolution=ignore-duplicates,return=minimal');
  buyCards.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'now' ? -1 : 1));
  for (const w of ws) {
    if (!w.stay) continue;
    const st = w.stay, br = run(w.t, 'buy'), b = st.buy as Row | null;
    if (!b || st.covered) continue;
    const bought = st.today.shares > 0 || st.today.calls > 0;
    buyCards.push({ k: w.t, name: w.label, kind: 'time', since: br?.run_at ?? b.at, title: 'Time to buy', done: bought,
      line: `${b.kind === 'rally' ? 'Up 1 daily SD, over' : 'Down 1 daily SD, under'} $${kfmt(b.line)}${b.kind === 'rally' ? ' · the book is short if it keeps rising' : ' · 10%+ under the 3-month high'}`,
      sub: bought ? 'Bought today' : 'Shares or 6-month calls, your size' });
  }

  // To sell (§2.5): one card per name, its dates as tiles. A name with nothing to sell, nothing sold today and no sale
  // waiting on a buy gets no card (Nik, 8 Dec 2026: "Hide cards that dont have suggestion why do we show cards like
  // NFLX"); its Controls row and its name tile still show it.
  const sellCards = ws.map((w) => {
    const ds = w.dates as Row[];
    const sells = ds.flatMap((d) => (d.steps as Row[]).filter((s) => s.kind === 'sell'));
    const anySale = sells.length > 0, allWait = anySale && sells.every((s) => s.wait);
    const soldTot = ds.reduce((a, d) => a + (d.soldToday as Row[]).reduce((p, x) => p + x.credit, 0), 0);
    const shortVal = ds.reduce((a, d) => a + (d.short > 0 && d.plan?.mid ? Math.round(d.short * d.plan.mid * 100) : 0), 0);
    const waitsBuy = !anySale && shortVal > 0;
    const left = sells.reduce((a, s) => a + s.credit, 0);
    const open = Math.max(0, ds.findIndex((d) => d.need)) || Math.max(0, ds.findIndex((d) => (d.steps as Row[]).length > 0));
    return {
      k: w.t, name: w.label, hero: anySale ? left : waitsBuy ? shortVal : soldTot, dim: !anySale || allWait,
      caption: anySale ? (allWait ? 'after the buy-back' : 'left to sell') : waitsBuy ? 'waits on the buy' : soldTot ? 'sold' : 'nothing to sell at this size',
      made: ds.reduce((a, d) => a + d.made, 0), dates: ds, open, size: w.size, up: Math.round(w.up * 1000) / 10, safe: w.safe, price: w.S,
      ladder: w.ladder, deltaSold: w.deltaSold, saleAtUp: w.saleAtUp, earnings: earnLab(w.earnings),
      // the mood line (Nik, 8 Dec 2026): Careful, Normal or Lean in, the size, and when (the reason that set it)
      mood: w.mood, moodReads: w.moodReads, idle: !anySale && !waitsBuy && !soldTot,
    };
  }).filter((x) => !x.idle);
  // the big drop's puts (the Friday names and TLT keep their puts, Nik 7 Dec 2026)
  const drops: Row[] = [];
  for (const w of ws) {
    const dr = run(w.t, 'drop'), liveD = !!w.drop?.fired, d = liveD ? w.drop : dr?.payload?.drop;
    // a drop saved earlier today stays off once the name's big drop is off (NVDA and SpaceX, 7 Dec 2026)
    if (!w.cfg.drop || !d?.fired || !d.puts || !(d.puts.n > 0)) continue;
    const dAt = dr ? Date.parse(dr.run_at) : Date.now();
    const soldOf = (list: Row[]) => list.filter((x) => x.action === 'open' && x.side < 0 && x.type === 'put' && x.K === d.puts.K && x.ex === d.puts.ex).reduce((a, x) => a + x.n, 0);
    const since = !liveD && dr ? (Array.isArray(dr.payload?.todays) ? Math.max(0, soldOf(w.todays) - soldOf(dr.payload.todays)) : soldOf(w.todays.filter((x) => Date.parse(x.at) >= dAt))) : 0;
    const n = d.puts.n - since;
    if (n > 0) drops.push({ k: w.t, name: w.label, at: new Date(dAt).toISOString(), line: `Under $${kfmt(d.line)}`, n, K: d.puts.K, ex: d.puts.ex, mid: d.puts.mid, credit: Math.round(n * d.puts.mid * 100) });
  }

  // To close (§2.6): due ones first (day 2 of 2, or in the money on its expiry day), then the rest
  const closeCards: Row[] = [];
  for (const w of ws) {
    for (const x of w.close as Row[]) {
      const resale = (w.dates as Row[]).find((d) => d.ex === x.ex && d.waits);
      const rs = resale ? (resale.steps as Row[]).find((s) => s.kind === 'sell' && s.type === 'call') : null;
      const base = { k: w.t, name: w.label, n: x.n, K: x.K, type: x.type, ex: x.ex, at: x.at, now: x.now, keptPct: Math.round(x.kept * 100), buyBack: Math.round(x.n * x.now * 100) };
      if (x.warn) closeCards.push({ ...base, kind: 'expiring', due: true, itm: !!x.itm, price: w.S, deadlineMins: c.closeMins, band: `Buy back before ${ampm(c.closeMins)}` });
      else {
        const age = Math.max(1, Math.min(RULES.earlyDays, x.age ?? RULES.earlyDays)), dueDay = age >= RULES.earlyDays ? c.day : nextTd(c.day, c.closed);
        closeCards.push({ ...base, kind: 'early', due: age >= RULES.earlyDays, day: age, of: RULES.earlyDays, deadlineMins: finalAt, band: `Buy back by ${ampm(finalAt)}`,
          by: `${WD[wd(dueDay)]} by ${ampm((c.early?.get(dueDay) ?? 16 * 60) - 15)}`,
          resale: rs ? { n: rs.n, K: rs.K, ex: x.ex, how: rs.how, text: `Then sell ${rs.n} $${kfmt(rs.K)} ${rs.n === 1 ? 'call' : 'calls'} on ${md(x.ex)} · ${rs.how.charAt(0).toLowerCase()}${rs.how.slice(1)}` } : null });
      }
    }
    for (const x of w.expiring as Row[]) closeCards.push({ k: w.t, name: w.label, kind: 'expires', due: false, n: x.n, K: x.K, type: x.type, ex: x.ex, price: x.S, itm: !!x.itm,
      outcome: x.outcome, keep: Math.round((x.hold ? Math.max(0, x.at - x.now) : x.at) * x.n * 100), buyBack: x.buyBack, deadlineMins: c.closeMins, ...(x.hold ? { holdTill: x.holdTill } : {}) });
  }
  closeCards.sort((a, b) => Number(b.due) - Number(a.due));

  // Working and Banked (§2.7)
  const working = ws.flatMap((w) => (w.working as Row[]).map((x) => ({ k: w.t, name: w.label, n: x.n, K: x.K, type: x.type, ex: x.ex, lab: md(x.ex), keptPct: Math.round(x.kept * 100), sd: x.sd, low: x.sd != null && x.sd < 0.5, itm: x.itm, toGo: x.toGo })));
  const banked = ws.filter((w) => w.banked.legs.length).map((w) => ({ k: w.t, name: w.label, total: w.banked.legs.reduce((a: number, x: Row) => a + x.kept, 0), legs: w.banked.legs }));

  // Settings (§3): each name's Size and Expiries, what the board asks for now
  const controls = ws.map((w) => {
    const n = NAMES.find((x) => x.t === w.t)!, r = ctlRows.find((x) => x.ticker === w.t);
    const size: SizeKey = n.atm ? (n.sizeKey ?? 'mood') : isSize(r?.size) ? r!.size : defSize(n);
    const expiries = n.cad === 'daily' ? (n.exp ?? defExp(n)) : (n.expPick ?? 3);
    const sale = (w.toSell as Row[]).filter((x) => x.kind === 'call' && !x.drop && x.n > 0), nS = sale.reduce((a, x) => a + x.n, 0);
    const byDate = sale.map((x) => `${x.n} on ${md(x.ex)}`).join(' · ');
    const b = w.buy2 as Row | null, bW = b ? `${n0(b.shares.n)} shares${b.calls ? ` or ${b.calls.n} $${kfmt(b.calls.K)} calls` : ''}` : '';
    const now = b?.kind === 'now'
      ? { text: `Buy ${bW} first`, sub: `Then sell ${pl(b.frees, 'call', 'calls')}: ${(b.dates as Row[]).map((d) => `${d.n} on ${md(d.ex)}`).join(' · ')}. Safe to +${w.safe.pct}% now.`, red: true }
      : nS ? { text: `Sell ${pl(nS, 'call', 'calls')}`, sub: byDate + (b ? ` · buy ${bW} to sell ${b.frees} more` : ''), red: false }
      : { text: 'Nothing more to sell', sub: b ? `Buy ${bW} to sell ${b.frees} more` : null, red: false };
    return {
      k: w.t, name: w.label, full: FULL[w.t] ?? w.label, account: ACCT[w.book], book: w.book, size, sizeLabel: SIZES[size].label, expiries,
      acts: { size: !!n.atm, expiries: n.cad === 'daily' },
      // the Friday names sell one Friday at a time (Nik, 8 Dec 2026: "One Friday, as now"): the row says so, the dates are
      // the Friday that sells next, and Expiries saves but does not act
      note: n.cad !== 'daily' ? `${w.label} sells one Friday at a time, so Expiries saves but does not act.` : n.atm ? null : `${w.label} keeps its own rule: full size at the SD tables' strike. Size saves but does not act.`,
      dates: (n.cad === 'daily' ? (w.dates4 as string[]) : [w.target as string].filter(Boolean)).map((e) => `${WD[wd(e)]} ${md(e)}`),
      line: `${size === 'mood' ? `Mood${w.mood ? `, ${w.mood.key.toLowerCase()} ${w.mood.pct}%` : ''}` : `${SIZES[size].label} size`} · ${n.cad === 'daily' ? `${expiries} expiries` : 'one Friday'}`,
      // the mood now and why, under the Size chips (Nik, 8 Dec 2026: "just the percentage shown ... with showing the
      // mood text at the bottom"): the nearest date's mood
      mood: size === 'mood' && w.mood ? { key: w.mood.key, pct: w.mood.pct, why: w.mood.why, tide: w.mood.tide ?? null } : null,
      // the words under the Size chips when Mood is not the usual ladder (Nik, 9 Dec 2026: Nike, Alibaba and Lululemon
      // "either 50 or 75"); null keeps the app's own words
      moodWords: MOOD_LINES[w.t]?.two ? `At the money. Careful ${MOOD_LINES[w.t].two![0]}% when the stock runs or drops hard, Lean in ${MOOD_LINES[w.t].two![1]}% otherwise. The Fed, CPI and earnings do not change it.` : null,
      at: r?.updated_at ?? null, by: r?.updated_by ? (r.updated_by === NIK ? 'Nik' : 'Nicolay') : null, now,
    };
  });

  // To do and the book (handoff 2026-12-09): the new Sundial tab reads `q`; the old keys stay for older apps
  const q = await queueOf(ws as Row[], names, controls, c, books, full, run, prev);
  const sum = (a: Row[], f: (x: Row) => number) => a.reduce((p, x) => p + (f(x) || 0), 0);
  const out = {
    build: BUILD, asOf: new Date().toISOString(), day: c.day, dayLab: `${WD[wd(c.day)]} ${md(c.day)}`, open: c.open, closeMins: c.closeMins, finalMins: finalAt,
    account: acct, who, names, all,
    toBuy: { cards: buyCards },
    toSell: { total: sum(sellCards, (x) => (x.dim ? 0 : x.hero)) + sum(drops, (x) => x.credit), cards: sellCards, drops },
    toClose: { total: sum(closeCards.filter((x) => x.kind !== 'expires'), (x) => x.buyBack), cards: closeCards },
    working: { total: sum(working, (x) => x.toGo), rows: working },
    banked: { total: sum(banked, (x) => x.total), groups: banked },
    controls,
    q,
  };
  if (full) return out;
  // results only for a login sundial_allowed() says no to: no orders
  return { ...out, toBuy: { cards: [] }, toSell: { ...out.toSell, total: 0, cards: out.toSell.cards.map((x) => ({ ...x, dates: (x.dates as Row[]).map((d) => ({ ...d, steps: [] })) })), drops: [] }, toClose: { total: 0, cards: [] } };
}
// ── TO DO AND THE BOOK (handoff 2026-12-09; Nik's answers, 9 Dec 2026) ──
// The Sundial tab is To do (one row a name's action, in order), The book (one row a name, and why) and Banked, under a
// stamp that says how fresh IBKR is. Nik's answers where the design clashed with the live rules: one Friday at a time;
// under the line the name sells what fits and a red Buy row comes first (nothing locked); each name's own Safe to line;
// puts on their own row, after the calls (first on the same row; Nik changed it the same day); Expiring today is built; a call in the money on its last day is always a red
// buy-back row; SPY keeps 3 expiries; the phone's stamp scrolls. A row's life: To do, Placed (Nik's word that he traded,
// kept in sundial_placed so the phone and the web agree), seen when IBKR shows a newer trade of that kind on the name,
// then gone; a placed trade not seen after LATE_MIN turns red.
const LATE_MIN = 10;   // IBKR's fill-to-database lag, 14 days to 9 Dec 2026: half by 5 min, 90% by 7.4, 98% by ~9
const NEW_MIN = 15;    // a row whose name's last trade arrived in the last 15 minutes is tagged New
const DONE_SEC = 120;  // a seen row is sent this long, so a client can show its tick
const Q_ORDER = ['NVDA', 'SPCX', 'TLT', 'SPY', 'NFLX', 'UBER', 'BABA', 'LULU', 'NKE'];
const DN = (t: string) => (t === 'SPCX' ? 'SpaceX' : t);
const nyFmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
const nyDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
const tNY = (iso: string) => nyFmt.format(new Date(iso)).replace(/\u202f/g, ' ');
const dNY = (iso: string) => nyDay.format(new Date(iso));
const exLab = (e: string) => `${WD[wd(e)]} ${md(e)}`;
const unit = (n: number, type: string) => (type === 'put' ? (n === 1 ? 'put' : 'puts') : type === 'share' ? (n === 1 ? 'share' : 'shares') : (n === 1 ? 'call' : 'calls'));
const money = (x: number) => `$${Number(x).toFixed(2)}`;
type Ev = { kind: 'sell' | 'back' | 'buy' | 'sellx' | 'shsell'; type: string; K: number; ex: string; n: number; at: string; seen: string };
function eventsOf_(w: Row, lots: Row[], sells: Row[]): Ev[] {
  const ev: Ev[] = [];
  for (const x of w.tradesSeen as Row[]) {
    // an expiry or assignment comes in as a close at $0: not a trade he made
    if (x.action === 'close' && !(x.px > 0)) continue;
    const kind = x.action === 'open' ? (x.side < 0 ? 'sell' : 'buy') : x.side < 0 ? 'back' : 'sellx';
    ev.push({ kind, type: x.type, K: x.K, ex: x.ex, n: x.n, at: x.at || x.seen, seen: x.seen || x.at });
  }
  for (const r of lots) if (r.ticker === w.t && r.book_id === w.book && !r.linked_assignment_id) ev.push({ kind: 'buy', type: 'share', K: 0, ex: '', n: Number(r.qty_original), at: String(r.executed_at ?? r.created_at), seen: String(r.created_at ?? r.executed_at) });
  for (const r of sells) if (r.ticker === w.t && r.book_id === w.book && !r.linked_option_close_id) ev.push({ kind: 'shsell', type: 'share', K: 0, ex: '', n: Number(r.quantity), at: String(r.executed_at ?? r.created_at), seen: String(r.created_at ?? r.executed_at) });
  return ev.filter((e) => e.seen).sort((a, b) => (a.seen < b.seen ? -1 : a.seen > b.seen ? 1 : 0));
}
/** The name's last trade as Based on reads it: fills of one contract within 3 minutes of the last added up. */
function lastTrade(ev: Ev[]) {
  const L = ev.at(-1);
  if (!L) return null;
  const same = ev.filter((e) => e.kind === L.kind && e.type === L.type && e.K === L.K && e.ex === L.ex && Math.abs(Date.parse(e.at) - Date.parse(L.at)) <= 3 * 60_000);
  const n = same.reduce((a, e) => a + e.n, 0);
  const what = L.type === 'share' ? `${n0(n)} ${unit(n, 'share')}` : `${n} $${kfmt(L.K)} ${unit(n, L.type)}`;
  const text = L.kind === 'sell' ? `sale of ${what}` : L.kind === 'back' ? `buy-back of ${what}` : L.kind === 'buy' ? `buy of ${what}` : `sale of ${what}`;
  const did = L.kind === 'sell' || L.kind === 'sellx' || L.kind === 'shsell' ? `Sold ${what}` : L.kind === 'back' ? `Bought back ${what}` : `Bought ${what}`;
  return { text, did, seen: L.seen, at: L.at };
}
async function queueOf(ws: Row[], names: Row[], controls: Row[], c: Ctx, books: string[], full: boolean, run: (t: string, k: string) => Row | null, hold: Row | null = null) {
  const bk = [...new Set(ws.map((w) => String(w.book)))];
  const inB = bk.length ? `in.(${bk.join(',')})` : 'in.(none)';
  const since = addDays(c.day, -45);
  const [lots, sells, runs, placedR] = await Promise.all([
    db(`share_lots?book_id=${inB}&voided_at=is.null&acquired_date=gte.${since}&select=ticker,book_id,qty_original,executed_at,created_at,linked_assignment_id`),
    db(`share_sells?book_id=${inB}&voided_at=is.null&trade_date=gte.${since}&select=ticker,book_id,quantity,executed_at,created_at,linked_option_close_id`),
    db(`ibkr_sync_runs?book_id=${inB}&order=started_at.desc&limit=${6 * Math.max(1, bk.length)}&select=book_id,status,started_at,finished_at`),
    db(`sundial_placed?day=eq.${c.day}&book_id=${inB}&state=in.(wait,seen)&order=placed_at.asc&select=*`),
  ]);
  const nowMs = Date.now();
  const evs = new Map(ws.map((w) => [w.t, eventsOf_(w, lots, sells)]));
  const lastOf = (t: string) => lastTrade(evs.get(t) ?? []);
  // the newest arrival of a kind on a name: a placed row clears when a newer one comes in
  const basisOf = (t: string, kind: string) => {
    const ok = (e: Ev) => (kind === 'sell' ? e.kind === 'sell' && e.type === 'call' : kind === 'put' ? e.kind === 'sell' && e.type === 'put' : kind === 'back' ? e.kind === 'back' : e.kind === 'buy');
    return (evs.get(t) ?? []).filter(ok).map((e) => e.seen).sort().at(-1) ?? '';
  };
  const seenLab = (iso: string) => { const d = dNY(iso); return d === c.day ? tNY(iso) : Date.parse(c.day) - Date.parse(d) < 6 * 864e5 ? WD[wd(d)] : md(d); };
  const basisLine = (t: string) => { const L = lastOf(t); return L ? { text: `Based on your ${L.text}`, did: L.did, seen: seenLab(L.seen), seenAt: L.seen } : { text: 'No trades on this name yet', did: 'No trades yet', seen: '', seenAt: null }; };
  const newAt = (t: string) => { const L = lastOf(t); return L && dNY(L.seen) === c.day && nowMs - Date.parse(L.seen) < NEW_MIN * 60_000 ? tNY(L.seen) : null; };
  const ctlOf = (t: string) => controls.find((x) => x.k === t) as Row | undefined;
  const nmOf = (t: string) => names.find((x) => x.k === t) as Row | undefined;

  // ── The rows ──
  const rows: Row[] = [];
  const common = (w: Row) => ({ t: w.t, name: DN(w.t), book: w.book, line: Math.round(w.up * 1000) / 10, basis: basisLine(w.t), newAt: newAt(w.t), made: w.weekMade, ladder: w.ladder5 });
  for (const w of ws) {
    // the buy: under the line it comes first, red; a sale cut short offers the buy that frees the rest
    const b = SELLS_OFF ? null : w.buy2 as Row | null;
    if (b) {
      const bd = (b.dates as Row[]).map((d) => `${d.n} on ${md(d.ex)}`).join(', ');
      rows.push({ ...common(w), key: `${w.t}:buy`, kind: 'buy', red: b.kind === 'now', order: b.kind === 'now' ? 0 : 3,
        title: `Buy ${n0(b.shares.n)} ${DN(w.t)} shares`,
        word: b.kind === 'now' ? `Safe to +${w.safeNow.pct}%` : null,
        reason: b.kind === 'now' ? `Under the +${Math.round(w.up * 1000) / 10}% line.${b.frees ? ` Frees ${pl(b.frees, 'more call', 'more calls')} too.` : ''}` : `Frees ${pl(b.frees, 'more call', 'more calls')}: ${bd}.`,
        amt: b.shares.cost, amtL: 'cost', legsL: 'The order',
        legs: [{ q: `${n0(b.shares.n)} shares`, d: 'At the market', p: money(b.shares.price) }, ...(b.calls ? [{ q: `or ${b.calls.n} $${kfmt(b.calls.K)} calls`, d: exLab(b.calls.ex), p: `${money(b.calls.price)} each` }] : [])],
        ladder: b.ladder5 ?? w.ladder5,
        safeL: 'Safe to, after this buy', safe: b.safeAfter ?? Math.max(Math.round(w.up * 1000) / 10, w.safe.pct), safeCap: !!b.safeCap, size: null });
    }
    // Time to buy (NVDA's stay-long timing card, timing only: he sizes it)
    const st = SELLS_OFF ? null : w.stay as Row | null;
    if (st?.buy && !st.covered && !(st.today?.shares > 0 || st.today?.calls > 0)) {
      const sb = st.buy as Row;
      rows.push({ ...common(w), key: `${w.t}:time`, kind: 'time', red: false, order: 3, title: `Time to buy ${DN(w.t)}`, word: null,
        reason: `${sb.kind === 'rally' ? 'Up 1 daily SD, over' : 'Down 1 daily SD, under'} $${kfmt(sb.line)}. Shares or 6-month calls, your size.`,
        amt: null, amtL: '', legsL: 'The order', legs: [{ q: 'Shares or 6-month calls', d: 'Your size', p: '' }], ladder: w.ladderNow,
        safeL: 'Safe to now', safe: w.safeNow.pct, safeCap: !!w.safeNow.capped, size: null });
    }
    // the sale: the calls on one row, the puts (and a big drop's puts) on the next, each with its own dates, Placed and
    // Safe to (Nik, 9 Dec 2026, on TLT's "Sell 12 calls + 10 puts": "Keep puts separate", one new row)
    const sl = SELLS_OFF ? [] : (w.toSell as Row[]).filter((x) => x.n > 0);
    const C = sl.filter((x) => x.kind === 'call'), P = sl.filter((x) => x.kind === 'put');
    const oneK = (xs: Row[]) => (new Set(xs.map((x) => x.K)).size === 1 ? ` $${kfmt(xs[0].K)}` : '');
    const dts = w.dates as Row[];
    const ctl = ctlOf(w.t);
    const daily = w.cad === 'daily';
    const sp = w.split as Row | null;
    const sizeOwn = { v: 'Full size', s: `Its own rule · ${daily ? `${ctl?.expiries ?? w.exp} expiries` : 'one Friday'}` };
    // a date with none to sell now: a grey dot when that kind is already sold or open on it
    const circlesOf = (xs: Row[], type: string) => daily ? dts.map((d) => {
      const n = xs.filter((x) => x.ex === d.ex).reduce((a, x) => a + x.n, 0);
      const had = (type === 'call' ? Number(d.plan?.had ?? 0) : 0) + (d.soldToday as Row[]).filter((x) => x.type === type).reduce((a: number, x: Row) => a + x.n, 0);
      return { ex: d.ex, wd: WD[wd(d.ex)], dn: String(Number(d.ex.slice(8, 10))), n, sold: n === 0 && (had > 0 || (d.working as Row[]).some((x) => x.type === type)) };
    }) : null;
    const legsOf = (xs: Row[]) => [...xs].sort((a, b) => (a.ex < b.ex ? -1 : a.ex > b.ex ? 1 : 0)).map((x) => ({ q: `${x.n} $${kfmt(x.K)} ${unit(x.n, x.kind)}`, d: exLab(x.ex), p: `${money(x.mid)} each` }));
    const whenOf = (xs: Row[]) => (daily ? null : [...new Set(xs.map((x) => x.ex))].sort().map(exLab).join(' and '));
    if (C.length) {
      const nC = C.reduce((a, x) => a + x.n, 0);
      const firstEx = [...C].sort((a, b) => (a.ex < b.ex ? -1 : 1))[0].ex;
      const mo = (dts.find((d) => d.ex === firstEx)?.mood ?? w.mood) as Row | null;
      rows.push({ ...common(w), key: `${w.t}:sell`, kind: 'sell', red: false, order: 1, title: `Sell ${nC} ${DN(w.t)}${oneK(C)} ${unit(nC, 'call')}`,
        mood: mo ? { key: mo.key, pct: mo.pct } : null, word: null,
        reason: mo ? String(mo.why ?? '') : w.atm ? '' : 'Full size',
        when: whenOf(C), circles: circlesOf(C, 'call'),
        amt: C.reduce((a, x) => a + x.credit, 0), amtL: 'brings in', legsL: C.length === 1 ? 'The date' : 'The dates', legs: legsOf(C),
        ladder: sp ? sp.calls.ladder : w.ladder5,
        safeL: 'Safe to, after this sale', safe: sp ? sp.calls.pct : w.safe.pct, safeCap: sp ? !!sp.calls.capped : !!w.safe.capped,
        size: w.cfg.atm ? { v: mo ? `${mo.key} · ${mo.pct}%` : `${ctl?.sizeLabel ?? ''}`, s: `${ctl?.size === 'mood' ? 'Mood' : (ctl?.sizeLabel ?? '')} setting · ${daily ? `${ctl?.expiries ?? w.exp} expiries` : 'one Friday'}` } : sizeOwn });
    }
    if (P.length) {
      const nP = P.reduce((a, x) => a + x.n, 0);
      const drop = P.find((x) => x.drop);
      const sds = [...new Set(P.filter((x) => !x.drop).map((x) => Number(x.sd)))].sort((a, b) => a - b);
      rows.push({ ...common(w), key: `${w.t}:put`, kind: 'sell', red: false, order: 1, title: `Sell ${nP} ${DN(w.t)}${oneK(P)} ${unit(nP, 'put')}`,
        mood: null, word: null,
        reason: drop ? `Big drop: under $${kfmt(drop.line)}.` : sds.length ? `${sds.length > 1 ? `${sds[0]} to ${sds.at(-1)}` : sds[0]} SD under the price` : '',
        when: whenOf(P), circles: circlesOf(P, 'put'),
        amt: P.reduce((a, x) => a + x.credit, 0), amtL: 'brings in', legsL: P.length === 1 ? 'The date' : 'The dates', legs: legsOf(P),
        ladder: sp ? sp.puts.ladder : w.ladder5,
        safeL: 'Safe to, after this sale', safe: sp ? sp.puts.pct : w.safe.pct, safeCap: sp ? !!sp.puts.capped : !!w.safe.capped,
        size: sizeOwn });
    }
    // buy-backs: the early close, and (red) a call in the money on its last day (Nik, 9 Dec 2026: always a buy-back)
    const cl = (w.close as Row[]).filter((x) => x.n > 0);
    if (cl.length) {
      const warn = cl.some((x) => x.warn);
      const nB = cl.reduce((a, x) => a + x.n, 0), oneK = new Set(cl.map((x) => `${x.K}|${x.type}`)).size === 1;
      const tp = cl.every((x) => x.type === 'put') ? 'put' : 'call';
      const itm = cl.some((x) => x.warn && x.itm);
      const cost = cl.reduce((a, x) => a + Math.round(x.n * x.now * 100), 0), prem = cl.reduce((a, x) => a + x.at * x.n * 100, 0);
      rows.push({ ...common(w), key: `${w.t}:back`, kind: 'back', red: warn, order: warn ? 0.5 : 4,
        title: `Buy back ${nB} ${DN(w.t)}${oneK ? ` $${kfmt(cl[0].K)}` : ''} ${unit(nB, tp)}`, word: null,
        reason: warn ? (itm ? `In the money, expires today. Buy back before ${ampm(c.closeMins)}.` : `Within 1% of the strike, expires today. Buy back before ${ampm(c.closeMins)}.`)
          : `Worth ${money(cl[0].now)} each now. Frees the shares.`,
        amt: warn ? cost : (prem > 0 ? Math.round((1 - cost / prem) * 100) : 0), amtL: warn ? 'to buy back' : 'kept', pctAmt: !warn,
        legsL: 'The order', legs: cl.map((x) => ({ q: `${x.n} $${kfmt(x.K)} ${unit(x.n, x.type)}`, d: x.ex === c.day ? 'Today' : exLab(x.ex), p: `${money(x.now)} each` })), ladder: w.ladderNow,
        safeL: 'Safe to now', safe: w.safeNow.pct, safeCap: !!w.safeNow.capped, size: null });
    }
  }
  // ⚠ A ROW LEAVES ONLY FOR A REAL REASON (Nik, 10 Dec 2026: rows coming and going "can be very confusing"; "build 1 and
  // 2"): a to do row on the last board (under 2 minutes old, same day, market the same) that this build no longer has is
  // kept for one more check, marked held, unless IBKR shows a newer trade on the name (its Based on moved) or it was
  // already held once. A placed row is not touched (sundial_placed keeps it). So a row goes when IBKR shows the trade,
  // when it is placed, or when the numbers say no sale two checks in a row; a borderline number never blinks it.
  if (hold && hold.day === c.day && hold.open === c.open) {
    for (const p of (hold.q?.rows ?? []) as Row[]) {
      if (p.state !== 'todo' || p.held || rows.some((x) => x.key === p.key)) continue;
      if (SELLS_OFF && p.kind !== 'back') continue;
      if (!ws.some((w) => w.t === p.t)) continue;
      if ((lastOf(String(p.t))?.seen ?? null) !== (p.basis?.seenAt ?? null)) continue;
      rows.push({ ...p, held: 1 });
    }
  }
  // order: the red buys and red buy-backs, the sales (NVDA, SpaceX, TLT, SPY, then the Friday names), the other buys, the
  // early buy-backs
  rows.sort((a, b) => a.order - b.order || Q_ORDER.indexOf(a.t) - Q_ORDER.indexOf(b.t));

  // ── Placed: waiting, late, seen ──
  const done: Row[] = [];
  const fix: Promise<boolean>[] = [];
  const recs = placedR.filter((r) => ws.some((w) => w.t === r.ticker && w.book === r.book_id));
  for (const r of recs) {
    const kind = String(r.row_key).split(':')[1] ?? 'sell';
    const nowB = basisOf(String(r.ticker), kind);
    let state = String(r.state), seenAt = r.seen_at ? String(r.seen_at) : null;
    if (state === 'wait' && nowB && (!r.basis || nowB > String(r.basis))) {
      state = 'seen'; seenAt = nowB;
      if (full) fix.push(send('PATCH', `sundial_placed?id=eq.${r.id}&state=eq.wait`, { state: 'seen', seen_at: nowB }));
    }
    const snap = (r.snap ?? {}) as Row;
    if (state === 'seen') {
      if (seenAt && nowMs - Date.parse(seenAt) < DONE_SEC * 1000) done.push({ ...snap, key: r.row_key, id: Number(r.id), state: 'seen', placedAt: tNY(String(r.placed_at)), seenAt: tNY(seenAt), seenIso: seenAt });
      continue;
    }
    const late = nowMs - Date.parse(String(r.wait_from)) > LATE_MIN * 60_000;
    const i = rows.findIndex((x) => x.key === r.row_key);
    const base = i >= 0 ? rows[i] : { ...snap, key: r.row_key };
    const placed = { ...base, id: Number(r.id), state: late ? 'late' : 'wait', placedAt: tNY(String(r.placed_at)), placedIso: String(r.placed_at), again: !!r.again, newAt: null };
    if (i >= 0) rows[i] = placed; else rows.push(placed);
  }
  await Promise.all(fix);
  for (const x of rows) if (!x.state) x.state = 'todo';
  rows.sort((a, b) => a.order - b.order || Q_ORDER.indexOf(a.t) - Q_ORDER.indexOf(b.t));

  // ── The book: every name, and why ──
  const book = [...ws].sort((a, b) => Q_ORDER.indexOf(a.t) - Q_ORDER.indexOf(b.t)).map((w) => {
    const mine = rows.filter((x) => x.t === w.t), nm = nmOf(w.t) ?? {}, ctl = ctlOf(w.t);
    const late = mine.find((x) => x.state === 'late'), wait = mine.find((x) => x.state === 'wait');
    const todo = mine.filter((x) => x.state === 'todo');
    let text = '', dot: string | null = null, seenRed: string | null = null;
    if (late) { text = 'Placed, not showing in IBKR'; dot = 'red'; seenRed = 'Check IBKR'; }
    else if (wait) { text = wait.kind === 'buy' || wait.kind === 'time' ? 'Buy placed, waiting for IBKR' : 'Placed, waiting for IBKR'; seenRed = 'On its way'; }
    else if (todo.length) {
      const cnt = (x: Row, kind: string) => (x.legs as Row[]).filter((l) => String(l.q).endsWith(kind === 'put' ? 'put' : 'call') || String(l.q).endsWith(kind === 'put' ? 'puts' : 'calls')).reduce((a: number, l: Row) => a + Number(String(l.q).split(' ')[0]), 0);
      // "In To do: sell 3", "buy first, then sell 5", "buy back 6" (handoff 2026-12-09 §4.2); a buy that is not first
      // names its shares ("sell 6 calls and 10 puts and buy 900 shares"), so the line never ends on a bare "buy"
      const sh = (x: Row) => String(x.title).split(' ')[1];
      const sC = todo.find((x) => x.key === `${w.t}:sell`), sP = todo.find((x) => x.key === `${w.t}:put`);
      const parts = todo.filter((x) => !(x === sP && sC)).map((x) => {
        if (x === sC || x === sP) { const c1 = sC ? cnt(sC, 'call') : 0, p1 = sP ? cnt(sP, 'put') : 0; return c1 && p1 ? `sell ${c1} ${c1 === 1 ? 'call' : 'calls'} and ${p1} ${p1 === 1 ? 'put' : 'puts'}` : c1 ? `sell ${c1}` : `sell ${p1} ${p1 === 1 ? 'put' : 'puts'}`; }
        return x.kind === 'back' ? `buy back ${String(x.title).split(' ')[2]}` : x.kind === 'time' ? 'time to buy' : `buy ${sh(x)} shares`;
      });
      const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);
      const first = todo[0]?.kind === 'buy' && todo[0]?.red && parts.length > 1;
      text = `In To do: ${first ? `buy first, then ${list(parts.slice(1))}` : list(parts)}`; dot = todo.some((x) => x.red) ? 'red' : 'green';
    } else {
      const dts = w.dates as Row[];
      const slot = w.slot as Row;
      const pc = w.plan?.calls as Row | null;
      const moodK = (w.mood as Row | null)?.key ?? 'Careful';
      if (w.cad === 'daily') {
        const withCalls = dts.filter((d) => Number(d.plan?.had ?? 0) > 0 || (d.soldToday as Row[]).some((x) => x.type === 'call') || (d.working as Row[]).some((x) => x.type === 'call'));
        const n = dts.length;
        if (n && withCalls.length === n) text = `Sold · ${n === 1 ? 'the date' : n === 2 ? 'both dates' : n === 3 ? 'all three dates' : `all ${n} dates`}`;
        else if (dts.some((d) => d.plan?.earnings)) text = 'Earnings week, no calls';
        else if (dts.length && dts.every((d) => d.plan && Number(d.plan.th ?? 0) === 0)) text = `${moodK} · room for 0`;
        else text = 'Nothing to sell now';
      } else {
        const held = (slot?.held ?? []) as string[];
        const latest = held[held.length - 1];
        if (pc?.earnings && !(pc.n > 0)) text = 'Earnings week, no calls';
        // its one Friday already sold (a Friday 2 or more trading days out holds the slot)
        else if (slot?.mode == null && latest && tdays(c.day, latest, c.closed) >= 2) text = `Sold · ${exLab(latest)}`;
        // this Friday's calls still open: the next Friday opens when they let go at 3:45 PM, or once bought back
        else if (slot?.mode == null && held.length && slot?.target) {
          const h = held[0], itmH = (w.close as Row[]).some((x) => x.ex === h && x.warn && x.itm);
          text = itmH ? `${exLab(slot.target)} opens once ${md(h)} is bought back` : `${exLab(slot.target)} opens ${h === c.day ? 'today' : WD[wd(h)]} ${ampm(c.closeMins - 15)}`;
        } else if (slot?.mode == null && held.length) text = `Sold · ${exLab(held[held.length - 1])}`;
        else if (pc && Number(pc.th ?? -1) === 0) text = `${moodK} · room for 0`;
        else if (pc && Number(pc.had ?? 0) > 0) text = `Sold · ${exLab(pc.ex)}`;
        else text = 'Nothing to sell now';
      }
    }
    // calls expiring today (Close carries the in-the-money ones)
    const expT = [...(w.expiring as Row[]), ...(w.close as Row[]).filter((x) => x.warn)].filter((x) => x.type === 'call' && x.ex === c.day);
    const exN = expT.reduce((a, x) => a + x.n, 0), itmN = expT.filter((x) => x.itm).reduce((a, x) => a + x.n, 0);
    const L = lastOf(w.t);
    const working = [...(w.close as Row[]).filter((x) => x.n > 0), ...(w.expiring as Row[]), ...(w.working as Row[])]
      .sort((a, b) => (a.ex === b.ex ? a.K - b.K : a.ex < b.ex ? -1 : 1))
      .map((x) => ({ q: `${x.n} $${kfmt(x.K)} ${unit(x.n, x.type)}`, d: x.ex === c.day ? 'Today' : exLab(x.ex), p: `Sold at ${money(x.at)}${x.ex === c.day && x.itm ? ' · in the money' : ''}`, itm: x.ex === c.day && !!x.itm }));
    const pr = w.protect as Row | null;
    return {
      k: w.t, name: DN(w.t), book: w.book, safe: w.safeNow.pct, capped: w.safeNow.capped, line: Math.round(w.up * 1000) / 10, red: !!w.safeNow.under,
      text, dot, seenRed, exp: exN ? (itmN ? `${itmN} in the money, ${expT.some((x) => x.hold) ? `buy back after ${ampm(c.closeMins - 30)}` : `${itmN === 1 ? 'expires' : 'expire'} today`}` : `${exN} ${exN === 1 ? 'expires' : 'expire'} today`) : null, expRed: itmN > 0,
      working: w.openCalls, seen: L ? seenLab(L.seen) : '', seenAt: L?.seen ?? null,
      ladder: w.ladderNow, ladderSafe: w.safeNow.pct,
      facts: [
        { l: 'Price', v: `$${Number(w.S).toFixed(2)}`, s: `${w.chg < 0 ? '−' : '+'}${Math.abs(w.chg).toFixed(1)}% today` },
        { l: 'Shares', v: n0(Number(nm.shares ?? w.holds.shares)), s: nm.shareAvg != null ? `Avg $${Number(nm.shareAvg).toFixed(2)}` : '' },
        { l: 'Protected', v: pr ? `${n0(pr.shares)} shares` : 'None', s: pr ? `Puts at $${kfmt(pr.K)}` : 'No puts bought' },
        { l: 'Weeks in', v: String(w.weeksIn), s: 'Selling calls' },
        { l: 'Collected', v: k1b(Number(nm.collected ?? 0)), s: 'Since the start' },
        { l: 'Sells', v: w.cad === 'daily' ? (w.t === 'SPY' ? 'Every day' : '3 times a week') : 'Once a week', s: w.cad === 'daily' ? `Next ${ctl?.expiries ?? w.exp} expiries` : 'One Friday' },
      ],
      workingRows: working,
    };
  });

  // ── Expiring today (Nik, 9 Dec 2026: build it): what settles at today's close, out of the money (the in-the-money calls
  // are red buy-back rows from 3:30 PM; before then they wait here, "in the money, buy back after 3:30 PM", Keep being
  // what a buy-back now would leave, never under $0; Nik 10 Dec 2026) ──
  const expiring = ws.flatMap((w) => (w.expiring as Row[]).filter((x) => x.ex === c.day).map((x) => ({
    t: w.t, name: DN(w.t), n: x.n, K: x.K, type: x.type, itm: !!x.itm,
    text: `${x.n} $${kfmt(x.K)} ${unit(x.n, x.type)}`,
    how: x.hold ? `in the money, buy back after ${ampm(Number(x.holdTill))}` : x.itm ? 'in the money' : 'out of the money',
    keep: Math.round((x.hold ? Math.max(0, x.at - x.now) : x.at) * x.n * 100),
  }))).sort((a, b) => Q_ORDER.indexOf(a.t) - Q_ORDER.indexOf(b.t));

  // ── The stamp: IBKR's last good read per book (the older of the two on Together), the latest trade it has shown ──
  const sync = bk.map((b) => {
    const rs = runs.filter((r) => r.book_id === b);
    const ok = rs.find((r) => r.status === 'success' && r.finished_at);
    const fails = rs.findIndex((r) => r.status === 'success');
    return { book: b, ok: ok ? String(ok.finished_at) : null, failing: fails === -1 ? rs.length : fails };
  });
  const oks = sync.map((x) => x.ok).filter(Boolean) as string[];
  const checked = oks.length === sync.length && oks.length ? oks.sort()[0] : (oks.sort()[0] ?? null);
  const allEv = [...evs.values()].flat();
  const known = allEv.map((e) => e.at).filter(Boolean).sort().at(-1) ?? null;
  // the next session's open, for the grey stamp after the close
  let nx = c.day; for (let i = 0; i < 10; i++) { nx = addDays(nx, 1); if (isWeekday(nx) && !c.closed.has(nx)) break; }
  const market = {
    open: c.open, openMins: 9 * 60 + 30, closeMins: c.closeMins,
    next: c.open && c.mins < 9 * 60 + 30 ? `${WD[wd(c.day)]} 9:30 AM` : `${WD[wd(nx)]} 9:30 AM`,
    nextNames: ws.filter((w) => w.cad === 'daily').map((w) => DN(w.t)),
  };
  const banked = ws.filter((w) => w.banked.legs.length).map((w) => ({ t: w.t, name: DN(w.t), total: Math.round(w.banked.legs.reduce((a: number, x: Row) => a + x.kept, 0)), n: w.banked.legs.length }))
    .sort((a, b) => b.total - a.total);
  return {
    v: 1, now: new Date(nowMs).toISOString(), lateMin: LATE_MIN, behindMin: 11,
    sync: { checked, checkedLab: checked ? tNY(checked) : null, known, knownLab: known ? (dNY(known) === c.day ? tNY(known) : `${WD[wd(dNY(known))]} ${tNY(known)}`) : null, offline: sync.some((x) => x.failing >= 2), books: sync },
    market,
    rows: full ? rows : [], done: full ? done : [],
    book, expiring,
    banked: { total: banked.reduce((a, x) => a + x.total, 0), trades: banked.reduce((a, x) => a + x.n, 0), names: banked },
  };
}
/** Placed, Undo, Keep waiting, Not placed (handoff 2026-12-09 §3.5, §3.6): the rows the login may act on. */
async function placedSave(who: { books: string[]; full: boolean; cron: boolean; uid: string | null }, body: Row, c: Ctx) {
  if (!who.full) return { status: 403, body: { error: 'View only.' } };
  const key = String(body.key ?? ''), t = key.split(':')[0], kind = key.split(':')[1] ?? '';
  const nm = NAMES.find((x) => x.t === t);
  if (!nm || !['sell', 'put', 'buy', 'back', 'time'].includes(kind) || (!who.cron && !who.books.includes(nm.book))) return { status: 404, body: { error: 'no such row' } };
  const act = String(body.act ?? '');
  if (act === 'place') {
    // the name's newest trade of that kind now: a newer one clears the row
    const want = kind === 'sell' ? 'action=eq.open&direction=eq.short&option_type=eq.call' : kind === 'put' ? 'action=eq.open&direction=eq.short&option_type=eq.put' : kind === 'back' ? 'action=eq.close&direction=eq.short&premium=gt.0' : 'action=eq.open&direction=eq.long';
    const [o, s] = await Promise.all([
      db(`option_trades?book_id=eq.${nm.book}&ticker=eq.${t}&voided_at=is.null&${want}&order=created_at.desc&limit=1&select=created_at`),
      kind === 'buy' || kind === 'time' ? db(`share_lots?book_id=eq.${nm.book}&ticker=eq.${t}&voided_at=is.null&linked_assignment_id=is.null&order=created_at.desc&limit=1&select=created_at`) : Promise.resolve([] as Row[]),
    ]);
    const basis = [o[0]?.created_at, s[0]?.created_at].filter(Boolean).map(String).sort().at(-1) ?? null;
    await send('PATCH', `sundial_placed?day=eq.${c.day}&row_key=eq.${encodeURIComponent(key)}&state=eq.wait`, { state: 'undone' });
    const snap = typeof body.snap === 'object' && body.snap ? body.snap : {};
    const ok = await send('POST', 'sundial_placed', [{ day: c.day, book_id: nm.book, ticker: t, row_key: key, basis, title: String((snap as Row).title ?? key), snap, by_user: who.uid }]);
    if (!ok) return { status: 500, body: { error: 'the tap did not save' } };
  } else if (act === 'keep') {
    await send('PATCH', `sundial_placed?day=eq.${c.day}&row_key=eq.${encodeURIComponent(key)}&state=eq.wait`, { wait_from: new Date().toISOString(), again: true });
  } else if (act === 'undo' || act === 'notplaced') {
    await send('PATCH', `sundial_placed?day=eq.${c.day}&row_key=eq.${encodeURIComponent(key)}&state=eq.wait`, { state: act === 'undo' ? 'undone' : 'notplaced' });
  } else return { status: 400, body: { error: 'act: place, keep, undo or notplaced' } };
  await del('sundial_board_cache?key=neq.__');
  const acct = ['a', 'b', 'ab'].includes(String(body.account)) ? String(body.account) : 'ab';
  return { status: 200, body: { build: BUILD, board: await board2Cached(acct, c, { books: who.books, full: who.full, editor: false }, true) } };
}
async function board2Cached(acct: string, c: Ctx, who: { books: string[]; full: boolean; editor: boolean }, skip: boolean) {
  const key = `${acct}|${[...who.books].sort().join(',')}|${who.full ? 1 : 0}`;
  // the last good board: served within 9 s, and the build's "previous check" (rows held one more check, Theta misses)
  const hit = (await db(`sundial_board_cache?key=eq.${encodeURIComponent(key)}&select=at,body`))[0];
  const age = hit ? Date.now() - Date.parse(String(hit.at)) : Infinity;
  if (!skip && hit && age < BOARD_TTL) return { ...hit.body, editor: who.editor, cached: true };
  const t0 = Date.now();
  const body = await board2(acct, c, who.books, who.full, hit && age < 2 * 60_000 ? hit.body : null);
  // ⚠ Theta did not answer for a name on this board and there was no last good read to use (a fresh instance): the last
  // good board (same day, under 15 minutes old) is the answer, so no row vanishes for a read that failed. The board
  // built here is not kept, so the next check builds again.
  const missed = (body.names as Row[]).map((n) => String(n.k)).filter((t) => (THETA_MISS.get(t) ?? 0) >= t0);
  if (missed.length) {
    console.warn(`board2 ${key}: Theta missed ${missed.join(', ')}`);
    if (hit && hit.body?.day === body.day && age < 15 * 60_000) return { ...hit.body, editor: who.editor, cached: true, stale: { since: hit.at, missed } };
    return { ...body, editor: who.editor, cached: false };
  }
  await send('POST', 'sundial_board_cache?on_conflict=key', [{ key, at: new Date().toISOString(), body }], 'resolution=merge-duplicates,return=minimal');
  return { ...body, editor: who.editor, cached: false };
}
/** Size and Expiries (§3; Nik's logins only). Acts at once: the cache is cleared and the board rebuilt in the reply. */
async function settingsSave(who: { books: string[]; editor: boolean; cron: boolean; uid: string | null; full: boolean }, body: Row, c: Ctx) {
  if (!who.editor) return { status: 403, body: { error: 'View only. Owners change settings.' } };
  const t = String(body.t ?? ''), base = [...BASE, ...SOON].find((x) => x.t === t);
  if (!base || (!who.cron && !who.books.includes(base.book))) return { status: 404, body: { error: 'no such name' } };
  const size: SizeKey | null = isSize(body.size) ? body.size : null, exp = body.expiries == null ? null : Number(body.expiries);
  if (body.size != null && !size) return { status: 400, body: { error: 'Size: mood, 1/3, 1/2, 3/4, full or 0.75sd' } };
  if (exp != null && ![2, 3, 4].includes(exp)) return { status: 400, body: { error: 'Expiries: 2, 3 or 4' } };
  const cur = (await db(`sundial_controls?ticker=eq.${t}&select=*`))[0] ?? null;
  const daily = base.cad === 'daily';
  const curSize: SizeKey = isSize(cur?.size) ? cur!.size : defSize(base);
  const curExp = daily ? Number(cur?.expiries ?? defExp(base)) : Number(cur?.expiries_pick ?? 3);
  const patch: Row = {}, log: Row[] = [];
  if (size != null && size !== curSize) { patch.size = size; log.push({ control: 'Size', was: SIZES[curSize].label, now_is: SIZES[size].label }); }
  if (exp != null && exp !== curExp) { patch[daily ? 'expiries' : 'expiries_pick'] = exp; log.push({ control: 'Expiries', was: String(curExp), now_is: String(exp) }); }
  if (log.length) {
    const stamp = { updated_at: new Date().toISOString(), updated_by: who.uid };
    const ok = cur
      ? await send('PATCH', `sundial_controls?ticker=eq.${t}`, { ...patch, ...stamp })
      : await send('POST', 'sundial_controls', [{ ticker: t, book_id: base.book, up: base.up, puts: base.puts, expiries: defExp(base),
        put_cap: base.putCap === 'target' ? null : base.putCap >= NO_CAP ? null : base.putCap, target: base.putCap === 'target' ? base.target ?? null : null, ...patch, ...stamp }]);
    if (!ok) return { status: 500, body: { error: 'the save did not go through' } };
    await send('POST', 'sundial_control_log', log.map((x) => ({ ...x, ticker: t, book_id: base.book, by_user: who.uid, by_name: who.cron ? 'Scheduler' : 'Nik' })));
    await del('sundial_board_cache?key=neq.__');
    await loadControls();
  }
  const acct = ['a', 'b', 'ab'].includes(String(body.account)) ? String(body.account) : 'ab';
  return { status: 200, body: { build: BUILD, saved: log.length, board: await board2Cached(acct, c, who, true) } };
}

// ── The check (Nik, 27 Nov 2026: "check the positions at 10am, 12pm, 2pm and 4pm, that the engine is not over or under
// suggesting"). For every name it rebuilds the book a second way, straight from IBKR's trades netted per contract (not
// the FIFO lots the engine uses) and the share lots, then asks of what the board shows:
//   over      the book plus the suggested calls and puts fails the name's test (more than $100 short at some rise)
//   under     before the final time on a sale day, outside earnings: one more call at the suggested strike still passes
//             (and fits the expiry cap), or fewer puts than the rule allows are suggested
//   puts      suggested puts break the per-expiry count or the put cap
//   data      the engine's shares or open sold legs differ from IBKR's
//   book      (a note, not a problem) the book as it stands fails the test: the price moved after the sales
// Each run is saved in sundial_audits; a run with problems pushes Nik.
async function audit(c: Ctx) {
  const books = [...new Set(NAMES.map((n) => n.book))];
  const b = await board('ab', 'all', c, books);
  const minsLeft = c.open ? Math.max(0, c.closeMins - c.mins) : 0, beforeFinal = c.open && c.mins < c.closeMins - 15;
  const out: Row[] = [];
  for (const nm of NAMES) {
    const res: Row = { t: nm.t, book: nm.book, problems: [] as string[], notes: [] as string[] };
    try {
      const w = await work(nm, c);
      const card = (b.views[nm.t]?.toSell?.cards ?? []).find((x: Row) => x.t === nm.t && !x.next);   // today's sale only, not the next one
      const newLegs: Row[] = card?.legs ?? [];
      const [tr, sh, q] = await Promise.all([
        dbPage(`option_trades?book_id=eq.${nm.book}&ticker=eq.${nm.t}&voided_at=is.null&expiry=gte.${c.day}&select=id,action,direction,option_type,strike,expiry,contracts`),
        db(`share_lots?book_id=eq.${nm.book}&ticker=eq.${nm.t}&voided_at=is.null&qty_remaining=gt.0&select=qty_remaining`),
        db(`ticker_quotes_live?ticker=eq.${nm.t}&select=spot`),
      ]);
      const ids = tr.map((x) => x.id);
      const gk = ids.length ? await dbPage(`option_greeks_live?option_trade_id=in.(${ids.join(',')})&select=option_trade_id,iv,captured_at&order=captured_at.desc`) : [];
      const ivOf = new Map<string, number>(); for (const g of gk) if (!ivOf.has(g.option_trade_id) && Number(g.iv) > 0.05) ivOf.set(g.option_trade_id, Number(g.iv));
      const net = new Map<string, Leg & { ivs: number[] }>();
      for (const x of tr) {
        const side = (x.direction === 'long' ? 1 : -1) as 1 | -1, type = x.option_type === 'put' ? 'put' : 'call';
        const k = `${type}|${side}|${Number(x.strike)}|${x.expiry}`, e = net.get(k) ?? { type, K: Number(x.strike), ex: String(x.expiry), n: 0, side, iv: 0, ivs: [] };
        e.n += (x.action === 'open' ? 1 : -1) * Number(x.contracts); const v = ivOf.get(x.id); if (v) e.ivs.push(v); net.set(k, e);
      }
      const iv0 = Number(w.signals?.iv30) || 0.4;
      // every open leg (today's expiries too, until the close, as the engine counts them); the test counts today's until 3:45 PM
      const afterClose = !c.open || c.mins >= c.closeMins;
      const all: Leg[] = [...net.values()].filter((l) => l.n > 0 && !(l.ex === c.day && afterClose)).map((l) => ({ type: l.type, K: l.K, ex: l.ex, n: l.n, side: l.side, iv: l.ivs[0] ?? iv0 }));
      const legs = all.filter((l) => inTest(l.ex, c));
      const shares = sh.reduce((a, r) => a + Number(r.qty_remaining), 0), S = Number(q[0]?.spot) || Number(w.S);
      const ivEx = Number(w.signals?.ivEx) || iv0;
      const dropLegs: Row[] = (b.views[nm.t]?.drops ?? []).filter((d: Row) => d.t === nm.t).flatMap((d: Row) => d.legs);
      const toLeg = (l: Row): Leg => ({ type: l.type, K: Number(l.strike), ex: String(l.expiry), n: Number(l.qty), side: -1, iv: ivEx });
      const sugg: Leg[] = [...newLegs, ...dropLegs].map(toLeg), weekly: Leg[] = newLegs.map(toLeg);
      const T = (x: Leg[]) => test20(S, shares, x, c.day, c.closed, minsLeft, nm.up);
      const now = T(legs), withNew = T([...legs, ...sugg]);
      res.test = { up: nm.up, now: Math.round(now.worst), withNew: Math.round(withNew.worst), at: withNew.at, day: withNew.day };
      res.suggested = newLegs.map((l) => `${l.qty} $${kfmt(Number(l.strike))} ${kind(Number(l.qty), l.type)} ${md(String(l.expiry))}`);
      const sCalls = sugg.filter((l) => l.type === 'call').reduce((a, l) => a + l.n, 0), sPuts = sugg.filter((l) => l.type === 'put').reduce((a, l) => a + l.n, 0);
      const wPuts = weekly.filter((l) => l.type === 'put').reduce((a, l) => a + l.n, 0);
      res.suggested.push(...dropLegs.map((l) => `big drop: ${l.qty} $${kfmt(Number(l.strike))} ${kind(Number(l.qty), l.type)} ${md(String(l.expiry))}`));
      // over: the suggestions take the book past its test
      if (sugg.length && withNew.worst < -100) res.problems.push(`over: with the ${sCalls ? sCalls + ' calls' : ''}${sCalls && sPuts ? ' and ' : ''}${sPuts ? sPuts + ' puts' : ''} suggested the book loses ${k1(-withNew.worst)} at +${Math.round(nm.up * withNew.at / 20 * 1000) / 10}% (test +${Math.round(nm.up * 1000) / 10}%)`);
      if (now.worst < -100) res.notes.push(`book: as it stands it loses ${k1(-now.worst)} at +${Math.round(nm.up * now.at / 20 * 1000) / 10}% (the price moved after the sales)`);
      // puts: the per-expiry count and the cap
      const target = String(w.target ?? ''), earn = !!w.plan?.calls?.earnings || !!w.plan?.puts?.earnings && nm.earn === 'nothing';
      const onTarget = legs.filter((l) => l.side < 0 && l.type === 'put' && l.ex === target).reduce((a, l) => a + l.n, 0);
      const openPuts = all.filter((l) => l.side < 0 && l.type === 'put').reduce((a, l) => a + l.n, 0);
      const capPuts = nm.putCap === 'target' ? Math.max(0, Math.floor(((nm.target ?? 0) - shares) / 100)) : nm.putCap;
      const sale = !!w.saleDay;
      const perEx = putsOn(nm, target, c.closed);
      if (wPuts && onTarget + wPuts > perEx) res.problems.push(`puts: ${wPuts} suggested with ${onTarget} already on ${md(target)}, the rule is ${perEx} an expiry`);
      if (sPuts && openPuts + sPuts > capPuts) res.problems.push(`puts: ${sPuts} suggested with ${openPuts} open, over the cap of ${capPuts}`);
      const quiet = earn && nm.earn === 'nothing';
      // under: only while the plan is live (after the final time the plan is locked by design)
      if (sale && beforeFinal && !quiet) {
        const wantPuts = Math.max(0, Math.min(perEx - onTarget, capPuts - openPuts));
        if (wPuts < wantPuts) res.problems.push(`under: ${wPuts} puts suggested, the rule allows ${wantPuts}`);
        const Kc = Number(w.plan?.calls?.K);
        if (Kc && !earn) {
          // no fence since 2 Dec 2026: everything bought counts in the call room at once, as the engine sizes it
          const extra = room(S, nm.free ? 0 : shares, [...legs, ...sugg].filter((l) => !(nm.free && l.side > 0 && l.type === 'put')), Kc, target, ivEx, c.day, c.closed, minsLeft, 150, nm.up).n;
          const onEx = [...legs, ...sugg].filter((l) => l.side < 0 && l.type === 'call' && l.ex === target).reduce((a, l) => a + l.n, 0);
          // the at-the-money names: their size (the mood's or the fixed share of the cap), not the whole cap
          const capLeft = nm.cad === 'daily' ? Math.max(0, Number((nm.atm ? w.plan?.calls?.th : null) ?? w.plan?.calls?.cap ?? 0) - onEx) : Infinity;
          const more = Math.min(extra, capLeft);
          if (more >= 2) res.problems.push(`under: room for ${more} more $${kfmt(Kc)} calls on ${md(target)} that were not suggested`);
        }
      }
      // data: the engine's book against IBKR's
      const engShares = Number(w.holds?.shares ?? 0);
      if (Math.abs(engShares - shares) >= 1) res.problems.push(`data: the engine holds ${engShares} shares, IBKR ${shares}`);
      const engSoldPuts = Number(w.holds?.soldPutsOpen ?? 0), rawSoldPuts = openPuts;
      if (engSoldPuts !== rawSoldPuts) res.problems.push(`data: the engine counts ${engSoldPuts} sold puts open, IBKR ${rawSoldPuts}`);
      // stay long (timing only since 2 Dec 2026): a rally card while the book was not short at +1 weekly SD is a problem
      if (nm.stay && w.stay) {
        const sc = (b.views[nm.t]?.toBuy?.cards ?? []).find((x: Row) => x.t === nm.t) as Row | undefined;
        if (sc && sc.kind === 'rally' && !sc.done && !(Number(sc.need) > 0)) res.problems.push('stay: a rally card while the book was not short at +1 weekly SD');
      }
    } catch (e) {
      res.problems.push(`error: ${String((e as Error)?.message ?? e)}`);
    }
    out.push(res);
  }
  return out;
}

// ── Controls (handoff 2026-12-01 §1; Nik 1 Dec 2026): four values a name, changed without a code change ──
// The sheet does no maths: every value, its steps, the words under it, the effect of a change and the history come
// from here. Only an owner of book S (Nik's logins) saves (C2); the cousin's login reads his names, view only.
// A save changes the live To sell at once (since 1 Dec 2026 the board no longer keeps the 3:45 PM plan).
// Amazon and Microsoft can be saved before Sundial covers them (C5); Sundial acts only on the names in BASE.
const ACCT: Record<string, string> = { N: 'Nicolay', S: 'Sunny' };
const FULL: Record<string, string> = { NVDA: 'Nvidia', SPCX: 'SpaceX', SPY: 'S&P 500 ETF', TLT: '20+ Year Treasury Bond ETF', BABA: 'Alibaba', LULU: 'Lululemon', NFLX: 'Netflix', NKE: 'Nike', UBER: 'Uber', AMZN: 'Amazon', MSFT: 'Microsoft' };
const SOON: Name[] = [
  { book: 'S', t: 'AMZN', label: 'AMZN', cad: 'daily', up: 0.20, puts: 2, putCap: 30, earn: 'puts1sd', early: true, drop: true },
  { book: 'S', t: 'MSFT', label: 'MSFT', cad: 'daily', up: 0.20, puts: 2, putCap: 30, earn: 'puts1sd', early: true, drop: true },
];
// Nicolay's names first, then Sunny's (README §1.4); in each, Sundial's own order, then the names not set up
const CTL_ORDER = ['NVDA', 'SPCX', 'SPY', 'TLT', 'BABA', 'LULU', 'NFLX', 'NKE', 'UBER', 'AMZN', 'MSFT'];
type Vals = { safe: number; puts: number; maxp: number | null; target: number | null; exp: number };
interface Opt { v: number | null; s: string; sub?: string }
interface Ctl { k: 'safe' | 'puts' | 'maxp' | 'target' | 'exp'; label: string; why: string; value: number | null; opts: Opt[]; limits: string }
const ampm = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m >= 720 ? 'PM' : 'AM'}`;
const n0 = (x: number) => x.toLocaleString('en-US');
const pl = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const pct = (v: number) => `+${String(+v.toFixed(1))}%`;
const valsOf = (n: Name): Vals => ({
  safe: Math.round(n.up * 1000) / 10, puts: n.puts, exp: n.exp ?? defExp(n),
  maxp: n.putCap === 'target' ? null : n.putCap >= NO_CAP ? null : n.putCap, target: n.putCap === 'target' ? n.target ?? 0 : null,
});
const withVals = (n: Name, v: Vals): Name => ({
  ...n, up: v.safe / 100, puts: v.puts, exp: v.exp,
  ...(n.putCap === 'target' ? { target: v.target ?? n.target } : { putCap: v.maxp == null ? NO_CAP : v.maxp }),
});
const lineOfVals = (n: Name, v: Vals) => [pct(v.safe), pl(v.puts, 'put', 'puts') + (n.putsWeek ? ' a week' : ''),
  n.putCap === 'target' ? `${n0(v.target ?? 0)} shares` : v.maxp == null ? 'no max' : `${v.maxp} max`, pl(v.exp, 'expiry', 'expiries')].join(' · ');
/** The next sale by the slots (slotOf): now when one is free, else when the first held expiry lets go (3:45 PM on its day,
    out of the money), or sooner once bought back. A light read: the open sold legs netted per contract and the price. */
async function nextSale(n: Name, c: Ctx): Promise<{ day: string; mins: number; now: boolean } | null> {
  const [tr, q, exps] = await Promise.all([
    dbPage(`option_trades?book_id=eq.${n.book}&ticker=eq.${n.t}&voided_at=is.null&direction=eq.short&expiry=gte.${c.day}&select=action,option_type,strike,expiry,contracts,trade_date`),
    db(`ticker_quotes_live?ticker=eq.${n.t}&select=spot`), expiries(n.t).catch(() => [] as string[]),
  ]);
  const net = new Map<string, { type: string; K: number; ex: string; n: number; day?: string }>();
  for (const x of tr) {
    const k = `${x.option_type}|${x.strike}|${x.expiry}`, e = net.get(k) ?? { type: x.option_type === 'put' ? 'put' : 'call', K: Number(x.strike), ex: String(x.expiry), n: 0 };
    e.n += (x.action === 'open' ? 1 : -1) * Number(x.contracts);
    if (x.action === 'open' && (!e.day || String(x.trade_date) < e.day)) e.day = String(x.trade_date);   // the first sale (slotOf: sold today?)
    net.set(k, e);
  }
  const today = tr.filter((x) => x.action === 'open' && x.option_type === 'call' && String(x.trade_date) === c.day).map((x) => String(x.expiry));
  const sl = slotOf(n, [...net.values()], today, exps, Number(q[0]?.spot) || 0, c);
  if (sl.mode === 'new') return { day: c.day, mins: c.mins, now: true };
  // a daily name: the row moves on at the open of the trading day before its first expiry (a new expiry joins the end)
  if (n.cad === 'daily' && sl.row?.length) {
    let d = addDays(sl.row[0], -1);
    while (!isWeekday(d) || c.closed.has(d)) d = addDays(d, -1);
    return { day: d, mins: 9 * 60 + 30, now: false };
  }
  const e = sl.held[0];
  return e ? { day: e, mins: (c.early?.get(e) ?? 16 * 60) - 15, now: false } : null;
}
const saleWords = (s: { day: string; mins: number; now: boolean } | null) => (!s ? null : s.now ? 'Now' : `${WD[wd(s.day)]} ${md(s.day)} at ${ampm(s.mins)}, or once it is bought back`);
/** Each control's steps and words for a name. The ranges are the handoff's, widened where a name's own value sits outside. */
function ctlsOf(n: Name, base: Name, v: Vals, window: (exp: number) => string | null): Ctl[] {
  const range = (lo: number, hi: number, st: number) => { const a: number[] = []; for (let x = lo; x <= hi + 1e-9; x += st) a.push(Math.round(x * 10) / 10); return a; };
  const low = base.up < 0.1;   // TLT's test is +6.5%: its own range
  const safeV = low ? range(2, 15, 0.5) : range(10, 30, 1);
  const putMax = Math.max(5, 2 * base.puts);
  const out: Ctl[] = [
    { k: 'safe', label: 'Safe up to', why: 'The whole book must not lose money if the stock rises this much in a week. Lower sells more calls.', value: v.safe,
      opts: safeV.map((x) => ({ v: x, s: pct(x) })), limits: low ? '+2% to +15%, steps of 0.5%' : '+10% to +30%, steps of 1%' },
    { k: 'puts', label: n.putsWeek ? 'Puts a week' : 'Puts per expiry', why: n.putsWeek ? "Puts sold each week, split over its three expiries, the most on Friday's (3, 3 and 4 for 10)." : 'Puts sold on each new expiry.', value: v.puts,
      opts: range(0, putMax, 1).map((x) => ({ v: x, s: String(x) })), limits: `0 to ${putMax}` },
  ];
  if (base.putCap === 'target') out.push({ k: 'target', label: 'Shares wanted', why: 'The shares you want to own. New puts stop once the shares held and the puts open reach it.', value: v.target,
    opts: range(0, 15000, 500).map((x) => ({ v: x, s: n0(x) })), limits: '0 to 15,000, steps of 500' });
  else {
    const free = base.putCap >= NO_CAP, hi = free ? 100 : 60;
    out.push({ k: 'maxp', label: 'Most puts open', why: 'The most shares you can be handed at once.', value: v.maxp,
      opts: [...range(0, hi, 5).map((x) => ({ v: x, s: String(x), sub: x ? `${n0(x * 100)} shares` : 'No puts' })), ...(free ? [{ v: null, s: 'No limit', sub: 'Puts per expiry only' }] : [])],
      limits: free ? '0 to 100, steps of 5, or no limit' : '0 to 60, steps of 5' });
  }
  out.push({ k: 'exp', label: 'Expiries open', why: 'How many expiries carry sales at once. When one closes (bought back or expired), the next sale shows; with all open, more goes on the last one.', value: v.exp,
    opts: range(1, 5, 1).map((x) => ({ v: x, s: String(x), ...(window(x) ? { sub: window(x)! } : {}) })), limits: '1 to 5' });
  // a saved value off the steps (set before a range changed) stays pickable
  for (const c of out) if (!c.opts.some((o) => o.v === c.value)) { c.opts.push({ v: c.value, s: c.value == null ? 'No limit' : c.k === 'safe' ? pct(c.value) : n0(c.value) }); c.opts.sort((a, b) => (a.v ?? Infinity) - (b.v ?? Infinity)); }
  return out;
}
const sOf = (c: Ctl, v: number | null) => c.opts.find((o) => o.v === v)?.s ?? (v == null ? 'No limit' : String(v));

async function controlsRead(who: { books: string[]; editor: boolean; cron: boolean }, c: Ctx, only?: string) {
  const all = [...BASE, ...SOON].filter((n) => (who.cron || who.books.includes(n.book)) && (who.editor || BASE.includes(n)) && (!only || n.t === only));
  const ts = all.map((n) => n.t);
  const [rows, log] = await Promise.all([
    db('sundial_controls?select=ticker,up,puts,put_cap,target,expiries'),
    ts.length ? db(`sundial_control_log?ticker=in.(${ts.join(',')})&order=at.desc,id.asc&limit=300&select=ticker,control,was,now_is,at,by_name`) : Promise.resolve([] as Row[]),
  ]);
  const names = await Promise.all(all.map(async (n0_) => {
    const r = rows.find((x) => x.ticker === n0_.t);
    const setUp = BASE.includes(n0_);
    // the saved values (NAMES has them for Sundial's own names; a name not set up reads its row here)
    const cur = setUp ? NAMES.find((x) => x.t === n0_.t)! : !r ? n0_ : withVals(n0_, {
      safe: Number(r.up) * 100, puts: Number(r.puts), exp: Number(r.expiries), maxp: r.put_cap == null ? null : Number(r.put_cap), target: null,
    });
    const v = valsOf(cur), sale = setUp ? await nextSale(cur, c) : null;
    const window = (_x: number) => null;   // Expiries open is the slot count now: no expiry window under each step
    const history = log.filter((h) => h.ticker === n0_.t).slice(0, 5).map((h) => {
      const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(String(h.at)));
      return { text: `${h.control} ${h.was} → ${h.now_is} · ${md(d)} · ${h.by_name}`, at: String(h.at) };
    });
    return {
      t: n0_.t, name: n0_.label, full: FULL[n0_.t] ?? n0_.label, book: n0_.book, account: ACCT[n0_.book], setUp,
      line: setUp || r ? lineOfVals(n0_, v) : 'Not set up yet', values: v, controls: ctlsOf(cur, n0_, v, window),
      next: saleWords(sale), history,
    };
  }));
  names.sort((a, b) => CTL_ORDER.indexOf(a.t) - CTL_ORDER.indexOf(b.t));
  const groups = ['N', 'S'].map((b) => ({ account: ACCT[b], book: b, names: names.filter((x) => x.book === b) })).filter((g) => g.names.length);
  const afterClose = !c.open || c.mins >= c.closeMins;
  return { build: BUILD, editor: who.editor, note: afterClose ? 'Worked out from the last close.' : null, groups };
}

/** What each changed value would do at the next sale, worked out by the engine itself (today's prices and book). */
async function controlsPreview(t: string, want: Partial<Vals>, c: Ctx) {
  const n = NAMES.find((x) => x.t === t);
  if (!n) return { build: BUILD, t, setUp: false, lines: [] as Row[] };
  const cur = valsOf(n), sale = await nextSale(n, c);
  if (!sale) return { build: BUILD, t, setUp: true, lines: [] };
  const live = sale.now || sale.day === c.day && sale.mins <= c.mins;
  const cs: Ctx = live ? c : { day: sale.day, mins: sale.mins, closed: c.closed, closeMins: c.early?.get(sale.day) ?? 16 * 60, open: true, early: c.early };
  const keys = (['safe', 'puts', 'maxp', 'target', 'exp'] as const).filter((k) => k in want && want[k] !== cur[k]);
  if (!keys.length) return { build: BUILD, t, setUp: true, lines: [] };
  MEMO = new Map();
  try {
    const run = (v: Vals) => work(withVals(n, v), cs);
    // Most puts open and Shares wanted only need the book as it is; the others are worked out again with the change
    const [b, ...ws] = await Promise.all([run(cur), ...keys.map((k) => (k === 'maxp' || k === 'target' ? Promise.resolve(null) : run({ ...cur, [k]: want[k] } as Vals)))]);
    const lines = keys.map((k, i) => {
      const w = ws[i] ?? b, nv = want[k] as number | null, ex = md(String(w.target ?? b.target ?? ''));
      const er = w.earnings ? ` (earnings ${md(String(w.earnings.d))})` : '';
      if (k === 'safe') {
        const lab = `Safe up to ${pct(nv!)}`, bc = Number(b.plan.calls?.n ?? 0), wc = Number(w.plan.calls?.n ?? 0), d = wc - bc;
        if (w.plan.calls?.earnings) return { k, text: `${lab}: no calls on ${ex}${er}` };
        if (!bc && !wc) return { k, text: `${lab}: no calls at the next sale either way` };
        if (d) return { k, text: `${lab}: ${pl(Math.abs(d), 'call', 'calls').replace(/ (calls?)$/, d > 0 ? ' more $1' : ' fewer $1')} at the next sale, ${wc} on ${ex}` };
        const capped = n.cad === 'daily' && Number(w.plan.calls?.room ?? 0) > wc;
        return { k, text: `${lab}: no change, ${pl(wc, 'call', 'calls')} on ${ex}${capped ? ' (the expiry cap)' : ''}` };
      }
      if (k === 'puts') {
        const lab = nv ? `${pl(nv, 'put', 'puts')} ${n.putsWeek ? 'a week' : 'an expiry'}` : 'No puts', bp = Number(b.plan.puts?.n ?? 0), wp = Number(w.plan.puts?.n ?? 0), d = wp - bp;
        const per = putsOn({ ...n, puts: nv ?? 0 }, String(w.target ?? ''), c.closed);
        if (w.plan.calls?.earnings && n.earn === 'nothing') return { k, text: `${lab}: no puts on ${ex}${er}` };
        if (d) return { k, text: `${lab}: ${pl(Math.abs(d), 'put', 'puts').replace(/ (puts?)$/, d > 0 ? ' more $1' : ' fewer $1')} on ${ex}` };
        return { k, text: `${lab}: still ${wp} on ${ex}${wp < per ? ', the put cap leaves no more room' : ''}` };
      }
      const open = Number(b.holds.soldPutsOpen ?? 0), at = live ? 'open now' : 'open at the next sale';
      if (k === 'maxp') {
        if (nv == null) return { k, text: 'No limit: puts follow Puts per expiry only' };
        const lab = `At most ${nv} puts open`, r = nv - open;
        return { k, text: r > 0 ? `${lab} (${n0(nv * 100)} shares): ${open} ${at}, room for ${r} more` : r === 0 ? `${lab}: ${open} ${at}, no room for new puts` : `${lab}: ${open} ${at}, no new puts until ${-r} close` };
      }
      if (k === 'target') {
        const held = Number(b.holds.shares ?? 0), r = Math.max(0, Math.floor(((nv ?? 0) - held) / 100)) - open, lab = `${n0(nv ?? 0)} shares wanted, ${n0(held)} held`;
        return { k, text: r > 0 ? `${lab}: room for ${pl(r, 'more put', 'more puts')}` : r === 0 ? `${lab}: no room for new puts` : `${lab}: no new puts until ${-r} close` };
      }
      const lab = `${pl(nv!, 'expiry', 'expiries')} open`, ws_ = w.slot as Slot, bs_ = b.slot as Slot, wc = Number(w.plan.calls?.n ?? 0);
      const what = w.plan.calls?.earnings ? `no calls${er}` : `about ${pl(wc, 'call', 'calls')}`;
      if (ws_.mode === 'new') return { k, text: `${lab}: ${bs_.mode === 'new' ? 'the next sale' : 'a new expiry opens'} on ${md(String(ws_.target))}, ${what}` };
      if (ws_.mode === 'add') return { k, text: `${lab}: no new expiry, more goes on ${md(String(ws_.target))}, ${what}` };
      return { k, text: `${lab}: ${ws_.held.length} open, the next sale when one closes` };
    });
    return { build: BUILD, t, setUp: true, next: saleWords(sale), note: !c.open || c.mins >= c.closeMins ? 'Worked out from the last close.' : null, lines };
  } finally { MEMO = null; }
}

/** Save (Nik's logins only): check every value against its steps, store the row, log each change, return the name. */
/** A name's lean (Nik, 21 Dec 2026): how bullish he wants to be on it, from what he reads about it. It sets the top of the
    delta range (collar.ts RANGE): less 0.5%, normal 1%, more 2% of the position lost in a normal down week. Nik's logins
    only; stored on sundial_names (a new ticker gets a row named by its ticker), logged in sundial_control_log. */
async function leanSave(who: { editor: boolean; cron: boolean; uid: string | null }, t: string, lean: string) {
  if (!who.editor) return { status: 403, body: { error: 'View only. Owners change the lean.' } };
  if (!/^[A-Z][A-Z0-9.]{0,9}$/.test(t)) return { status: 400, body: { error: 'no such name' } };
  if (!['less', 'normal', 'more'].includes(lean)) return { status: 400, body: { error: 'lean is less, normal or more' } };
  const cur = (await db(`sundial_names?ticker=eq.${encodeURIComponent(t)}&select=ticker,lean`))[0];
  const was = String(cur?.lean ?? 'normal');
  if (was === lean) return { status: 200, body: { build: BUILD, t, lean, saved: 0 } };
  const ok = cur
    ? await send('PATCH', `sundial_names?ticker=eq.${encodeURIComponent(t)}`, { lean, lean_at: new Date().toISOString(), lean_by: who.uid })
    : await send('POST', 'sundial_names', [{ ticker: t, name: t, lean, lean_at: new Date().toISOString(), lean_by: who.uid }]);
  if (!ok) return { status: 500, body: { error: 'the save did not go through' } };
  await send('POST', 'sundial_control_log', [{ ticker: t, book_id: 'S', control: 'Lean', was, now_is: lean, by_user: who.uid, by_name: who.cron ? 'Scheduler' : 'Nik' }]);
  return { status: 200, body: { build: BUILD, t, lean, saved: 1 } };
}

async function controlsSave(who: { books: string[]; editor: boolean; cron: boolean; uid: string | null }, t: string, want: Partial<Vals>, c: Ctx) {
  if (!who.editor) return { status: 403, body: { error: 'View only. Owners change controls.' } };
  const base = [...BASE, ...SOON].find((x) => x.t === t);
  if (!base || (!who.cron && !who.books.includes(base.book))) return { status: 404, body: { error: 'no such name' } };
  const read = await controlsRead({ ...who, books: who.cron ? [base.book] : who.books }, c, t);
  const nb = read.groups.flatMap((g) => g.names).find((x) => x.t === t);
  if (!nb) return { status: 404, body: { error: 'no such name' } };
  const cur = nb.values, next: Vals = { ...cur }, changes: Row[] = [];
  for (const ctl of nb.controls) {
    if (!(ctl.k in want)) continue;
    const raw = (want as Row)[ctl.k], v = raw == null ? null : Number(raw);
    if (!ctl.opts.some((o) => o.v === v)) return { status: 400, body: { error: `${ctl.label}: ${raw} is not one of its steps` } };
    if (v !== (cur as Row)[ctl.k]) { (next as Row)[ctl.k] = v; changes.push({ control: ctl.label, was: sOf(ctl, (cur as Row)[ctl.k]), now_is: sOf(ctl, v) }); }
  }
  if (changes.length) {
    const ok = await send('POST', 'sundial_controls?on_conflict=ticker', [{
      ticker: t, book_id: base.book, up: next.safe / 100, puts: next.puts, expiries: next.exp,
      put_cap: base.putCap === 'target' ? null : next.maxp, target: base.putCap === 'target' ? next.target : null,
      updated_at: new Date().toISOString(), updated_by: who.uid,
    }], 'resolution=merge-duplicates,return=minimal');
    if (!ok) return { status: 500, body: { error: 'the save did not go through' } };
    await send('POST', 'sundial_control_log', changes.map((x) => ({ ...x, ticker: t, book_id: base.book, by_user: who.uid, by_name: who.cron ? 'Scheduler' : 'Nik' })));
    await loadControls();
  }
  const fresh = await controlsRead({ ...who, books: who.cron ? [base.book] : who.books }, c, t);
  return { status: 200, body: { build: BUILD, saved: changes.length, name: fresh.groups.flatMap((g) => g.names).find((x) => x.t === t) ?? null } };
}

// ── THE BOOK'S FIVE METRICS (Nik, 15 Dec 2026: "add 5 metrics for Sundial not on the page but add it in the backend":
// Correlation, Max Loss, Put Cost, Calls Sold value, Covered). Backend only: mode 'metrics', nothing on the board.
// His answers the same day:
//   Calls sold   KEPT: premium taken in on calls sold less what was paid to buy them back, since the book's start
//                (BOOKS.start; still-open calls count at their sale price)
//   Put cost     the puts HELD NOW, at what IBKR says they cost; puts ending within 2 weeks are sold-put hedges, left out
//   Covered      two shares: calls kept / put cost, and calls kept / max loss
//   Max loss     the floored part (shares with a put, down to the put's strike, highest strikes first, at IBKR's cost a
//                share) plus the put cost plus what the bought calls cost; shares with no put are NOT in it, they are
//                the separate noFloor line (their value today). Sold calls and puts are not counted.
//   Correlation  as in his own table: each name's average link (daily closes, the last year, from Theta) to the other
//                names held, its closest and most different name, and for the book the average link and how many real
//                bets it acts like (n / (1 + (n - 1) x average); by size: 1 / w'Rw with w = what each name holds).
// Positions are IBKR's (account_positions_daily, each account's latest report), so they are as of last night.
// FIVE MORE (Nik, 15 Dec 2026: "how much the stock has lost or how much the put has gained and how much it can gain
// further and how much the stock can lose further before put takes over"; he picked 1, 2, 3, 4 and 6 of seven):
//   gain      so far: shares (IBKR price less IBKR cost a share), puts held (worth now less cost), bought calls (same)
//   room      how far the price can fall before the floor starts: to the highest strike that covers shares; usd = what
//             the floored shares lose on the way down to their own strikes (0 once under the strike)
//   drop10    the price 10% lower at once, nothing else changed: shares, puts held and bought calls repriced
//             (Black-Scholes, each leg's own IV backed out of IBKR's mark), and the net. Sold legs left out, as above.
//   floor     each put rung (highest strike first), how many shares it covers, when it ends and the days left;
//             firstEnd = the first rung that covers shares to run out
const HEDGE_DAYS = 14, DROP = 0.1, SOON_DAYS = 90;
/* ⚠ THE INDEX HEDGE (20 Dec 2026): a short in QQQ, SPY or IWM is the hedge, never a holding. It comes back apart from
   the rows (hedge), so no card, bet, floor, max loss or share of the book ever counts it. Its trades live in
   hedge_trades (ibkr-flex-sync), never in share_lots / share_sells. */
const HEDGE_TICKERS = new Set(['QQQ', 'SPY', 'IWM']);
// 21 Dec 2026 (Nik: the QQQ calls go "with the hedge only"): an option on QQQ is the hedge's too (HEDGE_OPT, collar.ts)
const isHedgeRow = (r: Row) => (r.asset_category === 'STK' && Number(r.position) < 0 && HEDGE_TICKERS.has(String(r.symbol || r.underlying).toUpperCase()))
  || (r.asset_category === 'OPT' && HEDGE_OPT.has(String(r.underlying || '').toUpperCase().trim()));
async function bookPositions(b: string): Promise<{ asOf: string | null; rows: Row[]; hedge: Row[] }> {
  const top = await db(`account_positions_daily?book_id=eq.${b}&order=report_date.desc&limit=1&select=report_date`);
  if (!top.length) return { asOf: null, rows: [], hedge: [] };
  const from = addDays(String(top[0].report_date), -7);
  const all = await dbPage(`account_positions_daily?book_id=eq.${b}&report_date=gte.${from}&order=report_date.desc,conid.asc&select=account_id,report_date,symbol,underlying,asset_category,put_call,strike,expiry,position,mark_price,cost_basis_money,multiplier`);
  const last = new Map<string, string>();
  for (const r of all) if (!last.has(r.account_id) || String(r.report_date) > last.get(r.account_id)!) last.set(r.account_id, String(r.report_date));
  const rows = all.filter((r) => String(r.report_date) === last.get(r.account_id));
  return { asOf: String(top[0].report_date), rows: rows.filter((r) => !isHedgeRow(r)), hedge: rows.filter(isHedgeRow) };
}
async function callsKept(b: string): Promise<Map<string, { sold: number; back: number }>> {
  const rows = await dbPage(`option_trades?book_id=eq.${b}&option_type=eq.call&direction=eq.short&voided_at=is.null&trade_date=gte.${BOOKS[b].start}&order=id.asc&select=ticker,action,contracts,premium`);
  const out = new Map<string, { sold: number; back: number }>();
  for (const r of rows) {
    const t = String(r.ticker), v = out.get(t) ?? { sold: 0, back: 0 }, usd = Number(r.premium) * Number(r.contracts) * 100;
    if (r.action === 'open') v.sold += usd; else v.back += usd;
    out.set(t, v);
  }
  return out;
}
const share = (a: number, b: number) => (b > 0 ? Math.round(a / b * 1000) / 1000 : null);
/** Daily returns by date from Theta's closes for the last year (SpaceX from its listing, 12 Jun 2026). */
async function returnsOf(t: string, day: string): Promise<Map<string, number>> {
  const from = t === 'SPCX' ? '2026-06-12' : addDays(day, -366);
  const m = await eodOf(t, from, addDays(day, -1));
  const ds = [...m.keys()].sort(), out = new Map<string, number>();
  for (let i = 1; i < ds.length; i++) out.set(ds[i], m.get(ds[i])! / m.get(ds[i - 1])! - 1);
  return out;
}
// Recent days weigh more, as on the page (collar.ts LINK_HALF, 20 Dec 2026): a day 63 sessions back counts half.
function link(a: Map<string, number>, b: Map<string, number>): number | null {
  const xs: number[] = [], ys: number[] = [];
  for (const [d, x] of [...a].sort((p, q) => (p[0] < q[0] ? -1 : 1))) { const y = b.get(d); if (y != null) { xs.push(x); ys.push(y); } }
  if (xs.length < 60) return null;
  const n = xs.length, w = xs.map((_, i) => 0.5 ** ((n - 1 - i) / 63)), W = w.reduce((s, v) => s + v, 0);
  const mx = xs.reduce((s, v, i) => s + w[i] * v, 0) / W, my_ = ys.reduce((s, v, i) => s + w[i] * v, 0) / W;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += w[i] * (xs[i] - mx) * (ys[i] - my_); sxx += w[i] * (xs[i] - mx) ** 2; syy += w[i] * (ys[i] - my_) ** 2; }
  return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null;
}
async function metrics(books: string[], c: Ctx) {
  const parts = await Promise.all(books.map(async (b) => ({ b, pos: await bookPositions(b), kept: await callsKept(b) })));
  const hedgeEnd = addDays(c.day, HEDGE_DAYS);
  const dayGap = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000);
  // the price: IBKR's share mark; a name held only as options takes Theta's close on the report day
  const priceOf = async (v: Row): Promise<number> => {
    if (v.price > 0) return v.price;
    const legs = [...v.puts, ...v.callLegs];
    if (!legs.length) return 0;
    const asOf = legs.map((l: Row) => l.asOf).sort().pop()!, m = await eodOf(v.t, addDays(asOf, -10), asOf);
    const ds = [...m.keys()].sort();
    return ds.length ? m.get(ds[ds.length - 1])! : 0;
  };
  // one leg's change in dollars if the price falls DROP at once: its own IV backed out of IBKR's mark, the same IV after;
  // a leg trading at its intrinsic value (no IV to find) moves by the change in intrinsic value
  const legMove = (l: Row, S: number, put: boolean) => {
    if (!(S > 0)) return 0;
    const T = yrs(l.asOf, l.ex, c.closed), iv = ivFrom(l.mark, S, l.K, T, put), S2 = S * (1 - DROP);
    const intr = (x: number) => Math.max(0, put ? l.K - x : x - l.K);
    const after = iv == null ? Math.max(0, l.mark + intr(S2) - intr(S)) : bs(S2, l.K, T, iv, put);
    return (after - l.mark) * l.n * l.mult;
  };
  // one book, or Together (every book the caller owns, the same ticker added up)
  const build = (ps: typeof parts) => {
    const by = new Map<string, Row>();
    const nm = (t: string) => { let v = by.get(t); if (!v) { v = { t, shares: 0, cost: 0, price: 0, puts: [] as Row[], callLegs: [] as Row[], callCost: 0, callValue: 0, sold: 0, back: 0 }; by.set(t, v); } return v; };
    for (const p of ps) {
      for (const r of p.pos.rows) {
        const t = String(r.underlying || r.symbol), q = Number(r.position), cost = Number(r.cost_basis_money) || 0, mark = Number(r.mark_price) || 0, mult = Number(r.multiplier) || 100;
        if (r.asset_category === 'STK') { const v = nm(t); v.shares += q; v.cost += cost; if (mark > 0) v.price = mark; continue; }
        if (r.asset_category !== 'OPT' || q <= 0) continue;   // sold legs are not counted
        const v = nm(t);
        const leg = { K: Number(r.strike), ex: String(r.expiry), n: q, cost, mark, mult, asOf: String(r.report_date), book: p.b };
        if (r.put_call === 'P') { if (leg.ex > hedgeEnd) v.puts.push(leg); }
        else if (r.put_call === 'C') { v.callCost += cost; v.callValue += mark * q * mult; v.callLegs.push(leg); }
      }
      for (const [t, k] of p.kept) { const v = nm(t); v.sold += k.sold; v.back += k.back; }
    }
    return [...by.values()];
  };
  const finish = async (names: Row[]) => {
    const out: Row[] = [];
    for (const v of names) {
      const shares = Math.max(v.shares, 0), cps = shares > 0 ? v.cost / shares : 0;
      if (!shares && !v.puts.length && !v.callCost && !v.sold) continue;
      const S = await priceOf(v);
      let rem = shares, floorLoss = 0;
      const rungs: Row[] = [];
      for (const p of [...v.puts].sort((a, b) => b.K - a.K)) { const k = Math.min(rem, p.n * 100); floorLoss += (cps - p.K) * k; rem -= k; rungs.push({ K: p.K, ex: p.ex, shares: k, days: dayGap(c.day, p.ex) }); }
      const putCost = v.puts.reduce((s: number, p: Row) => s + p.cost, 0), kept = v.sold - v.back;
      const putValue = v.puts.reduce((s: number, p: Row) => s + p.mark * p.n * p.mult, 0);
      const maxLoss = floorLoss + putCost + v.callCost, noFloor = rem * S;
      const cover = rungs.filter((g) => g.shares > 0), top = cover.length ? cover[0].K : null;
      const ends = [...cover].sort((a, b) => (a.ex < b.ex ? -1 : 1));
      const d = { shares: -DROP * S * shares, puts: v.puts.reduce((s: number, l: Row) => s + legMove(l, S, true), 0), callsBought: v.callLegs.reduce((s: number, l: Row) => s + legMove(l, S, false), 0) };
      out.push({
        t: v.t, shares, costPerShare: r2(cps), price: S, held: Math.round(shares * S + v.callValue),
        puts: v.puts.map((p: Row) => ({ K: p.K, ex: p.ex, n: p.n, cost: Math.round(p.cost), value: Math.round(p.mark * p.n * p.mult), book: p.book })),
        putCost: Math.round(putCost), callCost: Math.round(v.callCost),
        maxLoss: Math.round(maxLoss), noFloor: Math.round(noFloor),
        calls: { sold: Math.round(v.sold), boughtBack: Math.round(v.back), kept: Math.round(kept) },
        covered: { putCost: share(kept, putCost), maxLoss: share(kept, maxLoss) },
        gain: {
          shares: Math.round((S - cps) * shares), sharesPct: shares > 0 && cps > 0 ? r3(S / cps - 1) : null,
          puts: Math.round(putValue - putCost), putsPct: putCost > 0 ? r3(putValue / putCost - 1) : null,
          callsBought: Math.round(v.callValue - v.callCost),
        },
        room: top == null ? null : {
          to: top, under: S <= top, fall: r2(Math.max(S - top, 0)), fallPct: S > top ? r3(1 - top / S) : 0,
          usd: Math.round(cover.reduce((s: number, g: Row) => s + Math.max(S - g.K, 0) * g.shares, 0)),
        },
        drop10: { shares: Math.round(d.shares), puts: Math.round(d.puts), callsBought: Math.round(d.callsBought), net: Math.round(d.shares + d.puts + d.callsBought) },
        floor: { rungs, firstEnd: ends.length ? { ex: ends[0].ex, days: ends[0].days, shares: ends[0].shares } : null },
      });
    }
    // correlation between the names that hold something (shares or bought calls)
    const live = out.filter((x) => x.held > 0);
    const rets = new Map<string, Map<string, number>>();
    for (let i = 0; i < live.length; i += 4) await Promise.all(live.slice(i, i + 4).map(async (x) => rets.set(x.t, await returnsOf(x.t, c.day))));
    const R = new Map<string, number | null>(), key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) R.set(key(live[i].t, live[j].t), link(rets.get(live[i].t)!, rets.get(live[j].t)!));
    const pairs = [...R.values()].filter((x): x is number => x != null), avg = pairs.length ? pairs.reduce((s, x) => s + x, 0) / pairs.length : null;
    for (const x of live) {
      const ls = live.filter((y) => y.t !== x.t).map((y) => ({ t: y.t, r: R.get(key(x.t, y.t)) })).filter((z): z is { t: string; r: number } => z.r != null).sort((a, b) => b.r - a.r);
      x.corr = ls.length ? { avg: r2(ls.reduce((s, z) => s + z.r, 0) / ls.length), closest: { t: ls[0].t, r: r2(ls[0].r) }, apart: { t: ls[ls.length - 1].t, r: r2(ls[ls.length - 1].r) }, days: rets.get(x.t)!.size } : null;
    }
    const n = live.length, W = live.reduce((s, x) => s + x.held, 0);
    let wRw = 0;
    for (const a of live) for (const b of live) wRw += (a.held / W) * (b.held / W) * (a.t === b.t ? 1 : (R.get(key(a.t, b.t)) ?? avg ?? 0));
    const sum = (f: (x: Row) => number) => Math.round(out.reduce((s, x) => s + f(x), 0));
    const tot = { putCost: sum((x) => x.putCost), callCost: sum((x) => x.callCost), maxLoss: sum((x) => x.maxLoss), noFloor: sum((x) => x.noFloor), callsKept: sum((x) => x.calls.kept) };
    const soon = out.flatMap((x) => x.floor.rungs.filter((g: Row) => g.shares > 0 && g.days <= SOON_DAYS).map((g: Row) => ({ t: x.t, ...g }))).sort((a, b) => a.days - b.days);
    return {
      names: out.sort((a, b) => b.held - a.held),
      total: { ...tot, covered: { putCost: share(tot.callsKept, tot.putCost), maxLoss: share(tot.callsKept, tot.maxLoss) },
        gain: { shares: sum((x) => x.gain.shares), puts: sum((x) => x.gain.puts), callsBought: sum((x) => x.gain.callsBought) },
        room: sum((x) => x.room?.usd ?? 0),
        drop10: { shares: sum((x) => x.drop10.shares), puts: sum((x) => x.drop10.puts), callsBought: sum((x) => x.drop10.callsBought), net: sum((x) => x.drop10.net) },
        floorEndsSoon: soon,
        corr: { avg: avg == null ? null : r2(avg), names: n, bets: avg == null || n < 2 ? null : r2(n / (1 + (n - 1) * avg)), betsBySize: W > 0 && wRw > 0 ? r2(1 / wRw) : null } },
    };
  };
  const res: Row = {};
  for (const p of parts) res[p.b] = { asOf: p.pos.asOf, callsSince: BOOKS[p.b].start, ...await finish(build([p])) };
  if (parts.length > 1) res.T = { asOf: parts.map((p) => p.pos.asOf).sort()[0], callsSince: Object.fromEntries(parts.map((p) => [p.b, BOOKS[p.b].start])), ...await finish(build(parts)) };
  return { build: BUILD, day: c.day, at: new Date().toISOString(), books: res };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const T_IN = Date.now();
  // the calendar and Controls are read while the login is checked (21 Dec 2026, speed); a refused call drops them
  const now = nyNow();
  const calP = Promise.all([calendar(now.day), loadControls()]);
  calP.catch(() => {});
  const who = await caller(req);
  if (!who) return json(401, { error: 'not allowed' });
  const body = await req.json().catch(() => ({})) as Row;
  const mode = String(body.mode ?? 'view');
  // checks only: the scheduler's key may replay the board at another minute of today (`at`, minutes after midnight)
  // (the board, or a dry tick that sends and saves nothing and stops after the expiry-day warning)
  const dry = who.cron && mode === 'tick' && body.dry === true;
  const day = now.day, mins = who.cron && (mode === 'board' || mode === 'board2' || dry) && Number.isFinite(Number(body.at)) ? Number(body.at) : now.mins;
  const [cal] = await calP;
  const ctx: Ctx = { day, mins, ...cal };
  try {
    // Controls (handoff 2026-12-01 §1.6): read every name the login may see, preview a change, save (Nik only)
    if (mode === 'controls') return json(200, await controlsRead(who, ctx));
    if (mode === 'controls_preview') {
      const nb = NAMES.find((x) => x.t === String(body.t ?? ''));
      if (nb && !who.cron && !who.books.includes(nb.book)) return json(401, { error: 'not allowed' });
      return json(200, await controlsPreview(String(body.t ?? ''), (body.values ?? {}) as Partial<Vals>, ctx));
    }
    if (mode === 'controls_save') { const r = await controlsSave(who, String(body.t ?? ''), (body.values ?? {}) as Partial<Vals>, ctx); return json(r.status, r.body); }
    // The board (handoff 2026-12-07): every 10 seconds while on screen; Together by default
    if (mode === 'board2') {
      const acct = ['a', 'b', 'ab'].includes(String(body.account)) ? String(body.account) : 'ab';
      // a test time (the scheduler's key with `at`) builds that board alone: not kept, no rows held from the live one
      if (who.cron && body.at != null) return json(200, { ...await board2(acct, ctx, who.books, who.full), editor: who.editor, cached: false });
      return json(200, await board2Cached(acct, ctx, who, body.fresh === true));
    }
    if (mode === 'settings_save') { const r = await settingsSave(who, body, ctx); return json(r.status, r.body); }
    // Placed and its undo (handoff 2026-12-09 §3.5): the row waits for IBKR on every device
    if (mode === 'placed') { const r = await placedSave(who, body, ctx); return json(r.status, r.body); }
    if (mode === 'board') {
      const acct = ['a', 'b', 'ab'].includes(String(body.account)) ? String(body.account) : 'b';
      const nm = String(body.name ?? 'all');
      const known = NAMES.some((n) => n.t === nm);
      const b = await board(acct, known ? nm : 'all', ctx, who.books, who.cron && known && body.one === true);
      if (who.full) return json(200, b);
      // results only: the month, Working, Expiring today and Banked stay; the orders go (actions: false)
      const strip = (v: Row) => ({ ...v, actions: false, fix: { cards: [] }, floor: { cards: ((v.floor?.cards ?? []) as Row[]).map((x) => ({ ...x, buy: null })) }, toBuy: null, toSell: { total: 0, done: 0, cards: [] }, drop: null, drops: [], close: { total: 0, cards: [] } });
      return json(200, { ...strip(b), views: Object.fromEntries(Object.entries(b.views ?? {}).map(([k, v]) => [k, strip(v as Row)])) });
    }
    if (mode === 'audit') {
      // 10 AM, 12 PM, 2 PM and 4 PM New York (the scheduler calls every hour on weekdays); `force` runs it now.
      if (!who.cron) return json(401, { error: 'the check is the scheduler\'s' });
      const slot = Math.floor(mins / 60);
      if (!body.force && (![10, 12, 14, 16].includes(slot) || mins % 60 > 20 || !isWeekday(day))) return json(200, { build: BUILD, skip: 'not a check time' });
      const results = await audit(ctx);
      const problems = results.reduce((a, r) => a + r.problems.length, 0);
      const slotName = `${slot > 12 ? slot - 12 : slot}${slot >= 12 ? 'pm' : 'am'}`;
      await send('POST', 'sundial_audits?on_conflict=day,slot', [{ day, slot: body.force ? `${slotName}-${mins}` : slotName, build: BUILD, problems, results }], 'resolution=merge-duplicates,return=minimal');
      if (problems && !body.force) {
        const lines = results.filter((r) => r.problems.length).map((r) => `${r.t}: ${r.problems[0]}`);
        await send('POST', 'alert_dispatch?on_conflict=dedup_key', [{ category: 'sundial', dedup_key: `sundial:audit:${day}:${slotName}`, ticker: null, title: `Sundial check: ${problems} to look at`, body: lines.slice(0, 4).join('. '), deep_link: null, book_id: 'S', meta: { user_id: NIK, src: 'sundial-audit' } }], 'resolution=ignore-duplicates,return=minimal');
      }
      return json(200, { build: BUILD, day, slot: slotName, problems, results });
    }
    // The five metrics (15 Dec 2026): backend only, for the books the login owns (Together when it owns them all)
    if (mode === 'metrics') return json(200, await metrics(who.books, ctx));
    // The collar page (handoff 2026-12-16): info only, every owner of a book; Together by default
    if (mode === 'collar') {
      const acct = ['a', 'b', 'ab'].includes(String(body.account)) ? String(body.account) : 'ab';
      const t1 = Date.now(), out = await collar({ db, dbPage, send, eod: eodOf, expiries, quotes, bookPositions }, ctx, who.books, acct, BUILD, who.cron && body.fresh === true);
      return json(200, { ...out, editor: who.editor, ...(who.cron && body.timing === true ? { _ms: { setup: t1 - T_IN, marks: MARKS, total: Date.now() - T_IN } } : {}) });
    }
    if (mode === 'lean_save') { const r = await leanSave(who, String(body.t ?? ''), String(body.lean ?? '')); return json(r.status, r.body); }
    // Forecast and Planner (handoff 2026-12-20): info only, every owner of a book; Together by default
    if (mode === 'forecast') {
      const acct = ['a', 'b', 'ab'].includes(String(body.account)) ? String(body.account) : 'ab';
      return json(200, await forecast({ db, dbPage, send, eod: eodOf, expiries, quotes, bookPositions }, ctx, who.books, acct, BUILD));
    }
    /* the hedge card only (the phone's Every position, 21 Dec 2026): Forecast's hedge block without its bars and days,
       so the app reads a few hundred bytes, not the whole Forecast */
    if (mode === 'hedge') {
      const acct = ['a', 'b', 'ab'].includes(String(body.account)) ? String(body.account) : 'ab';
      const f = await forecast({ db, dbPage, send, eod: eodOf, expiries, quotes, bookPositions }, ctx, who.books, acct, BUILD) as Row;
      if (f.error) return json(200, f);
      const { bars: _b, days: _d, ...h } = (f.hedge ?? {}) as Row;
      return json(200, { build: f.build, at: f.at, day: f.day, acct: f.acct, hedge: f.hedge ? h : null });
    }
    if (mode === 'plan_find') return json(200, await planFind({ db, dbPage, send, eod: eodOf, expiries, quotes, bookPositions }, String(body.q ?? ''), tradingBeforeDay(ctx)));
    if (mode === 'plan') return json(200, await planOne({ db, dbPage, send, eod: eodOf, expiries, quotes, bookPositions }, ctx, String(body.t ?? ''), body.name ? String(body.name) : null));
    if (mode === 'view' || !who.cron) {
      if (!who.full) return json(401, { error: 'not allowed' });   // the full workings carry the orders
      // ⚠ ONE NAME AT A TIME (10 Dec 2026): every name in one call ran out of compute (WORKER_RESOURCE_LIMIT on 7, 9
      // and 10 Dec), so the inspection asks `list: true` (the names only, no workings), then `name` one by one
      const mine = NAMES.filter((x) => who.books.includes(x.book)), nm = String(body.name ?? 'all');
      const names = [];
      for (const n of body.list === true ? [] : mine.filter((x) => nm === 'all' || x.t === nm)) names.push(await work(n, ctx));
      return json(200, { build: BUILD, at: new Date().toISOString(), day, mins, open: cal.open, closesAt: cal.closeMins, covers: mine.map((x) => x.t), names });
    }
    if (mode !== 'tick') return json(400, { error: 'mode: view or tick' });
    const inSession = cal.open && mins >= 9 * 60 + 30 && mins < cal.closeMins;
    if (!inSession) return json(200, { build: BUILD, skip: 'market closed' });
    const done = await db(`sundial_runs?day=eq.${day}&select=book_id,ticker,kind,run_at,level:payload->drop->level,room:payload->room`);
    const dropRun = (t: string) => done.find((r) => r.ticker === t && r.kind === 'drop') ?? null;
    const has = (t: string, kind: string) => done.some((r) => r.ticker === t && r.kind === kind);
    const planDue = mins >= cal.closeMins - 15;
    const out: Row[] = [];
    // ⚠ NO ASSIGNMENT (Nik, 30 Nov 2026, after 10 SpaceX Nov 30 $136 calls were assigned: "Make sure that we dont get
    // assigned in future"; he picked repeating pushes plus an IBKR guard). Sundial cannot trade, so two nets:
    //   1. The guard: at 9:45 AM on an expiry day, one push per name with the order to set once in IBKR for every sold
    //      call expiring today: buy to close at market if the stock is at or above 1% under the strike, after 10 minutes
    //      before the close (3:50 PM; 12:50 PM on a half day). If every push is missed, IBKR still closes them.
    //   2. The warning: from 30 minutes before the close, a call expiring today that is in the money or within 1% of its
    //      strike pushes every 10 minutes ("near", or "in the money" the moment it crosses) and a last call 5 minutes
    //      before the close, until IBKR shows the buy-back (the leg then leaves Close; the sync takes about 5 minutes).
    // Calls covered by shares held over a year are left out (those shares may go, Nik's rule).
    const hhmm = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${m >= 720 ? 'PM' : 'AM'}`;
    const guardNow = mins >= 9 * 60 + 45 && mins < cal.closeMins - 30, warnNow = mins >= cal.closeMins - 30;
    if (guardNow || warnNow) {
      const closeAt = hhmm(cal.closeMins), afterAt = hhmm(cal.closeMins - 10);
      for (const n of NAMES) {
        const tr = await db(`option_trades?book_id=eq.${n.book}&ticker=eq.${n.t}&option_type=eq.call&direction=eq.short&expiry=eq.${day}&voided_at=is.null&select=action,contracts,strike`);
        const openK = new Map<number, number>();
        for (const r of tr) openK.set(Number(r.strike), (openK.get(Number(r.strike)) ?? 0) + (r.action === 'open' ? 1 : -1) * Number(r.contracts));
        const open = [...openK].filter(([, q]) => q > 0).sort((a, b) => a[0] - b[0]);
        if (!open.length) continue;
        const [q, old] = await Promise.all([db(`ticker_quotes_live?ticker=eq.${n.t}&select=spot`),
          db(`share_lots?book_id=eq.${n.book}&ticker=eq.${n.t}&voided_at=is.null&qty_remaining=gt.0&acquired_date=lte.${addDays(day, -365)}&select=qty_remaining`)]);
        const S0 = Number(q[0]?.spot), yearOld = old.reduce((a, r) => a + Number(r.qty_remaining), 0);
        const guarded = open.filter(([, qty]) => yearOld < qty * 100);
        if (guardNow && guarded.length) {
          const lines = guarded.map(([K, qty]) => `Buy to close ${qty} $${kfmt(K)} ${kind(qty, 'call')} at market if ${n.label} is at or above $${(K * 0.99).toFixed(2)} after ${afterAt}`);
          const msg = { key: `sundial:${n.t}:guard:${day}`, title: `${n.label}: set today's guard in IBKR`, body: lines.join('. ') + '.' };
          const sent = dry ? false : await push(msg.key, msg.title, msg.body, n.t);
          out.push({ t: n.t, guard: guarded.length, sent, ...(dry ? msg : {}) });
        }
        if (!warnNow || !(S0 > 0) || !guarded.some(([K]) => S0 >= K * 0.99)) continue;
        const w = await work(n, ctx);
        const last = mins >= cal.closeMins - 5, slot = last ? 'last' : String(Math.floor((mins - (cal.closeMins - 30)) / 10));
        for (const x of (w.close as Row[]).filter((x) => x.warn)) {
          const what = `${x.n} $${kfmt(x.K)} ${kind(x.n, x.type === 'put' ? 'put' : 'call')}`, cost = k1(x.n * x.now * 100), st = x.itm ? 'itm' : 'near';
          const msg = {
            key: `sundial:${n.t}:${st}:${day}:${x.K}:${slot}`,
            title: `${last ? 'Last call · ' : ''}${n.label}: ${what} ${x.itm ? 'in the money' : 'near the strike'}`,
            body: x.itm ? `Buy back before ${closeAt} · about ${cost} · ${n.label} $${w.S}`
              : `${n.label} $${w.S}, ${(100 * (1 - w.S / x.K)).toFixed(1)}% under $${kfmt(x.K)}. Buy back before ${closeAt} if it crosses · about ${cost}`,
          };
          const sent = dry ? false : await push(msg.key, msg.title, msg.body, n.t);
          out.push({ t: n.t, warn: st, K: x.K, slot, sent, ...(dry ? msg : {}) });
        }
      }
    }
    if (SELLS_OFF) return json(200, { build: BUILD, day, mins, sellsOff: true, ...(dry ? { dry: true } : {}), out });
    // ⚠ THE FIX WATCH (Nik, 1 Dec 2026: "the math needs to be precise whatever it takes"): every minute of the session,
    // each name's whole book against its test. A cheap read first (rawBook); a name that loses anything is worked out in
    // full, so the push carries the board's own numbers. One push when it first fails by more than FIX.tol, and again
    // each time the shortfall passes another $10K.
    for (const n of NAMES) {
      try {
        const rb = await rawBook(n, ctx);
        if (!rb) continue;
        const t0 = test20(rb.S, rb.shares, rb.legs, day, cal.closed, Math.max(0, cal.closeMins - mins), n.up);
        if (t0.worst >= 0) continue;
        const keyOf = (worst: number) => `sundial:${n.t}:fix:${day}:${Math.floor(-worst / 10000)}`;
        if (!dry && (await db(`alert_dispatch?dedup_key=eq.${encodeURIComponent(keyOf(t0.worst))}&select=id&limit=1`)).length) { out.push({ t: n.t, fix: 'sent' }); continue; }
        const w = await work(n, ctx);
        const f = w.fix as Row | null;
        if (!f) continue;
        const msg = fixMsg(n.label, { ...f, up: n.up });
        const sent = dry ? false : await push(keyOf(f.worst), msg.title, msg.body, n.t);
        out.push({ t: n.t, fix: f.worst, sent, ...(dry ? msg : {}) });
      } catch (e) { out.push({ t: n.t, fixError: String((e as Error)?.message ?? e) }); }
    }
    // ⚠ ROOM TO SELL (Nik, 2 Dec 2026: "The notification needs to come as soon as there's a need or there is a way to sell
    // more"; he picked "Room for 2+ opens"). Every minute of the session, each daily name worked out in full: when the
    // +20% test and the slots fit 2 or more new calls, one push with the sale. Again only once the room has grown by 2
    // more over the lowest it has been since the last push (a sale brings it down), and not within 30 minutes of the last.
    for (const n of NAMES.filter((x) => x.cad === 'daily')) {
      try {
        const w = await work(n, ctx, null, dropRun(n.t)?.run_at ?? null);
        const sell = (w.toSell as Row[]).filter((x) => !x.drop), nC = Number(sell.find((x) => x.kind === 'call')?.n ?? 0);
        const was = (done.find((r) => r.ticker === n.t && r.kind === 'room')?.room ?? null) as Row | null;
        const st = { low: Math.min(Number(was?.low ?? 0), nC), seq: Number(was?.seq ?? 0), at: (was?.at ?? null) as string | null, last: Number(was?.last ?? 0) };
        const quiet = st.at ? Date.now() - Date.parse(st.at) < 30 * 60000 : false;
        const due = nC >= Math.max(2, st.low + 2) && !quiet;
        let sent = false;
        if (due) {
          const legs = sell.map((x) => `Sell ${x.n} $${kfmt(x.K)} ${kind(x.n, x.kind)} · ${md(x.ex)} · +${k1(x.credit)}`);
          const msg = { title: `${n.label}: room to sell ${nC} ${kind(nC, 'call')}`, body: `${legs.join('. ')}. Safe to +${String(+(n.up * 100).toFixed(1))}% with these on.` };
          sent = dry ? false : await push(`sundial:${n.t}:room:${day}:${st.seq + 1}`, msg.title, msg.body, n.t);
          if (dry) out.push({ t: n.t, room: nC, ...msg });
          Object.assign(st, { low: nC, seq: st.seq + 1, at: new Date().toISOString(), last: nC });
        }
        if (!dry && (due || st.low !== Number(was?.low ?? -1))) {
          await send('POST', 'sundial_runs?on_conflict=book_id,ticker,kind,day', [{ book_id: n.book, ticker: n.t, kind: 'room', day, build: BUILD, payload: { room: st } }], 'resolution=merge-duplicates,return=minimal');
        }
        if (!dry) out.push({ t: n.t, room: nC, low: st.low, sent });
      } catch (e) { out.push({ t: n.t, roomError: String((e as Error)?.message ?? e) }); }
    }
    if (dry) return json(200, { build: BUILD, day, mins, dry: true, out });
    for (const n of NAMES) {
      const dr0 = dropRun(n.t), lvl0 = Number(dr0?.level ?? 0);
      const needPlan = planDue && !has(n.t, 'plan'), needDrop = n.drop && (!dr0 || (!!n.dropPuts && lvl0 < 3));
      const needBuy = !!n.stay && !has(n.t, 'buy');
      if (!needPlan && !needDrop && !needBuy) continue;
      if (!needPlan) {
        // The cheap watch first: only work the name out when the live price is past a line
        const [q, cl, iv] = await Promise.all([db(`ticker_quotes_live?ticker=eq.${n.t}&select=spot`), db(`daily_closes?ticker=eq.${n.t}&date=lt.${day}&order=date.desc&limit=70&select=date,close_price`),
          db(`ticker_iv_daily?ticker=eq.${n.t}&atm_iv=gt.0&snapshot_date=lt.${day}&order=snapshot_date.desc&limit=1&select=atm_iv`)]);
        const cs = cl.filter((r) => !cal.closed.has(String(r.date))).map((r) => Number(r.close_price));
        const S = Number(q[0]?.spot), pc = cs[0], v = Number(iv[0]?.atm_iv);
        if (!(S > 0 && pc > 0 && v > 0)) continue;
        const at = dr0 ? pc * (1 - 3 * v / Math.sqrt(252)) : dropLine(pc, v);   // after a 2 SD run, only 3 SD is news
        const ln = stayLines(pc, v), hi = Math.max(...cs.slice(0, STAY.dipLook));
        const buyHit = needBuy && (S >= ln.up || (S <= ln.down && S <= (1 - STAY.dipOff) * hi));
        if (!(needDrop && S <= at) && !buyHit) continue;
      }
      const w = await work(n, ctx, null, dr0?.run_at ?? null);
      if (needBuy && w.stay?.kind) {
        // ⚠ THE FIRST CROSSING OF THE DAY DECIDES. Saved even when it is not a buy moment (the brake, or a rally the book
        // is not short of), so the day is worked out once; a buy moment pushes Nik once. Timing only (Nik, 2 Dec 2026:
        // "I'll control the how many calls I buy or how many shares I add"): no counts, no amount.
        const b = w.stay.buy;
        await send('POST', 'sundial_runs?on_conflict=book_id,ticker,kind,day', [{ book_id: n.book, ticker: n.t, kind: 'buy', day, build: BUILD, payload: w }], 'resolution=merge-duplicates,return=minimal');
        if (b) {
          const why = b.kind === 'rally' ? 'Up 1 daily SD; the book is short if it keeps rising' : 'Down 1 daily SD, 10%+ under the 3-month high';
          await push(`sundial:${n.t}:buy:${day}`, `${n.label} ${b.kind === 'rally' ? 'over' : 'under'} $${kfmt(b.line)}: a good moment to add`, `${why}. Shares or 6-month calls, your size.`, n.t);
        }
        out.push({ t: n.t, buy: !!b, why: w.stay.why });
      }
      if (needDrop && w.drop.fired && w.drop.puts && w.drop.level > lvl0) {
        // the first drop of the day keeps its time (sales since it count off the day's total); a 3 SD follow-up updates it
        await send('POST', 'sundial_runs?on_conflict=book_id,ticker,kind,day', [{ book_id: n.book, ticker: n.t, kind: 'drop', day, build: BUILD, payload: w }], 'resolution=merge-duplicates,return=minimal');
        const p = w.drop.puts;
        await push(`sundial:${n.t}:drop${w.drop.level}:${day}`, `${n.label} under $${kfmt(w.drop.line)}`, p.n > 0 ? `Sell ${p.n} $${kfmt(p.K)} ${kind(p.n, 'put')} · ${md(p.ex)} · +${k1(p.credit)}` : `Puts at the cap of ${w.holds.putCap}`, n.t);
        out.push({ t: n.t, drop: true });
      }
      if (needPlan) {
        await send('POST', 'sundial_runs?on_conflict=book_id,ticker,kind,day', [{ book_id: n.book, ticker: n.t, kind: 'plan', day, build: BUILD, payload: w }], 'resolution=merge-duplicates,return=minimal');
        // no push for the sale (Nik, 1 Dec 2026: "not need to push at a certain time"; the board shows it as soon as
        // it is ready); the early buy-backs, due at 3:45 PM by their rule, still push
        const lines = w.close.map((x: Row) => `Buy back ${x.n} $${kfmt(x.K)} ${kind(x.n, 'call')} · ${md(x.ex)}`);
        if (lines.length) await push(`sundial:${n.t}:plan:${day}`, `${n.label} to buy back`, lines.join('. ') + '.', n.t);
        out.push({ t: n.t, plan: true, lines: lines.length });
      }
    }
    return json(200, { build: BUILD, day, mins, out });
  } catch (e) {
    return json(500, { build: BUILD, error: String((e as Error)?.message ?? e) });
  }
});
