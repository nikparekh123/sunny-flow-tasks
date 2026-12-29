/**
 * The finder: goes through every company and every group and writes a sentence only where the numbers say something, and
 * only when it is true. "Its rivals" and "other chip makers" are said only when it holds for all (or eight in ten) of them;
 * otherwise the company is named. A story always draws at least two things next to each other (Nik, 27 Dec 2026).
 */
import { ARK, GROUPS, PAIRS, SECTORS, THINGS, TRADE, WORLD, type Group } from './groups.ts';
import { BIG, cap, change, mean, median, nameIn, path, rivals, SAY, step, STILL, thin, trade, weekEnd, type Quote, type Spec, type Span, type Story, type World } from './base.ts';

type C = Spec['c']; const col = (v: number, sp: Span): C => (Math.abs(v) <= STILL[sp] ? 'w' : v > 0 ? 'g' : 'r'), verb = (v: number) => (v > 0 ? 'rose' : 'fell');
/** One company against its rivals over one span. Null when nothing stands out; `must` always finds the plainest true thing. */
export function versus(w: World, t: string, sp: Span, must = false): Spec | null {
  const nm = nameIn(w), R0 = rivals(w, t), x = change(w, t, sp); if (x == null) return null;
  const R = R0.co.map((r) => ({ r, v: change(w, r, sp) })).filter((r): r is { r: string; v: number } => r.v != null).sort((p, q) => q.v - p.v); if (R.length < 2) return null;
  const B = BIG[sp], S = STILL[sp], n = nm(t), top = R[0], low = R[R.length - 1], V = R.map((r) => r.v), up = x > S, dn = x < -S, big = Math.abs(x) >= B, own = R0.g ? 'its rivals' : TRADE[w.ind[t]] ? `other ${TRADE[w.ind[t]]}` : null;
  const wide = !!own && (R0.g != null), bySize = [...R].sort((p, q) => (w.q[q.r]?.cap ?? 0) - (w.q[p.r]?.cap ?? 0)).map((r) => r.r);
  const out = (say: string, pick: string[], s: number): Spec => ({ id: `${sp}:${t}`, co: t, w: `${n} ${say}`, c: col(x, sp), sp, syms: [t, ...[...new Set([...pick, ...bySize])].slice(0, 2)], k: 'company', g: R0.g?.n ?? w.ind[t] ?? '', s, n: step(x, sp) });
  const gap = (v: number) => Math.abs(x - v) / B;
  if (sp === 'y' && x >= 90) { const f = 1 + x / 100, say = f >= 9.5 ? `is worth ${Math.round(f)} times what it was` : f >= 3.8 && f <= 4.25 ? 'is worth 4 times what it was' : f >= 2.8 && f < 3 ? 'nearly tripled' : f >= 3 && f <= 3.3 ? 'tripled' : f >= 2 && f <= 2.3 ? 'doubled' : f >= 1.9 && f < 2 ? 'nearly doubled' : `is worth ${(Math.round(f * 2) / 2).toString()} times what it was`; const z = V.every((v) => v < x / 2); return out(z && wide && say.length < 16 ? `${say}, its rivals did not` : say, [top.r, low.r], 1.6 + gap(median(V)) / 2); }
  if (sp === 'y' && x <= -46) { const say = x <= -87 ? 'lost nearly nine tenths' : x <= -72 && x >= -79 ? `lost ${Math.round(-x)}% of its value` : x <= -64 && x >= -69 ? 'lost two thirds' : x >= -53 ? (x > -49 ? 'lost almost half' : 'lost half') : x <= -80 ? 'lost four fifths' : 'lost more than half', z = V.every((v) => v > x / 2); return out(z && wide ? `${say}, its rivals did not` : say, [top.r, bySize[0]], 1.6 + gap(median(V)) / 2); }
  if (big && up && wide && V.every((v) => v < -S)) return out('rose while its rivals fell', [low.r], 2 + gap(low.v) / 2);
  if (big && dn && wide && V.every((v) => v > S)) return out('fell while its rivals rose', [top.r], 2 + gap(top.v) / 2);
  if (big && wide && V.every((v) => Math.abs(v) <= S)) return out(`${verb(x)} while its rivals barely moved`, bySize, 2.2 + gap(0) / 2);
  if (!up && !dn && wide && V.every((v) => v >= B / 2)) return out('stood still while its rivals rose', [top.r], 1.7);
  if (!up && !dn && wide && V.every((v) => v <= -B / 2)) return out('stood still while its rivals fell', [low.r], 1.7);
  if (big && up && wide && x >= 2 * Math.max(top.v, 0) && x - top.v >= B * 0.75) return out('rose far more than its rivals', [top.r, low.r], 1.4 + gap(top.v) / 2);
  if (big && dn && wide && x <= 2 * Math.min(low.v, 0) && low.v - x >= B * 0.75) return out('fell far more than its rivals', [low.r, top.r], 1.4 + gap(low.v) / 2);
  if (x <= -B / 2 && top.v >= B / 2) return out(`fell while ${nm(top.r)} rose`, [top.r, low.v > S ? low.r : R[1].r], 1 + gap(top.v) / 3);
  if (x >= B / 2 && low.v <= -B / 2) return out(`rose while ${nm(low.r)} fell`, [low.r, top.r], 1 + gap(low.v) / 3);
  if (!up && !dn && Math.max(Math.abs(top.v), Math.abs(low.v)) >= B) { const z = Math.abs(top.v) > Math.abs(low.v) ? top : low; return out(`stood still, ${nm(z.r)} ${verb(z.v)}`, [z.r], 0.9); }
  if (!must) return null;
  const all = (f: (v: number) => boolean) => V.every(f), z = [...R].sort((p, q) => Math.abs(q.v - x) - Math.abs(p.v - x))[0]; if (!up && !dn) return out(`stood still, ${nm(z.r)} ${Math.abs(z.v) <= S ? 'did too' : verb(z.v)}`, [z.r], 0.4);
  if (up) return low.v < -S ? out(`rose while ${nm(low.r)} fell`, [low.r, top.r], 0.5) : out(own && all((v) => v > x) ? `rose less than ${own}` : own && low.v > S && all((v) => v < x) ? `rose more than ${own}` : z.v > x ? `rose less than ${nm(z.r)}` : z.v <= S ? `rose, ${nm(z.r)} did not` : `rose more than ${nm(z.r)}`, [z.r], 0.5);
  return top.v > S ? out(`fell while ${nm(top.r)} rose`, [top.r, low.r], 0.5) : out(own && all((v) => v < x) ? `fell less than ${own}` : own && top.v < -S && all((v) => v > x) ? `fell more than ${own}` : z.v < x ? `fell less than ${nm(z.r)}` : z.v >= -S ? `fell, ${nm(z.r)} did not` : `fell more than ${nm(z.r)}`, [z.r], 0.5);
}
/** At its highest or lowest in a year, and how many days in a row it went one way. From its closes. */
function marks(w: World, t: string): Spec[] {
  const L = w.y[t], nm = nameIn(w), R = rivals(w, t), out: Spec[] = []; if (!L || L.length < 60) return out;
  const v = L.map((c) => c[1]), z = v[v.length - 1], co = R.co.filter((r) => w.y[r]?.length > 60), off = (r: string) => { const p = w.y[r].map((c) => c[1]); return { hi: (p[p.length - 1] / Math.max(...p) - 1) * 100, lo: (p[p.length - 1] / Math.min(...p) - 1) * 100 }; }, g = R.g?.n ?? w.ind[t] ?? '', own = !!R.g; if (co.length < 2) return out;
  const mk = (k: string, say: string, c: C, sp: Span, pick: string[], s: number, n = 0, on?: string) => out.push({ ...(on ? { on } : {}), id: `${k}:${t}`, co: t, w: `${nm(t)} ${say}`, c, sp, syms: [t, ...pick.slice(0, 2)], k: 'mark', g, s, n });
  const O = co.map((r) => ({ r, ...off(r) })), far = [...O].sort((p, q) => p.hi - q.hi), near = [...O].sort((p, q) => q.lo - p.lo);
  if (L.length > 240 && z >= Math.max(...v) * 0.999) { const f = far[0]; mk('hi', own && O.every((o) => o.hi < -8) ? 'is at its year high, its rivals are not' : f.hi < -20 ? `is at its year high, ${nm(f.r)} is ${Math.round(-f.hi)}% below` : 'is at its highest in a year', 'g', 'y', far.map((o) => o.r), 1.7); }
  else if (L.length > 240 && z <= Math.min(...v) * 1.005) { const f = near[0]; mk('lo', own && O.every((o) => o.lo > 10) ? 'is at its year low, its rivals are not' : f.lo > 30 ? `is at its year low, ${nm(f.r)} is ${Math.round(f.lo)}% above` : 'is at its lowest in a year', 'r', 'y', near.map((o) => o.r), 1.9); }
  let run = 0; for (let i = v.length - 1; i > 0; i--) { const c = Math.sign(v[i] - v[i - 1]); if (!c || (run && c !== Math.sign(run))) break; run += c; }
  if (Math.abs(run) >= 6) mk('run', `${verb(run)} ${Math.abs(run)} days in a row`, run > 0 ? 'g' : 'r', 'm', [...co].sort((p, q) => w.q[q].cap - w.q[p].cap), 1.1 + Math.abs(run) / 10, run, L[L.length - 1 - Math.abs(run)][0]);
  return out;
}
/** A group as one line: its fund when that stands for it, else the middle of its companies. */
const whole = (w: World, g: Group, sp: Span) => (g.fund ? change(w, g.f, sp) : (() => { const v = g.co.map((t) => change(w, t, sp)).filter((x): x is number => x != null); return v.length > 1 ? mean(v) : null; })());
function groups(w: World, sp: Span): Spec[] {
  const nm = nameIn(w), out: Spec[] = [], B = BIG[sp], S = STILL[sp], spy = change(w, 'SPY', sp);
  for (const g of GROUPS) {
    const A = g.co.map((t) => ({ t, v: change(w, t, sp) })).filter((a): a is { t: string; v: number } => a.v != null).sort((p, q) => q.v - p.v), m = whole(w, g, sp); if (A.length < 3 || m == null || spy == null) continue;
    const a = A[0], z = A[A.length - 1], put = (k: string, words: string, c: C, syms: string[], s: number, n: number) => out.push({ id: `${sp}:${k}:${g.n}`, w: words, c, sp, syms, k: 'group', g: g.n, s, n: step(n, sp) });
    if (A.length >= 4 && z.v > S && median(A.map((p) => p.v)) >= B / 2) put('all', `All the ${g.pl} rose`, 'g', [a.t, z.t, 'SPY'], 1 + m / B / 2, m);
    else if (A.length >= 4 && a.v < -S && median(A.map((p) => p.v)) <= -B / 2) put('all', `All the ${g.pl} fell`, 'r', [z.t, a.t, 'SPY'], 1 - m / B / 2, m);
    if (a.v - z.v >= B * 1.5 && a.v > S) put('lead', z.v < -S ? `${nm(a.t)} led the ${g.pl}, ${nm(z.t)} was last` : ((of: string) => `${nm(a.t)} rose most ${of}, ${nm(z.t)} least`)(g.pl.length > 20 && / companies$/.test(g.pl) ? `in ${g.pl.replace(/ companies$/, '')}` : `of the ${g.pl}`), 'g', [a.t, ...(g.fund ? [g.f] : []), z.t, ...(g.fund ? [] : [A[A.length >> 1].t])], 0.7 + (a.v - z.v) / B / 4, a.v);
    if (g.fund) { const d = m - spy, G = cap(g.pl); if (Math.abs(d) >= B / 2) put('vs', m > S && spy < -S ? `${G} rose while the market fell` : m < -S && spy > S ? `${G} fell while the market rose` : m > 0 && spy > 0 ? `${G} rose ${d > 0 ? 'more' : 'less'} than the market` : m < 0 && spy < 0 ? `${G} fell ${d < 0 ? 'more' : 'less'} than the market` : `${G} ${verb(m)}, the market barely moved`, m > 0 ? 'g' : 'r', [g.f, 'SPY', (m > 0 ? a : z).t], 0.8 + Math.abs(d) / B / 2, m); }
  }
  return out.filter((s) => !(s.w.includes('barely moved') && Math.abs(spy ?? 9) > S));
}
/** Two groups that belong side by side, and the best and the worst of a family: countries, sectors, ARK, raw materials. */
function sides(w: World, sp: Span): Spec[] {
  const out: Spec[] = [], B = BIG[sp] * 0.5, S = STILL[sp], put = (id: string, g: string, words: string, c: C, syms: string[], s: number, n: number) => out.push({ id: `${sp}:${id}`, w: words, c, sp, syms, k: 'sides', g, s, n: step(n, sp) });
  for (const [a, na, b, nb] of PAIRS) {
    const x = change(w, a, sp), y = change(w, b, sp); if (x == null || y == null || Math.abs(x - y) < B) continue;
    const say = x > S && y < -S ? `${na} rose while ${nb} fell` : x < -S && y > S ? `${na} fell while ${nb} rose` : x > S && y > S ? `${na} rose ${x > y ? 'more' : 'less'} than ${nb}` : x < -S && y < -S ? `${na} fell ${x < y ? 'more' : 'less'} than ${nb}` : Math.abs(y) <= S ? `${na} ${verb(x)}, ${nb} barely moved` : `${na} barely moved, ${nb} ${verb(y)}`;
    put(`pair:${a}:${b}`, na, say, col(x, sp), [a, b, a === 'RSP' || b === 'SPY' ? 'QQQ' : 'SPY'].filter((v, i, L) => L.indexOf(v) === i), 0.9 + Math.abs(x - y) / B / 5, x);
  }
  const best = (id: string, F: Record<string, string>, words: (a: string, z: string, n: number) => string, ref: string, mn: number) => { const A = Object.keys(F).map((t) => ({ t, v: change(w, t, sp) })).filter((a): a is { t: string; v: number } => a.v != null).sort((p, q) => q.v - p.v); if (A.length < 4) return; const a = A[0], z = A[A.length - 1]; if (a.v - z.v < mn || a.v <= S || z.v >= -S) return; put(id, id, words(F[a.t], F[z.t], A.length), 'g', [a.t, z.t, ref], 1.5, a.v); };
  best('Countries', WORLD, (a, z, n) => `Of ${n} countries ${a} rose most, ${z} fell most`, 'SPY', B * 1.5); best('Sectors', SECTORS, (a, z, n) => `Of ${n} sectors ${a.toLowerCase()} rose most, ${z.toLowerCase()} fell most`, 'SPY', B);
  { const { SPY: _, ...away } = WORLD, us = change(w, 'SPY', sp); if (us != null) for (const [t, c] of Object.entries(away)) { const x = change(w, t, sp); if (x == null || Math.abs(x - us) < B) continue; const say = x > S && us < -S ? `${c} rose while America fell` : x < -S && us > S ? `${c} fell while America rose` : x > S && us > S ? `${c} rose ${x > us ? 'more' : 'less'} than America` : x < -S && us < -S ? `${c} fell ${x < us ? 'more' : 'less'} than America` : Math.abs(us) <= S ? `${c} ${verb(x)}, America barely moved` : `${c} barely moved, America ${verb(us)}`; put(`land:${t}`, 'Countries', say, col(x, sp), [t, 'SPY', t === 'VGK' ? 'EWG' : ['FXI', 'INDA', 'EWY', 'EWT', 'EWJ'].includes(t) ? (t === 'FXI' ? 'INDA' : 'FXI') : 'VGK'], 0.8 + Math.abs(x - us) / B / 6 + (['FXI', 'INDA', 'VGK'].includes(t) ? 0.5 : 0), x); } }
  { const A = ARK.map((t) => ({ t, v: change(w, t, sp) })).filter((a): a is { t: string; v: number } => a.v != null).sort((p, q) => q.v - p.v), a = A[0], z = A[A.length - 1]; if (A.length > 3 && a.v - z.v >= B / 2) put('ARK', 'ARK', z.v > S ? `All the ARK funds rose, ${a.t} the most` : a.v < -S ? `All the ARK funds fell, ${z.t} the most` : `${a.t} did best of the ARK funds, ${z.t} worst`, a.v > S ? 'g' : 'r', [...new Set([z.v < -S && a.v < -S ? z.t : a.t, a.v < -S ? a.t : z.t, 'QQQ'])], 1.5, a.v); }
  { const A = Object.keys(THINGS).filter((t) => t !== 'ETH-USD').map((t) => ({ t, v: change(w, t, sp) })).filter((a): a is { t: string; v: number } => a.v != null).sort((p, q) => q.v - p.v), a = A[0], z = A[A.length - 1]; if (A.length > 3 && a.v > S && z.v < -S && a.v - z.v >= B) put('things', 'Raw materials', `${THINGS[a.t]} rose while ${THINGS[z.t].replace(/^The/, 'the').replace(/^(Oil|Gold|Silver|Copper)$/, (s) => s.toLowerCase())} fell`, 'g', [a.t, z.t, 'SPY'], 1.4, a.v); }
  { const v = change(w, '^VIX', sp), s = change(w, 'SPY', sp); if (v != null && s != null && Math.abs(v) >= B * 2 && Math.sign(v) !== Math.sign(s) && Math.abs(s) > S) put('vix', 'VIX', v > 0 ? 'Fear went up and stocks went down' : 'Fear went down and stocks went up', v > 0 ? 'r' : 'g', ['^VIX', 'SPY', 'QQQ'], 1.6, v); }
  return out;
}
/** The other companies, out of all of them: from the quotes alone, so nothing has to be fetched to know which to tell. */
function rest(w: World, sp: 'd' | 'y', skip: Set<string>, floor: number): Spec[] {
  const nm = nameIn(w), out: Spec[] = [], mine = new Set(GROUPS.flatMap((g) => g.co));
  const T = Object.keys(w.ind).filter((t) => w.q[t] && !mine.has(t) && !skip.has(t) && w.q[t].cap >= floor && t !== 'GOOG' && !/-/.test(t));
  for (const t of T) {
    const q = w.q[t], tr = TRADE[w.ind[t]], P = trade(w, w.ind[t]).filter((p) => p !== t && p !== 'GOOG' && nm(p) !== nm(t)); if (P.length < 4 || !tr || nm(t).length > 18) continue;
    const pick = P.filter((p) => nm(p).length <= 18).slice(0, 2); if (pick.length < 2) continue; const put = (k: string, words: string, c: C, s: number, n: number) => out.push({ id: `${sp}:${k}:${t}`, co: t, w: `${nm(t)} ${words}`, c, sp, syms: [t, ...pick], k: 'other', g: w.ind[t], s: s + Math.log10(q.cap / 1e9) / 3, n: step(n, sp) }), most = (f: (r: Quote) => boolean) => P.filter((p) => f(w.q[p])).length >= P.length * 0.8;
    if (sp === 'd') {
      if (Math.abs(q.d) < 5) continue; const j = q.d > 0 ? 'jumped' : 'dropped';
      if (most((r) => Math.abs(r.d) <= 1.2)) put('mv', `${j}, other ${tr} hardly moved`, col(q.d, 'd'), 1.5 + Math.abs(q.d) / 10, q.d);
      else if (most((r) => r.d * Math.sign(q.d) < Math.abs(q.d) / 2)) put('mv', `${j}, other ${tr} did not`, col(q.d, 'd'), 1.2 + Math.abs(q.d) / 10, q.d);
    } else {
      const y = q.y; if (y != null && y >= 100 && most((r) => r.y != null && r.y < 60)) put('up', `${y >= 280 && y <= 330 ? 'is worth 4 times what it was' : y >= 185 && y <= 230 ? (y < 200 ? 'nearly tripled' : 'tripled') : y <= 130 ? 'doubled' : 'more than doubled'}, other ${tr} did not`, 'g', 1.4, y);
      else if (y != null && y <= -49 && most((r) => r.y != null && r.y > -35)) put('dn', `lost ${y <= -72 ? `${Math.round(-y)}% of its value` : y >= -53 ? 'half' : 'more than half'}, other ${tr} did not`, 'r', 1.4, y);
      else if (q.px <= q.lo * 1.01 && most((r) => r.px > r.lo * 1.1)) put('lo', `is at its year low, other ${tr} are not`, 'r', 1.5, 0);
      else if (q.px >= q.hi * 0.995 && most((r) => r.px < r.hi * 0.93)) put('hi', `is at its year high, other ${tr} are not`, 'g', 1.3, 0);
    }
  }
  // whole industries: how many went the same way, or sit at the bottom of their year
  for (const [i, tr] of Object.entries(TRADE)) {
    const P = trade(w, i).filter((p) => w.q[p].cap >= 1e9); if (P.length < 8) continue; const put = (k: string, words: string, c: C, L: string[], s: number, n: number) => { const pick = L.filter((p) => nm(p).length <= 18).slice(0, 3); if (pick.length > 1) out.push({ id: `${sp}:${k}:${i}`, w: words, c, sp, syms: pick, k: 'trade', g: i, s, n }); };
    if (sp === 'd') { const m = median(P.map((p) => w.q[p].d)), side = P.filter((p) => Math.sign(w.q[p].d) === Math.sign(m)); if (Math.abs(m) >= 1.8 && side.length >= P.length * 0.85) put('tr', `${side.length} of ${P.length} ${tr} ${verb(m)}`, m > 0 ? 'g' : 'r', side, 1.3 + Math.abs(m) / 5, step(m, 'd')); }
    else { const lo = P.filter((p) => w.q[p].px <= w.q[p].lo * 1.08), hi = P.filter((p) => w.q[p].px >= w.q[p].hi * 0.95); if (lo.length >= P.length * 0.3) put('tlo', `${lo.length} of ${P.length} ${tr} are near their year low`, 'r', lo, 1.6 + lo.length / P.length, Math.round(lo.length / 2)); if (hi.length >= P.length * 0.35) put('thi', `${hi.length} of ${P.length} ${tr} are near their year high`, 'g', hi, 1.4 + hi.length / P.length, Math.round(hi.length / 2)); }
  }
  return out;
}

