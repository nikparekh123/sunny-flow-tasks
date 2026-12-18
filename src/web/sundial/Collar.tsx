// Sundial, the collar page on web (handoff 2026-12-16, evening rethink: SunnyCollar.dc.html + README). Nik read the first
// build with real data and the model changed in one place: calls sold are not one per 100 shares, the calls sold pay for
// the puts bought. So: the title written like Research, Sundial's read (a paragraph and a row of facts), the book (the
// account's card with the month day by day, then four cards of two numbers and what they add up to, green for good news
// and red for bad), Today (names up past their own line, names down past it, then one dense table of every other
// position; any of them opens to the same position view), Allocation (a tree map coloured by bet, click only) and the
// book metrics. Sundial never sizes a trade or names an exact strike (since 17 Dec a sell card says about how far out:
// 70% on a runner, 30% on a slower name). Every number is the server's (sundial mode
// 'collar'); this file words it.
// 17 Dec handoff: the first three cards are one story (1 No cover, 2 Puts bought, 3 Calls sold) on one bar scale; a row of
// cards 'Every position' that scrolls sideways; delta in shares with a danger flag (table column, sort, context line, cards,
// book metrics, Sundial's read); logos for more names; on a narrow screen the table is a list and the position line a ladder.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import type { J } from '../lib/data';
import { clock12, ny, useNY } from '../lib/clock';
import { Disc } from '../income/ui';

const T = {
  page: 'var(--sc-page)', card: 'var(--sc-card)', ink: 'var(--sc-ink)', ink2: 'var(--sc-ink2)', mu: 'var(--sc-mu)', hair: 'var(--sc-hair)', hair2: 'var(--sc-hair2)',
  trk: 'var(--sc-trk)', ring: 'var(--sc-ring)', grn: 'var(--sc-grn)', red: 'var(--sc-red)', grnT: 'var(--sc-grnT)', redT: 'var(--sc-redT)', bkU: 'var(--sc-bkU)', bkD: 'var(--sc-bkD)',
  amb: 'var(--sc-amb)', band: 'var(--sc-band)', mini: 'var(--sc-mini)', hi: 'var(--sc-hi)', own: 'var(--sc-own)', ownfg: 'var(--sc-ownfg)', old: 'var(--sc-old)', g1: 'var(--sc-g1)',
  soft: 'var(--sc-soft)', gray: 'var(--sc-gray)',
};
// one flat colour per bet (§6), in this order; names that move with nothing else are grey
const BETC = ['#9B8AE6', '#E0703A', '#62B58F', '#A8508F', '#7FB6E8', '#D98C84', '#B7C255', '#E3B341'];
const EASE = 'cubic-bezier(.3,.7,.2,1)';

/* ── words and numbers ── */
const A = Math.abs;
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const cm = (x: number) => Math.round(x).toLocaleString('en-US');
const sgn = (x: number) => (x < 0 ? '−' : '+');
const px$ = (x: number) => '$' + (x >= 1000 ? cm(x) : x.toFixed(2));
/** A strike: $87.5, $275 */
const kS = (v: number) => '$' + (v % 1 ? String(+v.toFixed(2)) : String(v));
/** $12.3K, $266K, $1.50M, $840 */
const kV = (x: number) => { const a = A(x); return (x < 0 ? '−' : '') + '$' + (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e5 ? Math.round(a / 1000) + 'K' : a >= 1000 ? (a / 1000).toFixed(1) + 'K' : cm(a)); };
const s$ = (x: number) => sgn(x) + kV(A(x));
/** +1.2%, −0.4%; a change that rounds to nothing reads 0.0% with no sign */
const pc = (x: number, d = 1) => (+A(x).toFixed(d) === 0 ? `${(0).toFixed(d)}%` : `${sgn(x)}${A(x).toFixed(d)}%`);
const p1 = (x: number) => `${x.toFixed(1)}%`;
const dOf = (iso: string) => new Date(iso + 'T12:00:00Z');
const dm = (iso: string) => `${dOf(iso).getUTCDate()} ${MO[dOf(iso).getUTCMonth()]}`;
const dmy = (iso: string) => `${dm(iso)} ${dOf(iso).getUTCFullYear()}`;
const my = (iso: string) => `${MO[dOf(iso).getUTCMonth()]} ${dOf(iso).getUTCFullYear()}`;
const andL = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const plural = (n: number, one: string, many: string) => `${cm(n)} ${n === 1 ? one : many}`;
const sum = <X,>(xs: X[], f: (x: X) => number) => xs.reduce((a, x) => a + f(x), 0);

