/**
 * Activity: the trades IBKR sent us, nothing else. Trades of one account within 10 minutes are one group, a group has one
 * line per company, and pieces of the same order (same contract, same side) are one trade.
 * It also lists what a message at the top right may say today (`notes`); the site decides if and when it is shown. `seen` is
 * the last time each kind was true, for the Notifications page.
 */
import { booksOf, nameOf, nyParts, sum, type Acct, type Build, type Src, type Trade } from './src.ts';
import { hedge, positions } from './forecast-sums.ts';

type Book = 'S' | 'N';
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const n0 = (n: number) => Math.round(n).toLocaleString('en-US');
const usd = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const price = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** "Jan 2028" for the usual end date (the third Friday, or its Thursday when that Friday is a holiday), "Dec 11" for a weekly one. */
function ends(d: string, year: string) {
  const day = +d.slice(8), m = MO[+d.slice(5, 7) - 1], w = new Date(`${d}T12:00:00Z`).getUTCDay();
  if ((w === 5 && day > 14 && day < 22) || (w === 4 && day > 13 && day < 21)) return `${m} ${d.slice(0, 4)}`;
  return `${m} ${day}${d.startsWith(year) ? '' : ` \u2019${d.slice(2, 4)}`}`;
}

/** What was done, in plain words. Shares come with the price they traded at (the average when an order came in pieces). */
function line(L: Trade[], away: boolean): string {
  const t = L[0], q = sum(L, (x) => x.qty), one = q === 1;
  if (t.kind === 'share') {
    return `${t.side === 'bought' ? 'Bought' : 'Sold'} ${n0(q)} ${one ? 'share' : 'shares'} at ${price(sum(L, (x) => x.qty * x.price) / q)}`;
  }
  const w = `${t.kind}${one ? '' : 's'}`, tail = ` \u00b7 ${usd(t.strike!)} \u00b7 ${ends(t.expiry!, t.day.slice(0, 4))}`;
  if (t.price === 0 && !t.opens) {
    const end = !away ? 'expired' : t.side === 'sold' ? 'used' : t.kind === 'call' ? 'called away' : 'assigned';
    return `${n0(q)} ${w} ${end}${tail}`;
  }
  return `${t.side === 'bought' ? 'Bought' : 'Sold'} ${n0(q)} ${w}${tail}`;
}
const label = (s: Src, x: Trade) => (x.leg === 'hedge' ? `${x.ticker} hedge` : s.companies[x.ticker]?.kind === 'etf' ? x.ticker : nameOf(s, x.ticker));

interface Group { b: Book; t0: number; L: Trade[] }
function byKey(L: Trade[], key: (x: Trade) => string): [string, Trade[]][] {
  const m = new Map<string, Trade[]>();
  for (const x of L) { const k = key(x), a = m.get(k); if (a) a.push(x); else m.set(k, [x]); }
  return [...m];
}
function groups(s: Src, T: Trade[]) {
  const G: Group[] = [], open = new Map<Book, Group>();
  for (const x of T) {
    const at = Date.parse(x.at), g = open.get(x.book_id);
    if (g && at - g.t0 <= 600_000) { g.L.push(x); continue; }
    const n: Group = { b: x.book_id, t0: at, L: [x] };
    open.set(x.book_id, n); G.push(n);
  }
  const out = G.map((g) => {
    let n = 0;
    const x = byKey(g.L, (q) => label(s, q)).map(([name, L]) => {
      // an option that ended with shares moving at its strike the same minute was called away or assigned
      const away = (q: Trade) => q.price === 0 && L.some((z) => z.kind === 'share' && z.price === q.strike && z.at === q.at);
      const l = byKey(L, (q) => [q.kind, q.side, q.strike, q.expiry, q.price === 0].join('|')).map(([, q]) => line(q, away(q[0])));
      n += l.length;
      return { n: name, v: Math.round(sum(L, (q) => q.cash)), l };
    });
    return { t: g.L[g.L.length - 1].at, b: g.b, n, x };
  });
  return out.sort((a, b) => b.t.localeCompare(a.t) || b.b.localeCompare(a.b));
}

export const activity: Build = (s, acct) => {
  const books = booksOf(acct) as Book[], T = s.trades.filter((x) => books.includes(x.book_id)).sort((a, b) => a.at.localeCompare(b.at));
  const list = [...new Set(T.map((x) => x.day))].sort().slice(-6).reverse();   // today, and the last five days with trades
  const days = list.map((d) => {
    const L = T.filter((x) => x.day === d), g = groups(s, L);
    return { d, n: sum(g, (x) => x.n), c: new Set(L.map((x) => label(s, x))).size, g };
  });
  const sync = books.map((b) => {
    const done = (s.sync ?? []).filter((x: any) => x.book_id === b && x.status === 'success' && x.finished_at).map((x: any) => String(x.finished_at)).sort();
    return { b, at: (done[done.length - 1] ?? null) as string | null };
  });
  const now = notes(s, acct, sync);
  return { sync, days, last: days[0]?.g[0]?.t ?? null, notes: now, seen: seen(s, acct, now) };
};

