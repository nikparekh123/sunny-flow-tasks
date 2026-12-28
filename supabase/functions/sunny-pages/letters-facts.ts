// What a letter may say: every number it uses, worked out only from what was known when it goes out (8:00 AM New York
// for The Morning, 9:00 AM on Saturday for The Weekend). Portfolio numbers are the site's own sums (spanOf in src.ts).
import { add, back, date, dayName, monday, month, next, prev } from './letters-days.ts';
import { booksOf, closedDay, heldBy, nameOf, nyParts, spanOf, sum, type Acct, type Src, type Trade } from './src.ts';
import { betsAgo, realBets } from './stories.ts';

export type Kind = 'morning' | 'weekend';
/** `whole` = held through the whole stretch the letter talks about, so its move was really his. */
export interface Co { t: string; name: string; w: number; group: string; fund: string; rivals: string[]; company: boolean; whole: boolean }
export interface Call { t: string; name: string; strike: number; expiry: string; n: number; away: number }

/** A percent as the site writes it: one decimal from 1% up, two under 1%, a real minus sign. */
export function pct(v: number, plus = true) {
  const a = Math.abs(v), t = a >= 0.995 ? a.toFixed(1) : a < 0.005 ? '0.0' : a.toFixed(2);
  return `${t === '0.0' ? '' : v < 0 ? '−' : plus ? '+' : ''}${t}%`;
}
export const size = (v: number) => pct(Math.abs(v), false);
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
export const word = (n: number) => WORDS[n] ?? n.toLocaleString('en-US');
export const and = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Which big group a company belongs to, from its industry. The order matters: the first match wins. */
const GROUP: [RegExp, string][] = [[/treasury/i, 'Long bonds'], [/index fund/i, 'SPY'], [/^space/i, 'SpaceX'], [/semicond|computer hardware|^ai$/i, 'AI'], [/internet retail|china|consumer|apparel|footwear|discount|auto|beverage|restaurant/i, 'Consumer'],
  [/software|payment|credit services|technology services|it services/i, 'Software'], [/health|drug|biotech/i, 'Health care'], [/energy|oil|uranium/i, 'Energy'], [/financ|bank/i, 'Banks'], [/media|internet|communic|telecom|entertain/i, 'Media and internet'], [/industr|aerospace|mobility/i, 'Industry']];
/** The fund a company is compared with when the companies table has none, by the same industry words. */
const FUND: [RegExp, string][] = [[/semicond|computer hardware/i, 'SMH'], [/software/i, 'IGV'], [/auto/i, 'CARZ'], [/discount|staples|beverage/i, 'XLP'], [/apparel|footwear/i, 'XRT'], [/internet retail|consumer/i, 'XLY'], [/biotech/i, 'XBI'], [/health|drug/i, 'XLV'], [/oil|energy/i, 'XLE'], [/financ|bank/i, 'XLF'], [/telecom/i, 'IYZ'], [/aerospace/i, 'ITA'], [/communic|media|internet/i, 'XLC'], [/industr/i, 'XLI']];
/** What each fund stands for, in words. All of them take "as a whole" or a plural verb that fits both. */
export const AS: Record<string, string> = { SMH: 'chips as a whole', IGV: 'software as a whole', CARZ: 'car makers as a whole', XLP: 'food and household goods as a whole', XRT: 'retail as a whole', XLY: 'consumer companies as a whole', XBI: 'biotech as a whole', XLV: 'health care as a whole', XLE: 'energy as a whole', XLF: 'banks as a whole', IYZ: 'phone companies as a whole', ITA: 'aerospace as a whole', XLC: 'media and internet as a whole', XLI: 'industry as a whole', KWEB: 'China’s internet companies as a whole', IPAY: 'payment companies as a whole', URA: 'uranium as a whole', IYT: 'transport as a whole', QQQ: 'QQQ' };
/** The 11 sectors of the US market, each by its fund. */
export const SECTORS: Record<string, string> = { XLK: 'Technology', XLC: 'Communication', XLY: 'Consumer goods', XLP: 'Everyday goods', XLE: 'Energy', XLF: 'Banks', XLV: 'Health care', XLI: 'Industry', XLB: 'Materials', XLRE: 'Real estate', XLU: 'Utilities' };

const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
function corr(x: number[], y: number[]) {
  if (x.length < 60) return null;
  const a = mean(x), b = mean(y); let xy = 0, xx = 0, yy = 0;
  for (let i = 0; i < x.length; i++) { xy += (x[i] - a) * (y[i] - b); xx += (x[i] - a) ** 2; yy += (y[i] - b) ** 2; }
  return xx > 0 && yy > 0 ? xy / Math.sqrt(xx * yy) : null;
}

