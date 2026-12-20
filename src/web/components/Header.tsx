// The fixed header on every page (README "Global chrome · Header"; the top bar from handoff 2026-11-11, Explorations 138a).
//
// 138a (Nik, 11 Nov 2026): no wordmark; the Sunny sun rises out of the bar. The bar's bottom edge is the horizon (the
// mark has no line of its own) and the edge brightens under the sun (a line, no glow since handoff 2026-11-25-focus §1.3).
// Black and white since handoff 2026-12-01 §2: the sun, its rays and the horizon line are drawn in the text colour (white on
// dark, ink on light), with no orange and no yellow.
// The design's bar is 48 tall; the built one stays 64,
// so the spec's relations are kept on it: the mark's flat edge sits on the bar's bottom edge, the tabs 9 from it.
import { useState, type CSSProperties } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ActivityBell } from '../activity/Activity';
import { clock12, headerTime, useNY } from '../lib/clock';
import { useWeb } from '../lib/state';
import { TodoButton } from '../todo/TodoPopover';

const EASE = 'cubic-bezier(.22,1,.36,1)';
// The app icon's five rays, inner end to outer end, so each draws outward. o: 0 to 4 left to right; the middle (2) first.
const RAYS: [number, number, number, number, number][] = [
  [2, 50, 33, 50, 25], [1, 35.5, 36.89, 31.5, 29.96], [3, 64.5, 36.89, 68.5, 29.96], [0, 24.89, 47.5, 17.96, 43.5], [4, 75.11, 47.5, 82.04, 43.5],
];