/* ── type ── */
// grey lines are sentences: proportional figures, so "1-year" does not read "1 - year" (tabular widens the 1 and the hyphen)
const prose: CSSProperties = { fontVariantNumeric: 'normal' };
const t13: CSSProperties = { fontSize: 13, lineHeight: '18px', fontWeight: 400, color: T.mu };
const t15: CSSProperties = { fontSize: 15, lineHeight: '20px' };
const h2: CSSProperties = { margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.01em' };
const bare: CSSProperties = { cursor: 'pointer', background: 'transparent', border: 0, padding: 0, margin: 0, color: 'inherit', font: 'inherit', textAlign: 'left' };

/** The direction mark: red down, green up, grey flat. */
const Tri = ({ d: d0, s = 6, c }: { d: number; s?: number; c?: string }) => { const d = A(d0) < 0.05 ? 0 : d0; return (
  <span aria-hidden="true" style={{ flex: 'none', width: 0, height: 0, borderLeft: `${s}px solid transparent`, borderRight: `${s}px solid transparent`,
    borderTop: d < 0 ? `${s}px solid ${c ?? T.red}` : 0, borderBottom: d < 0 ? 0 : `${s}px solid ${c ?? (d > 0 ? T.grn : T.mu)}` }} />
); };
const Dot = ({ c, s = 8, show = true }: { c: string; s?: number; show?: boolean }) => (show ? <span aria-hidden="true" style={{ flex: 'none', alignSelf: 'center', width: s, height: s, borderRadius: '50%', background: c }} /> : null);
const SVG = new Set(['ACN', 'ADBE', 'ANT', 'AVGO', 'CAT', 'CRM', 'GOOGL', 'INTU', 'KO', 'PYPL', 'SNAP', 'SNDK']);
const Logo = ({ t, size }: { t: string; size: number }) => (SVG.has(t)
  ? <Disc t={t} size={size} fs={Math.max(7, size * 0.25)} pct={100} src={`/logos/${t}.svg`} style={{ overflow: 'hidden' }} />
  : <Disc t={t} size={size} fs={Math.max(7, size * 0.25)} pct={62} />);
const good = (x: number, bad = false) => ((bad ? -x : x) < 0 ? T.redT : (bad ? -x : x) > 0 ? T.grnT : T.ink);
/** The width of a box, for the tree map's labels. */
function useWidth<E extends HTMLElement>(): [RefObject<E | null>, number] {
  const ref = useRef<E>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el); setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/* ── one position, worded (§5.4) ── */
interface Leg { K: number; ex: string; q: number; paid: number; now: number }
interface Mark { v: number; row: 't' | 'b'; l1: string; l2: string; now?: boolean; lv?: number; fix?: 'c'; xp?: number; al?: string; k?: number; a1?: string; a2?: string; s1?: string }
let ruler: CanvasRenderingContext2D | null = null;
/** A label's width in pixels: Inter at the label's size, plus a little for tabular figures and the 7px pads. */
const tw = (s: string, font: string) => {
  if (!s) return 0;
  if (!ruler) ruler = document.createElement('canvas').getContext('2d');
  if (!ruler) return s.length * 7.4;
  ruler.font = `${font} Inter, system-ui, sans-serif`;
  return ruler.measureText(s).width * 1.05;
};
const legsOf = (n: J, k: 'putLegs' | 'callLegs' | 'boughtLegs') => ((n[k] ?? []) as Leg[]);
/** Strikes added up across expiries, lowest first. */
const byK = (ls: Leg[]) => { const m = new Map<number, { K: number; q: number; ex: string }>(); for (const l of ls) { const g = m.get(l.K) ?? { K: l.K, q: 0, ex: l.ex }; g.q += l.q; if (l.ex < g.ex) g.ex = l.ex; m.set(l.K, g); } return [...m.values()].sort((a, b) => a.K - b.K); };
const avgOf = (ls: Leg[], f: 'paid' | 'now') => { const q = sum(ls, (l) => l.q); return q ? sum(ls, (l) => l[f] * l.q) / q : 0; };
const callsOnly = (n: J) => !n.shares && (n.callsBought ?? 0) > 0;
const ivHi = (n: J, hi: number) => n.iv != null && n.ivUsual != null && n.iv > n.ivUsual * hi;
const paidFor = (n: J) => { const c = sum(legsOf(n, 'putLegs'), (l) => l.paid * l.q * 100); return n.callsSold && c > 0 ? Math.round((n.kept ?? 0) / c * 100) : null; };
const perH = (n: J) => (n.shares ? (n.callsSold * 100) / n.shares : 0);
/** Share delta (§5.5): how many shares the whole position moves like, never a decimal, always signed (Nik, 18 Dec: plus or
 *  minus, and 'low' after the number when it is heading to negative). Danger (low or negative) is red. */
const dS = (n: J) => { const v = n.delta?.shares ?? 0; return v > 0 ? `+${cm(v)}` : v < 0 ? `−${cm(A(v))}` : '0'; };
const danger = (n: J) => !!n.delta?.danger;
/** Danger since 18 Dec = under the stock's own safe range (server SAFE: how short before its big jump costs 2% of the
 *  shares' value). Said "below range" everywhere, like the Every position cards. */
const dLow = (n: J) => danger(n);
const dW = (n: J) => dS(n) + (dLow(n) ? ' · below range' : '');
const rangeW = (n: J) => (n.delta?.lo == null ? '' : `${n.delta.lo < 0 ? '−' : ''}${cm(A(n.delta.lo))} to ${cm(n.delta.hi)}`);

function pmap(n: J) {
  const puts = byK(legsOf(n, 'putLegs')), calls = byK(legsOf(n, 'callLegs')), bought = byK(legsOf(n, 'boughtLegs')), S = n.price as number, co = callsOnly(n);
  const mk: Mark[] = [];
  for (const p of puts) mk.push({ v: p.K, row: 'b', l1: `${kS(p.K)} put × ${p.q}`, l2: p.K < S ? `Floor · ${Math.round((1 - p.K / S) * 100)}% below now` : `Floor · now is ${Math.round((1 - S / p.K) * 100)}% under it` });
  if (co || n.shares === 0) for (const b of bought) mk.push({ v: b.K, row: 'b', l1: `${kS(b.K)} call bought × ${b.q}`, l2: my(b.ex) });
  else {
    if (n.avgCost) mk.push({ v: n.avgCost, row: 'b', l1: `${px$(n.avgCost)} avg cost`, l2: `You are ${pc(n.since ?? 0)}` });
    for (const b of bought) mk.push({ v: b.K, row: 'b', l1: `${kS(b.K)} call bought × ${b.q}`, l2: my(b.ex) });
  }
  // Every call strike gets the full label (Nik, 18 Dec: SpaceX's three strikes showed only "$150 × 10" while Anthropic's one
  // showed "+69% away · Jan 2028"); place() falls back to the short s1 only where the full one would collide. Past six
  // strikes the dots go unlabelled. a1/a2: the full words for the phone's ladder, where every strike gets its own row.
  calls.forEach((k, i) => mk.push({ v: k.K, row: 't' as const, l1: i > 5 ? '' : `${kS(k.K)} call × ${k.q}`, l2: i > 5 ? '' : `${pc((k.K / S - 1) * 100, 0)} away · ${my(k.ex)}`,
    s1: `${kS(k.K)} × ${k.q}`, a1: `${kS(k.K)} call × ${k.q}`, a2: `${pc((k.K / S - 1) * 100, 0)} · ${my(k.ex)}` }));
  mk.push({ v: S, row: 't', now: true, l1: px$(S), l2: 'Now' });
  const lv = mk.map((m) => m.v).filter((v) => v > 0), lo = Math.min(...lv) * 0.76, hi = calls.length ? Math.max(...lv) * 1.24 : Math.max(...lv) * 1.5;
  const X = (v: number) => (Math.log(v / lo) / Math.log(hi / lo)) * 100;
  for (const m of mk) m.xp = X(m.v);
  for (const row of ['t', 'b'] as const) {
    const a = mk.filter((m) => m.row === row).sort((u, w) => u.xp! - w.xp!);
    a.forEach((m, i) => { const nx = a[i + 1], pv = a[i - 1]; m.al = m.fix ? 'c' : pv && m.xp! - pv.xp! < 15 ? 'l' : nx && nx.xp! - m.xp! < 15 ? 'r' : m.xp! < 6 ? 'l' : m.xp! > 94 ? 'r' : 'c'; m.k = m.fix ? (m.lv === 1 ? 1 : 0) : 0; });
  }
  const b0 = puts.length ? X(puts[puts.length - 1].K) : 0, b1 = calls.length ? X(calls[0].K) : 100;
  return { mk, lo: puts.length ? puts[puts.length - 1].K : -Infinity, hi: calls.length ? calls[0].K : Infinity, bx: b0, bw: Math.max(0, b1 - b0), al: `${n.name} position: ${mk.filter((m) => m.l1).map((m) => `${m.l1}${m.l2 ? `, ${m.l2}` : ''}`).join('; ')}` };
}

/** Labels that would touch: keep the handoff's side when it is clear, else try the other sides, else one level further out.
 *  Spans are the text itself (a side label starts 7px off its ring), kept 10px apart. With one-line strike labels a level is 22px, so
 *  "Now" (two lines) holds its place on the first two levels. */
function place(mk: Mark[], W: number, thin: boolean) {
  const out = mk.map((m) => ({ ...m }));
  if (!W) return { mk: out, nt: out.some((m) => m.row === 't' && m.k === 1) ? 2 : 1, nb: 1 };
  const lvls: Record<'t' | 'b', [number, number][][]> = { t: [], b: [] };
  const order = out.filter((m) => m.l1).sort((u, w) => (u.now ? -1 : w.now ? 1 : u.xp! - w.xp!));
  const fit = (m: Mark, levels: number) => {
    const x = (m.xp! / 100) * W, w = Math.max(tw(m.l1, m.now ? '700 17px' : '500 13px'), tw(m.l2, '400 12px'));
    const span = (al: string): [number, number] => (al === 'l' ? [x + 7, x + 7 + w] : al === 'r' ? [x - 7 - w, x - 7] : [x - w / 2, x + w / 2]);
    const sides = [m.al!, ...['c', 'l', 'r'].filter((q) => q !== m.al)].filter((q) => { const [a0, a1] = span(q); return a0 >= -4 && a1 <= W + 4; });
    if (!sides.length) sides.push(m.al!);
    for (let k = 0; k < levels; k++) {
      const L = (lvls[m.row][k] ??= []);
      for (const al of sides) {
        const [a0, a1] = span(al);
        if (L.every(([b0, b1]) => a1 + 10 <= b0 || a0 >= b1 + 10)) {
          L.push([a0, a1]); m.al = al; m.k = k;
          if (m.now && thin) (lvls.t[1] ??= []).push([a0, a1]);
          return true;
        }
      }
    }
    return false;
  };
  for (const m of order) {
    // a call's full label gets the first two levels; failing that its short label, on any of the four
    if (m.s1 && fit(m, 2)) continue;
    if (m.s1) { m.l1 = m.s1; m.l2 = ''; }
    fit(m, 4);
  }
  const used = (r: 't' | 'b') => Math.max(1, ...out.filter((m) => m.row === r && m.l1).map((m) => (m.k ?? 0) + 1));
  return { mk: out, nt: used('t'), nb: used('b') };
}

function PosLine({ n }: { n: J }) {
  const P = useMemo(() => pmap(n), [n]);
  const [box, W] = useWidth<HTMLDivElement>();
  // one level is 34px (two lines of label), or 22px when the strike labels are one line; extra top levels push the axis down
  const thin = !P.mk.some((m) => m.row === 't' && !m.now && m.l2);
  const L = useMemo(() => place(P.mk, W, thin), [P, W, thin]);
  const nc = n.move < 0 ? T.red : n.move > 0 ? T.grn : T.ink;
  const pt = thin ? 22 : 34, pb = 34, ax = 62 + (L.nt - 1) * pt;
  return (
    <div ref={box} role="img" aria-label={P.al} style={{ position: 'relative', height: ax + 62 + (L.nb - 1) * pb, margin: '0 8px' }}>
      <span style={{ position: 'absolute', left: 0, right: 0, top: ax, height: 1, background: T.hair }} />
      <span style={{ position: 'absolute', left: `${P.bx}%`, width: `${P.bw}%`, top: ax - 0.5, height: 2, borderRadius: 4, background: T.band }} />
      {L.mk.map((m, i) => {
        const tx = m.al === 'l' ? '0' : m.al === 'r' ? '-100%' : '-50%', ai = m.al === 'l' ? 'flex-start' : m.al === 'r' ? 'flex-end' : 'center';
        const ly = m.row === 't' ? ax - (m.now ? 54 : m.l2 ? 50 : 38) - (m.k ?? 0) * pt : ax + 14 + (m.k ?? 0) * pb;
        return (
          <span key={i}>
            <span style={{ position: 'absolute', left: `${m.xp}%`, top: m.now ? ax - 5.5 : ax - 3.5, width: m.now ? 12 : 8, height: m.now ? 12 : 8, marginLeft: m.now ? -6 : -4, borderRadius: '50%',
              background: m.now ? nc : T.card, boxShadow: m.now ? `0 0 0 5px color-mix(in srgb, ${nc} 20%, transparent)` : `inset 0 0 0 1.5px ${m.row === 't' ? T.ink : T.ink2}` }} />
            {m.l1 && (
              <span style={{ position: 'absolute', left: `${m.xp}%`, top: ly, transform: `translateX(${tx})`, padding: '0 7px', display: 'flex', flexDirection: 'column', alignItems: ai, whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: m.now ? 17 : 13, lineHeight: '17px', fontWeight: m.now ? 700 : 500, letterSpacing: '-.005em' }}>{m.l1}</span>
                {m.l2 && <span style={{ fontSize: 12, lineHeight: '15px', color: T.mu, ...prose }}>{m.l2}</span>}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

/** The phone's position line (§10): the same levels as a ladder, highest price on top, evenly spaced 42px rows, so nothing
 *  can collide. The rail is the band between the put and the first call, a hairline outside it. Not to scale. */
function Ladder({ n }: { n: J }) {
  const P = useMemo(() => pmap(n), [n]);
  const nc = n.move < 0 ? T.red : n.move > 0 ? T.grn : T.ink;
  const ld = P.mk.slice().sort((u, w) => w.v - u.v), inB = (v: number) => v <= P.hi && v >= P.lo;
  return (
    <div role="img" aria-label={P.al} style={{ display: 'flex', flexDirection: 'column' }}>
      {ld.map((m, i) => {
        const ra = i === 0 ? 'transparent' : inB(m.v) && inB(ld[i - 1].v) ? T.band : T.hair2, rb = i === ld.length - 1 ? 'transparent' : inB(m.v) && inB(ld[i + 1].v) ? T.band : T.hair2;
        const call = m.row === 't' && !m.now;
        return (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '20px minmax(0,1fr) auto', gap: 12, alignItems: 'center', minHeight: 42 }}>
            <span style={{ position: 'relative', alignSelf: 'stretch', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ position: 'absolute', left: 9.25, top: 0, height: '50%', width: 1.5, background: ra }} />
              <span style={{ position: 'absolute', left: 9.25, bottom: 0, height: '50%', width: 1.5, background: rb }} />
              <span style={{ position: 'relative', width: m.now ? 12 : 8, height: m.now ? 12 : 8, borderRadius: '50%', background: m.now ? nc : T.card,
                boxShadow: m.now ? `0 0 0 5px color-mix(in srgb, ${nc} 20%, transparent)` : `inset 0 0 0 1.5px ${call ? T.ink : T.ink2}` }} />
            </span>
            <span style={{ minWidth: 0, fontSize: m.now ? 17 : 15, lineHeight: '20px', fontWeight: m.now ? 700 : 500 }}>{(m.a1 ?? m.l1) + (m.now ? ' now' : '')}</span>
            <span style={{ ...t13, ...prose, textAlign: 'right', whiteSpace: 'nowrap' }}>{m.now ? `${pc(n.move)} today` : m.a2 ?? m.l2}</span>
          </div>
        );
      })}
    </div>
  );
}

/** The same picture, tiny, on one scale for every row (half the price to three times it), so 50 rows compare at a glance. */
function Mini({ n }: { n: J }) {
  const S = n.price as number, X = (v: number) => Math.max(0, Math.min(100, (Math.log(v / S / 0.5) / Math.log(6)) * 100));
  const puts = byK(legsOf(n, 'putLegs')), calls = byK(legsOf(n, 'callLegs'));
  const b0 = puts.length ? X(puts[puts.length - 1].K) : X(S), b1 = calls.length ? X(calls[0].K) : X(S);
  const dot = n.move < 0 ? T.red : n.move > 0 ? T.grn : T.ink;
  const ring = (x: number, c: string, k: string) => <span key={k} style={{ position: 'absolute', left: `${x}%`, top: 7.5, width: 6, height: 6, marginLeft: -3, borderRadius: '50%', background: c }} />;
  return (
    <span aria-hidden="true" style={{ position: 'relative', height: 20, margin: '0 4px' }}>
      <span style={{ position: 'absolute', left: 0, right: 0, top: 10, height: 1, background: T.hair2 }} />
      {(puts.length > 0 || calls.length > 0) && <span style={{ position: 'absolute', left: `${Math.min(b0, b1)}%`, width: `${A(b1 - b0)}%`, top: 9.5, height: 2, borderRadius: 1, background: T.mini }} />}
      {puts.map((p) => ring(X(p.K), T.ink2, `p${p.K}`))}
      {calls.map((k) => ring(X(k.K), T.ink, `c${k.K}`))}
      <span style={{ position: 'absolute', left: `${X(S)}%`, top: 6.5, width: 8, height: 8, marginLeft: -4, borderRadius: '50%', background: dot }} />
    </span>
  );
}

/** Four plain columns split by hairlines: shares, puts, calls, the whole position. */
function Columns({ n, narrow, mask, rules }: { n: J; narrow: boolean; mask: (s: string) => string; rules: J }) {
  const co = callsOnly(n), puts = legsOf(n, 'putLegs'), calls = legsOf(n, 'callLegs'), bought = legsOf(n, 'boughtLegs');
  const pK = byK(puts), cK = byK(calls), S = n.price as number;
  const shP = n.shares && n.avgCost ? n.shares * (S - n.avgCost) : 0;
  const putP = sum(puts, (l) => (l.now - l.paid) * l.q * 100), callP = sum(calls, (l) => (l.paid - l.now) * l.q * 100), boughtP = sum(bought, (l) => (l.now - l.paid) * l.q * 100);
  const boughtC = sum(bought, (l) => l.paid * l.q * 100), base = co ? boughtC : (n.shares ?? 0) * (n.avgCost ?? 0) + (n.shares ? boughtC : 0);
  const tot = shP + putP + callP + boughtP;
  const C: { l: string; a: string; x: number | null; res: string; s: string; bad?: boolean }[] = [];
  if (co) {
    const pd = avgOf(bought, 'paid'), nw = avgOf(bought, 'now'), q = sum(bought, (l) => l.q), r = pd ? (nw / pd - 1) * 100 : 0;
    C.push({ l: 'Calls bought', a: `${q} at ${byK(bought).map((b) => kS(b.K)).join(' · ')}`, x: r, res: pc(r), s: `Paid ${px$(pd)} each, worth ${px$(nw)} now · no shares held` });
  } else C.push({ l: 'Shares', a: n.avgCost ? `${cm(n.shares)} at ${mask(px$(n.avgCost))}` : `${cm(n.shares)}`, x: n.since ?? 0, res: `${pc(n.since ?? 0)} · ${mask(s$(shP))}`, s: `Average cost, against ${px$(S)} now` });
  if (puts.length) {
    const pd = avgOf(puts, 'paid'), nw = avgOf(puts, 'now'), r = pd ? (nw / pd - 1) * 100 : 0, exs = [...new Set(puts.map((l) => l.ex))].sort();
    C.push({ l: 'Puts bought', a: pK.length > 1 ? `${sum(puts, (l) => l.q)} at ${pK.map((p) => kS(p.K)).join(' · ')}` : `${pK[0].q} at ${kS(pK[0].K)}`, x: r, res: pc(r, 0),
      s: `Paid ${px$(pd)}, worth ${px$(nw)} now · end ${exs.length > 1 ? `${dmy(exs[0])} to ${dmy(exs[exs.length - 1])}` : dmy(exs[0])}` });
  } else C.push({ l: 'Puts bought', a: 'None', x: null, res: '', s: co || !n.shares ? 'No shares, so no puts' : 'No floor under these shares' });
  if (calls.length) {
    const sd = avgOf(calls, 'paid'), nw = avgOf(calls, 'now'), r = sd ? (1 - nw / sd) * 100 : 0, list = cK.map((k) => `${kS(k.K)} × ${k.q}`).join(' · ');
    C.push({ l: 'Calls sold', a: cK.length > 2 ? `${n.callsSold} at ${cK.length} strikes` : list, x: r, res: r < 0 ? `${Math.round(A(r))}% against you` : `${pc(r, 0)} kept`,
      s: `${cK.length > 2 ? `${list}. ` : ''}Sold for ${px$(sd)}, ${px$(nw)} to buy back now · ${mask(kV(sum(calls, (l) => l.paid * l.q * 100)))} taken in` });
  } else C.push({ l: 'Calls sold', a: 'None', x: null, res: '', s: co ? 'None sold yet' : `None sold yet. Its line is ${n.line ?? rules?.sell?.[0]?.line ?? 5}% in a day, 2 of its normal days.` });
  const parts = co ? 'Calls bought and sold together' : bought.length ? `Shares, puts, calls sold and ${sum(bought, (l) => l.q)} calls bought together` : 'Shares, puts and calls together';
  C.push({ l: 'Whole position', a: mask(s$(tot)), x: tot, res: base > 0 ? pc((tot / base) * 100) : '', s: parts });
  return (
    <div style={{ display: 'grid', gridTemplateColumns: narrow ? 'repeat(2,minmax(0,1fr))' : 'repeat(4,minmax(0,1fr))', gap: narrow ? '20px 16px' : 0 }}>
      {C.map((c, i) => (
        <div key={c.l} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3, paddingLeft: narrow || !i ? 0 : 24, paddingRight: narrow ? 0 : 16, borderLeft: narrow || !i ? 0 : `1px solid ${T.hair}` }}>
          <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 500, color: T.mu }}>{c.l}</span>
          <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600, letterSpacing: '-.01em' }}>{c.a}</span>
          {c.res && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, ...t15, fontWeight: 600, color: c.x == null ? T.ink : good(c.x) }}><Tri d={c.x ?? 0} s={5} c={c.x == null ? undefined : c.x < 0 ? T.red : c.x > 0 ? T.grn : T.mu} />{c.res}</span>}
          <span style={{ ...t13, ...prose, textWrap: 'pretty' } as CSSProperties}>{c.s}</span>
        </div>
      ))}
    </div>
  );
}

