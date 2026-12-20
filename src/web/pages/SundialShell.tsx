// The Sundial tab (handoff 2026-12-20-sundial-forecast-planner §1): one header and one switch, Today | Forecast |
// Planner | Positions, built once here and never rebuilt when the view changes (an earlier draft drew them in each page
// and the buttons flickered). The view under the switch fades in. Positions keeps its own page as it is; it left the
// top navigation, and its old links land here on the Positions view.
import { lazy, Suspense, useEffect, useLayoutEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useCollar, useForecast, type J } from '../lib/data';
import { clock12, useNY } from '../lib/clock';
import { useWeb } from '../lib/state';
import { HEDGE_C, $k, rgba } from '../sundial/fcModel';
import { hedgeWords, useDark } from '../sundial/Forecast';

const NARROW_UNDER = 960;
const VIEWS: [string, string, string][] = [['today', 'Today', '/sundial'], ['forecast', 'Forecast', '/sundial/forecast'], ['planner', 'Planner', '/sundial/planner'], ['positions', 'Positions', '/positions']];
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WDL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const CSS = `
@keyframes sdView{from{opacity:0}to{opacity:1}}
.sd-view{animation:sdView .35s ease both}
.sd-pill{transition:transform .38s cubic-bezier(.3,.8,.25,1)}
.sd-lab{transition:color .3s ease}
@media (prefers-reduced-motion:reduce){.sd-view{animation:none}.sd-pill,.sd-lab{transition:none}}
`;

export function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.innerWidth < NARROW_UNDER);
  useEffect(() => {
    const fit = () => setNarrow(window.innerWidth < NARROW_UNDER);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return narrow;
}
export const viewOf = (path: string) => (path.startsWith('/positions') ? 'positions' : path.startsWith('/sundial/forecast') ? 'forecast' : path.startsWith('/sundial/planner') ? 'planner' : 'today');

export default function SundialShell() {
  const loc = useLocation(), nav = useNavigate();
  const { book } = useWeb();
  const narrow = useNarrow(), dk = useDark(), n = useNY(15_000);
  const col = useCollar(book).data as J | undefined;
  const fc = useForecast(book).data as J | undefined;
  const view = viewOf(loc.pathname), vi = VIEWS.findIndex((v) => v[0] === view);
  // a stable gutter, so a short view never shifts the header sideways
  useLayoutEffect(() => { const el = document.documentElement, was = el.style.scrollbarGutter; el.style.scrollbarGutter = 'stable'; return () => { el.style.scrollbarGutter = was; }; }, []);

  const X = narrow ? '16px' : 'max(48px, calc((100% - 1440px) / 2 + 48px))';
  const sess = String(col?.sess ?? '');
  const when = col?.state === 'open' ? clock12(n) : sess ? `${WDL[new Date(sess + 'T12:00:00Z').getUTCDay()]}’s close` : '';
  const who = [`${n.wd} ${MO[n.month - 1]} ${n.day}`, when, col?.label, col?.book?.value ? `about ${$k(col.book.value)}` : ''].filter(Boolean).join(' · ');
  const h = fc?.hedge as J | undefined, hcol = h ? HEDGE_C[h.state] ?? HEDGE_C.none : null, hw = h ? hedgeWords(h) : null;
  const W = narrow ? 0 : 128;
  const btn: CSSProperties = { all: 'unset', cursor: 'pointer', boxSizing: 'border-box', position: 'relative', zIndex: 1, flex: narrow ? '1 1 0' : 'none', width: narrow ? undefined : 128, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, lineHeight: '20px', fontWeight: 600 };

  return (
    <div style={{ background: 'var(--sc-page)', color: 'var(--sc-ink)', minHeight: '100vh', paddingTop: 64, fontVariantNumeric: 'tabular-nums' }}>
      <style>{CSS}</style>
      <div style={{ boxSizing: 'border-box', padding: `40px ${X} 0`, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px 24px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h1 style={{ margin: 0, fontSize: 32, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.01em' }}>Sundial</h1>
            <span style={{ fontSize: 15, lineHeight: '20px', color: 'var(--sc-mu)' }}>{who || ' '}</span>
          </div>
          {h && hw && hcol && (
            <button type="button" onClick={() => nav(`/sundial/forecast${loc.search}`)} aria-label={`${hw.pill}${hw.note ? `, ${hw.note}` : ''}. Open Forecast`}
              style={{ all: 'unset', cursor: 'pointer', boxSizing: 'border-box', display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 999, background: rgba(hcol, dk ? 0.18 : 0.12), fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap' }}>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: hcol }} />
              <span style={{ fontWeight: 600 }}>{hw.pill}</span>
              {hw.note && <span style={{ color: 'var(--sc-mu)' }}>{hw.note}</span>}
            </button>
          )}
        </div>
        <div role="tablist" aria-label="Sundial views" style={{ position: 'relative', alignSelf: narrow ? 'stretch' : 'flex-start', display: 'flex', padding: 4, borderRadius: 999, background: 'var(--sc-trk)' }}>
          <span aria-hidden="true" className="sd-pill" style={{ position: 'absolute', top: 4, left: 4, height: 40, width: narrow ? 'calc((100% - 8px) / 4)' : 128, borderRadius: 999, background: 'var(--sc-ink)',
            transform: narrow ? `translateX(${vi * 100}%)` : `translateX(${vi * W}px)` }} />
          {VIEWS.map(([k, l, path]) => (
            <button key={k} type="button" role="tab" aria-selected={k === view} className="sd-lab" onClick={() => k !== view && nav(`${path}${loc.search}`)}
              style={{ ...btn, color: k === view ? 'var(--sc-card)' : 'var(--sc-ink)' }}>{l}</button>
          ))}
        </div>
      </div>
      <div key={view} className="sd-view" style={{ paddingTop: 36 }}>
        <Outlet />
      </div>
    </div>
  );
}

/* ── the views under the switch ── */
const Forecast = lazy(() => import('../sundial/Forecast').then((m) => ({ default: m.Forecast })));
const Planner = lazy(() => import('../sundial/Planner').then((m) => ({ default: m.Planner })));
const Positions = lazy(() => import('./Positions'));

function Pad({ children }: { children: ReactNode }) {
  const narrow = useNarrow();
  return <div style={{ boxSizing: 'border-box', padding: narrow ? '0 16px 96px' : '0 max(48px, calc((100% - 1440px) / 2 + 48px)) 112px' }}>{children}</div>;
}
function Waiting({ err }: { err: boolean }) {
  return <p style={{ margin: 0, fontSize: 15, lineHeight: '20px', color: 'var(--grey)' }}>{err ? 'Sundial is not answering. It tries again in a minute.' : 'Loading'}</p>;
}
export function ForecastView() {
  const { book } = useWeb();
  const q = useForecast(book), narrow = useNarrow(), fc = q.data as J | undefined;
  return <Pad>{fc?.hedge ? <Suspense fallback={<Waiting err={false} />}><Forecast fc={fc} narrow={narrow} /></Suspense> : <Waiting err={q.isError || !!fc?.error} />}</Pad>;
}
export function PlannerView() {
  const { book } = useWeb();
  const q = useForecast(book), fc = q.data as J | undefined;
  return <Pad>{fc?.plan ? <Suspense fallback={<Waiting err={false} />}><Planner fc={fc} /></Suspense> : <Waiting err={q.isError || !!fc?.error} />}</Pad>;
}
export function PositionsView() {
  return <Pad><Suspense fallback={<Waiting err={false} />}><Positions /></Suspense></Pad>;
}
