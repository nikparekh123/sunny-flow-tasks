/**
 * Sundial, the Today page: the read, how the day, the week and the month add up, one row per position (its options one by
 * one, so the pop-up can replay any price and date), the bets, the book in plain words, and the hedge.
 * His money inside a sentence stands in braces. A sum that another page shows too comes from src.ts or forecast-sums.ts.
 */
import { wdl } from './blend-cal.ts';
import { booksOf, dayOf, money, monthOf, nameOf, nyDate, r2, spanOf, targetOf, weekOf, type Acct, type Build, type NameDay, type Src } from './src.ts';
import { steps } from './steps.ts';
import { bookMove, companies, cover, hedge, hedgeMove, ivOf, mostYouCanLose, optMove, type Hedge, type Opt } from './forecast-sums.ts';
import { betsOf } from './bets.ts';

type Row = Record<string, any>;
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;   // percentages leave here with four decimals; the page rounds them once
const daysTo = (from: string, to: string) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 864e5);
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const md = (iso: string) => `${MO[+iso.slice(5, 7) - 1]} ${+iso.slice(8, 10)}`;
export const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
/** Over `n` names: the first few "and 3 more". */
const some = (a: string[], n = 3) => (a.length > n ? `${a.slice(0, n).join(', ')} and ${a.length - n} more` : list(a));
/** Funds keep their ticker (TLT, SPY), companies their name. */
const called = (s: Src, t: string) => (s.companies[t] && s.companies[t].kind !== 'company' && s.companies[t].kind !== 'stock' ? t : nameOf(s, t));

/** The usual volatility: his options' own, else the stock's over a year. Under 35 is calm, 35 to 50 is middle, over 50 jumpy. */
const usual = (n: Row) => 100 * (n.ivUsual ?? n.iv1y ?? n.iv ?? 0);
const upLine = (n: Row) => { const u = usual(n); return u < 35 ? 5 : u <= 50 ? 6 : 7; };

/** Two dates a year apart on a line of [day, value]. */
function yearAgo(l: [string, number][] | undefined): [number, number] | null {
  if (!l?.length) return null;
  const [d, v] = l[l.length - 1], a = `${+d.slice(0, 4) - 1}${d.slice(4)}`, was = [...l].reverse().find((x) => x[0] <= a);
  return was && Number.isFinite(v) && was[1] ? [v, was[1]] : null;
}
const SHOPS = ['Discount Stores', 'Apparel Retail', 'Footwear & Accessories', 'Internet Retail', 'Specialty Retail', 'Home Improvement Retail', 'Department Stores'];
/** The one outside number a company is set against, only where we really have both sides: [verdict, the numbers, filter group]. */
function against(s: Src, t: string): [string, string, string] | null {
  const f = s.facts?.[t], g = typeof f?.revGrowth === 'number' ? Math.round(f.revGrowth * 100) : null;
  const sales = g == null ? '' : ` Its sales are ${g < 0 ? 'down' : 'up'} ${Math.abs(g)}%.`, HELP = 'Helped by rates, oil or spending', HURT = 'Hurt by rates, prices or spending';
  if (t === 'TLT') { const y = yearAgo(s.fred?.DGS10); if (!y || Math.abs(y[0] - y[1]) < 0.1) return null; const up = y[0] > y[1]; return [`${up ? 'Hurt by higher' : 'Helped by lower'} interest rates`, `The 10-year rate is ${y[0].toFixed(2)}%, ${up ? 'up' : 'down'} from ${y[1].toFixed(2)}%.`, up ? HURT : HELP]; }
  if (/^Oil & Gas/.test(f?.ind ?? '')) { const w = s.world?.['CL=F'], y = w?.length ? [w[w.length - 1][1], w[0][1]] : null; if (!y || Math.abs(y[0] / y[1] - 1) < 0.05) return null; const up = y[0] > y[1]; return [`${up ? 'Helped by higher' : 'Hurt by lower'} oil prices`, `Oil is $${Math.round(y[0])}, ${up ? 'up' : 'down'} from $${Math.round(y[1])}.${sales}`, up ? HELP : HURT]; }
  if (/^Banks/.test(f?.ind ?? '')) { const y = yearAgo(s.fred?.TOTBKCR); if (!y) return null; const p = Math.round((y[0] / y[1] - 1) * 100); if (!p) return null; return [`${p > 0 ? 'Helped by more' : 'Hurt by less'} US bank credit`, `It’s ${p > 0 ? 'up' : 'down'} ${Math.abs(p)}%.${sales}`, p > 0 ? HELP : HURT]; }
  if (g != null && SHOPS.includes(f?.ind) && t !== 'BABA') {
    const y = yearAgo(s.fred?.RSAFS); if (!y) return null;
    const p = Math.round((y[0] / y[1] - 1) * 100), w = `They’re ${p < 0 ? 'down' : 'up'} ${Math.abs(p)}%.${sales}`;
    return g > p + 2 ? ['Growing faster than US retail sales', w, 'Ahead of its industry'] : g >= p - 2 ? ['In step with US retail sales', w, 'In step with its industry'] : ['Falling behind US retail sales', w, 'Behind its industry'];
  }
  return null;
}

