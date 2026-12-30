/**
 * The words of the Home stories in two sentences (Nik, 30 December 2026): the read, and one thing worth knowing about it.
 * Every second sentence is a sum over real prices, reports or holdings, and stands only when it is true. Context, never advice.
 * Shared by sunny-stories (the market) and sunny-pages (the account); what differs is only the data they hand in.
 */
import { GROUPS } from './groups.ts';
import { groupOf, type Mind, months, plus, type Sp } from './mind.ts';
import { NAMES } from './names.ts';

/** The kinds of second sentence: Read, Trend, Behind it, Your book, beSide, Next. */
export type Lab = 'R' | 'T' | 'B' | 'Y' | 'S' | 'N';
/** One way to say a story: its kind, the headline, the second sentence. */
export type Way = [lab: Lab, a: string, b: string];
export interface Fact { lab: Lab; b: string; /** how telling it is */ s: number; /** its own headline */ a?: string; /** about both of them: needs the headline that names both */ rel?: 1 }
/** The longest a sentence may be: the page keeps room for this much and never cuts or shrinks (design of 30 December). */
export const LONG = { a: 66, b: 90 };
export const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], dm = (d: string) => `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]}`, mon = (d: string) => MON[+d.slice(5, 7) - 1];
export const NTH = ['', '', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];
export const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase()), num = (n: number) => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] ?? String(n), and = (L: string[]) => (L.length > 1 ? `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}` : L[0] ?? '');
export const pct = (v: number) => { const a = Math.abs(v); return `${a >= 9.95 ? Math.round(a) : Number(a.toFixed(1))}%`; }, ud = (v: number) => (v > 0 ? 'up' : 'down');
export const share = (v: number) => (v < 1 ? 'less than 1%' : Math.abs(v - 20) < 1.2 ? 'about a fifth' : `about ${Math.round(v)}%`), usd = (k: number) => `$${Number.isInteger(k) ? k.toLocaleString('en-US') : k.toFixed(2)}`;
export const IN: Record<Sp, string> = { d: 'today', w: 'this week', m: 'in a month', q: 'in 3 months', y: 'in a year' };
/** Under this it did not move, and under the second the words stay soft. */
const STILL: Record<Sp, number> = { d: 0.35, w: 0.8, m: 1.5, q: 2.5, y: 3.5 }, SOFT: Record<Sp, number> = { d: 2.5, w: 3, m: 5, q: 7, y: 8 }, LEVEL: Record<Sp, number> = { ...STILL, d: 0.15 };
const near = (a: number, b: number, by: number) => Math.abs(a - b) <= by, lg = (v: number) => Math.log(1 + v / 100);
const part = (a: number) => a > 52.5 && a < 62 ? 'more than half' : near(a, 50, 2.5) ? 'half' : a >= 44.5 && a < 47.5 ? 'nearly half' : null;
/** What it did, in the past tense: the word fits the size. */
export function did(v: number, sp: Sp, plain = false): string {
  const a = Math.abs(v); if (a <= STILL[sp]) return sp === 'd' || sp === 'w' ? 'barely moved' : 'ended level';
  if (v < 0) { const f = plain ? null : part(a); return f ? `lost ${f}` : a < SOFT[sp] ? `slipped ${pct(v)}` : `fell ${pct(v)}`; }
  if (!plain && v >= 85) { const x = 1 + v / 100; return v < 99.5 ? 'nearly doubled' : v < 108 ? 'doubled' : v < 175 ? 'more than doubled' : v < 199 ? 'nearly tripled' : v < 212 ? 'tripled' : v < 290 ? 'more than tripled' : `is worth ${num(Math.round(x))} times as much`; }
  const f = plain ? null : part(a); return f && !f.includes('more') ? `rose by ${f}` : a < SOFT[sp] ? `gained ${pct(v)}` : `rose ${pct(v)}`;
}
/** The day's change as a state: "up 1.2%", or "level". */
export const lvl = (v: number) => (Math.abs(v) < 0.15 ? 'level' : `${ud(v)} ${pct(v)}`);
/** A group in one word, how one of it is called, and all of it. */
const G: Record<string, [short: string, one: string, many: string]> = { Chips: ['chips', 'chip maker', 'chip makers'], Memory: ['memory', 'memory maker', 'memory makers'], Software: ['software', 'software company', 'software companies'], Cybersecurity: ['security', 'security company', 'security companies'], 'Big tech': ['big tech', 'big tech company', 'big tech companies'], AI: ['AI', 'AI company', 'AI companies'], Space: ['space', 'space company', 'space companies'], Defense: ['defense', 'defense company', 'defense companies'], Uranium: ['uranium', 'uranium miner', 'uranium miners'], Oil: ['oil', 'oil company', 'oil companies'], Payments: ['payments', 'payment company', 'payment companies'], 'Big stores': ['the big stores', 'big store', 'big stores'], 'Online shops': ['online shopping', 'online shop', 'online shops'], Sportswear: ['sportswear', 'sportswear brand', 'sportswear brands'], Restaurants: ['restaurants', 'restaurant', 'restaurants'], Drinks: ['drinks', 'drink maker', 'drink makers'], Cars: ['cars', 'carmaker', 'carmakers'], 'Chinese internet': ['Chinese internet', 'Chinese internet company', 'Chinese internet companies'], Streaming: ['streaming', 'streaming company', 'streaming companies'], Pharma: ['big pharma', 'drug maker', 'drug makers'], Biotech: ['biotech', 'biotech company', 'biotech companies'], 'Health insurers': ['health insurance', 'health insurer', 'health insurers'], 'Tax and credit': ['tax and credit', 'tax and credit company', 'tax and credit companies'], 'Rides and delivery': ['rides and delivery', 'ride company', 'ride and delivery companies'], 'Big banks': ['banking', 'big bank', 'big banks'], Transport: ['transport', 'shipper and railway', 'shippers and railways'], Insurers: ['insurance', 'insurer', 'insurers'], 'Phone companies': ['phones', 'phone company', 'phone companies'] };
const SUB: Record<string, string> = { Chips: 'Chips', Software: 'Software', Cybersecurity: 'Security stocks', 'Big tech': 'Big tech', Biotech: 'Biotech', 'Chinese internet': 'Chinese internet', Pharma: 'Big pharma', Space: 'Space stocks', Defense: 'Defense stocks' };
export const sub = (g: string) => SUB[g] ?? cap(GROUPS.find((x) => x.n === g)?.pl ?? g);
export const grp = (g: string) => G[g] ?? (() => { const x = GROUPS.find((z) => z.n === g); return [x?.n.toLowerCase() ?? g, x?.pl.replace(/ies$/, 'y').replace(/s$/, '') ?? g, x?.pl ?? g] as [string, string, string]; })();
/** One thing ("it") or many ("they"). */
export interface Who { It: string; it: string; is: string; has: string; its: string; them: string }
export const IT: Who = { It: 'It', it: 'it', is: "it's", has: 'It has', its: 'its', them: 'it' }, THEY: Who = { It: 'They', it: 'they', is: "they're", has: 'They have', its: 'their', them: 'them' };
const ONE = new Set(['Software', 'Big tech', 'Biotech', 'Chinese internet', 'Big pharma']);
export const whoIs = (n: string) => (ONE.has(n) || /^(Oil|Gold|Silver|Copper|Bitcoin|The dollar|QQQ|ARK\w|America|China|Korea|India|Taiwan|Brazil|Technology|Media|Utilities|Energy)$/.test(n) ? IT : THEY);
/** What a company's own record adds: the days it reported, before the open or after the close, and its sector. */
export interface About { said: string[]; when: string | null }

