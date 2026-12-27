// The sheet that slides up from the bottom (0.44 s) over a dark page: a press outside, Escape, the cross, or pulling its
// top down more than 90 px closes it. Focus stays inside and goes back to where it was.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
export function Sheet({ open, onClose, label, height = '75%', blur = false, scrim = 'rgba(0,0,0,.62)', bg = '#1A1B1E', children }: { open: boolean; onClose: () => void; label: string; height?: string; blur?: boolean; scrim?: string; bg?: string; children: ReactNode }) {
  const [on, setOn] = useState(false), [show, setShow] = useState(open);
  const box = useRef<HTMLDivElement>(null), back = useRef<Element | null>(null), y0 = useRef<number | null>(null), [dy, setDy] = useState(0);
  useEffect(() => {
    if (open) { back.current = document.activeElement; setShow(true); const a = requestAnimationFrame(() => requestAnimationFrame(() => setOn(true))); return () => cancelAnimationFrame(a); }
    setOn(false); setDy(0);
    const t = setTimeout(() => setShow(false), 460);
    return () => clearTimeout(t);
  }, [open]);
  useEffect(() => { if (open && show) box.current?.focus({ preventScroll: true }); }, [open, show]);
  useEffect(() => { if (!open && back.current instanceof HTMLElement) { back.current.focus({ preventScroll: true }); back.current = null; } }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null && !x.hasAttribute('disabled'));
      if (!f.length) return;
      const a = document.activeElement;
      if (e.shiftKey && (a === f[0] || a === box.current)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!show) return null;
  return createPortal(
    <div className="app" style={{ position: 'fixed', inset: 0, zIndex: 60, display: 'flex', alignItems: 'flex-end', overflow: 'hidden', color: '#E4E5E8', fontFamily: "'Inter',system-ui,-apple-system,sans-serif" }}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose} style={{ all: 'unset', position: 'absolute', inset: 0, background: scrim, backdropFilter: blur ? 'blur(10px)' : undefined, WebkitBackdropFilter: blur ? 'blur(10px)' : undefined, opacity: on ? 1 : 0, transition: 'opacity .45s ease' }} />
      <div ref={box} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
        style={{ outline: 'none', transform: on ? `translateY(${dy}px)` : 'translateY(100%)', transition: y0.current == null ? 'transform .44s cubic-bezier(.2,.8,.2,1)' : 'none', willChange: 'transform', position: 'relative', width: '100%', height, boxSizing: 'border-box', overflow: 'hidden', borderRadius: '28px 28px 0 0', background: bg }}>
        <div aria-hidden="true" onPointerDown={(e) => { y0.current = e.clientY; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (y0.current != null) setDy(Math.max(0, e.clientY - y0.current)); }}
          onPointerUp={() => { const d = dy; y0.current = null; if (d > 90) onClose(); else setDy(0); }}
          onPointerCancel={() => { y0.current = null; setDy(0); }}
          style={{ position: 'absolute', zIndex: 3, top: 0, left: 0, right: 120, height: 28, cursor: 'grab', touchAction: 'none' }} />
        {children}
      </div>
    </div>, document.body);
}
