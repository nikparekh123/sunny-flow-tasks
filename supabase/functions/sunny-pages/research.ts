/** Research: the list (one tile per company) and one page per company. */
import { ACCTS, booksOf, closedDay, nameOf, nyParts, r2, type Acct, type Build, type Src } from './src.ts';
import { fieldOf, label } from './research-field.ts';
import { KK, P2, moveOf, stories, thin, yearLevel, type One } from './research-story.ts';
import { nextOf, reportOf } from './research-report.ts';

const N0 = (v: number) => Math.round(v).toLocaleString('en-US');
const p1 = (v: number) => `${Math.abs(v).toFixed(Math.abs(v) >= 0.995 || Math.abs(v) < 0.005 ? 1 : 2)}%`, sg = (v: number) => (v < 0 ? '−' : '+');
const MD = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const WD = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
/** The names in the sentences: a fund is told by its ticker. */
const say = (s: Src, t: string) => (t === 'TLT' ? 'TLT' : nameOf(s, t));

/** The clock of the page: which day the moves belong to, and whether the market is still moving. */
function clockOf(s: Src) {
  const n = nyParts(s.now), sess = s.sd.T.collar.sess as string, live = n.day === sess && n.min < 960 && !closedDay(s, sess);
  return { today: n.day, sess, live, when: n.day === sess ? 'today' : days(sess, n.day) < 7 ? WD(sess) : MD(sess) };   // an old day has its date, never just "Thursday"
}
/** Companies he does not own but the site can show: the rivals of his, with a year of prices. */
function others(s: Src): string[] {
  const own = new Set(s.holdings.map((h) => h.ticker)), out = new Set<string>();
  for (const t of own) for (const r of fieldOf(s, t).rivals) if (!own.has(r) && s.world[r]?.length > 60 && s.companies[r]?.kind === 'stock') out.add(r);
  return [...out].sort();
}
/** The days he has held this part without a break: [day, what it made less what was already sold]. */
function heldDays(s: Src, acct: Acct, t: string, leg: 'shares' | 'calls_bought'): [string, number][] {
  const B = booksOf(acct) as string[], by = new Map<string, [number, number]>();
  for (const l of s.legDays) if (l[2] === t && l[3] === leg && B.includes(l[0])) { const x = by.get(l[1]) ?? [0, 0]; x[0] += Number(l[4]); x[1] += (Number(l[8]) || 0) - (Number(l[9]) || 0); by.set(l[1], x); }
  const D = [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)); let i = D.length - 1;
  while (i > 0 && D[i - 1][1][0] > 0) i--;
  return D.slice(Math.max(0, i)).map((x) => [x[0], x[1][1]]);
}
/** Closes of anything up to the last session, and the price now while the market is open. */
function pricesOf(s: Src, t: string): [string, number][] {
  const c = clockOf(s), L = ((s.closes[t]?.length ?? 0) > (s.world[t]?.length ?? 0) ? s.closes[t] : s.world[t] ?? []).filter((x) => x[0] <= c.sess).map((x) => [x[0], Number(x[1])] as [string, number]), q = s.tape[t];
  if (L.length && L[L.length - 1][0] < c.sess && q?.prev && q.pct != null) L.push([c.sess, q.prev * (1 + q.pct / 100)]);
  return L;
}
/** What a company stands next to: its fund first, then its rivals; at most two with prices for all of the days. */
function besideOf(s: Src, t: string, from: string): { n: string; L: [string, number][] }[] {
  const f = fieldOf(s, t);
  return [f.etf, ...f.rivals].filter((x): x is string => !!x && x !== t).map((x) => ({ n: label(s, x), L: pricesOf(s, x) })).filter((x) => x.L.length > 4 && x.L[0][0] <= from).slice(0, 2);
}
const sinceDay = (L: [string, number][], from: string): number[] => { const i = Math.max(0, L.findIndex((x) => x[0] >= from)); return thin(L.slice(i).map((x) => r2((x[1] / L[i][1] - 1) * 100)), 64); };
/** The same money put into something else on the days he bought: its price since, in percent of what it cost on those days. Null when the
    closes of those days do not lead to what he paid (`paid`), so the two would not start from the same place. */
