/** Part 1 of the lower Home page, and the outside numbers used further down: markets, sectors, the economy, inflation, what is coming. */
import { dayOf, monthOf, nameOf, nyDate, spanOf, sum, weekOf, type Src } from './src.ts';
import { bookMove, companies, hedge, hedgeMove, ownMoney } from './forecast-sums.ts';
import { clock, early, holiday, mon, monL, nextDay, plus, prevDay, trading, wd, wdl, wmd, md, type Mo } from './blend-cal.ts';
import { and, closeOn, closes, corr, few, many, moves, Num, pc, plans, quote, r1, r2, r4, weekMove, words, type Basis, type Ctx } from './blend-base.ts';

const com = (v: number, dp = 0) => v.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const pts = (v: number) => `${Math.abs(v) < 0.005 ? '' : v < 0 ? '−' : '+'}${Math.abs(v).toFixed(2)} points`;
/** The 2-year rate has no free live price: the Fed's daily number, one or two days old. */
const DGS2 = (s: Src) => (s.fred.DGS2 ?? []) as [string, number][];
const spark = (L: [string, number][], live?: { px: number | null; on: string | null }) => { const a = L.slice(-22).map((p) => p[1]); if (live?.px != null && live.on && L.length && live.on > L[L.length - 1][0]) { a.push(live.px); if (a.length > 22) a.shift(); } else if (live?.px != null && a.length) a[a.length - 1] = live.px; return a.length > 4 ? a.map((v) => +v.toPrecision(6)) : []; };

// ---- how a move is said ----
type Tense = 'now' | 'past' | 'week';
const size = (m: number, little: number, lot: number) => (Math.abs(m) < little ? ' a little' : Math.abs(m) >= lot ? ' a lot' : '');
/** Up, down or hardly moving, in the tense of the hour. */
function stocks(m: number, t: Tense) {
  if (Math.abs(m) < 0.1) return t === 'now' ? 'Stocks are about flat' : t === 'past' ? 'Stocks closed about flat' : 'Stocks ended the week about flat';
  const z = t === 'week' ? size(m, 1, 3) : size(m, 0.5, 1.5), up = m > 0;
  return t === 'now' ? `Stocks are ${up ? 'up' : 'down'}${z}` : t === 'past' ? `Stocks closed ${z ? `${z.trim()} ` : ''}${up ? 'higher' : 'lower'}` : `Stocks ${up ? 'rose' : 'fell'}${z} this week`;
}
function rates(p: number, t: Tense) { const flat = Math.abs(p) < (t === 'week' ? 0.03 : 0.015); return `interest rates ${flat ? (t === 'now' ? 'are barely moving' : 'barely moved') : t === 'now' ? (p > 0 ? 'are up' : 'are down') : p > 0 ? 'rose' : 'fell'}`; }
/** "Oil and gold rose, the dollar barely moved." Things that went the same way share a verb. */
function others(L: { n: string; m: number | null; flat: number }[], t: Tense) {
  const has = L.filter((x) => x.m != null) as { n: string; m: number; flat: number }[]; if (!has.length) return '';
  const g: { v: string; n: string[] }[] = [];
  for (const x of has) { const v = Math.abs(x.m) < x.flat ? '0' : x.m > 0 ? '+' : '-', w = g.find((q) => q.v === v); if (w) w.n.push(x.n); else g.push({ v, n: [x.n] }); }
  const say = g.map((q) => { const many = q.n.length > 1; return `${and(q.n)} ${q.v === '0' ? (t === 'now' ? `${many ? 'are' : 'is'} barely moving` : 'barely moved') : t === 'now' ? `${many ? 'are' : 'is'} ${q.v === '+' ? 'higher' : 'lower'}` : q.v === '+' ? 'rose' : 'fell'}`; });
  const out = say.length === 1 ? say[0] : `${say.slice(0, -1).join(', ')}${say.length > 2 || say[0].includes(' and ') ? ',' : ''} and ${say[say.length - 1]}`;
  return `${out[0].toUpperCase()}${out.slice(1)}.`;
}
const ten = (x: Ctx, k: Basis) => { const L = closes(x.s, '^TNX'), px = quote(x.s, '^TNX').px, b = k === 'w' ? closeOn(L, x.base) : closeOn(L, prevDay(x.sess)); return px != null && b != null ? px - b : null; };
const move = (x: Ctx, t: string, k: Basis) => (k === 'w' ? weekMove(x, t) : quote(x.s, t).d);

