/**
 * What may reach him as a message, in one place (Nik, 30 Dec 2026: "the rules for what makes it to notification"). From the design's
 * notify-rules.js, with the four changes he said yes to after 30 real market days:
 *   1. "You are down" only from 9:45 and at 3%, then 6%: right after the open the options have no good prices yet
 *   2. one company, one message, also when it stands above several strikes
 *   3. "above a call" always comes, once a day for each company, also after three others
 *   4. when only IBKR is silent and the prices are live, the messages about calls still come
 * And after his check for repeats and gaps, the same day ("remove a repeat, add what is missing, not too many"):
 *   less: "close to a call" only when the price came closer, not for a call that was sold that close. "Above a call" for the same company again only
 *         when it was 5% under, at a strike 5% higher, or after a week, and never more than five messages in a day. A company's move the same way again only after a week, or when it is 10%
 *   new:  "ends" 30 minutes before the close, a call that ends today and stands above its strike · "gone" shares that were called away ·
 *         "feed" the prices or the pages stopped, as on 29 December, when only the pages stood still
 * next(now, before) says what to send, what was held back and why, and what to remember. It sends nothing itself.
 */
export type Call = { id: string; px: number; strike: number; ends?: boolean };
export type Step = { id: string; shares: number; price: number; puts?: number };
export type Co = { k: string; n: string; chg: number; share: number; held5: number; rivals: number | null; step: Step | null; calls: Call[]; gone?: { id: string; shares: number; strike: number | null }[] };
export type Hedge = 'on' | 'drifted' | 'put on' | 'close it' | 'not needed';
export type Now = {
  day: string; min: number; market: 'open' | 'closed' | 'holiday';
  /** minutes since IBKR last sent something, since the last live price, and since the bell */
  age: number; pageAge?: number; min0?: number;
  /** minutes since the pages were built, the clock time of the last price or page, and the minute of the close */
  built?: number; lastAt?: string; close?: number;
  /** his change today in %, all accounts together. null: not known this minute */
  total: number | null; qqq: number | null; companies: Co[]; hedge: { state: Hedge | null }; on?: Record<string, boolean>;
};
export type Kind = 'ibkr' | 'feed' | 'ends' | 'gone' | 'step' | 'move' | 'near' | 'above' | 'hedge' | 'all';
export type Msg = { kind: Kind; key: string; t: string; b: string; id?: string; ids?: string[]; d?: number; size?: number };
export type Skip = { kind: Kind; key: string; why: string; t: string; b: string };
export type Mem = { day?: string; sent?: number; last?: number; all?: number; stale?: number; feed?: number; hedge?: Hedge | null; hedgeNew?: boolean; told?: Record<string, number>; near?: Record<string, number>; above?: Record<string, number>; steps?: Record<string, number>; gone?: Record<string, number>; over?: Record<string, { k: number; day: string }>; moved?: Record<string, { up: boolean; day: string }>; ends?: string; close?: Record<string, string> };

export const RULES = { move: 5, moveStay: 5, moveShare: 1, near: 10, nearAgain: 12, aboveAgain: 2, back: 5, higher: 1.05, roof: 5, week: 7, moveBig: 10, last: 30, feed: 10, pages: 16, all: -3, allAgain: -6, allFrom: 585, stale: 30, fresh: 15, max: 3, kept: 1, gap: 10, from: 420, to: 1260 };
/** Who goes first when several come at once. The first six may use the place that is kept for them. */
const ORDER: Kind[] = ['ends', 'gone', 'above', 'step', 'hedge', 'all', 'near', 'move'], TOP = new Set<Kind>(['ends', 'gone', 'above']), KEPT = new Set<Kind>(['ends', 'gone', 'above', 'step', 'hedge', 'all']);
export const pc = (v: number) => `${Math.abs(v).toFixed(1)}%`;
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const names = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const way = (v: number) => (v < 0 ? 'down' : 'up');
const HEDGE: Partial<Record<Hedge, string>> = { drifted: 'Your companies moved, so it drifted.', 'put on': 'The rule asks for one.', 'close it': 'The rule no longer asks for it.' };
const rivals = (v: number | null) => (v == null ? '' : Math.abs(v) < 1 ? 'Its rivals barely moved.' : `Its rivals are ${way(v)} ${pc(v)}.`);

