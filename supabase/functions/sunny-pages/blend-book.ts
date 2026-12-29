/** Parts 2 and 3 of the lower Home page: his book from above, and inside it. */
import { dayOf, money, spanOf, sum, weekOf } from './src.ts';
import { hedge } from './forecast-sums.ts';
import { md, nextDay, wdl, wmd, monL, plus, type Mo } from './blend-cal.ts';
import { and, closes, corr, few, is, many, moves, Num, num, was as were, pc, quote, r2, r4, then, weekMove, words, type Basis, type Ctx, type Name, type Unit } from './blend-base.ts';
import { reports } from './blend-world.ts';

const flat = (v: number | null) => v == null || Math.abs(v) < 0.05;
export const basis = (x: Ctx, mo: Mo): Basis => (mo === 'weekend' ? 'w' : mo === 'pre' && x.hasPre ? 'p' : 'd');
/** What the book made over the same stretch, part by part. Before the bell it is not known by part. */
const result = (x: Ctx, k: Basis) => (k === 'p' ? null : k === 'w' ? weekOf(x.s, x.a) : dayOf(x.s, x.a));

/** His own view of a company and the delta he wants for it. Nothing is guessed when he has not set one. */
export function viewOf(x: Ctx, n: Name) {
  const v = x.s.views?.[n.t]?.view, r = x.s.viewRanges.find((q) => q.view === v), d = n.sh > 0 ? (n.c.delta.shares / n.sh) * 100 : null;
  return { v: v ?? null, d, z: !r || d == null ? null : d > r.keep_high + 0.5 ? 'above' : d < r.keep_low - 0.5 ? 'below' : 'in', off: !r || d == null ? 0 : d > r.keep_high ? d - r.keep_high : d < r.keep_low ? r.keep_low - d : 0 };
}
/** Up enough to sell calls: 5% in a day for a calm company, 6% for a middle one, 7% for a jumpy one (its usual volatility). Down enough to buy: 10%. */
export const lineOf = (n: Name) => { const v = (n.c.ivUsual ?? n.c.iv1y ?? n.c.iv ?? 0.4) * 100; return v < 35 ? 5 : v <= 50 ? 6 : 7; };
export const canSell = (n: Name, k: Basis) => n.sh > 0 && k !== 'w' && (n.mv[k] ?? 0) >= lineOf(n), canBuy = (n: Name, k: Basis) => k !== 'w' && (n.mv[k] ?? 0) <= -10;