/** Ten small bars on a baseline, one per day, today's in colour. */
function TenBars({ n }: { n: J }) {
  const se = ((n.days ?? []) as { d: string; r: number }[]).map((x) => x.r);
  const mx = Math.max(4, ...se.map(A)), H = 18;
  return (
    <span role="img" aria-label={`${n.name}, the last ten days: ${se.map((x) => pc(x)).join(', ')}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 10, ...t13 }}>
      Last 10 days
      <span aria-hidden="true" style={{ position: 'relative', display: 'flex', gap: 3, width: 128, height: 36 }}>
        <span style={{ position: 'absolute', left: 0, right: 0, top: 18, height: 1, background: T.hair2 }} />
        {se.map((x, i) => { const h = Math.max(1.5, (A(x) / mx) * H), last = i === se.length - 1;
          return <span key={i} style={{ position: 'relative', flex: 1 }}><span style={{ position: 'absolute', left: 0, right: 0, top: x >= 0 ? H - h : H, height: h, borderRadius: 1.5, background: last ? (x >= 0 ? T.grn : T.red) : T.g1 }} /></span>; })}
      </span>
    </span>
  );
}

function Context({ n, rules }: { n: J; rules: J }) {
  const hiR = rules?.ivHigh ?? 1.2, soon = rules?.earnSoon ?? 14;
  const iv = n.iv == null ? null : Math.round(n.iv * 100), us = n.ivUsual == null ? null : Math.round(n.ivUsual * 100);
  const ivW = n.iv == null ? '' : us == null ? 'no usual level yet' : `usual ${us}%${ivHi(n, hiR) ? ' · high' : n.iv < n.ivUsual * 0.9 ? ' · low' : ''}`;
  const co = callsOnly(n), dz = danger(n);
  const X: { l: string; v: string; s: string; dot: boolean; red?: boolean }[] = [
    n.earn ? { l: 'Earnings', v: dm(n.earn.d), s: `in ${plural(n.earnDays, 'day', 'days')}${n.earn.est ? ', expected' : ''}`, dot: n.earnDays <= soon } : { l: 'Earnings', v: 'None', s: '', dot: false },
    { l: 'IV', v: iv == null ? 'None' : `${iv}%`, s: ivW, dot: ivHi(n, hiR) },
    n.fair == null ? { l: 'Fair value', v: 'None', s: n.noFair ? n.noFair.charAt(0).toLowerCase() + n.noFair.slice(1) : '', dot: false } : { l: 'Fair value', v: `$${Math.round(n.fair)}`, s: `buy below $${Math.round(n.buyBelow)}`, dot: false },
    { l: 'Size', v: n.money == null ? 'No shares' : p1(n.money), s: n.money == null ? '' : 'of the book', dot: false },
    // §5.5: in shares; in danger the dot, the number and the note are red
    { l: 'Delta', v: dS(n), s: rangeW(n) ? `${dz ? 'below its range, ' : 'range '}${rangeW(n)}` : '', dot: dz, red: dz },
  ];
  return (
    <>
      {X.map((c) => (
        <span key={c.l} style={{ display: 'inline-flex', alignItems: 'baseline', gap: 7, ...t13, ...prose }}>
          <Dot c={c.red ? T.red : T.amb} s={7} show={c.dot} />{c.l}<span style={{ fontSize: 15, fontWeight: 600, color: c.red ? T.redT : T.ink, fontVariantNumeric: 'tabular-nums' }}>{c.v}</span><span style={{ color: c.red ? T.redT : T.mu }}>{c.s}</span>
        </span>
      ))}
    </>
  );
}

type Kind = 'sell' | 'buy' | 'tbl';
function statusOf(n: J, kind: Kind, rules: J): { st: string; sub: string; strong: boolean } {
  const pay = paidFor(n), hiR = rules?.ivHigh ?? 1.2;
  if (kind === 'buy') {
    const off = n.offHigh == null ? '' : `${Math.round(n.offHigh)}% off its 1-year high`;
    if (n.buyBelow == null) return { st: 'No fair value to judge it by', sub: [n.noFair, off].filter(Boolean).join(' · '), strong: false };
    const under = n.price <= n.buyBelow;
    return { st: under ? `${Math.max(1, Math.round((1 - n.price / n.buyBelow) * 100))}% under its buy-below price of $${Math.round(n.buyBelow)}` : `${Math.round((n.price / n.buyBelow - 1) * 100)}% above its buy-below price of $${Math.round(n.buyBelow)}`,
      sub: [`Fair value $${Math.round(n.fair)}`, off].filter(Boolean).join(' · '), strong: under };
  }
  if (callsOnly(n)) return { st: 'Calls only', sub: `${n.callsBought} bought, ${n.callsSold} sold. No shares.`, strong: false };
  const calls = n.callsSold ? `${plural(n.callsSold, 'call', 'calls')} sold on ${cm(n.shares)} shares, ${perH(n).toFixed(1)} per 100` : `No calls sold yet on ${cm(n.shares)} shares`;
  if (kind === 'sell') {
    const iv = n.iv == null ? null : Math.round(n.iv * 100), us = n.ivUsual == null ? null : Math.round(n.ivUsual * 100), hi = ivHi(n, hiR);
    return { st: iv == null ? 'Volatility not read yet' : `Volatility ${iv}%${hi ? ', high for it' : ''} (${us == null ? 'no usual level yet' : `usual ${us}%`})`,
      sub: `Past its ${n.line}% line${n.nd != null ? `, 2 normal days of ${n.nd.toFixed(1)}%` : ''} · ${n.callOut ? `1 call a year out, about ${n.callOut}% above · ` : ''}${calls}${!n.callsSold ? '' : pay == null ? ' · no puts to pay for' : pay <= 0 ? ` · calls sold have lost ${kV(-(n.kept ?? 0))} since the book began` : ` · they have paid for ${pay}% of its puts`}`, strong: hi };
  }
  return { st: n.callsSold ? `${plural(n.callsSold, 'call', 'calls')} sold, ${perH(n).toFixed(1)} per 100 shares` : 'No calls sold yet',
    sub: n.callsSold ? (pay == null ? 'No puts to pay for.' : pay <= 0 ? `Calls sold have lost ${kV(-(n.kept ?? 0))} since the book began, so none of its puts are paid for yet.` : `They have paid for ${pay}% of this name's puts.`) : `${plural(n.shares, 'share', 'shares')}, ${plural(n.puts, 'put', 'puts')} bought.`, strong: false };
}

/** The position view: the same everywhere (a sell card, a buy card, an opened table row). */
function PosView({ n, kind, narrow, mask, rules, today }: { n: J; kind: Kind; narrow: boolean; mask: (s: string) => string; rules: J; today: string }) {
  const s = statusOf(n, kind, rules);
  return (
    <div style={{ padding: kind === 'tbl' ? (narrow ? '8px 16px 24px' : '8px 24px 26px') : narrow ? '0 16px 20px' : '0 24px 24px', display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '4px 12px', flexWrap: 'wrap', padding: '12px 16px', borderRadius: 14, background: s.strong ? T.ink : T.trk, color: s.strong ? T.card : T.ink }}>
        <span style={{ ...t15, fontWeight: 600, ...prose }}>{s.st}</span><span style={{ ...t15, opacity: 0.72, ...prose }}>{mask(s.sub)}</span>
      </div>
      {narrow ? <Ladder n={n} /> : <PosLine n={n} />}
      <Columns n={n} narrow={narrow} mask={mask} rules={rules} />
      <div style={{ display: 'flex', flexDirection: narrow ? 'column' : 'row', alignItems: narrow ? 'flex-start' : 'center', gap: narrow ? 10 : '10px 28px', flexWrap: 'wrap', paddingTop: 16, borderTop: `1px solid ${T.hair}` }}>
        <Context n={n} rules={rules} />
        {!narrow && <span style={{ flex: 1 }} />}
        <TenBars n={n} />
      </div>
    </div>
  );
}

/** A name up past its line, or down 10% or more: a full card with the position open. */
function BigCard({ n, kind, narrow, mask, rules, today }: { n: J; kind: Kind; narrow: boolean; mask: (s: string) => string; rules: J; today: string }) {
  return (
    <div id={`sc-pos-${n.t}`} style={{ borderRadius: 24, background: T.card, boxShadow: T.ring, overflow: 'hidden', scrollMarginTop: 96 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: narrow ? '18px 16px 14px' : '22px 24px 18px' }}>
        <Logo t={n.t} size={40} />
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 20, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.01em' }}>{n.name}</span>
          {!narrow && <span style={{ ...t15, color: T.mu, ...prose, textWrap: 'pretty' } as CSSProperties}>{n.why2}</span>}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: narrow ? 22 : 28, lineHeight: '32px', fontWeight: 700, letterSpacing: '-.02em' }}><Tri d={n.move} s={7} />{pc(n.move)}</span>
          <span style={t13}>{px$(n.price)}</span>
        </div>
      </div>
      {narrow && <span style={{ display: 'block', padding: '0 16px 14px', ...t15, color: T.mu, ...prose, textWrap: 'pretty' } as CSSProperties}>{n.why2}</span>}
      <PosView n={n} kind={kind} narrow={narrow} mask={mask} rules={rules} today={today} />
    </div>
  );
}

