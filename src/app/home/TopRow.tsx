// Under the big chart: the account's name and menu, the six numbers, and the six prices for the part of the day.
import { useEffect, useRef, useState } from 'react';
import { full, usd } from '../lib/fmt';
import { warm } from '../lib/data';
import type { Moment } from '../lib/days';
import { saveSettings, signOut } from '../lib/session';
import { ACCT_NAME, set, useApp, type Acct } from '../lib/state';
import { cx, st } from '../ui/style';

const MUTE = 'rgb(139,142,149)', INK = 'rgb(228,229,232)', HAIR = '1px solid rgba(255,255,255,.08)', MONO: Record<Acct, string> = { S: 'S', N: 'N', T: 'S N' };

export function AccountMenu({ values }: { values: Record<Acct, number> | null }) {
  const app = useApp(), [open, setOpen] = useState(false), btn = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  const close = (focus = true) => { setOpen(false); if (focus) btn.current?.focus({ preventScroll: true }); };
  useEffect(() => {
    if (!open) return;
    const items = () => [...(menu.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])];
    (items().find((b) => b.getAttribute('aria-checked') === 'true') ?? items()[0])?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); close(); return; }
      const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0, A = items(); if (!d && e.key !== 'Home' && e.key !== 'End') return;
      e.preventDefault(); const i = A.indexOf(document.activeElement as HTMLButtonElement); A[e.key === 'Home' ? 0 : e.key === 'End' ? A.length - 1 : (i + d + A.length) % A.length]?.focus();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open]);
  const line = (a: Acct) => (values ? `${full(values[a])}${a === 'T' ? ' · Sunny and Nicolay' : ' total balance'}` : '');
  const row = { all: 'unset', boxSizing: 'border-box', cursor: 'pointer', width: '100%' } as const, hov = cx(st('hover', 'background:rgba(255,255,255,0.05)'), st('focus', 'background:rgba(255,255,255,0.08)'));
  return (
    <div style={{ position: 'relative', zIndex: open ? 5 : undefined }}>
      <button ref={btn} type="button" onClick={() => setOpen(!open)} onPointerEnter={() => app.accts.forEach((a) => warm(a, 'home'))} aria-haspopup="menu" aria-expanded={open} aria-label={`${ACCT_NAME[app.acct]}, choose an account`} className={cx(st('hover', 'opacity:.85'))} style={{ all: 'unset', cursor: 'pointer', marginTop: 8, display: 'flex', alignItems: 'center', gap: 7, fontSize: 18, lineHeight: '24px', fontWeight: 500, letterSpacing: '-.01em', color: 'rgb(174,177,184)' }}>
        {ACCT_NAME[app.acct]}
        <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true" style={{ display: 'block', marginTop: 2 }}><path d="M3.5 6l4.5 4.5L12.5 6" style={{ fill: 'none', stroke: 'rgb(174,177,184)', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>
      </button>
      {open && <>
        <button type="button" tabIndex={-1} aria-label="Close" onClick={() => close()} style={{ all: 'unset', position: 'fixed', inset: 0, zIndex: 40, cursor: 'default' }} />
        <div ref={menu} role="menu" aria-label="Account" style={{ position: 'absolute', left: -6, top: 42, zIndex: 41, width: 340, background: 'rgba(41,43,47,0.82)', WebkitBackdropFilter: 'blur(28px) saturate(180%)', backdropFilter: 'blur(28px) saturate(180%)', boxShadow: 'inset 0 0 0 .5px rgba(255,255,255,0.18),inset 0 1px 0 rgba(255,255,255,0.12),0 18px 48px rgba(0,0,0,0.55)', borderRadius: 16, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', fontSize: 17, fontWeight: 500, borderBottom: '1px solid rgba(255,255,255,0.14)' }}>Select an account</div>
          {app.accts.map((a) => (
            <button key={a} type="button" role="menuitemradio" aria-checked={a === app.acct} onClick={() => { set({ acct: a }); close(); }} className={hov} style={{ ...row, display: 'grid', fontVariantNumeric: 'tabular-nums', gridTemplateColumns: '36px minmax(0,1fr) 20px', gap: 14, alignItems: 'center', padding: '14px 20px', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
              <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: '50%', background: 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 400 }}>{MONO[a]}</span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}><span style={{ fontSize: 15, fontWeight: 500 }}>{ACCT_NAME[a]}</span><span style={{ fontSize: 13, color: MUTE }}>{line(a)}</span></span>
              {a === app.acct && <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 9.5l3.5 3.5 7.5-8" style={{ fill: 'none', stroke: 'rgb(123,163,134)', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>}
            </button>))}
          <button type="button" role="menuitemcheckbox" aria-checked={app.hide} onClick={() => { const h = !app.hide; set({ hide: h }); void saveSettings(app.uid, { hide_amounts: h }); }} className={hov} style={{ ...row, display: 'flex', alignItems: 'center', gap: 14, padding: '13px 20px', borderTop: '1px solid rgba(255,255,255,0.14)', fontSize: 14 }}>
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none', fill: 'none', stroke: INK, strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>{app.hide ? 'Show amounts' : 'Hide amounts'}
          </button>
          <button type="button" role="menuitem" onClick={() => { setOpen(false); void signOut(); }} className={hov} style={{ ...row, display: 'flex', alignItems: 'center', gap: 14, padding: '13px 20px', borderTop: '1px solid rgba(255,255,255,0.14)', fontSize: 14, color: 'rgb(197,119,121)' }}>Sign out</button>
        </div>
      </>}
    </div>
  );
}

const SIX = [['realized', 'Realized'], ['open', 'Unrealized'], ['tv', 'Time value ›'], ['margin', 'Margin'], ['interest', 'Interest'], ['fees', 'Fees']] as const;
export function SixNumbers({ d, acct }: { d: any; acct: Acct }) {
  const s = d?.stats;
  return (
    <div style={{ position: 'relative', zIndex: 1, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(172px,1fr))', gap: '16px 20px', padding: '18px 0', borderBottom: HAIR }}>
      {SIX.map(([k, l]) => {
        const x = s?.[k], under = !x ? '\u00A0' : x.S != null ? `Sunny ${usd(x.S)} · Nicolay ${usd(x.N)}` : x.all != null ? `${usd(x.all)} since ${s.since}` : '\u00A0';
        const inner = <><span style={{ fontSize: 12, color: MUTE, whiteSpace: 'nowrap' }}>{l}</span>{x ? <span style={{ fontSize: 20, lineHeight: '24px', fontWeight: 500, color: INK }}>{usd(x.v)}</span> : <Shape w={78} h={24} />}<span style={{ fontSize: 12, lineHeight: '16px', color: MUTE, whiteSpace: 'nowrap' }}>{under}</span></>;
        const css = { all: 'unset', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 } as const;
        return k === 'tv' ? <button key={k} type="button" aria-label={`Time value ${x ? usd(x.v) : ''}, open Calls sold`} aria-haspopup="dialog" onPointerEnter={() => warm(acct, 'timevalue')} onClick={() => set({ tv: true })} style={{ ...css, cursor: 'pointer' }}>{inner}</button> : <div key={k} style={{ ...css, cursor: 'default' }}>{inner}</div>;
      })}
    </div>
  );
}
/** What stands in place of a number the very first time, before anything is saved on this device. */
const Shape = ({ w, h }: { w: number; h: number }) => <span aria-hidden="true" style={{ display: 'block', height: h }}><span style={{ display: 'block', width: w, height: h - 8, marginTop: 4, borderRadius: 6, background: 'rgba(255,255,255,.06)' }} /></span>;

const price = (v: number | null, k: string) => (v == null ? '' : k === 'rate' ? `${v.toFixed(2)}%` : v.toLocaleString('en-US', k === 'int' ? { maximumFractionDigits: 0 } : k === 'one' ? { minimumFractionDigits: 1, maximumFractionDigits: 1 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export function SixPrices({ d, m }: { d: any; m: Moment }) {
  const x = d?.ix?.[m] ?? (m === 'open' ? d?.ix?.pre : d?.ix?.weekend), R: [string, number | null, number | null, string][] = x?.r ?? Array.from({ length: 6 }, () => ['\u00A0', null, null, '']);
  return (
    <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 10, padding: '18px 0 20px', borderBottom: HAIR }}>
      <span style={{ fontSize: 13, fontWeight: 500, color: MUTE }}>{x?.l ?? '\u00A0'}</span>
      {x?.h && <span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 500, letterSpacing: '-.01em' }}>{x.h[0]}{x.h[1] && <>{' '}<span style={{ fontWeight: 400, color: 'rgba(242,242,242,0.72)' }}>{x.h[1]}</span></>}</span>}
      <div style={{ display: 'grid', fontVariantNumeric: 'tabular-nums', gridTemplateColumns: 'repeat(6,minmax(0,1fr))' }}>
        {R.map(([n, v, c, k], i) => {
          // only the three indexes are green or red: a rate, the VIX or the dollar going up is not good or bad
          const a = c == null ? '' : k === 'rate' ? Math.abs(c).toFixed(2) : Math.abs(c).toFixed(1), flat = !a || +a === 0, up = (c ?? 0) > 0;
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, paddingLeft: i ? 22 : 0, borderLeft: i ? HAIR : 'none' }}>
              <span style={{ fontSize: 12, fontWeight: 400, letterSpacing: '.04em', color: MUTE }}>{n}</span>
              {v == null && !x ? <Shape w={90} h={26} /> : <span style={{ fontSize: 20, lineHeight: '26px', fontWeight: 500 }}>{price(v, k)}</span>}
              <span style={{ fontSize: 13, fontWeight: 400, color: 'rgb(174,177,184)' }}>{flat ? '' : <><span aria-label={up ? 'up' : 'down'} style={{ color: i > 2 ? 'rgb(219,220,224)' : up ? '#00ECA0' : '#FF3D52' }}>{up ? '▲' : '▼'}</span>{' '}</>}{a ? `${a}${k === 'rate' ? ' points' : '%'}` : '\u00A0'}</span>
            </div>);
        })}
      </div>
    </div>
  );
}