/** Which stories there are over a month and a year (and the week, from its third day). `core`: the companies he owns or may add. */
export function market(w: World, core: string[]): Spec[] {
  const mid = new Date(w.day).getUTCDay() >= 3, SP: Span[] = [...(mid ? ['w' as Span] : []), 'm', 'y'], U = [...new Set([...core, ...GROUPS.flatMap((g) => g.co)])].filter((t) => w.y[t]), out: Spec[] = [];
  for (const t of U) { const A = SP.map((sp) => versus(w, t, sp)).filter((s): s is Spec => !!s), M = marks(w, t); if (core.includes(t) && !A.length) { const m = versus(w, t, 'm', true) ?? versus(w, t, 'w', true); if (m) A.push(m); } out.push(...A, ...M); }
  for (const sp of SP) out.push(...groups(w, sp), ...sides(w, sp));
  return [...out, ...rest(w, 'y', new Set(U), 6e9)];
}
/** Which stories there are in this one session. */
export function session(w: World, core: string[]): Spec[] {
  const U = [...new Set([...core, ...GROUPS.flatMap((g) => g.co)])].filter((t) => w.q[t]), out: Spec[] = [];
  for (const t of U) { const s = versus(w, t, 'd'); if (s) out.push(s); }
  return [...out, ...groups(w, 'd'), ...sides(w, 'd'), ...rest(w, 'd', new Set(U), 4e9)];
}
/** The best of them: the strongest first, at most half of them about one company, never the same company more than `per` times, never one comparison told from both sides. */
export function choose(S: Spec[], max: number, core: string[], per = 2): Spec[] {
  const own = new Set(core), took = new Map<string, number>(), pair = new Set<string>(), kinds = new Map<string, number>(), out: Spec[] = []; let ones = 0;
  for (const s of [...S].sort((p, q) => q.s + (own.has(q.co ?? '') ? 2 : 0) - p.s - (own.has(p.co ?? '') ? 2 : 0))) {
    const run = s.id.startsWith('run:'), key = `${s.sp}|${[...s.syms.slice(0, 2)].sort().join()}`, n = took.get(s.co ?? s.id) ?? 0, one = s.k === 'company', kk = run ? 'run' : `${s.k}|${s.g}`, m = kinds.get(kk) ?? 0; if (out.length >= max) break;
    if ((one && ones >= max / 2) || n >= per + (own.has(s.co ?? '') ? 1 : 0) || (s.syms.length > 1 && pair.has(key)) || (run && m >= 4) || (!own.has(s.co ?? '') && m >= 8)) continue;
    took.set(s.co ?? s.id, n + 1); pair.add(key); kinds.set(kk, m + 1); ones += Number(one); out.push(s);
  }
  return out;
}
const LAB: Record<string, string> = { ...Object.fromEntries([...GROUPS].sort((p, q) => p.fund - q.fund).map((g) => [g.f, g.lab])), ...Object.fromEntries(ARK.map((t) => [t, t])), ...WORLD, ...SECTORS, ...THINGS, SPY: 'SPY', QQQ: 'QQQ', IWM: 'IWM, small', XLE: 'XLE, oil', XLF: 'XLF, banks', XLU: 'XLU, power', XLRE: 'XLRE, property', XLI: 'XLI, machines', XRT: 'XRT, stores', PPH: 'PPH, drug makers', IPAY: 'IPAY, payments', XLP: 'XLP, needs', XLY: 'XLY, wants', XLC: 'XLC, media', RSP: 'RSP, average', QQQE: 'QQQE, average', HYG: 'HYG, risky', TLT: 'TLT, long', '^VIX': 'VIX', CARZ: 'CARZ, cars', IYT: 'IYT, transport', IHF: 'IHF, insurers', KIE: 'KIE, insurers' };
/** Draws them. A line whose end does not agree with the number the sentence was made from takes the story down with it. */
export function draw(w: World, S: Spec[], day?: Record<string, number[]>): (Story & { s: number })[] {
  const nm = nameIn(w), out: (Story & { s: number })[] = [];
  for (const s of S) {
    const fam = s.id.includes(':land:') || s.id.endsWith(':Countries') ? WORLD : s.id.endsWith(':Sectors') ? SECTORS : null, L = s.syms.map((t) => { const p = s.sp === 'd' ? day?.[t] : path(w, t, s.sp, s.on), x = change(w, t, s.sp, s.on); return p && p.length > 1 && x != null && Math.abs(p[p.length - 1] - x) <= (s.sp === 'd' ? 0.35 : 0.6) + Math.abs(x) * 0.02 ? { n: fam?.[t] ?? (s.k === 'group' || s.k === 'sides' || !w.ind[t] ? LAB[t] : undefined) ?? nm(t), p: thin(p) } : null; });
    if (!L[0] || L.filter(Boolean).length < 2 || (s.w.includes(' while ') && !L[1])) continue;
    const co = s.co ?? (s.k === 'group' && s.w.startsWith(nm(s.syms[0])) ? s.syms[0] : null);   // a group's story that names a company counts as one about it
    out.push({ id: s.id, w: s.w, c: s.c, o: s.on ? `in ${Math.abs(s.n)} days` : SAY[s.sp], l: L.filter((l): l is { n: string; p: number[] } => !!l), k: s.k, g: s.g, n: s.n, s: s.s, ...(co ? { co } : {}), ...(s.sp === 'd' ? { day: w.day } : s.sp === 'w' ? { till: weekEnd(w.day) } : {}) });
  }
  return out;
}