export function world(x: Ctx, mo: Mo) {
  const { s, a } = x, k: Basis = mo === 'weekend' ? 'w' : 'd', T: Tense = mo === 'open' || mo === 'pre' ? 'now' : mo === 'post' ? 'past' : 'week';
  const fut: [string, string][] = [['QQQ', 'NQ=F'], ['SPY', 'ES=F'], ['IWM', 'RTY=F']];
  /** Before the bell the four cards point to the open: the funds' own early prices, or the futures. */
  const ext = (t: string) => { const m = s.market[t], q = quote(s, fut.find((f) => f[0] === t)![1]); return m?.pre_change_pct != null && m.ext_time && nyDate(m.ext_time) === x.day ? +m.pre_change_pct : q.on === x.day ? q.d : null; };
  const pt = mo === 'pre' && (ext('SPY') != null || ext('QQQ') != null);
  const ix = (t: string) => (pt ? ext(t) : move(x, t, k));
  const y10 = ten(x, k), eu = ['^GDAXI', '^FTSE'].map((t) => (k === 'w' || quote(s, t).on === (mo === 'pre' ? x.day : x.sess) ? move(x, t, k) : null)).filter((v) => v != null) as number[];
  const as = ['^N225', '^HSI', '000001.SS'].map((t) => (quote(s, t).on === x.day ? quote(s, t).d : null)).filter((v) => v != null) as number[];
  const side = (v: number[]) => (v.length < 2 ? null : v.every((q) => q > 0.1) ? '+' : v.every((q) => q < -0.1) ? '-' : v.every((q) => Math.abs(q) <= 0.1) ? '0' : 'x');
  const three = [{ n: 'oil', m: move(x, 'CL=F', k), flat: k === 'w' ? 1 : 0.4 }, { n: 'gold', m: move(x, 'GC=F', k), flat: k === 'w' ? 0.5 : 0.2 }, { n: 'the dollar', m: move(x, 'DX-Y.NYB', k), flat: k === 'w' ? 0.3 : 0.12 }];
  const spy = mo === 'pre' && !pt ? null : ix('SPY');
  let w1 = '', w2 = '';
  if (mo === 'pre') {
    const short = dowFirst(x.day) && shortWeek(x.day), f = spy ?? 0;
    w1 = spy == null ? 'Markets open at 9:30.' : `US futures are ${Math.abs(f) < 0.1 ? 'about flat' : f > 0 ? 'higher' : 'lower'}${short ? ' to start a short week' : ' before the open'}.`;
    const A = side(as), E = side(eu), word = (q: string, n: string) => (q === '+' ? `${n} rose` : q === '-' ? `${n} fell` : q === '0' ? `${n} barely moved` : `${n} was mixed`), wordE = (q: string) => (q === '+' ? 'Europe is up' : q === '-' ? 'Europe is down' : q === '0' ? 'Europe is flat' : 'Europe is mixed');
    const both = [A ? word(A, 'Asia') : '', E ? wordE(E) : ''].filter(Boolean);
    w2 = `${both.length ? `${both.join(', ')}. ` : ''}${others(three.slice(0, 2), 'now')}`;
  } else {
    const both = spy != null && y10 != null && Math.abs(spy) >= 0.1 && Math.abs(y10) >= (k === 'w' ? 0.03 : 0.015) && Math.sign(spy) === Math.sign(y10);
    w1 = spy == null ? 'Markets are quiet.' : `${stocks(spy, T)}${y10 == null ? '' : both ? `, and so ${T === 'now' ? 'are' : 'did'} interest rates` : ` and ${rates(y10, T)}`}.`;
    const E = side(eu), same = spy != null && ((E === '+' && spy > 0.1) || (E === '-' && spy < -0.1));
    w2 = mo === 'open' ? `${E ? `Europe is ${E === '+' ? 'up' : E === '-' ? 'down' : E === '0' ? 'flat' : 'mixed'}${same ? ' too' : ''}. ` : ''}${others(three.slice(0, 2), T)}` : others(three, T);
  }

  // the book against the market: four cards. His percent is of the account's own money, the same sum as the top of Home
  const est = s.home[a], live = mo === 'pre' && est?.p?.account?.estimated && nyDate(est.at) === x.day ? est.p.account.today?.pct : null;
  const mine = pt ? live : mo === 'weekend' ? weekOf(s, a).pct : dayOf(s, a).pct, mb = monthOf(s, a), first = `${x.sess.slice(0, 7)}-01`;
  const days = [...new Set(s.accountDays.filter((d) => d.market_open && d.day < x.sess && x.books.includes(d.book_id)).map((d) => d.day))].slice(-21);
  let lvl = 100; const bookLine = [100]; for (const d of [...days, x.sess]) { lvl *= 1 + (spanOf(s, a, d, d).pct ?? 0) / 100; bookLine.push(r2(lvl)); }
  const month = (t: string) => { const L = closes(s, t), b = closeOn(L, plus(first, -1)), q = quote(s, t).px; return b && q ? (q / b - 1) * 100 : null; };
  const MKC = [{ n: 'Your book', sub: `all ${x.N.length} companies`, v: mine, m: mb.pct, sp: bookLine }, ...([['QQQ', 'Nasdaq 100'], ['SPY', 'S&P 500'], ['IWM', 'small companies']] as const).map(([t, sub]) => ({ n: t, sub, v: ix(t), m: month(t), sp: spark(closes(s, t), quote(s, t)) }))]
    .filter((c) => c.v != null).map((c) => ({ ...c, v: r4(c.v!), m: c.m == null ? null : r4(c.m) }));
  const mlab = x.day.slice(0, 7) === x.sess.slice(0, 7) ? 'This month' : monL(x.sess);

  // Markets
  const row = (n: string, sub0: string, t: string, f: (v: number) => string, wk: boolean, rate = false) => {
    // a price from an earlier day says which one
    const q = quote(s, t), L = closes(s, t), d = wk ? weekMove(x, t) : q.d, sub = !wk && q.on && q.on < x.sess ? `on ${wd(q.on)}` : sub0; if (q.px == null || d == null) return null;
    if (rate) { const p = ten(x, wk ? 'w' : 'd'); return p == null ? null : { n, s: sub, v: f(q.px), d: pts(p), z: 0, sp: spark(L, q) }; }
    return { n, s: sub, v: f(q.px), d: pc(d), z: Math.abs(d) < 0.05 ? 0 : d > 0 ? 1 : -1, sp: spark(L, q) };
  };
  const ix0 = (v: number) => com(v), W = mo === 'weekend', L2 = DGS2(s), l2 = L2[L2.length - 1], b2 = l2 && (W ? closeOn(L2, x.base) : L2[L2.length - 2]?.[1]);
  const also = [l2 && b2 != null ? { n: '2-year rate', s: l2[0] === x.sess ? 'US Treasury' : `on ${md(l2[0])}`, v: `${l2[1].toFixed(2)}%`, d: pts(l2[1] - b2), z: 0, sp: spark(L2) } : null, row('Euro', 'in dollars', 'EURUSD=X', (v) => `$${v.toFixed(3)}`, W), row('Copper', 'a pound', 'HG=F', (v) => `$${v.toFixed(2)}`, W), row('Bitcoin', 'trades 24/7', 'BTC-USD', (v) => `$${com(v)}`, W)].filter(Boolean);
  const JP = row('Nikkei', 'Japan', '^N225', ix0, W), HK = row('Hang Seng', 'Hong Kong', '^HSI', ix0, W), CN = row('Shanghai', 'China', '000001.SS', ix0, W), KR = row('Kospi', 'Korea', '^KS11', ix0, W) ?? row('Nifty 50', 'India', '^NSEI', ix0, W);
  const DE = row('DAX', 'Germany', '^GDAXI', ix0, W), GB = row('FTSE 100', 'UK', '^FTSE', ix0, W), FR = row('CAC 40', 'France', '^FCHI', ix0, W), EZ = row('Stoxx 50', 'Euro area', '^STOXX50E', ix0, W);
  const shut = clock(early(x.sess) ? '13:00' : '16:00');
  const post = (t: string) => { const m = s.market[t]; return m?.post_change_pct != null && m.post_price != null && m.ext_time && nyDate(m.ext_time) >= x.sess ? { px: +m.post_price, d: +m.post_change_pct } : null; };
  const rep = new Map(reports(x).map((r) => [r.t, r.d]));
  const aft = (t: string, n: string, sub: string) => { const p = post(t); return p ? { n, s: sub, v: `$${com(p.px, 2)}`, d: pc(p.d), z: Math.abs(p.d) < 0.05 ? 0 : p.d > 0 ? 1 : -1, sp: spark(closes(s, t)) } : null; };
  const after = () => { const L = x.N.filter((n) => post(n.t) && n.t !== 'SPY').sort((p, q) => (rep.get(q.t) === nextDay(x.sess) ? 1 : 0) - (rep.get(p.t) === nextDay(x.sess) ? 1 : 0) || Math.abs(post(q.t)!.d) - Math.abs(post(p.t)!.d)).slice(0, 2); return [...L.map((n) => aft(n.t, n.nm, rep.get(n.t) === nextDay(x.sess) ? 'reports tomorrow' : '')), aft('QQQ', 'QQQ', 'Nasdaq 100'), aft('SPY', 'SPY', 'S&P 500')].filter(Boolean); };
  const eurOpen = x.min < 11 * 60 + 30;
  const OV = (mo === 'pre' ? [{ t: 'Asia', s: ' / closed', R: [JP, HK, CN, KR] }, { t: 'Europe', s: eurOpen && trading(x.day) ? ' / open' : '', R: [DE, GB, FR, EZ] }, { t: 'Also moving', s: '', R: also }]
    : mo === 'open' ? [{ t: 'Europe', s: eurOpen ? ' / open' : ' / closed', R: [DE, GB, FR, EZ] }, { t: 'Also moving', s: '', R: also }]
    : mo === 'post' ? [{ t: 'After hours', s: ` / since ${shut}`, R: after() }, { t: 'Also moving', s: '', R: also }]
    : [{ t: 'Rest of the world', s: ' / the week', R: [JP, HK, DE, GB] }, { t: 'Also moving', s: ' / the week', R: also }]).map((g) => ({ ...g, R: g.R.filter(Boolean) })).filter((g) => g.R.length);
  const since = prevDay(x.day) === plus(x.day, -1) ? 'yesterday' : wdl(prevDay(x.day));
  return { pt, w1, w2, MKC, mlab, OV, wS: mo === 'pre' ? `overnight, since ${since}’s close` : mo === 'post' ? 'at the close' : mo === 'weekend' ? 'this week' : words(x, 'd').on };
}
const dowFirst = (d: string) => trading(d) && prevDay(d) < plus(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
export const weekDays = (d: string) => { const m = plus(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7)); return [0, 1, 2, 3, 4].map((i) => plus(m, i)); };
export const shortWeek = (d: string) => weekDays(d).some((q) => !trading(q) || early(q));