function sameDays(s: Src, acct: Acct, t: string, leg: 'shares' | 'calls_bought', first: string, own: [string, number][], other: [string, number][], paid: number | null): number[] | null {
  const B = booksOf(acct) as string[], q = new Map<string, number>(); for (const l of s.legDays) if (l[2] === t && l[3] === leg && l[1] >= first && B.includes(l[0])) q.set(l[1], (q.get(l[1]) ?? 0) + Number(l[4]));
  const A = new Map(own), F = new Map(other); let was = 0, n = 0, usd = 0, f = 0;
  for (const [d, v] of [...q].sort((x, y) => (x[0] < y[0] ? -1 : 1))) { const a = A.get(d), b = F.get(d); if (v > was && a && b) { n += v - was; usd += (v - was) * a; f += ((v - was) * a) / b; } was = v; }
  if (!f || (paid != null && Math.abs(usd / n / paid - 1) > 0.1)) return null;
  return thin(other.filter((x) => x[0] >= first).map((x) => r2((x[1] / (usd / f) - 1) * 100)), 64);
}
/** His bought calls since he bought them, day by day, counted back from today's figure. */
function gains(s: Src, acct: Acct, t: string, now: number): number[] | null {
  const L = heldDays(s, acct, t, 'calls_bought'); if (L.length < 5) return null;
  let v = now; const out = [now];
  for (let k = L.length - 1; k > 0; k--) { v -= L[k][1]; out.unshift(v); }
  return thin(out, 60);
}
function yearLine(s: Src, t: string, price: number) {
  const c = clockOf(s), from = `${+c.today.slice(0, 4) - 1}${c.today.slice(4)}`, L = ((s.closes[t]?.length ?? 0) + 5 >= (s.world[t]?.length ?? 0) ? s.closes[t] ?? [] : s.world[t]).filter((x) => x[0] >= from && x[0] <= c.sess).map((x) => [x[0], Number(x[1])] as [string, number]);
  if (L.length < 5) return null;
  if (L[L.length - 1][0] === c.sess) L[L.length - 1][1] = price; else L.push([c.sess, price]);
  const v = L.map((x) => x[1]);
  return { v: thin(v, 64).map(r2), all: L, full: days(L[0][0], c.sess) > 340, since: L[0][0], lo: Math.min(...v), hi: Math.max(...v) };
}
/** Fair value, one rule: his own range wins, then the range from its cash where that fits the company, then the report's number, then nothing. */
function fairOf(s: Src, t: string, rep: number | null): One['fair'] {
  const v = s.views?.[t], lo = v?.fair_low ?? v?.fair_high, hi = v?.fair_high ?? v?.fair_low;
  return lo != null && v?.fair_from !== 'report' ? { lo: Number(lo), hi: Number(hi), own: v?.fair_from !== 'cash', cash: v?.fair_from === 'cash' } : rep != null ? { lo: rep, hi: rep, own: false } : lo != null ? { lo: Number(lo), hi: Number(hi), own: false } : null;
}
const fairSay = (p: number, f: One['fair']) => { if (!f) return null; const u = p < f.lo ? Math.round((1 - p / f.lo) * 100) : p > f.hi ? -Math.round((p / f.hi - 1) * 100) : 0; return u > 0 ? `${u}% under` : u < 0 ? `${-u}% over` : 'In range'; };
/** Which bet a company belongs to: the group moves with its largest member; the color goes by the size of the bet. */
const TINT = ['b0', 'b3', 'b5', 'b7', 'b2', 'b8', 'b6', 'b1'];
function betOf(s: Src, acct: Acct, n: any): { l: string; c: string } {
  if (!n.shares) return { l: n.callsBought || n.callsSold ? 'Calls only' : 'On its own', c: 'b9' };
  const B = (s.sd[acct].collar.bets ?? []) as any[], i = B.filter((b) => b.id !== 'own').findIndex((b) => b.names.includes(n.t));
  if (i < 0) return { l: 'On its own', c: 'b9' };
  const g = B.filter((b) => b.id !== 'own')[i].names as string[], big = (t: string) => Number(s.sd[acct].collar.names.find((x: any) => x.t === t)?.value) || 0, top = [...g].sort((a, b) => big(b) - big(a)), other = top[0] === n.t ? top[1] : top[0];
  return { l: other ? `Moves with ${say(s, other)}` : 'On its own', c: TINT[i] ?? 'b9' };
}

