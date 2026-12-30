// The frame of the signed-in site: the top bar, the page, and what opens over it (Activity, Calls sold, the message).
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { CHIP, clock, left, moment, ny, start, type Moment } from './lib/days';
import { useUnread } from './activity/read';
import { usePage, warm, updated } from './lib/data';
import { useFresh } from './lib/fresh';
import { useMotion } from './lib/motion';
import { ACCT_NAME, every, set, useApp, type Acct } from './lib/state';
import { full } from './lib/fmt';
import { More } from './ui/More';
import { Room } from './ui/Room';
import { Sheet } from './ui/Sheet';
import { Logo } from './ui/Logo';
import { cx, st } from './ui/style';

const ActivityPanel = lazy(() => import('./activity/ActivityPanel'));
const Notice = lazy(() => import('./activity/Notice'));
const TimeValue = lazy(() => import('./home/TimeValue'));
/** Each name has its own fixed width, so the bold one never pushes its neighbors. */
const TABS = [['/now', 'Right now', 'now', 68], ['/home', 'Home', 'home', 42], ['/sundial', 'Sundial', 'sundial', 52], ['/performance', 'Performance', 'perf', 90], ['/research', 'Research', 'research', 66]] as const;

/** The part of the day, looked up again every 15 seconds and exactly when it changes. */
export function useMoment(): { m: Moment; at: string } {
  const [v, setV] = useState(() => { const q = ny(); return { m: moment(q), at: clock(q) }; });
  useEffect(() => {
    const f = () => { const q = ny(), n = { m: moment(q), at: left(q) || clock(q) }; setV((o) => (o.m === n.m && o.at === n.at ? o : n)); };
    const id = setInterval(f, 5_000);
    return () => clearInterval(id);
  }, []);
  return v;
}

/** What the account is worth, and today's arrow and percent: small and gray next to the logo, at the same place on every page (30 December). Sundial and
    Performance show the account he picked there, with its name; every other page both. Today is only there from the open until midnight. On Home the numbers
    are Home's own, so the big one between the stories and this one are always the same. */
function Worth({ acct, all, home, m }: { acct: Acct; all: Acct; home: boolean; m: Moment }) {
  const { hide } = useApp(), n = usePage(acct, 'now').data, h = usePage(all, home ? 'home' : null).data, on = home && h?.accts?.[acct] != null, v = on ? h.accts[acct] : n?.value, day = m === 'open' || m === 'post', p0 = !day ? null : on ? h.line?.day?.p : ['open', 'post', 'quiet'].includes(n?.when) ? n.pct : null, p = p0 == null ? null : Math.round(p0 * 10) / 10;
  if (v == null) return null; void hide;
  return <span className="wo">{acct !== all && <span className="wo-n">{ACCT_NAME[acct]}</span>}<span data-worth="">{full(v)}</span>{p != null && <span className="wo-p">{p !== 0 && <span aria-hidden="true" style={{ color: p > 0 ? '#00ECA0' : '#FF3D52' }}>{p > 0 ? '▲' : '▼'}</span>}<span aria-label={p === 0 ? 'flat today' : `${p > 0 ? 'up' : 'down'} ${Math.abs(p).toFixed(1)}% today`}>{Math.abs(p).toFixed(1)}%</span></span>}</span>;
}