/** "Three bets hold 81% of the book." */
export function shape(x: Ctx) {
  const L = x.U.filter((u) => u.w > 0); let c = 0, i = 0; if (!L.length) return '';
  if (L.length <= 3 && L.every((u) => u.kind === 'own')) return `${Num(L.length)} ${L.length > 1 ? 'companies, and each is its own bet' : 'company'}.`;
  while (i < L.length && c < 66) c += L[i++].w;
  const f = ([[50, 'half'], [66.7, 'two thirds'], [75, 'three quarters'], [80, 'four fifths'], [90, 'nine tenths']] as [number, string][]).find((q) => Math.abs(q[0] - c) <= 1.7)?.[1];
  return `${Num(i)} ${i > 1 ? 'bets hold' : 'bet holds'} ${f ? `${f === 'nine tenths' ? '' : 'about '}${f}` : `${Math.round(c)}%`} of the book.`;
}
/** Who did it, and what gave some of it back. */
export function why(x: Ctx, mo: Mo) {
  const k = basis(x, mo), R = result(x, k); if (!R || mo === 'open') return '';
  const p = R.parts, S = R.names.filter((n) => x.by.has(n.t) || Math.abs(n.sh) >= 1).map((n) => ({ nm: x.by.get(n.t)?.nm ?? n.t, v: n.sh })).sort((q, w) => q.v - w.v), neg = sum(S, (n) => Math.min(0, n.v)), pos = sum(S, (n) => Math.max(0, n.v)), out: string[] = [];
  const back = (loss: number, L: [string, number][]) => { const g = L.filter((q) => q[1] > 0).sort((q, w) => w[1] - q[1]); if (!g.length) return ''; const f = g[0][1] / loss; return f >= 1 ? `${g[0][0]} took back all of it.` : f >= 0.5 ? `${g[0][0]} took back most of it.` : f >= 0.2 ? `${g[0][0]} took back part of it.` : ''; };
  const lose = () => { const a = S[0], b = S[1]; return !a || a.v >= 0 ? '' : a.v / neg >= 0.5 ? `${a.nm} ${were(a.nm)} most of what fell.` : b && b.v < 0 ? `${a.nm} and ${b.nm} cost the most.` : `${a.nm} cost the most.`; };
  const cost = ([['the calls you sold', p.cs], ['your puts', p.pb], ['the hedge', p.he]] as [string, number][]).filter((q) => q[1] < 0).sort((q, w) => q[1] - w[1]);
  /** What the options and the hedge took from a rise, all of them together, named by the biggest. */
  const gave = () => { const all = -sum(cost, (q) => q[1]), f = p.sh > 0 ? all / p.sh : 0; if (f < 0.2) return ''; const T = cost.filter((q) => q[1] <= cost[0][1] * 0.4).map((q) => q[0]), s = and(T); return `${s[0].toUpperCase()}${s.slice(1)} gave back ${f >= 1 ? 'all of it' : f >= 0.5 ? 'most of it' : 'part of it'}.`; };
  if (k === 'w') {
    const u = x.U.filter((q) => q.w > 0 && (q.mv.w ?? 0) > 0).sort((q, w) => w.w * w.mv.w! - q.w * q.mv.w!)[0];
    if (u) out.push(`${u.nm} led the week.`); out.push(p.sh > 0 ? gave() || lose() : lose());
  } else if (p.sh < 0) {
    out.push(S[0] && S[0].v / neg >= 0.5 ? `${S[0].nm} ${were(S[0].nm)} most of the fall.` : lose());
    out.push(back(-p.sh, [['Your puts', p.pb], ['The calls you sold', p.cs], ['The hedge', p.he]]));
  } else {
    const a = S[S.length - 1], b = S[S.length - 2]; if (a?.v > 0) out.push(a.v / pos >= 0.5 ? `${a.nm} ${were(a.nm)} most of the rise.` : b?.v > 0 ? `${a.nm} and ${b.nm} did the most.` : `${a.nm} did the most.`);
    out.push(gave());
  }
  return out.filter(Boolean).join(' ');
}
/** "15 rose this week and 14 fell." */
export function counts(x: Ctx, mo: Mo) {
  const k = basis(x, mo), L = x.N.filter((n) => n.mv[k] != null), up = L.filter((n) => !flat(n.mv[k]) && n.mv[k]! > 0).length, z = L.filter((n) => flat(n.mv[k])).length, dn = L.length - up - z, on = words(x, k).on, be = (n: number) => (n === 1 ? 'is' : 'are');
  const rest = z ? `, and ${z} ${mo === 'open' || k === 'p' ? (z === 1 ? 'has' : 'have') + ' not moved' : 'did not move'}` : '';
  if (L.length > 1 && (up === L.length || dn === L.length)) return `All ${L.length} ${k === 'p' ? `are ${up ? 'up' : 'down'} before the bell` : k === 'w' ? `${up ? 'rose' : 'fell'} ${on}` : mo === 'open' && x.today ? `are ${up ? 'up' : 'down'}` : `closed ${up ? 'up' : 'down'}${x.today ? '' : ` ${on}`}`}.`;
  if (k === 'w') return `${up} rose ${on}${z ? ',' : ' and'} ${dn} fell${rest}.`;
  if (k === 'p') return `${up} ${be(up)} up before the bell${z ? ',' : ' and'} ${dn} ${be(dn)} down${rest}.`;
  if (mo === 'open' && x.today) return `${up} ${be(up)} up${z ? ',' : ' and'} ${dn} ${be(dn)} down${rest}.`;
  return `${up} closed up${x.today ? '' : ` ${on}`}${z ? ',' : ' and'} ${dn} down${rest}.`;
}
/** What he did over the stretch: calls sold, and shares or calls bought. */
function done(x: Ctx, k: Basis) {
  const from = k === 'w' ? plus(x.base, 1) : x.sess, T = x.s.trades.filter((t) => x.books.includes(t.book_id) && t.day >= from && t.day <= x.sess && t.opens && t.leg !== 'hedge'), nm = (t: string) => x.by.get(t)?.nm ?? t, uniq = (L: typeof T) => [...new Set(L.map((t) => t.ticker))];
  const cs = T.filter((t) => t.leg === 'calls_sold'), sh = T.filter((t) => t.leg === 'shares'), cb = T.filter((t) => t.leg === 'calls_bought'), pb = T.filter((t) => t.leg === 'puts_bought');
  const by = (L: typeof T) => uniq(L).sort((a, b) => sum(L.filter((t) => t.ticker === b), (t) => Math.abs(t.cash)) - sum(L.filter((t) => t.ticker === a), (t) => Math.abs(t.cash)));
  return { sold: by(cs), soldIn: sum(cs, (t) => t.cash), ends: cs.map((t) => t.expiry!).sort(), bought: by([...sh, ...cb]), puts: by(pb), shares: (t: string) => sum(sh.filter((q) => q.ticker === t), (q) => Math.abs(q.qty)), calls: (t: string) => sum(cb.filter((q) => q.ticker === t), (q) => Math.abs(q.qty)), nm };
}
export function acts(x: Ctx, mo: Mo) {
  if (mo === 'pre' || mo === 'open') return '';
  const w = mo === 'weekend', D = done(x, w ? 'w' : 'd'), what = (t: string) => { const n = D.shares(t), c = D.calls(t); return n ? `${n.toLocaleString('en-US')} ${D.nm(t)} share${n === 1 ? '' : 's'}` : `${c} ${D.nm(t)} call${c === 1 ? '' : 's'}`; };
  const a = D.sold.length ? `sold calls on ${w && D.sold.length > 2 ? `${num(D.sold.length)} companies` : few(D.sold.map(D.nm))}` : '', b = D.bought.length ? `bought ${w ? (D.bought.length > 2 ? `shares or calls in ${num(D.bought.length)}${D.sold.length > 2 ? '' : ' companies'}` : and(D.bought.map(D.nm))) : D.bought.length > 2 ? `shares or calls in ${num(D.bought.length)}` : and(D.bought.map(what))}` : '', c = D.puts.length ? `puts on ${D.puts.length > 2 ? num(D.puts.length) : and(D.puts.map(D.nm))}` : '';
  const buy = b && c ? `${b}` : b || (c ? `bought ${c}` : ''); if (!a && !buy) return w ? 'You made no trades this week.' : `You made no trades ${words(x, 'd').on}.`;
  return `You ${b && c ? `${a ? `${a}, ` : ''}${b} and bought ${c}` : [a, buy].filter(Boolean).join(' and ')}.`;
}
/** The three counts. `t`: the companies in each, for Sundial, which opens with only those. */
export function three(x: Ctx, mo: Mo) {
  const k = basis(x, mo), V = x.N.filter((n) => n.sh > 0).map((n) => ({ n, v: viewOf(x, n) })), set = V.filter((q) => q.v.z), out = (z: string) => set.filter((q) => q.v.z === z).map((q) => q.n.t), H = out('above'), W = out('below'), hi = H.length, lo = W.length, NO = V.filter((q) => !q.v.v).map((q) => q.n.t), none = NO.length;
  const say = [hi ? `${hi} too high` : '', lo ? `${lo} too low` : ''].filter(Boolean).join(', '), tail = mo === 'post' ? '. To look at tomorrow' : mo === 'weekend' ? `. To look at ${wdl(nextDay(x.day))}` : '';
  const last = set.length ? { n: String(hi + lo), l: 'Delta outside range', s: hi + lo ? `${say}${tail}` : 'All of them are inside your range', t: [...H, ...W], d: 1 } : { n: String(none), l: 'No view set', s: 'The delta to keep comes from your views', t: NO, d: 1 };
  if (mo === 'post' || mo === 'weekend') {
    const D = done(x, mo === 'weekend' ? 'w' : 'd'), on = words(x, mo === 'weekend' ? 'w' : 'd').on, e0 = D.ends[0], b = D.bought;
    return [{ n: String(D.sold.length), l: `Calls sold ${on}`, s: D.sold.length ? `${mo === 'weekend' ? '' : `${few(D.sold.map(D.nm))}. `}${money(D.soldIn)} taken in${mo === 'weekend' && e0 ? `, ${D.ends.every((q) => q.slice(0, 7) === e0.slice(0, 7)) ? `all ${monL(e0).slice(0, 3)} ${e0.slice(0, 4)}` : `all ${monL(e0).slice(0, 3)} ${e0.slice(0, 4)} or later`}` : ''}` : 'Nothing', t: D.sold },
      { n: String(b.length), l: `Bought ${on}`, s: !b.length ? 'Nothing' : b.length === 1 && D.shares(b[0]) ? `${D.nm(b[0])}, ${D.shares(b[0]).toLocaleString('en-US')} more shares` : few(b.map(D.nm)), t: b }, last];
  }
  const A = x.N.filter((n) => canSell(n, k)).sort((p, q) => q.mv[k]! - p.mv[k]!), B = x.N.filter((n) => canBuy(n, k)).sort((p, q) => p.mv[k]! - q.mv[k]!), no = `None of the ${x.N.length}`;
  return [{ n: String(A.length), l: 'Up enough to sell calls', s: A.length ? few(A.map((n) => n.nm)) : no, t: A.map((n) => n.t) }, { n: String(B.length), l: 'Down enough to buy', s: B.length ? few(B.map((n) => n.nm)) : no, t: B.map((n) => n.t) }, last];
}