export function next(now: Now, before: Mem, R = RULES): { send: Msg[]; skip: Skip[]; mem: Mem } {
  const m = structuredClone(before ?? {}) as Mem, send: Msg[] = [], skip: Skip[] = [], on = now.on ?? {};
  m.near ??= {}; m.above ??= {}; m.steps ??= {}; m.gone ??= {}; m.over ??= {}; m.moved ??= {}; m.close ??= {};
  if (m.day !== now.day) { m.day = now.day; m.sent = 0; m.told = {}; m.all = 0; m.last = -999; }
  const near = m.near, above = m.above, steps = m.steps, gone = m.gone, over = m.over, moved = m.moved, close = m.close, told = (m.told ??= {});
  const no = (w: Msg, why: string) => { skip.push({ kind: w.kind, key: w.key, why, t: w.t, b: w.b }); };

  // IBKR stopped: does not count, once until it is back
  if (now.market === 'open') {
    if (now.age >= R.stale) { if (!m.stale) { m.stale = 1; const w: Msg = { kind: 'ibkr', key: '', t: 'IBKR stopped updating', b: '' }; if (on.ibkr === false) no(w, 'switched off'); else send.push(w); } }
    else if (now.age < R.fresh) m.stale = 0;
  }
  // Sunny itself stopped: no new prices, or the pages stand still
  if (now.market === 'open' && now.min0 != null) {
    const px = now.pageAge ?? 0, pg = now.built ?? 0;
    if (px >= R.feed || pg >= R.pages) { if (!m.feed) { m.feed = 1; const w: Msg = { kind: 'feed', key: '', t: 'Sunny stopped updating', b: now.lastAt ? `The last ${px >= R.feed ? 'prices' : 'pages'} are from ${now.lastAt}.` : '' }; if (on.ibkr === false) no(w, 'switched off'); else send.push(w); } }
    else if (px < R.feed / 2 && pg < R.pages / 2 + 1) m.feed = 0;
  }
  // on old numbers nothing else is said, but for the calls when the prices themselves are live
  const old = now.age > R.fresh, live = (now.pageAge ?? 999) <= R.fresh && (now.min0 ?? 0) >= 15;
  if (now.market !== 'open' || (now.pageAge ?? 0) > R.fresh || (old && !live)) return { send, skip, mem: m };

  let want: Msg[] = []; const last: Co[] = [];
  for (const c of now.companies) {
    if (c.step && !steps[c.step.id]) { const s = c.step; want.push({ kind: 'step', key: c.k, id: s.id, t: `${c.n} reached a step`, b: `${s.shares.toLocaleString('en-US')} shares at $${s.price}${s.puts ? `, and ${s.puts} ${s.puts === 1 ? 'put' : 'puts'}.` : '.'}` }); }
    for (const g of c.gone ?? []) if (!gone[g.id]) want.push({ kind: 'gone', key: c.k, id: g.id, t: `Your ${c.n} shares were called away`, b: `${g.shares.toLocaleString('en-US')} shares${g.strike == null ? '' : ` at $${g.strike}`}.` });
    const low = c.calls.length ? Math.min(...c.calls.map((q) => q.strike)) : 0;
    const far = low ? (low / c.calls[0].px - 1) * 100 : 999; if (far > R.back) delete over[c.k]; if (far > R.nearAgain) delete close[c.k];
    for (const q of c.calls) {
      const d = (q.strike / q.px - 1) * 100;
      if (q.ends && d <= 0 && !last.includes(c)) last.push(c);
      // the first look at a call: where it was sold is no news
      if (!(q.id in near)) { near[q.id] = d <= R.nearAgain ? 1 : 0; above[q.id] = d <= 0 ? 1 : 0; continue; }
      if (d <= 0) { near[q.id] = 1; if (!above[q.id]) { const w: Msg = { kind: 'above', key: c.k, id: q.id, d, size: q.strike, t: `${c.n} went above a call you sold`, b: 'Your shares can be called away.' }, o = over[c.k]; if (o && q.strike < o.k * R.higher && days(o.day, now.day) < R.week) { no(w, 'you were told about this company'); above[q.id] = 1; } else want.push(w); } continue; }
      if (d > R.aboveAgain) above[q.id] = 0;
      if (d <= R.near) { if (!near[q.id]) { const w: Msg = { kind: 'near', key: c.k, id: q.id, d, t: `${c.n} is close to a call you sold`, b: `It is ${Math.max(1, Math.round(d))}% under the strike.` }; if (over[c.k] || (close[c.k] && close[c.k] !== now.day && days(close[c.k], now.day) < R.week)) { no(w, 'you were told about this company'); near[q.id] = 1; } else want.push(w); } } else if (d > R.nearAgain) near[q.id] = 0;
    }
    if (Math.abs(c.chg) >= R.move) {
      const w: Msg = { kind: 'move', key: c.k, size: Math.abs(c.chg), t: `${c.n} is ${way(c.chg)} ${pc(c.chg)}`, b: rivals(c.rivals) };
      if (c.share < R.moveShare) no(w, 'too small a part of the account'); else if (c.held5 < R.moveStay) no(w, 'not for 5 minutes yet');
      else { const o = moved[c.k]; if (o && o.day !== now.day && o.up === c.chg > 0 && days(o.day, now.day) < R.week && w.size! < R.moveBig) no(w, 'the same move this week'); else want.push(w); }
    }
  }
  // the last half hour of a call: he buys back only then, so it is said then, once, for all of them together
  if (last.length && now.close && now.min >= now.close - R.last && m.ends !== now.day) want.push({ kind: 'ends', key: 'ends', t: last.length === 1 ? `${last[0].n} is above a call that ends today` : `${last.length} companies are above calls that end today`, b: last.length === 1 ? 'Your shares go tonight if it stays there.' : `${names(last.slice(0, 3).map((c) => c.n))}${last.length > 3 ? ' and more' : ''}.` });
  const h = now.hedge.state;
  if (h && h !== m.hedge) { m.hedgeNew = !!HEDGE[h]; m.hedge = h; }
  if (h && m.hedgeNew) want.push({ kind: 'hedge', key: 'hedge', t: 'Look at your hedge', b: HEDGE[h] ?? '' });
  const T = now.total, Q = now.qqq;
  if (T != null && now.min >= R.allFrom && ((T <= R.allAgain && m.all! < 2) || (T <= R.all && m.all! < 1))) want.push({ kind: 'all', key: 'all', t: `You are down ${pc(T)} today`, b: Q == null ? '' : Math.abs(Q) < 0.05 ? 'QQQ is flat.' : `QQQ is ${way(Q)} ${pc(Q)}.` });

  if (old) want = want.filter((w) => { if (w.kind === 'above' || w.kind === 'near' || w.kind === 'ends') return true; no(w, 'the numbers are old'); return false; });
  // one company, one message, however many strikes
  const by: Record<string, Msg> = {};
  want = want.filter((w) => { if (w.kind !== 'above') return true; const o = by[w.key]; if (o) { o.ids!.push(w.id!); o.size = Math.max(o.size!, w.size!); return false; } by[w.key] = w; w.ids = [w.id!]; return true; });
  want.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || (a.d ?? 0) - (b.d ?? 0) || (b.size ?? 0) - (a.size ?? 0));

  for (const w of want) {
    const sw = w.kind === 'above' || w.kind === 'near' || w.kind === 'ends' || w.kind === 'gone' ? 'calls' : w.kind === 'all' ? 'move' : w.kind, isCo = w.key !== 'hedge' && w.key !== 'all' && w.key !== 'ends', top = TOP.has(w.kind);
    const why = on[sw] === false ? 'switched off' : now.min < R.from || now.min >= R.to ? 'night'
      : isCo && (top ? told[w.key] === 2 : told[w.key]) ? 'this company was told today'
      : w.kind === 'move' && m.all ? 'the whole day is down, that was said'
      : !top && m.sent! >= R.max ? 'three today' : w.kind === 'above' && m.sent! >= R.roof ? 'five today'
      : !KEPT.has(w.kind) && m.sent! >= R.max - R.kept ? 'the last place is kept'
      : !top && now.min - m.last! < R.gap ? 'ten minutes between two' : '';
    if (why) { no(w, why); continue; }
    send.push(w); m.sent!++; m.last = now.min; if (isCo) told[w.key] = top ? 2 : 1;
    if (w.kind === 'near') { near[w.id!] = 1; close[w.key] = now.day; } if (w.kind === 'above') { for (const i of w.ids!) above[i] = 1; over[w.key] = { k: Math.max(w.size!, over[w.key]?.k ?? 0), day: now.day }; }
    if (w.kind === 'move') moved[w.key] = { up: now.companies.find((c) => c.k === w.key)!.chg > 0, day: now.day }; if (w.kind === 'ends') m.ends = now.day; if (w.kind === 'gone') gone[w.id!] = 1; if (w.kind === 'step') steps[w.id!] = 1;
    if (w.kind === 'hedge') m.hedgeNew = false; if (w.kind === 'all') m.all = T! <= R.allAgain ? 2 : 1;
  }
  return { send, skip, mem: m };
}