/** The eleven sectors, best first: the sector fund's own move, its companies sized by what they are worth. */
export function sectors(x: Ctx) {
  const by = x.by, E = x.s.sectors.filter((r) => r.etf);
  return E.map((e) => ({ t: e.sector, w: e.sp_weight == null ? null : r1(+e.sp_weight), d: e.day_pct == null ? null : r4(+e.day_pct), k: e.week_base ? r4((e.price / e.week_base - 1) * 100) : null,
    I: x.s.sectors.filter((r) => !r.etf && r.sector === e.sector && r.market_cap && r.day_pct != null).sort((p, q) => q.market_cap - p.market_cap).map((r) => { const o = by.get(r.symbol); return [r.symbol, o?.nm ?? r.name, Math.round(r.market_cap / 1e9), r4(o?.mv.d ?? +r.day_pct), r4(o?.mv.w ?? (r.week_base ? (r.price / r.week_base - 1) * 100 : 0))]; }) }));
}

/** The twelve readings: the three that moved most against their own usual step, then the other nine. */
export function economy(x: Ctx) {
  const n = (v: string) => parseFloat(String(v).replace('−', '-').replace(/[^\d.\-]/g, '')), SHORTER: Record<string, string> = { 'Yield curve 10y minus 3m': 'Yield curve', 'Credit cards behind on payments': 'Credit cards behind' };
  const L = (x.s.econ as any[]).filter((e) => e.card?.chart?.points?.length > 1).map((e) => {
    const c = e.card, P = c.chart.points.map((p: any) => n(p.value)), F = (x.s.fred[c.series] ?? []).map((p: any) => p[1]) as number[], step = e.rhythm === 'week' && F.length > 400 ? 5 : 1, H = F.filter((_, i) => (F.length - 1 - i) % step === 0).slice(-53);
    const dif = (a: number[]) => a.slice(1).map((v, i) => Math.abs(v - a[i])), usual = dif(H.length > 8 ? H : P.slice(0, -1)), u = usual.length ? sum(usual, (v) => v) / usual.length : 0, last = dif(H.length > 8 ? H : P).pop() ?? 0;
    return { n: SHORTER[c.name] ?? c.name, v: String(c.value).replace('-', '−').replace('+', ''), s: c.name.startsWith('Yield') ? '10-year minus 3-month' : c.trend, p: P, z: u > 0 ? last / u : 0 };
  });
  const top = [...L].sort((p, q) => q.z - p.z).slice(0, 3);
  return { B: top.map(({ z: _, ...o }) => o), S: L.filter((q) => !top.includes(q)).map(({ n, v, s }) => ({ n, v, s })) };
}

