// Sundial as the collar page (handoff 2026-12-16, SunnyCollar.dc.html). Replaces Dec 9's To do and the book (Queue.tsx):
// the head, the book (the account's card tinted by the day, then Max loss, Put cost, Calls kept and Real bets against
// yesterday), Today (an Up | Down filter, 5% movers as thick cards with the ten-day line, the rest as thin rows; a row
// opens in place to its facts), Allocation (a tree map, chips and the list) and the book metrics. Info only: Sundial never
// sizes and nothing here places a trade. Every number is the server's (sundial mode 'collar'); this file words it.
// Nik's answers, 16 Dec 2026: no weekly calls; every name, Nvidia and SpaceX too, gets the 5% flag; fair value is our DCF
// (buy below = 70% of it) and the DCF discount rate row is dropped; sectors are the fine ones, in plain words.
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { J } from '../lib/data';
import { clock12, ny, useNY } from '../lib/clock';
import { Disc } from '../income/ui';

const T = {
  page: 'var(--sc-page)', card: 'var(--sc-card)', ink: 'var(--sc-ink)', ink2: 'var(--sc-ink2)', mu: 'var(--sc-mu)', hair: 'var(--sc-hair)', hair2: 'var(--sc-hair2)',
  trk: 'var(--sc-trk)', ring: 'var(--sc-ring)', grn: 'var(--sc-grn)', red: 'var(--sc-red)', grnT: 'var(--sc-grnT)', redT: 'var(--sc-redT)', bkU: 'var(--sc-bkU)', bkD: 'var(--sc-bkD)',
  line: 'var(--sc-line)', g1: 'var(--sc-g1)', g2: 'var(--sc-g2)', gfg: 'var(--sc-gfg)', seg: 'var(--sc-seg)',
};
// the eight largest holdings get a hue (§5.1), the same in both modes, with near-black words on them
const PAL = ['#E0703A', '#9B8AE6', '#62B58F', '#A8508F', '#7FB6E8', '#D98C84', '#B7C255', '#E3B341'];
const OPEN_EASE = 'cubic-bezier(.3,.7,.2,1)';

/* ── words and numbers ── */
const A = Math.abs;
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const cm = (x: number) => Math.round(x).toLocaleString('en-US');
const sgn = (x: number) => (x < 0 ? '−' : '+');
const px$ = (x: number) => '$' + (x >= 1000 ? cm(x) : x.toFixed(2));
/** $12.3K, $1.50M, $840 */
const kK = (x: number) => { const a = A(x); return '$' + (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1000 ? (a / 1000).toFixed(1) + 'K' : cm(a)); };
/** The big figures: $266K from $100K up, else $57.6K */
const kV = (x: number) => { const a = A(x); return (x < 0 ? '−' : '') + '$' + (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1e5 ? Math.round(a / 1000) + 'K' : a >= 1000 ? (a / 1000).toFixed(1) + 'K' : cm(a)); };
const pc = (x: number, d = 1) => `${sgn(x)}${A(x).toFixed(d)}%`;
const p1 = (x: number) => `${x.toFixed(1)}%`;
const n1 = (x: number) => String(+x.toFixed(1));
const dOf = (iso: string) => new Date(iso + 'T12:00:00Z');
/** "3 Dec" */
const dm = (iso: string) => `${dOf(iso).getUTCDate()} ${MO[dOf(iso).getUTCMonth()]}`;
/** "15 Jan 2027" */
const dmy = (iso: string) => `${dm(iso)} ${dOf(iso).getUTCFullYear()}`;
const andL = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** A gap in whole percent, or to one place under 1% ("0.5%", not "0%"). */
const gap = (x: number) => (x < 1 ? `${x.toFixed(1)}%` : `${Math.round(x)}%`);