/** One or two sentences drawn from how the prices moved in the day, never from a price to buy at. */
function readOf(s: Src, names: Row[], day: { usd: number; pct: number | null; on: string }) {
  const nm = (n: Row) => called(s, n.t), iv = (n: Row) => Math.round(n.iv * 100), high = (n: Row) => n.ivUsual > 0 && n.iv > n.ivUsual * 1.2, rd: string[] = [];
  const up = names.filter((n) => n.shares > 0 && n.move >= upLine(n)).sort((a, b) => b.iv - a.iv), down = names.filter((n) => n.move <= -10).sort((a, b) => a.move - b.move);
  if (up.length === 1) rd.push(`${nm(up[0])} is up ${Number(up[0].move).toFixed(1)}% with volatility at ${iv(up[0])}%${high(up[0]) ? ', high for it' : ''}.`);
  else if (up.length) rd.push(`${up.length > 4 ? some(up.map(nm)) : list(up.map(nm))} are up enough to sell calls. ${nm(up[0])} has the highest volatility at ${iv(up[0])}%.`);
  down.forEach((n) => rd.push(`${nm(n)} is down ${Math.abs(n.move).toFixed(1)}%, down enough to buy.`));
  if (!rd.length) {
    const b = names.slice().sort((a, c) => Math.abs(c.move) - Math.abs(a.move))[0];
    rd.push(b && Math.abs(b.move) >= 5 ? `${nm(b)} is ${b.move < 0 ? 'down' : 'up'} ${Math.abs(b.move).toFixed(1)}%, the biggest move of the day. Nothing is up enough to sell calls, or down enough to buy.`
      // a day is only quiet when the account itself hardly moved: under half a percent of its own money (Nik, 21 December)
      : `${day.pct != null && Math.abs(day.pct) >= 0.5 ? `${day.usd < 0 ? 'Down' : 'Up'} ${money(Math.abs(day.usd))} ${day.on}, ${Math.abs(day.pct).toFixed(1)}% of the account’s own money.` : 'A quiet day.'} Nothing is up enough to sell calls, or down enough to buy.`);
  }
  // three sentences at most, and the first entry may already hold two
  return rd.join(' ').split(/(?<=[.])\s+(?=[A-Z])/).slice(0, 3).join(' ');
}

const VIEW: Record<string, number> = { extremely_bullish: 2, bullish: 1, neutral: 0, bearish: -1, extremely_bearish: -2 };