const TC = 'minmax(140px,1.1fr) 84px 104px minmax(140px,1.2fr) 146px 68px 112px 68px 92px 14px';
/** One row of the table; it opens in place to the position view, under the row, inside the same card. */
function Row({ n, open, onTog, last, narrow, mask, rules, today }: { n: J; open: boolean; onTog: (k: string) => void; last: boolean; narrow: boolean; mask: (s: string) => string; rules: J; today: string }) {
  const co = callsOnly(n), soon = n.earnDays != null && n.earnDays <= (rules?.earnSoon ?? 14), hi = ivHi(n, rules?.ivHigh ?? 1.2), shortP = !co && n.shares > 0 && n.puts < n.putsNeed, dz = danger(n);
  const since = n.since ?? (co ? n.callsSince : null), al = `${n.name}, ${pc(n.move)} today${dz ? `, delta ${dW(n)}` : ''}. ${open ? 'Close' : 'Open'} the position`;
  return (
    <div id={`sc-pos-${n.t}`} style={{ borderBottom: last ? 0 : `1px solid ${T.hair}`, scrollMarginTop: 96 }}>
      {narrow ? (
        /* §10: on a narrow screen a list, no header: logo, name and one grey line; the move and since bought at the right; the strip under */
        <button type="button" onClick={() => onTog(n.t)} aria-expanded={open} aria-label={al} style={{ ...bare, boxSizing: 'border-box', width: '100%', display: 'flex', flexDirection: 'column', gap: 10, padding: '14px 16px' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Logo t={n.t} size={28} />
            <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span style={{ ...t15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.name}</span>
              <span style={{ ...t13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {`${n.callsSold ? `${plural(n.callsSold, 'call', 'calls')}${co ? ' sold' : ''}` : co ? `${plural(n.callsBought, 'call', 'calls')} bought` : 'No calls'}${dz || n.iv == null ? '' : ` · IV ${Math.round(n.iv * 100)}%`}${dz ? '' : ` · delta ${dW(n)}`}`}
                {dz && <span style={{ color: T.redT }}> · delta {dW(n)}</span>}
              </span>
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, ...t15, fontWeight: 600 }}><Tri d={n.move} s={5} />{pc(n.move)}</span>
              <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 500, color: since == null ? T.mu : good(since) }}>{since == null ? 'None' : pc(since)}</span>
            </span>
          </span>
          <Mini n={n} />
        </button>
      ) : (
      <button type="button" onClick={() => onTog(n.t)} aria-expanded={open} aria-label={al}
        className="sc-row" style={{ ...bare, background: undefined, boxSizing: 'border-box', width: '100%', display: 'grid', gridTemplateColumns: TC, gap: 16, alignItems: 'center', padding: '11px 24px', minHeight: 52 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}><Logo t={n.t} size={28} /><span style={{ minWidth: 0, ...t15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.name}</span></span>
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, ...t15, fontWeight: 600 }}><Tri d={n.move} s={5} />{pc(n.move)}</span>
        {(() => { const v = n.since ?? (co ? n.callsSince : null); return <span style={{ textAlign: 'right', ...t15, fontWeight: 500, color: v == null ? T.mu : good(v) }}>{v == null ? 'None' : pc(v)}</span>; })()}
        <Mini n={n} />
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 7, ...t15, fontWeight: 500, whiteSpace: 'nowrap', color: n.callsSold || co ? T.ink : T.mu }}>
          {co ? `${n.callsSold} sold` : n.callsSold ? String(n.callsSold) : 'None'}
          <span style={{ fontSize: 13, fontWeight: 400, color: T.mu }}>{co ? `${n.callsBought} bought` : n.callsSold ? `${perH(n).toFixed(1)} per 100 sh` : ''}</span>
        </span>
        <span style={{ ...t15, fontWeight: 500, color: co || (!n.puts && !n.putsNeed) ? T.mu : shortP ? T.redT : T.ink }}>{co || (!n.puts && !n.putsNeed) ? 'None' : `${n.puts} of ${n.putsNeed}`}</span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, ...t15, fontWeight: 500, whiteSpace: 'nowrap', color: dz ? T.redT : T.ink }}>{dS(n)}<span style={{ fontSize: 13, fontWeight: 400, color: dz ? T.redT : T.mu }}>{dLow(n) ? 'below range' : ''}</span></span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, ...t15, fontWeight: hi ? 600 : 500, color: n.iv == null ? T.mu : T.ink }}><Dot c={T.amb} s={7} show={hi} />{n.iv == null ? 'None' : `${Math.round(n.iv * 100)}%`}</span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, ...t15, fontWeight: soon ? 600 : 500, color: n.earn ? T.ink : T.mu, whiteSpace: 'nowrap' }}><Dot c={T.amb} s={7} show={soon} />{n.earn ? dm(n.earn.d) : 'None'}</span>
        <span aria-hidden="true" style={{ justifySelf: 'end', width: 8, height: 8, boxSizing: 'border-box', borderRight: `1.5px solid ${T.mu}`, borderBottom: `1.5px solid ${T.mu}`, transform: `rotate(${open ? -135 : 45}deg)`, transition: 'transform .25s ease' }} />
      </button>
      )}
      <div aria-hidden={!open} style={{ display: 'grid', gridTemplateRows: open ? '1fr' : '0fr', transition: `grid-template-rows .32s ${EASE}` }}>
        <div style={{ overflow: 'hidden', minHeight: 0, visibility: open ? 'visible' : 'hidden' }}>
          {open && <PosView n={n} kind="tbl" narrow={narrow} mask={mask} rules={rules} today={today} />}
        </div>
      </div>
    </div>
  );
}

