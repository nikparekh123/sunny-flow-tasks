// What the parts of the lower Home page share: colors, headings, and the small drawings (lines, tile maps, dot rows).
import type { CSSProperties, ReactNode } from 'react';
import type { Moment } from '../lib/days';
import { pct1 } from '../lib/fmt';

export const T = {
  page: 'rgb(16,17,19)', card: 'rgb(26,27,30)', viz: 'rgb(20,21,24)', ink: 'rgb(228,229,232)', ink2: 'rgb(174,177,184)', mu: 'rgb(139,142,149)',
  up: 'rgb(140,178,155)', dn: 'rgb(208,134,138)', upF: 'rgb(123,163,134)', dnF: 'rgb(218,144,146)', up2: 'rgba(123,163,134,0.42)', dn2: 'rgba(218,144,146,0.42)',
  hair: 'rgba(255,255,255,0.08)', hair2: 'rgba(255,255,255,0.22)', trk: 'rgba(255,255,255,0.12)', ring: 'inset 0 0 0 1px rgba(255,255,255,.06)', hi: 'rgba(255,255,255,0.045)', soft: 'rgba(255,255,255,0.3)',
  dark: 'linear-gradient(145deg, rgb(35,36,40), rgb(24,25,28))', tile: 'rgb(45,46,51)', tileMu: 'rgb(202,204,209)', blue: 'rgb(118,131,165)',
  g: 'rgb(0,236,160)', r: 'rgb(255,61,82)', y: 'rgb(255,240,0)',
} as const;
/** The nine quiet grays of the bets, and the panel each one opens (background, tiles, small words). */
const DOTS = ['212,213,218', '173,177,184', '179,176,184', '155,160,162', '184,181,176', '151,161,157', '169,166,158', '176,161,166'];
const PANEL = [['55,57,62', '81,83,90', '227,228,231'], ['49,51,56', '68,70,76', '221,222,225'], ['49,51,56', '68,70,76', '214,216,220'], ['46,48,52', '62,64,70', '207,209,214'], ['50,51,56', '68,70,76', '214,216,220'], ['46,47,52', '62,63,69', '207,208,213'], ['47,48,53', '63,65,71', '219,218,214'], ['48,49,54', '65,67,73', '211,212,217']];
export const dot = (i: number, kind?: string) => `rgb(${kind === 'c' ? '129,132,139' : DOTS[i % 8]})`;
export const panel = (i: number) => { const [bg, bg2, mu] = PANEL[i % 8].map((c) => `rgb(${c})`); return { bg, bg2, mu }; };
/** The color of a signed number: by its sign as written, so a move that rounds to 0.0% stays plain. */
export const tint = (v: number | null | undefined, dp = 1) => { const n = v == null ? 0 : +v.toFixed(dp); return n > 0 ? T.up : n < 0 ? T.dn : T.ink; };
export const sideC = (z?: number) => (z === 1 ? T.up : z === -1 ? T.dn : T.ink);
/** The same on the lighter gray panels, where the two colors need more light to be read. */
export const sideL = (z?: number) => (z === 1 ? 'rgb(172,207,186)' : z === -1 ? 'rgb(242,190,193)' : T.ink);

// Versions of the package: `d.V[moment]`, shared parts beside it. See supabase/functions/sunny-pages/blend.ts.
export type Pack = Record<string, any>;
export interface Part { d: Pack; v: Pack; mo: Moment; hide: boolean }
export const cos = (n: number) => `${n} ${n === 1 ? 'company' : 'companies'}`;
/** The move of a company for the version shown: before the bell, the last session, or the week. */
export const mvOf = (c: any[], k: string): number | null => c[k === 'p' ? 4 : k === 'w' ? 6 : 5];