// ---- one company ----
function build(s: Src, acct: Acct, t: string) {
  const c = clockOf(s), n = (s.sd[acct].collar.names as any[]).find((x) => x.t === t), any = n ?? (s.sd.T.collar.names as any[]).find((x) => x.t === t);
  const price = any ? Number(any.price) : s.world[t]?.[s.world[t].length - 1]?.[1] ?? s.tape[t]?.px, move = any ? Number(any.move) : moveOf(s, t, c.sess, c.live);
  if (price == null || move == null) return null;
  const y = yearLine(s, t, price), rep = reportOf(s, t, price), fund = s.companies[t]?.kind === 'etf', fair = fairOf(s, t, rep?.fair ?? null), nm = say(s, t);
  // one line per strike: how many, and what they cost or brought in
  const legs = (L: any[]) => { const m = new Map<number, { K: number; q: number; usd: number }>(); for (const l of L ?? []) { const x = m.get(Number(l.K)) ?? { K: Number(l.K), q: 0, usd: 0 }; x.q += Number(l.q); x.usd += Number(l.q) * 100 * Number(l.paid ?? NaN); m.set(x.K, x); } return [...m.values()].sort((a, b) => a.K - b.K); };
  const puts = legs(n?.putLegs), sold = legs(n?.callLegs), bought = legs(n?.boughtLegs), qty = (L: { q: number }[]) => L.reduce((a, x) => a + x.q, 0);
  // what he paid for a share, on average (both accounts weighed together in T), and its price since he bought
  const paid = n?.shares > 0 && Number(n.avgCost) > 0 ? Number(n.avgCost) : null, first = paid ? heldDays(s, acct, t, 'shares')[0]?.[0] : null, path = first && y ? thin(y.all.filter((x) => x[0] >= first).map((x) => r2(x[1])), 64) : [];
  const next = y ? besideOf(s, t, y.since) : [], cb = n && !n.shares && n.callsBought ? heldDays(s, acct, t, 'calls_bought')[0]?.[0] ?? null : null;
  const st = y ? stories(s, {
    t, n: nm, price, move, live: c.live, when: c.when, year: y.v, fair, near: next.map((x) => ({ n: x.n, p: sinceDay(x.L, y.since) })),
    from: (d) => { const L = besideOf(s, t, d); return y.all[0][0] <= d ? { own: sinceDay(y.all, d), near: L.map((x) => ({ n: x.n, p: sinceDay(x.L, d) })) } : null; },
    pos: n ? {
      near: first ? next.map((x) => ({ n: x.n, p: sameDays(s, acct, t, 'shares', first, y.all, x.L, paid) })).filter((x): x is { n: string; p: number[] } => !!x.p && x.p.length > 2) : [],
      callsNear: cb ? [{ n: nm, L: y.all }, ...next].map((x) => ({ n: x.n, p: sameDays(s, acct, t, 'calls_bought', cb, y.all, x.L, null) })).filter((x): x is { n: string; p: number[] } => !!x.p && x.p.length > 2) : [],
      shares: n.shares, paid, since: n.since, sinceUsd: n.sinceUsd, path, bought: n.callsBought, boughtSince: n.callsSince, sold, puts, calls: !n.shares && n.callsSince != null && n.callsCost ? gains(s, acct, t, n.callsWorth - n.callsCost)?.map((x) => r2((x / n.callsCost) * 100)) ?? null : null } : null,
  }, rep ? { fair: rep.fair, goal: rep.goal } : null) : [];
  // his position, four parts
  let pos: any[] | null = null;
  if (n) {
    const v = s.views?.[t], rg = v?.view ? s.viewRanges.find((x) => x.view === v.view) : null, own = n.shares > 0, d = n.delta?.shares ?? null, away = (K: number) => (Math.abs(K / price - 1) < 0.005 ? 'at the price' : `${Math.round(Math.abs(K / price - 1) * 100)}% ${K < price ? 'below' : 'above'}${K > price ? ' the price' : ''}`);
    const opt = puts.length ? { l: qty(puts) === 1 ? 'Put bought' : 'Puts bought', v: qty(puts) === 1 ? KK(puts[0].K) : `${N0(qty(puts))}${puts.length > 1 ? ', from' : ' at'} ${KK(puts[puts.length - 1].K)}`, s: away(puts[puts.length - 1].K) } : sold.length ? { l: qty(sold) === 1 ? 'Call sold' : 'Calls sold', v: qty(sold) === 1 ? KK(sold[0].K) : `${N0(qty(sold))}${sold.length > 1 ? ', from' : ' at'} ${KK(sold[0].K)}`, s: away(sold[0].K).replace(' the price', '') }
      : own && bought.length ? { l: qty(bought) === 1 ? 'Call bought' : 'Calls bought', v: qty(bought) === 1 ? KK(bought[0].K) : `${N0(qty(bought))}${bought.length > 1 ? ', from' : ' at'} ${KK(bought[0].K)}`, s: away(bought[0].K).replace(' the price', '') } : null;
    pos = [
      own ? (n.since == null ? null : { l: 'Since bought', usd: n.sinceUsd, s: `${n.since > 0 ? '+' : n.since < 0 ? '−' : ''}${Math.abs(n.since).toFixed(1)}%`, x: Math.sign(n.since) }) : n.callsSince != null ? { l: 'Since bought', v: `${sg(n.callsSince)}${Math.abs(n.callsSince).toFixed(1)}%`, s: 'calls bought', x: Math.sign(n.callsSince) } : null,
      own ? { l: 'Shares', v: N0(n.shares), s: paid ? `at ${P2(paid)}` : '' } : bought.length ? { l: 'Calls bought', v: N0(qty(bought)), s: `${bought.length > 1 ? 'from' : 'at'} ${KK(bought[0].K)}` } : null,
      opt ?? { l: 'Options', v: 'None', s: '' },
      d == null ? null : { l: 'Delta', v: `${d < 0 ? '−' : ''}${N0(Math.abs(d))}`, s: !own ? 'no range, no shares' : rg ? `keep ${N0((n.shares * rg.keep_low) / 100).replace('-', '−')} to ${N0((n.shares * rg.keep_high) / 100).replace('-', '−')}` : 'no range set' },
    ].filter(Boolean);
  }
  // where the price sits: his puts, what he paid, now, the first call sold. With only the price, its year low and high
  let sits: [string, number][] = [];
  if (n && puts.length) sits.push([qty(puts) === 1 ? 'Your put' : 'Your puts', puts[puts.length - 1].K]);
  if (paid) sits.push(['You paid', paid]); else if (n && bought.length) sits.push(['Your calls', bought[0].K]);
  if (n && sold.length) sits.push([n.shares ? 'First call' : 'Call sold', sold[0].K]);
  if (!sits.length && y) sits = [[y.full ? 'Year low' : 'Lowest', r2(y.lo)], [y.full ? 'Year high' : 'Highest', r2(y.hi)]];
  sits.push(['Now', price]); sits.sort((a, b) => a[1] - b[1]);
  const ten = t === 'TLT' ? yearLevel(s.fred.DGS10) : null;
  return {
    t, n: nameOf(s, t), bet: n ? betOf(s, acct, n).l : s.companies[t]?.industry ?? s.facts[t]?.ind ?? '', held: !!n, price, move, when: c.when,
    you: y ? [`${nm}, ${y.full ? 'past year' : `since ${MD(y.since)}`}`, y.v.map((x) => r2((x / y.v[0] - 1) * 100))] : null, st, pos, sits,
    side: rep ? null : ten ? { t: '10-year rate', v: `${ten.now.toFixed(2)}%`, s: `${ten.now > ten.then ? 'Up' : ten.now < ten.then ? 'Down' : 'The same as'} ${ten.now === ten.then ? '' : `from ${ten.then.toFixed(2)}% `}a year ago. TLT falls when rates rise.` } : fund ? null : { t: 'Its report', v: 'Not in yet', s: 'The last report, the business, its health and fair value show here once you add it.', none: 1 },
    rep, cash: fair?.cash ? [fair.lo, fair.hi] : null, put: puts.length ? puts[puts.length - 1].K : null,
  };
}

