// The three dots at the end of the top bar, on every page: Hide amounts and Sign out (Nik, 28 December).
import { useEffect, useRef, useState } from 'react';
import { saveSettings, signOut } from '../lib/session';
import { set, useApp } from '../lib/state';
import { cx, st } from './style';

export function More() {
  const app = useApp(), [open, setOpen] = useState(false), btn = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  const close = (focus = true) => { setOpen(false); if (focus) btn.current?.focus({ preventScroll: true }); };
  useEffect(() => {
    if (!open) return;
    const items = () => [...(menu.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    items()[0]?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(); return; }
      const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0, A = items(); if (!d && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault(); const i = A.indexOf(document.activeElement as HTMLButtonElement); A[e.key === 'Home' ? 0 : e.key === 'End' ? A.length - 1 : (i + d + A.length) % A.length]?.focus();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open]);
  const row = { all: 'unset', boxSizing: 'border-box', cursor: 'pointer', width: '100%', display: 'flex', alignItems: 'center', gap: 14, padding: '13px 20px', fontSize: 14 } as const, hov = cx(st('hover', 'background:rgba(255,255,255,.05)'), st('focus', 'background:rgba(255,255,255,.08)'));
  return (
    <span style={{ position: 'relative', flex: 'none', display: 'flex' }}>
      <button ref={btn} type="button" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label="More" title="More" className={cx(st('hover', 'opacity:.7'))} style={{ all: 'unset', cursor: 'pointer', width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#DBDCE0' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ fill: 'currentColor' }}><circle cx="5" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="19" cy="12" r="1.7" /></svg>
      </button>
      {open && <>
        {/* the bar is glass, so "fixed" is measured from the bar: the height is the window's */}
        <button type="button" tabIndex={-1} aria-label="Close" onClick={() => close()} style={{ all: 'unset', position: 'fixed', left: 0, right: 0, top: 0, height: '100vh', zIndex: 40, cursor: 'default' }} />
        <div ref={menu} role="menu" aria-label="More" style={{ position: 'absolute', right: -6, top: 34, zIndex: 41, width: 210, background: '#25262A', boxShadow: '0 16px 40px rgba(0,0,0,.5)', borderRadius: 16, overflow: 'hidden' }}>
          <button type="button" role="menuitemcheckbox" aria-checked={app.hide} onClick={() => { const h = !app.hide; set({ hide: h }); void saveSettings(app.uid, { hide_amounts: h }); close(); }} className={hov} style={row}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none', fill: 'none', stroke: '#DBDCE0', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>{app.hide ? 'Show amounts' : 'Hide amounts'}
          </button>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); void signOut(); }} className={hov} style={{ ...row, borderTop: '1px solid rgba(255,255,255,.14)', color: 'rgb(197,119,121)' }}>Sign out</button>
        </div>
      </>}
    </span>
  );
}