const lab = Array.from({ length: 16 }, (_, i) => `.hn-ma:has(.hn-lab${i}:hover,.hn-lab${i}:focus-visible) .hn-b:not(.hn-m${i}){opacity:.07}.hn-rl:has(.hn-lab${i}:hover,.hn-lab${i}:focus-visible) .hn-k${i}{opacity:1}`).join('');
export const CSS = `@keyframes hnIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}.hn-in{animation:hnIn .35s cubic-bezier(.2,.7,.2,1) both}
@keyframes hnWipe{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}.hn-wipe{animation:hnWipe 2.2s cubic-bezier(.3,.6,.2,1) both}
@keyframes hnFlow{to{stroke-dashoffset:-48}}.hn-flow{stroke-dasharray:2 22;animation:hnFlow 2.8s linear infinite}
.hn-b{transition:opacity .2s ease}.hn-k{opacity:0;transition:opacity .2s ease}.hn-base{transition:opacity .2s ease}.hn-rl:has(.hn-lab:hover,.hn-lab:focus-visible) .hn-base{opacity:.18}.hn-lab{cursor:default}${lab}
.hn-nm{transition:transform .15s ease}.hn-nm:hover{transform:scale(1.06);z-index:3}
.hn-q{appearance:none;background:none;border:0;padding:0;margin:0;font:inherit;color:inherit;text-align:left;cursor:pointer;position:absolute;width:0;height:0;top:38px;transition:opacity .2s ease}.hn-q:hover{z-index:6}.app .hn-q:focus-visible{outline:none!important;z-index:6}.hn-q:focus-visible .hn-chip{outline:2px solid rgb(228,229,232);outline-offset:2px}
@keyframes hnSm{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}.hn-sm{animation:hnSm .28s ease both}
@keyframes hnSlide{from{transform:translateX(var(--dx))}to{transform:none}}@keyframes hnSlide2{from{transform:translateX(var(--dx))}to{transform:none}}.hn-slA,.hn-slB{animation:hnSlide 1.5s cubic-bezier(.3,.7,.2,1) both}.hn-slB{animation-name:hnSlide2}
@keyframes hnHalo{0%{transform:scale(.75);opacity:.95}100%{transform:scale(1.4);opacity:0}}.hn-halo{animation:hnHalo 1.9s ease-out infinite}
.hn-hs{overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x proximity;scrollbar-width:none;min-width:0}.hn-hs::-webkit-scrollbar{display:none}.hn-hs>*{scroll-snap-align:start}
@media (prefers-reduced-motion:reduce){.hn-in,.hn-sm,.hn-slA,.hn-slB,.hn-halo,.hn-wipe,.hn-flow{animation:none!important}.hn-flow{display:none}}`;