/** Going from one page to another is the moment for a newer version; a tab inside a page is not. */
const cur0 = (p: string) => p.split('/')[1] ?? '';
export default function Shell() {
  const app = useApp(), nav = useNavigate(), loc = useLocation(), how = useNavigationType(), { m, at } = useMoment();
  // the numbers are new every minute while the market is open: when they stop, the bar says from when they are
  const up = updated(), late = m === 'open' && up > 0 && Date.now() - up > 240_000, from = up ? clock(ny(new Date(up))) : '';
  const all = every(app), act = usePage(all, 'activity');   // the bell is about every account this login sees
  const sc = useRef<HTMLDivElement>(null), root = useRef<HTMLDivElement>(null), tops = useRef<Record<string, number>>({}), was = useRef(loc.pathname);
  useMotion(root, null); useFresh(cur0(loc.pathname));
  // the first page of this window: his bookmark of Home opens on Right now while the market is open. After that he goes where he wants
  useEffect(() => { let first = false; try { first = !sessionStorage.getItem('sunny.on'); sessionStorage.setItem('sunny.on', '1'); } catch { /* private window */ } if (first && loc.pathname === '/home' && how === 'POP' && start() === '/now') nav('/now', { replace: true }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // a page opens at its top; going back, with our button or the browser's, returns to the same place
  useEffect(() => {
    const el = sc.current; if (!el) return;
    if (was.current !== loc.pathname) { const y = (loc.state as { back?: boolean } | null)?.back || how === 'POP' ? tops.current[loc.pathname] ?? 0 : 0; el.scrollTop = y; if (y) requestAnimationFrame(() => { el.scrollTop = y; }); }
    was.current = loc.pathname;
  }, [loc.pathname, loc.state, how]);
  const cur = TABS.find((t) => loc.pathname.startsWith(t[0]))?.[0] ?? '/home';
  const unread = useUnread(act.data?.last);
  const panel = app.activity, shut = useCallback(() => set({ activity: false }), []);   // one function, so the panel takes the focus once and not at every tick
  return (
    <div ref={root} className="app" data-moment={m} style={{ position: 'relative', height: '100vh', minHeight: 640, overflow: 'clip', color: '#E4E5E8', background: '#101113' }}>
      <div ref={sc} data-scroll onScroll={(e) => { tops.current[loc.pathname] = e.currentTarget.scrollTop; }} style={{ isolation: 'isolate', position: 'absolute', inset: 0, overflowY: 'auto', overflowX: 'hidden', scrollbarGutter: 'stable' }}>
        <Room />
        <Suspense fallback={<div style={{ height: '100vh' }} aria-busy="true" />}><div key={cur} style={{ animation: 'snIn20 .35s ease backwards' }}><Outlet /></div></Suspense>
      </div>
      {/* solid, always with its line: the page goes under it and is gone (Nik, 29 December: 'keep it clean, clear line') */}
      <header style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10, height: 48, background: '#101113', boxShadow: 'inset 0 -1px 0 rgba(255,255,255,.1)' }}>
        <div className="hd" style={{ maxWidth: 1440, height: '100%', margin: '0 auto', padding: '0 48px', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 24 }}>
          <span style={{ flex: 1, display: 'flex', alignItems: 'center' }}><button type="button" onClick={() => nav('/home')} aria-label="Sunny, Home" style={{ all: 'unset', cursor: 'pointer', position: 'relative', display: 'flex', alignItems: 'center' }}><Logo size={28} intro /></button><Worth acct={cur === '/sundial' || cur === '/performance' ? app.acct : all} all={all} home={cur === '/home'} m={m} /></span>
          <nav aria-label="Pages" style={{ display: 'flex', alignItems: 'center', gap: 29 }}>
            {TABS.map(([to, l, pg, wd]) => { const on = cur === to; return <button key={to} type="button" aria-current={on ? 'page' : undefined} onPointerEnter={() => { warm(pg === 'home' || pg === 'now' ? all : app.acct, pg); if (pg === 'perf') warm(app.acct, 'perfdays'); }} onClick={() => nav(to)} className={st('hover', 'color:#E4E5E8')} style={{ all: 'unset', cursor: 'pointer', boxSizing: 'border-box', width: wd, textAlign: 'center', whiteSpace: 'nowrap', fontSize: 14, lineHeight: '20px', fontWeight: on ? 600 : 400, color: on ? '#F2F2F2' : '#8B8E95', transition: 'color .2s ease' }}>{l}</button>; })}
          </nav>
          <span style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 18 }}>
            <span title={from ? `Numbers updated ${from}` : undefined} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 28, boxSizing: 'border-box', padding: '0 12px', borderRadius: 999, background: 'rgba(255,255,255,.08)', fontSize: 13, lineHeight: '20px', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
              <span aria-hidden="true" style={{ flex: 'none', width: 7, height: 7, borderRadius: '50%', background: late || m === 'pre' ? '#FFF000' : m === 'open' ? '#00ECA0' : '#8B8E95' }} />
              <span style={{ fontWeight: 600, color: '#DBDCE0' }}>{CHIP[m]}</span><span style={{ color: '#90939A' }}>{late ? `updated ${from}` : m === 'weekend' ? 'markets closed' : at}</span>
            </span>
            <button type="button" onClick={() => set({ activity: !panel })} aria-haspopup="dialog" aria-expanded={panel} aria-label={unread ? 'Activity, new trades' : 'Activity'} title="Activity" className={cx(st('hover', 'opacity:.7'))} style={{ all: 'unset', cursor: 'pointer', flex: 'none', position: 'relative', width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#DBDCE0' }}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" /></svg>
              {unread && <span aria-hidden="true" style={{ position: 'absolute', top: 0, right: 1, width: 7, height: 7, borderRadius: '50%', background: '#FF3D52' }} />}
            </button>
            <More />
          </span>
        </div>
      </header>
      <Side open={panel} onClose={shut}><Suspense fallback={null}><ActivityPanel moment={m} onClose={shut} /></Suspense></Side>
      <div style={{ position: 'absolute', inset: 0, zIndex: 57, pointerEvents: 'none' }}><Suspense fallback={null}><Notice moment={m} /></Suspense></div>
      <Sheet open={app.tv} onClose={() => set({ tv: false })} label="Calls sold"><Suspense fallback={null}><TimeValue acct={cur === '/home' || cur === '/now' ? all : app.acct} onClose={() => set({ tv: false })} /></Suspense></Sheet>
    </div>
  );
}

/** The panel from the right (440 px, 0.45 s). */
function Side({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const [seen, setSeen] = useState(open), box = useRef<HTMLDivElement>(null), back = useRef<Element | null>(null);
  useEffect(() => {
    if (open) { back.current = document.activeElement; setSeen(true); setTimeout(() => box.current?.focus({ preventScroll: true }), 30); } else if (back.current instanceof HTMLElement) { back.current.focus({ preventScroll: true }); back.current = null; }
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);
  return (
    <div aria-hidden={!open} style={{ position: 'absolute', inset: 0, zIndex: 30, display: 'flex', justifyContent: 'flex-end', overflow: 'hidden', pointerEvents: open ? 'auto' : 'none', visibility: open ? 'visible' : 'hidden', transition: `visibility 0s linear ${open ? '0s' : '.45s'}` }}>
      <button type="button" tabIndex={-1} aria-label="Close Activity" onClick={onClose} style={{ all: 'unset', position: 'absolute', inset: 0, background: 'rgba(0,0,0,.4)', opacity: open ? 1 : 0, transition: 'opacity .3s ease' }} />
      <div ref={box} role="dialog" aria-label="Activity" tabIndex={-1} style={{ outline: 'none', position: 'relative', width: 440, maxWidth: '100%', height: '100%', background: 'rgba(33,34,38,.9)', WebkitBackdropFilter: 'blur(30px) saturate(180%)', backdropFilter: 'blur(30px) saturate(180%)', boxShadow: 'inset 1px 0 0 rgba(255,255,255,.12),-20px 0 60px rgba(0,0,0,.5)', transform: open ? 'translateX(0)' : 'translateX(100%)', transition: 'transform .45s cubic-bezier(.32,.72,0,1)' }}>
        <div style={{ position: 'absolute', inset: 0 }}>{seen && children}</div>
      </div>
    </div>
  );
}
