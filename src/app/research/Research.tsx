// Research: one tile per company, sized by how much is going on. Each tile turns over three facts. A tile opens the company.
import { memo, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePage, warm } from '../lib/data';
import { pct, price } from '../lib/fmt';
import { useApp, type Acct } from '../lib/state';
import { cx, useCss } from '../ui/style';

type Size = 'big' | 'wide' | 'tall' | 'sm';
interface Fact { l: string; v: string; x?: number; pop?: 'g' | 'r' }
interface Tile { t: string; n: string; z: Size; bet: string; tint: string; you: string; price: number; move: number; f: Fact[]; fl: string; ind: string; say?: string; sp?: number[] }
interface Data { day: string; when: string; fairs: number; tiles: Tile[]; more: { t: string; n: string; ind: string; price: number; move: number }[] }

const DOT = { b0: '#8FA9DB', b1: '#8FC0C2', b2: '#CDB48A', b3: '#B79FDC', b4: '#D3A0B4', b5: '#DDA17F', b6: '#B9BB8A', b7: '#86B8D3', b8: '#CBA3C9', b9: '#A9ABAF' } as Record<string, string>;
const CSS = `@keyframes rsCyc{0%{opacity:0;transform:translateY(8px)}5%{opacity:1;transform:none}30%{opacity:1;transform:none}35%{opacity:0;transform:translateY(-8px)}100%{opacity:0}}
.rs-t{position:absolute;left:0;right:0;bottom:0;opacity:0;animation:rsCyc 9s infinite}.rs-one .rs-t{opacity:1;animation:none}
@keyframes rsIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
.app .rs-tile{animation:rsIn .5s cubic-bezier(.2,.7,.2,1) both;transition:filter .22s ease,scale .2s ease}.rs-tile:hover{filter:brightness(1.12)}.app .rs-tile:focus-visible{outline-offset:3px;border-radius:28px!important}
.rs-find:focus-within{box-shadow:0 0 0 2px #E4E5E8}.rs-find input:focus-visible{outline:none!important}.rs-find input::placeholder{color:#AAADB4;opacity:1}.rs-find input::-webkit-search-cancel-button{display:none}
@media (prefers-reduced-motion:reduce){.rs-t:first-child{opacity:1}}`;
const INK = '#E4E5E8', MU = '#8B8E95', TINT = 'rgba(255,255,255,.12)', CARD = '#1A1B1E', G = '#8CB29B', R = '#D0868A';
const SPAN: Record<Size, [number, number]> = { big: [2, 2], wide: [2, 1], tall: [1, 2], sm: [1, 1] };
/** Type and room for each size, from the design. */
const LOOK: Record<Size, { pad: string; n: [number, number]; v: [number, number]; th: number }> = {
  big: { pad: '24px 26px 20px', n: [24, 32], v: [40, 46], th: 64 }, wide: { pad: '24px 26px 20px', n: [22, 28], v: [32, 36], th: 54 },
  tall: { pad: '24px 20px 20px', n: [22, 28], v: [28, 36], th: 54 }, sm: { pad: '20px 20px 18px', n: [17, 22], v: [24, 28], th: 46 },
};
const tone = (x?: number) => (x == null || !x ? INK : x > 0 ? G : R);
const spark = (v: number[]) => { const lo = Math.min(...v), hi = Math.max(...v); return v.map((y, i) => `${i ? 'L' : 'M'}${((i / (v.length - 1)) * 300).toFixed(1)} ${(64 - ((y - lo) / (hi - lo || 1)) * 58).toFixed(1)}`).join(''); };

/** While he looks, order, sizes and which facts turn stay as they were: only the numbers change. A new day starts over. */
const seen = new Map<Acct, { day: string; tiles: Tile[] }>();
function steady(acct: Acct, d: Data): Tile[] {
  const was = seen.get(acct), by = new Map(d.tiles.map((t) => [t.t, t]));
  if (!was || was.day !== d.day || was.tiles.length !== d.tiles.length || was.tiles.some((t) => !by.has(t.t))) { seen.set(acct, { day: d.day, tiles: d.tiles }); return d.tiles; }
  const tiles = was.tiles.map((o) => { const n = by.get(o.t)!, f = o.f.map((x) => n.f.find((y) => y.l === x.l) ?? x); return { ...n, z: o.z, say: o.z === 'big' ? n.say ?? o.say : undefined, sp: o.z === 'big' ? n.sp ?? o.sp : undefined, f }; });
  seen.set(acct, { day: d.day, tiles });
  return tiles;
}
const FILTERS = [['all', 'All'], ['e', 'Reporting soon'], ['u', 'Under fair value'], ['m', 'Moving today']] as const;
// the picked filter and the words typed stay when he opens a company and comes back
let keptF: string = 'all', keptQ = '';

