// Performance, only on the Mac: he drags between two dates on the web's own chart and sees what that time made, with every part.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { usd } from '@/app/lib/fmt';
import { useApp } from '@/app/lib/state';
import type { Feed } from '@/app/performance/PerfChart';

export default function Span({ feed, box }: { feed: RefObject<Feed>; box: RefObject<HTMLDivElement> }) {
  useApp();   // hidden amounts change the words
  const [at, setAt] = useState<[number, number] | null>(null), el = useRef<HTMLDivElement>(null), from = useRef<number | null>(null), id = useRef(''), [, turn] = useState(0);
  const F = feed.current!, m = F.D.length - 1, X1 = () => Number(box.current?.dataset.x1) || (box.current?.clientWidth ?? 0) - 26, day = (x: number) => Math.round((Math.max(0, Math.min(X1(), x)) / X1()) * m);
  useEffect(() => { if (id.current !== F.id) { id.current = F.id; setAt(null); } });   // another question, another chart
  useEffect(() => { const o = new ResizeObserver(() => turn((n) => n + 1)); o.observe(box.current!); return () => o.disconnect(); }, [box]);
  const clear = useCallback(() => setAt(null), []);
  useEffect(() => { const on = () => { clear(); box.current?.dispatchEvent(new PointerEvent('pointerleave')); }; window.addEventListener('mac-on', on); return () => window.removeEventListener('mac-on', on); }, [clear, box]);   // back on the page, it opens clean: no card, no pointed date
  useEffect(() => {
    const b = box.current!; const x = (e: PointerEvent) => e.clientX - b.getBoundingClientRect().left; let last = -1;
    const down = (e: PointerEvent) => { if (e.button || x(e) > X1() + 6) return; from.current = day(x(e)); last = from.current; setAt(null); b.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (from.current == null) return; const d = day(x(e)); if (d === last) return; last = d; setAt(Math.abs(d - from.current) < 2 ? null : d < from.current ? [d, from.current] : [from.current, d]); };
    const up = () => { from.current = null; }, key = (e: KeyboardEvent) => { if (e.key === 'Escape') setAt(null); };
    b.addEventListener('pointerdown', down); b.addEventListener('pointermove', move); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); window.addEventListener('keydown', key);
    return () => { b.removeEventListener('pointerdown', down); b.removeEventListener('pointermove', move); b.removeEventListener('pointerup', up); b.removeEventListener('pointercancel', up); window.removeEventListener('keydown', key); };
  }); // eslint-disable-line react-hooks/exhaustive-deps -- the number of days changes with his question
  const W = box.current?.clientWidth ?? 0, w = X1();
  useLayoutEffect(() => { const c = el.current; if (c && at) { const l = (at[0] / m) * w, r = (at[1] / m) * w; c.style.left = `${r + 16 + 252 <= W ? r + 16 : l - 16 - 252 >= 0 ? l - 16 - 252 : Math.max(0, r - 16 - 252)}px`; } });
  if (!at || !F.L.length || at[1] > m) return null;
  const l = (at[0] / m) * w, r = (at[1] / m) * w, d = (v: number[]) => (v[Math.min(at[1], v.length - 1)] ?? 0) - (v[Math.min(at[0], v.length - 1)] ?? 0), all = F.L.find((x) => x.main), P = [...F.parts].sort((a, b) => d(b.v) - d(a.v)), V = F.L.filter((x) => x.dot);
  const sum = all ? d(all.v) : 0, bot = F.sticks.length ? 100 : 34;
  return <>
    <div aria-hidden="true" style={{ position: 'absolute', left: l, width: r - l, top: 22, bottom: bot, boxSizing: 'border-box', background: 'rgba(228,229,232,.06)', borderLeft: '1px solid rgba(228,229,232,.45)', borderRight: '1px solid rgba(228,229,232,.45)', pointerEvents: 'none' }} />
    <div ref={el} role="status" className="mac-span" onClick={clear} style={{ position: 'absolute', top: 22, width: 252, boxSizing: 'border-box', padding: '16px 18px', borderRadius: 18, background: 'rgba(44,45,50,.94)', color: '#E4E5E8', pointerEvents: 'none', zIndex: 3 }}>
      <div style={{ fontSize: 13, lineHeight: '18px', color: '#AEB1B8' }}>{F.D[at[0]]} to {F.D[at[1]] === 'Now' ? 'now' : F.D[at[1]]}</div>
      <div style={{ fontSize: 26, lineHeight: '26px', fontWeight: 600, letterSpacing: '-.015em', color: Math.abs(sum) < 0.5 ? '#E4E5E8' : sum > 0 ? '#00ECA0' : '#FF3D52' }}>{usd(sum, true)}</div>
      {P.length + V.length > 0 && <div style={{ marginTop: 10, display: 'grid', gap: 6 }}>{[...P, ...V.map((x) => ({ ...x, n: `In ${x.n}` }))].map((x, i) => <div key={x.id} style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 15, lineHeight: '21px', ...(V.length && i === P.length ? { marginTop: 4, paddingTop: 10, borderTop: '1px solid rgba(255,255,255,.1)' } : null) }}><i style={{ flex: 'none', width: 7, height: 7, borderRadius: '50%', background: x.c }} /><span style={{ flex: 1, minWidth: 0, color: '#C6C8CD' }}>{x.n}</span><span style={{ fontWeight: 500 }}>{usd(d(x.v), true)}</span></div>)}</div>}
    </div>
  </>;
}