function names(s: Src, acct: Acct, today: string) {
  const c = s.sd[acct].collar, books = booksOf(acct) as string[], h = hedge(s, acct), makes = Math.max(0, hedgeMove(h, -0.1));
  // what each company of the hedge's account loses when QQQ falls 10%: its part of what the hedge gives back
  const lost = new Map(h && h.state !== 'none' ? companies(s, h.who).map((x) => [x.t, Math.max(0, -bookMove([x], 'qqq', -0.1))] as const) : []), all = [...lost.values()].reduce((a, x) => a + x, 0);
  const size = new Map<string, number>();   // the number on the card: yesterday's worth, so it stays put all day
  for (const x of s.holdings) if (x.leg !== 'hedge' && books.includes(x.book_id)) size.set(x.ticker, (size.get(x.ticker) ?? 0) + (Number(x.value_before) || 0));
  const out = (c.names as Row[]).map((n) => {
    const S = Number(n.price), leg = (l: Row, put: boolean, sg: number) => ({ put, q: sg * l.q, K: l.K, ex: l.ex, d: Math.max(0, daysTo(today, l.ex)), now: l.now as number | null, paid: Number(l.paid) || 0 });
    const L = [...(n.callLegs ?? []).map((l: Row) => leg(l, false, -1)), ...(n.putLegs ?? []).map((l: Row) => leg(l, true, 1)), ...(n.boughtLegs ?? []).map((l: Row) => leg(l, false, 1))].map((l) => ({ ...l, iv: l.now == null ? 0 : ivOf(l.now, S, l.K, Math.max(l.d, 0.5) / 365, l.put) }));
    const part = (f: (l: (typeof L)[0]) => boolean) => { const a = L.filter(f); if (!a.length || a.some((l) => l.now == null)) return null; const paid = a.reduce((x, l) => x + Math.abs(l.q) * 100 * l.paid, 0), now = a.reduce((x, l) => x + Math.abs(l.q) * 100 * l.now!, 0); return { paid, now }; };
    const cs = part((l) => l.q < 0), pb = part((l) => l.put && l.q > 0), cb = part((l) => !l.put && l.q > 0);
    const fall = Number(n.shares) * -0.2 * S + L.reduce((x, l) => x + optMove([l.K, Math.max(l.d, 0.5), l.q, l.iv, l.put ? 1 : 0] as Opt, S, S * 0.8), 0);
    // calls protect = the calls open now, at what they would cost to buy back, against the value of the shares (Nik, 18 Dec 2026: "use only current open calls"); closed ones never count.
    // calls sold protect the shares of their own account: in Together, Sunny's Netflix calls say nothing about Nicolay's shares
    const sh = Number(n.shares) || 0, open = books.length > 1 ? books.reduce((x, b) => { const o = (s.sd[b as Acct].collar.names as Row[]).find((y) => y.t === n.t); return x + (o && o.shares > 0 ? Number(o.soldWorth) || 0 : 0); }, 0) : Number(n.soldWorth) || 0, prot = sh && n.value > 0 ? Math.min(100, (open / n.value) * 100) : null, eD = n.earnDays, back = lost.get(n.t);
    return {
      t: n.t as string, nm: called(s, n.t), px: r2(S), mv: Number(n.move ?? 0), sh, avg: sh ? r2(n.avgCost) : null,
      up: sh ? Number(n.since) : cb ? r4((cb.now / cb.paid - 1) * 100) : null, upD: sh ? Math.round(n.sinceUsd) : cb ? Math.round(cb.now - cb.paid) : null,
      cs: Number(n.callsSold) || 0, ph: Number(n.puts) || 0, cb: Number(n.callsBought) || 0,
      csG: cs ? [r4((1 - cs.now / cs.paid) * 100), Math.round(cs.paid - cs.now)] : null, phG: pb ? [r4((pb.now / pb.paid - 1) * 100), Math.round(pb.now - pb.paid)] : null, cbG: cb ? [r4((cb.now / cb.paid - 1) * 100), Math.round(cb.now - cb.paid)] : null,
      prot: prot && prot > 0.05 ? r4(prot) : prot == null ? null : 0, d: Math.round(n.delta?.shares ?? 0), bad: !!n.delta?.danger, eD: eD != null && eD >= 0 && eD <= 14 ? eD : null,
      iv: r4((n.iv ?? 0) * 100), ivU: n.ivUsual > 0 ? r4(n.ivUsual * 100) : null, ivX: n.ivUsual > 0 ? r4(n.iv / n.ivUsual) : null,
      fall: L.some((l) => l.now == null) ? null : Math.round(fall),
      // the hedge's part: dollars, 0 = it falls with nothing, null = its account has no hedge
      hb: !h || h.state === 'none' || back == null ? null : all > 0 ? Math.round((makes * back) / all) : 0,
      el: against(s, n.t), size: size.get(n.t) ?? 0,
      legs: L.map((l) => [l.put ? 1 : 0, l.q, l.K, l.ex, l.iv, l.now, l.paid]),
    };
  });
  out.slice().sort((a, b) => b.size - a.size).forEach((n, i) => { (n as Row).rk = i + 1; });
  return out.sort((a, b) => (a as Row).rk - (b as Row).rk).map(({ size: _s, ...n }) => ({ ...(n as Omit<typeof n, 'size'> & { rk: number }), tg: targetOf(s, n.t) }));
}

