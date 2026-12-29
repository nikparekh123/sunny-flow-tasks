// Allocation, in Planner while no company is picked (Nik, 29 December 2026). The same shares, bets and score as on the web's Allocation:
// equal columns, the biggest first, never more than eight, six in a small window. A press on a bet singles it out.
import { useLayoutEffect, useRef, useState } from 'react';
import { usePage } from '@/app/lib/data';
import { full, pct1 } from '@/app/lib/fmt';
import { useApp } from '@/app/lib/state';
import type { Data } from '@/app/sundial/CardData';

const MU = '#8B8E95', INK = '#E4E5E8', I2 = '#AEB1B8', GRAY = '74,77,83', H = 330, p1 = (x: number) => pct1(x, false);
const HUE = ['61,60,66', '58,49,45', '47,55,51', '45,53,63', '60,56,44', '56,48,58', '50,58,58'];
interface Col { k: string; t: string; now: number; was?: number; hue: string; L: [string, number][]; more?: string[] }
/** Every bet has a column, the largest of the companies on their own have one, the smallest go together. */
function cols(d: Data, most: number): Col[] {
  const all = d.bets.flatMap((b): Col[] => (b.id === 'own' ? b.ms.map((m) => ({ k: `own:${m[0]}`, t: m[0], now: m[1], hue: GRAY, L: [m] })) : [{ k: b.id, t: b.ms.length > 1 ? b.n ?? `Moves with ${b.ms[0][0]}` : b.ms[0][0], now: b.now, was: b.was, hue: HUE[(+b.id.slice(1) - 1) % HUE.length], L: b.ms }])).sort((a, b) => b.now - a.now);
  if (all.length <= most) return all;
  const alone = all.filter((c) => c.k.startsWith('own:')), small = alone.slice(-(all.length - most + 1)); if (small.length < 2) return all;
  const keep = all.filter((c) => !small.includes(c)), sum = small.reduce((a, c) => a + c.now, 0), left = 100 - keep.reduce((a, c) => a + Math.round(c.now * 10) / 10, 0), now = Math.abs(left - sum) < 0.5 ? left : sum;   // the last one takes what rounding leaves over
  return [...keep, { k: 'rest', t: `${small.length} more`, now, hue: GRAY, L: [[`${small.length} more`, now]], more: small.map((c) => c.t) }];
}
export default function Allocation() {
  const { acct } = useApp(), { data } = usePage<Data>(acct, 'sundial'), box = useRef<HTMLElement>(null), [w, setW] = useState(900), [sel, setSel] = useState<string | null>(null);
  useLayoutEffect(() => { const e = box.current; if (!e) return; const f = () => { if (e.clientWidth) setW(e.clientWidth); }; f(); const o = new ResizeObserver(f); o.observe(e); return () => o.disconnect(); }, [!data]);   // eslint-disable-line react-hooks/exhaustive-deps
  const C = data ? cols(data, w < 760 ? 6 : 8) : []; if (!data || !C.length) return <section ref={box} style={{ flex: 1 }} />;
  const kk = H / Math.max(1, C[0].now), high = (c: Col) => c.L.reduce((a, m) => a + Math.max(3, m[1] * kk - 2) + 2, 0), room = !C.some((c, i) => (i + 1) / C.length > 1 - 200 / w && high(c) > H - 116), one = sel && C.some((c) => c.k === sel) ? sel : null;
  const [cor, corWas] = data.corr, [n, was] = data.score ?? [null, null], G = data.calls, note = `${G.length ? `${G.length > 1 ? `${G.slice(0, -1).join(', ')} and ${G[G.length - 1]}` : G[0]} ${G.length > 1 ? 'are calls only, so they are' : 'is calls only, so it is'} not here. ` : ''}Click a bet to single it out.`;
  const t = (size: number, line: number, color = MU, weight = 400) => ({ fontSize: size, lineHeight: `${line}px`, fontWeight: weight, color });
  return <section ref={box} aria-label="Allocation" className="ms-al" style={{ minWidth: 0 }}>
    <h3 style={{ margin: '0 0 14px', ...t(17, 24, INK, 600) }}>Allocation <span style={{ marginLeft: 6, ...t(15, 21) }}>{full(data.shares)} in shares, by the bets they make</span></h3>
    <div style={{ position: 'relative', borderRadius: 22, background: '#1A1B1E', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.085)', padding: '24px 24px 22px' }}>
      <div style={room ? { position: 'absolute', right: 24, top: 22, textAlign: 'right' } : { marginBottom: 22 }}>
        {n != null && <><div style={t(13, 18)}>Real bets, your score</div><div style={t(28, 36, INK, 600)}>{n.toFixed(1)}</div></>}
        {was != null && <div style={t(13, 18)}>was {was.toFixed(1)} yesterday</div>}
        {cor != null && <div style={t(13, 18)}>Correlation {cor.toFixed(2)}{corWas != null ? `, was ${corWas.toFixed(2)}` : ''}.</div>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${C.length},minmax(0,1fr))`, gridTemplateRows: `${H}px auto`, gap: '12px 10px' }}>
        {C.map((c) => { const on = one === c.k, also = c.more ?? c.L.filter((m, i) => c.L.length > 1 && i > 0 && m[1] * kk - 2 < 15).map((m) => m[0]); return (
          <button key={c.k} type="button" aria-pressed={on} aria-label={`${c.t}, ${p1(c.now)}${c.L.length > 1 ? `: ${c.L.map((m) => `${m[0]} ${p1(m[1])}`).join(', ')}` : also.length ? `: ${also.join(', ')}` : ''}`} onClick={() => setSel(on ? null : c.k)} style={{ all: 'unset', cursor: 'default', minWidth: 0, gridRow: 'span 2', display: 'grid', gridTemplateRows: 'subgrid', opacity: one && !on ? 0.3 : 1, transition: 'opacity .25s ease' }}>
            <span style={{ alignSelf: 'end', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, containerType: 'inline-size' }}>
              {c.L.map((m) => { const h = Math.max(3, m[1] * kk - 2), big = h >= 40; return <span key={m[0]} style={{ boxSizing: 'border-box', height: h, borderRadius: h < 12 ? 2 : big ? 9 : 6, background: `rgb(${c.hue})`, padding: big ? '9px 8px' : '0 8px', display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: big ? 'flex-start' : 'center', overflow: 'hidden', ...t(12, 15, INK, 500) }}>
                {h >= 15 && <><Fit t={m[0]} /><span className="ms-pc" style={{ flex: 'none', color: I2, fontWeight: 400 }}>{p1(m[1])}</span></>}
              </span>; })}
            </span>
            <span style={{ alignSelf: 'start', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <span style={t(17, 24, INK, 600)}>{p1(c.now)}</span><span style={t(13, 18, INK, 500)}>{c.t}</span>
              {c.was != null && <span style={{ marginTop: 2, ...t(12, 16) }}>was {p1(c.was)} at buy</span>}
              {also.length > 0 && <span style={{ marginTop: 2, overflowWrap: 'break-word', ...t(12, 16) }}>also {also.join(', ')}</span>}
            </span>
          </button>); })}
      </div>
      <div style={{ marginTop: 18, ...t(13, 18) }}>{note}</div>
    </div>
  </section>;
}
/** A name is never cut. Where it does not fit beside its number, the number goes under it, or out where there is no height for it. */
function Fit({ t }: { t: string }) {
  const r = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const e = r.current, p = e?.nextElementSibling as HTMLElement | null, b = e?.parentElement; if (!e || !p || !b) return;
    const f = () => { if (!b.clientWidth) return; p.style.display = ''; e.style.visibility = ''; const room = b.clientWidth - 16, beside = e.offsetWidth + p.offsetWidth + 6 <= room, under = !beside && b.clientHeight >= 48; b.style.flexDirection = under ? 'column' : ''; b.style.justifyContent = under ? 'flex-start' : 'space-between'; b.style.gap = under ? '1px' : '6px'; if (!beside && !under) p.style.display = 'none'; if (e.offsetWidth > room + 1) e.style.visibility = 'hidden'; };
    f(); const o = new ResizeObserver(f); o.observe(b); return () => o.disconnect();
  }, [t]);
  return <span ref={r} style={{ flex: 'none', whiteSpace: 'nowrap' }}>{t}</span>;
}