/** How the book is set: bets, the hedge while it is on, puts and calls, delta. Colors are the page's job. */
export function setup(x: Ctx) {
  const c = x.c, K = c.kpi, held = x.N.filter((n) => n.sh > 0), G = x.U.filter((u) => u.kind === 'bet'), O = x.U.filter((u) => u.kind === 'own'), inG = sum(G, (u) => u.tk.length), top = x.U[0], n = x.N.length, was = x.today ? 'yesterday' : 'the day before';
  const out: any[] = [{ id: 'bets', st: 'Your bets', nm: !G.length ? `${n} companies, each its own bet` : `${n} companies, ${inG > n / 2 ? 'most' : inG === n / 2 ? 'half' : num(inG)} of them in ${num(G.length)} group${G.length > 1 ? 's' : ''}`, BAR: x.U.filter((u) => u.w > 0).map((u) => r4(u.w)),
    F: [{ l: 'Biggest bet', v: `${Math.round(top?.w ?? 0)}%`, s: top?.nm ?? '' }, ...(K.bets.corr != null ? [{ l: 'Moving together', v: K.bets.corr.toFixed(2), s: K.bets.corrWas != null ? `was ${K.bets.corrWas.toFixed(2)} ${x.today ? was : 'before'}` : '' }] : [])], hL: 'Real bets', h: K.bets.v == null ? 'Not yet' : K.bets.v.toFixed(1), hS: K.bets.was == null ? '' : `was ${K.bets.was.toFixed(1)} ${was}`, R: [{ l: 'Groups', v: G.length ? String(G.length) : 'none' }, { l: 'On their own', v: O.length ? String(O.length) : 'none' }] }];
  const h = hedge(x.s, x.a);
  if (h && (h.state === 'run' || h.state === 'close')) {
    const tot = h.gone + h.left || 20, made = h.since ? spanOf(x.s, x.a, h.since, x.sess).hedge : null, C = (x.f.hedge?.held?.legs ?? x.s.sd[h.who]?.forecast?.hedge?.held?.legs ?? []) as any[], l0 = C.find((l) => !l.put), sold = x.s.trades.filter((t) => t.book_id === h.who && t.leg === 'hedge' && t.kind === 'share' && t.opens && t.side === 'sold' && (!h.since || t.day >= h.since)), at = Number((x.f.hedge?.short ?? x.s.sd[h.who]?.forecast?.hedge?.short)?.avg) || sum(sold, (t) => t.qty * t.price!) / (sum(sold, (t) => t.qty) || 1);
    out.push({ id: 'hedge', st: `Short ${h.ticker}`, st2: h.stay ? ' / until you end it' : h.state === 'close' ? ' / its days are up' : ` / ${h.left} trading day${h.left === 1 ? '' : 's'} left`, nm: `Short ${h.short.toLocaleString('en-US')} ${h.ticker}${h.calls ? `, with ${h.calls} calls held against it` : ''}`, ...(h.stay ? {} : { days: [h.gone, tot] }),
      F: [{ l: 'Short', v: h.short.toLocaleString('en-US'), s: at ? `at $${at.toFixed(2)}` : h.since ? `since ${md(h.since)}` : '' }, ...(l0 ? [{ l: 'Calls', v: `${l0.n} at $${l0.K}`, s: `expire ${md(l0.ex)}` }] : [])], hL: h.calls ? 'Delta, short and calls together' : 'Delta', h: `−${Math.round(h.has).toLocaleString('en-US')}`, hS: h.calls ? 'shares of QQQ, the two added up' : 'shares of QQQ', R: [...(made != null ? [{ l: 'Since opened', v: money(made, true), z: Math.sign(made) }] : []), ...(h.stay ? [{ l: 'Trading days on', v: String(h.gone) }] : h.end ? [{ l: 'Ends', v: md(h.end) }] : [])] });
  }
  // puts count for shares inside their own account only
  const val = sum(held, (q) => q.val), cov = sum(held, (q) => sum(x.books, (b) => { const H = q.H.filter((l) => l.book_id === b); return Math.min(sum(H.filter((l) => l.kind === 'share'), (l) => l.qty), sum(H.filter((l) => l.kind === 'put' && l.qty > 0), (l) => l.qty * l.multiplier)); }) * q.c.price), f = val ? cov / val : 0;
  const P = held.filter((q) => q.c.puts > 0), S = x.N.filter((q) => q.c.callsSold > 0), sold = sum(S, (q) => q.c.callsSold), near = S.filter((q) => (q.c.callLegs as any[]).some((l) => l.K > q.c.price && l.K <= q.c.price * 1.1)), under = P.filter((q) => (q.c.putLegs as any[]).some((l) => l.K > q.c.price)), cnt = (L: Name[]) => (L.length ? `${L.length} ${L.length === 1 ? 'company' : 'companies'}` : 'none');
  const most = f >= 0.985 ? 'all of it' : f >= 0.9 ? 'nearly all of it' : f >= 0.55 ? 'most of it' : f >= 0.45 ? 'about half of it' : 'some of it', paid = c.metrics?.covered?.putCost;
  out.push({ id: 'puts', st: 'Puts and calls', nm: `${P.length ? `Puts under ${most}` : 'No puts'}, ${S.length ? `calls sold on ${S.length > 12 ? S.length : num(S.length)}` : 'no calls sold'}`, bar: Math.round(f * 100), F: [{ l: 'Puts bought', v: `${P.length} of ${held.length}`, s: 'with shares' }, { l: 'Calls sold', v: `${S.length} of ${n}`, s: `${sold} calls` }],
    hL: 'Calls sold have paid for', h: paid == null ? 'Not yet' : `${Math.round(paid)}%`, hS: 'of what the puts cost', R: [{ l: 'Within 10% of a call', v: cnt(near) }, { l: 'Under their put', v: cnt(under) }] });
  const V = held.map((q) => ({ n: q, v: viewOf(x, q) })), set = V.filter((q) => q.v.z), hi = set.filter((q) => q.v.z === 'above'), lo = set.filter((q) => q.v.z === 'below'), far = [...hi, ...lo].sort((p, q) => q.v.off - p.v.off)[0], M = c.metrics?.delta, no = V.length - set.length, negs = held.filter((q) => q.c.delta.shares < 0), out2 = hi.length + lo.length;
  out.push({ id: 'delta', st: 'Delta', st2: ' / set by your views', nm: !set.length ? 'No views set yet, so no range to keep' : hi.length && lo.length ? `${Num(out2)} are outside the range you want` : out2 ? `${Num(out2)} hold${out2 === 1 ? 's' : ''} ${hi.length ? 'more' : 'less'} delta than you want` : 'All of them are inside your range', rng: [set.length - out2, hi.length + lo.length, no],
    F: [{ l: 'Outside your range', v: set.length ? String(out2) : 'Not set', s: set.length ? [hi.length ? `${hi.length} too high` : '', lo.length ? `${lo.length} too low` : ''].filter(Boolean).join(', ') || 'none' : 'needs your views' }, { l: 'Furthest off', v: far ? far.n.nm : set.length ? 'none' : 'Not set', s: far ? `${Math.round(far.v.d!)}% of its shares` : set.length ? '' : 'needs your views' }],
    hL: 'Book delta', h: M?.shares ? `${Math.round((M.usd / M.shares) * 100)}%` : 'Not yet', hS: 'of the shares held', R: [{ l: 'Negative delta', v: cnt(negs) }, { l: 'No view set', v: cnt(V.filter((q) => !q.v.v).map((q) => q.n)) }] });
  return out;
}