/* ── the tree map: squarified, two levels (bets, then each bet's names) ── */
interface Box { x: number; y: number; w: number; h: number }
function squarify(vals: number[], W: number, H: number): Box[] {
  const tot = vals.reduce((a, x) => a + x, 0) || 1, ar = vals.map((v) => (v / tot) * W * H), out: Box[] = [];
  let x = 0, y = 0, w = W, h = H, i = 0;
  const worst = (row: number[], side: number) => { const s = row.reduce((a, b) => a + b, 0), mx = Math.max(...row), mn = Math.min(...row); return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn)); };
  while (i < ar.length) {
    const side = Math.min(w, h), row = [ar[i]];
    let j = i + 1;
    while (j < ar.length && worst(row.concat(ar[j]), side) <= worst(row, side)) { row.push(ar[j]); j++; }
    const s = row.reduce((a, b) => a + b, 0), th = s / side;
    let off = 0;
    row.forEach((a, k) => { const len = a / th; out[i + k] = w >= h ? { x, y: y + off, w: th, h: len } : { x: x + off, y, w: len, h: th }; off += len; });
    if (w >= h) { x += th; w -= th; } else { y += th; h -= th; }
    i = j;
  }
  return out;
}

function Allocation({ d, narrow }: { d: J; narrow: boolean }) {
  const names = (d.names ?? []) as J[], byT = useMemo(() => new Map(names.map((n) => [n.t as string, n])), [names]);
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => setSel(null), [d.acct]);
  const [box, W] = useWidth<HTMLDivElement>();
  const H = narrow ? 400 : 320;   // §10: taller on the phone, so the tiles can carry tickers
  // a bet's colour follows its place among the bets, largest first; "on their own" is grey and last
  const gs = useMemo(() => {
    const bets = ((d.bets ?? []) as J[]).filter((b) => (b.names ?? []).some((t: string) => (byT.get(t)?.money ?? 0) > 0));
    let k = 0;
    return bets.map((b) => ({ id: b.id as string, own: b.id === 'own', c: b.id === 'own' ? T.own : BETC[k++ % BETC.length], money: b.money as number, buy: b.moneyBuy as number,
      ms: (b.names as string[]).map((t) => byT.get(t)).filter((n): n is J => !!n && (n.money ?? 0) > 0) }));
  }, [d.bets, byT]);
  const tiles = useMemo(() => {
    if (!W) return [];
    const R1 = squarify(gs.map((g) => g.money), W, H), out: J[] = [];
    gs.forEach((g, gi) => { const b = R1[gi], R2 = squarify(g.ms.map((n) => n.money), b.w, b.h);
      g.ms.forEach((n, i) => { const r = R2[i], big = r.w >= 70 && r.h >= 54, sm = !big && r.w >= 38 && r.h >= 30, xs = !big && !sm && r.w >= 34 && r.h >= 16, fits = n.name.length * 7.6 <= r.w - 22;
        out.push({ k: n.t, g: g.id, c: g.c, fg: g.own ? T.ownfg : '#161616', x: b.x + r.x, y: b.y + r.y, w: r.w, h: r.h, nm: big && fits ? n.name : n.t, v: xs ? '' : p1(n.money), show: big || sm || xs,
          fs: big ? 13 : 9.5, lh: big ? 16 : 12.5, pd: big ? '9px 11px' : sm ? '4px' : xs ? '2px 4px' : 0, rd: Math.min(r.w, r.h) < 26 ? 5 : 8 }); }); });
    return out;
  }, [gs, W, H]);
  const real = gs.filter((g) => !g.own), realP = sum(real, (g) => g.money);
  const head = !real.length ? 'No two names move closely together.'
    : real.length === 1 ? `One group of names moves together and holds ${p1(realP)} of the money. It moves with ${real[0].ms[0]?.name}.`
    : `${real.length} groups of names move together and hold ${p1(realP)} of the money. The largest moves with ${real[0].ms[0]?.name}: ${p1(real[0].money)}.`;
  const co = names.filter(callsOnly).map((n) => n.name);
  const note = co.length ? `${andL(co)} ${co.length > 1 ? 'are' : 'is'} calls only, so ${co.length > 1 ? 'they have' : 'it has'} no tile. Click a bet to single it out.` : 'Click a bet to single it out.';
  const pick = (id: string) => setSel((s) => (s === id ? null : id));
  return (
    <section aria-label="Allocation" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><h2 style={h2}>Allocation</h2><span style={{ ...t15, color: T.mu, ...prose }}>A bigger tile is a bigger share. A colour is one bet: names that move together.</span></div>
      <div style={{ borderRadius: 24, background: T.card, boxShadow: T.ring, padding: narrow ? 20 : 28, display: 'flex', flexDirection: 'column', gap: 22 }}>
        <p style={{ margin: 0, fontSize: narrow ? 17 : 20, lineHeight: 1.28, fontWeight: 600, letterSpacing: '-.01em', textWrap: 'balance', ...prose } as CSSProperties}>{head}</p>
        <div ref={box} role="img" aria-label="Share of the book by name, coloured by bet" style={{ position: 'relative', height: H, margin: -1.5 }}>
          {tiles.map((t) => (
            <span key={t.k} onClick={() => pick(t.g)} style={{ position: 'absolute', left: t.x, top: t.y, width: t.w, height: t.h, boxSizing: 'border-box', padding: 1.5, cursor: 'pointer', opacity: sel && sel !== t.g ? 0.28 : 1 }}>
              <span style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', width: '100%', height: '100%', boxSizing: 'border-box', padding: t.pd, borderRadius: t.rd, background: t.c, color: t.fg, overflow: 'hidden' }}>
                {t.show && <span style={{ fontSize: t.fs, lineHeight: `${t.lh}px`, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.nm}</span>}
                {t.show && t.v && <span style={{ fontSize: t.fs, lineHeight: `${t.lh}px`, fontWeight: 500, opacity: 0.8, whiteSpace: 'nowrap' }}>{t.v}</span>}
              </span>
            </span>
          ))}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', borderTop: `1px solid ${T.hair}`, paddingTop: 8 }}>
          {gs.map((g) => (
            <button key={g.id} type="button" aria-pressed={sel === g.id} onClick={() => pick(g.id)}
              style={{ ...bare, boxSizing: 'border-box', display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr) auto' : '230px minmax(0,1fr) auto', gap: '6px 20px', alignItems: 'baseline', padding: 12, margin: '0 -12px', borderRadius: 12,
                background: sel === g.id ? T.trk : 'transparent', opacity: sel && sel !== g.id ? 0.5 : 1 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, ...t15, fontWeight: 600, whiteSpace: 'nowrap' }}><span aria-hidden="true" style={{ flex: 'none', width: 12, height: 12, borderRadius: 3, background: g.c }} />{g.own ? 'On their own' : `Moves with ${g.ms[0]?.name}`}</span>
              <span style={{ minWidth: 0, ...t15, color: T.ink2, textWrap: 'pretty', gridRow: narrow ? 2 : undefined, gridColumn: narrow ? '1 / 3' : undefined } as CSSProperties}>{(g.own ? g.ms : g.ms.slice(1)).map((n) => n.name).join(', ')}</span>
              <span style={{ textAlign: 'right', ...t15, fontWeight: 600, whiteSpace: 'nowrap', gridRow: narrow ? 1 : undefined, gridColumn: narrow ? 2 : undefined }}>{p1(g.money)}<span style={{ marginLeft: 8, fontSize: 13, fontWeight: 400, color: T.mu }}>was {p1(g.buy)}{narrow ? '' : ' at buy'}</span></span>
            </button>
          ))}
          <span style={{ paddingTop: 10, ...t13, ...prose }}>{note}</span>
        </div>
      </div>
    </section>
  );
}

/** Logo colours for the Every position cards (handoff 2026-12-18 §3: a pastel of the logo's main colour; a black or grey
 *  logo, or a name not listed, gives a neutral grey card). Add a ticker here when it joins the book. */
const BR: Record<string, string> = { NVDA: '#76B900', ADBE: '#EB1000', INTU: '#236CFF', CVS: '#CC0000', ACN: '#A100FF', PYPL: '#003087', OXY: '#D52B1E',
  AVGO: '#CC092F', CRM: '#00A1E0', GOOGL: '#4285F4', ANT: '#D97757', SNDK: '#ED1C24', CCJ: '#0066B3', BABA: '#FF6A00', FIS: '#5BAE3A', LULU: '#D31334',
  NFLX: '#E50914', NKE: '#444444', PEP: '#004B93', SPCX: '#3A3F4A', TLT: '#444444', UBER: '#3A3A3A', KO: '#F40009', SCHW: '#00A0DF' };