export default function Research() {
  const { acct } = useApp(), { data: now } = usePage<Data>(acct, 'research'), nav = useNavigate(), last = useRef<{ acct: Acct; d: Data } | null>(null);
  const [f, setF] = useState(keptF), [q, setQ] = useState(keptQ);
  useCss('research', CSS);
  if (now) last.current = { acct, d: now };
  const d = last.current?.d ?? null, of = last.current?.acct ?? acct, tiles = useMemo(() => (d ? steady(of, d) : []), [d, of]);
  const open = useRef((t: string) => nav(`/research/${t}`)); open.current = (t) => nav(`/research/${t}`);
  const go = useRef((t: string) => open.current(t)), near = useRef((t: string) => warm(acct, `company:${t}`)); near.current = (t) => warm(acct, `company:${t}`);
  const s = q.trim().toLowerCase(), hit = (x: { t: string; n: string; ind: string }) => x.t.toLowerCase().startsWith(s) || x.n.toLowerCase().includes(s) || x.ind.toLowerCase().includes(s);
  const L = tiles.filter((t) => (f === 'all' || t.fl.includes(f)) && (!s || hit(t))), more = s && f === 'all' && d ? d.more.filter(hit) : [];
  const pick = (k: string) => { keptF = k; setF(k); }, type = (v: string) => { keptQ = v; setQ(v); };
  const none = !d || L.length || more.length ? '' : s ? `We couldn’t find ${q.trim()}. Check the spelling.` : f === 'e' ? 'No company reports in the next 14 days.' : f === 'u' ? (d.fairs ? 'No price is under its fair value.' : 'No fair values are set yet.') : `Nothing moved 3% or more ${d.when === 'today' ? 'today' : `on ${d.when}`}.`;
  return (
    <div style={{ boxSizing: 'border-box', maxWidth: 1440, margin: '0 auto', padding: '78px 48px 112px', color: INK, fontVariantNumeric: 'tabular-nums' }} data-screen-label="Research">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingBottom: 40 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h1 style={{ margin: 0, fontSize: 32, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.01em' }}>Research</h1>
            <span style={{ fontSize: 15, lineHeight: '20px', color: MU }}>{d ? `${d.tiles.length} ${d.tiles.length === 1 ? 'company' : 'companies'}` : '\u00a0'}</span>
          </div>
          <label className="rs-find" style={{ boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, width: 320, height: 44, padding: '0 16px', borderRadius: 999, background: TINT, color: '#AAADB4', cursor: 'text' }}>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" style={{ flex: 'none', display: 'block' }}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.8-3.8" /></svg>
            <input type="search" value={q} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') type(''); else if (e.key === 'Enter' && s) { const x = L[0] ?? more[0]; if (x) go.current(x.t); } }} placeholder="Find any company" aria-label="Find any company" autoComplete="off" spellCheck={false}
              style={{ all: 'unset', flex: 1, minWidth: 0, fontSize: 15, lineHeight: '20px', color: INK }} />
          </label>
        </div>
        <div role="group" aria-label="Show" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {FILTERS.map(([k, l]) => { const on = f === k; return (
            <button key={k} type="button" aria-pressed={on} onClick={() => pick(k)} style={{ all: 'unset', cursor: 'pointer', boxSizing: 'border-box', display: 'inline-flex', alignItems: 'baseline', gap: 6, padding: '8px 15px', borderRadius: 999, fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap', background: on ? INK : TINT, color: on ? CARD : INK }}>
              {k === 'm' && d && d.when !== 'today' ? `Moving ${d.when}` : l}<span style={{ fontWeight: 400, opacity: 0.7 }}>{d ? tiles.filter((t) => k === 'all' || t.fl.includes(k)).length : ''}</span>
            </button>); })}
        </div>
        {none ? <span role="status" style={{ fontSize: 15, lineHeight: '22px', color: MU }}>{none}</span> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,minmax(0,1fr))', gridAutoRows: 172, gridAutoFlow: 'dense', gap: 12 }} aria-busy={!d}>
            {!d && SHAPES.map((z, i) => <span key={i} style={{ gridColumn: `span ${SPAN[z][0]}`, gridRow: `span ${SPAN[z][1]}`, borderRadius: 28, background: CARD }} />)}
            {L.map((t, i) => <One key={t.t} t={t} i={i} go={go} near={near} />)}
            {more.map((m, i) => <One key={m.t} i={L.length + i} go={go} near={near} t={{ ...m, z: 'sm', bet: m.ind || m.t, tint: 'b9', you: '', fl: '', f: [{ l: d!.when === 'today' ? 'Today' : d!.when, v: pct(m.move), x: Math.sign(m.move) }, { l: 'Price', v: price(m.price) }] }} />)}
          </div>
        )}
      </div>
    </div>
  );
}
const SHAPES: Size[] = ['big', 'wide', 'tall', 'big', 'wide', 'tall', 'wide', 'tall', 'wide', 'tall', ...Array.from({ length: 12 }, () => 'sm' as Size)];
type Go = { current: (t: string) => void };
const One = memo(function One({ t, i, go, near }: { t: Tile; i: number; go: Go; near: Go }) {
  const z = LOOK[t.z], [cs, rs] = SPAN[t.z], big = t.z === 'big', tall = t.z === 'tall', off = (i * 1.37) % 3, mu = '#AAADB4';
  return (
    <button type="button" className="rs-tile" onClick={() => go.current(t.t)} onPointerEnter={() => near.current(t.t)} onFocus={() => near.current(t.t)} aria-label={`${t.n}, open its page`} style={{ all: 'unset', cursor: 'pointer', boxSizing: 'border-box', gridColumn: `span ${cs}`, gridRow: `span ${rs}`, display: 'flex', flexDirection: 'column', borderRadius: 28, overflow: 'hidden', background: CARD, animationDelay: `${(i * 0.04).toFixed(2)}s`, minWidth: 0 }}>
      <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10, padding: z.pad, minHeight: 0 }}>
        <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span style={{ fontSize: z.n[0], lineHeight: `${z.n[1]}px`, fontWeight: 600, letterSpacing: '-.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{t.n}</span>
          <span style={{ fontSize: 12, lineHeight: '16px', color: mu, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><span aria-hidden="true" style={{ display: 'inline-block', width: 7, height: 7, marginRight: 7, borderRadius: '50%', verticalAlign: 1, background: DOT[t.tint] ?? DOT.b9 }} />{t.z === 'wide' ? `${t.bet} · ${t.you}` : t.bet}</span>
        </span>
        {/* a sentence of three lines (narrow window) takes its room from the small chart, never from the number */}
        {big && <span style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 6, flexShrink: 1, minHeight: 0 }}>
          <span style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.02em', flex: 'none', textWrap: 'pretty' as never }}>{t.say}</span>
          {t.sp && <svg aria-hidden="true" viewBox="0 0 300 70" preserveAspectRatio="none" style={{ display: 'block', width: '100%', height: 70, minHeight: 0, flexShrink: 1, overflow: 'visible' }}><path d={spark(t.sp)} fill="none" stroke="#AEB1B8" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" /></svg>}
        </span>}
        <span className={cx(t.f.length === 1 && 'rs-one')} style={{ marginTop: 'auto', position: 'relative', height: z.th, ...(big ? { minHeight: 52, flexShrink: 1000 } : null) }}>
          {t.f.map((x, k) => (
            <span key={x.l} className="rs-t" style={{ animationDelay: `${(k * 3 - off - 0.5).toFixed(2)}s`, display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 12, lineHeight: '16px', color: mu, whiteSpace: 'nowrap' }}>{x.l}</span>
              <span style={{ fontSize: z.v[0], lineHeight: `${z.v[1]}px`, fontWeight: 600, letterSpacing: '-.03em', whiteSpace: 'nowrap', color: x.pop === 'g' ? '#00ECA0' : x.pop === 'r' ? '#FF3D52' : tone(x.x) }}>{x.v}</span>
            </span>
          ))}
        </span>
      </span>
      {(big || tall) && <span style={{ display: 'flex', flexDirection: tall ? 'column' : 'row', alignItems: tall ? 'flex-start' : 'center', justifyContent: 'space-between', gap: '2px 10px', padding: tall ? '14px 20px 16px' : '14px 26px 16px', background: '#222327', fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap' }}>
        <span style={{ color: mu }}>{price(t.price)} <span style={{ fontWeight: 600, color: tone(t.move) }}>{pct(t.move)}</span></span><span style={{ fontWeight: 600 }}>{t.you}</span>
      </span>}
    </button>
  );
});
