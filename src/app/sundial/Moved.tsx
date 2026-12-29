// Which companies moved (Nik, 29 December 2026; the Mac's Moved.swift): the mouse on Shares, Calls bought, Calls sold or Puts bought in the
// summary shows what went up at the left and what went down at the right. The row is made from the same companies, so the two always add up to it.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { usd } from '../lib/fmt';
import { useCss } from '../ui/style';

/** What one company made in the four rows: shares, calls bought, calls (and puts) sold, puts bought. */
export type Made = [string, number, number, number, number];
const WAIT = 700, CSS = `.sm-c{position:fixed;z-index:80;left:0;top:0;box-sizing:border-box;padding:16px 18px 14px;border-radius:16px;pointer-events:none;opacity:0;background:#26282D;box-shadow:0 10px 34px rgba(0,0,0,.42),inset 0 0 0 1px rgba(255,255,255,.09);font:400 13px/18px Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#AEB1B8;transition:opacity .4s ease}
.sm-c.on{opacity:1;transition:opacity .3s ease}.sm-c b{font-weight:500;color:#E4E5E8}.sm-l{display:flex;justify-content:space-between;gap:16px;height:26px;align-items:center;white-space:nowrap}
.sm-u{padding-bottom:5px;border-bottom:1px dotted rgba(255,255,255,.38);transition:border-color .15s}.sm-t:hover .sm-u{border-bottom-color:#E4E5E8}`;
export const some = (by: Made[] | undefined, i: number) => !!by?.some((r) => Math.abs(r[i + 1] as number) >= 0.5);
/** Five names a side, or six when there are no more. What is left goes into one last line, so each side adds up. */
function Side({ up, L, names }: { up: boolean; L: [string, number][]; names: Map<string, string> }) {
  const A = L.filter((x) => (up ? x[1] > 0 : x[1] < 0)), S = A.filter((x) => Math.abs(x[1]) >= 0.5), few = S.length > 6 ? S.slice(0, 5) : S, sum = A.reduce((a, x) => a + x[1], 0), rest = few.reduce((a, x) => a - x[1], sum);
  return <span style={{ display: 'block' }}>
    <span style={{ display: 'flex', justifyContent: 'space-between', gap: 16, paddingBottom: 6, whiteSpace: 'nowrap' }}><b style={{ fontWeight: 600 }}>{up ? 'Up' : 'Down'}</b>{!!S.length && <b style={{ fontWeight: 600, color: up ? '#00ECA0' : '#FF3D52' }}>{usd(sum, true)}</b>}</span>
    {few.map(([t, v]) => <span key={t} className="sm-l"><span>{names.get(t) ?? t}</span><b>{usd(v, true)}</b></span>)}
    {S.length > few.length && <span className="sm-l"><span style={{ color: '#8B8E95' }}>{S.length - few.length} more</span><b>{usd(rest, true)}</b></span>}
    {!S.length && <span style={{ display: 'block', height: 26, lineHeight: '26px', color: '#8B8E95' }}>None</span>}
  </span>;
}
/** The mouse rests 0.7 s on a row, then its card is there, right under it. The next row changes it at once. It fades when the mouse leaves, on a scroll, a click or a key. */
export function useMoved(by: Made[] | undefined, names: Map<string, string>, span: string) {
  useCss('sundial-moved', CSS);
  const [at, setAt] = useState<{ i: number; r: DOMRect; order: string[] } | null>(null), [on, setOn] = useState(false), box = useRef<HTMLDivElement>(null), tm = useRef<ReturnType<typeof setTimeout>>(), cur = useRef(-1), up = useRef(false), data = useRef(by); data.current = by; up.current = on;
  const hide = () => { clearTimeout(tm.current); cur.current = -1; setOn(false); };
  // biggest first, as it was when the card opened: a new price changes the numbers, never the order
  const show = (i: number, e: HTMLElement) => { setAt({ i, r: e.getBoundingClientRect(), order: (data.current ?? []).slice().sort((a, b) => Math.abs(b[i + 1] as number) - Math.abs(a[i + 1] as number) || (a[0] < b[0] ? -1 : 1)).map((r) => r[0]) }); setOn(true); };
  useEffect(() => { document.addEventListener('scroll', hide, true); document.addEventListener('pointerdown', hide, true); document.addEventListener('keydown', hide, true); return () => { clearTimeout(tm.current); document.removeEventListener('scroll', hide, true); document.removeEventListener('pointerdown', hide, true); document.removeEventListener('keydown', hide, true); }; }, []);
  useEffect(hide, [span]);
  useLayoutEffect(() => {
    const c = box.current; if (!c || !at) return;
    let y = at.r.bottom + 12; if (y + c.offsetHeight > innerHeight - 12) y = Math.max(12, at.r.top - 12 - c.offsetHeight);
    c.style.transform = `translate(${Math.round(Math.max(12, Math.min(innerWidth - c.offsetWidth - 24, at.r.left - 20)))}px,${Math.round(y)}px)`;
  }, [at, by]);
  const tile = (i: number) => (i < 4 && some(by, i) ? {
    className: 'sm-t',
    onPointerEnter: (e: { pointerType: string; currentTarget: HTMLElement }) => { if (e.pointerType === 'touch') return; clearTimeout(tm.current); cur.current = i; const el = e.currentTarget; if (up.current) return show(i, el); tm.current = setTimeout(() => { if (cur.current === i && el.isConnected) show(i, el); }, WAIT); },
    onPointerLeave: () => { clearTimeout(tm.current); cur.current = -1; tm.current = setTimeout(() => { if (cur.current < 0) setOn(false); }, 60); },   // a moment, so the next tile takes over without a blink
  } : { onPointerEnter: hide });
  const L = at ? (() => { const M = new Map((by ?? []).map((r) => [r[0], r[at.i + 1] as number])); return at.order.filter((t) => M.has(t)).map((t) => [t, M.get(t)!] as [string, number]); })() : [];
  const card = at && createPortal(<div ref={box} role="tooltip" aria-hidden={!on} className={`sm-c${on ? ' on' : ''}`}><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 36px', width: 344 } as CSSProperties}><Side up L={L} names={names} /><Side up={false} L={L} names={names} /></div></div>, document.body);
  return { tile, card };
}
