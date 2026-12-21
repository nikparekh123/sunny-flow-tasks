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
// 18 Dec final (handoff-2026-12-18-sundial, replaces both earlier ones): the top is Puts bought, Calls sold and Real bets
// with its groups; the Today section and the table are gone; Every position has five chips (one an IV view) and its cards
// carry the day's signals; a tap opens the position under the row in the card's own colours (price line as the hero, four
// columns, a foot of seven facts); Calls protect per position and for the book (open calls only, at their buy-back cost
// now). Nik's four answers the same day: short but inside the safe range is "Short", not danger; Calls protect stops at 100%; the signals keep each
// stock's own line (2 normal days); the live price stays beside the name.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { leanSave, type J } from '../lib/data';
import { clock12, ny, useNY } from '../lib/clock';
import { Disc } from '../income/ui';
import { SVG_LOGOS } from './logos';

const T = {
  page: 'var(--sc-page)', card: 'var(--sc-card)', ink: 'var(--sc-ink)', ink2: 'var(--sc-ink2)', mu: 'var(--sc-mu)', hair: 'var(--sc-hair)', hair2: 'var(--sc-hair2)',
  trk: 'var(--sc-trk)', ring: 'var(--sc-ring)', grn: 'var(--sc-grn)', red: 'var(--sc-red)', grnT: 'var(--sc-grnT)', redT: 'var(--sc-redT)', bkU: 'var(--sc-bkU)', bkD: 'var(--sc-bkD)',
  amb: 'var(--sc-amb)', band: 'var(--sc-band)', mini: 'var(--sc-mini)', hi: 'var(--sc-hi)', own: 'var(--sc-own)', ownfg: 'var(--sc-ownfg)', old: 'var(--sc-old)', g1: 'var(--sc-g1)',
  soft: 'var(--sc-soft)', gray: 'var(--sc-gray)',
};
// one flat colour per bet (§6), in this order; names that move with nothing else are grey
const BETC = ['#9B8AE6', '#E0703A', '#62B58F', '#A8508F', '#7FB6E8', '#D98C84', '#B7C255', '#E3B341'];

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
const Logo = ({ t, size }: { t: string; size: number }) => (SVG_LOGOS.has(t)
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
interface Mark { v: number; row: 't' | 'b'; l1: string; l2: string; now?: boolean; own?: 'b' | 's' | 'avg'; lv?: number; fix?: 'c'; xp?: number; al?: string; k?: number; a1?: string; a2?: string; s1?: string }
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
/** Share delta (§5.5): how many shares the whole position moves like, never a decimal, always signed (Nik, 18 Dec: plus or
 *  minus, and 'low' after the number when it is heading to negative). Danger (low or negative) is red. */
const dS = (n: J) => { const v = n.delta?.shares ?? 0; return v > 0 ? `+${cm(v)}` : v < 0 ? `−${cm(A(v))}` : '0'; };
const rangeW = (n: J) => (n.delta?.lo == null ? '' : `${n.delta.lo < 0 ? '−' : ''}${cm(A(n.delta.lo))} to ${cm(n.delta.hi)}`);
/** Where a position's delta stands against its own safe range (server SAFE, 18 Dec). Nik, 18 Dec: short but still inside
 *  the range says "Short" and is NOT danger; danger is under the low end only ('low'). Above range shows on the cards. */
type Z = 'ok' | 'low' | 'high' | 'short' | 'co' | 'none';
const zoneOf = (n: J): Z => { const z = (n.delta?.zone ?? (n.shares ? 'ok' : 'none')) as Z; return z === 'ok' && n.delta?.short ? 'short' : z; };
const ZONE: Record<Z, string> = { ok: 'In range', low: 'Below range', high: 'Above range', short: 'Short', co: 'Calls only', none: 'No shares' };
const outR = (z: Z) => z === 'low' || z === 'high';
const callout = (z: Z) => z === 'low' || z === 'high' || z === 'short';
/** Calls protect (§7, Nik 18 Dec): the calls still open, at what they would cost to buy back now (the server's
 *  `soldWorth`, what is kept if the stock falls and they go to nothing), against the value of the shares, ignoring the
 *  puts. Closed calls do not count (Nik: "use only current open calls"). Stops at 100%. */
const protW = (n: J) => {
  if (callsOnly(n) || !n.shares || !(n.price > 0)) return { v: 'None', card: '', foot: 'no shares held', zero: true };
  const w = Math.max(0, (n.soldWorth ?? 0) as number), p = Math.min(100, (w / (n.shares * n.price)) * 100), to = px$(n.price * (1 - p / 100));
  return { v: `${p.toFixed(1)}%`, zero: p === 0, card: p > 0 ? `to ${to}` : '', foot: p > 0 ? `a drop to ${to}` : 'no calls open' };
};
/** Nearest call (Nik, 21 Dec): how far the price is from the lowest call sold. Calls sold at strikes within 20% of the
 *  price must be covered by shares (100 a call) and calls bought; if they are, "Covered", if none are that close, "Safe",
 *  else "Need to act" and the shares to add. Calls bought count whatever their strike or expiry (kept simple). */
const NEAR = 0.2;
const nearW = (n: J) => {
  const calls = legsOf(n, 'callLegs'), S = n.price as number;
  if (!calls.length || !(S > 0)) return null;
  const k = Math.min(...calls.map((c) => c.K)), atK = calls.filter((c) => c.K === k);
  const ex = atK.map((c) => c.ex).sort()[0], q = atK.reduce((s, c) => s + c.q, 0);
  const close = calls.filter((c) => c.K <= S * (1 + NEAR)).reduce((s, c) => s + c.q, 0);
  const sh = (n.shares ?? 0) as number, bq = legsOf(n, 'boughtLegs').reduce((s, b) => s + b.q, 0);
  const add = Math.max(0, Math.ceil(close * 100 - sh - bq * 100 - 1e-6));
  const days = Math.max(0, Math.round((Date.parse(ex + 'T12:00:00Z') - Date.parse(ny().date + 'T12:00:00Z')) / 864e5));
  const st = close === 0 ? 'Safe' : add === 0 ? 'Covered' : 'Need to act', by = bq ? 'shares and calls bought' : 'shares';
  const say = close === 0 ? `No call sold is within ${NEAR * 100}% of the price.`
    : add === 0 ? `The ${plural(close, 'call', 'calls')} within ${NEAR * 100}% ${close === 1 ? 'is' : 'are'} covered by your ${by}.`
    : `Add ${cm(add)} shares: ${plural(close, 'call', 'calls')} within ${NEAR * 100}%, your ${by} cover ${cm(Math.floor(sh / 100) + bq)}.`;
  return { away: pc((k / S - 1) * 100, 0), k, q, all: calls.reduce((s, c) => s + c.q, 0), ex, days, close, cover: Math.floor(sh / 100) + bq, bq, add, st, act: add > 0, say };
};
type Near = NonNullable<ReturnType<typeof nearW>>;

/** The ⓘ beside Calls sold (Nik, 21 Dec), in the old Sundial book list's look (Queue.tsx: the ⓘ beside "Safe to", its
 *  pop-up card): hover or keyboard focus shows the nearest call sold; a click pins it. The pop-up goes to the page body so
 *  the card's rounded clip and the scrolling row cannot cut it; it closes on any scroll. Deep shade when it needs you. */
function NearInfo({ n, nr, tone }: { n: J; nr: Near; tone: string }) {
  const ref = useRef<HTMLSpanElement>(null), pop = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<{ l: number; t?: number; b?: number; ff: string } | null>(null);
  const [pin, setPin] = useState(false);
  const open = () => {
    const el = ref.current, r = el?.getBoundingClientRect(); if (!el || !r) return;
    // the page body is not in the app's font: carry the card's font over to the pop-up
    const W = 288, l = Math.min(Math.max(12, r.left + r.width / 2 - W / 2), window.innerWidth - W - 12), ff = getComputedStyle(el).fontFamily;
    setAt(window.innerHeight - r.bottom > 300 ? { l, t: r.bottom + 8, ff } : { l, b: window.innerHeight - r.top + 8, ff });
  };
  const shut = () => { setAt(null); setPin(false); };
  useEffect(() => {
    if (!at) return;
    const away = (e: Event) => { const x = e.target as Node; if (!ref.current?.contains(x) && !pop.current?.contains(x)) shut(); };
    window.addEventListener('scroll', shut, true); window.addEventListener('resize', shut); document.addEventListener('mousedown', away);
    return () => { window.removeEventListener('scroll', shut, true); window.removeEventListener('resize', shut); document.removeEventListener('mousedown', away); };
  }, [at]);
  const row = (l: string, v: string, c?: string) => (
    <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13, lineHeight: '18px' }}><span style={{ color: SOFT }}>{l}</span><span style={{ fontWeight: 600, color: c ?? T.ink, whiteSpace: 'nowrap' }}>{v}</span></span>);
  const exW = `${dm(nr.ex)} ${dOf(nr.ex).getUTCFullYear()}`;
  return (
    <span ref={ref} aria-hidden="true" onMouseEnter={() => { if (!pin) open(); }} onMouseLeave={() => { if (!pin) setAt(null); }}
      onClick={(e) => { e.stopPropagation(); if (pin) shut(); else { open(); setPin(true); } }}
      style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, margin: '-3px 0 -3px 2px', borderRadius: '50%', color: tone, cursor: 'default', verticalAlign: 'middle' }}>
      <svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.4 }} /><path d="M7 6.3v3.6" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }} /><circle cx="7" cy="4.2" r=".9" style={{ fill: 'currentColor' }} /></svg>
      {at && createPortal(
        <div ref={pop} role="tooltip" onClick={(e) => e.stopPropagation()} onMouseLeave={() => { if (!pin) setAt(null); }}
          style={{ ['--br' as string]: BR[n.t] ?? '#444444', position: 'fixed', left: at.l, top: at.t, bottom: at.b, zIndex: 60, boxSizing: 'border-box', width: 288, borderRadius: 18,
            // Nik, 21 Dec: the card's own colour, its bottom shade taken darker so it does not blend into the card behind
            background: `color-mix(in srgb, ${PBOT} var(--sc-popk), var(--sc-popto))`, boxShadow: `0 0 0 1px color-mix(in srgb, ${SOFT} 30%, transparent), 0 18px 44px rgba(0, 0, 0, .32)`, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10, textAlign: 'left', whiteSpace: 'normal', fontFamily: at.ff, fontVariantNumeric: 'tabular-nums' }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 15, lineHeight: '20px', fontWeight: 600, color: T.ink }}><span>Nearest call · {n.name}</span><span>{nr.st}</span></span>
            <span style={{ fontSize: 13, lineHeight: '18px', color: SOFT }}>{kS(nr.k)} · {nr.q < nr.all ? `${cm(nr.q)} of ${plural(nr.all, 'call', 'calls')}` : plural(nr.q, 'call', 'calls')} · {exW}</span>
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 8, borderTop: `1px solid color-mix(in srgb, ${SOFT} 25%, transparent)` }}>
            {row('Away', nr.away)}
            {row('Days left', nr.days === 0 ? 'Expires today' : cm(nr.days))}
            {row(`Calls within ${NEAR * 100}%`, nr.close ? cm(nr.close) : 'None')}
            {row(nr.bq ? 'Shares and calls bought cover' : 'Shares cover', plural(nr.cover, 'call', 'calls'))}
          </span>
          <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: nr.act ? 600 : 400, color: nr.act ? T.ink : SOFT, textWrap: 'pretty' } as CSSProperties}>{nr.say}</span>
        </div>, document.body)}
    </span>
  );
}
/** A card's colours come from its logo (§5.5), through --br set on the card: the pastel top, the stronger bottom, the soft
 *  shade for every label and note (no grey on a card), the deep shade for a delta out of its range. Mixes in theme.css. */
