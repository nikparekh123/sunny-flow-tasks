/** "Right now", market hours only: the day as a line with a pin where something happened, and up to five cards. */
import { dayOf, money, sum } from './src.ts';
import { clock, early, plus, wdl, wmd } from './blend-cal.ts';
import { and, few, pc, plans, quote, r1, type Ctx, type Name } from './blend-base.ts';
import { canBuy, canSell, lineOf } from './blend-book.ts';
import { reports } from './blend-world.ts';
import { dayPath } from './stories.ts';

/** The minute of the day a company first passed a line, from its five-minute prices. */
function passed(x: Ctx, n: Name, line: number): number | null {
  const q = x.s.tape[n.t], T = q?.dayT; if (!q?.prev || !T || q.day.length < 2) return null;
  const i = q.day.findIndex((p) => { const m = (p / q.prev! - 1) * 100; return line > 0 ? m >= line : m <= line; }); if (i < 0) return null;
  const at = new Date((T[0] + (i / (q.day.length - 1)) * (T[1] - T[0])) * 1000), [h, m] = at.toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' }).split(':').map(Number);
  return h * 60 + m;
}
/** Its way today in percent from last night's close, at most sixty points, ending where the price is now. */
function wayOf(x: Ctx, n: Name): number[] | undefined {
  const q = x.s.tape[n.t]; if (!q?.prev || q.day.length < 2) return undefined;
  const L = q.day, k = Math.max(1, Math.ceil(L.length / 60)), W = L.filter((_, i) => i % k === 0 || i === L.length - 1).map((p) => r1((p / q.prev! - 1) * 100)); W[W.length - 1] = r1(n.mv.d!); return W;
}
const EVN: Record<string, string> = { inflation: 'Inflation', jobs: 'Jobs report', rates: 'The Fed decides' };
/** How far the price is from what he paid, after a big move. */
const paid = (n: Name, m: number) => { const c = n.sh > 0 ? n.c.avgCost : null, p = c ? Math.round((n.c.price / c - 1) * 100) : null; return p == null ? '' : p === 0 ? ' That is about what you paid.' : ` ${p > 0 === m > 0 ? 'Now' : 'Still'} ${Math.abs(p)}% ${p > 0 ? 'above' : 'below'} what you paid.`; };
export function now(x: Ctx) {
  if (!x.today) return null; // the first minutes of a day, before anything of today is known
  const d = dayOf(x.s, x.a), end = early(x.day) ? 780 : 960, nm = (t: string) => x.by.get(t)?.nm ?? t, C: any[] = [];
  // what crossed a line today: enough to sell calls, enough to buy, else 5% either way
  const X = x.N.filter((n) => n.mv.d != null && (canSell(n, 'd') || canBuy(n, 'd') || Math.abs(n.mv.d) >= 5)).map((n) => { const s = canSell(n, 'd'), b = canBuy(n, 'd'), L = s ? lineOf(n) : b ? -10 : n.mv.d! > 0 ? 5 : -5; return { n, s, b, L, m: passed(x, n, L) }; }).sort((p, q) => +(q.s || q.b) - +(p.s || p.b) || Math.abs(q.n.mv.d!) - Math.abs(p.n.mv.d!));
  const M = plans(x.s), soon = M.filter((r) => r.d === x.day && r.t).map((r) => ({ n: EVN[r.cat] ?? r.name, m: +r.t.slice(0, 2) * 60 + +r.t.slice(3, 5), t: r.t })).filter((r) => r.m > x.min && r.m <= end)[0] ?? null;
  const pins = [...X.filter((q) => q.m != null).slice(0, 4).map((q) => ({ m: q.m!, t: q.n.t, f: false, a: `${q.n.nm} ${q.L > 0 ? 'rose' : 'fell'} more than ${Math.abs(q.L)}%` })), ...(soon ? [{ m: soon.m, t: '', f: true, a: soon.n }] : [])].sort((p, q) => p.m - q.m).map((p, i) => ({ ...p, k: String(i + 1) })), pin = (t: string) => pins.find((p) => p.t === t && !p.f)?.k ?? '';

  const L = d.names.filter((n) => Math.abs(n.sh) >= 1), z = d.parts.sh < 0 ? -1 : 1, S = L.filter((n) => n.sh * z > 0).sort((p, q) => (q.sh - p.sh) * z), all = sum(S, (n) => Math.abs(n.sh));
  // the options or the hedge decided the day when it went the other way than the shares
  const P2: Record<string, [string, string]> = { cs: ['Calls sold', 'The calls you sold'], pb: ['Your puts', 'Your puts'], cb: ['Calls bought', 'The calls you bought'], ps: ['Puts sold', 'The puts you sold'], he: ['The hedge', 'The hedge'] }, way = d.usd < 0 ? -1 : 1, O = Object.keys(P2).map((k) => ({ k, v: d.parts[k as 'cs'] })).filter((q) => q.v * way >= 1).sort((p, q) => (q.v - p.v) * way), oAll = sum(O, (q) => Math.abs(q.v));
  if (O.length && d.parts.sh * way <= 0 && oAll > 0) {
    const a = O[0], W = O.slice(0, 4).map((q) => r1(Math.abs(q.v) / oAll * 100));
    C.push({ k: 'drive', l: 'Driving today', v: P2[a.k][0], s: `${P2[a.k][1]} ${way < 0 ? 'cost' : 'made'} ${money(Math.abs(a.v))}. Your shares ${d.parts.sh < 0 ? 'lost' : 'made'} ${money(Math.abs(d.parts.sh))}.`, pin: '', B: W, z: way });
  } else if (S.length && all > 0) {
    const a = S[0], o = L.filter((n) => n.sh * z < 0), B = S.slice(0, 3).map((n) => Math.abs(n.sh) / all * 100), rest = 100 - sum(B, (v) => v), p = d.parts, back = ([['Your puts', p.pb], ['The calls you sold', p.cs], ['The hedge', p.he]] as [string, number][]).filter((q) => q[1] * z < 0 && Math.abs(q[1]) >= all * 0.1).sort((q, w) => Math.abs(w[1]) - Math.abs(q[1]))[0];
    const act = back ? ` ${back[0]} ${z < 0 ? 'gave back' : 'cost'} ${money(Math.abs(back[1]))}.` : '';
    C.push({ k: 'drive', l: 'Driving today', v: nm(a.t), s: S.length === 1 ? `It is all of what ${z < 0 ? 'fell' : 'rose'}: ${money(Math.abs(a.sh))}.${act}` : `It is ${money(Math.abs(a.sh))} of the ${money(all)} your ${o.length ? (z < 0 ? 'fallers' : 'risers') : 'shares'} ${z < 0 ? 'lost' : 'made'}.${act}`, pin: pin(a.t), B: [...B, rest].map(r1).filter((v) => v > 0.4), z });
  }
  const q = quote(x.s, 'QQQ').d;
  if (d.pct != null && q != null) { const v = r1(d.pct) - r1(q), top = Math.max(Math.abs(d.pct), Math.abs(q), 0.05), say = (m: number) => (Math.abs(m) < 0.05 ? 'flat' : `${m > 0 ? 'up' : 'down'} ${pc(Math.abs(m), false)}`); C.push({ k: 'vs', l: 'Against the market', v: pc(v), s: `You are ${say(d.pct)} and QQQ is ${say(q)}.`, w: [r1(Math.abs(d.pct) / top * 70), r1(Math.abs(q) / top * 70)] }); }
  if (X.length) {
    const a = X[0], same = X.slice(1).filter((o) => (a.s ? o.s : a.b ? o.b : !o.s && !o.b && o.L === a.L)).map((o) => o.n.nm), m = a.n.mv.d!;
    C.push({ k: 'line', l: 'Crossed a line', v: a.n.nm, s: `${a.s ? 'Up enough to sell calls.' : a.b ? 'Down enough to buy.' : `${m > 0 ? 'Rose' : 'Fell'} more than 5%.`}${same.length ? ` So ${same.length > 1 ? 'are' : a.s || a.b ? 'is' : 'did'} ${few(same, 2)}.`.replace('So are', a.s || a.b ? 'So are' : 'So did') : a.s || a.b ? '' : paid(a.n, m)}`, pin: pin(a.n.t), m: r1(m), ln: a.L, sp: wayOf(x, a.n) });
  }
  const cs = d.parts.cs, CS = d.names.filter((n) => Math.sign(n.cs) === Math.sign(cs) && Math.abs(n.cs) >= 1).sort((p, w) => Math.abs(w.cs) - Math.abs(p.cs));
  if (x.N.some((n) => n.c.callsSold > 0)) {
    const way1 = dayPath(x.s, x.a)?.cs, T = CS.slice(0, Math.abs(CS[1]?.cs ?? 0) >= Math.abs(CS[0]?.cs ?? 0) * 0.5 ? 2 : 1), fit = T.length && T.every((n) => (x.by.get(n.t)?.mv.d ?? 0) * cs < 0), many = T.length > 1;
    C.push({ k: 'calls', l: 'Calls sold', v: money(cs, true), s: fit ? `${and(T.map((n) => nm(n.t)))} ${cs > 0 ? 'fell' : 'rose'}, so ${many ? 'their' : 'its'} calls cost ${cs > 0 ? 'less' : 'more'} to buy back.` : `What the calls you sold ${cs < 0 ? 'cost' : 'made'} you today, on paper.`, pin: T.length ? pin(T[0].t) : '', Z: cs < 0 ? -1 : 1, sp: way1?.map((v) => Math.round(v)) });
  }
  const R = reports(x), r0 = R[0], when = (o: string) => (o === x.day ? 'today' : o === plus(x.day, 1) ? 'tomorrow' : o < plus(x.day, 7) ? wdl(o) : wmd(o)), who = r0 ? `${few(R.filter((r) => r.d === r0.d).map((r) => nm(r.t)), 2)} ${R.filter((r) => r.d === r0.d).length > 1 ? 'report' : 'reports'} ${when(r0.d)}.` : '';
  if (soon) C.push({ k: 'next', l: 'Coming up', v: clock(soon.t), s: `${soon.n}. ${who}`.trim(), pin: pins.find((p) => p.f)?.k ?? '', at: soon.m });
  else {
    const m = M.find((r) => r.d > x.day), mn = m ? EVN[m.cat] ?? m.name : '', days = m ? Math.round((Date.parse(m.d) - Date.parse(x.day)) / 864e5) : 0;
    if (r0 && (!m || r0.d <= m.d)) C.push({ k: 'next', l: 'Coming up', v: nm(r0.t), s: `Reports ${when(r0.d)}${r0.when === 'amc' ? ', after the close' : r0.when === 'bmo' ? ', before the open' : ''}.${m ? ` ${mn} ${when(m.d)}.` : ''}`, pin: '', w0: '' });
    else if (m) C.push({ k: 'next', l: 'Coming up', v: wmd(m.d), s: `${mn} at ${clock(m.t)}. ${who}`.trim(), pin: '', w0: days === 1 ? 'tomorrow' : `in ${days} days` });
  }
  return { end, P: pins.map(({ m, k, f, a }) => ({ m, k, f, a, tm: f ? clock(`${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`).replace(/ [AP]M/, '') : '' })), C };
}