/** Daily moves of each bet over the year, weighted by size today. */
const series = (x: Ctx) => { const R = x.f?.plan?.rets ?? {}, days = (x.f?.plan?.days ?? []) as string[]; return x.U.map((u) => { const L = u.tk.map((t) => ({ r: (R[t] ?? []) as (number | null)[], w: Math.max(x.by.get(t)!.w, 0.01) })); return days.map((_, i) => { let s = 0, w = 0; for (const q of L) { const v = q.r[i]; if (v != null) { s += v * q.w; w += q.w; } } return w ? s / w : null; }); }); };
/** Which bets move together, over a year of days. */
export function ring(x: Ctx) {
  const S = series(x), I = x.U.map((_, i) => i).filter((i) => x.U[i].kind !== 'calls'), P: [number, number, number][] = [], best = new Map<number, number>();
  for (const i of I) for (const j of I) if (i < j) { const c = corr(S[i], S[j]); if (c.days < 60) continue; P.push([i, j, r2(c.r)]); for (const q of [i, j]) best.set(q, Math.max(best.get(q) ?? 0, Math.abs(c.r))); }
  const up = [...P].sort((p, q) => q[2] - p[2]), nm = (p: [number, number, number]) => ({ l: [p[0], p[1]].map((i) => x.U[i].nm).join(' · '), v: p[2].toFixed(2).replace('-', '−') }), dn = up.filter((p) => p[2] <= -0.15).reverse(), alone = [...best].sort((p, q) => p[1] - q[1])[0];
  return { P: P.filter((p) => p[2] >= 0.2 || p[2] <= -0.15), G: P.length ? [{ t: 'Move together most', R: up.filter((p) => p[2] >= 0.1).slice(0, 3).map(nm) }, { t: 'Pull apart', R: dn.length ? dn.slice(0, 2).map(nm) : [{ l: 'None of them', v: '' }] }, ...(alone ? [{ t: 'Most on its own', R: [{ l: x.U[alone[0]].nm, v: `${alone[1].toFixed(2)} at most` }] }] : [])].filter((g) => g.R.length) : [] };
}

