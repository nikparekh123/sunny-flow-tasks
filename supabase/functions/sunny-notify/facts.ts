/** Turns the rows of the database into what the rules ask for. No reading, no writing: only sums, so it can be tested. */
import type { Call, Co, Hedge, Now, Step } from './rules.ts';

export type Row = { book_id: string; ticker: string; leg: string; strike: number | null; expiry: string | null; qty: number; value: number | null; made: number | null };
export type Quote = { ticker: string; spot: number; day_change_pct: number | null; captured_at: string };
export type Trade = { symbol: string; regular_price: number | null; regular_change_pct: number | null; regular_time: string | null; pre_change_pct?: number | null; ext_time?: string | null };
type PStep = { p: number; q: number; u?: number; st: string; k: number; n: number };
export type Plan = { b: string; steps?: PStep[]; done?: { p: number; k: number }[] };
/** A step's name, the same one while it is partly bought: the account, the company, the strike it aims at and its price. */
const idOf = (b: string, t: string, x: { k: number; p: number }) => `${b}|${t}|${x.k}|${x.p}`;
/** Every step that is ready, by its name. Nothing when the page with the steps did not come. */
export function readyOf(S: Record<string, Plan[]> | null, names: Record<string, string>): Record<string, { t: string; n: string }> | null {
  if (!S) return null; const o: Record<string, { t: string; n: string }> = {}; for (const [t, L] of Object.entries(S)) for (const w of L) for (const x of w.steps ?? []) if (x.st === 'reached') o[idOf(w.b, t, x)] = { t, n: names[t] ?? t }; return o;
}
/** Did IBKR show the trade of this step? Its price then stands with the done ones of that account. */
export const boughtOf = (S: Record<string, Plan[]> | null) => (id: string) => { const [b, t, , p] = id.split('|'); return !!S?.[t]?.some((w) => w.b === b && (w.done ?? []).some((d) => d.p === +p)); };
export type In = {
  at: Date; opens: number; closes: number; market: Now['market'];
  holdings: Row[]; quotes: Quote[]; trades: Trade[]; own: Record<string, number>; synced: Record<string, string | null>;
  /** calls he sold that were called away: from IBKR, the morning after */
  gone?: { book_id: string; day: string; ticker: string; strike: number; expiry: string; qty: number }[];
  /** when the pages were last built */
  built?: string | null;
  names: Record<string, string>; steps: Record<string, Plan[]> | null; hedge: string | null; rivals?: (t: string) => number | null;
  /** since which minute each company stands past 5%, and on which side */
  held: Record<string, [number, number]>;
};
const n = (v: unknown) => Number(v ?? 0);
/** New York's day and minutes since midnight. */
export function ny(d: Date) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short' }).formatToParts(d).map((x) => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute, week: p.weekday as string }; }
const STATE: Record<string, Hedge> = { on: 'on', drift: 'drifted', start: 'put on', close: 'close it' };

export function facts(s: In, move = 5): { now: Now; held: In['held'] } {
  const { day, min } = ny(s.at), T = s.at.getTime(), bell = T - (min - s.opens) * 6e4 - (T % 6e4), min0 = min - s.opens, back = (t: string | null) => (t ? (T - Date.parse(t)) / 6e4 : 999);
  // a price counts only when it is of this session: before the first one of the day the tables still hold yesterday's moves
  const trade = new Map(s.trades.map((r) => [r.symbol.toUpperCase(), r])), px = new Map<string, { px: number; chg: number }>(); let page = 999, newest = '';
  for (const q of s.quotes) {
    const t = q.ticker.toUpperCase(), r = trade.get(t); page = Math.min(page, back(q.captured_at)); if (q.captured_at > newest) newest = q.captured_at;
    if (r?.regular_time && n(r.regular_price) > 0 && r.regular_change_pct != null && Date.parse(r.regular_time) >= bell && back(r.regular_time) < 4) px.set(t, { px: n(r.regular_price), chg: n(r.regular_change_pct) });
    else if (Date.parse(q.captured_at) >= bell && n(q.spot) > 0 && q.day_change_pct != null) px.set(t, { px: n(q.spot), chg: n(q.day_change_pct) });
  }
  const books = [...new Set(s.holdings.map((h) => h.book_id))], money = books.reduce((a, b) => a + n(s.own[b]), 0), known = books.length > 0 && books.every((b) => n(s.own[b]) > 0);
  const by = new Map<string, { v: number; calls: Row[] }>(); let made = 0;
  for (const h of s.holdings) { made += n(h.made); if (h.leg === 'hedge') continue; const c = by.get(h.ticker) ?? { v: 0, calls: [] }; c.v += n(h.value); if (h.leg === 'calls_sold' && n(h.qty) !== 0) c.calls.push(h); by.set(h.ticker, c); }
  const held: In['held'] = {}, companies: Co[] = [];
  for (const [t, c] of by) {
    const p = px.get(t); if (!p) continue;
    if (Math.abs(p.chg) >= move) { const was = s.held[t], side = Math.sign(p.chg); held[t] = was && was[1] === side && was[0] <= min ? was : [min, side]; }
    const calls: Call[] = c.calls.map((h) => ({ id: `${h.book_id}|${t}|${n(h.strike)}|${h.expiry}`, px: p.px, strike: n(h.strike), ends: h.expiry === day }));
    // one message for a company and a day, however many strikes went
    const G = (s.gone ?? []).filter((g) => g.ticker === t), gone = [...new Set(G.map((g) => g.day))].map((d) => { const L = G.filter((g) => g.day === d), K = new Set(L.map((g) => n(g.strike))); return { id: `${t}|${d}`, shares: L.reduce((x, g) => x + Math.abs(n(g.qty)) * 100, 0), strike: K.size === 1 ? n(L[0].strike) : null }; });
    let step: Step | null = null; for (const w of s.steps?.[t] ?? []) { const x = w.steps?.find((q) => q.st === 'reached'); if (x && !step) step = { id: idOf(w.b, t, x), shares: x.q, price: x.p, puts: x.u ?? 0 }; }
    companies.push({ k: t, n: s.names[t] ?? t, chg: p.chg, share: known ? (Math.abs(c.v) / money) * 100 : 0, held5: held[t] ? min - held[t][0] : 0, rivals: held[t] ? s.rivals?.(t) ?? null : null, step, calls, ...(gone.length ? { gone } : {}) });
  }
  // the night does not count: IBKR is late from the bell on, and so is the price
  const built = Math.min(back(s.built ?? null), min0 + 1), late = page >= 10 ? newest : s.built ?? '', w = late ? ny(new Date(late)) : null, lastAt = !w ? undefined : w.day === day ? clock(`${Math.floor(w.min / 60)}:${w.min % 60}`) : new Date(late).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'long' });
  const age = Math.min(Math.max(...books.map((b) => back(s.synced[b] ?? null)), 0), min0 + 1), qr = trade.get('QQQ'), q = qr?.regular_time && Date.parse(qr.regular_time) >= bell ? n(qr.regular_change_pct) : px.get('QQQ')?.chg ?? null;
  return { held, now: { day, min, market: s.market, age, pageAge: Math.min(page, min0 + 1), built, ...(lastAt ? { lastAt } : {}), close: s.closes, min0, total: known ? (made / money) * 100 : null, qqq: q, companies, hedge: { state: s.hedge ? STATE[s.hedge] ?? null : null } } };
}