const ZONE: Record<string, string> = { ok: 'In range', low: 'Below range', high: 'Above range', co: 'Calls only', none: 'No shares' };

/** Every position (handoff 2026-12-18, the position card): one row of tall cards that scrolls sideways, best since bought
 *  first. A card is the logo's colour as a pastel; top: status, name and logo, four facts two by two; bottom, a stronger
 *  shade: the share delta as the largest thing, "of N shares" and its safe range in words. A delta outside its range is
 *  said in a deep shade of the card's own colour (a filled status pill and the number), never red. A click opens the
 *  position below and scrolls to it. */
function Every({ names, narrow, mask, onPick }: { names: J[]; narrow: boolean; mask: (s: string) => string; onPick: (t: string) => void }) {
  const sinceOf = (n: J) => (n.since ?? (callsOnly(n) ? n.callsSince : null) ?? 0) as number;
  const R = names.slice().sort((a, b) => sinceOf(b) - sinceOf(a)), up = R.filter((n) => sinceOf(n) >= 0).length;
  const isOut = (n: J) => n.delta?.zone === 'low' || n.delta?.zone === 'high', out = R.filter(isOut).length;
  // Nik, 18 Dec: a filter on the cards, All or Out of range; always shown, so the row never moves when a name comes back
  const [only, setOnly] = useState(false);
  const shown = only ? R.filter(isOut) : R;
  const chip = (on: boolean): CSSProperties => ({ ...bare, boxSizing: 'border-box', padding: '7px 14px', borderRadius: 999, fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', background: on ? T.ink : 'transparent', color: on ? T.card : T.ink });
  const todayUsd = (n: J) => (n.shares ? (n.shares * n.price * n.move) / (100 + n.move) : null);
  const lab: CSSProperties = { fontSize: 12, lineHeight: '16px', color: T.mu, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  const num: CSSProperties = { marginTop: 2, fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em', whiteSpace: 'nowrap' };
  const Fact = ({ l, v, c, s: sub }: { l: string; v: string; c?: string; s: string }) => (
    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}><span style={lab}>{l}</span><span style={{ ...num, color: c ?? T.ink }}>{v}</span><span style={lab}>{sub}</span></span>);
  return (
    <section aria-label="Every position" style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><h2 style={h2}>Every position</h2>
        <span style={{ flex: 1, ...t15, color: T.mu, ...prose }}>{R.length ? `${up} up, ${R.length - up} down${narrow ? '' : ' since bought · best first'} · ${out ? `${out} outside ${out === 1 ? 'its' : 'their'} delta range` : 'every delta in range'}` : ''}</span>
        <div role="group" aria-label="Show" style={{ display: 'inline-flex', padding: 3, borderRadius: 999, background: T.trk }}>
          <button type="button" aria-pressed={!only} onClick={() => setOnly(false)} style={chip(!only)}>All {R.length}</button>
          <button type="button" aria-pressed={only} onClick={() => setOnly(true)} style={chip(only)}>Out of range {out}</button>
        </div></div>
      {!shown.length && <span style={{ ...t15, color: T.mu, padding: '14px 0' }}>Every delta is in its range.</span>}
      <div style={{ display: shown.length ? 'flex' : 'none', gap: 12, overflowX: 'auto', scrollbarWidth: 'none', scrollSnapType: 'x proximity', padding: '1px 1px 6px', margin: '0 -1px' }}>
        {shown.map((n) => {
          const v = sinceOf(n), td = todayUsd(n), z = String(n.delta?.zone ?? (n.shares ? 'ok' : 'none')), bad = z === 'low' || z === 'high', has = (n.callsSold ?? 0) > 0, sh = n.shares ?? 0;
          const br = BR[n.t] ?? '#444444';
          const deep = 'color-mix(in srgb, var(--br) var(--sc-pdk), var(--sc-pdto))';
          return (
            <button key={n.t} type="button" onClick={() => onPick(n.t)}
              aria-label={`${n.name}${n.price > 0 ? `, ${px$(n.price)}` : ''}, ${ZONE[z]}, ${pc(v)} since bought, ${pc(n.move)} today, ${plural(n.callsSold ?? 0, 'call', 'calls')} sold, delta ${dS(n)}${rangeW(n) ? `, range ${rangeW(n)}` : ''}`}
              style={{ ...bare, ['--br' as string]: br, boxSizing: 'border-box', flex: 'none', width: narrow ? 284 : 300, scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', borderRadius: 28, overflow: 'hidden',
                background: 'color-mix(in srgb, var(--br) var(--sc-ptop), var(--sc-pbase))', boxShadow: T.ring } as CSSProperties}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '26px 26px 22px' }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <span style={{ alignSelf: 'flex-start', padding: bad ? '2px 8px' : '2px 0', borderRadius: 999, fontSize: 11, lineHeight: '14px', fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase',
                    background: bad ? deep : 'transparent', color: bad ? 'var(--sc-pillfg)' : T.mu }}>{ZONE[z]}</span>
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    {/* Nik, 18 Dec: the live share price beside the name, smaller and grey */}
                    <span style={{ minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 8 }}>
                      <span style={{ minWidth: 0, fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.name}</span>
                      {n.price > 0 && <span style={{ flex: 'none', fontSize: 15, lineHeight: '20px', fontWeight: 500, color: T.mu, whiteSpace: 'nowrap' }}>{px$(n.price)}</span>}
                    </span>
                    <Logo t={n.t} size={32} />
                  </span>
                </span>
                <span style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px 14px' }}>
                  <Fact l="Since bought" v={pc(v)} c={good(v)} s={sh ? mask(s$(n.sinceUsd ?? 0)) : 'no shares'} />
                  <Fact l="Today" v={pc(n.move)} c={good(n.move)} s={td != null ? mask(s$(td)) : 'no shares'} />
                  <Fact l="Calls sold" v={cm(n.callsSold ?? 0)} s={!has ? 'none yet' : !sh ? 'no shares under them' : `${((n.callsSold * 100) / sh).toFixed(1)}× its shares`} />
                  <Fact l="Calls worth now" v={has ? mask(kV(n.soldWorth ?? 0)) : 'None'} s={has ? `sold for ${mask(kV(n.soldIn ?? 0))}` : 'no calls open'} />
                </span>
              </span>
              <span style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', padding: '22px 26px 24px', background: 'color-mix(in srgb, var(--br) var(--sc-pbot), var(--sc-pbase))' }}>
                <span style={{ fontSize: 13, lineHeight: '18px', color: T.mu }}>Delta</span>
                <span style={{ fontSize: 60, lineHeight: '60px', fontWeight: 600, letterSpacing: '-.04em', color: bad ? deep : T.ink, whiteSpace: 'nowrap' }}>{dS(n)}</span>
                <span style={{ marginTop: 4, fontSize: 13, lineHeight: '18px', color: T.mu, whiteSpace: 'nowrap' }}>{sh ? `of ${cm(sh)} shares` : callsOnly(n) ? 'shares, from the calls' : 'shares, from the options'}</span>
                <span style={{ marginTop: 6, fontSize: 14, lineHeight: '20px', color: T.mu, whiteSpace: 'nowrap' }}>{sh ? 'Range' : 'No range:'} <span style={{ fontWeight: 600, color: T.ink }}>{sh ? rangeW(n) : 'no shares held'}</span></span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ── the page ── */
export function Collar({ d, narrow, mask }: { d: J; narrow: boolean; mask: (s: string) => string }) {
  const n = useNY(15_000);
  const names = (d.names ?? []) as J[], rules = d.rules ?? {};
  const [open, setOpen] = useState<string | null>(null);
  const [so, setSo] = useState<'mv' | 'size' | 'iv' | 'dl' | 'earn'>('mv');
  const [kbox, kw] = useWidth<HTMLDivElement>();
  useEffect(() => setOpen(null), [d.acct]);
  const onTog = (k: string) => setOpen((o) => (o === k ? null : k));

  // the title: day, time, account, positions; IBKR's last good check (red when more than 20 minutes old in the session)
  const st = d.state as string, live = st === 'open';
  const syncN = d.syncAt ? ny(new Date(d.syncAt)) : null;
  const syncL = syncN ? `${syncN.date === n.date ? '' : `${syncN.wd} `}${clock12(syncN)}` : '';
  const stale = !syncN || Date.now() - Date.parse(d.syncAt) > 20 * 60_000;
  const SY = !syncN ? { dot: T.red, t: 'IBKR not checked yet' }
    : live ? (stale ? { dot: T.red, t: `IBKR last checked ${syncL}` } : { dot: T.grn, t: `IBKR checked ${syncL}` })
    : { dot: T.mu, t: `Closed · IBKR checked ${syncL}` };
  const who = `${n.wd} ${MO[n.month - 1]} ${n.day} · ${clock12(n)} · ${d.label} · ${plural(d.positions ?? names.length, 'position', 'positions')}`;
  const sessToday = d.sess === n.date, todayW = sessToday ? 'Today' : WD[dOf(d.sess).getUTCDay()];
  const sinceW = sessToday ? 'today' : `on ${todayW.slice(0, 3)}`;
  const lastSess = `${WD[dOf(d.sess).getUTCDay()]} ${dm(d.sess)}, the last session`;
  const tdSub = live ? 'Live · against yesterday\'s close' : st === 'closed' ? 'Closed · moves at the close' : st === 'premarket' ? `Before the open · ${lastSess}` : st === 'holiday' ? `Market holiday · ${lastSess}` : `Weekend · ${lastSess}`;

  // the book: the account's card with the month day by day
  const bk = d.book ?? {}, dn = (bk.change ?? 0) < 0, mo = d.month ?? { bars: [] };
  const bars = (mo.bars ?? []) as { d: string; usd: number | null; pct: number | null }[];
  const mxU = Math.max(0.4, ...bars.map((b) => b.pct ?? 0)), mxD = Math.max(0.4, ...bars.map((b) => -(b.pct ?? 0))), HB = 104, base = (mxU / (mxU + mxD)) * HB;

  // The top cards (§4.2, 17 Dec): a story in three steps on one bar scale (the value of all shares = 100%), then Real bets.
  // 1 what is at risk with nothing in place, 2 what the puts take off, 3 what the calls pay back. Green is good news, red bad.
  // Left to lose = max loss (floored shares down to their put strike, put cost, bought calls' cost) + shares with no put
  // under them, which are exposed all the way down (Nik, 17 Dec: "use $449K, max loss plus no floor").
  const k = d.kpi ?? {}, ml = k.maxLoss ?? {}, pt = k.putCost ?? {}, ck = k.callsKept ?? {}, rb = k.bets ?? {}, m = d.metrics ?? {};
  const paidPct = pt.v > 0 ? Math.round((ck.v / pt.v) * 100) : null, putPL = (pt.worth ?? 0) - (pt.v ?? 0);
  const sv = m.delta?.shares ?? sum(names, (x) => x.value ?? 0), left = (ml.v ?? 0) + (m.noFloor ?? 0), cover = Math.max(0, sv - left), cin = ck.v ?? 0, carry = left - cin;
  const wd = (x: number) => `${Math.max(0, Math.min(100, sv > 0 ? (x / sv) * 100 : 0)).toFixed(2)}%`;
  type Card = { step?: string; l: string; td: number | null; tdBad: boolean; num?: boolean; big: [string, string][]; bar: [string, string, string, string, string] | null;
    X: { l: string; v: string; s: string; c: string }[] | null; res: string; rc: string; resS: string };
  const KP: Card[] = [
    { step: '1', l: 'No cover', td: null, tdBad: true, big: [['With only the shares', kV(sv)]], bar: ['100%', T.gray, '0%', 'transparent', 'transparent'], X: null,
      res: 'All of it is exposed.', rc: T.ink, resS: 'Every share, all the way down.' },
    { step: '2', l: 'Puts bought', td: pt.worthDay ?? (pt.worth ?? 0) - (pt.worthWas ?? pt.worth ?? 0), tdBad: false, big: [['Puts cover', kV(cover)], ['Left to lose', kV(left)]],
      bar: [wd(left), T.red, '0%', 'transparent', T.soft],
      X: [{ l: 'Paid', v: kV(pt.v ?? 0), s: '', c: T.mu }, { l: 'Worth now', v: kV(pt.worth ?? 0), s: pt.v ? pc((putPL / pt.v) * 100, 0) : '', c: good(putPL) }],
      res: `Puts cover ${sv > 0 ? Math.round((cover / sv) * 100) : 0}% of it.`, rc: T.ink, resS: putPL < 0 ? `Worth ${kV(-putPL)} less than they cost.` : `Worth ${kV(putPL)} more than they cost.` },
    // card 3's 'Sold for' is the calls still open (17 Dec), beside what they cost to buy back; 'Calls took in' is since the book began
    { step: '3', l: 'Calls sold', td: ck.worthDay ?? (ck.worth ?? 0) - (ck.worthWas ?? ck.worth ?? 0), tdBad: true, big: [['Calls took in', kV(cin)], ['Yours to carry', kV(Math.max(0, carry))]],
      bar: [wd(Math.max(0, carry)), T.red, wd(Math.max(0, Math.min(cin, left))), T.grn, T.soft],
      X: [{ l: 'Sold for', v: kV(ck.open ?? ck.v ?? 0), s: '', c: T.mu }, { l: 'Cost to buy back now', v: kV(ck.worth ?? 0), s: '', c: T.mu }],
      res: carry > 0 ? `${kV(carry)} is yours to carry.` : 'The calls took in more than is left to lose.', rc: T.ink,
      resS: `${paidPct == null ? 'No puts to pay for.' : `Calls paid for ${paidPct}% of the puts.`} ${kV(ml.gone ?? 0)} lost so far.` },
    { l: 'Real bets', td: (rb.v ?? 0) - (rb.was ?? rb.v ?? 0), tdBad: false, num: true, big: [['Now', rb.v == null ? 'None' : rb.v.toFixed(1)], ['Yesterday', rb.was == null ? 'None' : rb.was.toFixed(1)]], bar: null, X: null,
      res: rb.corr == null || rb.corrWas == null || A(rb.corr - rb.corrWas) < 0.005 ? 'Names are moving together as much as before.' : rb.corr > rb.corrWas ? 'Names are moving together a little more.' : 'Names are moving together a little less.', rc: T.ink,
      resS: rb.corr == null ? 'Not enough history yet.' : `Correlation ${rb.corr.toFixed(2)}, was ${(rb.corrWas ?? rb.corr).toFixed(2)}.` },
  ];

  // Today: up past its own line, down past it, then every other position in one table (lines: 2 normal days a name, 17 Dec)
  const sells = names.filter((x) => x.sell).sort((a, b) => (b.iv ?? 0) - (a.iv ?? 0) || b.move - a.move);
  const buys = names.filter((x) => x.buy && !x.sell).sort((a, b) => a.move - b.move);
  const rest = names.filter((x) => !x.sell && !x.buy).sort(so === 'size' ? (a, b) => (b.money ?? 0) - (a.money ?? 0) : so === 'iv' ? (a, b) => (b.iv ?? -1) - (a.iv ?? -1)
    : so === 'dl' ? (a, b) => (a.delta?.per ?? 9) - (b.delta?.per ?? 9)   // the lowest share of its own shares first
    : so === 'earn' ? (a, b) => (a.earnDays ?? 999) - (b.earnDays ?? 999) : (a, b) => b.move - a.move);
  const lines = ((rules.sell ?? []) as J[]).map((r) => r.line);
  const lineW = lines.length ? `${Math.min(...lines)}% to ${Math.max(...lines)}%` : '5% to 7%', nk = rules.k ?? 2;

  // Book metrics (§7)
  const cr = m.corr ?? {}, rat = m.callsRatio ?? { shares: 0, calls: 0 }, pcv = m.putCover ?? { puts: 0, shares: 0 }, bd = m.delta ?? { usd: 0, shares: 0, danger: [] };
  const ends = (m.floorEnds ?? []) as J[], endBy = new Map<string, string[]>();
  for (const e of ends) endBy.set(e.ex, [...(endBy.get(e.ex) ?? []), e.name]);
  const BM = [
    ['Max loss', 'Most the book can lose: shares down to their put strike, plus put cost, plus what the bought calls cost', kV(m.maxLoss ?? 0)],
    ['No floor', 'Value of shares with no put under them', kV(m.noFloor ?? 0)],
    ['Put cost', 'Puts held now, at cost', kV(m.putCost ?? 0)],
    ['Calls sold', 'Taken in on calls sold, less paid to buy back, since the book began', kV(m.callsKept ?? 0)],
    ['Puts paid for', 'Calls taken in against put cost, and against max loss', `${Math.round(m.covered?.putCost ?? 0)}% · ${Math.round(m.covered?.maxLoss ?? 0)}%`],
    ['10% drop', 'The book if every price fell 10% at once', kV(m.drop10 ?? 0)],
    ['Floor ends', 'Puts ending within 90 days', endBy.size ? [...endBy].map(([ex, ns]) => `${andL([...new Set(ns)])}, ${dmy(ex)}`).join('; ') : 'None'],
    ['Correlation', 'Average link · real bets at equal size · real bets by size', cr.avg == null ? 'None' : `${cr.avg.toFixed(2)} · ${cr.equal ?? 'None'} · ${cr.size ?? 'None'}`],
    ['Calls ratio', 'Calls sold per 100 shares, across the book', `${rat.calls} on ${cm(rat.shares)} shares${rat.shares ? ` (${((rat.calls * 100) / rat.shares).toFixed(1)})` : ''}`],
    ['Delta', 'What the book moves like after its puts and calls, in shares\' worth',
      `${kV(bd.usd ?? 0)} of ${kV(bd.shares ?? 0)} of shares${bd.shares ? ` (${Math.round(((bd.usd ?? 0) / bd.shares) * 100)}%)` : ''}${(bd.low ?? bd.danger ?? []).length ? ` · ${(bd.low ?? bd.danger ?? []).length} below range` : ''}${(bd.high ?? []).length ? ` · ${(bd.high ?? []).length} above range` : ''}${(bd.neg ?? []).length ? ` · ${(bd.neg ?? []).length} negative` : ''}`],
    ['Put cover', 'Puts held against shares, across the book', `${pcv.puts} puts on ${cm(pcv.shares)} shares${pcv.shares ? ` (${Math.round(((pcv.puts * 100) / pcv.shares) * 100)}%)` : ''}`],
  ];

  const X = narrow ? '16px' : 'max(48px, calc((100% - 1440px) / 2 + 48px))';
  const pad = narrow ? 20 : 28;
  const tone: Record<string, string> = { grn: T.grn, amb: T.amb, red: T.red, mu: T.mu };
  const groupHead = (t: string, s: string, dot: string | null, right?: ReactNode) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px 16px', flexWrap: 'wrap' }}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9, fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>{dot && <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '50%', background: dot }} />}{t}</span>
      <span style={{ flex: 1, minWidth: narrow ? '100%' : 120, ...t15, color: T.mu, ...prose }}>{s}</span>
      {right}
    </div>
  );
  const big = { narrow, mask, rules, today: todayW };
  // a card in Every position opens its position below and scrolls to it
  const pick = (t: string) => {
    if (rest.some((x) => x.t === t)) setOpen(t);
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`sc-pos-${t}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })));
  };
  return (
    <div style={{ background: T.page, color: T.ink, minHeight: '100vh', paddingTop: 64, fontVariantNumeric: 'tabular-nums' }}>
      <style>{'.sc-row{background:transparent}.sc-row:hover{background:var(--sc-hi)}.sc-card:hover{box-shadow:inset 0 0 0 1px var(--sc-hair2)!important}'}</style>
      <div style={{ boxSizing: 'border-box', padding: narrow ? '40px 16px 96px' : `40px ${X} 112px`, display: 'flex', flexDirection: 'column', gap: 44 }}>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* the title is Positions' title (Nik, 16 Dec): 42/48 bold, the grey line beside it on the same baseline, 104px down */}
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px 24px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '12px 14px' }}>
              <h1 style={{ margin: 0, fontSize: 42, lineHeight: '48px', fontWeight: 700, letterSpacing: '-.03em' }}>Sundial</h1>
              <span style={{ fontSize: 15, color: T.mu }}>{who}</span>
            </div>
            <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '18px', fontWeight: 500, color: T.mu }}><Dot c={SY.dot} />{SY.t}</span>
          </div>
          <section aria-label="Sundial's read of today" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: pad, borderRadius: 28, background: T.card, boxShadow: T.ring }}>
            <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, color: T.mu }}>Sundial's read</span>
            <p style={{ margin: 0, maxWidth: 1040, fontSize: narrow ? 20 : 24, lineHeight: 1.28, fontWeight: 600, letterSpacing: '-.015em', textWrap: 'pretty', ...prose } as CSSProperties}>{d.said}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 28px', paddingTop: 4 }}>
              {((d.facts ?? []) as J[]).map((f) => (
                <span key={f.l} style={{ display: 'flex', gap: 8, ...t15, color: T.mu, ...prose }}><span aria-hidden="true" style={{ flex: 'none', width: 6, height: 6, marginTop: 7, borderRadius: '50%', background: tone[f.tone] ?? T.mu }} /><span>{f.l} <span style={{ fontWeight: 600, color: T.ink }}>{f.v}</span></span></span>
              ))}
            </div>
          </section>
        </div>

        <section aria-label="The book" style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr)' : 'minmax(0,1fr) minmax(0,1.5fr)', gap: 12, alignItems: 'stretch' }}>
          <div style={{ boxSizing: 'border-box', minWidth: 0, borderRadius: 28, background: dn ? T.bkD : T.bkU, padding: pad, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 22 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16 }}>
              <span style={{ ...t15, fontWeight: 600 }}>{d.label}</span>
              <span style={{ fontSize: 13, lineHeight: '18px', color: T.mu }}>{mo.label}{mo.pct != null && <span style={{ marginLeft: 8, fontSize: 15, fontWeight: 600, color: (mo.usd ?? 0) < 0 ? T.redT : T.grnT }}>{`${pc(mo.pct)} · ${mask(s$(mo.usd ?? 0))}`}</span>}</span>
            </div>
            <div role="img" aria-label={`${mo.label} so far, day by day: ${bars.map((b) => (b.pct == null ? 'no report yet' : pc(b.pct))).join(', ')}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ position: 'relative', display: 'flex', gap: 5, height: HB }}>
                <span style={{ position: 'absolute', left: 0, right: 0, top: base, height: 1, background: T.hair2 }} />
                {bars.map((b, i) => { const x = b.pct ?? 0, h = Math.max(2, (A(x) / (mxU + mxD)) * HB), last = i === bars.length - 1 && b.d === d.sess;
                  return <span key={b.d} style={{ position: 'relative', flex: 1 }}>{b.pct != null && <span style={{ position: 'absolute', left: 0, right: 0, top: x >= 0 ? base - h : base, height: h, borderRadius: 2, background: last ? (x < 0 ? T.red : T.grn) : T.old }} />}</span>; })}
              </div>
              <div aria-hidden="true" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, lineHeight: '16px', color: T.mu }}><span>{bars.length ? dm(bars[0].d) : ''}</span><span>Each bar is one day</span><span>{todayW}</span></div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: narrow ? 40 : 56, lineHeight: 1.05, fontWeight: 700, letterSpacing: '-.035em' }}>{mask(`$${cm(bk.value ?? 0)}`)}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 17, lineHeight: '22px', fontWeight: 600, color: dn ? T.redT : T.grnT, flexWrap: 'wrap' }}>
                <Tri d={bk.change ?? 0} s={6} />{`${sgn(bk.change ?? 0)}${mask(`$${cm(A(bk.change ?? 0))}`)}${bk.pct == null ? '' : ` (${pc(bk.pct)})`}`}<span style={{ fontWeight: 400, color: T.mu }}>{sinceW}</span>
              </span>
            </div>
          </div>
          <div ref={kbox} style={{ display: 'grid', gridTemplateColumns: kw && kw < 560 ? 'minmax(0,1fr)' : 'repeat(2,minmax(0,1fr))', gap: 12 }}>
            {KP.map((x) => (
              <div key={x.l} style={{ boxSizing: 'border-box', minWidth: 0, borderRadius: 24, background: T.card, boxShadow: T.ring, padding: narrow ? '18px 20px' : '22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 8, ...t15, fontWeight: 600, whiteSpace: 'nowrap' }}>{x.step && <span style={{ fontSize: 12, fontWeight: 600, color: T.mu }}>{x.step}</span>}{x.l}</span>
                  {x.td != null && <span style={{ fontSize: 13, lineHeight: '18px', color: T.mu }}>{sinceW}<span style={{ marginLeft: 6, fontWeight: 600, color: good(x.td, x.tdBad) }}>{x.num ? `${sgn(x.td)}${A(x.td).toFixed(1)}` : mask(s$(x.td))}</span></span>}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: narrow ? 10 : 16 }}>
                  {x.big.map(([l, v]) => (
                    <div key={l} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 2, minWidth: 0 }}>
                      <span style={{ fontSize: 13, lineHeight: '18px', color: T.mu, ...prose }}>{l}</span>
                      <span style={{ fontSize: narrow ? 22 : 28, lineHeight: narrow ? '28px' : '34px', fontWeight: 700, letterSpacing: '-.02em' }}>{x.num ? v : mask(v)}</span>
                    </div>
                  ))}
                </div>
                {x.bar && <div aria-hidden="true" style={{ display: 'flex', height: 10, borderRadius: 5, overflow: 'hidden', background: T.trk }}><div style={{ width: x.bar[0], background: x.bar[1] }} /><div style={{ width: x.bar[2], background: x.bar[3] }} /><div style={{ flex: 1, background: x.bar[4] }} /></div>}
                {x.X && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 16 }}>
                    {x.X.map((y) => (
                      <div key={y.l} style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                        <span style={{ fontSize: 13, lineHeight: '18px', color: T.mu, ...prose }}>{y.l}</span>
                        <span style={{ fontSize: 17, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.01em', whiteSpace: 'nowrap' }}>{mask(y.v)}{y.s && <span style={{ marginLeft: 7, fontSize: 13, fontWeight: 500, color: y.c }}>{y.s}</span>}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '2px 8px', flexWrap: 'wrap', paddingTop: 12, marginTop: 'auto', borderTop: `1px solid ${T.hair}`, ...t15, ...prose }}>
                  <span style={{ fontWeight: 600, color: x.rc }}>{mask(x.res)}</span><span style={{ color: T.mu }}>{mask(x.resS)}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <Every names={names} narrow={narrow} mask={mask} onPick={pick} />

        <section aria-label="Today" style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><h2 style={h2}>Today</h2><span style={{ flex: 1, ...t15, color: T.mu }}>{tdSub}</span></div>
          {sells.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {groupHead('Up enough to sell calls', `Up ${nk} of its normal days or more. Each name has its own line, ${lineW} today. Highest volatility first.`, T.grn)}
              {sells.map((x) => <BigCard key={x.t} n={x} kind="sell" {...big} />)}
            </div>
          )}
          {buys.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {groupHead(rules.buy != null ? `Down ${rules.buy}% or more` : `Down ${nk} normal days or more`, 'A chance to buy, if the fundamentals hold.', T.red)}
              {buys.map((x) => <BigCard key={x.t} n={x} kind="buy" {...big} />)}
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {groupHead(sells.length || buys.length ? `The other ${rest.length} positions` : `All ${rest.length} positions`, 'Click a row to open the position.', null,
              <div role="group" aria-label="Sort" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, color: T.mu }}>Sort
                <div style={{ display: 'inline-flex', padding: 3, borderRadius: 999, background: T.trk }}>
                  {([['mv', 'Today'], ['size', 'Size'], ['iv', 'IV'], ['dl', 'Delta'], ['earn', 'Earnings']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={so === v} onClick={() => setSo(v)} style={{ ...bare, boxSizing: 'border-box', padding: '7px 14px', borderRadius: 999, fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', background: so === v ? T.ink : 'transparent', color: so === v ? T.card : T.ink }}>{l}</button>
                  ))}
                </div>
              </div>)}
            {!rest.length && <span style={{ ...t15, color: T.mu, padding: '14px 0' }}>No other positions.</span>}
            {rest.length > 0 && (
              <div style={{ overflowX: narrow ? 'visible' : 'auto', scrollbarWidth: 'none', borderRadius: 24 }}>
                <div style={{ minWidth: narrow ? 0 : 990, borderRadius: 24, background: T.card, boxShadow: T.ring, overflow: 'hidden' }}>
                  {!narrow && <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: TC, gap: 16, alignItems: 'center', padding: '12px 24px', fontSize: 13, lineHeight: '18px', fontWeight: 500, color: T.mu, borderBottom: `1px solid ${T.hair}` }}>
                    <span>Name</span><span style={{ textAlign: 'right' }}>Today</span><span style={{ textAlign: 'right' }}>Since bought</span>
                    <span style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', margin: '0 4px' }}><span>Floor</span><span style={{ position: 'absolute', left: '38.7%', transform: 'translateX(-50%)' }}>Now</span><span>Call strikes</span></span>
                    <span>Calls sold</span><span>Puts</span><span>Delta</span><span>IV</span><span>Earnings</span><span />
                  </div>}
                  {rest.map((x, i) => <Row key={x.t} n={x} open={open === x.t} onTog={onTog} last={i === rest.length - 1} {...big} />)}
                </div>
              </div>
            )}
          </div>
        </section>

        <Allocation d={d} narrow={narrow} />

        <section aria-label="Book metrics" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><h2 style={h2}>Book metrics</h2><span style={{ ...t15, color: T.mu }}>The whole book, in plain words</span></div>
          <div style={{ borderRadius: 24, background: T.card, boxShadow: T.ring, padding: narrow ? '4px 20px' : '8px 28px', display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr)' : 'repeat(2,minmax(0,1fr))', columnGap: 56 }}>
            {BM.map(([l, s, v]) => (
              <div key={l} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 20, padding: '14px 0', borderBottom: `1px solid ${T.hair}` }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span style={{ ...t15, fontWeight: 600 }}>{l}</span>
                  <span style={{ ...t13, ...prose, textWrap: 'pretty' } as CSSProperties}>{s}</span>
                </span>
                <span style={{ flex: 'none', maxWidth: '46%', textAlign: 'right', ...t15, fontWeight: 600, textWrap: 'balance' } as CSSProperties}>{mask(v)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