/** Shares, calls bought, calls and puts sold, puts bought, the hedge: the same groups as Performance. `ps` when puts were sold in it. null = this account has no hedge. */
/** `by`: what each company made in the first four, to the cent, for the list of which ones moved. Never scaled: the parts of the positions themselves. */
function split(p: { usd: number; parts: Row; names: NameDay[] }, has: boolean, ps: boolean) { const x = p.parts, c = (v: number) => Math.round(v * 100) / 100, by = p.names.map((n) => [n.t, c(n.sh), c(n.cb), c(n.cs + n.ps), c(n.pb)]).filter((n) => n.slice(1).some((v) => v)); return { by, v: [x.sh, x.cb, x.cs + x.ps, x.pb, has ? x.he : null], tot: p.usd, ...(ps || x.ps ? { ps: 1 } : {}) }; }

/**
 * The hedge as a card, first among the positions (Nik, 30 Dec 2026). Never a company: it stays out of the count, the bets and the score. Plain numbers, the
 * page writes the words. null = nothing is held. `up` is the short that is still open; `sum` is the whole hedge since the day it went on, closed parts included.
 * `cov` = how much of what his companies lose it gives back when the fund falls 10%, in percent, and `loss` = that loss. null = they would not lose.
 */
function hedgeCard(s: Src, acct: Acct, h: Hedge, today: number) {
  const f = s.sd[h.who].forecast.hedge as Row; if (!h.short) return null;
  const L = (f.held?.legs ?? []) as Row[], avg = Number(f.short?.avg) || 0, row = s.holdings.find((x) => x.book_id === h.who && x.leg === 'hedge' && x.kind === 'share' && x.ticker === h.ticker && x.qty) as Row | undefined, was = row && row.value_before && row.qty ? row.value_before / row.qty : s.tape[h.ticker]?.prev ?? 0;
  const paid = Number(f.held?.paid) || 0, now = f.held?.now as number | null | undefined, K = L.map((l) => l.K as number), E = [...new Set(L.map((l) => String(l.ex)))].sort(), cv = cover(s, h, acct), at = (m: number) => Math.round(hedgeMove(h, m));
  return {
    px: r2(h.S), mv: was > 0 ? r4((h.S / was - 1) * 100) : 0, sh: h.short, avg: r2(avg), up: avg > 0 ? r4((1 - h.S / avg) * 100) : null, upD: avg > 0 ? Math.round((avg - h.S) * h.short) : null,
    o: L.length ? { n: h.calls + h.puts, k: h.calls && h.puts ? 'b' : h.puts ? 'p' : 'c', lo: Math.min(...K), hi: Math.max(...K), ex: E[0], ...(E.length > 1 ? { more: 1 } : {}), g: now != null && paid > 0 ? [r4((now / paid - 1) * 100), Math.round(now - paid)] : null } : null,
    day: Math.round(today), d: -Math.round(h.has), f10: at(-0.1), f20: at(-0.2), r10: at(0.1), cov: cv?.pct ?? null, loss: cv?.loss ?? null,
    since: h.since, sum: h.since ? Math.round(spanOf(s, acct, h.since, s.sd[acct].collar.sess as string).hedge) : null,
  };
}
function hedgeOf(s: Src, acct: Acct, today: number) {
  const h = hedge(s, acct); if (!h || h.state === 'none') return null;
  const f = s.sd[h.who].forecast.hedge as Row, row = (s.hedge ?? []).find((x: any) => x.book_id === h.who && !x.ended_on) as Row | undefined, cs = companies(s, acct), cv = cover(s, h, acct)!, held = (f.held?.legs ?? []) as Row[];
  const at = [0, 2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20], z = h.state === 'close' ? 'close' : h.state === 'start' ? 'start' : h.drift ? 'drift' : 'on';
  const big = h.has > h.asked, off = Math.round(Math.abs(h.has - h.asked)), n = (v: number) => Math.round(v).toLocaleString('en-US'), end = h.end ? md(h.end) : '', left = h.stay ? `${h.gone} trading ${h.gone === 1 ? 'day' : 'days'} on` : `${h.left} trading ${h.left === 1 ? 'day' : 'days'} left`, kind = h.calls ? 'Calls' : 'Puts', k0 = held[0], opts = h.calls + h.puts;
  const mv = f.short?.since ?? null, opt = f.held?.now != null ? f.held.now - f.held.paid : null, ks = [...new Set(held.map((l) => l.K))].sort((a, b) => a - b), kt = ks.length > 1 ? `$${ks[0]} to $${ks[ks.length - 1]}` : `$${ks[0]}`;
  const F = {
    short: ['Short', `${n(h.short)} ${h.ticker}`, `at $${Number(f.short?.avg ?? 0).toFixed(2)}${mv == null ? '' : `, ${money(mv, true)}`}`],
    held: opts ? [`${kind} held with it`, `${opts} at ${kt}`, `paid ${money(f.held.paid)}${opt == null ? '' : `, ${money(opt, true)}`}`] : ['Calls held with it', 'None', k0 ? '' : 'the short alone'],
    ends: h.stay ? ['Short ends', 'When you end it', h.since ? `on since ${md(h.since)}` : ''] : ['Short ends', end, left], falls: [`If ${h.ticker} falls 10%`, money(cv.made, true), z === 'start' ? 'what it would give back' : 'what it gives back'],
  };
  return {
    z, tk: h.ticker,
    long: z === 'on' ? h.stay ? 'It is where it should be. It stays on until you end it.' : `It is where it should be. Nothing to do until ${end}.` : z === 'drift' ? `The worst day of the past year would now cost ${h.test?.w != null ? `${money(-h.test.w)} with this hedge, over your $25K` : 'more than $25K across both accounts'}.` : z === 'start' ? `${h.ticker} had a day of 3% or more down. The system asks for ${n(h.asked)} delta for 20 trading days.` : `The 20 trading days are up and ${h.ticker} had no new 3% day, so the hedge has done its job.`,
    f: z === 'on' ? `It gives back ${money(cv.made)} if ${h.ticker} falls 10%` : z === 'drift' ? `It is −${n(h.has)}, the system asks for −${n(h.asked)}` : z === 'start' ? `It would give back ${money(cv.made)} if ${h.ticker} falls 10%` : 'The 20 trading days are up and there was no new 3% day',
    k: z === 'on' ? left : z === 'drift' ? `${n(off)} ${big ? 'too much' : 'too little'}` : z === 'start' ? `${n(h.asked)} to put on` : `${n(h.short)} to buy back`,
    gone: Math.min(20, h.gone), ...(h.stay ? { stay: 1 } : {}),
    R: z === 'on' ? [F.short, F.held, F.ends, F.falls] : z === 'drift' ? [[big ? 'Too much' : 'Too little', `${n(off)} delta`, `about ${n(off)} shares to ${big ? 'buy back' : 'short'}`], F.short, F.held, F.ends]
      : z === 'start' ? [['Short only', `${n(h.asked)} ${h.ticker}`, 'no calls'], [`${h.ticker} fell`, h.fell ? `${Math.abs(h.fell.q).toFixed(1)}%` : '', h.fell ? `on ${md(h.fell.d)}` : ''], ['It would end', end, 'after 20 trading days'], F.falls]
      : [['Buy back', `${n(h.short)} ${h.ticker}`, `short at $${Number(f.short?.avg ?? 0).toFixed(2)}`], ['The hedge made', row?.made == null ? 'Not in yet' : money(row.made, true), 'over 20 trading days'], F.held, ['It ended', end, '']],
    // the day of the account on screen at QQQ down 0, 2.5, ... 20%: its companies alone, and the hedge alone
    book: at.map((p) => Math.round(bookMove(cs, 'qqq', -p / 100))), made: at.map((p) => Math.round(hedgeMove(h, -p / 100))),
    card: hedgeCard(s, acct, h, today),
  };
}