/** The sun mark (56 x 31, flat edge on the bar's bottom edge) and the line under it, in the text colour, with the load motion. */
function Sun() {
  // Reduce Motion: no motion, the final frame (web.css also turns every animation off under it).
  const [rm] = useState(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const A = (v: string) => (rm ? 'none' : v);
  const glow: CSSProperties = {
    position: 'absolute', left: -38, bottom: 0, width: 220, height: 1, transformOrigin: '66px 0', pointerEvents: 'none',
    background: 'linear-gradient(90deg, transparent 0%, currentColor 24%, currentColor 36%, transparent 100%)',
    animation: A(`s138glow 1.3s ${EASE} .2s both, s138breathe 6s ease-in-out 1.8s infinite`),
  };
  return (
    <>
      <span aria-hidden="true" style={glow} />
      <svg aria-hidden="true" width={56} height={31} viewBox="14 22 72 40" style={{ flex: 'none', display: 'block' }}>
        <defs>
          {/* The horizon: the disc rises from under the bar's edge and is clipped there. */}
          <clipPath id="swSunTopClip"><rect x="0" y="0" width="100" height="62" /></clipPath>
        </defs>
        <g clipPath="url(#swSunTopClip)">
          <path d="M28,62 A22,22 0 0 1 72,62 Z" fill="currentColor" style={{ animation: A(`s138rise 1.1s ${EASE} both`) }} />
        </g>
        <g style={{ stroke: 'currentColor', strokeWidth: 4.5, strokeLinecap: 'round' }}>
          {RAYS.map(([o, x1, y1, x2, y2]) => (
            // 0.70 s the middle, 0.79 s the inner pair, 0.88 s the outer pair, each 0.45 s.
            <line key={o} x1={x1} y1={y1} x2={x2} y2={y2}
              style={{ strokeDasharray: 8.5, animation: A(`s138ray .45s ${EASE} ${0.7 + [2, 1, 0, 1, 2][o] * 0.09}s both`) }} />
          ))}
        </g>
      </svg>
    </>
  );
}

export function Header() {
  const nav = useNavigate();
  const loc = useLocation();
  const n = useNY(15_000);
  const { privacy, setPrivacy } = useWeb();
  // Home · Sundial · Research (handoff 2026-11-27 §1: Income is called Sundial; 2026-11-29: Research; 2026-12-20: Positions
  // moved under the Sundial switch, so Sundial stays underlined there). The ticker page keeps the tab it came from
  // selected (state.from: 'home' | 'sundial' | 'positions').
  const from = (loc.state as { from?: string } | null)?.from;
  const tk = loc.pathname.startsWith('/t/');
  const onPositions = loc.pathname.startsWith('/positions') || (tk && from === 'positions');
  const onIncome = onPositions || loc.pathname.startsWith('/sundial') || (tk && (from === 'sundial' || from === 'income'));
  const onResearch = loc.pathname.startsWith('/research');
  const tabs = [
    { k: 'home', l: 'Home', on: !onPositions && !onIncome && !onResearch, go: () => nav('/home') },
    // every login sees Sundial; Nicolay's board comes without the orders (29 Nov 2026)
    { k: 'sundial', l: 'Sundial', on: onIncome, go: () => nav('/sundial') },
    // Research, the fourth tab (handoff 2026-11-29-research §1): long-term ideas, SpaceX only for now
    { k: 'research', l: 'Research', on: onResearch, go: () => nav('/research') },
  ];
  const pvL = privacy ? 'Show amounts' : 'Hide amounts';
  return (
    <header className="glass-header" style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 10, height: 64 }}>
      <div className="sw-hd" style={{ maxWidth: 1440, height: '100%', margin: '0 auto', padding: '0 48px', display: 'flex', alignItems: 'center', gap: 36 }}>
        {/* The sun and the tabs, 32 apart as in the design (the bar's other gaps stay as built). */}
        <div className="sw-hd-l" style={{ flex: 'none', alignSelf: 'stretch', display: 'flex', gap: 32 }}>
          <button type="button" className="bare" onClick={() => nav('/home')} aria-label="Sunny, Home"
            style={{ position: 'relative', alignSelf: 'stretch', display: 'flex', alignItems: 'flex-end', color: 'var(--ink)' }}>
            <Sun />
          </button>
          <nav className="sw-hd-tabs" style={{ alignSelf: 'stretch', display: 'flex', gap: 32 }}>
            {tabs.map((t) => (
              <button key={t.k} type="button" className="bare sw-navtab" onClick={t.go} aria-current={t.on ? 'page' : undefined}
                style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 9, fontSize: 14, lineHeight: '20px', fontWeight: 400,
                  color: t.on ? 'var(--ink)' : 'var(--grey)', boxShadow: `inset 0 -1px 0 ${t.on ? 'var(--ink)' : 'transparent'}` }}>{t.l}</button>
            ))}
          </nav>
        </div>
        <span className="sw-hd-sp" style={{ flex: 1 }} />
        <TodoButton />
        {/* Activity (161a, 16 Nov 2026): the bell between To do and the eye, when the book's payload carries it. */}
        <ActivityBell />
        <button type="button" className="bare sw-pv" onClick={() => setPrivacy(!privacy)} aria-pressed={privacy} aria-label={pvL} title={pvL}
          style={{ flex: 'none', width: 36, height: 36, borderRadius: '50%', background: privacy ? 'rgba(var(--l), .2)' : 'rgba(128,128,128,.2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ fill: 'none', stroke: 'var(--ink)', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />
            {privacy && <path d="M4 4l16 16" />}
          </svg>
        </button>
        {/* The clock never clips (handoff 2026-11-18): the whole line on a wide bar, the time alone under 720 px; the
            bar's gaps narrow under 760 px and close up under 640 px (three tabs since 24 Nov 2026), where the time may
            wrap onto two lines ("11:00" over "AM ET"). */}
        <span style={{ flex: '0 1 auto', minWidth: 0, fontSize: 12, lineHeight: '14px', letterSpacing: '.04em', color: 'var(--grey)', textAlign: 'right' }}>
          <span className="sw-clk-l" style={{ whiteSpace: 'nowrap' }}>{headerTime(n)}</span>
          <span className="sw-clk-s">{clock12(n)}{'\u00A0'}ET</span>
        </span>
      </div>
      <style>{`.sw .sw-navtab:hover{color:var(--ink)!important}.sw .sw-pv:hover{filter:brightness(1.3)}
.sw .sw-clk-s{display:none}
@media (max-width:720px){.sw .sw-clk-l{display:none}.sw .sw-clk-s{display:inline}}
@media (max-width:760px){.sw .sw-hd{padding:0 32px!important;gap:20px!important}.sw .sw-hd-l{gap:20px!important}.sw .sw-hd-tabs{gap:20px!important}}
@media (max-width:640px){.sw .sw-hd{padding:0 16px!important;gap:10px!important}.sw .sw-hd-l{gap:14px!important}.sw .sw-hd-tabs{gap:18px!important}.sw .sw-hd .sw-todo{margin-right:0!important}.sw .sw-hd-sp{display:none}.sw .sw-hd-l{margin-right:auto}}
@keyframes s138rise{from{transform:translateY(22px)}to{transform:translateY(0)}}
@keyframes s138ray{from{opacity:0;stroke-dashoffset:8}to{opacity:1;stroke-dashoffset:0}}
@keyframes s138glow{from{opacity:0;transform:scaleX(.3)}to{opacity:1;transform:scaleX(1)}}
@keyframes s138breathe{0%,100%{opacity:1}50%{opacity:.65}}`}</style>
    </header>
  );
}