/* ── type ── */
// grey lines are sentences: proportional figures, so "1-year" does not read "1 - year" (tabular widens the 1 and the hyphen)
const t13: CSSProperties = { fontSize: 13, lineHeight: '18px', fontWeight: 400, color: T.mu, fontVariantNumeric: 'normal' };
const prose: CSSProperties = { fontVariantNumeric: 'normal' };
const t15: CSSProperties = { fontSize: 15, lineHeight: '20px' };
const h2: CSSProperties = { margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.01em' };
const bare: CSSProperties = { cursor: 'pointer', background: 'transparent', border: 0, padding: 0, margin: 0, color: 'inherit', font: 'inherit', textAlign: 'left' };

/** The direction mark: red down, green up, grey flat (§7: by direction, the traditional way). */
const Tri = ({ d, s = 6, inline }: { d: number; s?: number; inline?: boolean }) => (
  <span aria-hidden="true" style={{ flex: 'none', width: 0, height: 0, borderLeft: `${s}px solid transparent`, borderRight: `${s}px solid transparent`,
    borderTop: d < 0 ? `${s + 1}px solid ${T.red}` : 0, borderBottom: d < 0 ? 0 : `${s + 1}px solid ${d > 0 ? T.grn : T.mu}`,
    ...(inline ? { display: 'inline-block', verticalAlign: '0.12em', marginRight: 6 } : {}) }} />
);
const Dot = ({ c, s = 8 }: { c: string; s?: number }) => <span aria-hidden="true" style={{ flex: 'none', width: s, height: s, borderRadius: '50%', background: c }} />;
const Logo = ({ t, size }: { t: string; size: number }) => <Disc t={t} size={size} fs={Math.max(7, size * 0.25)} pct={62} />;
/** Opens in place (§4.4): the height 0fr to 1fr over .38 s, the facts fading in over .3 s a little after. */
function Fold({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div aria-hidden={!open} style={{ display: 'grid', gridTemplateRows: open ? '1fr' : '0fr', transition: `grid-template-rows .38s ${OPEN_EASE}` }}>
      <div style={{ overflow: 'hidden', minHeight: 0, opacity: open ? 1 : 0, transition: `opacity .3s ease ${open ? '.12s' : '0s'}`, visibility: open ? 'visible' : 'hidden' }}>{children}</div>
    </div>
  );
}

/* ── one name, worded ── */
interface Cell { v: string; l: string }
interface Fact { l: string; v: string; s?: string; c?: string }
const calledOnly = (n: J) => !n.shares && n.callsBought > 0;
function cellsOf(n: J, up: boolean, mask: (s: string) => string): Cell[] {
  const co = calledOnly(n);
  if (up) return [
    co ? { v: `${n.callsBought} : ${n.callsSold}`, l: 'Calls bought : sold' } : { v: `${cm(n.shares)} : ${n.callsSold}`, l: 'Shares : calls sold' },
    { v: co ? `${Math.round(n.callsSold / n.callsBought * 100)}%` : `${Math.round(n.covered ?? 0)}%`, l: 'Covered by calls' },
    { v: plural(n.up5, 'day', 'days'), l: 'Up 5% or more, last year' },
  ];
  const bb: Cell = n.buyBelow == null ? { v: 'None', l: n.noFair ?? 'No fair value' }
    : { v: mask(`$${Math.round(n.buyBelow)}`), l: `${gap(A(n.price / n.buyBelow - 1) * 100)} ${n.price > n.buyBelow ? 'above' : 'under'} buy-below` };
  return [
    { v: n.offHigh == null ? 'None' : `${Math.round(n.offHigh)}%`, l: 'Off the 1-year high' },
    bb,
    co ? { v: 'Calls only', l: 'No shares, no puts' } : { v: `${n.puts} of ${n.putsNeed}`, l: n.putsSoon ? `Puts · ${n.putsSoon.n} end ${dm(n.putsSoon.ex)}` : 'Puts held' },
  ];
}
function factsOf(n: J, mask: (s: string) => string): { t: string; C: Fact[] }[] {
  const co = calledOnly(n), M = mask;
  const pos: Fact[] = co
    ? [{ l: 'Allocation', v: 'No shares', s: `${n1(n.risk ?? 0)}% of the risk` },
      { l: 'Calls bought', v: plural(n.callsBought, 'call', 'calls'), s: `Cost ${M(kK(n.callsCost))}` },
      { l: 'Average cost', v: 'None', s: 'No shares held' },
      { l: 'Since bought', v: n.callsSince == null ? 'None' : pc(n.callsSince), s: 'On the calls', c: n.callsSince == null ? undefined : n.callsSince < 0 ? T.redT : T.grnT }]
    : [{ l: 'Allocation', v: n.money == null ? 'None' : p1(n.money), s: `${n1(n.risk ?? 0)}% of the risk` },
      { l: 'Cost paid for shares', v: M(kK(n.cost)), s: `${cm(n.shares)} shares` },
      { l: 'Average cost', v: n.avgCost == null ? 'None' : M(px$(n.avgCost)), s: `Now ${px$(n.price)}` },
      { l: 'Since bought', v: n.since == null ? 'None' : pc(n.since), s: n.since == null ? undefined : `${sgn(n.sinceUsd)}${M(kK(n.sinceUsd))}`, c: n.since == null ? undefined : n.since < 0 ? T.redT : T.grnT }];
  const pc_: Fact[] = [
    n.puts ? { l: 'Puts cost', v: M(kK(n.putCost)), s: `${plural(n.puts, 'put', 'puts')} · worth ${M(kK(n.putWorth))} now` } : { l: 'Puts cost', v: 'None', s: 'No puts held' },
    n.callsSold ? { l: 'Calls sold', v: plural(n.callsSold, 'call', 'calls'), s: `${M(kK(n.soldIn))} taken in` } : { l: 'Calls sold', v: 'None', s: 'Sold only on a 5% up day' },
    co ? { l: 'Covered', v: 'None', s: 'No shares to cover' } : { l: 'Covered', v: `${Math.round(n.covered ?? 0)}%`, s: 'Of the shares, by calls sold' },
  ];
  const val: Fact[] = [
    n.fair == null ? { l: 'Fair value', v: 'None', s: n.noFair ?? undefined } : { l: 'Fair value', v: `$${Math.round(n.fair)}`, s: `Buy below $${Math.round(n.buyBelow)}` },
    n.pe == null ? { l: 'P/E', v: 'None', s: n.noPe ?? undefined } : { l: 'P/E', v: String(Math.round(n.pe)) },
  ];
  const peers = (n.sectorPeers ?? []) as string[];
  const risk: Fact[] = [
    { l: 'Sector', v: n.sector ?? 'None' },
    n.sectorShare == null ? { l: 'Sector concentration', v: 'No shares' } : { l: 'Sector concentration', v: p1(n.sectorShare), s: peers.length ? `With ${andL(peers)}` : 'The only name in it' },
    { l: 'IV', v: n.iv1y == null ? 'None' : `${Math.round(n.iv1y * 100)}%`, s: 'Implied volatility, 1 year' },
  ];
  return [{ t: 'Your position', C: pos }, { t: 'Puts and calls', C: pc_ }, { t: 'Value', C: val }, { t: 'Sector and risk', C: risk }];
}

function Facts({ n, narrow, mask }: { n: J; narrow: boolean; mask: (s: string) => string }) {
  const G = useMemo(() => factsOf(n, mask), [n, mask]);
  return (
    <div style={{ margin: narrow ? '0 16px' : '0 24px', padding: '22px 0 26px', borderTop: `1px solid ${T.hair}`, display: 'grid', gridTemplateColumns: `repeat(${narrow ? 1 : 2},minmax(0,1fr))`, gap: '26px 48px', alignItems: 'start' }}>
      {G.map((g) => (
        <section key={g.t} aria-label={g.t} style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <h3 style={{ margin: 0, paddingBottom: 8, fontSize: 13, lineHeight: '18px', fontWeight: 600, color: T.mu, borderBottom: `1px solid ${T.hair}` }}>{g.t}</h3>
          {g.C.map((c) => (
            <div key={c.l} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, padding: '11px 0', borderBottom: `1px solid ${T.hair}` }}>
              <span style={{ flex: 'none', ...t15, color: T.ink2, ...prose }}>{c.l}</span>
              <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', textAlign: 'right' }}>
                <span style={{ ...t15, fontWeight: 600, color: c.c ?? T.ink }}>{c.v}</span>
                {c.s && <span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{c.s}</span>}
              </span>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

const Cells = ({ C }: { C: Cell[] }) => (
  <>
    {C.map((c) => (
      <span key={c.l} style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <span style={{ ...t15, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.v}</span>
        <span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{c.l}</span>
      </span>
    ))}
  </>
);

/** The price over the ten sessions to today as one line (start = 100): nine grey days, today's stretch in colour. */
function TenDays({ n, today }: { n: J; today: string }) {
  const days = (n.days ?? []) as { d: string; r: number }[];
  const pts = [100];
  for (const x of days) pts.push(pts[pts.length - 1] * (1 + x.r / 100));
  const lo = Math.min(...pts), hi = Math.max(...pts), rg = hi - lo || 1, last = pts.length - 1;
  const X = (i: number) => (i / Math.max(1, last)) * 295.5, Y = (v: number) => 8 + (1 - (v - lo) / rg) * 60;
  const P = pts.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`);
  const up = n.move >= 0, col = up ? T.grn : T.red;
  const before = last > 0 ? (pts[last - 1] / 100 - 1) * 100 : 0;
  return (
    <span role="img" aria-label={`${n.name}, price over the last ten days: ${pc(before)} to yesterday, then ${pc(n.move)} ${today.toLowerCase()}`} style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
      <span style={{ position: 'relative', display: 'block', height: 76 }}>
        <svg viewBox="0 0 300 76" preserveAspectRatio="none" width="100%" height="76" aria-hidden="true" style={{ display: 'block' }}>
          {last > 0 && <polygon points={`${P[last - 1]} ${P[last]} ${X(last).toFixed(1)},76 ${X(last - 1).toFixed(1)},76`} style={{ fill: col, fillOpacity: 0.14 }} />}
          <polyline points={P.slice(0, last).join(' ')} style={{ fill: 'none', stroke: T.line, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' }} vectorEffect="non-scaling-stroke" />
          {last > 0 && <polyline points={`${P[last - 1]} ${P[last]}`} style={{ fill: 'none', stroke: col, strokeWidth: 3, strokeLinecap: 'round' }} vectorEffect="non-scaling-stroke" />}
        </svg>
        <span aria-hidden="true" style={{ position: 'absolute', right: 0, top: Y(pts[last]), width: 9, height: 9, marginTop: -4.5, marginRight: -4.5, borderRadius: '50%', background: col, boxShadow: `0 0 0 3px ${T.card}` }} />
      </span>
      <span aria-hidden="true" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, lineHeight: '16px', color: T.mu }}>
        <span>{days.length ? dm(days[0].d) : ''}</span><span>{today} {pc(n.move)}</span>
      </span>
    </span>
  );
}

interface RowProps { n: J; up: boolean; open: boolean; onTog: (k: string) => void; narrow: boolean; mask: (s: string) => string; today: string }
function Flag({ n }: { n: J }) {
  const jump = n.move >= 5;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '18px', fontWeight: 500, color: T.ink2 }}>
      <Dot c={jump ? T.grn : T.red} s={7} />{jump ? 'Jump · 5% or more' : 'Dip · 5% or more'}
    </span>
  );
}
/** A 5% mover (§4.2): why the move matters, with the ten-day line, over the three cells. */
function Thick({ n, up, open, onTog, narrow, mask, today }: RowProps) {
  const C = useMemo(() => cellsOf(n, up, mask), [n, up, mask]);
  return (
    <div style={{ borderRadius: 24, background: T.card, boxShadow: open ? `inset 0 0 0 1px ${T.hair2}` : T.ring, overflow: 'hidden', transition: 'box-shadow .2s ease' }}>
      <button type="button" onClick={() => onTog(n.t)} aria-expanded={open} aria-label={`${n.name}, ${pc(n.move)} ${today.toLowerCase()}. ${open ? 'Close' : 'Open'}`}
        style={{ ...bare, boxSizing: 'border-box', width: '100%', padding: narrow ? '18px 16px' : '22px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Logo t={n.t} size={36} />
          <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 20, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.01em' }}>{n.name}</span>
            <Flag n={n} />
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 28, lineHeight: '32px', fontWeight: 700, letterSpacing: '-.02em' }}><Tri d={n.move} s={7} />{pc(n.move)}</span>
            <span style={t13}>{px$(n.price)}</span>
          </span>
        </span>
        <span style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr)' : 'minmax(0,1.25fr) minmax(0,1fr)', gap: narrow ? 16 : 40, alignItems: 'center', padding: '16px 0', borderTop: `1px solid ${T.hair}`, borderBottom: `1px solid ${T.hair}` }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
            <span style={{ fontSize: narrow ? 17 : 22, lineHeight: 1.25, fontWeight: 600, letterSpacing: '-.01em', textWrap: 'balance', ...prose } as CSSProperties}>{n.why?.head}</span>
            <span style={{ ...t15, color: T.mu, textWrap: 'pretty', ...prose } as CSSProperties}>{n.why?.sub}</span>
          </span>
          <TenDays n={n} today={today} />
        </span>
        <span style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 12 }}><Cells C={C} /></span>
      </button>
      <Fold open={open}><Facts n={n} narrow={narrow} mask={mask} /></Fold>
    </div>
  );
}
/** Every other name (§4.3): the move, the price, three cells; on the phone the cells drop under the name line. */
function Thin({ n, up, open, onTog, narrow, mask, today }: RowProps) {
  const C = useMemo(() => cellsOf(n, up, mask), [n, up, mask]);
  const flag = A(n.move) >= 5;
  return (
    <div style={{ borderRadius: 20, background: T.card, boxShadow: open ? `inset 0 0 0 1px ${T.hair2}` : T.ring, overflow: 'hidden', transition: 'box-shadow .2s ease' }}>
      <button type="button" onClick={() => onTog(n.t)} aria-expanded={open} aria-label={`${n.name}, ${pc(n.move)} ${today.toLowerCase()}. ${open ? 'Close' : 'Open'}`}
        style={{ ...bare, boxSizing: 'border-box', width: '100%', padding: narrow ? '14px 16px' : '14px 24px 14px 16px', display: 'grid',
          gridTemplateColumns: narrow ? 'minmax(0,1fr) auto' : 'minmax(180px,1.2fr) 120px minmax(0,2.6fr)', gap: narrow ? 12 : 24, alignItems: 'center' }}>
        <span style={{ gridArea: '1 / 1 / 2 / 2', display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <Logo t={n.t} size={36} />
          <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{n.name}</span>
            {flag && <Flag n={n} />}
          </span>
        </span>
        <span style={{ gridArea: '1 / 2 / 2 / 3', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 20, lineHeight: '24px', fontWeight: 700, letterSpacing: '-.01em' }}><Tri d={n.move} s={5} />{pc(n.move)}</span>
          <span style={t13}>{px$(n.price)}</span>
        </span>
        <span style={{ gridArea: narrow ? '2 / 1 / 3 / 3' : '1 / 3 / 2 / 4', display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 12, paddingTop: narrow ? 12 : 0, borderTop: narrow ? `1px solid ${T.hair}` : 0 }}>
          <Cells C={C} />
        </span>
      </button>
      <Fold open={open}><Facts n={n} narrow={narrow} mask={mask} /></Fold>
    </div>
  );
}

/* ── the tree map (§5.1): squarified, largest first, area = share of the money now ── */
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
  const names = (d.names ?? []) as J[];
  const groups = (d.groups ?? []) as J[];
  const [al, setAl] = useState<string | null>(null);     // picked: a ticker or 'g:<id>'
  const [alh, setAlh] = useState<string | null>(null);   // hovered
  const [more, setMore] = useState(false);
  useEffect(() => { setAl(null); setAlh(null); setMore(false); }, [d.acct]);
  // colours follow the name (largest now first), never the rank of a filtered list
  const W = useMemo(() => {
    const held = names.filter((n) => n.money != null && n.money > 0).sort((a, b) => b.money - a.money || (b.risk ?? 0) - (a.risk ?? 0));
    const rest = names.filter((n) => !(n.money != null && n.money > 0)).sort((a, b) => (b.risk ?? 0) - (a.risk ?? 0));
    return [...held, ...rest].map((n, i) => ({ n, k: n.t as string, now: (n.money ?? 0) as number, buy: (n.moneyBuy ?? 0) as number, risk: (n.risk ?? 0) as number,
      c: i < held.length && i < PAL.length ? PAL[i] : i % 2 ? T.g2 : T.g1, hue: i < held.length && i < PAL.length }));
  }, [names]);
  const TW = W.filter((w) => w.now > 0);
  const tmW = narrow ? 300 : 900, tmH = narrow ? 250 : 270;
  const boxes = useMemo(() => squarify(TW.map((w) => w.now), tmW, tmH), [TW, tmW, tmH]);
  const cur = alh ?? al;
  const grp = cur?.startsWith('g:') ? groups.find((g) => `g:${g.id}` === cur) : null;
  const one = cur && !grp ? W.find((w) => w.k === cur) ?? null : null;
  const keys: string[] | null = grp ? grp.names : one ? [one.k] : null;
  const pick = (k: string) => { setAl((a) => (a === k ? null : k)); setAlh(null); };

  let head: string = d.read ?? 'Where the money sits now.', sub = `${narrow ? 'Tap' : 'Hover or tap'} a tile or a name to read it.`;
  if (one) {
    const q = one.now ? one.risk / one.now : 0;
    head = one.now ? `${one.n.name}: ${p1(one.buy)} at buy, ${p1(one.now)} now, ${n1(one.risk)}% of the risk.` : `${one.n.name} is bought calls only: no share of the money, ${n1(one.risk)}% of the risk.`;
    sub = !one.now ? 'It carries risk without any shares held.' : q > 1.1 || q < 0.9 ? `Risk is ${q.toFixed(1)} times its share of the money.` : 'Risk is about equal to its share of the money.';
  } else if (grp) {
    const ms = W.filter((w) => grp.names.includes(w.k)), s = (f: 'now' | 'buy' | 'risk') => ms.reduce((a, w) => a + w[f], 0), nm = andL(ms.map((w) => w.n.name));
    head = s('now') ? `${nm}: ${p1(s('buy'))} at buy, ${p1(s('now'))} now, ${n1(s('risk'))}% of the risk.` : `${nm} ${ms.length > 1 ? 'are' : 'is'} bought calls only: no share of the money, ${n1(s('risk'))}% of the risk.`;
    sub = grp.sub ?? '';
  }
  const rowsAll = W;
  const shrt = narrow && !more && rowsAll.length > 6, RW = shrt ? rowsAll.slice(0, 6) : rowsAll, cols = narrow ? 1 : 3;
  const chip = (l: string, on: boolean, go: () => void) => (
    <button key={l} type="button" aria-pressed={on} onClick={go} style={{ ...bare, boxSizing: 'border-box', padding: '9px 14px', borderRadius: 999, fontSize: 13, lineHeight: '18px', fontWeight: 600,
      background: on ? T.ink : 'transparent', color: on ? T.card : T.ink, boxShadow: on ? 'none' : `inset 0 0 0 1px ${T.hair2}`, transition: 'background-color .18s ease,color .18s ease' }}>{l}</button>
  );
  const pct = (v: number, t: number) => `${((v / t) * 100).toFixed(2)}%`;
  return (
    <section aria-label="Allocation" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><h2 style={h2}>Allocation</h2><span style={{ ...t15, color: T.mu }}>A bigger tile is a bigger share</span></div>
      <div style={{ borderRadius: 24, background: T.card, boxShadow: T.ring, padding: narrow ? 20 : 24, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 6, minHeight: narrow ? 96 : 60 }}>
          <p style={{ margin: 0, fontSize: narrow ? 17 : 22, lineHeight: 1.25, fontWeight: 600, letterSpacing: '-.01em', textWrap: 'balance', ...prose } as CSSProperties}>{head}</p>
          <span style={{ ...t15, color: T.mu, ...prose }}>{sub}</span>
        </div>
        <div aria-hidden="true" onMouseLeave={() => setAlh(null)} style={{ position: 'relative', height: tmH, margin: -1.5 }}>
          {TW.map((w, i) => {
            const r = boxes[i] ?? { x: 0, y: 0, w: 0, h: 0 }, on = keys ? keys.includes(w.k) : false, dd = w.now - w.buy;
            const big = r.w >= 62 && r.h >= 46, was = A(dd) >= 0.4 && r.w >= 84 && r.h >= 64;
            return (
              <span key={w.k} onMouseEnter={() => setAlh(w.k)} onClick={() => pick(w.k)}
                style={{ position: 'absolute', left: pct(r.x, tmW), top: pct(r.y, tmH), width: pct(r.w, tmW), height: pct(r.h, tmH), boxSizing: 'border-box', padding: 1.5, cursor: 'pointer',
                  opacity: keys && !on ? 0.18 : 1, transition: `left .55s ${OPEN_EASE},top .55s ${OPEN_EASE},width .55s ${OPEN_EASE},height .55s ${OPEN_EASE},opacity .18s ease` }}>
                <span style={{ position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', width: '100%', height: '100%', boxSizing: 'border-box', padding: '9px 11px', borderRadius: 8,
                  background: w.c, color: w.hue ? '#161616' : T.gfg, overflow: 'hidden' }}>
                  {was && <span style={{ position: 'absolute', right: 10, top: 9, fontSize: 10, lineHeight: '12px', fontWeight: 500, opacity: 0.62, whiteSpace: 'nowrap' }}>was {p1(w.buy)}</span>}
                  {big && <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w.n.name}</span>}
                  {big && <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, opacity: 0.8, whiteSpace: 'nowrap' }}>{p1(w.now)}</span>}
                </span>
              </span>
            );
          })}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {chip('All', !al, () => { setAl(null); setAlh(null); })}
          {groups.map((g) => chip(g.label, al === `g:${g.id}`, () => pick(`g:${g.id}`)))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`, gridTemplateRows: `repeat(${Math.ceil(RW.length / cols)},auto)`, gridAutoFlow: 'column', columnGap: 32, rowGap: 4, borderTop: `1px solid ${T.hair}`, paddingTop: 10 }}>
          {RW.map((w) => {
            const on = keys ? keys.includes(w.k) : false, dd = w.now - w.buy;
            return (
              <button key={w.k} type="button" aria-pressed={on} onMouseEnter={() => setAlh(w.k)} onMouseLeave={() => setAlh(null)} onClick={() => pick(w.k)}
                aria-label={`${w.n.name}, ${w.now ? `${p1(w.buy)} of the money at buy, ${p1(w.now)} now, ` : 'no share of the money, '}${n1(w.risk)}% of the risk`}
                style={{ ...bare, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, minHeight: 40, padding: '0 8px', margin: '0 -8px', borderRadius: 10,
                  background: on ? T.trk : 'transparent', opacity: keys && !on ? 0.45 : 1, transition: 'opacity .18s ease,background-color .18s ease' }}>
                <span aria-hidden="true" style={{ flex: 'none', width: 10, height: 10, borderRadius: 3, background: w.c }} />
                <span style={{ flex: 1, minWidth: 0, ...t15, fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w.n.name}</span>
                {w.now ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, ...t15, whiteSpace: 'nowrap' }}>
                    <span style={{ opacity: A(dd) >= 0.05 ? 1 : 0, display: 'inline-flex' }}><Tri d={dd} s={4} /></span>
                    <span style={{ minWidth: 46, textAlign: 'right', color: T.mu }}>{p1(w.buy)}</span>
                    <span aria-hidden="true" style={{ color: T.mu }}>→</span>
                    <span style={{ minWidth: 46, textAlign: 'right', fontWeight: 600 }}>{p1(w.now)}</span>
                  </span>
                ) : <span style={{ ...t15, fontWeight: 500, color: T.mu }}>No shares</span>}
              </button>
            );
          })}
        </div>
        {narrow && rowsAll.length > 6 && (
          <button type="button" onClick={() => setMore((x) => !x)} style={{ ...bare, boxSizing: 'border-box', alignSelf: 'flex-start', padding: '9px 14px', borderRadius: 999, fontSize: 13, lineHeight: '18px', fontWeight: 600, boxShadow: `inset 0 0 0 1px ${T.hair2}` }}>
            {shrt ? `Show all ${rowsAll.length} names` : 'Show fewer'}
          </button>
        )}
      </div>
    </section>
  );
}

/* ── the page ── */
export function Collar({ d, narrow, mask }: { d: J; narrow: boolean; mask: (s: string) => string }) {
  const n = useNY(15_000);
  const names = (d.names ?? []) as J[];
  const [fl, setFl] = useState<'up' | 'dn' | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => { setOpen(null); setFl(null); }, [d.acct]);
  const onTog = useCallback((k: string) => setOpen((o) => (o === k ? null : k)), []);

  // the head: day, time, account; IBKR's last good check (red when more than 20 minutes old in the session)
  const st = d.state as string, live = st === 'open';
  const syncN = d.syncAt ? ny(new Date(d.syncAt)) : null;
  const syncL = syncN ? `${syncN.date === n.date ? '' : `${syncN.wd} `}${clock12(syncN)}` : '';
  const stale = !syncN || Date.now() - Date.parse(d.syncAt) > 20 * 60_000;
  const SY = !syncN ? { dot: T.red, t: 'IBKR not checked yet' }
    : live ? (stale ? { dot: T.red, t: `IBKR last checked ${syncL}` } : { dot: T.grn, t: `IBKR checked ${syncL}` })
    : { dot: T.mu, t: `Closed · IBKR checked ${syncL}` };
  const whoL = `${n.wd} ${MO[n.month - 1]} ${n.day} · ${clock12(n)} · ${d.label}`;
  // the moves are the session's: today from the open, else the last session
  const sessToday = d.sess === n.date;
  const todayW = sessToday ? 'Today' : WD[dOf(d.sess).getUTCDay()].slice(0, 3);
  const sinceW = sessToday ? 'today' : `on ${todayW}`;
  const lastSess = `${WD[dOf(d.sess).getUTCDay()]} ${dm(d.sess)}, the last session`;
  const tdSub = live ? 'Live · against yesterday\'s close' : st === 'closed' ? 'Closed · moves at the close' : st === 'premarket' ? `Before the open · ${lastSess}` : st === 'holiday' ? `Market holiday · ${lastSess}` : `Weekend · ${lastSess}`;

  // the book and its four numbers, each against yesterday
  const bk = d.book ?? {}, dn = (bk.change ?? 0) < 0, k = d.kpi ?? {};
  const chgL = (v: number, was: number) => `${sgn(v - was)}${mask(kK(v - was))} (${pc(was ? ((v - was) / A(was)) * 100 : 0)})`;
  const ml = k.maxLoss ?? {}, pt = k.putCost ?? {}, ck = k.callsKept ?? {}, rb = k.bets ?? {};
  const KP = [
    { l: 'Max loss', v: mask(kV(ml.v ?? 0)), d: (ml.v ?? 0) - (ml.was ?? 0), chg: chgL(ml.v ?? 0, ml.was ?? 0), ctx: ml.gone > 0 ? `${mask(kK(ml.gone))} of it is gone already, ${Math.round(ml.gonePct)}%` : 'None of it is gone yet', bar: ml.gone > 0 ? Math.min(100, ml.gonePct) : 0 },
    { l: 'Put cost', v: mask(kV(pt.v ?? 0)), d: (pt.v ?? 0) - (pt.was ?? 0), chg: chgL(pt.v ?? 0, pt.was ?? 0), ctx: `Puts are worth ${mask(kK(pt.worth ?? 0))} now, ${mask(kK(A((pt.worth ?? 0) - (pt.v ?? 0))))} ${(pt.worth ?? 0) < (pt.v ?? 0) ? 'under' : 'over'} cost` },
    { l: 'Calls kept', v: mask(kV(ck.v ?? 0)), d: (ck.v ?? 0) - (ck.was ?? 0), chg: chgL(ck.v ?? 0, ck.was ?? 0),
      ctx: `Calls sold are worth ${mask(kK(ck.worth ?? 0))} now, ${A((ck.worth ?? 0) - (ck.worthWas ?? 0)) < 50 ? 'about the same as' : (ck.worth ?? 0) < (ck.worthWas ?? 0) ? 'down from' : 'up from'} ${mask(kK(ck.worthWas ?? 0))}` },
    { l: 'Real bets', v: rb.v == null ? 'None' : rb.v.toFixed(1), d: (rb.v ?? 0) - (rb.was ?? 0), chg: rb.was == null ? '' : `${rb.was.toFixed(1)} yesterday`, yest: true,
      ctx: rb.corr == null ? 'Not enough history to link the names yet.' : `Correlation ${rb.corr.toFixed(2)}, was ${(rb.corrWas ?? rb.corr).toFixed(2)}. ${rb.corrWas == null || A(rb.corr - rb.corrWas) < 0.005 ? 'Names are moving together as much as before.' : rb.corr > rb.corrWas ? 'Names are moving together a little more.' : 'Names are moving together a little less.'}` },
  ];

  // Today: Up | Down, the 5% movers first as thick cards; default Up if anything is up 5%, else Down if anything is down 5%
  const ups = names.filter((x) => x.move >= 0).sort((a, b) => b.move - a.move), dns = names.filter((x) => x.move < 0).sort((a, b) => a.move - b.move);
  const side = fl ?? (ups.some((x) => x.move >= 5) || !dns.some((x) => x.move <= -5) ? 'up' : 'dn');
  const list = side === 'up' ? ups : dns, flg = list.filter((x) => A(x.move) >= 5), rest = list.filter((x) => A(x.move) < 5);

  // Book metrics (§6), the wording from the reference's BM
  const m = d.metrics ?? {}, cr = m.corr ?? {}, rat = m.callsRatio ?? { shares: 0, calls: 0 }, pcv = m.putCover ?? { puts: 0, shares: 0 };
  const ends = (m.floorEnds ?? []) as J[], endBy = new Map<string, string[]>();
  for (const e of ends) endBy.set(e.ex, [...(endBy.get(e.ex) ?? []), e.name]);
  const BM = [
    ['Max loss', 'Most the book can lose: shares down to their put strike, plus put cost, plus what the bought calls cost', mask(kV(m.maxLoss ?? 0))],
    ['No floor', 'Value of shares with no put under them', mask(kV(m.noFloor ?? 0))],
    ['Put cost', 'Puts held now, at cost', mask(kV(m.putCost ?? 0))],
    ['Calls kept', 'Taken in on calls sold, less paid to buy back, since the book began', mask(kV(m.callsKept ?? 0))],
    ['Covered', 'Calls kept against put cost, and against max loss', `${Math.round(m.covered?.putCost ?? 0)}% · ${Math.round(m.covered?.maxLoss ?? 0)}%`],
    ['10% drop', 'The book if every price fell 10% at once', mask(kV(m.drop10 ?? 0))],
    ['Floor ends', 'Puts ending within 90 days', endBy.size ? [...endBy].map(([ex, ns]) => `${andL([...new Set(ns)])}, ${dmy(ex)}`).join('; ') : 'None'],
    ['Correlation', 'Average link · real bets at equal size · real bets by size', cr.avg == null ? 'None' : `${cr.avg.toFixed(2)} · ${cr.equal ?? 'None'} · ${cr.size ?? 'None'}`],
    ['Calls ratio', 'Shares to calls sold, across the book', `${cm(rat.shares)} : ${rat.calls}${rat.shares ? ` (${((rat.calls * 100) / rat.shares * 100).toFixed(1)}%)` : ''}`],
    ['Put cover', 'Puts held against shares, across the book', `${pcv.puts} puts on ${cm(pcv.shares)} shares${pcv.shares ? ` (${Math.round((pcv.puts * 100) / pcv.shares * 100)}%)` : ''}`],
  ];

  const X = narrow ? '20px' : 'max(48px, calc((100% - 1440px) / 2 + 48px))';
  const rowP = { up: side === 'up', narrow, mask, today: todayW, onTog };
  return (
    <div style={{ background: T.page, color: T.ink, minHeight: '100vh', paddingTop: 64, fontVariantNumeric: 'tabular-nums' }}>
      <header style={{ position: 'sticky', top: 64, zIndex: 4, background: T.page, borderBottom: `1px solid ${T.hair}` }}>
        <div style={{ boxSizing: 'border-box', padding: narrow ? '16px 20px 14px' : `24px ${X} 18px`, display: 'flex', flexDirection: narrow ? 'column' : 'row', alignItems: narrow ? 'flex-start' : 'center', gap: narrow ? 6 : 16, flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: 34, lineHeight: '40px', fontWeight: 700, letterSpacing: '-.03em' }}>Sundial</h1>
          <span style={{ ...t15, color: T.mu }}>{whoL}</span>
          <span style={{ flex: 1 }} />
          <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '18px', fontWeight: 500, color: T.mu }}><Dot c={SY.dot} />{SY.t}</span>
        </div>
      </header>
      <div style={{ boxSizing: 'border-box', padding: narrow ? '24px 20px 96px' : `32px ${X} 112px`, display: 'flex', flexDirection: 'column', gap: 40 }}>

        <section aria-label="The book" style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr)' : 'minmax(0,1fr) minmax(0,1.5fr)', gap: 12, alignItems: 'stretch' }}>
          <div style={{ boxSizing: 'border-box', borderRadius: 28, background: dn ? T.bkD : T.bkU, padding: narrow ? 20 : 24, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 24, minHeight: narrow ? 0 : 240 }}>
            <span style={{ ...t15, fontWeight: 600 }}>{d.label}</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: narrow ? 40 : 56, lineHeight: 1.05, fontWeight: 700, letterSpacing: '-.035em' }}>{mask(`$${cm(bk.value ?? 0)}`)}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: 17, lineHeight: '22px', fontWeight: 600, color: dn ? T.redT : T.grnT, flexWrap: 'wrap' }}>
                <Tri d={bk.change ?? 0} s={6} />{`${sgn(bk.change ?? 0)}${mask(`$${cm(A(bk.change ?? 0))}`)}${bk.pct == null ? '' : ` (${pc(bk.pct)})`}`}<span style={{ fontWeight: 400, color: T.mu }}>{sinceW}</span>
              </span>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12 }}>
            {KP.map((x) => (
              <div key={x.l} style={{ boxSizing: 'border-box', minWidth: 0, borderRadius: 24, background: T.card, boxShadow: T.ring, padding: narrow ? 16 : 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 500, color: T.mu }}>{x.l}</span>
                <span style={{ fontSize: 28, lineHeight: '34px', fontWeight: 700, letterSpacing: '-.02em' }}>{x.v}</span>
                {x.chg && (
                  <span style={{ display: 'block', ...t15, fontWeight: 600, color: x.d < 0 ? T.redT : x.d > 0 ? T.grnT : T.mu }}>
                    <Tri d={x.d} s={5} inline />{x.chg}{!x.yest && !narrow && <span style={{ fontWeight: 400, color: T.mu }}> {sinceW}</span>}
                  </span>
                )}
                <span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{x.ctx}</span>
                {x.bar != null && (
                  <div aria-hidden="true" style={{ height: 4, borderRadius: 2, background: T.trk, marginTop: 4 }}><div style={{ width: `${x.bar}%`, height: '100%', borderRadius: 2, background: T.ink }} /></div>
                )}
              </div>
            ))}
          </div>
        </section>

        <section aria-label="Today" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px 16px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><h2 style={h2}>Today</h2><span style={{ ...t15, color: T.mu }}>{tdSub}</span></div>
            <span style={{ flex: 1 }} />
            <div role="group" aria-label="Show" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 14, background: T.trk }}>
              {(['up', 'dn'] as const).map((s) => (
                <button key={s} type="button" aria-pressed={side === s} onClick={() => { setFl(s); setOpen(null); }}
                  style={{ ...bare, boxSizing: 'border-box', height: 40, padding: '0 16px', borderRadius: 10, background: side === s ? T.seg : 'transparent', display: 'inline-flex', alignItems: 'center', gap: 8, ...t15, fontWeight: 600, whiteSpace: 'nowrap', transition: 'background-color .18s ease' }}>
                  <Tri d={s === 'up' ? 1 : -1} s={5} />{s === 'up' ? 'Up' : 'Down'}<span style={{ fontWeight: 400, color: T.mu }}>{(s === 'up' ? ups : dns).length}</span>
                </button>
              ))}
            </div>
          </div>
          {!list.length && <p style={{ margin: 0, padding: '8px 0', fontSize: 17, lineHeight: '24px', color: T.mu }}>{side === 'up' ? 'Nothing is up today.' : 'Nothing is down today.'}</p>}
          {flg.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, color: T.mu }}>{side === 'up' ? 'Up 5% or more' : 'Down 5% or more'}</span>
              {flg.map((x) => <Thick key={x.t} n={x} open={open === x.t} {...rowP} />)}
            </div>
          )}
          {flg.length > 0 && rest.length > 0 && <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, color: T.mu, paddingTop: 6 }}>{side === 'up' ? 'Everything else that is up' : 'Everything else that is down'}</span>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {rest.map((x) => <Thin key={x.t} n={x} open={open === x.t} {...rowP} />)}
          </div>
        </section>

        <Allocation d={d} narrow={narrow} />

        <section aria-label="Book metrics" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><h2 style={h2}>Book metrics</h2><span style={{ ...t15, color: T.mu }}>The whole book, in plain words</span></div>
          <div style={{ borderRadius: 24, background: T.card, boxShadow: T.ring, padding: '4px 20px', display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr)' : 'repeat(2,minmax(0,1fr))', columnGap: 40 }}>
            {BM.map(([l, s, v], i) => (
              <div key={l} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, padding: '12px 0', borderTop: `1px solid ${i === 0 || (!narrow && i === 1) ? 'transparent' : T.hair}` }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                  <span style={{ ...t15, fontWeight: 600 }}>{l}</span>
                  <span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{s}</span>
                </div>
                <span style={{ flex: 'none', maxWidth: '48%', textAlign: 'right', ...t15, fontWeight: 600, textWrap: 'balance' } as CSSProperties}>{v}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