/** The words for one account. `facts`: its companies' reports. `made`: what each company made over the last month, best first (null when not known). */
export function speak(M: Mind, facts: Record<string, any>, when: Record<string, string>, made: [string, number][] | null, name: (t: string) => string = (t) => NAMES[t] ?? t) {
const T = M.TODAY, nm = name, held = (t: string) => (M.w[t] ?? 0) > 0;
const next = (t: string, D: string) => { const r = M.rep[t]; return r && r.d > D && r.d <= plus(D, 45) ? r : null; };
/** The day the market could first react to a report: the same day when it came before the open, the next one when it came after the close. Unknown: null, and nothing is claimed. */
const onReport = (t: string, d: string) => { const L = M.y[t] ?? [], i = L.findIndex((r) => r[0] >= d), w = when[t]; return i < 0 || !w ? null : L[i + (w === 'amc' && L[i][0] === d ? 1 : 0)]?.[0] ?? null; };
/** How far its last reports moved it. */
const around = (t: string) => { const S = (facts[t]?.said ?? []) as string[], A = S.map((d) => { const L = M.y[t] ?? [], i = L.findIndex((r) => r[0] >= d); return i > 0 && L[i + 1] ? Math.abs(L[i + 1][1] / L[i - 1][1] - 1) * 100 : null; }).filter((v): v is number => v != null); return A.length >= 3 ? A.reduce((a, b) => a + b, 0) / A.length : null; };
function trend(t: string, sp: Sp, D: string, W: Who, v: number): Fact[] {
  const o: Fact[] = [], add = (b: string, s: number) => o.push({ lab: 'T', b, s }), z = Math.sign(v), H = M.hiLo(t, D);
  if (sp === 'd') {
    const r = Math.abs(M.run(t, D)), A = M.days(t, D), yd = A.at(-2)?.[1] ?? 0, m = M.ret(t, 'm', D);
    if (r >= 3) add(`That's ${num(r)} ${z > 0 ? 'up' : 'down'} days in a row.`, 6 + r); else if (M.five(t, D, z) >= 4) add(`${W.has} ${z > 0 ? 'risen' : 'fallen'} on four of the last five days.`, 6);
    if (yd * z < 0 && Math.abs(yd) >= Math.abs(v) * 0.6 && Math.abs(yd) > 0.8) add(`Yesterday ${W.it} ${did(yd, 'd')}.`, 4); if (r === 2 && did(yd, 'd') !== 'barely moved') add(`Yesterday ${W.it} ${did(yd, 'd')}.`, 3);
    if (m != null && Math.abs(m) >= 3) add(m * z > 0 ? `Over the past month ${W.is} ${ud(m)} ${pct(m)}.` : `Over the past month ${W.is} still ${ud(m)} ${pct(m)}.`, 5);
  } else if (Math.abs(v) <= LEVEL[sp]) { const o: Sp = sp === 'm' ? 'q' : sp === 'q' ? 'y' : 'q', x = M.ret(t, o, D); if (x != null && Math.abs(x) > 5) add(`${o === 'y' ? 'Over the year' : 'Over the last 3 months'} ${W.is} ${ud(x)} ${pct(x)}.`, 7); }
  else {
    const run = M.monthsRun(t, D), m = M.ret(t, 'm', D), q3 = M.ret(t, 'q', D), y1 = M.ret(t, 'y', D), n = Math.abs(run);
    if (n >= 3 && run * z > 0) add(sp === 'm' ? `That's ${num(n)} ${z > 0 ? 'up' : 'down'} months in a row.` : `${W.has} ${z > 0 ? 'risen' : 'fallen'} ${num(n)} months in a row.`, 7 + n);
    if (sp === 'm') { const p = M.chg(t, months(D, -2), months(D, -1)); if (p != null && p * z < 0 && Math.abs(p) >= 4) add(`The month before, ${W.it} ${did(p, 'm')}.`, 5); if (q3 != null && Math.abs(q3) >= 5) { if (q3 * z < 0) add(`Over 3 months ${W.is} still ${ud(q3)} ${pct(q3)}.`, 7); else if (Math.abs(q3) > Math.abs(v) * 1.35) add(`Over 3 months ${W.is} ${ud(q3)} ${pct(q3)}.`, 4); } }
    if (sp === 'q') { const p = M.chg(t, months(D, -6), months(D, -3)); if (p != null && p * z < 0 && Math.abs(p) >= 6) add(`The 3 months before, ${W.it} ${did(p, 'q')}.`, 5); if (y1 != null && Math.abs(y1) >= 8 && y1 * z < 0) add(`Over the year ${W.is} still ${ud(y1)} ${pct(y1)}.`, 7); }
    if (sp === 'q' || sp === 'y') { if (m != null && m * z > 0 && lg(m) / lg(v) >= 0.6) add('Most of that came in the last month.', 7); else if (m != null && m * z < 0 && Math.abs(m) >= 4) add(`The last month went the other way: ${ud(m)} ${pct(m)}.`, 7); }
    if (sp === 'y' && q3 != null) { if (q3 * z > 0 && lg(q3) / lg(v) >= 0.6) add('Most of that came in the last 3 months.', 7); else if (q3 * z < 0 && Math.abs(q3) >= 7) add(`The last 3 months went the other way: ${ud(q3)} ${pct(q3)}.`, 6); const h = M.chg(t, months(D, -6), D); if (h != null && (h * z <= 0 || lg(h) / lg(v) < 0.12) && !o.some((x) => x.s > 6)) add(`All of that came before ${MON[+months(D, -6).slice(5, 7) - 1]}.`, 6); }
  }
  if (H.n > 200) { if (z < 0 && H.lo < 0.05) add(`${cap(W.is)} at ${W.its} lowest close in a year.`, 9); else if (z < 0 && H.lo <= 5) add(`${cap(W.is)} ${pct(H.lo)} above ${W.its} low of the year.`, 6); if (z > 0 && H.hi > -0.05) add(`${cap(W.is)} at ${W.its} highest close in a year.`, 9); else if (z > 0 && H.hi >= -5) add(`${cap(W.is)} ${pct(H.hi)} below ${W.its} high of the year.`, 6); }
  return o;
}
function behind(t: string, sp: Sp, D: string, W: Who, v: number, said: string[] = []): Fact[] {
  const o: Fact[] = [], add = (b: string, s: number) => o.push({ lab: 'B', b, s }), z = Math.sign(v), g = groupOf(t);
  if (g && g.co.length >= 4) { const O = g.co.filter((x) => x !== t).map((x) => M.ret(x, sp, D)).filter((x): x is number => x != null), k = O.filter((x) => x * z > 0.05).length, n = O.length, G = grp(g.n);
    if (n >= 3 && Math.abs(v) <= LEVEL[sp]) { const up = O.filter((x) => x > LEVEL[sp]).length; if (up === n) add(`The ${num(n)} other ${G[2]} all rose.`, 7); else if (O.every((x) => x < -LEVEL[sp])) add(`The ${num(n)} other ${G[2]} all fell.`, 7); } else if (n >= 3) { if (k === n) add(`Every other ${G[1]} we follow ${sp === 'd' ? `is ${z > 0 ? 'up' : 'down'}` : z > 0 ? 'rose' : 'fell'} too.`, 6); else if (k / n >= 0.7) add(`It isn't alone: ${num(k)} of the ${num(n)} other ${G[2]} ${sp === 'd' ? `are ${z > 0 ? 'up' : 'down'}` : z > 0 ? 'rose' : 'fell'} too.`, 5); else if (k === 0) add(`No other ${G[1]} we follow ${sp === 'd' ? `is ${z > 0 ? 'up' : 'down'}` : z > 0 ? 'rose' : 'fell'}.`, 8); else if (k / n <= 0.35) add(`Most other ${G[2]} went the other way: ${num(n - k)} of the ${num(n)}.`, 7); } }
  if (sp !== 'd') { const b = M.bigDay(t, sp, D), u = M.usual(t, D) ?? 3; if (b && (Math.abs(b[1]) >= Math.abs(v) * 0.3 || Math.abs(b[1]) > u * 3)) { const S = (facts[t]?.said ?? []) as string[], er = S.some((d) => onReport(t, d) === b[0]); b[1] / v >= 0.6 && Math.abs(v) >= 8 && v < 60 ? add(`${b[1] / v >= 0.9 ? 'Almost all' : 'Most'} of that came on one day, ${dm(b[0])}${er ? ', right after its earnings' : ''}.`, 9) : add(`The biggest day was ${dm(b[0])}${er ? ', right after its earnings' : ''}: ${ud(b[1])} ${pct(b[1])}.`, er ? 8 : 5); } }
  return o.filter((x) => !said.some((n) => x.b.includes(n)));
}
function beside(t: string, sp: Sp, D: string, W: Who, v: number, skip: string[] = []): Fact[] {
  const o: Fact[] = [], add = (b: string, s: number) => o.push({ lab: 'S', b, s }), z = Math.sign(v), g = groupOf(t), spy = M.ret('SPY', sp, D);
  if (sp === 'd') { const u = M.usual(t, D); if (u) { const r = Math.abs(v) / u; if (r >= 2.8) add(`That's ${r >= 3.5 ? 'more than ' : ''}three times a normal day for ${W.them}.`, 9); else if (r >= 1.75) add(`That's ${r > 2.2 ? 'more than twice' : r >= 1.95 ? 'twice' : 'nearly twice'} a normal day for ${W.them}.`, 8); else if (r >= 0.8 && r <= 1.25) add(`That's a normal day for ${W.them}.`, 4); else if (r < 0.5) add(`A quiet day for ${W.them}: ${W.it} usually ${W === IT ? 'moves' : 'move'} about ${pct(u)}.`, 5); else add(`A normal day for ${W.them} is about ${pct(u)}.`, 4); } }
  if (sp === 'm') { const A = Array.from({ length: 11 }, (_, i) => M.chg(t, months(D, -i - 2), months(D, -i - 1))).filter((x): x is number => x != null).map(Math.abs), u = A.length >= 8 ? A.reduce((a, b) => a + b, 0) / A.length : null; if (u && (Math.abs(v) / u >= 1.6 || Math.abs(v) / u <= 0.45)) add(`A normal month for ${W.them} is about ${pct(u)} either way.`, 6); }
  if (g && g.co.length >= 4) { const O = M.order(g.co.filter((x) => x !== t && !skip.includes(nm(x))), sp, D); if (O.length >= 3) { const x = z < 0 ? O[0] : O.at(-1)!; if (Math.abs(x[1] - v) > 8 || sp === 'd') add(`${nm(x[0])}, ${z < 0 ? 'the best' : 'the weakest'} of the ${grp(g.n)[2]}, ${did(x[1], sp)}.`, 6); } }
  if (spy != null && !skip.includes('the market') && sp !== 'd') add(`The market ${did(spy, sp)} over the same time.`, 3);
  return o;
}
function book(t: string, sp: Sp, D: string): Fact[] {
  if (!held(t)) return [];
  const o: Fact[] = [], add = (b: string, s: number) => o.push({ lab: 'Y', b, s }), w = M.w[t], r = M.rank.indexOf(t), S = M.sold(t), P = M.puts(t), p = M.px(t);
  add(r === 0 ? `It's your biggest position, ${share(w)} of your book.` : r < 3 ? `It's one of your three biggest, ${share(w)} of your book.` : `It's ${share(w)} of your book.`, r < 3 ? 7 : w >= 2.5 ? 5 : 2);
  if (sp === 'm' && made && made.length > 4) { const mine = made, i = mine.findIndex((x) => x[0] === t); if (i === 0) add('Nothing else made you more over the past month.', 9); else if (i === 1) add('Only one position made you more over the past month.', 6); if (i === mine.length - 1) add('Nothing else cost you more over the past month.', 9); else if (i === mine.length - 2) add('Only one position cost you more over the past month.', 7); }
  if (S && p) { const w = M.soldOn(t), dd = w ? w.up - S.up : 0; if (S.up <= 0) add(`The price is ${S.up > -0.05 ? 'at' : `${pct(S.up)} past`} the strike of your nearest sold call, ${usd(S.k)}.`, 9); else if (w && w.up > 0 && Math.abs(dd) >= 5) add(`Your nearest sold call is ${pct(S.up)} away. It was ${pct(w.up)} when you sold it on ${dm(w.d)}.`, 7); else add(`Your nearest sold call is ${pct(S.up)} above the price.`, S.up < 30 ? 6 : 4); }
  if (P.length && p) { const k = P.find((x) => x < p) ?? P[0], d = (1 - k / p) * 100; add(d > 0 ? `You hold puts on it from ${usd(k)}, ${pct(d)} below the price.` : `You hold puts on it at ${usd(k)}, above today's price.`, d < 12 ? 5 : 3); }
  return o;
}
const coming = (t: string, D: string): Fact[] => { const r = next(t, D), a = around(t); return r ? [{ lab: 'N', b: `It reports ${r.sure ? 'on' : 'around'} ${dm(r.d)}.${a ? ` Its last reports moved it about ${pct(a)}.` : ''}`, s: 6 }] : []; };
/** Everything that can be said about one company. */
const about = (t: string, sp: Sp, D: string, v: number, said: string[] = []) => [...trend(t, sp, D, IT, v), ...behind(t, sp, D, IT, v, said), ...beside(t, sp, D, IT, v, said), ...book(t, sp, D), ...coming(t, D)];
/** A group, by its fund. */
function group(G: string, f: string, sp: Sp, D: string, v: number, W: Who, skip: string[] = []): Fact[] {
  const o = trend(f, sp, D, W, v), g = GROUPS.find((x) => x.n === G), z = Math.sign(v), mr = f === 'SPY' ? 0 : M.monthsRun(f, D, 'SPY'), wr = f === 'SPY' ? 0 : M.weeksRun(f, D, 'SPY'), mm = Math.abs(mr), ww = Math.abs(wr);
  if (sp !== 'd' && mm >= 3 && sp !== 'y') o.push({ lab: 'T', b: `${W.has} ${mr > 0 ? 'beaten' : 'trailed'} the market ${num(mm)} months in a row.`, s: 8 }); else if ((sp === 'd' || sp === 'm') && ww >= 3) o.push({ lab: 'T', b: `${W.has} ${wr > 0 ? 'beaten' : 'trailed'} the market ${num(ww)} weeks in a row.`, s: 8 });
  if (g) {
    const O = M.order(g.co, sp, D), k = O.filter((r) => r[1] * z > 0).length, x = z > 0 ? O[0] : O.at(-1)!, H = g.co.filter(held).sort((a, b) => M.w[b] - M.w[a]);
    if (O.length >= 3) { if (!skip.includes(nm(x[0])) && x[1] * z > 0 && Math.abs(x[1]) >= Math.abs(v) * 0.35) o.push({ lab: 'B', b: Math.abs(x[1]) < Math.abs(v) * 0.97 ? `The big names did less: ${nm(x[0])} went furthest, ${ud(x[1])} ${pct(x[1])}.` : `${nm(x[0])} went furthest, ${ud(x[1])} ${pct(x[1])}.`, s: 6 }); if (k < O.length && O.length >= 4) o.push({ lab: 'B', b: k / O.length < 0.4 ? `${k === 0 ? 'None' : `Only ${num(k)}`} of the ${num(O.length)} we follow ${sp === 'd' ? `${k === 1 ? 'is' : 'are'} ${z > 0 ? 'up' : 'down'}` : z > 0 ? 'rose' : 'fell'}.` : `${cap(num(k))} of the ${num(O.length)} we follow ${sp === 'd' ? `are ${z > 0 ? 'up' : 'down'}` : z > 0 ? 'rose' : 'fell'}.`, s: 5 }); }
    if (H.length) { const h = H[0], vh = M.ret(h, sp, D), sum = H.reduce((a, t) => a + M.w[t], 0); if (vh != null && !skip.includes(nm(h))) o.push({ lab: 'Y', b: vh * z > 0 && Math.abs(vh - v) < Math.max(1, Math.abs(v) * 0.12) ? `Your ${nm(h)} did about the same: ${ud(vh)} ${pct(vh)}.` : vh * v < 0 && Math.abs(vh) > 1 ? `Your ${nm(h)} went the other way: ${ud(vh)} ${pct(vh)}.` : sp === 'd' ? `Your ${nm(h)} is ${Math.abs(vh) < 0.15 ? 'level' : ud(vh) + ' ' + pct(vh)}.` : `Your ${nm(h)} ${did(vh, sp)}.`, s: 8 }); if (H.length > 1) o.push({ lab: 'Y', b: H.length < 4 ? `You hold ${and(H.map(nm))}, together ${share(sum)} of your book.` : `You hold ${num(H.length)} of them, together ${share(sum)} of your book.`, s: 7 }); else o.push({ lab: 'Y', b: `Yours in there is ${nm(h)}, ${share(sum)} of your book.`, s: 5 }); }
    else { const R = M.rank.filter((t) => t !== 'SPY' && t !== 'TLT').map((t) => [t, M.corr(t, f, D)] as [string, number]).sort((a, b) => b[1] - a[1])[0]; if (R && R[1] >= 0.6) o.push({ lab: 'Y', b: `You hold none. Of yours, ${nm(R[0])} usually moves most like ${W.them}.`, s: 6 }); }
  }
  const s = M.ret('SPY', sp, D); if (s != null && !skip.includes('the market')) o.push({ lab: 'S', b: sp === 'd' ? `The market is ${Math.abs(s) < 0.15 ? 'level' : ud(s) + ' ' + pct(s)}.` : `The market ${did(s, sp)} over the same time.`, s: 5 });
  return o;
}
function linked(f: string, D: string, v: number, name: string): Fact[] {
  const T = M.tied(f, D, 0.35), U = T.up.filter((t) => t !== 'SPY').sort((a, b) => M.corr(b, f, D) - M.corr(a, f, D)).slice(0, 2), N = T.dn.filter((t) => t !== 'SPY').sort((a, b) => M.corr(a, f, D) - M.corr(b, f, D)).slice(0, 2);
  if (!U.length && !N.length) return []; const s = U.length ? `Of yours, ${and(U.map(nm))} usually ${U.length > 1 ? 'move' : 'moves'} with ${name}.` : `Of yours, ${and(N.map(nm))} usually ${N.length > 1 ? 'go' : 'goes'} the other way.`; return [{ lab: 'Y', b: s, s: 7 }];
}
/** What it does today, and whether that is part of something longer. */
const ctx = (t: string, v: number) => { const r = Math.abs(M.run(t, T)), y = M.days(t, T).at(-2)?.[1] ?? 0; if (Math.abs(v) < 0.15) return Math.abs(y) > 0.3 ? ` today, after ${y > 0 ? 'an up' : 'a down'} day` : ' today'; return y * v > 0 && r >= 3 ? ` today, the ${NTH[r] ?? `${r}th`} day in a row` : y * v > 0 && Math.abs(y) > 0.1 ? ' again today' : y * v < 0 && Math.abs(y) > 0.3 ? ` today, after ${y > 0 ? 'an up' : 'a down'} day` : ' today'; };
const S1 = (t: string, sp: Sp, v: number, n = nm(t), many = false) => (sp === 'd' ? `${n} ${many ? 'are' : 'is'} ${lvl(v)}${ctx(t, v)}` : `${n} ${did(v, sp)} ${IN[sp]}`.replace('as much in a year', 'what it was a year ago'));
/** The best fact of each kind, the most telling first. Each way gets its own headline. A second sentence another story already has is taken only when nothing else is left. */
const told = new Set<string>();
function pick(facts: Fact[], reads: (string | [Lab, string])[], max = 4, min = 4, both = ''): Way[] {
  const F = facts.filter((f) => f.b && !/NaN|undefined|Infinity|null/.test(f.b)).sort((a, b) => b.s - a.s), out: Way[] = [], free = reads.filter((r) => typeof r === 'string') as string[], own = new Map(reads.filter((r) => typeof r !== 'string') as [Lab, string][]); let k = 0;
  for (const again of [false, true]) for (const f of F) { if (out.length >= max || out.some((w) => w[0] === f.lab) || (f.s < min && out.length >= 2)) continue; if (!again && told.has(f.b)) continue; if (again && out.length >= 2) break; told.add(f.b); out.push([f.lab, f.a ?? (f.rel && both ? both : own.get(f.lab) ?? free[k++ % free.length]), f.b]); }
  return out;
}
return { M, facts, nm, held, next, trend, behind, beside, book, coming, about, group, linked, ctx, S1, pick, told, around };
}
export type Speak = ReturnType<typeof speak>;