const FUNDS: Record<string, string> = { SMH: 'Chips', IGV: 'Software', XRT: 'Retail', KWEB: 'China internet', ITA: 'Aerospace', IPAY: 'Payments', URA: 'Uranium', IYT: 'Transport', XLE: 'Energy', XLP: 'Staples', XLV: 'Health care', XLC: 'Communication', XLF: 'Financials', XLY: 'Consumer', XLI: 'Industrials', XLB: 'Materials', XLU: 'Utilities', XLRE: 'Real estate', CARZ: 'Cars', XBI: 'Biotech', KRE: 'Regional banks', IYZ: 'Telecom', IEF: '10-year bonds' };
/** Of the index-like funds, the two each bet moves with most, and the one of rates, dollar, oil and gold that matters most to it. */
function drivers(x: Ctx) {
  const days = (x.f?.plan?.days ?? []) as string[], S = series(x), F = Object.keys(FUNDS).map((t) => ({ t, m: moves(closes(x.s, t), days) })).filter((q) => q.m.some((v) => v != null)), W = ([['10-year rate', '^TNX', true], ['Dollar', 'DX-Y.NYB', false], ['Oil', 'CL=F', false], ['Gold', 'GC=F', false]] as [string, string, boolean][]).map((q) => ({ n: q[0], t: q[1], rate: q[2], m: moves(closes(x.s, q[1]), days, q[2]) }));
  const home = (t: string) => { const e = x.s.companies[t]?.etf, s = x.s.sectors.find((q) => q.symbol === t)?.sector; return e && FUNDS[e] ? e : x.s.sectors.find((q) => q.etf && q.sector === s)?.symbol ?? null; };
  return x.U.map((u, i) => {
    const L = F.filter((q) => !u.tk.includes(q.t)).map((q) => ({ t: q.t, ...corr(S[i], q.m) })).filter((q) => q.days >= 60).sort((p, q) => q.r - p.r), by = new Map<string, number>(); let all = 0;
    for (const t of u.tk) { const n = x.by.get(t)!, h = home(t), v = Math.max(n.w, 0.01); all += v; if (h) by.set(h, (by.get(h) ?? 0) + v); }
    const top = [...by].sort((p, q) => q[1] - p[1])[0], own = top && top[1] >= all / 2 ? L.find((q) => q.t === top[0]) : null, f = own ? [own, ...L.filter((q) => q !== own).slice(0, 1)] : L.slice(0, 2);
    return { sec: own ?? (L[0]?.r >= 0.5 ? L[0] : null), f, w: W.map((q) => ({ n: q.n, t: q.t, rate: q.rate, ...corr(S[i], q.m) })).filter((q) => q.days >= 60).sort((p, q) => Math.abs(q.r) - Math.abs(p.r))[0] };
  });
}
const tie = (r: number) => (r >= 0.6 ? 'moves with it' : r >= 0.35 ? 'often moves with it' : r <= -0.35 ? 'moves against it' : Math.abs(r) < 0.15 ? 'little effect' : r > 0 ? 'a loose link' : 'often goes the other way');