// ---- the list ----
interface Fact { l: string; v: string; x?: number; pop?: 'g' | 'r'; w: number }
type Size = 'big' | 'wide' | 'tall' | 'sm';
const ROOM: Record<Size, number> = { big: 17, wide: 19, tall: 10, sm: 11 }, CELL: Record<Size, [number, number]> = { big: [2, 2], wide: [2, 1], tall: [1, 2], sm: [1, 1] };
/** Does this order fill whole rows of six when the browser packs it? */
export function fills(L: Size[]): boolean {
  const g: boolean[][] = [], free = (r: number, c: number) => !g[r]?.[c];
  for (const z of L) {
    const [w, h] = CELL[z]; let done = false;
    for (let r = 0; !done; r++) for (let c = 0; c + w <= 6 && !done; c++) {
      let ok = true; for (let a = 0; a < h && ok; a++) for (let b = 0; b < w; b++) if (!free(r + a, c + b)) { ok = false; break; }
      if (!ok) continue;
      for (let a = 0; a < h; a++) for (let b = 0; b < w; b++) (g[r + a] ??= [])[c + b] = true;
      done = true;
    }
  }
  return g.every((r) => Array.from({ length: 6 }, (_, i) => r?.[i]).every(Boolean));
}
/** The mix of sizes for n companies, the design's mix (22 = 2 big, 4 wide, 4 tall, 12 small) kept at any count, without a hole. */
export function sizes(n: number, bigs: number): Size[] {
  const want = Math.min(bigs, Math.max(n >= 4 ? 1 : 0, Math.round(n / 11)));
  for (let cells = Math.ceil((n * 1.55) / 6) * 6, k = 0; k < 6; k++, cells += k % 2 ? -6 * k : 6 * k) for (let b = want; b >= 0; b--) {
    const m = cells - n - 3 * b; if (m < 0 || b + m > n || cells < n) continue;
    for (const lean of [0, 1, -1, 2, -2]) {
      const wide = Math.ceil(m / 2) + lean, tall = m - wide; if (wide < 0 || tall < 0) continue;
      const L: Size[] = []; let B = b, W = wide, T = tall;
      while (B || W || T) { if (B) { L.push('big'); B--; } if (W) { L.push('wide'); W--; } if (T) { L.push('tall'); T--; } }
      while (L.length < n) L.push('sm');
      if (fills(L)) return L;
    }
  }
  return Array.from({ length: n }, () => 'sm' as Size);
}
/** One true line for a big tile: the report's own when there is one, else its last quarter against what was expected. */
function headline(s: Src, t: string, rep: any): string | null {
  if (rep?.headline) return rep.headline;
  const F = s.facts[t]; if (!F || F.revGrowth == null) return null;
  const g = F.revGrowth * 100, a = Math.abs(g), sales = g >= 400 ? `Sales are ${Math.floor(1 + g / 100)} times a year ago` : g >= 310 ? 'Sales more than quadrupled in a year' : g >= 210 ? 'Sales more than tripled in a year' : g >= 190 ? 'Sales tripled in a year' : g >= 105 ? 'Sales more than doubled in a year' : g >= 95 ? 'Sales doubled in a year' : a < 0.5 ? 'Sales did not grow this year' : `Sales ${g > 0 ? 'grew' : 'fell'} ${a >= 1 ? Math.round(a) : a.toFixed(1)}% in a year`;
  const h = (F.hist ?? []).filter((x: any) => x.act != null && x.est != null).slice(-1)[0], sur = h ? h.act - h.est : null, near = h ? Math.abs(sur!) < Math.max(0.005, Math.abs(h.est) * 0.01) : false;
  return `${sales}.${h ? (near ? ' It earned what was expected.' : h.act < 0 ? ` It lost ${sur! > 0 ? 'less' : 'more'} than expected.` : ` It earned ${sur! > 0 ? 'more' : 'less'} than expected.`) : ''}`;
}
export const research: Build = (s, acct) => {
  const c = clockOf(s), N = s.sd[acct].collar.names as any[], ups = Math.max(...N.map((n) => n.move)), downs = Math.min(...N.map((n) => n.move));
  const rows = N.map((n, i) => {
    const t = n.t as string, F = s.facts[t], rep = reportOf(s, t, n.price), fair = fairOf(s, t, rep?.fair ?? null), under = fair ? n.price < fair.lo : false, next = nextOf(s, t, c.today), to = next ? days(c.today, next.d) : null, fund = s.companies[t]?.kind === 'etf';
    const qty = (L: any[]) => (L ?? []).reduce((a: number, l: any) => a + Number(l.q), 0), K = (L: any[]) => [...new Set((L ?? []).map((l: any) => Number(l.K)))].sort((a, b) => a - b), ck = K(n.callLegs), since = n.shares > 0 ? n.since : n.callsSince;
    const ends = [...(n.putLegs ?? []).map((l: any) => l.ex as string)].filter((d) => d >= c.today).sort()[0], hot = Math.abs(n.move) / (n.line || 5);
    const f: Fact[] = [];
    f.push({ l: c.when === 'today' ? 'Today' : c.when, v: `${n.move > 0 ? '+' : n.move < 0 ? '−' : ''}${p1(n.move)}`, x: Math.sign(n.move), pop: n.move === ups && n.move > 0 ? 'g' : n.move === downs && n.move < 0 ? 'r' : undefined, w: 100 });
    if (n.buy) f.push({ l: 'Down enough to', v: 'Buy', w: 95 });
    if (n.sell) f.push({ l: 'Up enough to', v: 'Sell calls', w: 95 });
    if (next && to! <= 45) f.push({ l: next.est ? 'Reports about' : 'Reports', v: to === 0 ? 'Today' : to === 1 ? 'Tomorrow' : MD(next.d), w: to! <= 14 ? 94 : 60 - to! / 2 });
    if (fair) f.push({ l: 'Fair value', v: fairSay(n.price, fair)!, w: 80 });
    if (since != null) f.push({ l: 'Since bought', v: `${since > 0 ? '+' : since < 0 ? '−' : ''}${Math.abs(since).toFixed(Math.abs(since) >= 10 ? 0 : 1)}%`, x: Math.sign(since), w: 40 + Math.min(40, Math.abs(since)) });
    if (ck.length) f.push({ l: ck.length > 1 ? 'Calls sold' : qty(n.callLegs) === 1 ? 'Call sold' : 'Calls sold', v: ck.length > 1 ? (ck.length === 2 ? `${N0(qty(n.callLegs))} at ${KK(ck[0])}, ${KK(ck[1])}` : `${N0(qty(n.callLegs))}, ${ck.length} strikes`) : `${N0(qty(n.callLegs))} at ${KK(ck[0])}`, w: 45 + ((i * 7) % 5) });
    if (ends) f.push({ l: qty(n.putLegs) === 1 ? 'Put ends' : 'Puts end', v: MD(ends), w: days(c.today, ends) <= 45 ? 85 : days(c.today, ends) <= 120 ? 50 : -1 });
    if (F?.up30 != null && F?.down30 != null && F.up30 + F.down30 > 0) f.push({ l: 'Analysts, 30 days', v: `${F.up30} raised · ${F.down30} cut`, w: 48 + ((i * 5) % 7) });
    if (F?.revGrowth != null && Math.abs(F.revGrowth) >= 0.005) f.push({ l: 'Sales, a year', v: `${sg(F.revGrowth)}${Math.abs(F.revGrowth * 100) >= 10 ? Math.round(Math.abs(F.revGrowth * 100)) : Math.abs(F.revGrowth * 100).toFixed(1)}%`, x: Math.sign(F.revGrowth), w: 42 + Math.min(30, Math.abs(F.revGrowth) * 60) });
    if (F?.margin != null && F.margin > 0.005) f.push({ l: 'Kept as profit', v: `${Math.round(F.margin * 100)}¢ of each $1`, w: 41 + ((i * 11) % 8) });
    if (n.shares > 0 && n.delta?.shares != null && (n.puts || n.callsSold || n.callsBought)) f.push({ l: 'Your delta', v: `${n.delta.shares < 0 ? '−' : ''}${N0(Math.abs(n.delta.shares))} of ${N0(n.shares)}`, w: 43 + ((i * 3) % 6) });
    if (t === 'TLT') f.push({ l: 'Hurt by', v: 'Rates rising', w: 70 });
    const say1 = headline(s, t, rep), y = yearLine(s, t, n.price);
    const score = hot * 2 + (to != null && to <= 14 ? 3 : 0) + (n.sell || n.buy ? 3 : 0) + (n.putsSoon ? 2 : 0) + (n.delta?.danger ? 1 : 0) + Math.min(2, Math.abs(F?.revGrowth ?? 0) * 1.5) + Math.min(1.5, Math.abs((n.days ?? []).slice(-5).reduce((a: number, d: any) => a + d.r, 0)) / 10);
    return { t, n, f, fair, say1, y, score, under, to, fund, flags: `${to != null && to <= 14 ? 'e' : ''}${under ? 'u' : ''}${Math.abs(n.move) >= 3 ? 'm' : ''}` };
  }).sort((a, b) => b.score - a.score || (a.t < b.t ? -1 : 1));
  const can = (r: (typeof rows)[number]) => !!r.say1 && !!r.y, L = sizes(rows.length, rows.filter(can).length), bigs = rows.filter(can).slice(0, L.filter((z) => z === 'big').length), rest = rows.filter((r) => !bigs.includes(r));
  const tiles = L.map((z) => {
    const r = z === 'big' ? bigs.shift()! : rest.shift()!, bet = betOf(s, acct, r.n), room = ROOM[z];
    // today first, then the two that say most and still fit this size
    const [first, ...more] = r.f, two = more.filter((x) => x.w >= 0 && x.v.length <= room).sort((a, b) => b.w - a.w).slice(0, 2);
    const you = r.n.shares > 0 ? `${N0(r.n.shares)} share${r.n.shares === 1 ? '' : 's'}` : `${N0(r.n.callsBought || r.n.callsSold)} calls${r.n.callsBought ? '' : ' sold'}`;
    return { t: r.t, n: nameOf(s, r.t), z, bet: bet.l, tint: bet.c, you, price: r.n.price, move: r.n.move, f: [first, ...two].map(({ w: _, ...x }) => x), fl: r.flags, ind: s.companies[r.t]?.industry ?? s.facts[r.t]?.ind ?? '', ...(z === 'big' ? { say: r.say1, sp: thin(r.y!.v, 48) } : {}) };
  });
  return {
    day: c.sess, when: c.when, fairs: rows.filter((r) => r.fair).length, tiles,
    // found only when he looks for them: the rivals the site has prices for
    more: others(s).map((t) => { const m = moveOf(s, t, c.sess, c.live); return m == null ? null : { t, n: nameOf(s, t), ind: s.companies[t]?.industry ?? s.facts[t]?.ind ?? '', price: s.world[t][s.world[t].length - 1][1], move: m }; }).filter(Boolean),
  };
};
/** Every company held in any account, and the rivals a search can find. In an account without it the page has no position. */
export const company: Build = (s, acct) => Object.fromEntries([...new Set([...ACCTS.flatMap((a) => (s.sd[a].collar.names as any[]).map((n) => n.t as string)), ...others(s)])].map((t) => [t, build(s, acct, t)] as const).filter((x) => x[1]));
