// The frame every signed-in page sits in: the page background (flat, no glow), the shared SVG gradients, the fixed header,
// and the Time value sheet on top when it is open. It also reads every page's code ahead, and keeps the scroll:
// a new page opens at its top, Back returns to where that page was left, and a name switch inside a page stays put.
import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import './web.css';
import { Header } from './components/Header';
import { WebStateProvider, useWeb } from './lib/state';
import { page, preloadPages } from './pages/load';
import { useHome } from './lib/data';
import { useMarketTheme } from './lib/theme';

const TimeValueSheet = lazy(page.TimeValue);

/** Scroll per history entry: Back and Forward return to it; opening another page starts at its top; moving
    inside one page (one name to the next on Positions) keeps the place. */
function useScrollKeeper() {
  const loc = useLocation();
  const how = useNavigationType();
  const at = useRef(new Map<string, number>());
  const cur = useRef(loc.key);
  const seg = useRef(loc.pathname.split('/')[1]);
  // One listener; it writes to the entry on screen. The entry changes in the commit (below), so a scroll the browser
  // makes after a page change is the new page's, never the one just left.
  useEffect(() => {
    try { window.history.scrollRestoration = 'manual'; } catch { /* older browsers */ }
    const save = () => at.current.set(cur.current, window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, []);
  useLayoutEffect(() => {
    if (cur.current === loc.key) return;
    const s = loc.pathname.split('/')[1], moved = s !== seg.current;
    seg.current = s;
    cur.current = loc.key;
    const y = at.current.get(loc.key);
    if (how === 'POP' && y != null) window.scrollTo(0, y);
    else if (moved) window.scrollTo(0, 0);
  }, [loc.key]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Light while the market is open, dark once it closes (Nik, 1 Dec 2026), on the exchange calendar Home carries. */
function ThemeKeeper() {
  const { book } = useWeb();
  const h = useHome(book);
  useMarketTheme(h.data?.payload?.calendar);
  return null;
}

function Sheet() {
  const { tvOpen } = useWeb();
  if (!tvOpen) return null;
  return <Suspense fallback={null}><TimeValueSheet /></Suspense>;
}

export default function WebLayout() {
  useScrollKeeper();
  const loc = useLocation();
  useEffect(() => {
    const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const go = () => (w.requestIdleCallback ? w.requestIdleCallback(preloadPages, { timeout: 3000 }) : preloadPages());
    const tm = setTimeout(go, 800);
    return () => clearTimeout(tm);
  }, []);
  return (
    <WebStateProvider>
      <ThemeKeeper />
      <div className="sw">
        <div className="sw-ambient" aria-hidden="true" />
        {/* The payoff fills every chart shares (README "Payoff fills"): large fills, so neutral grey #707070 at the
            same opacities (handoff 2026-11-25-focus §2.4); the lines over them keep their green and red. */}
        <svg width="0" height="0" aria-hidden="true" style={{ position: 'absolute' }}>
          <defs>
            <linearGradient id="sunGU" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#707070" stopOpacity=".42" /><stop offset="1" stopColor="#707070" stopOpacity=".02" /></linearGradient>
            <linearGradient id="sunGD" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#707070" stopOpacity=".02" /><stop offset="1" stopColor="#707070" stopOpacity=".42" /></linearGradient>
          </defs>
        </svg>
        <Header />
        <div className={loc.pathname.startsWith('/sundial') || loc.pathname.startsWith('/positions') ? 'sw-page sw-full' : 'sw-page'}>
          <Outlet />
        </div>
        <Sheet />
      </div>
    </WebStateProvider>
  );
}

/** A window under 1276 px: the sector heat maps go two a row (Sectors.tsx). Home's Income rail reads the content width
    instead (pages/Home.tsx, from 960 px). */
export const NARROW_QUERY = '(max-width: 1275px)';