const sub: CSSProperties = { fontSize: 15, lineHeight: '20px', color: T.mu };
/** The opening of a chapter: a small line, a big one, and a quieter one under it. */
export function Chapter({ k, t, h, p, gap }: { k: string; t: string; h: string; p?: string; gap?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, color: T.mu }}>{k}{t}</span>
      <h2 style={{ margin: 0, maxWidth: gap ? 900 : 1000, fontSize: gap ? 40 : 52, lineHeight: gap ? '50px' : '58px', fontWeight: 700, letterSpacing: gap ? '-.03em' : '-.035em', textWrap: 'balance' }}>{h}</h2>
      {p && <p style={{ margin: 0, maxWidth: 820, fontSize: gap ? 20 : 22, lineHeight: gap ? '30px' : '32px', color: T.mu, textWrap: 'pretty' }}>{p}</p>}
    </div>
  );
}
/** One part of a chapter: its heading, a few quiet words beside it, and what it shows. `small` is the lighter heading. */
export function Block({ t, s, small, children }: { t: string; s?: ReactNode; small?: boolean; children: ReactNode }) {
  const H = small ? 'h2' : 'h3';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <H style={{ margin: 0, ...(small ? { fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.01em' } : { fontSize: 24, lineHeight: '30px', fontWeight: 700, letterSpacing: '-.02em' }) }}>{t}</H>
        {s && <span style={sub}>{s}</span>}
      </div>
      {children}
    </div>
  );
}

/** A line of values in a box of W by H, with its straight trend. */
export function line(a: number[] | null | undefined, W: number, H: number, pad: number) {
  if (!a || a.length < 2) return null;
  const lo = Math.min(...a), hi = Math.max(...a), sp = hi - lo || 1, n = a.length, X = (i: number) => (i / (n - 1)) * W, Y = (v: number) => pad + ((hi - v) / sp) * (H - 2 * pad);
  let sx = 0, sy = 0, sxy = 0, sxx = 0; a.forEach((v, i) => { sx += i; sy += v; sxy += i * v; sxx += i * i; });
  const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), c = (sy - b * sx) / n;
  return { sp: `M${a.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' L')}`, tr: `M0 ${Y(c).toFixed(1)} L${W} ${Y(c + b * (n - 1)).toFixed(1)}`, up: b >= 0, end: `${((Y(a[n - 1]) / H) * 100).toFixed(1)}%` };
}
const f1 = (v: number) => v.toFixed(1);
// two half circles; the width is twice the rounded radius, else a big one comes out taller than wide
export const circ = (x: number, y: number, r: number) => { const q = f1(r), w = f1(2 * +q); return `M${f1(x - +q)} ${f1(y)}a${q} ${q} 0 1 0 ${w} 0a${q} ${q} 0 1 0 -${w} 0`; };
const cl = (v: number, m: number) => Math.max(-m, Math.min(m, v));
/** Dots on one line, stacked where they meet: the ones at or above zero, and the ones below. */
export function lane(vals: number[], x0: number, half: number, y0: number, bw: number, r: number): [string, string] {
  const used: Record<number, number> = {}; let A = '', B = '';
  [...vals].sort((p, q) => p - q).forEach((v0) => { const v = cl(v0, 39), bin = Math.round((x0 + (v / 40) * half) / bw), n = used[bin] || 0; used[bin] = n + 1; const c = circ(bin * bw, y0 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * bw, r); if (v0 >= 0) A += c; else B += c; });
  return [A, B];
}
/** Up is green, down is red, deeper with the size of the move. */
const heat = (v: number | null) => (v == null ? T.trk : `rgba(${v >= 0 ? '123,163,134' : '218,144,146'},${(0.12 + Math.min(1, Math.abs(v) / 6) * 0.36).toFixed(2)})`);
interface Box { x: number; y: number; w: number; h: number }
/** Tiles sized by value that fill a box, as square as they can be. */
function tiles<I extends { v: number }>(items: I[], W: number, H: number): (I & Box)[] {
  const tot = items.reduce((a, b) => a + b.v, 0), out: (I & Box)[] = []; let rest = items.map((it) => ({ it, a: (it.v * W * H) / tot })), x = 0, y = 0, w = W, hh = H;
  while (rest.length) {
    const sd = Math.min(w, hh), worst = (r: typeof rest) => { const sm = r.reduce((a, b) => a + b.a, 0), A = r.map((q) => q.a); return Math.max((sd * sd * Math.max(...A)) / (sm * sm), (sm * sm) / (sd * sd * Math.min(...A))); };
    const row = [rest[0]]; let i = 1; while (i < rest.length && worst([...row, rest[i]]) <= worst(row)) { row.push(rest[i]); i++; }
    const tk = row.reduce((a, b) => a + b.a, 0) / sd; let o = 0;
    row.forEach((q) => { const l = q.a / tk; out.push({ ...q.it, ...(w >= hh ? { x, y: y + o, w: tk, h: l } : { x: x + o, y, w: l, h: tk }) }); o += l; });
    if (w >= hh) { x += tk; w -= tk; } else { y += tk; hh -= tk; } rest = rest.slice(i);
  }
  return out;
}
/** A name at the size that fits its tile, on one line or two, or nothing. */
function fit(s: string, w: number, h: number) {
  const W = w - 8, ww = (x: string, f: number) => x.length * f * 0.575;
  for (const f of [13, 12, 11]) if (ww(s, f) <= W && f * 1.25 <= h - 4) return { t: s, f, n: 1 };
  const P = s.split(' '); if (P.length > 1) for (const f of [12, 11]) for (let i = 1; i < P.length; i++) if (Math.max(ww(P.slice(0, i).join(' '), f), ww(P.slice(i).join(' '), f)) <= W && f * 2.5 <= h - 4) return { t: s, f, n: 2 };
  return { t: '', f: 11, n: 0 };
}
export interface Tile { s: string; v: number; p: number | null; tip: string }
/** A map of tiles, 400 by 250 at its base. Company names shrink to fit; `tick` shows short symbols instead. */
export function TileMap({ items, tick }: { items: Tile[]; tick?: boolean }) {
  return (
    <div style={{ position: 'relative', width: '100%', height: 250 }}>
      {tiles([...items].sort((a, b) => b.v - a.v), 400, 250).map((o) => {
        const ft = tick ? { t: o.w > 34 && o.h > 18 ? o.s : '', f: 13, n: 1 } : fit(o.s, o.w - 4, o.h - 4), big = tick ? o.w > 52 && o.h > 36 : ft.n > 0 && o.w > 48 && o.h > ft.n * ft.f * 1.25 + 22;
        return (
          <span key={o.s} title={o.tip} className="hn-nm" style={{ position: 'absolute', boxSizing: 'border-box', left: `${((o.x / 400) * 100).toFixed(2)}%`, top: `${((o.y / 250) * 100).toFixed(2)}%`, width: `${((o.w / 400) * 100).toFixed(2)}%`, height: `${((o.h / 250) * 100).toFixed(2)}%`, padding: 2 }}>
            <span style={{ boxSizing: 'border-box', width: '100%', height: '100%', borderRadius: 8, background: heat(o.p), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', color: T.ink }}>
              <span style={{ fontSize: ft.f, lineHeight: 1.25, fontWeight: 600, letterSpacing: tick ? '.01em' : 0, textAlign: 'center' }}>{ft.t}</span>
              <span style={{ fontSize: 12, lineHeight: 1.25 }}>{big && o.p != null ? pct1(o.p) : ''}</span>
            </span>
          </span>
        );
      })}
    </div>
  );
}
/** A card of the two sideways rows (sectors, his companies): title, a few words, the move, and its map. */
export function MapCard({ t, s, mv, dotC, children }: { t: string; s: string; mv: number | null; dotC?: string; children: ReactNode }) {
  return (
    <div className="hp-card" style={{ flex: 'none', width: 440, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, padding: 20, borderRadius: 28, background: T.card, boxShadow: T.ring }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 }}>
        <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 20, lineHeight: '26px', fontWeight: 700, letterSpacing: '-.02em', whiteSpace: 'nowrap' }}>{dotC && <span aria-hidden="true" style={{ flex: 'none', width: 10, height: 10, borderRadius: 3, background: dotC }} />}{t}</span>
          <span style={{ fontSize: 13, lineHeight: '18px', color: T.mu, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s}</span>
        </span>
        <span style={{ fontSize: 24, lineHeight: '32px', fontWeight: 700, letterSpacing: '-.02em', color: tint(mv) }}>{mv == null ? '' : pct1(mv)}</span>
      </div>
      {children}
    </div>
  );
}
/** Label over value over a few words: the small facts in cards. */
export function Fact({ l, v, s, mu, c }: { l: string; v: string; s: string; mu: string; c?: string }) {
  const small: CSSProperties = { fontSize: 12, lineHeight: '16px', color: mu, textWrap: 'pretty' };
  return (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
      <span style={small}>{l}</span>
      <span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: c }}>{v}</span>
      <span style={small}>{s}</span>
    </span>
  );
}
