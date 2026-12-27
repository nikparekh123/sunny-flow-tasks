/**
 * The company banner's stories. Each stands next to something and is only told when its data is real.
 * A line = [name, values evenly spaced over the time shown, unit, 1 when it is a level that does not move].
 * A story = { w: words, c: color, l: lines, q: small label, to: where today is when the line goes on }.
 */
import { money, r2, type Src } from './src.ts';
import { FIELD, fieldOf, label } from './research-field.ts';

export type Line = [string, number[], string, 1?];
export interface Story { k: string; w: string; c: 'g' | 'r' | 'y' | 'w'; l: Line[]; q: string; to?: number }
/** What the stories need to know about one company. */
export interface One {
  t: string; n: string; price: number; move: number; live: boolean; when: string; year: number[];
  pos: { shares: number; paid: number | null; since: number | null; sinceUsd: number | null; path: number[]; bought: number; boughtSince: number | null; sold: { K: number; q: number; usd: number }[]; puts: { K: number; q: number }[]; calls: number[] | null } | null;
  fair: { lo: number; hi: number; own: boolean } | null;
}
const N0 = (v: number) => Math.round(v).toLocaleString('en-US');
export const P2 = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const KK = (v: number) => `$${v.toLocaleString('en-US', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
/** Evenly thinned to at most n values, first and last kept. */
export const thin = (a: number[], n: number) => (a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.round((i * (a.length - 1)) / (n - 1))]));
const level = (name: string, v: number, unit: string): Line => [name, [v], unit, 1];

/** The move of the last session: the official closes once they are in, the live line before that. */
export function moveOf(s: Src, t: string, sess: string, live: boolean): number | null {
  const w = s.world[t];
  if (!live && w && w.length > 1 && w[w.length - 1][0] === sess) return r2((w[w.length - 1][1] / w[w.length - 2][1] - 1) * 100);
  const p = s.tape[t]?.pct;
  return p == null ? null : r2(p);
}
function dayLine(s: Src, t: string, end: number): number[] | null {
  const x = s.tape[t];
  if (!x?.prev || x.day.length < 2) return null;
  const L = thin(x.day.map((v) => r2((v / x.prev! - 1) * 100)), 44);
  return [...L.slice(0, -1), end];
}
/** Everyone, or only this one? Said only as strongly as the numbers allow. */
export function moveWords(n: string, m: number, fund: number, all: number[], f: string, one: boolean, live: boolean): string {
  const flat = (v: number) => Math.abs(v) < 0.15, is = one ? 'is' : 'are', hi = Math.max(...all), lo = Math.min(...all), most = (up: boolean) => all.filter((v) => (up ? v >= 0.15 : v <= -0.15)).length * 2 > all.length;
  const still = all.every((v) => Math.abs(v) < 0.3);
  if (flat(m)) return still ? `${n} ${live ? 'is' : 'was'} flat, like ${f}` : most(fund > 0) ? `${n} ${live ? 'is' : 'was'} flat while ${f} ${fund > 0 ? (live ? `${is} up` : 'rose') : live ? `${is} down` : 'fell'}` : `${n} ${live ? 'is' : 'was'} flat, ${f} ${live ? is : one ? 'was' : 'were'} mixed`;
  const up = m > 0, v = up ? (live ? 'is up' : 'rose') : live ? 'is down' : 'fell', first = up ? m > hi : m < lo, last = up ? m < lo : m > hi, edge = up ? m - hi : lo - m, best = Math.max(up ? hi : -lo, 0.5), a = Math.abs(m);
  if (first && still && a >= 1) return `${n} ${v} while ${f} barely moved`;
  if (first && all.every((x) => (up ? x <= -0.15 : x >= 0.15))) return `${n} ${v} while ${f} ${up ? (live ? `${is} down` : 'fell') : live ? `${is} up` : 'rose'}`;
  if (first && a >= 0.3 && all.every((x) => (up ? x < 0.15 : x > -0.15))) return `${n} ${v} while ${f} ${live ? `${is} not` : 'did not'}`;
  if (first && edge >= 2 && a >= 2 * best) return up ? `${n} ${v} far more than ${f}` : `${n} ${live ? 'is falling' : 'fell'} much harder than ${f}`;
  if (first) return edge < 0.15 ? `${n} ${v} a little more than ${f}` : `${n} ${v} more than ${f}`;
  if ((up ? fund <= -0.15 : fund >= 0.15) && most(!up)) return `${n} ${v} while ${f} ${up ? (live ? `${is} down` : 'fell') : live ? `${is} up` : 'rose'}`;
  if (last) return `${n} ${v} less than ${f}`;
  return most(up) ? `${n} ${v} with ${f}` : `${n} ${v}, ${f} ${live ? is : one ? 'was' : 'were'} mixed`;
}
const whole = (v: number) => { const a = Math.abs(v); return `${a >= 1 ? N0(a) : a.toFixed(1)}%`; };
/** A government series as percent since a year before its last month. */
export function yearOf(L: [string, number][] | undefined): number[] | null {
  if (!L || L.length < 4) return null;
  const end = L[L.length - 1], from = `${+end[0].slice(0, 4) - 1}${end[0].slice(4)}`, i = L.findIndex((x) => x[0] >= from);
  if (i < 0 || L.length - i < 4 || L[i][0].slice(0, 7) !== from.slice(0, 7)) return null;
  return thin(L.slice(i).map((x) => r2((x[1] / L[i][1] - 1) * 100)), 40);
}
/** Its quarters, when the reader has them: sales and profit in dollars. */
interface Quarter { d: string; rev: number | null; net: number | null }
const quarters = (F: any): Quarter[] => (F?.cur && F.cur !== 'USD' ? [] : ((F?.q ?? []) as Quarter[]).filter((x) => x.rev != null && x.net != null));
const big = (v: number) => (Math.abs(v) >= 1e9 ? `$${(Math.abs(v) / 1e9).toFixed(1)}B` : `$${N0(Math.abs(v) / 1e6)}M`);

export function stories(s: Src, o: One, rep: { fair: number | null; goal: any | null } | null): Story[] {
  const { t, n, price, pos } = o, F = s.facts[t], out: (Story & { score: number })[] = [], fd = fieldOf(s, t);
  const put = (x: Story, score: number) => out.push({ ...x, score });
  const sess = s.sd.T.collar.sess as string;

  // 1. is it only this one?
  const own = dayLine(s, t, o.move), near = [fd.etf, ...fd.rivals].filter((x): x is string => !!x && x !== t).map((x) => { const m = moveOf(s, x, sess, o.live), l = m == null ? null : dayLine(s, x, m); return l ? { x, m: m!, l } : null; }).filter(Boolean) as { x: string; m: number; l: number[] }[];
  if (own && near.length) put({ k: 'today', w: moveWords(n, o.move, near[0].m, near.map((x) => x.m), fd.words, fd.one, o.live), c: o.move > 0 ? 'g' : o.move < 0 ? 'r' : 'w', l: [[n, own, '%'], ...near.map((x) => [label(s, x.x), x.l, '%'] as Line)], q: o.when }, 1e9);

  // 2. is it doing better than its field?
  if (t === 'TLT') {
    const L = s.fred.DGS10, y = yearLevel(L);
    if (y) put({ k: 'field', w: `The 10-year rate is ${y.now.toFixed(2)}%, ${Math.abs(y.now - y.then) < 0.005 ? 'the same as' : y.now > y.then ? `up from ${y.then.toFixed(2)}%` : `down from ${y.then.toFixed(2)}%`} a year ago`, c: 'w', l: [['10-year rate', y.path, '2'], level('a year ago', y.then, '2')], q: 'past year' }, 1e8);
  } else if (fd.etf === 'XLE') {
    const y = yearLevel(s.world['CL=F']);
    if (y) { const a = Math.round(y.now), b = Math.round(y.then); put({ k: 'field', w: a === b ? `Oil is $${a} a barrel, the same as a year ago` : `Oil is $${a} a barrel, ${a > b ? 'up' : 'down'} from $${b} a year ago`, c: a === b ? 'w' : a > b ? 'g' : 'r', l: [['Oil, a barrel', y.path, '$'], level('a year ago', r2(y.then), '$')], q: 'past year' }, 1e8); }
  } else if (F?.revGrowth != null && FIELD[t]) {
    const f = FIELD[t], y = yearOf(s.fred[f.id]);
    if (y) {
      const v = y[y.length - 1], g = r2(F.revGrowth * 100), Q = quarters(F), last = Q[Q.length - 1];
      // its own way there: the year before is this quarter without its growth, then the quarters in between
      // (a quarter far outside that way is a season, such as the holidays, which the government's number has taken out: then only the two ends)
      const mid = Q.length >= 4 ? Q.slice(-4, -1).map((x) => r2((x.rev! / (last.rev! / (1 + F.revGrowth)) - 1) * 100)) : [], season = mid.some((v) => v > Math.max(0, g) + 10 || v < Math.min(0, g) - 10);
      const mine = [0, ...(season ? [] : mid), g], wide = f.id === 'B935RC1Q027SBEA' ? yearOf(s.fred.B985RC1Q027SBEA) : null;
      const its = Math.abs(g) < 0.5 ? 'its sales did not grow' : `its sales ${g > 0 ? 'grew' : 'fell'} ${whole(g)}`;
      put({ k: 'field', w: `${f.say(whole(v), v >= 0)}, ${its}`, c: g >= v ? 'g' : 'r', l: [['Its sales', mine, '%'], [f.name, y, '%'], ...(wide ? [['Software spending', wide, '%'] as Line] : [])], q: 'past year' }, 1e8);
    }
  }
  // 3. what it sold and what it kept
  const Q = quarters(F), z = Q[Q.length - 1];
  if (z && Q.length >= 3) {
    const u = Q.every((x) => Math.abs(x.rev!) < 1e9) ? 'M' : 'B', by = u === 'M' ? 1e6 : 1e9;
    put({ k: 'quarter', w: z.net! >= 0 ? `It sold ${big(z.rev!)} last quarter and kept ${big(z.net!)} of it` : `It sold ${big(z.rev!)} last quarter and lost ${big(z.net!)}`, c: z.net! >= 0 ? 'g' : 'r', l: [['Sales', Q.slice(-5).map((x) => r2(x.rev! / by)), u], ['Profit', Q.slice(-5).map((x) => r2(x.net! / by)), u]], q: 'a quarter' }, 0.45);
  }
  // 4. where it says it is going (only from a report)
  if (rep?.goal) { const G = rep.goal; put({ k: 'goal', w: G.words, c: G.now >= G.before ? 'g' : 'r', l: [[G.name, G.path, G.unit], level('Before', G.level ?? G.before, G.unit)], q: G.when, to: G.to }, 1); }
  const paid = pos?.paid ? [level('You paid', pos.paid, '$')] : [];
  // 5. what it is worth: his own number first, the report's only when he has none
  if (rep?.fair && !o.fair?.own) put({ k: 'worth', w: `Its report says it is worth ${KK(Math.round(rep.fair))}, it trades at ${KK(Math.round(price))}`, c: price <= rep.fair ? 'g' : 'r', l: [[n, o.year, '$'], level('The report', rep.fair, '$'), ...paid], q: 'now' }, 0.95);
  else if (o.fair?.own) { const { lo, hi } = o.fair; put({ k: 'worth', w: price < lo ? `Your fair value starts at ${KK(lo)}, it trades at ${P2(price)}` : price > hi ? `Your fair value ends at ${KK(hi)}, it trades at ${P2(price)}` : `It trades at ${P2(price)}, inside your fair value`, c: price > hi ? 'r' : 'g', l: [[n, o.year, '$'], ...(lo === hi ? [level('Fair value', lo, '$')] : [level('Lowest fair', lo, '$'), level('Highest fair', hi, '$')]), ...paid], q: 'now' }, 0.95); }
  if (pos) {
    // 6. what he made on it
    // (with bought calls beside the shares it says that this is only the shares)
    if (pos.paid && pos.since != null && pos.sinceUsd != null && Math.abs(pos.sinceUsd) >= 1) put({ k: 'since', w: `You are ${pos.sinceUsd > 0 ? 'up' : 'down'} ${money(Math.abs(pos.sinceUsd))}${pos.bought ? ' on your shares' : ''} since you bought at ${P2(pos.paid)}`, c: pos.sinceUsd > 0 ? 'g' : 'r', l: [[n, pos.path.length > 4 ? pos.path : o.year, '$'], ...paid], q: 'now' }, Math.min(0.9, 0.35 + Math.abs(pos.since) / 30));
    else if (!pos.shares && pos.bought && pos.boughtSince != null && pos.calls && pos.calls.length > 4) put({ k: 'since', w: `Your ${N0(pos.bought)} calls are ${pos.boughtSince > 0 ? 'up' : 'down'} ${Math.abs(pos.boughtSince).toFixed(1)}% since you bought`, c: pos.boughtSince > 0 ? 'g' : 'r', l: [['Your calls', pos.calls, '%'], level('Even', 0, '%')], q: 'since you bought' }, 0.9);
    // 7. what if it is called away
    const C = pos.sold.filter((x) => x.K > price).sort((a, b) => a.K - b.K);
    if (C.length) {
      const K = C[0].K, q = C[0].q, all = C.reduce((a, x) => a + x.q, 0), need = all * 100, path = [...thin(o.year, 40), K];
      const line = (nm: string): Line[] => [[nm, path, '$'], ...paid, level('Now', price, '$')];
      let w: string, c: Story['c'] = 'g', nm = 'Called away';
      if (!pos.shares) { c = all > pos.bought ? 'y' : 'w'; nm = 'First call sold'; w = `What if ${n} passes ${KK(K)}? ${pos.bought ? (all > pos.bought ? `You sold ${N0(all)} calls and bought ${N0(pos.bought)}` : `${N0(all)} of your ${N0(pos.bought)} calls stop gaining`) : `You sold ${N0(all)} calls and have no shares`}`; }
      else if (need > pos.shares + pos.bought * 100) { c = 'y'; nm = 'First calls'; w = `What if ${n} passes ${KK(K)}? Your ${all === 1 ? 'call needs' : `${N0(all)} calls need`} ${N0(need)} shares, you have ${N0(pos.shares)}`; }
      else {
        // shares sold x (strike less what he paid), and what those calls brought in
        const sh = Math.min(q * 100, pos.shares), made = pos.paid ? sh * (K - pos.paid) + C[0].usd : NaN;
        if (made < 0) c = 'r';
        w = `What if ${n} is called at ${KK(K)}? ${sh === pos.shares ? `All ${N0(sh)} of your` : `${N0(sh)} of your ${N0(pos.shares)}`} shares sell${Math.abs(made) >= 1 ? ` and ${made > 0 ? 'make' : 'lose'} ${money(Math.abs(made))}` : ''}`;
      }
      put({ k: 'called', w, c, l: line(nm), q: 'if it gets there', to: 0.5 }, c === 'y' ? 0.6 : Math.max(0.3, 0.8 - (K / price - 1)));
    }
    // 8. are his puts close? (within 10%)
    if (pos.puts.length) {
      const all = pos.puts.reduce((a, x) => a + x.q, 0), top = [...pos.puts].sort((a, b) => b.q - a.q)[0], main = top.q * 2 > all ? top.K : Math.max(...pos.puts.map((x) => x.K)), who = pos.puts.length === 1 ? (all === 1 ? 'Your put' : 'Your puts') : top.q * 2 > all ? 'Most of your puts' : 'Your first puts', v = all === 1 ? 's' : '';
      if (main > price * 0.9) put({ k: 'puts', w: `${who} ${main > price ? `hold${v} at` : `start${v} at`} ${KK(main)}, the price is ${P2(price)}`, c: main > price ? 'g' : 'w', l: [[n, o.year, '$'], level(all === 1 ? 'Your put' : 'Your puts', main, '$')], q: 'now' }, main > price ? 0.85 : 0.85 - (1 - main / price) * 4);
    }
  }
  // five at most: the first two stay, the rest by what matters most, told in the usual order
  const keep = new Set([...out].sort((a, b) => b.score - a.score).slice(0, 5));
  return out.filter((x) => keep.has(x)).map(({ score: _, ...x }) => x);
}
/** A price or a rate now against a year before, with its path. */
export function yearLevel(L: [string, number][] | undefined): { now: number; then: number; path: number[] } | null {
  if (!L || L.length < 100) return null;
  const end = L[L.length - 1], from = `${+end[0].slice(0, 4) - 1}${end[0].slice(4)}`, i = Math.max(0, L.findIndex((x) => x[0] >= from));
  if (Date.parse(end[0]) - Date.parse(L[i][0]) < 350 * 864e5) return null;
  return { now: end[1], then: L[i][1], path: thin(L.slice(i).map((x) => r2(x[1])), 60) };
}