export function facts(src: Src, acct: Acct, kind: Kind, day: string) {
  const client = acct === 'N', book = client ? 'portfolio' : 'book', books = booksOf(acct) as string[];
  const last = kind === 'morning' ? prev(day) : prev(add(day, 1));           // the last US session that had closed
  const now = nyParts(src.now), at = kind === 'morning' ? 480 : 540;           // minutes after midnight, New York
  const secs = (iso: string) => { const p = nyParts(iso); return { day: p.day, min: p.min }; };

  // ---- prices: a year of daily closes, each market by its own trading day
  const lines = new Map<string, [string, number][]>();
  const line = (t: string) => {
    let l = lines.get(t); if (l) return l;
    // the site's own rule, so both print the same figure: the source that goes back further, and the last price on the last day
    const a = src.closes[t] ?? [], b = src.world[t] ?? []; l = b.length > a.length ? b : a;
    if (l.length) {
      const m = src.market[t], q = src.tape[t], live = m?.regular_price != null && m.regular_time, px = live ? +m.regular_price : q?.px, on = live ? secs(m.regular_time).day : q?.at ? secs(new Date(q.at * 1000).toISOString()).day : '', z = l.at(-1)![0];
      if (px && on === z) l = [...l.slice(0, -1), [z, px]]; else if (px && on > z && prev(on) === z) l = [...l, [on, px]];
    }
    lines.set(t, l); return l;
  };
  /** The last close on or before a day. */
  const close = (t: string, d: string): [string, number] | null => { const l = line(t); for (let i = l.length - 1; i >= 0; i--) if (l[i][0] <= d) return l[i]; return null; };
  /** The move from the last close on or before `a` to the last on or before `b`, in percent. Null when nothing traded between. */
  const move = (t: string, a: string, b: string) => { const x = close(t, a), y = close(t, b); return x && y && y[0] > x[0] && y[0] > a && x[1] > 0 && a <= add(x[0], 6) ? (y[1] / x[1] - 1) * 100 : null; };
  const dayMove = (t: string, d: string) => { const y = close(t, d); return y?.[0] === d ? move(t, add(d, -1), d) : null; };
  const base = kind === 'weekend' ? prev(monday(last)) : prev(last);
  /** The letter's own stretch: the week for The Weekend; for The Morning yesterday, or last week when today is the week's first day. */
  const first = next(add(monday(day), -1)) === day && kind === 'morning', from = kind === 'weekend' || first ? prev(monday(last)) : base;
  const when = kind === 'weekend' ? 'this week' : first ? 'last week' : add(last, 1) === day ? 'yesterday' : `on ${dayName(last)}`;
  const mv = (t: string) => move(t, from, last);

  // ---- the book on the last close: each company's share of the money in shares
  const rows = src.legDays.filter((l) => l[1] === last && l[3] === 'shares' && books.includes(l[0]) && l[5] > 0);
  const worth = new Map<string, number>();
  if (rows.length) for (const l of rows) worth.set(l[2], (worth.get(l[2]) ?? 0) + l[5]); else for (const h of src.holdings) if (h.leg === 'shares' && books.includes(h.book_id) && h.value > 0) worth.set(h.ticker, (worth.get(h.ticker) ?? 0) + h.value);
  const called = (t: string) => (t === 'TLT' || t === 'SPY' || t === 'QQQ' ? t : nameOf(src, t));
  const total = sum([...worth.values()], (v) => v), day1 = next(from), then = new Set(src.legDays.filter((l) => l[1] === day1 && l[3] === 'shares' && books.includes(l[0]) && l[5] > 0).map((l) => l[2]));
  const pick = (map: [RegExp, string][], words: string[]) => { for (const w of words) for (const [r, v] of map) if (r.test(w)) return v; return null; };
  const cos: Co[] = [...worth].map(([t, v]) => {
    const c = src.companies[t], words = [c?.industry, src.names[t]?.sector, c?.sector, src.facts[t]?.ind].filter(Boolean) as string[], detail = [src.facts[t]?.ind, ...words].filter(Boolean) as string[];
    return { t, name: called(t), w: (v / total) * 100, group: t === 'TLT' ? 'Long bonds' : t === 'SPY' ? 'SPY' : pick(GROUP, words) ?? nameOf(src, t), fund: c?.etf ?? pick(FUND, detail) ?? 'QQQ', rivals: c?.rivals ?? [], company: c?.kind !== 'etf', whole: !then.size || then.has(t) };
  }).sort((a, b) => b.w - a.w);
  /** Every company or fund held in any form (shares, calls, puts; not the hedge) on the last close: the site's own count. */
  const that = src.legDays.filter((l) => l[1] === last && l[3] !== 'hedge' && l[4] !== 0 && books.includes(l[0])).map((l) => l[2]), owned = that.length ? [...new Set(that)] : heldBy(src, acct);
  /** The group of any company, also one held only through options or already sold. */
  const groupOf = (t: string) => cos.find((c) => c.t === t)?.group ?? pick(GROUP, [src.companies[t]?.industry, src.names[t]?.sector, src.companies[t]?.sector, src.facts[t]?.ind].filter(Boolean) as string[]) ?? nameOf(src, t);
  const names = new Map<string, Co[]>(); for (const c of cos) names.set(c.group, [...(names.get(c.group) ?? []), c]);
  const groups = [...names].map(([name, a]) => { const has = a.filter((c) => c.whole && mv(c.t) != null), w = sum(a, (c) => c.w); return { name, w, cos: a, move: has.length ? sum(has, (c) => c.w * mv(c.t)!) / sum(has, (c) => c.w) : null }; }).sort((a, b) => b.w - a.w);

  // ---- the account: the site's own sums, up to the last day the books have
  const done = closedDay(src, last) || src.sd[acct].collar.sess === last ? last : prev(last);
  const you = (a: string, b = done) => { const s = b >= a ? spanOf(src, acct, a, b) : null; return s?.pct != null ? s : null; };

  // ---- calls sold and the hedge, as they stood when the letter went out
  const cut = kind === 'morning' ? day : add(last, 1), key = (t: string, k: number, e: string) => `${t}|${k}|${e}`;
  const open = new Map<string, number>();
  for (const h of src.holdings) if (h.leg === 'calls_sold' && books.includes(h.book_id)) { const k = key(h.ticker, h.strike!, h.expiry!); open.set(k, (open.get(k) ?? 0) + Math.abs(h.qty)); }
  for (const t of src.trades) if (t.leg === 'calls_sold' && t.day >= cut && books.includes(t.book_id)) { const k = key(t.ticker, t.strike!, t.expiry!); open.set(k, (open.get(k) ?? 0) + (t.opens ? -t.qty : t.qty)); }
  const calls: Call[] = [...open].filter(([k, n]) => n > 0 && k.split('|')[2] >= cut).flatMap(([k, n]) => { const [t, s, expiry] = k.split('|'), p = close(t, last); return p ? [{ t, name: called(t), strike: +s, expiry, n, away: (+s / p[1] - 1) * 100 }] : []; }).sort((a, b) => a.away - b.away);
  const h = (src.hedge ?? []).find((x) => books.includes(x.book_id) && x.started_on <= last && (!x.ended_on || x.ended_on >= day) && (x.planned_end ? x.planned_end >= day : src.holdings.some((y) => y.book_id === x.book_id && y.leg === 'hedge' && y.kind === 'share' && y.qty < 0))) ?? null;   // no end date: on while he still holds the short
  const hedge = h && { from: h.started_on as string, end: (h.planned_end ?? null) as string | null };

  // ---- how companies moved with oil, the 10-year rate and Hong Kong over the past year (daily, same day)
  const steps = (t: string, points = false) => { const m = new Map<string, number>(), l = line(t).filter(([d]) => d <= last); for (let i = Math.max(1, l.length - 250); i < l.length; i++) m.set(l[i][0], points ? l[i][1] - l[i - 1][1] : l[i][1] / l[i - 1][1] - 1); return m; };
  const kept = new Map<string, Map<string, number>>(), stepOf = (t: string, p = false) => { let m = kept.get(t); if (!m) { m = steps(t, p); kept.set(t, m); } return m; };
  const link = (t: string, to: string) => { const a = stepOf(t), b = stepOf(to, to === '^TNX'), x: number[] = [], y: number[] = []; for (const [d, v] of a) { const w = b.get(d); if (w != null) { x.push(v); y.push(w); } } return x.length < 60 ? null : corr(x.slice(-126), y.slice(-126)); };   // half a year of days, as on Home

  // ---- the world overnight: Asia's session of the letter's own day, Europe as it stood at 8:00 (from the day's line)
  const live = (t: string): number | null => {
    const q = src.tape[t]; if (!q?.dayT || !q.prev || q.day.length < 2) return null;
    const a = secs(new Date(q.dayT[0] * 1000).toISOString()), z = secs(new Date(q.dayT[1] * 1000).toISOString());
    if (z.day !== day || (a.day === day && a.min >= at)) return null;
    const start = a.day === day ? a.min : a.min - 1440, i = Math.min(q.day.length - 1, Math.floor(((at - start) / Math.max(1, z.min - start)) * (q.day.length - 1)));
    return i < 0 ? null : (q.day[i] / q.prev - 1) * 100;
  };
  const asia = (t: string) => dayMove(t, day);
  /** A company's move before the open, when the market feed was read on the letter's own morning. */
  const pre = (t: string): number | null => { const m = src.market[t]; if (kind !== 'morning' || m?.pre_change_pct == null || !m.captured_at) return null; const c = secs(m.captured_at); return c.day === day && c.min < 570 ? Number(m.pre_change_pct) : null; };

  // ---- the economy, without numbers that had not come out yet
  const macro = src.macro.filter((m) => !m.hol && !m.early) as { d: string; t: string | null; name: string; cat: string; imp: number }[];
  /** The day a monthly number came out: the calendar's own date when it has one, else its usual delay. */
  const CARD: Record<string, string> = { UMCSENT: 'consumer_sentiment', ICSA: 'jobless_claims', SAHMREALTIME: 'sahm' };
  const outOn = (id: string, d: string) => {
    const e = src.econ.find((x) => x.id === CARD[id]); if (e?.last === d) return nyParts(e.landed).day;
    const label = id.startsWith('CPI') || id.startsWith('CUUR') ? 'CPI' : /UNRATE|PAYEMS|SAHM/.test(id) ? 'Jobs report' : '', hit = label && macro.find((m) => m.name === `${label} (${month(d)} ${d.slice(0, 4)})`);
    if (hit) return hit.d;
    const m = Number(d.slice(5, 7)), after = (n: number, dd: number) => { const x = new Date(Date.UTC(+d.slice(0, 4), m - 1 + n, dd, 12)); return x.toISOString().slice(0, 10); };
    return label === 'CPI' ? after(1, 15) : label ? after(1, 9) : id === 'ICSA' ? add(d, 5) : id === 'UMCSENT' ? after(1, 24) : id === 'GASREGW' ? add(d, 1) : add(d, 1);
  };
  const fred = (id: string) => (src.fred[id] ?? []).filter(([d]) => { const o = outOn(id, d); return o < day || (o === day && kind === 'weekend'); });
  /** Each month's rise on a year earlier, in percent, newest last. A month the government skipped is left out. */
  const yearly = (id: string) => { const l = fred(id), by = new Map(l); return l.flatMap(([d, v]): [string, number][] => { const b = by.get(`${+d.slice(0, 4) - 1}${d.slice(4)}`); return b ? [[d, (v / b - 1) * 100]] : []; }); };
  /** How many readings in a row a line has gone the same way: +2 is two rises, −3 three falls. */
  const run = (l: [string, number][]) => { let n = 0; for (let i = l.length - 1; i > 0; i--) { const s = Math.sign(l[i][1] - l[i - 1][1]); if (!s || (n && Math.sign(n) !== s)) break; n += s; } return n; };
  const card = (id: string) => { const e = src.econ.find((x) => x.id === id); return e && e.landed.slice(0, 10) <= day ? { v: e.card.value as string, pts: (e.card.chart?.points ?? []).map((p: any) => parseFloat(String(p.value).replace(/[^\d.−-]/g, '').replace('−', '-'))) as number[] } : null; };
  const rate = close('^TNX', last)?.[1] ?? null, rateAgo = close('^TNX', add(last, -30))?.[1] ?? null;

  const events = (a: string, b: string) => macro.filter((m) => m.d >= a && m.d <= b);
  /** Reports of held companies between two days. The calendar sometimes lists one twice; the first date wins. */
  const reports = (a: string, b: string) => { const seen = new Set<string>(); return src.earnings.filter((e) => e.d >= a && e.d <= b && owned.includes(e.t) && !seen.has(e.t) && seen.add(e.t)); };
  const trades = (a: string, b: string): Trade[] => src.trades.filter((t) => t.day >= a && t.day <= b && books.includes(t.book_id));
  const co = (t: string) => cos.find((c) => c.t === t) ?? null;
  /** A held company, also one held only through options: that one has no part of the money in shares. */
  const any = (t: string): Co => co(t) ?? { t, name: called(t), w: 0, group: groupOf(t), fund: src.companies[t]?.etf ?? 'QQQ', rivals: src.companies[t]?.rivals ?? [], company: src.companies[t]?.kind !== 'etf', whole: true };
  /** "today", "tomorrow", "on Tuesday", or "on January 13" when it is further off. */
  const on = (d: string) => (d === day && kind === 'morning' ? 'today' : d === add(day, 1) && kind === 'morning' ? 'tomorrow' : d <= add(monday(add(day, kind === 'weekend' ? 2 : 0)), 6) ? `on ${dayName(d)}` : `on ${date(d)}`);

  return { src, acct, client, book, kind, day, last, done, from, first, when, cos, owned, groups, groupOf, called, line, you, calls, hedge, close, move, dayMove, mv, link, bets: { now: () => realBets(src, acct, last), ago: () => betsAgo(src, acct, last) }, live, asia, pre, fred, yearly, run, card, rate, rateAgo, events, reports, trades, co, any, on };
}
export type Facts = ReturnType<typeof facts>;