/** Prices against a year ago, by month. A month nobody published stays empty (October 2025). */
const yoy = (L: [string, number][]) => { const m = new Map(L.map((p) => [p[0].slice(0, 7), p[1]])); return L.map(([d, v]) => { const b = m.get(`${+d.slice(0, 4) - 1}${d.slice(4, 7)}`); return [d.slice(0, 7), b ? (v / b - 1) * 100 : null] as [string, number | null]; }); };
const ITEMS: [string, string, string, string][] = [['Energy', 'CPIENGNS', 'en', ''], ['Gasoline', 'CUUR0000SETB01', 'gas', 'part of energy'], ['Transport', 'CUUR0000SAS4', 'go', 'fares and services'], ['Clothing', 'CPIAPPNS', 'shirt', ''], ['Shelter', 'CUUR0000SAH1', 'home', 'rent and housing'], ['Food', 'CPIUFDNS', 'food', ''], ['Medical care', 'CPIMEDNS', 'med', 'care and medicine'], ['Used cars', 'CUUR0000SETA02', 'car', '']];
export function inflation(x: Ctx) {
  const F = x.s.fred, all = yoy(F.CPIAUCNS ?? []), core = yoy(F.CPILFENS ?? []); if (all.length < 14) return null;
  const f1 = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`, last = all[all.length - 1], v = last[1]; if (v == null) return null;
  const known = all.filter((p) => p[1] != null) as [string, number][], at = known.length - 1, m = (k: string) => monL(`${k}-01`);
  const I = ITEMS.map(([n, id, ic, sub]) => { const L = yoy(F[id] ?? []).filter((p) => p[1] != null) as [string, number][], e = L[L.length - 1], ago = L.find((p) => p[0] === `${+last[0].slice(0, 4) - 1}${last[0].slice(4)}`); return e && e[0] === last[0] ? { n, ic, sub, v: r4(e[1]), was: ago ? r4(ago[1]) : null, p: L.slice(-13).map((q) => r2(q[1])) } : null; }).filter(Boolean) as { n: string; ic: string; sub: string; v: number; was: number | null; p: number[] }[];
  const G = I.filter((i) => i.n !== 'Gasoline'), top = [...G].sort((p, q) => q.v - p.v)[0], neg = I.filter((i) => i.v < 0);
  for (const i of I) if (!i.sub) i.sub = i === top ? 'rising fastest' : neg.length === 1 && i === neg[0] ? 'the only one falling' : 'against a year ago';
  const word = v >= 3 ? 'Prices are still running hot' : v >= 2.4 ? 'Prices are rising a little too fast' : v >= 1.6 ? 'Prices are rising about as fast as the Fed wants' : 'Prices are barely rising';
  const pv = known[at - 1], next = plans(x.s).find((r) => r.cat === 'inflation' && (r.d > x.day || (r.d === x.day && x.min < 510)));
  const S = F.CPIAUCSL ?? [], mm = S.length > 1 && plus(`${S[S.length - 2][0].slice(0, 7)}-28`, 6).slice(0, 7) === S[S.length - 1][0].slice(0, 7) ? S.slice(1).map((p, i) => [p[0].slice(0, 7), (p[1] / S[i][1] - 1) * 100] as [string, number]) : [];
  const mv = mm.length ? r1(mm[mm.length - 1][1]) : null, before = mm.slice(0, -1).reverse(), run = mv == null ? 0 : before.findIndex((p) => (mv > 0 ? r1(p[1]) >= mv : mv < 0 ? r1(p[1]) < 0 : false));
  const mSay = mv == null ? '' : mv < 0 ? (run > 1 ? `first fall in ${Num(run + 1).toLowerCase()} months` : 'prices fell') : run > 1 ? `the most in ${Num(run + 1).toLowerCase()} months` : mm.length > 1 ? `${mon(`${mm[mm.length - 2][0]}-01`)} was ${pc(mm[mm.length - 2][1])}` : '';
  const ck = core.filter((p) => p[1] != null) as [string, number][], c1 = ck[ck.length - 1], c0 = ck[ck.length - 2], cd = c1 && c0 ? r1(c1[1]) - r1(c0[1]) : 0;
  const skipped = all.slice(-4, -1).filter((p) => p[1] == null).map((p) => p[0]);
  return {
    h: `${word}${top ? (v >= 2.4 ? `, and ${top.n.toLowerCase()} is rising fastest` : `. ${top.n} is rising fastest`) : ''}.`,
    p: `${m(last[0])} prices were ${f1(v)} above a year ago${pv ? (r1(pv[1]) === r1(v) ? `, the same as ${m(pv[0])}` : `, ${v > pv[1] ? 'up' : 'down'} from ${f1(pv[1])} in ${m(pv[0])}`) : ''}.${next ? ` The next number lands ${wd(next.d)} ${md(next.d)}${next.t ? ` at ${clock(next.t)} ET` : ''}.` : ''}`,
    v: f1(v), vs: [...skipped.map((q) => `${m(q)} was not published`), ...known.slice(-3, -1).reverse().map((p) => `${m(p[0])} was ${f1(p[1])}`)].join(' · '),
    core: c1 ? f1(c1[1]) : '', coreS: c0 ? (Math.abs(cd) < 0.05 ? `the same as ${m(c0[0])}` : `${cd > 0 ? 'up' : 'down'} from ${f1(c0[1])}`) : '', mm: mv == null ? '' : pc(mv), mmS: mSay, I, sd: feel(x),
  };
}
/** What his companies' own daily moves say about rates, oil, the dollar and gold over the last half year. */
export function links(x: Ctx) {
  const days = (x.f?.plan?.days ?? []).slice(-126) as string[], R = x.f?.plan?.rets ?? {}, F = { y10: moves(closes(x.s, '^TNX'), days, true), usd: moves(closes(x.s, 'DX-Y.NYB'), days), oil: moves(closes(x.s, 'CL=F'), days), gld: moves(closes(x.s, 'GC=F'), days) };
  const out = new Map<string, Record<'y10' | 'usd' | 'oil' | 'gld' | 'y10n' | 'oiln', number>>();
  for (const n of x.N) { const r = (R[n.t] ?? []).slice(-126), o = {} as any; for (const k of ['y10', 'usd', 'oil', 'gld'] as const) { const c = corr(r, F[k]); o[k] = c.days >= 60 ? c.r : 0; }
    // of the days the thing clearly rose, how many it went the way of its link
    for (const [k, min] of [['y10', 0.01], ['oil', 0.003]] as const) { let all = 0, hit = 0; F[k].forEach((v, i) => { if (v == null || v < min || r[i] == null) return; all++; if (r[i] * o[k] > 0) hit++; }); o[`${k}n`] = all ? Math.round(hit / all * 100) : 0; }
    out.set(n.t, o); }
  return out;
}
const CLEAR = 0.2;
function feel(x: Ctx) {
  // how often, when that is clearly more than half of the days; else only that it leans that way
  const often = (up: boolean, n: number, w: string) => (n >= 55 ? `${up ? 'Rose' : 'Fell'} on ${n}% of the days ${w} rose` : `Leaned ${up ? 'with' : 'against'} ${w} this past half year`);
  const K = links(x), A: any[] = [], B: any[] = [], fund = (t: string) => t === 'TLT';
  for (const n of x.N) {
    if (!n.sh) continue; const k = K.get(n.t)!, sec = x.s.sectors.find((q) => q.symbol === n.t)?.sector ?? x.s.companies[n.t]?.sector ?? '';
    if (fund(n.t)) A.push({ n, w: 'Bonds fall when prices run', t: 'Rates' });
    else if (sec === 'Energy' && k.oil >= CLEAR) B.push({ n, w: `Sells oil. ${often(true, k.oiln, 'oil')}`, t: 'Energy' });
    else if (k.y10 <= -CLEAR) A.push({ n, w: often(false, k.y10n, 'interest rates'), t: 'Rates' });
    else if (k.oil <= -CLEAR - 0.05) A.push({ n, w: often(false, k.oiln, 'oil'), t: 'Energy' });
    else if (k.oil >= CLEAR) B.push({ n, w: often(true, k.oiln, 'oil'), t: 'Energy' });
    else if (k.y10 >= CLEAR) B.push({ n, w: often(true, k.y10n, 'interest rates'), t: 'Rates' });
  }
  return [['Leans against it', A, 4, -1], ['Leans with it', B, 4, 1]].map(([l, L, m, z]: any) => ({ l, z, s: L.length ? few(L.map((q: any) => q.n.nm), 4) : `None of the ${x.N.length}`, v: r4(sum(L as any[], (q) => q.n.w)), R: L.slice(0, m).map((q: any) => ({ n: q.n.nm, w: q.w, t: q.t })) }));
}

/** What the world does to his book: the Forecast page's own sums, against the account's own money. */
const short = (a: string[]) => { const s = few(a, 2); return s.length <= 30 ? s : few(a, 1); };
export function outside(x: Ctx, mo: Mo) {
  const { s, a } = x, cs = companies(s, a), own = ownMoney(s, a), h = hedge(s, a), K = links(x), k: Basis = mo === 'weekend' ? 'w' : 'd', dr = (id: string) => (x.f.drivers ?? []).find((d: any) => d.id === id);
  const D: [string, 'y10' | 'usd' | 'oil' | 'gld', string, string, number, string][] = [['10-year rate', 'y10', '^TNX', 'If it rises a quarter point', 0.25, 'interest rates'], ['Dollar', 'usd', 'DX-Y.NYB', 'If it rises 2%', 0.02, 'the dollar'], ['Oil', 'oil', 'CL=F', 'If it rises 10%', 0.1, 'oil'], ['Gold', 'gld', 'GC=F', 'If it rises 10%', 0.1, 'gold']];
  if (!cs.length || !(own > 0)) return [];
  return D.map(([n, id, t, bl, m]) => {
    const q = quote(s, t), v = bookMove(cs, id, m) / own * 100, L = x.N.filter((c) => c.sh > 0 && Math.abs(K.get(c.t)![id]) >= CLEAR), up = L.filter((c) => K.get(c.t)![id] > 0), dn = L.filter((c) => K.get(c.t)![id] < 0), ixq = dr(id)?.ix?.QQQ, hm = id === 'y10' && h && h.state === 'run' && ixq != null ? hedgeMove(h, ixq * m) / own * 100 : null;
    const why = (g: typeof L, z: number) => `${g.length === 1 && g[0].t === 'TLT' ? 'your long bonds' : g.length === 1 && id === 'oil' && z > 0 && x.s.companies[g[0].t]?.sector === 'Energy' ? 'sells it' : `usually ${z > 0 ? 'rise with it' : 'fall when it rises'}`.replace(g.length === 1 ? /rise |fall / : /$^/, (w) => `${w.trim()}s `)} · ${Math.round(sum(g, (c) => c.w))}%`;
    const row = (kk: string, g: typeof L, z: number) => ({ k: kk, b: short(g.map((c) => c.nm)), n: why(g, z), z }), E = [...(up.length ? [row('Helps', up, 1)] : []), ...(dn.length ? [row('Hurts', dn, -1)] : [])].sort((p, q2) => (v < 0 ? p.z - q2.z : q2.z - p.z));
    E.push(E.length ? { k: 'Little', b: 'change elsewhere', n: `no clear link for the other ${x.N.length - L.length}`, z: 0 } : { k: 'None', b: `of the ${x.N.length}`, n: 'has a clear link to it', z: 0 });
    return { n, v: q.px == null ? '' : id === 'y10' ? `${q.px.toFixed(2)}%` : id === 'usd' ? q.px.toFixed(1) : `$${com(q.px, id === 'oil' ? 2 : 0)}`, bl, bv: r4(v), bs: hm != null && Math.abs(hm) >= 0.05 ? `on the book · ${pc(v + hm)} with the hedge` : 'on the book', E, k };
  });
}

/** His companies' next reports, soonest first. The same report listed twice counts once: the row that knows the hour wins. */
export function reports(x: Ctx): { t: string; d: string; when: string | null; est: boolean }[] {
  const out = new Map<string, { t: string; d: string; when: string | null; est: boolean }>();
  for (const e of [...x.s.earnings].sort((p, q) => (p.d < q.d ? -1 : 1))) {
    if (!x.by.has(e.t) || e.d < x.day || (e.d === x.day && (e.when === 'bmo' ? x.min >= 570 : x.min >= 1200))) continue;
    const was = out.get(e.t); if (!was || (!was.when && e.when && e.d <= plus(was.d, 10))) out.set(e.t, e);
  }
  return [...out.values()].sort((p, q) => (p.d < q.d ? -1 : p.d > q.d ? 1 : x.by.get(q.t)!.w - x.by.get(p.t)!.w));
}
export const upcoming = (x: Ctx) => reports(x).slice(0, 4).map((r) => { const n = x.by.get(r.t)!; return { w: `${wmd(r.d)}${r.when === 'amc' ? ', after the close' : r.when === 'bmo' ? ', before the open' : ''}`, est: r.est, n: n.nm, b: n.sh > 0 ? `${r1(n.w).toFixed(1)}%` : 'Calls only, none' }; });

const EV: Record<string, [string, string]> = { inflation: ['Inflation', 'consumer prices'], jobs: ['Jobs report', 'jobs and the jobless rate'], rates: ['The Fed decides', 'interest rates'] };
function release(x: Ctx, m: any) {
  const F = x.s.fred, last = (k: string) => F[k]?.[F[k].length - 1]?.[1], cpi = yoy(F.CPIAUCNS ?? []).filter((p) => p[1] != null).pop()?.[1], heavy = [...links(x)].filter(([t]) => x.by.get(t)!.sh > 0).sort((p, q) => Math.abs(q[1].y10) - Math.abs(p[1].y10))[0], who = heavy && Math.abs(heavy[1].y10) >= 0.3 ? nameOf(x.s, heavy[0]) : '';
  const prior = m.pv ?? (m.cat === 'inflation' ? (cpi == null ? null : `${cpi.toFixed(1)}%`) : m.cat === 'jobs' ? (last('UNRATE') == null ? null : `${last('UNRATE').toFixed(1)}%`) : m.cat === 'rates' ? (last('DFEDTARU') == null ? null : `${last('DFEDTARU').toFixed(2)}%`) : null);
  const mean = m.cat === 'inflation' ? `The one that can move rates most${who ? `. ${who} follow${many(who) ? '' : 's'} rates closest` : ''}` : m.cat === 'jobs' ? `A strong number can push rates up${who ? `, so watch ${who}` : ''}` : m.cat === 'rates' ? `Rates again${who ? `, so ${who}` : ''}` : '';
  return { n: EV[m.cat]?.[0] ?? m.name, s: EV[m.cat]?.[1] ?? '', p: prior ?? 'none', f: m.fc ?? 'none', w: mean };
}
/** The next few releases, with days the market closes early or not at all. */
export function releases(x: Ctx, mo: Mo) {
  const from = mo === 'post' ? plus(x.lday, 1) : x.day, out: any[] = [];
  for (const m of plans(x.s).filter((r) => r.d >= from && r.d <= plus(from, 21)).slice(0, 5)) out.push({ d: m.d, t: m.t ?? '', ...release(x, m), a: m.ac ?? (m.d < x.day || (m.d === x.day && m.t && +m.t.slice(0, 2) * 60 + +m.t.slice(3, 5) <= x.min) ? 'not in yet' : 'due') });
  for (let i = 0, d = from; i < 8; i++, d = plus(d, 1)) { const h = holiday(d); if (h) out.push({ d, t: '', n: 'Markets closed', s: h, p: 'none', f: 'none', a: 'due', w: `They open again ${wdl(nextDay(d))}` }); else if (early(d) && trading(d)) out.push({ d, t: '13:00:00', n: 'Markets close early', s: holiday(nextCal(d)) ? `the day before ${holiday(nextCal(d))}` : 'a short day', p: 'none', f: 'none', a: 'due', w: holiday(nextCal(d)) ? `Closed on ${wdl(nextCal(d))}` : 'A full day again after it' }); }
  const near = out.some((o) => o.d <= plus(x.lday, 1)), R = out.sort((p, q) => (p.d + p.t < q.d + q.t ? -1 : 1)).slice(0, 5);
  return { oT: !near ? 'What is next' : mo === 'post' ? 'Tomorrow, and what is next' : 'Today, and what is next', OUT: R.map(({ d, t, ...o }) => ({ t: `${d === x.lday ? '' : d < plus(x.lday, 7) && d !== plus(x.lday, 1) ? `${wd(d)} ` : d === plus(x.lday, 1) ? `${mo === 'post' ? '' : `${wd(d)} `}` : `${md(d)}, `}${t ? (d >= plus(x.lday, 7) ? clock(t).replace(/ [AP]M/, '') : clock(t)) : d === x.lday || (mo === 'post' && d === plus(x.lday, 1)) ? 'All day' : 'all day'}`, ...o })) };
}
const nextCal = (d: string) => plus(d, 1);
/** Next week, one card a day. */
export function nextWeek(x: Ctx) {
  const R = reports(x), M = plans(x.s);
  return weekDays(nextDay(x.day)).map((d) => {
    const e = R.filter((r) => r.d === d).map((r) => x.by.get(r.t)!.nm), m = M.filter((r) => r.d === d).map((r) => `${EV[r.cat]?.[0] ?? r.name}${r.t ? `, ${clock(r.t).replace(/ [AP]M/, '')}` : ''}`), h = holiday(d);
    return { d: wd(d), dt: md(d), e: h || !e.length ? 'None of yours' : few(e, 3), r: h ? 'Markets closed' : [...m, ...(early(d) ? ['Markets close at 1:00'] : [])].join(', ') || 'Nothing big' };
  });
}
const NAMED: Record<string, string> = { inflation: 'The next inflation number', jobs: 'The jobs report', rates: 'The Fed decision' };
/** The headline of the last part: who reports, and whether the week is short. */
export function coming(x: Ctx, mo: Mo) {
  // after the last close of a week it already looks at the next one
  const over = mo === 'post' && !weekDays(x.lday).some((d) => d > x.lday && trading(d)), W = mo === 'weekend' || over, from = W ? nextDay(x.lday) : x.day, wk = weekDays(from).filter((d) => W || d > x.lday || (d === x.lday && mo !== 'post')), R = reports(x).filter((r) => wk.includes(r.d)), first = R[0];
  const when = (d: string) => (d === x.lday ? 'today' : d === plus(x.lday, 1) && !W ? 'tomorrow' : wdl(d)), off = wk.filter((d) => holiday(d) && (d > x.day || W)), ear = wk.filter((d) => trading(d) && early(d));
  const close = [ear.length ? `close early ${when(ear[0])}` : '', off.length ? `${ear.length ? 'stay' : 'are'} closed ${when(off[0])}` : ''].filter(Boolean), same = first ? R.filter((r) => r.d === first.d) : [], hol = off.length ? ` for ${holiday(off[0])}` : '';
  const who = first ? `${few(same.map((r) => x.by.get(r.t)!.nm), 2)} ${same.length > 1 ? 'report' : 'reports'} ${when(first.d)}` : `None of yours report${W ? '' : ' this week'}`;
  const c1 = `${who}${over ? ` next week${shortWeek(from) ? ', and it is a short one' : ''}` : W ? (shortWeek(from) ? ', and it is a short week' : first ? '' : ' next week') : close.length ? `, and markets ${close.join(' and ')}` : ''}.`;
  const nx = reports(x)[0], big = R.map((r) => x.by.get(r.t)!).sort((p, q) => q.w - p.w)[0], M = plans(x.s).filter((r) => r.d > x.lday || (r.d === x.lday && mo !== 'post' && !(r.t && +r.t.slice(0, 2) * 60 + +r.t.slice(3, 5) <= x.min)));
  const c2 = W && close.length ? `Markets ${close.join(' and ')}${hol}.` : R.length === 1 ? `It is the only one of yours ${W ? 'next' : 'this'} week, ${big.sh > 0 ? `${r1(big.w).toFixed(1)}% of the book` : 'and you hold calls only'}.` : R.length > 1 ? `${Num(R.length)} of yours report ${W ? 'next' : 'this'} week, ${r1(sum(R, (r) => x.by.get(r.t)!.w)).toFixed(1)}% of the book.`
    : [nx ? `${x.by.get(nx.t)!.nm} is the first of yours, ${wmd(nx.d)}.` : '', M[0] ? `${NAMED[M[0].cat] ?? M[0].name} comes ${M[0].d === x.lday ? `out today at ${clock(M[0].t ?? '08:30')}` : `${nx ? `${M[0].d < nx.d ? 'before' : 'after'} it, ` : ''}${wmd(M[0].d)}`}.` : ''].filter(Boolean).join(' ');
  const later = mo === 'post' ? trading(plus(x.lday, 1)) : wk.includes(x.lday) && (R.some((r) => r.d === x.lday) || M.some((r) => r.d === x.lday && r.t && +r.t.slice(0, 2) * 60 > x.min - 60));
  return { c1, c2, L4: mo === 'weekend' ? 'Next week, looking forward' : mo === 'post' ? (later ? 'Tomorrow' : 'What is coming') : mo === 'open' ? (later ? 'Still to come today' : 'What is coming') : 'Today and this week' };
}