export const sundial: Build = (s, acct) => {
  const c = s.sd[acct].collar, today = nyDate(s.now), N = names(s, acct, today), raw = c.names as Row[], nm = (n: Row) => called(s, n.t), m = c.metrics as Row, books = booksOf(acct) as string[];
  const d = dayOf(s, acct), w = weekOf(s, acct), mo = monthOf(s, acct), hd = (from: string) => s.legDays.some((l) => l[3] === 'hedge' && books.includes(l[0]) && l[1] >= from) || s.holdings.some((h) => h.leg === 'hedge' && books.includes(h.book_id));
  // small marks under the read, only when true. "Delta in danger" follows his own ranges, so the page works that one out
  const soon = raw.filter((n) => n.earnDays != null && n.earnDays >= 0 && n.earnDays <= 7).sort((a, b) => a.earnDays - b.earnDays), hot = raw.filter((n) => n.ivUsual > 0 && n.iv > n.ivUsual * 1.2).sort((a, b) => b.iv / b.ivUsual - a.iv / a.ivUsual).slice(0, 3);
  const ends = new Map<string, string[]>(); for (const n of raw) for (const l of n.putLegs ?? []) if (daysTo(today, l.ex) >= 0 && daysTo(today, l.ex) <= 30) { const a = ends.get(l.ex) ?? []; if (!a.includes(nm(n))) a.push(nm(n)); ends.set(l.ex, a); }
  const few = raw.filter((n) => n.shares >= 100 && n.puts < Math.floor(n.shares / 100)).sort((a, b) => (Math.floor(b.shares / 100) - b.puts) * b.price - (Math.floor(a.shares / 100) - a.puts) * a.price);
  const marks = [
    soon.length ? ['Earnings in the next week', list(soon.map(nm)), 'y'] : ['Earnings in the next week', 'None', ''],
    hot.length ? ['Volatility running high', list(hot.map(nm)), 'y'] : ['Volatility', 'Normal across the book', ''],
    ...[...ends.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, 2).map(([ex, a]) => [`Puts ending ${md(ex)}`, some(a), 'y']),
    few.length ? ['Fewer puts than shares', some(few.map(nm)), 'r'] : null,
  ].filter(Boolean);
  // more calls sold than the shares and calls he owns can cover, account by account
  const over = new Set<string>();
  for (const b of books) for (const t of new Set(s.holdings.filter((h) => h.book_id === b && h.leg === 'calls_sold').map((h) => h.ticker))) {
    const q = (l: string) => s.holdings.filter((h) => h.book_id === b && h.ticker === t && h.leg === l).reduce((x, h) => x + Math.abs(h.qty) * (h.kind === 'share' ? 1 : h.multiplier), 0);
    if (q('calls_sold') > q('shares') + q('calls_bought')) over.add(t);
  }
  const big = N.filter((n) => over.has(n.t)).map((n) => n.nm), shares = m.delta.shares as number, lose = mostYouCanLose(s, acct).lose, kb = c.kpi.bets as Row;
  // every call sold since the book began, from the trades: the board leaves out the companies he no longer holds
  const own = Math.round(s.trades.filter((x) => x.leg === 'calls_sold' && books.includes(x.book_id)).reduce((x, y) => x + (y.opens ? 1 : -1) * y.qty * y.price * y.multiplier, 0));
  // the puts he holds that end within 90 days, account by account, so the two accounts add up
  const floors = [...new Map(s.holdings.filter((h) => h.kind === 'put' && h.qty > 0 && h.leg !== 'hedge' && h.expiry && books.includes(h.book_id) && daysTo(today, h.expiry) >= 0 && daysTo(today, h.expiry) <= 90).sort((a, b) => (a.expiry! < b.expiry! ? -1 : 1)).map((h) => [h.ticker + h.expiry, h])).values()];
  const BM = [
    ['Max loss', `If every price went to zero while your puts last.${big.length ? ` ${some(big)} ${big.length > 1 ? 'have' : 'has'} more calls sold than shares, so a big rise there has no limit.` : ''}`, money(Math.max(0, lose))],
    ['No floor', 'Value of shares with no put under them', money(m.noFloor)],
    ['Puts bought', 'What the puts you hold cost, and what they are worth now', `${money(m.putCost)}, now ${money(c.kpi.putCost.worth)}`],
    ['Calls sold', 'Taken in on calls sold, less paid to buy back, since the book began', money(own)],
    ['Puts paid for', 'How much of what the puts cost the calls sold have paid for', m.putCost > 0 ? `${Math.round((own / m.putCost) * 100)}%` : 'No puts'],
    ['10% drop', 'The book if every price fell 10% at once', money(m.drop10)],
    ['Floor ends', 'Puts ending within 90 days', floors.length ? some(floors.map((f) => `${called(s, f.ticker)}, ${md(f.expiry!).replace(' ', '\u00a0')}`)) : 'None'],
    ['Calls protect', 'Calls still open, at what they would cost to buy back now, against the value of the shares. Ignores the puts.', shares > 0 ? `a ${Math.min(100, (c.kpi.callsKept.worth / shares) * 100).toFixed(1)}% drop` : 'No shares'],
    ['Delta', 'What the book moves like after its puts and calls, counted in shares', shares > 0 ? `${money(m.delta.usd)} of ${money(shares)} of shares (${Math.round((m.delta.usd / shares) * 100)}%)` : money(m.delta.usd)],
  ];
  // the board's groups, each company's part of the money in shares worked out here, so nothing is rounded twice
  const by = new Map(raw.filter((n) => n.shares > 0).map((n) => [n.t, n])), tot = (k: string) => [...by.values()].reduce((x, n) => x + Math.max(0, Number(n[k]) || 0), 0), worth = tot('value'), cost = tot('cost'), of = (t: string, k: string, all: number) => (all > 0 ? (100 * Math.max(0, Number(by.get(t)?.[k]) || 0)) / all : 0);
  const nb = new Map(betsOf(s, acct).map((b) => [b.id, b.n])), bets = (c.bets as Row[]).map((b) => { const T = b.names as string[]; return { id: b.id, ...(nb.has(b.id) ? { n: nb.get(b.id) } : {}), now: r4(T.reduce((x, t) => x + of(t, 'value', worth), 0)), was: r4(T.reduce((x, t) => x + of(t, 'cost', cost), 0)), ms: T.map((t) => [called(s, t), r4(of(t, 'value', worth))] as const).sort((x, y) => y[1] - x[1]) }; }).filter((b) => b.now > 0);
  const ps = (from: string) => s.legDays.some((l) => l[3] === 'puts_sold' && books.includes(l[0]) && l[1] >= from && l[1] <= d.day);
  // a hedge closed today still has its part of the day, so the parts add up
  const hz = hedgeOf(s, acct, d.parts.he), has = d.parts.he !== 0 || (!!hz && hd(d.day));
  return {
    v: 1, sess: d.day, count: N.length, read: readOf(s, raw, { usd: d.usd, pct: d.pct, on: d.day === today ? 'today' : `on ${wdl(d.day)}` }), marks,
    legs: { d: split(d, has, ps(d.day)), w: { ...split(w, hd(w.from), ps(w.from)), from: w.from }, m: { ...split(mo, hd(mo.from), ps(mo.from)), from: mo.from } },
    // where shares are added on the way up, for every call that is not covered yet
    steps: steps(s, acct, raw.map((n) => ({ t: n.t as string, price: Number(n.price), iv: n.ivUsual ?? n.iv ?? null, move: n.iv ?? n.ivUsual ?? n.iv1y ?? null }))),
    gone: Object.fromEntries([...new Set([d, w, mo].flatMap((x) => x.names.map((n) => n.t)))].filter((t) => !N.some((n) => n.t === t)).map((t) => [t, called(s, t)])),
    names: N, bets, corr: [kb.corr, kb.corrWas], score: [kb.v, kb.was], shares, calls: N.filter((n) => !n.sh).map((n) => n.nm), metrics: BM, hedge: hz,
    // what he set himself. The page asks the database again when it opens, so a change made a second ago is there
    views: Object.fromEntries(Object.entries(s.views ?? {}).map(([t, x]: [string, any]) => [x.ticker ?? t, { v: x.view == null ? null : VIEW[x.view], lo: x.fair_low, hi: x.fair_high }])),
    rg: Object.fromEntries((s.viewRanges ?? []).map((x) => [String(VIEW[x.view]), [Number(x.keep_low), Number(x.keep_high)]])),
    notes: (s.notes ?? []).filter((x: any) => books.includes(x.book_id) && !x.done_at && !x.removed_at).map((x: any) => ({ id: x.id, b: x.book_id, t: x.ticker, x: x.text })),
    // where a new note goes in Together: the account that holds more of the company
    book: Object.fromEntries(N.map((n) => { const v = (b: string) => s.holdings.filter((h) => h.book_id === b && h.ticker === n.t && h.leg !== 'hedge').reduce((x, h) => x + Math.abs(h.value), 0); return [n.t, acct === 'T' ? (v('S') >= v('N') ? 'S' : 'N') : acct]; })),
  };
};