// ---- the same headline twice in one story gets another shape. The numbers stay the same, only the order of the words changes ----
const PER: Record<string, string> = { 'a month': 'the past month', '3 months': 'the past 3 months', 'a year': 'the past year' }, hash = (s: string) => [...s].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
/** A group's or a fund's words, not a company's name: only those take a small letter inside a sentence and may be many. */
const THING = new Set([...GROUPS.map((g) => sub(g.n)), 'Chips', 'Banks', 'Regional banks', 'Small companies', 'Shopping stocks', 'Everyday goods', 'Power companies', 'Oil companies', 'Software', 'Security stocks', 'Defense stocks', 'Space stocks', 'Uranium miners', 'Solar stocks', 'Nuclear stocks', 'Airlines', 'Rare earth miners', 'Copper miners', 'Gold miners', 'Homebuilders', 'Store chains', 'Carmakers', 'Quantum stocks', 'Biotech', 'Big pharma', 'Health insurers', 'Risky company bonds', 'Long government bonds', 'The average big company', 'The average stock in QQQ', 'Oil', 'Gold', 'Silver', 'Copper', 'The dollar', 'Gas']);
export const plural = (n: string) => /(s|miners|goods|companies|bonds)$/.test(n) && !/company$|^Bitcoin$/.test(n);
const are = (n: string) => THING.has(n) && plural(n), inner = (n: string) => ((THING.has(n) || n.startsWith('The ')) && !/^(QQQ|SPY|ARK|Chinese|Bitcoin|AI )/.test(n) ? n[0].toLowerCase() + n.slice(1) : n);
/** A name inside a sentence: "oil", "small companies", but "Chinese internet" and "QQQ". */
export const low = inner;
const SHAPES: [RegExp, (m: string[]) => string[]][] = [
  [/^(.+?) (rose|gained|fell|slipped) ([\d.]+%) in (a month|3 months|a year)\.$/, ([, n, v, p, s]) => [`${n} ${v} ${p} in ${s}.`, `${n} ${are(n) ? 'are' : 'is'} ${/rose|gained/.test(v) ? 'up' : 'down'} ${p} in ${s}.`, `Over ${PER[s]} ${inner(n)} ${v} ${p}.`, `${n} ${v} ${p} over ${PER[s]}.`]],
  [/^(.+?) (rose|gained|fell|slipped) ([\d.]+%) this week\.$/, ([, n, v, p]) => [`${n} ${v} ${p} this week.`, `${n} ${are(n) ? 'are' : 'is'} ${/rose|gained/.test(v) ? 'up' : 'down'} ${p} this week.`, `This week ${inner(n)} ${v} ${p}.`]],
  [/^(.+?) ended level in (a month|3 months|a year)\.$/, ([, n, s]) => [`${n} ended level in ${s}.`, `${n} ${are(n) ? 'are' : 'is'} about where ${are(n) ? 'they were' : 'it was'} ${s} ago.`, `Over ${PER[s]} ${inner(n)} barely moved.`]],
  [/^(.+?) (lost half|lost nearly half|lost more than half|nearly doubled|more than doubled|nearly tripled|rose by half) in (3 months|a year)\.$/, ([, n, v, s]) => [`${n} ${v} in ${s}.`, `Over ${PER[s]} ${inner(n)} ${v}.`, `${n} ${v} over ${PER[s]}.`]],
  [/^(.+?) is (\d+) points ahead of (.+?) after (a month|3 months|a year)\.$/, ([, a, p, b, s]) => [`${a} is ${p} points ahead of ${b} after ${s}.`, `${a} beat ${b} by ${p} points in ${s}.`]],
  [/^(.+?) (did best|came last) of the (\w+) (.+?) in (a month|3 months|a year)\.$/, ([, n, v, k, g, s]) => [`${n} ${v} of the ${k} ${g} in ${s}.`, `Of the ${k} ${g}, ${n} ${v} in ${s}.`, `${n} is at the ${v === 'did best' ? 'top' : 'bottom'} of the ${k} ${g} after ${s}.`, `Over ${PER[s]} ${n} ${v} of the ${k} ${g}.`]],
  [/^(.+?) led the (\w+) (.+?) in (a month|3 months|a year), (.+?) came last\.$/, ([, a, k, g, s, b]) => [`${a} led the ${k} ${g} in ${s}, ${b} came last.`, `Of the ${k} ${g}, ${a} did best in ${s} and ${b} worst.`]],
  [/^(.+?) (beat|missed) by ([\d.]+%) last quarter\.$/, ([, n, v, p]) => [`${n} ${v} by ${p} last quarter.`, `Last quarter ${n} ${v} by ${p}.`]],
  [/^(.+?) sold ([\d.]+%) more than a year ago\.$/, ([, n, p]) => [`${n} sold ${p} more than a year ago.`, `${of(n)} sales grew ${p} in a year.`]],
];
/** "Nvidia’s", "SanDisk’s", "Conoco’s", "Pepsi’s", but "Burlington Stores’". */
export const of = (n: string) => `${n}’${n.endsWith('s') ? '' : 's'}`;
function turn(id: string, W: Way[]): Way[] {
  const seen = new Map<string, number>(), h = hash(id);
  return W.map(([lab, a, b]) => { for (const [re, f] of SHAPES) { const m = a.match(re); if (!m) continue; const V = f(m).filter((x) => x.length <= LONG.a), k = seen.get(a) ?? 0; seen.set(a, k + 1); return [lab, V.length ? V[(k + h) % V.length] : a, b]; } return [lab, a, b]; });
}
/** Under a line about sales, profit or open calls, "it" would be the sales. So the stock is named. */
export const stock = (b: string) => b.replace(/^It has (fallen|risen|beaten|trailed)/, 'The stock has $1').replace(/^That's (\w+) (up|down) months in a row/, (_, n, u) => `The stock has ${u === 'up' ? 'risen' : 'fallen'} ${n} months in a row`).replace(/^It's ([\d.]+% (?:above|below) its)/, 'The stock is $1').replace(/^It's at its/, 'The stock is at its').replace(/^The biggest day was/, "The stock's biggest day was").replace(/^The last (month|3 months) went the other way: (up|down)/, 'Over the last $1 the stock is $2').replace(/^The (month|3 months) before, it (rose|fell|gained|slipped)/, 'The $1 before, the stock $2').replace(/^(Most|Almost all|All) of that came/, '$1 of the move in the stock came');
/** Whether a pair of sentences says how today fits into the days before it. */
export const TREND = /in a row|again today|after (an up|a down) day|past month|the last|yesterday|Over |A week|A month|month before|normal|usual|quiet|close in a year|(high|low) of the year|just after the open|this morning|ended a run/i;
/**
 * The last look before a story gets its words: nothing longer than the page has room for, no kind of second sentence twice, nothing about "today"
 * that does not say what came before it, and never a hole where a number should be. What does not pass is left out, not cut.
 */
export function finish(id: string, ways: (Way | null | false | undefined | '')[], about: 'stock' | 'its' | '' = ''): Way[] {
  const seen = new Set<Lab>(), W = (ways.filter(Boolean) as Way[]).map(([lab, a, b]): Way => {
    if (about === 'stock') b = stock(b); if (a.length <= LONG.a) return [lab, a, b];
    // too long: its second half goes to the second sentence when there is room
    const [x, ...r] = a.split(/(?<=\.) (?=[A-Z])/), y = r.join(' '); return y && !b.startsWith(y.split(' ')[0]) && `${y} ${b}`.length <= LONG.b ? [lab, x, `${y} ${b}`] : [lab, x, b];
  }).filter(([lab, a, b]) => { const t = `${a} ${b}`; if (!a || !b || a.length > LONG.a || b.length > LONG.b || /NaN|undefined|Infinity|null/.test(t) || (/\btoday\b/.test(a) && !TREND.test(t)) || seen.has(lab)) return false; seen.add(lab); return true; });
  return turn(id, W.slice(0, 4)).map(([lab, a, b]): Way => [lab, tidy(a), tidy(b)]);
}
const tidy = (s: string) => s.replace(/(is|are) (up|down) ([\d.]+%) again today/g, '$1 $2 again today, by $3').replace(/'/g, '’');
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** On a Monday, or after a holiday, the trading day before was not yesterday: then its own name is said. */
export function dated(V: Way[], day: string, before: string): Way[] {
  if (Date.parse(day) - Date.parse(before) < 1.5 * 864e5) return V; const n = DAY[new Date(before).getUTCDay()], f = (t: string) => t.replace(/\bYesterday was\b/g, `${n} was`).replace(/\bYesterday\b/g, `On ${n}`).replace(/\byesterday\b/g, `on ${n}`);
  return V.map(([l, a, b]): Way => [l, f(a), f(b)]).filter(([, a, b]) => a.length <= LONG.a && b.length <= LONG.b);
}
