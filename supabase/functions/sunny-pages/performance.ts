/**
 * Performance: what each company and each part (shares and calls bought, calls sold, puts bought, the hedge) made, per
 * day, month, year, since the start and since the hedge went on.
 *
 * Every figure comes from the one sum all pages share (`dayOf`, `spanOf`): a day IBKR has reported is IBKR's record and
 * never changes, a day it has not reported yet is Sundial's live board. Dividends, interest and fees are not part of the
 * four parts, so they stand in one line under the card. A new week, month, quarter or year starts by itself with its
 * first trading day.
 */
import { booksOf, dayOf, money, nameOf, nyParts, spanOf, sum, type Acct, type Build, type Src } from './src.ts';

const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MOL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const utc = (d: string) => new Date(`${d}T12:00:00Z`);
const md = (d: string) => `${MO[+d.slice(5, 7) - 1]} ${+d.slice(8)}`;
const add = (d: string, n: number) => { const x = utc(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const monday = (d: string) => add(d, -((utc(d).getUTCDay() + 6) % 7));
const hm = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')}`;
const R = Math.round;

/** The design's sectors. A company's own industry decides first, then its market sector. */
const SECTORS: [string, RegExp][] = [
  ['Bonds', /bond|treasur/i], ['Funds', /index fund|etf/i], ['Technology', /software|semicond|technology|^ai$|chips/i], ['Financials', /payment|financ|bank|insur/i], ['Health', /health|biotech|pharma/i],
  ['Media', /media|internet$|communication|telecom/i], ['Energy', /energy|uranium|oil/i], ['Industrials', /space|industr|mobility|defense|transport|aero/i], ['Consumer', /apparel|consumer|auto|retail|home/i],
  ['Utilities', /utilit/i], ['Real estate', /real estate/i], ['Materials', /material/i],
];
/** Companies whose row names no industry yet, and Alibaba, which the design counts as a consumer company. */
const KNOWN: Record<string, string> = { NOW: 'Technology', LCID: 'Consumer', LEN: 'Consumer', MRNA: 'Health', AIG: 'Financials', BABA: 'Consumer' };
export function sectorOf(s: Src, t: string): string {
  if (KNOWN[t]) return KNOWN[t];
  const c = s.companies[t], own = s.names[t]?.sector as string | undefined;
  for (const x of [own, c?.industry, c?.sector]) { const f = x && SECTORS.find(([, re]) => re.test(x)); if (f) return f[0]; }
  return c?.kind === 'etf' ? 'Funds' : 'Other';
}
/** Funds keep their ticker (TLT, SPY); companies go by name. */
export const label = (s: Src, t: string) => (s.companies[t]?.kind === 'etf' ? t : nameOf(s, t));

/** One company on one day: made by shares and calls bought / by calls and puts sold / by puts bought, the same three realized, the money in it at the close, and what was put in and taken out. */
interface Row { m: number[]; r: number[]; v: number; buy: number; sell: number; ps: boolean; cb: boolean }
const PI: Record<string, number> = { shares: 0, calls_bought: 0, calls_sold: 1, puts_sold: 1, puts_bought: 2 };

function days(s: Src, acct: Acct) {
  const books = booksOf(acct) as string[], last = dayOf(s, acct), D = new Map<string, Map<string, Row>>(), HE = new Map<string, number[]>(), filled = new Set<string>();
  const on = (d: string) => { let m = D.get(d); if (!m) D.set(d, (m = new Map())); return m; };
  const at = (d: string, t: string) => { const m = on(d); let r = m.get(t); if (!r) m.set(t, (r = { m: [0, 0, 0], r: [0, 0, 0], v: 0, buy: 0, sell: 0, ps: false, cb: false })); return r; };
  const mark = (r: Row, leg: string, cash: number) => { if (leg === 'puts_sold') r.ps = true; if (leg === 'calls_bought') r.cb = true; if (PI[leg] !== 1) { if (cash < 0) r.buy -= cash; else r.sell += cash; } };
  for (const [b, d, t, leg, , value, cash, , made, realized] of s.legDays) {
    if (!books.includes(b) || d > last.day) continue;
    if (d === last.day) filled.add(b);
    if (leg === 'hedge') { on(d); const h = HE.get(d) ?? [0, 0]; HE.set(d, [h[0] + made, h[1] + realized]); continue; }
    const r = at(d, t), i = PI[leg];
    r.m[i] += made; r.r[i] += realized; mark(r, leg, cash);
    if (i !== 1) r.v += value;
  }
  // the last day until IBKR has reported it: Sundial's companies, and the day's own trades for what was realized and put in
  if (!last.closed) {
    let hr = 0; on(last.day).forEach((r) => { r.m = [0, 0, 0]; });
    for (const x of s.trades) {
      if (x.day !== last.day || !books.includes(x.book_id) || filled.has(x.book_id)) continue;
      if (x.leg === 'hedge') { hr += x.realized ?? 0; continue; }
      const r = at(last.day, x.ticker); r.r[PI[x.leg]] += x.realized ?? 0; mark(r, x.leg, x.cash);
    }
    for (const n of last.names) { const r = at(last.day, n.t); r.m = [n.sh + n.cb, n.cs + n.ps, n.pb]; if (n.ps) r.ps = true; if (n.cb) r.cb = true; }
    if (last.hedge || hr) HE.set(last.day, [last.hedge, hr]);
  }
  return { D, HE, list: [...D.keys()].sort(), last };
}

export const performance: Build = (s, acct) => {
  const { D, HE, list, last } = days(s, acct), books = booksOf(acct) as string[], now = nyParts(s.now), board = s.sd[acct].collar;
  if (!list.length) return { P: [], co: [], secs: [] };
  const sess = last.day, live = board.state === 'open' && sess === now.day, isToday = sess === now.day, prevOf = (d: string): string | null => list[list.indexOf(d) - 1] ?? null;

  // ---- the companies: the biggest first, the ones no longer held last
  const info = new Map((board.names as any[]).map((n) => [n.t as string, n])), moved = new Map<string, number>();
  D.forEach((m) => m.forEach((r, t) => { if (r.v || r.m.some(Boolean) || r.r.some(Boolean)) moved.set(t, (moved.get(t) ?? 0) + sum(r.m, Math.abs)); }));
  const T = [...moved.keys()].sort((a, b) => (info.get(b)?.money ?? -1) - (info.get(a)?.money ?? -1) || moved.get(b)! - moved.get(a)!), ix = new Map(T.map((t, i) => [t, i]));
  const secs = [...new Set([...SECTORS.map(([n]) => n), 'Other'])].filter((n) => T.some((t) => sectorOf(s, t) === n));
  const co = T.map((t) => {
    const n = info.get(t), H = s.holdings.filter((h) => h.ticker === t && books.includes(h.book_id) && h.qty !== 0 && h.leg !== 'hedge');
    const put = H.filter((h) => h.leg === 'puts_bought').sort((a, b) => b.strike! - a.strike!)[0], call = H.filter((h) => h.leg === 'calls_sold').sort((a, b) => a.strike! - b.strike! || (a.expiry! < b.expiry! ? -1 : 1))[0];
    return { t, n: label(s, t), s: secs.indexOf(sectorOf(s, t)), w: n?.money ?? null, sh: n?.shares ?? 0, av: n?.shares ? n.avgCost ?? null : null, px: n?.price ?? s.tape[t]?.px ?? s.closes[t]?.at(-1)?.[1] ?? null, put: put?.strike ?? null, call: call ? [call.strike, `${MO[+call.expiry!.slice(5, 7) - 1]} ${call.expiry!.slice(0, 4)}`] : null };
  });

  // ---- one period
  const HP = (s.hedge ?? []).slice().sort((a, b) => (a.started_on < b.started_on ? -1 : 1));
  const Q = new Map(s.closes.QQQ ?? []), qqq = (d: string | null) => (d == null ? null : Q.get(d) ?? (d === sess ? s.tape.QQQ?.px ?? null : null));
  type Grp = { l: string; d: string[] };
  function period(k: string, t: string, title: string, cap: string, cnt: string, ds: string[], groups: Grp[]) {
    const from = ds[0], to = ds[ds.length - 1], inP = (d: string) => d >= from && d <= to, c: any[] = [], G = groups.map(() => [0, 0, 0]);
    let ps = false, cb = false;
    for (const tk of T) {
      const g = groups.map((q) => { const o = [0, 0, 0]; for (const d of q.d) { const r = D.get(d)?.get(tk); if (r) for (let i = 0; i < 3; i++) o[i] += r.m[i]; } return o; }), rz = [0, 0, 0], p0 = prevOf(from);
      let any = false, held = 0, cap0 = 0, v = p0 ? D.get(p0)?.get(tk)?.v ?? 0 : 0, flow = v;
      /* The money in it: what it was worth when the period began. When more was put in or some was taken out on the way,
         the average of what was in it on the days it was held: money put in is never a gain, and a company held for two
         days is not blown up. Calls and puts sold alone have no money in them, so no percent. */
      for (const d of ds) {
        const r = D.get(d)?.get(tk), buy = r?.buy ?? 0;
        if (r) { any ||= r.v !== 0 || r.m.some(Boolean) || r.r.some(Boolean); for (let i = 0; i < 3; i++) rz[i] += r.r[i]; ps ||= r.ps; cb ||= r.cb; }
        if (v > 0 || buy > 0) { flow += buy; held++; cap0 += flow > 0 ? flow : v; }
        if (r) { flow -= r.sell; v = r.v; if (v <= 0) flow = 0; }
      }
      if (!any) continue;
      g.forEach((o, i) => o.forEach((x, j) => { G[i][j] += x; }));
      c.push([ix.get(tk), held && cap0 > 0 ? R(cap0 / held) : null, g.map((o) => R(o[0])), g.map((o) => R(o[1])), g.map((o) => R(o[2])), rz.map(R)]);
    }
    const tot = { sh: G.map((o) => R(o[0])), ca: G.map((o) => R(o[1])), pu: G.map((o) => R(o[2])), he: groups.map((q) => R(sum(q.d, (d) => HE.get(d)?.[0] ?? 0))) };
    // each part is the shared sum to the dollar: what rounding the groups leaves over goes to the last one
    const span = k === 'day' ? last : spanOf(s, acct, from, to), sp = span.parts, fix = (a: number[], want: number) => { a[a.length - 1] += want - sum(a, (x) => x); };
    fix(tot.ca, sp.cs + sp.ps); fix(tot.pu, sp.pb); fix(tot.he, sp.he); fix(tot.sh, span.usd - sp.cs - sp.ps - sp.pb - sp.he);
    // own money: what the account was worth when the period began, and what was put in since (a deposit is not a gain)
    const acc = s.accountDays.filter((a) => books.includes(a.book_id) && inP(a.day)), base = (span.own ?? 0) + sum(acc, (a) => a.moved_in);
    // the hedge tab goes day by day (the day itself: by the hour, or only its end)
    const st: number[] = [], he: number[] = [];
    for (const d of ds) { let x = 0; D.get(d)?.forEach((r) => { x += r.m[0] + r.m[1] + r.m[2]; }); st.push(R(x)); he.push(R(HE.get(d)?.[0] ?? 0)); }
    if (inP(sess)) { st[st.length - 1] = last.usd - last.hedge; he[he.length - 1] = last.hedge; }
    st[st.length - 1] += span.usd - span.hedge - sum(st, (x) => x); he[he.length - 1] += span.hedge - sum(he, (x) => x);
    const runs = HP.filter((h) => books.includes(h.book_id)).map((h) => {
      const a = ds.findIndex((d) => d >= h.started_on), e = h.ended_on ? ds.filter((d) => d <= h.ended_on).length - 1 : ds.length - 1;
      if (a < 0 || e < a) return null;
      const on = !h.ended_on && ds[e] === sess, q0 = qqq(prevOf(ds[a])), q1 = qqq(ds[e]);
      return { a, e, on, d: k === 'day' ? title : `${md(ds[a])}${on ? ' to today' : a === e ? '' : ` to ${md(ds[e])}`}`, qq: q0 && q1 ? R((q1 / q0 - 1) * 1000) / 10 : null };
    }).filter(Boolean);
    const p0 = prevOf(from);
    return {
      k, t, title, cap, cnt, lab: groups.map((g) => g.l), base: base > 0 ? R(base) : null, tot, c, rh: R(sum(ds, (d) => HE.get(d)?.[1] ?? 0)),
      sl: ps ? 'Calls and puts sold' : 'Calls sold', sn: cb ? 'Shares and calls bought' : 'Shares', apart: apart(sum(acc, (a) => a.dividends), sum(acc, (a) => a.interest), sum(acc, (a) => a.fees), books.length),
      H: { st, he, runs, from: k !== 'day' ? md(from) : p0 ? md(p0) : '', to: k !== 'day' && to === sess ? 'today' : md(to) },
    };
  }

  // ---- the periods
  const mo = sess.slice(0, 7), yr = sess.slice(0, 4), thisWeek = monday(now.day), wd = WL[utc(sess).getUTCDay()], mName = MOL[+mo.slice(5) - 1];
  const weeks = (ds: string[]): Grp[] => {
    const g: Grp[] = [];
    for (const d of ds) { const z = g[g.length - 1]; if (z && monday(z.d[0]) === monday(d)) z.d.push(d); else g.push({ l: '', d: [d] }); }
    g.forEach((q) => { const a = q.d[0], b = q.d[q.d.length - 1]; q.l = monday(a) === thisWeek ? 'This week' : a === b ? md(a) : `${md(a)} to ${a.slice(5, 7) === b.slice(5, 7) ? +b.slice(8) : md(b)}`; });
    return g;
  };
  const by = (ds: string[], key: (d: string) => string): Grp[] => { const g: Grp[] = []; for (const d of ds) { const l = key(d), z = g[g.length - 1]; if (z?.l === l) z.d.push(d); else g.push({ l, d: [d] }); } return g; };
  const n = (k: number, w: string) => `${k} ${w}${k === 1 ? '' : 's'}`;

  const dayT = `${wd.slice(0, 3)}, ${md(sess)}`;
  const day = period('day', 'Day', dayT, isToday ? 'Made today' : `Made on ${wd}`, live ? 'so far today' : 'the whole day', [sess], [{ l: live ? `now ${hm(now.min)}` : dayT, d: [sess] }]);
  hours(s, books, day, sess, live, now.min, T);
  const mds = list.filter((d) => d.startsWith(mo)), same = now.day.startsWith(mo), yds = list.filter((d) => d.startsWith(yr)), sameY = now.day.startsWith(yr);
  const P: any[] = [
    day,
    period('month', 'Month', `${mName} ${yr}`, same ? 'Made this month' : `Made in ${mName}`, `${n(mds.length, 'trading day')}${same ? ' so far' : ''}`, mds, weeks(mds)),
    period('year', 'Year', yr, sameY ? 'Made this year' : `Made in ${yr}`, `${MOL[+yds[0].slice(5, 7) - 1]} to ${sameY ? 'today' : mName}`, yds, by(yds, (d) => MO[+d.slice(5, 7) - 1])),
    period('all', 'Since start', `${MOL[+list[0].slice(5, 7) - 1]} ${list[0].slice(0, 4)} to today`, 'Made since the start', n(new Set(list.map((d) => d.slice(0, 7))).size, 'month'), list, by(list, (d) => `Q${Math.ceil(+d.slice(5, 7) / 3)} \u2019${d.slice(2, 4)}`)),
  ];
  const h = HP[HP.length - 1], hds = h ? list.filter((d) => d >= h.started_on && (!h.ended_on || d <= h.ended_on)) : [];   // the same dates on every account
  if (hds.length) P.push(period('hedge', 'Hedge on', `${md(h.started_on)} to ${h.ended_on ? md(h.ended_on) : 'today'}`, h.ended_on ? 'Made while the hedge was on' : 'Made since the hedge went on', n(hds.length, 'trading day'), hds, weeks(hds)));
  return { co, secs, P };
};

/** Dividends, interest and fees are not in the four parts: one plain line says what they were. */
function apart(dv: number, it: number, fe: number, books: number): string | null {
  const paid = [it <= -1 ? `${money(-it)} in interest` : '', fe <= -1 ? `${money(-fe)} in fees` : '', dv <= -1 ? `${money(-dv)} in dividends` : ''].filter(Boolean), got = [dv >= 1 ? `${money(dv)} in dividends` : '', it >= 1 ? `${money(it)} in interest` : ''].filter(Boolean);
  if (!paid.length && !got.length) return null;
  const j = (a: string[]) => (a.length > 2 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a.join(' and '));
  return `Apart from this, the account${books > 1 ? 's' : ''} ${[paid.length ? `paid ${j(paid)}` : '', got.length ? `got ${j(got)}` : ''].filter(Boolean).join(' and ')}.`;
}

/** The day by the hour, from the account's own readings every 5 minutes (`account_ticks`). Without them the day stays one group. */
function hours(s: Src, books: string[], P: any, sess: string, live: boolean, nowMin: number, T: string[]) {
  const K: [string, number][] = [['shares', 0], ['calls_bought', 0], ['calls_sold', 1], ['puts_sold', 1], ['puts_bought', 2], ['hedge', 3]];
  const tk = (s.ticks ?? []).filter((x) => books.includes(x.book_id)).map((x) => ({ ...x, ...nyParts(x.at) })).filter((x) => x.day === sess && x.min >= 570).sort((a, b) => a.min - b.min);
  if (books.some((b) => !tk.some((x) => x.book_id === b))) return;
  const end = live ? nowMin : Math.min(960, Math.max(...tk.map((x) => x.min))), marks: number[] = [];
  for (let m = 630; m < end - 4; m += 60) marks.push(m);
  marks.push(end);
  const read = (m: number, f: (x: any) => number[]) => { const o = [0, 0, 0, 0]; for (const b of books) { const x = tk.filter((q) => q.book_id === b && q.min <= m + 2).at(-1); if (x) f(x).forEach((v, i) => { o[i] += v; }); } return o; };
  // what was made up to each mark, and the last mark is the day's own total
  const steps = (fin: number[], at: (m: number) => number[]) => { const cum = marks.map((m, i) => (i === marks.length - 1 ? fin : at(m).map(R))); return fin.map((_, j) => cum.map((c, i) => c[j] - (i ? cum[i - 1][j] : 0))); };
  const [sh, ca, pu, he] = steps([P.tot.sh[0], P.tot.ca[0], P.tot.pu[0], P.tot.he[0]], (m) => read(m, (x) => { const o = [0, 0, 0, 0]; K.forEach(([k, i]) => { o[i] += Number(x[k]) || 0; }); return o; }));
  P.lab = marks.map((_, i) => (live && i === marks.length - 1 ? `now ${hm(nowMin)}` : hm(570 + i * 60)));
  P.tot = { sh, ca, pu, he }; P.cnt = live ? 'so far today' : 'the day by the hour';
  P.H.st = marks.map((_, i) => sh[i] + ca[i] + pu[i]); P.H.he = he.slice(); P.H.from = '9:30'; P.H.to = live ? 'now' : 'close';
  P.H.runs.forEach((r: any) => { r.a = 0; r.e = marks.length - 1; });
  // one company by the hour only when the readings carry the companies; else it stays the whole day (c[2..4] keep one value)
  const bc = tk.filter((x) => x.by_company); if (!bc.length) return;
  const cAt = (t: string, m: number) => { const o = [0, 0, 0]; for (const b of books) { const x = bc.filter((q) => q.book_id === b && q.min <= m + 4).at(-1)?.by_company?.[t]; if (x) for (const k of Object.keys(PI)) o[PI[k]] += Number(x[k]) || 0; } return o; };
  for (const c of P.c) { const z = steps([c[2][0], c[3][0], c[4][0]], (m) => cAt(T[c[0]], m)); c[2] = z[0]; c[3] = z[1]; c[4] = z[2]; }
}