/** What is moving, by bet: one row each, and the panel that opens beside it. */
export function bets(x: Ctx, mo: Mo) {
  const k = basis(x, mo), wk: Basis = k === 'w' ? 'w' : 'd', DR = drivers(x), W = words(x, k), U = x.U.filter((u) => u.kind !== 'calls'), rank = [...U].filter((u) => u.mv[k] != null).sort((p, q) => q.mv[k]! - p.mv[k]!), R = reports(x);
  const mvF = (t: string) => (wk === 'w' ? weekMove(x, t) : quote(x.s, t).d);
  return U.map((u) => {
    const i = x.U.indexOf(u), L = u.tk.map((t) => x.by.get(t)!).filter((n) => n.mv[k] != null).sort((p, q) => q.mv[k]! - p.mv[k]!), m = u.mv[k], up = L.filter((n) => n.mv[k]! >= 0.05), dn = L.filter((n) => n.mv[k]! <= -0.05), d = DR[i], f0 = d.sec, fm = f0 ? mvF(f0.t) : null;
    const contrib = (n: Name) => n.w * (n.mv[k] ?? 0), past = mo !== 'open' && k !== 'p', be = (n: string) => (past ? were(n) : is(n)), quiet = m == null || Math.abs(m) < 0.5, calm = k === 'w' ? 'A quiet week.' : k === 'p' ? 'Quiet so far.' : 'A quiet day.', say: string[] = [];
    if (u.tk.length === 1) {
      if (quiet) say.push(calm);
      if (f0 && fm != null && m != null && !quiet) { const F = f0.t === 'IEF' ? '10-year bonds' : `${FUNDS[f0.t]} as a group`; say.push(Math.sign(fm) !== Math.sign(m) && Math.abs(fm) >= 0.1 ? `${F} went the other way.` : Math.abs(m) > Math.abs(fm) + 0.3 ? `${F} moved less.` : Math.abs(fm) > Math.abs(m) + 0.3 ? `${F} ${m > 0 ? 'did better' : 'fell more'}.` : `${F} moved about the same.`); }
    } else if (m != null) {
      const z = m >= 0 ? 1 : -1, same = L.filter((n) => contrib(n) * z > 0).sort((p, q) => Math.abs(contrib(q)) - Math.abs(contrib(p))), tot = sum(same, (n) => Math.abs(contrib(n))), a = same[0], b = same[1], o = L.filter((n) => n.mv[k]! * z <= -0.5).sort((p, q) => contrib(p) * z - contrib(q) * z)[0];
      if (quiet && k !== 'w') say.push(calm); if (a) { const p = Math.abs(contrib(a)) / tot; say.push(p >= 0.85 ? `${a.nm} ${be(a.nm)} nearly all of it.` : p >= 0.5 || !b ? `${a.nm} ${be(a.nm)} most of it.` : `${a.nm} and ${b.nm} ${z > 0 ? 'did the work' : 'cost the most'}.`); }
      if (o) say.push(z < 0 ? `${o.nm} ${past ? 'held up' : `${is(o.nm)} holding up`}.` : `${o.nm} went the other way.`);
    }
    const sells = L.filter((n) => canSell(n, k)); if (sells.length) say.push(sells.length === 1 ? `${u.tk.length === 1 ? 'It is' : `${sells[0].nm} ${is(sells[0].nm)}`} up enough to sell calls.` : `${few(sells.map((n) => n.nm))} are up enough to sell calls.`);
    const st = u === rank[0] && m! >= 0.5 ? `Up most ${W.on}` : u === rank[rank.length - 1] && m! <= -0.5 ? `Down most ${W.on}` : quiet ? 'Quiet' : `${m! > 0 ? 'Up' : 'Down'} ${W.on}`;
    const held = u.tk.map((t) => x.by.get(t)!), cost = sum(held, (n) => (n.c.avgCost ?? 0) * n.sh), since = cost ? (sum(held, (n) => n.c.sinceUsd ?? 0) / cost) * 100 : null, val = sum(held, (n) => n.val), delta = val ? (sum(held, (n) => n.c.delta.shares * n.c.price) / val) * 100 : null;
    const V = held.map((n) => viewOf(x, n).v).filter(Boolean) as string[], bull = V.filter((v) => v.endsWith('bullish')).length, bear = V.filter((v) => v.endsWith('bearish')).length, word = (v: string) => `${v[0].toUpperCase()}${v.slice(1).replace('_', ' ')}`;
    const C = held.flatMap((n) => (n.c.callLegs as any[]).map((l) => ({ n, K: l.K, g: (l.K / n.c.price - 1) * 100 }))), past2 = C.filter((q) => q.g < 0).sort((p, q) => p.g - q.g)[0], nx = C.filter((q) => q.g >= 0).sort((p, q) => p.g - q.g)[0], near = nx ?? past2, cs = held.filter((n) => n.c.callsSold > 0).length, r = R.find((q) => u.tk.includes(q.t));
    const tile = (l: string, t: string, n: string, rate: boolean) => { const q = quote(x.s, t), mv = rate ? null : mvF(t); if (q.px == null) return null; let dd = '', z = 0; if (rate) { const Lr = closes(x.s, t), b = Lr.filter((p) => (wk === 'w' ? p[0] <= x.base : p[0] < x.sess)).pop()?.[1]; dd = b == null ? '' : `${Math.abs(q.px - b) < 0.005 ? '' : q.px < b ? '−' : '+'}${Math.abs(q.px - b).toFixed(2)} points`; } else if (mv != null) { dd = pc(mv); z = flat(mv) ? 0 : Math.sign(mv); } return { l, v: rate ? `${q.px.toFixed(2)}%` : t === 'DX-Y.NYB' ? q.px.toFixed(1) : `$${q.px.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, d: dd, n, z }; };
    return { u: i, nm: u.nm, w: r4(u.w), n: u.tk.length, sec: f0 && fm != null ? `${FUNDS[f0.t]} ${pc(fm)}` : '', mv: m == null ? null : r4(m), st, say: say.join(' '), up: up.length, dn: dn.length, hi: L[0] && !flat(L[0].mv[k]) && L[0].mv[k]! > 0 ? [L[0].nm, r4(L[0].mv[k]!)] : null, lo: L.length && L[L.length - 1].mv[k]! <= -0.05 ? [L[L.length - 1].nm, r4(L[L.length - 1].mv[k]!)] : null,
      F: [{ l: 'Since bought', v: since == null ? 'Not yet' : pc(since), s: 'shares only', z: since == null || flat(since) ? 0 : Math.sign(since) }, { l: 'Delta', v: delta == null ? 'Not yet' : `${Math.round(delta)}%`.replace('-', '−'), s: 'of its shares' }, !V.length ? { l: u.tk.length > 1 ? 'Your views' : 'Your view', v: 'Not set', s: 'in My views' } : u.tk.length === 1 ? { l: 'Your view', v: word(V[0]), s: 'set by you' } : { l: 'Your views', v: `${bull} up · ${bear} down`, s: V.length < u.tk.length ? `${u.tk.length - V.length} not set` : 'the rest neutral' },
        near ? { l: 'Nearest call sold', v: near.g < 0 ? 'Passed' : pc(near.g), s: `${u.tk.length > 1 ? `${near.n.nm} at ` : 'at '}$${near.K.toLocaleString('en-US')}` } : { l: 'Nearest call sold', v: 'None', s: 'no calls sold' }, { l: 'Calls sold', v: `${cs} of ${u.tk.length}`, s: u.tk.length > 1 ? 'companies' : 'company' }, r ? { l: 'Reports next', v: x.by.get(r.t)!.nm, s: wmd(r.d) } : { l: 'Reports next', v: 'None', s: x.s.companies[u.tk[0]]?.kind === 'etf' ? 'a fund' : 'no date yet' }],
      D: [...d.f.map((q) => tile(FUNDS[q.t], q.t, tie(q.r), false)), d.w ? tile(d.w.n, d.w.t, tie(d.w.r), d.w.rate) : null].filter(Boolean) };
  });
}

/** Movers: up most, down most, and the ones that left their own bet. */
export function movers(x: Ctx, mo: Mo) {
  const k = basis(x, mo), R = result(x, k), made = new Map((R?.names ?? []).map((n) => [n.t, n])), L = x.N.filter((n) => n.mv[k] != null && !flat(n.mv[k])).sort((p, q) => q.mv[k]! - p.mv[k]!);
  const tag = (n: Name) => {
    const d = made.get(n.t), v = viewOf(x, n), m = n.mv[k]!; if (canSell(n, k)) return 'Up enough to sell calls'; if (canBuy(n, k)) return 'Down enough to buy'; if (k === 'w' && m <= -10) return 'A hard week';
    if (!(n.sh > 0)) return 'Calls only'; if (m < 0 && d && d.sh < 0 && d.cs > 0 && d.cs >= -d.sh * 0.25) return `Your calls helped ${money(d.cs)}`; if (m < 0 && d && d.sh < 0 && d.pb > 0 && d.pb >= -d.sh * 0.25) return `Your puts helped ${money(d.pb)}`;
    return v.z === 'above' ? 'Above range' : v.z === 'below' ? 'Below range' : v.z === 'in' ? 'In range' : 'No view set';
  };
  const bet = (n: Name) => { const u = x.U[n.u]; return u?.kind === 'bet' ? u.nm : 'on its own'; };
  const row = (n: Name) => { const d = made.get(n.t); return { nm: n.nm, v: r4(n.mv[k]!), d: !(n.sh > 0) ? 'calls only' : `${d && Math.abs(d.sh) >= 1 ? `${money(d.sh, true)} · ` : ''}${bet(n)}`, tag: tag(n) }; };
  // against its bet without itself, so a big company is not compared with its own weight
  const own = x.N.filter((n) => n.mv[k] != null && x.U[n.u]?.kind === 'bet').map((n) => { const O = x.U[n.u].tk.filter((t) => t !== n.t).map((t) => x.by.get(t)!).filter((q) => q.mv[k] != null), W = sum(O, (q) => q.w); return { n, b: W ? sum(O, (q) => q.w * q.mv[k]!) / W : null }; }).filter((q) => q.b != null && Math.abs(q.b) >= 0.3 && !flat(q.n.mv[k]) && Math.sign(q.n.mv[k]!) !== Math.sign(q.b!) && Math.abs(q.n.mv[k]! - q.b!) >= (k === 'w' ? 2 : 1)).sort((p, q) => Math.abs(q.n.mv[k]! - q.b!) - Math.abs(p.n.mv[k]! - p.b!)).slice(0, 4);
  return [{ t: 'Up most', s: '', R: L.filter((n) => n.mv[k]! > 0).slice(0, 4).map(row) }, { t: 'Down most', s: '', R: L.filter((n) => n.mv[k]! < 0).slice(-4).reverse().map(row) }, { t: 'Not moving with its bet', s: ' / going their own way', R: own.map(({ n, b }) => ({ nm: n.nm, v: r4(n.mv[k]!), d: `the rest of its bet ${pc(b!)}`, tag: n.mv[k]! > 0 && b! < 0 && !canSell(n, k) ? 'Holding up' : tag(n) })) }].filter((g) => g.R.length);
}

/** Every company by its distance from its 20, 50, 100 and 200-day averages: now, the session before and a week before. */
export function averages(x: Ctx) {
  const DS = [20, 50, 100, 200], A = x.N.map((n) => {
    const L = closes(x.s, n.t).map((p) => p[1]), last = closes(x.s, n.t).at(-1)?.[0] ?? '', V = last < x.sess && n.c.price ? [...L, n.c.price] : L.length && n.c.price ? [...L.slice(0, -1), n.c.price] : L;
    const at = (back: number) => DS.map((d) => { const E = V.slice(0, V.length - back); if (E.length < d) return null; const m = sum(E.slice(-d), (v) => v) / d; return r4((E[E.length - 1] / m - 1) * 100); });
    return { n, a: at(0), y: at(1), w: at(5) };
  }).filter((q) => q.a.some((v) => v != null));
  const cross = (f: 'y' | 'w', up: boolean) => A.flatMap((q) => DS.map((d, i) => (q.a[i] != null && q[f][i] != null && (up ? q[f][i]! < 0 && q.a[i]! >= 0 : q[f][i]! >= 0 && q.a[i]! < 0) ? `${q.n.nm} (${d})` : '')).filter(Boolean)), full = A.filter((q) => q.a.every((v) => v != null)), sh3 = (L: string[]) => (L.length ? `${L.slice(0, 3).join(', ')}${L.length > 3 ? ` +${L.length - 3}` : ''}` : 'None');
  const U = x.U.map((u) => ({ u, C: DS.map((_, i) => { const L = A.filter((q) => u.tk.includes(q.n.t) && q.a[i] != null); return [L.filter((q) => q.a[i]! >= 0).length, L.length]; }) })).filter((g) => g.C.some((c) => c[1])), share = (g: (typeof U)[number]) => { const C = g.C.filter((c) => c[1]); return sum(C, (c) => c[0] / c[1]) / C.length; }, S = U.filter((g) => g.u.kind !== 'calls' && g.C.filter((c) => c[1]).length > 2).sort((p, q) => share(q) - share(p) || q.u.w - p.u.w), hi = S.filter((g) => share(g) >= 0.5), lo = [...S].reverse().filter((g) => share(g) < 0.5);
  const cu = cross('y', true), cd = cross('y', false), wu = cross('w', true).length, wd = cross('w', false).length, n = A.length, on = words(x, 'd').on;
  return {
    all: true, on, L: DS.map((_, i) => { const H = A.filter((q) => q.a[i] != null); return [H.filter((q) => q.a[i]! >= 0).length, H.length]; }), P: A.map((q) => ({ t: q.n.t, n: q.n.nm, u: q.n.u, w: r4(q.n.w), a: q.a, y: q.y, k: q.w })),
    S: [{ t: 'Above all four', n: full.filter((q) => q.a.every((v) => v! >= 0)).length, s: `of ${full.length}. The strong ones.` }, { t: 'Below all four', n: full.filter((q) => q.a.every((v) => v! < 0)).length, s: `of ${full.length}. The weak ones.` }, { t: `Crossed above ${on}`, n: cu.length, s: `${sh3(cu)} · ${wu} in a week` }, { t: `Crossed below ${on}`, n: cd.length, s: `${sh3(cd)} · ${wd} in a week` }],
    G: U.map((g) => ({ u: x.U.indexOf(g.u), C: g.C })), say: S.length < 2 ? '' : [hi.length ? `Strength is in ${then(hi.slice(0, 2).map((g) => g.u.nm))}.` : 'No bet is mostly above its averages.', lo.length ? `${then(lo.slice(0, 2).map((g) => g.u.nm))} ${lo.length > 1 || lo[0].u.many ? 'are' : 'is'} the weakest, mostly under ${lo.length > 1 || lo[0].u.many ? 'their' : 'its'} averages.` : 'None is mostly under its averages.'].join(' '),
  };
}