interface Note { k: 'ibkr' | 'hedge' | 'move' | 'calls'; tk: string | null; t: string; b: string; in?: Book[] }
/** What a message may say now (file 08): IBKR is late, the hedge needs a look, a move of 5% or more, a price within 10% of a call sold. Only in market hours. */
function notes(s: Src, acct: Acct, sync: { b: Book; at: string | null }[]): Note[] {
  const c = s.sd[acct].collar, now = nyParts(s.now), O: Note[] = [];
  if (c.state !== 'open' || c.sess !== now.day) return O;
  const old = sync.map((x) => x.at).filter((x): x is string => !!x).sort()[0];
  // the first half hour after the open belongs to the first sync of the day
  if (old && now.min >= 600 && Date.parse(s.now) - Date.parse(old) > 30 * 60_000) {
    const p = nyParts(old), h = Math.floor(p.min / 60);
    O.push({ k: 'ibkr', tk: null, t: 'IBKR has stopped updating', b: p.day === now.day ? `Last update ${((h + 11) % 12) + 1}:${String(p.min % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}.` : 'No update yet today.' });
  }
  const h = hedge(s, acct);
  if (h && (h.drift || h.state === 'start' || h.state === 'close')) {
    const b = h.drift ? 'A bad day could now cost more than $25K.' : h.state === 'start' ? fell(h.fell) : 'Its 20 trading days are up.';
    O.push({ k: 'hedge', tk: null, t: 'Look at your hedge', b });
  }
  const N = (c.names as any[]).filter((n) => n.shares || n.callsSold || n.puts || n.callsBought);
  const big = N.filter((x) => Math.abs(x.move) >= 5).sort((a, b) => Math.abs(b.move) - Math.abs(a.move));
  for (const n of big) O.push({ k: 'move', tk: n.t, t: `${nameOf(s, n.t)} is ${n.move < 0 ? 'down' : 'up'} ${Math.abs(n.move).toFixed(1)}%`, b: others(s, n.t, n.move) });
  const near = N.map((n) => {
    const K = Math.min(...((n.callLegs ?? []) as any[]).map((l) => +l.K).filter((k) => k >= n.price));
    return { t: n.t as string, K, gap: K / n.price - 1 };
  }).filter((x) => Number.isFinite(x.K) && x.gap <= 0.1).sort((a, b) => a.gap - b.gap);
  // `in` is whose account it is in, so a press lands where its pop-up can open
  for (const x of near) O.push({ k: 'calls', tk: x.t, in: booksOf(acct).filter((b) => s.sd[b].collar.names.some((n: any) => n.t === x.t && (n.callLegs ?? []).length)) as Book[], t: `${nameOf(s, x.t)} is near your call`, b: `${x.gap < 0.01 ? 'Less than 1' : Math.round(x.gap * 100)}% under ${usd(x.K)}.` });
  return O;
}
const fell = (f: any) => (f?.q ? `QQQ fell ${Math.abs(f.q).toFixed(1)}% in a day.` : 'QQQ fell 3% or more in a day.');
/** The last big move of a company he holds (within a month) and the last fall that asked for a hedge, each with its day. */
function seen(s: Src, acct: Acct, now: Note[]) {
  const today = nyParts(s.now).day, from = new Date(Date.parse(today) - 31 * 864e5).toISOString().slice(0, 10), f = hedge(s, acct)?.fell as any;
  const on = now.find((x) => x.k === 'move'), M: { d: string; t: string; m: number }[] = [];
  const pct = (t: string, d: string) => { const P = s.closes[t] ?? s.world[t] ?? [], i = P.findIndex((x) => x[0] === d); return i > 0 ? (P[i][1] / P[i - 1][1] - 1) * 100 : null; };
  if (!on) for (const t of new Set(s.holdings.filter((h) => h.leg !== 'hedge' && booksOf(acct).includes(h.book_id)).map((h) => h.ticker))) for (const [d] of (s.closes[t] ?? []).filter((x) => x[0] > from)) { const m = pct(t, d); if (m != null && Math.abs(m) >= 5) M.push({ d, t, m }); }
  M.sort((a, b) => b.d.localeCompare(a.d) || Math.abs(b.m) - Math.abs(a.m));
  const q = M.map((x) => ({ ...x, b: others(s, x.t, x.m, (r) => pct(r, x.d)) })).find((x) => x.b), v = s.sd[acct].collar.kpi?.bets?.v as number | null, n = positions(s, acct);
  return {
    move: on ? { t: on.t, b: on.b, d: today } : q ? { t: `${nameOf(s, q.t)} is ${q.m < 0 ? 'down' : 'up'} ${Math.abs(q.m).toFixed(1)}%`, b: q.b, d: q.d } : null,
    hedge: f?.d ? { t: 'Look at your hedge', b: fell(f), d: f.d as string } : null,
    book: v != null && n > 2 ? `${n} companies act like ${v.toFixed(1).replace('.0', '')} bets` : null,
  };
}
/** Only this one, or everyone? The same test as the Home stories: its rivals, or its sector's fund. */
function others(s: Src, t: string, move: number, pct = (r: string) => s.tape[r]?.pct ?? null): string {
  const c = s.companies[t], e = c?.etf ? pct(c.etf) : null;
  const R = (c?.rivals ?? []).map((r: string) => pct(r)).filter((x: any): x is number => x != null);
  if (!R.length && e == null) return '';
  const g = R.length ? sum(R, (x) => x) / R.length : e!, who = R.length ? 'Its rivals' : 'Its sector', are = R.length ? 'are' : 'is', dir = g < 0 ? 'down' : 'up';
  if (Math.abs(g) < 1.25) return `${who} barely moved.`;
  if (Math.sign(g) !== Math.sign(move)) return `${who} ${are} ${dir} ${Math.abs(g).toFixed(1)}%.`;
  return Math.abs(g) >= Math.abs(move) / 3 ? `${who} ${are} ${dir} too.` : `${who} moved far less.`;
}