/** 8:00 AM, without a sound: the futures first, then the most important thing of the day. */
export type Day = { ends: string[]; soon: { n: string; what: string; left: number; on: string }[]; reports: { n: string; t: string | null }[]; events: { t: string; name: string; cat?: string }[]; auctions: { t: string; n: string }[]; early: string | null; shut?: string | null };
export const clock = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
const pct = (v: number) => `${Math.abs(v).toFixed(1)}%`, way = (v: number) => (v < 0 ? 'down' : 'up'), list = (a: string[]) => (a.length === 1 ? a[0] : a.length === 2 ? `${a[0]} and ${a[1]}` : `${a[0]} and ${a.length - 1} more`);
const NAMED: Record<string, string> = { jobs: 'The jobs report', inflation: 'The inflation number', rates: 'The Fed’s decision' };
/** The futures, only while they are fresh. The feed can send a price without its percent (31 Dec 2026): that is no number, never a flat one. */
export const futures = (q: Trade | undefined, now: number): number | null => (q?.regular_time && q.regular_change_pct != null && now - Date.parse(q.regular_time) < 20 * 6e4 ? n(q.regular_change_pct) : null);
/** QQQ's own early trades stand in when the futures stand still (Nik, 31 Dec 2026). */
export const before = (q: Trade | undefined, now: number): number | null => (q?.ext_time && q.pre_change_pct != null && now - Date.parse(q.ext_time) < 20 * 6e4 ? n(q.pre_change_pct) : null);
/** The next day the market would be open: a weekday. */
export const nextDay = (day: string): string => { const d = new Date(`${day}T12:00:00Z`); do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() % 6 === 0); return d.toISOString().slice(0, 10); };
export const shutOn = (day: string, next: string): string => (Date.parse(next) - Date.parse(day) === 864e5 ? 'tomorrow' : `on ${new Date(`${next}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long' })}`);
export function morning(fut: number | null, d: Day, qqq: number | null = null): { t: string; b: string } | null {
  const b = d.ends.length ? `Options on ${list(d.ends)} end today.`
    : d.reports.length ? (d.reports.length > 1 ? `${list(d.reports.map((r) => r.n))} report today.` : `${d.reports[0].n} reports ${d.reports[0].t === 'bmo' ? 'before the open' : d.reports[0].t === 'amc' ? 'after the close' : 'today'}.`)
    : d.events.length ? `${NAMED[d.events[0].cat ?? ''] ?? d.events[0].name} is at ${clock(d.events[0].t)}.`
    : d.soon.length ? `Your ${d.soon[0].n} ${d.soon[0].what} end ${d.soon[0].left === 1 ? 'tomorrow' : `on ${d.soon[0].on}`}.`
    : d.auctions.length ? `The ${d.auctions[0].n} auction is at ${clock(d.auctions[0].t)}.`
    : d.early ? `The market closes early, at ${clock(d.early)}.` : d.shut ? '' : 'Nothing on the calendar today.';
  // the day before a holiday always says so, after whatever else the day has
  const body = [b, d.shut ? `${b.startsWith('The market closes early') ? 'It' : 'The market'} is closed ${d.shut}.` : ''].filter(Boolean).join(' ');
  // without a real number there is no first line, and so no message
  if (fut == null) return qqq == null ? null : { t: `QQQ is ${Math.abs(qqq) < 0.05 ? 'flat' : `${way(qqq)} ${pct(qqq)}`} before the open`, b: body };
  return { t: Math.abs(fut) < 0.05 ? 'Nasdaq futures are flat' : `Nasdaq futures are ${way(fut)} ${pct(fut)}`, b: body };
}
/** 4:05 PM, without a sound: how he ended, then QQQ. */
export function evening(total: number | null, qqq: number | null): { t: string; b: string } | null {
  return total == null ? null : { t: Math.abs(total) < 0.05 ? 'You ended flat' : `You ended ${way(total)} ${pct(total)}`, b: qqq == null ? '' : Math.abs(qqq) < 0.05 ? 'QQQ ended flat.' : `QQQ ${qqq < 0 ? 'fell' : 'rose'} ${pct(qqq)}.` };
}