const PTOP = 'color-mix(in srgb, var(--br) var(--sc-ptop), var(--sc-pbase))';
const PBOT = 'color-mix(in srgb, var(--br) var(--sc-pbot), var(--sc-pbase))';
const SOFT = 'color-mix(in srgb, var(--br) var(--sc-psk), var(--sc-psto))';
const DEEP = 'color-mix(in srgb, var(--br) var(--sc-pdk), var(--sc-pdto))';

function pmap(n: J) {
  const puts = byK(legsOf(n, 'putLegs')), calls = byK(legsOf(n, 'callLegs')), bought = byK(legsOf(n, 'boughtLegs')), S = n.price as number, co = callsOnly(n);
  const mk: Mark[] = [];
  // Bought or sold in words on every option (Nik, 21 Dec: "hard to see what is sold and what is bought"), and the dot
  // says it too: filled = yours (bought), a ring = sold. The average cost is a tick, neither.
  const q$ = (q: number, w: string) => `${cm(q)} ${w}${q === 1 ? '' : 's'}`;
  for (const p of puts) mk.push({ v: p.K, row: 'b', own: 'b', l1: `Bought ${q$(p.q, 'put')} at ${kS(p.K)}`, l2: p.K < S ? `Floor · ${Math.round((1 - p.K / S) * 100)}% below now` : `Floor · now is ${Math.round((1 - S / p.K) * 100)}% under it` });
  if (co || n.shares === 0) for (const b of bought) mk.push({ v: b.K, row: 'b', own: 'b', l1: `Bought ${q$(b.q, 'call')} at ${kS(b.K)}`, l2: my(b.ex) });
  else {
    if (n.avgCost) mk.push({ v: n.avgCost, row: 'b', own: 'avg', l1: `${px$(n.avgCost)} avg cost`, l2: `You are ${pc(n.since ?? 0)}` });
    for (const b of bought) mk.push({ v: b.K, row: 'b', own: 'b', l1: `Bought ${q$(b.q, 'call')} at ${kS(b.K)}`, l2: my(b.ex) });
  }
  // Every call strike gets the full label (Nik, 18 Dec: SpaceX's three strikes showed only "$150 × 10" while Anthropic's one
  // showed "+69% away · Jan 2028"); place() falls back to the short s1 only where the full one would collide. Past six
  // strikes the dots go unlabelled. a1/a2: the full words for the phone's ladder, where every strike gets its own row.
  calls.forEach((k, i) => mk.push({ v: k.K, row: 't' as const, own: 's', l1: i > 5 ? '' : `Sold ${q$(k.q, 'call')} at ${kS(k.K)}`, l2: i > 5 ? '' : `${pc((k.K / S - 1) * 100, 0)} away · ${my(k.ex)}`,
    s1: `Sold ${cm(k.q)} at ${kS(k.K)}`, a1: `Sold ${q$(k.q, 'call')} at ${kS(k.K)}`, a2: `${pc((k.K / S - 1) * 100, 0)} · ${my(k.ex)}` }));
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

/** The lean picked for a name (21 Dec): Less, Normal or More, written next to Range on the card (Nik). */
const LEANW: Record<string, string> = { less: 'Less', normal: 'Normal', more: 'More' };
const leanOf = (n: J): string => { const v = n.delta?.lean; return v === 'less' || v === 'more' ? v : 'normal'; };
/** The price line's labels (18 Dec final, §8: the hero of an opened position). Labels sit in 44px slots above the axis
 *  (now and the call strikes) and below it (puts, average cost, calls bought). Now is a 40px price over "Now", so it holds
 *  the first two top slots under its own width. A label keeps the handoff's side when it is clear, else tries the other
 *  sides, then the next slot out; a call's full label tries the first three slots, then its short one ("$150 × 10") the
 *  first four, then the full one goes as far out as it must. Spans are the text itself, kept 10px apart. */
const SLOT = 44;
function place(mk: Mark[], W: number) {
  const out = mk.map((m) => ({ ...m }));
  if (!W) return { mk: out, kt: 0, nb: 1 };
  const lvls: Record<'t' | 'b', [number, number][][]> = { t: [], b: [] };
  const fit = (m: Mark, to: number) => {
    const x = (m.xp! / 100) * W, w = Math.max(tw(m.l1, m.now ? '600 40px' : '600 17px'), tw(m.l2, '400 13px'));
    const span = (al: string): [number, number] => (al === 'l' ? [x + 7, x + 7 + w] : al === 'r' ? [x - 7 - w, x - 7] : [x - w / 2, x + w / 2]);
    const sides = [m.al!, ...['c', 'l', 'r'].filter((q) => q !== m.al)].filter((q) => { const [a0, a1] = span(q); return a0 >= -4 && a1 <= W + 4; });
    if (!sides.length) sides.push(m.al!);
    for (let k = 0; k < to; k++) {
      const take = m.now ? [k, k + 1] : [k];
      for (const al of sides) {
        const [a0, a1] = span(al);
        if (take.every((kk) => (lvls[m.row][kk] ?? []).every(([b0, b1]) => a1 + 10 <= b0 || a0 >= b1 + 10))) {
          for (const kk of take) (lvls[m.row][kk] ??= []).push([a0, a1]);
          m.al = al; m.k = k;
          return true;
        }
      }
    }
    return false;
  };
  for (const m of out.filter((q) => q.l1).sort((u, w) => (u.now ? -1 : w.now ? 1 : u.xp! - w.xp!))) {
    if (m.now) { fit(m, 1); continue; }
    if (fit(m, 3)) continue;
    if (m.s1) { const l1 = m.l1, l2 = m.l2; m.l1 = m.s1; m.l2 = ''; if (fit(m, 4)) continue; m.l1 = l1; m.l2 = l2; }
    fit(m, 16);
  }
  return { mk: out, kt: Math.max(0, ...out.filter((m) => m.row === 't' && m.l1 && !m.now).map((m) => m.k ?? 0)),
    nb: Math.max(1, ...out.filter((m) => m.row === 'b' && m.l1).map((m) => (m.k ?? 0) + 1)) };
}

/** A level's dot (21 Dec): now is the day's colour with a halo; an option you bought is filled, one you sold is a ring;
 *  the average cost is a short tick (neither bought nor sold). */
function dotStyle(m: Mark, d: number, nc: string, halo: number): CSSProperties {
  if (m.now) return { width: d, height: d, borderRadius: '50%', background: nc, boxShadow: `0 0 0 ${halo}px color-mix(in srgb, ${nc} 20%, transparent)` };
  if (m.own === 'avg') return { width: 2, height: d + 2, borderRadius: 1, background: T.ink2 };
  return m.own === 's' ? { width: d, height: d, borderRadius: '50%', background: T.card, boxShadow: `inset 0 0 0 2px ${T.ink}` } : { width: d, height: d, borderRadius: '50%', background: T.ink };
}
/** The price line (§8): log scale, a 2px axis, a 4px band from the put to the first call, now as an 18px dot with its
 *  price at 40px, a filled dot at each option bought, a ring at each call sold, a tick at the average cost. 186px tall with one slot each way. */
function PosLine({ n }: { n: J }) {
  const P = useMemo(() => pmap(n), [n]);
  const [box, W] = useWidth<HTMLDivElement>();
  const L = useMemo(() => place(P.mk, W), [P, W]);
  const nc = n.move < 0 ? T.red : n.move > 0 ? T.grn : T.ink;
  const ax = Math.max(107, 81 + L.kt * SLOT);
  return (
    <div ref={box} role="img" aria-label={P.al} style={{ position: 'relative', height: ax + 35 + L.nb * SLOT, margin: '6px 8px 10px' }}>
      <span style={{ position: 'absolute', left: 0, right: 0, top: ax, height: 2, borderRadius: 1, background: 'var(--sc-pax)' }} />
      <span style={{ position: 'absolute', left: `${P.bx}%`, width: `${P.bw}%`, top: ax - 1, height: 4, borderRadius: 4, background: T.band }} />
      {L.mk.map((m, i) => {
        const tx = m.al === 'l' ? '0' : m.al === 'r' ? '-100%' : '-50%', ai = m.al === 'l' ? 'flex-start' : m.al === 'r' ? 'flex-end' : 'center';
        const ly = m.row === 't' ? (m.now ? ax - 93 : ax - (m.l2 ? 67 : 49) - (m.k ?? 0) * SLOT) : ax + 23 + (m.k ?? 0) * SLOT, dd = m.now ? 18 : 12;
        return (
          <span key={i}>
            <span style={{ position: 'absolute', left: `${m.xp}%`, top: ax + 1 - (m.own === 'avg' ? dd + 2 : dd) / 2, marginLeft: -(m.own === 'avg' ? 2 : dd) / 2, boxSizing: 'border-box', ...dotStyle(m, dd, nc, 7) }} />
            {m.l1 && (
              <span style={{ position: 'absolute', left: `${m.xp}%`, top: ly, transform: `translateX(${tx})`, padding: '0 7px', display: 'flex', flexDirection: 'column', alignItems: ai, whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: m.now ? 40 : 17, lineHeight: m.now ? '44px' : '24px', fontWeight: 600, letterSpacing: '-.02em' }}>{m.l1}</span>
                {m.l2 && <span style={{ fontSize: 13, lineHeight: '18px', color: SOFT, ...prose }}>{m.l2}</span>}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

/** The phone's price line (§12): the same levels as a ladder, highest price on top, 42px rows, so nothing can collide.
 *  The rail is the band between the put and the first call, a hairline outside it. Not to scale. */
function Ladder({ n }: { n: J }) {
  const P = useMemo(() => pmap(n), [n]);
  const nc = n.move < 0 ? T.red : n.move > 0 ? T.grn : T.ink;
  const ld = P.mk.slice().sort((u, w) => w.v - u.v), inB = (v: number) => v <= P.hi && v >= P.lo;
  return (
    <div role="img" aria-label={P.al} style={{ display: 'flex', flexDirection: 'column' }}>
      {ld.map((m, i) => {
        const ra = i === 0 ? 'transparent' : inB(m.v) && inB(ld[i - 1].v) ? T.band : T.hair2, rb = i === ld.length - 1 ? 'transparent' : inB(m.v) && inB(ld[i + 1].v) ? T.band : T.hair2;
        return (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '20px minmax(0,1fr) auto', gap: 12, alignItems: 'center', minHeight: 42 }}>
            <span style={{ position: 'relative', alignSelf: 'stretch', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ position: 'absolute', left: 9.25, top: 0, height: '50%', width: 1.5, background: ra }} />
              <span style={{ position: 'absolute', left: 9.25, bottom: 0, height: '50%', width: 1.5, background: rb }} />
              <span style={{ position: 'relative', boxSizing: 'border-box', ...dotStyle(m, m.now ? 14 : 10, nc, 5) }} />
            </span>
            <span style={{ minWidth: 0, fontSize: m.now ? 17 : 15, lineHeight: '20px', fontWeight: m.now ? 700 : 500 }}>{(m.a1 ?? m.l1) + (m.now ? ' now' : '')}</span>
            <span style={{ fontSize: 13, lineHeight: '18px', color: SOFT, ...prose, textAlign: 'right', whiteSpace: 'nowrap' }}>{m.now ? `${pc(n.move)} today` : m.a2 ?? m.l2}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Four columns (§8): shares, puts bought, calls sold, the whole position. A label, one line, one result. Nothing else. */
function Columns({ n, narrow, mask }: { n: J; narrow: boolean; mask: (s: string) => string }) {
  const co = callsOnly(n), puts = legsOf(n, 'putLegs'), calls = legsOf(n, 'callLegs'), bought = legsOf(n, 'boughtLegs');
  const pK = byK(puts), cK = byK(calls), S = n.price as number;
  const shP = n.shares && n.avgCost ? n.shares * (S - n.avgCost) : 0;
  const putP = sum(puts, (l) => (l.now - l.paid) * l.q * 100), callP = sum(calls, (l) => (l.paid - l.now) * l.q * 100), boughtP = sum(bought, (l) => (l.now - l.paid) * l.q * 100);
  const boughtC = sum(bought, (l) => l.paid * l.q * 100), base = co ? boughtC : (n.shares ?? 0) * (n.avgCost ?? 0) + (n.shares ? boughtC : 0);
  const tot = shP + putP + callP + boughtP;
  const C: { l: string; a: string; x: number | null; res: string }[] = [];
  if (co) {
    const pd = avgOf(bought, 'paid'), nw = avgOf(bought, 'now'), q = sum(bought, (l) => l.q), r = pd ? (nw / pd - 1) * 100 : 0;
    C.push({ l: 'Calls bought', a: `${q} at ${byK(bought).map((b) => kS(b.K)).join(' · ')}`, x: r, res: pc(r) });
  } else C.push({ l: 'Shares', a: n.avgCost ? `${cm(n.shares)} at ${mask(px$(n.avgCost))}` : `${cm(n.shares)}`, x: n.since ?? 0, res: `${pc(n.since ?? 0)} · ${mask(s$(shP))}` });
  if (puts.length) {
    const pd = avgOf(puts, 'paid'), nw = avgOf(puts, 'now'), r = pd ? (nw / pd - 1) * 100 : 0;
    C.push({ l: 'Puts bought', a: pK.length > 1 ? `${sum(puts, (l) => l.q)} at ${pK.map((p) => kS(p.K)).join(' · ')}` : `${pK[0].q} at ${kS(pK[0].K)}`, x: r, res: pc(r, 0) });
  } else C.push({ l: 'Puts bought', a: 'None', x: null, res: '' });
  if (calls.length) {
    const sd = avgOf(calls, 'paid'), nw = avgOf(calls, 'now'), r = sd ? (1 - nw / sd) * 100 : 0;
    C.push({ l: 'Calls sold', a: cK.length > 2 ? `${n.callsSold} at ${cK.length} strikes` : cK.map((k) => `${kS(k.K)} × ${k.q}`).join(' · '), x: r, res: r < 0 ? `${Math.round(A(r))}% against you` : `${pc(r, 0)} kept` });
  } else C.push({ l: 'Calls sold', a: 'None', x: null, res: '' });
  C.push({ l: 'Whole position', a: mask(s$(tot)), x: tot, res: base > 0 ? pc((tot / base) * 100) : '' });
  return (
    <div style={{ display: 'grid', gridTemplateColumns: narrow ? 'repeat(2,minmax(0,1fr))' : 'repeat(4,minmax(0,1fr))', gap: narrow ? '20px 16px' : 0 }}>
      {C.map((c, i) => (
        <div key={c.l} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3, paddingLeft: narrow || !i ? 0 : 24, paddingRight: narrow ? 0 : 16, borderLeft: narrow || !i ? 0 : '1px solid var(--sc-phl)' }}>
          <span style={{ fontSize: 12, lineHeight: '16px', color: SOFT }}>{c.l}</span>
          <span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em' }}>{c.a}</span>
          {c.res && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, ...t15, fontWeight: 600, color: c.x == null ? T.ink : good(c.x) }}><Tri d={c.x ?? 0} s={5} c={c.x == null ? undefined : c.x < 0 ? T.red : c.x > 0 ? T.grn : SOFT} />{c.res}</span>}
        </div>
      ))}
    </div>
  );
}

/** The status line (§5.5), on a card and on the opened position: plain words, no pill, no capitals. A plain status is the
 *  soft shade; a callout (Short, Below range, Above range, Rich IV) is the text colour. Today's signal follows a slash. */
function Status({ n, z, iv }: { n: J; z: Z; iv?: { st: string; rich: boolean } }) {
  // Need to act (a call sold within 20% that the shares do not cover) leads the line and stands in for the day's signal
  const act = !iv && !!nearW(n)?.act;
  const st = iv ? iv.st : ZONE[z], strong = iv ? iv.rich : callout(z), sig = act ? '' : n.sell ? 'Sell calls' : n.buy ? 'Chance to buy' : '';
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 18, whiteSpace: 'nowrap', fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>
      {act && <><span style={{ color: DEEP }}>Need to act</span><span aria-hidden="true" style={{ fontWeight: 400, color: SOFT }}>/</span></>}
      <span style={{ color: strong ? T.ink : SOFT }}>{st}</span>
      {sig && <><span aria-hidden="true" style={{ fontWeight: 400, color: SOFT }}>/</span><span style={{ color: T.ink }}>{sig}</span></>}
    </span>
  );
}

/** The opened position (§8): a tap on a card opens it under the row, in that card's colours. Head (status, name, why it
 *  moved, logo), the price line as the hero, four columns, and a foot of seven facts on the stronger shade. Parts rise in
 *  60, 100 and 140 ms after the panel (off under reduced motion). */
function OpenPos({ n, narrow, mask, rules, editor }: { n: J; narrow: boolean; mask: (s: string) => string; rules: J; editor: boolean }) {
  const z = zoneOf(n), pr = protW(n), nr = nearW(n), sh = n.shares ?? 0, hiR = rules?.ivHigh ?? 1.2;
  const iv = n.iv == null ? null : Math.round(n.iv * 100), us = n.ivUsual == null ? null : Math.round(n.ivUsual * 100);
  const an = (ms: number) => `sdRise .34s cubic-bezier(.2,.7,.2,1) ${ms}ms both`;
  const FT: { l: string; v: string; s: string; c?: string }[] = [
    { l: 'Today', v: pc(n.move), s: px$(n.price), c: good(n.move) },
    { l: 'Delta', v: dS(n), s: callsOnly(n) ? 'from the calls' : !sh ? 'no shares held' : `range ${rangeW(n)}`, c: outR(z) ? DEEP : T.ink },
    { l: 'Calls protect', v: pr.v, s: pr.foot, c: pr.zero ? SOFT : T.ink },
    nr ? { l: 'Nearest call', v: nr.away, s: `${kS(nr.k)} · ${cm(nr.days)}d · ${nr.act ? `add ${cm(nr.add)} sh` : nr.st}`, c: nr.act ? DEEP : T.ink }
      : { l: 'Nearest call', v: 'None', s: 'no calls sold', c: SOFT },
    n.earn ? { l: 'Earnings', v: dm(n.earn.d), s: `in ${plural(n.earnDays, 'day', 'days')}${n.earn.est ? ', expected' : ''}` } : { l: 'Earnings', v: 'None', s: '' },
    { l: 'IV', v: iv == null ? 'None' : `${iv}%`, s: iv == null ? '' : us == null ? 'no usual level yet' : `usual ${us}%${ivHi(n, hiR) ? ' · high' : n.iv < n.ivUsual * 0.9 ? ' · low' : ''}` },
    n.fair == null ? { l: 'Fair value', v: 'None', s: n.noFair ? n.noFair.charAt(0).toLowerCase() + n.noFair.slice(1) : '' } : { l: 'Fair value', v: `$${Math.round(n.fair)}`, s: `buy below $${Math.round(n.buyBelow)}` },
    { l: 'Size', v: n.money == null ? 'No shares' : p1(n.money), s: n.money == null ? '' : 'of the book' },
  ];
  return (
    <div data-sd-rise id={`sc-pos-${n.t}`} style={{ ['--br' as string]: BR[n.t] ?? '#444444', borderRadius: 28, background: PTOP, boxShadow: T.ring, overflow: 'hidden', animation: an(0), scrollMarginTop: 96 } as CSSProperties}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: narrow ? '22px 16px 18px' : '26px 26px 20px' }}>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Status n={n} z={z} />
          <span style={{ display: 'flex', flexDirection: narrow ? 'column' : 'row', alignItems: narrow ? 'flex-start' : 'baseline', gap: narrow ? 4 : '4px 14px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em' }}>{n.name}</span>
            {n.why2 && <span style={{ ...t15, color: SOFT, ...prose, textWrap: 'pretty' } as CSSProperties}>{n.why2}</span>}
          </span>
        </div>
        <Logo t={n.t} size={44} />
      </div>
      <div style={{ padding: narrow ? '0 16px 20px' : '0 26px 26px', display: 'flex', flexDirection: 'column', gap: 22 }}>
        <div data-sd-rise style={{ animation: an(60) }}>{narrow ? <Ladder n={n} /> : <PosLine n={n} />}</div>
        <div data-sd-rise style={{ animation: an(100) }}><Columns n={n} narrow={narrow} mask={mask} /></div>
        <div data-sd-rise style={{ animation: an(140), display: 'flex', flexDirection: 'column', gap: 22,
          margin: narrow ? '0 -16px -20px' : '0 -26px -26px', padding: narrow ? '20px 16px 22px' : '24px 26px 26px', background: PBOT }}>
          <div style={{ display: 'grid', gridTemplateColumns: narrow ? 'repeat(2,minmax(0,1fr))' : 'repeat(auto-fit,minmax(128px,1fr))', gap: '20px 24px' }}>
          {FT.map((c) => (
            <div key={c.l} style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 12, lineHeight: '16px', color: SOFT, whiteSpace: 'nowrap' }}>{c.l}</span>
              <span style={{ marginTop: 2, fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.025em', color: c.c ?? T.ink, whiteSpace: 'nowrap' }}>{c.v}</span>
              <span style={{ fontSize: 12, lineHeight: '16px', color: SOFT, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.s}</span>
            </div>
          ))}
          </div>
          <LeanRow n={n} editor={editor} />
        </div>
      </div>
    </div>
  );
}

/** The lean (Nik, 21 Dec 2026): how bullish he wants to be on a name, from what he reads about it. It sets the top of the
 *  delta range (server RANGE): the most delta at which a normal down week costs less 0.5%, normal 1% or more 2% of the
 *  position. The bottom is what a normal up week (in an earnings week, the rise the options price through the report)
 *  takes off delta. Nik's logins pick it here; everyone else sees it. Saved at once; the page reads the range again. */
const LEANS: [string, string][] = [['less', 'Less'], ['normal', 'Normal'], ['more', 'More']];
function LeanRow({ n, editor }: { n: J; editor: boolean }) {
  const qc = useQueryClient();
  const [want, setWant] = useState<string | null>(null), [err, setErr] = useState('');
  const d = n.delta ?? {};
  if (!n.shares || d.lo == null || d.hi == null) return null;
  const cur = String(d.lean ?? 'normal'), shown = want ?? cur;
  const set = async (v: string) => {
    if (v === shown || want) return;
    setWant(v); setErr('');
    try {
      const r = await leanSave(n.t, v as 'less' | 'normal' | 'more');
      if (!r || r.error) throw new Error(String(r?.error ?? 'no reply'));
      await qc.invalidateQueries({ queryKey: ['sw', 'collar'] });
    } catch { setErr('Not saved. Try again.'); } finally { setWant(null); }
  };
  const wk = p1(d.wk ?? 0);
  const lines = [
    d.earnWeek ? `Bottom ${cm(d.lo)}: the ${p1(d.jump ?? 0)} rise the options price through earnings leaves delta above 0.` : `Bottom ${cm(d.lo)}: a normal ${wk} up week leaves delta above 0.`,
    `Top ${cm(d.hi)}: a normal ${wk} down week costs at most ${d.leanPct ?? 1}% of the position.`,
    d.lo > d.hi ? 'The bottom is over the top: the calls sold sit too near the price for its swings.' : '',
  ].filter(Boolean);
  const pill = (on: boolean): CSSProperties => ({ ...bare, boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', minHeight: 32, padding: '6px 14px', borderRadius: 999,
    fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', background: on ? T.ink : PTOP, color: on ? T.card : T.ink, cursor: editor ? 'pointer' : 'default' });
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px 18px', flexWrap: 'wrap' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 12, lineHeight: '16px', color: SOFT }}>Lean</span>
        {editor ? (
          <span role="group" aria-label={`${n.name} lean`} style={{ display: 'flex', gap: 6 }}>
            {LEANS.map(([k, l]) => <button key={k} type="button" aria-pressed={shown === k} disabled={!!want} onClick={() => set(k)} style={pill(shown === k)}>{l}</button>)}
          </span>
        ) : <span style={pill(true)}>{LEANS.find(([k]) => k === cur)?.[1] ?? 'Normal'}</span>}
      </span>
      <span style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', fontSize: 12, lineHeight: '16px', color: err ? T.red : SOFT, ...prose, textWrap: 'pretty' } as CSSProperties}>
        {err ? <span>{err}</span> : lines.map((x) => <span key={x}>{x}</span>)}
      </span>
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

type Bet = { id: string; own: boolean; c: string; money: number; buy: number; ms: J[] };
/** The bets (correlation clusters), largest first, each coloured by its place; "on their own" is grey and last. The tree
 *  map and the Real bets card both read this, so a bet is the same colour in both places (§4.2). */
function betGroups(d: J): Bet[] {
  const byT = new Map(((d.names ?? []) as J[]).map((n) => [n.t as string, n]));
  const bets = ((d.bets ?? []) as J[]).filter((b) => (b.names ?? []).some((t: string) => (byT.get(t)?.money ?? 0) > 0));
  let k = 0;
  return bets.map((b) => ({ id: b.id as string, own: b.id === 'own', c: b.id === 'own' ? T.own : BETC[k++ % BETC.length], money: b.money as number, buy: b.moneyBuy as number,
    ms: (b.names as string[]).map((t) => byT.get(t)).filter((n): n is J => !!n && (n.money ?? 0) > 0) }));
}

function Allocation({ d, gs, narrow }: { d: J; gs: Bet[]; narrow: boolean }) {
  const names = (d.names ?? []) as J[];
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => setSel(null), [d.acct]);
  const [box, W] = useWidth<HTMLDivElement>();
  const H = narrow ? 400 : 320;   // §10: taller on the phone, so the tiles can carry tickers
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
export const BR: Record<string, string> = { NVDA: '#76B900', ADBE: '#EB1000', INTU: '#236CFF', CVS: '#CC0000', ACN: '#A100FF', PYPL: '#003087', OXY: '#D52B1E',
  AVGO: '#CC092F', CRM: '#00A1E0', GOOGL: '#4285F4', ANT: '#D97757', SNDK: '#ED1C24', CCJ: '#0066B3', BABA: '#FF6A00', FIS: '#5BAE3A', LULU: '#D31334',
  NFLX: '#E50914', NKE: '#444444', PEP: '#004B93', SPCX: '#3A3F4A', TLT: '#444444', UBER: '#3A3A3A', KO: '#F40009', SCHW: '#00A0DF' };

/** Every position (§5, handoff 2026-12-18-sundial): one row of tall cards that scrolls sideways, best since bought first,
 *  with five chips: four filters (the order stays) and the IV view, which re-orders by IV against its usual, keeps the
 *  first ten and leads the card's bottom with that multiple. A card is the logo's colour: top, status, name, price (Nik's
 *  ask, 18 Dec) and logo, four facts; bottom, the share delta, its range and Calls protect. Out of its range the number is
 *  the deep shade, never red. A tap opens the position under the row (a ring and a 2px lift); a second tap closes it. */
/* The QQQ hedge's slot at the front of Every position (design 2026-12-21, "Sundial hedge card", looks F, F1, F2): one
   flat blue in both themes, the width of one position card, first whatever chip is picked. Short and calls open = two
   small cards stacked, short on top; one leg = one full card; nothing open = no slot. It only shows: it counts in no chip,
   bet, max loss or range, places nothing and opens nothing. Numbers from Forecast's hedge reply. */
const HB = '#2B63F0', HW = '#FFFFFF', HMU = 'rgba(255,255,255,.74)', HHL = 'rgba(255,255,255,.26)', HUP = '#BFF5CF', HDN = '#FFC2C2';
const HIC = { down: 'M7 7l10 10M17 9v8H9', up: 'M7 17L17 7M9 7h8v8' }, HDAYS = 20;
const dmOf = (x?: string | null) => (x ? `${Number(String(x).slice(8, 10))} ${MO[Number(String(x).slice(5, 7)) - 1]}` : '');
const hedgeOpen = (h?: J | null) => !!h && ((h.short?.shares ?? 0) > 0 || (h.held?.legs?.length ?? 0) > 0);
function HedgeSlot({ h, narrow, mask }: { h: J; narrow: boolean; mask: (s: string) => string }) {
  const sh = (h.short?.shares ?? 0) as number, hd = h.held?.legs?.length ? h.held : null;
  if (!sh && !hd) return null;
  const S = h.S || hd?.S || h.Q || 0, Q = h.Q || S, avg = h.short?.avg ?? S, W = narrow ? 284 : 300;
  const res = (v: number | null) => (v == null || v === 0 ? HW : v > 0 ? HUP : HDN);
  const usd = (v: number | null) => (v == null ? 'No price' : mask(s$(v)));
  const dS = (v: number) => (Math.round(v) === 0 ? '0' : `${v < 0 ? '−' : '+'}${cm(A(Math.round(v)))}`);
  const move = Q > 0 && S > 0 ? (S / Q - 1) * 100 : 0;
  // the short
  const sSince = h.short?.since ?? (S ? -sh * (S - avg) : null);
  const sToday = h.short?.today ?? (h.short?.opened === h.day ? sSince : S && Q ? -sh * (S - Q) : null);
  const on = h.state === 'run', gone = on ? (h.gone ?? 0) : HDAYS, end = dmOf(h.end);
  const sSt: [string, string] = on ? ['Hedge on', `${h.left} sessions left`] : ['Close the hedge', `its ${HDAYS} sessions are up`];
  // the options held with it
  const ls = (hd?.legs ?? []) as J[], kind = ls.every((l) => !l.put) ? 'calls' : ls.every((l) => l.put) ? 'puts' : 'options';
  const Kind = kind[0].toUpperCase() + kind.slice(1), nC = A(hd?.n ?? 0);
  const ex = ls.map((l) => String(l.ex)).sort()[0], exW = dmOf(ex), kW = ls.length === 1 ? `$${cm(ls[0].K)}` : `${ls.length} strikes`;
  const cDelta = hd ? (hd.delta ?? hd.net + sh) : 0, cSince = hd && hd.now != null ? hd.now - hd.paid : null;
  const cToday = hd ? (hd.today ?? (hd.opened === h.day ? cSince : null)) : null, cOpened = hd?.opened ?? h.short?.opened ?? null;
  const together = -sh + cDelta;

  const status = (a: string, b: string) => (
    <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap' }}>{a}<span style={{ fontWeight: 400, color: HMU }}> / </span><span style={{ color: HMU }}>{b}</span></span>);
  const strip = (show: boolean) => (
    <span role={show ? 'img' : undefined} aria-label={show ? `${gone} of ${HDAYS} sessions gone` : undefined} aria-hidden={show ? undefined : true} style={{ display: 'flex', gap: 3, opacity: show ? 1 : 0 }}>
      {Array.from({ length: HDAYS }, (_, i) => <span key={i} style={{ flex: '1 1 0', height: 6, borderRadius: 3, background: i < gone ? HW : 'rgba(255,255,255,.28)' }} />)}
    </span>);
  const name = (nm: string, ic: string, big: boolean) => (
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ fontSize: big ? 26 : 24, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em', whiteSpace: 'nowrap' }}>{nm}</span>
      <span aria-hidden="true" style={{ flex: 'none', width: big ? 36 : 32, height: big ? 36 : 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: HW, color: HB }}>
        <svg width={big ? 18 : 16} height={big ? 18 : 16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={big ? 2.2 : 2.4} strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}><path d={ic} /></svg>
      </span>
    </span>);
  const fact = (l: string, v: string, sub: string, c = HW) => (
    <span key={l} style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
      <span style={{ fontSize: 12, lineHeight: '16px', whiteSpace: 'nowrap', color: HMU }}>{l}</span>
      <span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em', whiteSpace: 'nowrap', color: c }}>{v}</span>
      <span style={{ fontSize: 12, lineHeight: '16px', whiteSpace: 'nowrap', color: HMU }}>{sub}</span>
    </span>);
  // the first column never clips its value (at 284 wide, "1,000 shares" needs 112 of the pair's 108)
  const grid = (gap: string, kids: ReactNode) => <span style={{ display: 'grid', gridTemplateColumns: 'minmax(max-content, 1fr) minmax(0, 1fr)', gap }}>{kids}</span>;
  const card: CSSProperties = { boxSizing: 'border-box', display: 'flex', flexDirection: 'column', background: HB, color: HW };
  const sinceW = (d?: string | null) => (d ? `since ${dmOf(d)}` : 'since opened');

  // both open: two small cards in one slot, the short on top
  if (sh && hd) {
    const small = (st: [string, string], withStrip: boolean, nm: string, ic: string, facts: ReactNode, d: number, rl: string, rv: string) => (
      <div style={{ ...card, flex: '1 1 0', gap: 12, padding: '20px 26px 18px', borderRadius: 24 }}>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{status(...st)}{withStrip && strip(true)}</span>
        {name(nm, ic, false)}
        {grid('16px', facts)}
        <span style={{ marginTop: 'auto', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, paddingTop: 10, borderTop: `1px solid ${HHL}`, whiteSpace: 'nowrap' }}>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><span style={{ fontSize: 13, lineHeight: '18px', color: HMU }}>Delta</span><span style={{ fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.03em' }}>{dS(d)}</span></span>
          <span style={{ fontSize: 14, lineHeight: '20px' }}><span style={{ color: HMU }}>{rl} </span><span style={{ fontWeight: 600 }}>{rv}</span></span>
        </span>
      </div>);
    return (
      <div role="group" aria-label={`The QQQ hedge. ${sSt[0]}, ${sSt[1]}. Short ${cm(sh)} QQQ at ${px$(avg)}, ${usd(sSince)} since opened, delta ${dS(-sh)}, ends ${end}. ${Kind} held with it: ${cm(nC)} at ${kW}, expire ${exW}, worth ${hd.now != null ? mask(kV(hd.now)) : 'no price'}, ${usd(cSince)} since opened, delta ${dS(cDelta)}. Together ${dS(together)} shares.`}
        style={{ flex: 'none', width: W, scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {small(sSt, true, 'QQQ short', HIC.down, <>{fact('Short', `${cm(sh)} shares`, `at ${px$(avg)}`)}{fact('Since opened', usd(sSince), `today ${usd(sToday)}`, res(sSince))}</>, -sh, 'Ends', end || 'not set')}
        {small([`${Kind} held with it`, `expire ${exW}`], false, `QQQ ${kind}`, kind === 'puts' ? HIC.down : HIC.up,
          <>{fact(Kind, `${cm(nC)} at ${kW}`, `worth ${hd.now != null ? mask(kV(hd.now)) : 'no price'}`)}{fact('Since opened', usd(cSince), `paid ${mask(kV(hd.paid))}`, res(cSince))}</>, cDelta, 'Together', dS(together))}
      </div>);
  }

  // one leg: one full card, laid out like a position card so the big Delta lines up
  const row = (l: string, v: string, sub = '') => (
    <span key={l} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span style={{ color: HMU }}>{l}</span><span><span style={{ fontWeight: 600 }}>{v}</span><span style={{ color: HMU }}>{sub}</span></span></span>);
  const full = (st: [string, string], withStrip: boolean, nm: string, ic: string, facts: ReactNode, d: number, ds: string, rows: ReactNode, aria: string) => (
    <div role="group" aria-label={aria} style={{ ...card, flex: 'none', width: W, scrollSnapAlign: 'start', gap: 18, padding: '26px 26px 24px', borderRadius: 28 }}>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{status(...st)}{strip(withStrip)}</span>
      {name(nm, ic, true)}
      {grid('18px 16px', facts)}
      <span style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', paddingTop: 18, borderTop: `1px solid ${HHL}` }}>
        <span style={{ fontSize: 13, lineHeight: '18px', color: HMU }}>Delta</span>
        <span style={{ fontSize: 60, lineHeight: '62px', fontWeight: 600, letterSpacing: '-.04em', whiteSpace: 'nowrap' }}>{dS(d)}</span>
        <span style={{ marginTop: 4, fontSize: 13, lineHeight: '18px', color: HMU, whiteSpace: 'nowrap' }}>{ds}</span>
        <span style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap' }}>{rows}</span>
      </span>
    </div>);
  if (sh) return full(sSt, true, 'QQQ short', HIC.down,
    <>{fact('Since opened', usd(sSince), sinceW(h.short?.opened), res(sSince))}{fact('Today', usd(sToday), `QQQ ${pc(move)}`, res(sToday))}
      {fact('Short', cm(sh), `at ${px$(avg)}`)}{fact('QQQ now', S ? px$(S) : 'No price', h.sizeRule != null ? `the rule says ${cm(h.sizeRule)}` : '')}</>,
    -sh, 'shares short', <>{row('Ends', end || 'not set', h.left ? ` · ${h.left} sessions` : '')}{row('Calls held with it', 'None')}</>,
    `The QQQ hedge. ${sSt[0]}, ${sSt[1]}. Short ${cm(sh)} QQQ at ${px$(avg)}, ${usd(sSince)} since opened, ${usd(sToday)} today. Delta ${dS(-sh)} shares, ends ${end}. No calls held with it.`);
  return full([`${Kind} only`, `expire ${exW}`], false, `QQQ ${kind}`, kind === 'puts' ? HIC.down : HIC.up,
    <>{fact('Since opened', usd(cSince), sinceW(cOpened), res(cSince))}{fact('Today', usd(cToday), `QQQ ${pc(move)}`, res(cToday))}
      {fact(`${Kind} held`, cm(nC), ls.length === 1 ? `$${cm(ls[0].K)} · ${exW}` : `${ls.length} strikes · ${exW}`)}{fact('Worth', hd!.now != null ? mask(kV(hd!.now)) : 'No price', `paid ${mask(kV(hd!.paid))}`)}</>,
    cDelta, `shares, from the ${cm(nC)} ${kind}`, <>{row('Expire', exW, ls.length === 1 ? ` · $${cm(ls[0].K)} strike` : '')}{row('Short', 'None', ' open')}</>,
    `The QQQ hedge, ${kind} only. ${cm(nC)} at ${kW}, expire ${exW}, ${usd(cSince)} since opened, ${usd(cToday)} today, worth ${hd!.now != null ? mask(kV(hd!.now)) : 'no price'}. Delta ${dS(cDelta)} shares. No short open.`);
}

type F = 'all' | 'sell' | 'buy' | 'out' | 'iv';
const IVR = { little: 1.1, normal: 0.9 };   // the IV read's cut-offs (§5.4), on the multiple rounded to one decimal; rich = rules.ivHigh
function Every({ names, narrow, mask, open, onPick, rules, hedge }: { names: J[]; narrow: boolean; mask: (s: string) => string; open: string | null; onPick: (t: string) => void; rules: J; hedge?: J | null }) {
  const [f, setF] = useState<F>('all');
  const sinceOf = (n: J) => (n.since ?? (callsOnly(n) ? n.callsSince : null) ?? 0) as number;
  const R = names.slice().sort((a, b) => sinceOf(b) - sinceOf(a)), up = R.filter((n) => sinceOf(n) >= 0).length;
  const pass: Record<F, (n: J) => boolean> = { all: () => true, sell: (n) => !!n.sell, buy: (n) => !!n.buy, out: (n) => outR(zoneOf(n)), iv: () => true };
  const ivX = (n: J) => n.iv / n.ivUsual, richAt = rules?.ivHigh ?? 1.2;
  const ivL = names.filter((n) => n.iv > 0 && n.ivUsual > 0).sort((a, b) => ivX(b) - ivX(a)).slice(0, 10);
  const shown = f === 'iv' ? ivL : R.filter(pass[f]), out = R.filter(pass.out).length;
  // a chip that hides the open card closes its position too, so the panel never sits under a row without its card
  useEffect(() => { if (open && !shown.some((n) => n.t === open)) onPick(open); }, [f]);   // eslint-disable-line react-hooks/exhaustive-deps
  const F5: [F, string, string][] = [['all', 'All', String(R.length)], ['sell', 'Up enough to sell calls', String(R.filter(pass.sell).length)], ['buy', 'Down enough to buy', String(R.filter(pass.buy).length)],
    ['out', 'Delta outside range', String(out)], ['iv', 'IV', `richest ${ivL.length}`]];
  const empty: Record<F, string> = { all: 'No positions.', sell: 'Nothing is up past its line today.', buy: 'Nothing is down past its line today.', out: 'Every delta is in its range.', iv: 'No volatility read yet.' };
  const sub = f === 'iv' ? `The ${ivL.length === 10 ? 'ten' : cm(ivL.length)} with the richest volatility against their own usual, richest first`
    : R.length ? `${up} up, ${R.length - up} down${narrow ? '' : ' since bought · best first'} · ${out ? `${out} outside ${out === 1 ? 'its' : 'their'} delta range` : 'every delta in range'}` : '';
  const todayUsd = (n: J) => (n.shares ? (n.shares * n.price * n.move) / (100 + n.move) : null);
  const lab: CSSProperties = { fontSize: 12, lineHeight: '16px', color: SOFT, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
  const num: CSSProperties = { marginTop: 2, fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em', whiteSpace: 'nowrap' };
  const Fact = ({ l, v, c, s: sub2, i }: { l: string; v: string; c?: string; s: string; i?: ReactNode }) => (
    <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}><span style={{ ...lab, display: 'flex', alignItems: 'center' }}>{l}{i}</span><span style={{ ...num, color: c ?? T.ink }}>{v}</span><span style={lab}>{sub2}</span></span>);
  const Line = ({ l, v, vc, s: sub2 }: { l: string; v: string; vc?: string; s?: string }) => (
    <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>{l}</span><span><span style={{ fontWeight: 600, color: vc ?? T.ink }}>{v}</span>{sub2 && <span style={{ marginLeft: 6 }}>{sub2}</span>}</span></span>);
  const hc = hedge && hedgeOpen(hedge) ? <HedgeSlot h={hedge} narrow={narrow} mask={mask} /> : null;
  return (
    <section aria-label="Every position" style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><h2 style={h2}>Every position</h2><span style={{ flex: 1, ...t15, color: T.mu, ...prose }}>{sub}</span></div>
      <div role="group" aria-label="Show" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
        {F5.map(([k, l, c]) => (
          <button key={k} type="button" aria-pressed={f === k} onClick={() => setF(k)} style={{ ...bare, boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '7px 14px', minHeight: 36, borderRadius: 999,
            fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', background: f === k ? T.ink : T.trk, color: f === k ? T.card : T.ink }}>{l}<span style={{ fontWeight: 400, opacity: 0.7 }}>{c}</span></button>
        ))}
      </div>
      {!shown.length && <span style={{ ...t15, color: T.mu, padding: '14px 0' }}>{empty[f]}</span>}
      <div style={{ display: shown.length || hc ? 'flex' : 'none', gap: 20, overflowX: 'auto', scrollbarWidth: 'none', scrollSnapType: 'x proximity', scrollPaddingInline: 3, padding: '5px 3px 8px', margin: '7px -3px 0' }}>
        {hc}
        {shown.map((n, ix) => {
          const v = sinceOf(n), td = todayUsd(n), z = zoneOf(n), bad = outR(z), has = (n.callsSold ?? 0) > 0, sh = n.shares ?? 0, isOn = open === n.t, pr = protW(n), nr = nearW(n);
          const ivM = f === 'iv', x = ivM ? Math.round(ivX(n) * 10) / 10 : 0, rich = ivM && x >= richAt;
          const ivR = x >= richAt ? 'Rich: good to sell now' : x >= IVR.little ? 'A little rich' : x >= IVR.normal ? 'Normal' : 'Cheap: wait to sell';
          const ivS = ivM ? { st: `${ix + 1} of ${shown.length}${rich ? ' · Rich IV' : ''}`, rich } : undefined;
          const sig = n.sell ? ', up enough to sell calls' : n.buy ? ', down enough to buy' : '';
          return (
            <button key={n.t} type="button" onClick={() => onPick(n.t)} aria-expanded={isOn} className="sc-ecard"
              aria-label={`${n.name}${n.price > 0 ? `, ${px$(n.price)}` : ''}, ${ivM ? `number ${ix + 1} by IV, ${x.toFixed(1)} times its usual, ${ivR}` : ZONE[z]}${sig}, ${pc(v)} since bought, ${pc(n.move)} today, ${plural(n.callsSold ?? 0, 'call', 'calls')} sold, delta ${dS(n)}${rangeW(n) ? `, range ${rangeW(n)}` : ''}, calls protect ${pr.v}${nr ? `, nearest call sold ${kS(nr.k)}, ${nr.away} away, ${nr.days} days left, ${nr.act ? `need to act: add ${cm(nr.add)} shares` : nr.st}` : ''}`}
              style={{ ...bare, ['--br' as string]: BR[n.t] ?? '#444444', boxSizing: 'border-box', flex: 'none', width: narrow ? 284 : 300, scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', borderRadius: 28, overflow: 'hidden',
                background: PTOP, boxShadow: isOn ? `0 0 0 2px ${T.ink}` : T.ring, transform: isOn ? 'translateY(-2px)' : 'none', transition: 'box-shadow .22s ease, transform .22s cubic-bezier(.2,.7,.2,1)' } as CSSProperties}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '26px 26px 22px' }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <Status n={n} z={z} iv={ivS} />
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    {/* Nik, 18 Dec: the live share price beside the name, smaller, in the card's soft shade */}
                    <span style={{ minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 8 }}>
                      <span style={{ minWidth: 0, fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.name}</span>
                      {n.price > 0 && <span style={{ flex: 'none', fontSize: 15, lineHeight: '20px', fontWeight: 500, color: SOFT, whiteSpace: 'nowrap' }}>{px$(n.price)}</span>}
                    </span>
                    <Logo t={n.t} size={32} />
                  </span>
                </span>
                <span style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px 14px' }}>
                  <Fact l="Since bought" v={pc(v)} c={good(v)} s={sh ? mask(s$(n.sinceUsd ?? 0)) : 'no shares'} />
                  <Fact l="Today" v={pc(n.move)} c={good(n.move)} s={td != null ? mask(s$(td)) : 'no shares'} />
                  <Fact l="Calls sold" i={nr ? <NearInfo n={n} nr={nr} tone={nr.act ? DEEP : SOFT} /> : undefined} v={cm(n.callsSold ?? 0)} s={!has ? 'none yet' : !sh ? 'no shares under them' : `${((n.callsSold * 100) / sh).toFixed(1)}× its shares`} />
                  <Fact l="Calls worth now" v={has ? mask(kV(n.soldWorth ?? 0)) : 'None'} s={has ? `sold for ${mask(kV(n.soldIn ?? 0))}` : 'no calls open'} />
                </span>
              </span>
              <span style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', padding: '22px 26px 24px', background: PBOT }}>
                <span style={{ fontSize: 13, lineHeight: '18px', color: SOFT }}>{ivM ? 'IV against its usual' : 'Delta'}</span>
                <span style={{ fontSize: 60, lineHeight: '60px', fontWeight: 600, letterSpacing: '-.04em', color: (ivM ? rich : bad) ? DEEP : T.ink, whiteSpace: 'nowrap' }}>{ivM ? `${x.toFixed(1)}×` : dS(n)}</span>
                <span style={{ marginTop: 4, fontSize: 13, lineHeight: '18px', color: SOFT, whiteSpace: 'nowrap' }}>
                  {ivM ? `IV ${Math.round(n.iv * 100)}% now, usual ${Math.round(n.ivUsual * 100)}%` : sh ? `of ${cm(sh)} shares` : callsOnly(n) ? 'from the calls' : 'from the options'}</span>
                <span style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 3, fontSize: 14, lineHeight: '20px', color: SOFT, whiteSpace: 'nowrap' }}>
                  {ivM ? <><Line l="Read" v={ivR} /><Line l="Delta" v={dS(n)} s={sh ? `of ${cm(sh)}` : 'from the calls'} /></>
                    : <><Line l={sh ? `Range · ${LEANW[leanOf(n)]}` : 'No range:'} v={sh ? rangeW(n) : 'no shares held'} /><Line l="Calls protect" v={pr.v} vc={pr.zero ? SOFT : T.ink} s={pr.card} /></>}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* ── the page ── */
/** `embed`: under the Sundial tab's shared header and switch (handoff 2026-12-20 §1): its own title row is hidden and
    the header above sets the top. */
export function Collar({ d, narrow, mask, embed = false, hedge = null }: { d: J; narrow: boolean; mask: (s: string) => string; embed?: boolean; hedge?: J | null }) {
  const n = useNY(15_000);
  const names = (d.names ?? []) as J[], rules = d.rules ?? {};
  // the opened position (§8): a tap on a card opens it, the same card closes it, another swaps it; k replays the rise
  const [op, setOp] = useState<{ t: string | null; k: number }>({ t: null, k: 0 });
  const [kbox, kw] = useWidth<HTMLDivElement>();
  useEffect(() => setOp((o) => ({ t: null, k: o.k })), [d.acct]);
  const gs = useMemo(() => betGroups(d), [d]);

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

  // the book: the account's card with the month day by day
  const bk = d.book ?? {}, dn = (bk.change ?? 0) < 0, mo = d.month ?? { bars: [] };
  // the day's money and its parts (21 Dec: Sundial's read says why the account moved)
  const td = d.today as J | undefined, tdLegs = (td?.legs ?? []) as J[];
  const bars = (mo.bars ?? []) as { d: string; usd: number | null; pct: number | null }[];
  const mxU = Math.max(0.4, ...bars.map((b) => b.pct ?? 0)), mxD = Math.max(0.4, ...bars.map((b) => -(b.pct ?? 0))), HB = 104, base = (mxU / (mxU + mxD)) * HB;

  // The top cards (§4.2, handoff 2026-12-18-sundial): Puts bought and Calls sold side by side on one bar scale (the value of
  // all shares = 100%), then Real bets across the full width with the names grouped by bet. No cover and the step numbers
  // are gone (Nik: "we don't need no cover, just puts bought and calls sold"). Left to lose = max loss (floored shares down
  // to their put strike, put cost, bought calls' cost) + shares with no put under them (Nik, 17 Dec: "max loss plus no
  // floor"). Calls protect the book = the open calls at their buy-back cost now / the value of all shares, no puts (§7).
  const k = d.kpi ?? {}, ml = k.maxLoss ?? {}, pt = k.putCost ?? {}, ck = k.callsKept ?? {}, rb = k.bets ?? {}, m = d.metrics ?? {};
  const paidPct = pt.v > 0 ? Math.round((ck.v / pt.v) * 100) : null, putPL = (pt.worth ?? 0) - (pt.v ?? 0);
  const sv = m.delta?.shares ?? sum(names, (x) => x.value ?? 0), left = (ml.v ?? 0) + (m.noFloor ?? 0), cover = Math.max(0, sv - left), cin = ck.v ?? 0, carry = left - cin;
  const bookProt = sv > 0 ? Math.max(0, ((ck.worth ?? 0) / sv) * 100) : 0;
  const wd = (x: number) => `${Math.max(0, Math.min(100, sv > 0 ? (x / sv) * 100 : 0)).toFixed(2)}%`;
  type Card = { l: string; td: number | null; tdBad: boolean; num?: boolean; big: [string, string][]; bar: [string, string, string, string, string] | null;
    X: { l: string; v: string; s: string; c: string }[] | null; res: string; rc: string; resS: string; bets?: boolean };
  const KP: Card[] = [
    { l: 'Puts bought', td: pt.worthDay ?? (pt.worth ?? 0) - (pt.worthWas ?? pt.worth ?? 0), tdBad: false, big: [['Puts cover', kV(cover)], ['Left to lose', kV(left)]],
      bar: [wd(left), T.red, '0%', 'transparent', T.soft],
      X: [{ l: 'Paid', v: kV(pt.v ?? 0), s: '', c: T.mu }, { l: 'Worth now', v: kV(pt.worth ?? 0), s: pt.v ? pc((putPL / pt.v) * 100, 0) : '', c: good(putPL) }],
      res: `Puts cover ${sv > 0 ? Math.round((cover / sv) * 100) : 0}% of it.`, rc: T.ink, resS: putPL < 0 ? `Worth ${kV(-putPL)} less than they cost.` : `Worth ${kV(putPL)} more than they cost.` },
    // 'Sold for' is the calls still open (17 Dec), beside what they cost to buy back; 'Calls took in' is since the book began
    { l: 'Calls sold', td: ck.worthDay ?? (ck.worth ?? 0) - (ck.worthWas ?? ck.worth ?? 0), tdBad: true, big: [['Calls took in', kV(cin)], ['Yours to carry', kV(Math.max(0, carry))]],
      bar: [wd(Math.max(0, carry)), T.red, wd(Math.max(0, Math.min(cin, left))), T.grn, T.soft],
      X: [{ l: 'Sold for', v: kV(ck.open ?? ck.v ?? 0), s: '', c: T.mu }, { l: 'Cost to buy back now', v: kV(ck.worth ?? 0), s: '', c: T.mu }],
      res: `Calls protect the book against a ${p1(bookProt)} drop.`, rc: T.ink,
      resS: `Ignoring the puts. ${paidPct == null ? 'There are no puts to pay for.' : paidPct <= 0 ? 'They have not paid for any of the puts yet.' : `They also paid for ${paidPct}% of the puts.`}` },
    { l: 'Real bets', td: (rb.v ?? 0) - (rb.was ?? rb.v ?? 0), tdBad: false, num: true, big: [['Now', rb.v == null ? 'None' : rb.v.toFixed(1)], ['Yesterday', rb.was == null ? 'None' : rb.was.toFixed(1)]], bar: null, X: null, bets: true,
      // 20 Dec (Nik: "if they move more separately or now move together, it should tell me"): a name that joined or
      // left a bet over the last week (rb.changes, server) takes the foot line; otherwise the old read of the links
      res: (rb.changes ?? []).length ? (rb.changes as string[]).join(' ')
        : rb.corr == null || rb.corrWas == null || A(rb.corr - rb.corrWas) < 0.005 ? 'Names are moving together as much as before.' : rb.corr > rb.corrWas ? 'Names are moving together a little more.' : 'Names are moving together a little less.', rc: T.ink,
      resS: (rb.changes ?? []).length ? `Over the last ${rb.since ?? 5} sessions.${rb.corr == null ? '' : ` Correlation ${rb.corr.toFixed(2)}, was ${(rb.corrWas ?? rb.corr).toFixed(2)}.`}`
        : rb.corr == null ? 'Not enough history yet.' : `Correlation ${rb.corr.toFixed(2)}, was ${(rb.corrWas ?? rb.corr).toFixed(2)}.` },
  ];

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
    ['Calls protect', 'Calls still open, at what they would cost to buy back now, against the value of the shares. Ignores the puts.', `a ${p1(bookProt)} drop`],
    ['Delta', 'What the book moves like after its puts and calls, in shares\' worth',
      `${kV(bd.usd ?? 0)} of ${kV(bd.shares ?? 0)} of shares${bd.shares ? ` (${Math.round(((bd.usd ?? 0) / bd.shares) * 100)}%)` : ''}${(bd.low ?? bd.danger ?? []).length ? ` · ${(bd.low ?? bd.danger ?? []).length} in danger` : ''}`],
    ['Put cover', 'Puts held against shares, across the book', `${pcv.puts} puts on ${cm(pcv.shares)} shares${pcv.shares ? ` (${Math.round(((pcv.puts * 100) / pcv.shares) * 100)}%)` : ''}`],
  ];

  const X = narrow ? '16px' : 'max(48px, calc((100% - 1440px) / 2 + 48px))';
  const pad = narrow ? 20 : 28;
  const tone: Record<string, string> = { grn: T.grn, amb: T.amb, red: T.red, mu: T.mu };
  const openN = op.t ? names.find((x) => x.t === op.t) ?? null : null;
  // a tap on a card opens its position under the row (the same card closes it), and brings it into view when it is not
  const pick = (t: string) => {
    const on = op.t !== t;
    setOp((o) => ({ t: o.t === t ? null : t, k: o.k + 1 }));
    if (on) requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(`sc-pos-${t}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' })));
  };
  return (
    <div style={{ background: T.page, color: T.ink, minHeight: embed ? undefined : '100vh', paddingTop: embed ? 0 : 64, fontVariantNumeric: 'tabular-nums' }}>
      {/* §10: the opened position rises 6px as it fades in; nothing moves under reduced motion */}
      <style>{'@keyframes sdRise{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){[data-sd-rise]{animation:none!important}.sc-ecard{transition:none!important}}'}</style>
      <div style={{ boxSizing: 'border-box', padding: narrow ? `${embed ? 0 : 40}px 16px 96px` : `${embed ? 0 : 40}px ${X} 112px`, display: 'flex', flexDirection: 'column', gap: 44 }}>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {/* the title is Positions' title (Nik, 16 Dec): 42/48 bold, the grey line beside it on the same baseline, 104px down */}
          <div style={{ display: embed ? 'none' : 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px 24px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '12px 14px' }}>
              <h1 style={{ margin: 0, fontSize: 42, lineHeight: '48px', fontWeight: 700, letterSpacing: '-.03em' }}>Sundial</h1>
              <span style={{ fontSize: 15, color: T.mu }}>{who}</span>
            </div>
            <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '18px', fontWeight: 500, color: T.mu }}><Dot c={SY.dot} />{SY.t}</span>
          </div>
          <section aria-label="Sundial's read of today" style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: pad, borderRadius: 28, background: T.card, boxShadow: T.ring }}>
            <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, color: T.mu }}>Sundial's read</span>
            {/* 21 Dec: the server's read with money in it ({$1234} = dollars, written here and hidden by the privacy switch) */}
            <p style={{ margin: 0, maxWidth: 1040, fontSize: narrow ? 20 : 24, lineHeight: 1.28, fontWeight: 600, letterSpacing: '-.015em', textWrap: 'pretty', ...prose } as CSSProperties}>{td?.said ? String(td.said).replace(/\{\$(\d+)\}/g, (_: string, v: string) => mask(kV(Number(v)))) : d.said}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 28px', paddingTop: 4 }}>
              {tdLegs.length > 0 && (
                <span style={{ display: 'flex', gap: 8, ...t15, color: T.mu, ...prose }}><span aria-hidden="true" style={{ flex: 'none', width: 6, height: 6, marginTop: 7, borderRadius: '50%', background: (td.usd ?? 0) < 0 ? tone.red : tone.grn }} />
                  <span>{`Today by leg `}{tdLegs.map((x, i) => <span key={x.l}>{i > 0 ? ' · ' : ''}<span style={{ whiteSpace: 'nowrap' }}>{`${x.l} `}<span style={{ fontWeight: 600, color: T.ink }}>{mask(s$(x.usd))}</span></span></span>)}</span></span>
              )}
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
              <div key={x.l} style={{ gridColumn: x.bets ? '1 / -1' : 'auto', boxSizing: 'border-box', minWidth: 0, borderRadius: 24, background: T.card, boxShadow: T.ring, padding: narrow ? '18px 20px' : '22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ ...t15, fontWeight: 600, whiteSpace: 'nowrap' }}>{x.l}</span>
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
                {/* Real bets, the groups (§4.2): one column per bet, largest first, On their own last; the tree map's colours */}
                {x.bets && gs.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: narrow || (kw && kw < 560) ? 'minmax(0,1fr)' : `repeat(${Math.min(4, gs.length)},minmax(0,1fr))`, gap: '14px 24px' }}>
                    {gs.map((g) => (
                      <div key={g.id} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, lineHeight: '16px', color: T.mu, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><span aria-hidden="true" style={{ flex: 'none', width: 8, height: 8, borderRadius: 2, background: g.c }} />{g.own ? 'On their own' : `Moves with ${g.ms[0]?.name}`}</span>
                        <span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em' }}>{p1(g.money)}</span>
                        <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu, ...prose, textWrap: 'pretty' } as CSSProperties}>{(g.own ? g.ms : g.ms.slice(1)).map((q) => q.name).join(', ') || 'No other names'}</span>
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

        <Every names={names} narrow={narrow} mask={mask} open={op.t} onPick={pick} rules={rules} hedge={hedge} />

        {openN && (
          <section aria-label={`${openN.name}, the open position`} style={{ marginTop: -28 }}>
            <OpenPos key={`${openN.t}-${op.k}`} n={openN} narrow={narrow} mask={mask} rules={rules} editor={!!d.editor} />
          </section>
        )}

        <Allocation d={d} gs={gs} narrow={narrow} />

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
