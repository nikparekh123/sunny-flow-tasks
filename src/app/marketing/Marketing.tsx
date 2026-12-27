// The marketing page (design package of 27 Dec 2026, file 09): one page, no scrolling, that plays by itself and stops.
// His words, unchanged. No data and no sign-in here; Client login opens its own page.
import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCss } from '../ui/style';
import { mount } from './lines';

const CSS = `.mk{position:relative;height:100vh;height:100dvh;min-height:520px;overflow:hidden;background:#101113;color:#E4E5E8;font-family:'Inter',system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased}
.mk *{box-sizing:border-box}.mk button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.mk button:focus-visible{outline:2px solid #E4E5E8;outline-offset:3px;border-radius:999px}
.mk-s{position:absolute;inset:0;overflow:hidden;cursor:pointer;-webkit-tap-highlight-color:transparent}
.mk-w{max-width:1440px;margin:0 auto;padding:0 48px}
.mk .mk-in{display:flex;align-items:center;height:44px;padding:0 4px;font-size:15px;line-height:20px;color:#AEB1B8;transition:color .2s}.mk .mk-in:hover{color:#E4E5E8}
.mk-t{position:relative;padding-top:clamp(88px,12vh,124px);display:grid;justify-items:start}.mk-g{grid-area:1/1}.mk-g h1,.mk-g h2{margin:0;font-size:clamp(30px,3.6vw,52px);line-height:1.18;font-weight:500;letter-spacing:-.03em}
.mk .mk-g p{margin:clamp(14px,2vh,20px) 0 0;max-width:700px;font-size:clamp(17px,1.4vw,20px);line-height:1.5;letter-spacing:-.012em;color:#AEB1B8;text-wrap:balance;opacity:0}.mk-g:last-child p{max-width:min(620px,52vw)}
.mk-bb{position:absolute;left:0;right:0;bottom:24px}.mk .mk-ag{display:inline-flex;align-items:center;gap:9px;height:44px;padding:0 20px 0 16px;border-radius:22px;background:#25262A;font-size:15px;line-height:20px;font-weight:500;color:#E4E5E8;opacity:0;visibility:hidden;transition:opacity .5s ease,background .2s}.mk .mk-ag:hover{background:#2E2F34}
.mk-sm{margin-top:16px;font-size:12px;line-height:16px;color:#8B8E95}.mk-sm>div{display:flex;justify-content:space-between;align-items:flex-end;gap:4px 48px}.mk-sm span{flex:0 1 auto;max-width:690px;text-wrap:balance}.mk-sm span+span{max-width:600px;text-align:right}
@media (max-width:760px){.mk-w{padding:0 24px}.mk-t{padding-top:92px}.mk-g:last-child h2{max-width:196px;font-size:27px}.mk .mk-g p{font-size:16px;line-height:1.45;text-wrap:pretty}.mk .mk-g:last-child p{max-width:186px;font-size:15px}.mk-bb{bottom:16px}.mk-sm{margin-top:12px;font-size:11px;line-height:15px}.mk-sm>div{flex-direction:column;align-items:flex-start}.mk-sm span+span{text-align:left}}
@media (max-width:385px){.mk .mk-g:last-child p{max-width:calc(100vw - 205px)}}@media (max-width:365px){.mk-g:last-child h2{max-width:170px;font-size:24px}.mk .mk-g:last-child p{max-width:calc(100vw - 212px);font-size:14px}}`;   // the last two rules keep his words off the green line on the narrowest phones

const PARTS: [string, string][] = [
  ['Most lines stay flat.|A few change everything.', 'We don’t pick winners. We make room for them.'],
  ['Most of this is noise.', 'Thousands of companies. Most go nowhere. Some go under. A rare few go vertical, and they carry everything else.'],
  ['Everyone thinks they know which ones.', 'They chase the story. They bet the house on one line. Maybe AI wins. Maybe not. Nobody knows. We don’t pretend to.'],
  ['We do the opposite.|We seed an entire forest.', 'Then we wait. Some won’t make it. Some stay small. A few become giants, and we don’t cut one for growing tall. Our software tends them all.'],
  ['Great things take time.|We have time.', 'A forest takes years. We’re a small family firm, built to wait. Venture capital thinking, in public markets, with tomorrow in mind.'],
];
// The story waits while the login is open, so "Back to site" goes on from the same second. Signing in clears it.
const KEEP = 'sunny.story';
const took = () => { try { const v = sessionStorage.getItem(KEEP); sessionStorage.removeItem(KEEP); return v == null || !isFinite(+v) ? null : +v; } catch { return null; } };
const login = () => { void import('../login/Login').catch(() => {}); };   // fetched when he points at it, never before

export default function Marketing() {
  useCss('mk', CSS);
  const root = useRef<HTMLDivElement>(null), run = useRef<ReturnType<typeof mount> | null>(null), nav = useNavigate();
  useEffect(() => {
    const r = mount(root.current!, took());
    run.current = r;
    return () => { r.stop(); run.current = null; };
  }, []);
  const goIn = () => { try { sessionStorage.setItem(KEEP, String(run.current?.at() ?? 0)); } catch { /* it starts again */ } nav('/login'); };
  return (
    <div className="mk">
      <div ref={root} className="mk-s">
        <main>
          <canvas data-room="" aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, width: '100%', pointerEvents: 'none' }} />
          <canvas data-cv="" role="img" aria-label="Four made up lines. One shoots up: about 4% of stocks created all of the market’s gain above Treasury bills, 1926 to 2016. The others climb a little, stay flat or fall." style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }} />
          <header style={{ position: 'absolute', left: 0, right: 0, top: 0, zIndex: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 80 }} className="mk-w">
              <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <svg aria-hidden="true" width="46" height="26" viewBox="14 22 72 40" style={{ display: 'block' }}>
                  <path d="M28,62 A22,22 0 0 1 72,62 Z" fill="currentColor" />
                  <g style={{ stroke: 'currentColor', strokeWidth: 4.5, strokeLinecap: 'round' }}>
                    <path d="M50 33V25M35.500 36.890L31.500 29.960M64.500 36.890L68.500 29.960M24.890 47.500L17.960 43.500M75.110 47.500L82.040 43.500" />
                  </g>
                </svg>
                <span style={{ fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-.02em' }}>Sunny</span>
              </span>
              <button type="button" onClick={goIn} onPointerEnter={login} onFocus={login} className="mk-in">Client login</button>
            </div>
          </header>
          <div data-box="" className="mk-w mk-t">
            {PARTS.map(([t, p], i) => {
              const H = i ? 'h2' : 'h1';
              return <div key={t} className="mk-g"><H data-h="" data-t={t} aria-label={t.replace('|', ' ')} /><p data-b="">{p}</p></div>;
            })}
          </div>
          <div className="mk-bb">
            <div className="mk-w">
              <button type="button" data-again="" className="mk-ag">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" style={{ display: 'block', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }}>
                  <path d="M14.2 6.2A6 6 0 1 0 15 9" />
                  <path d="M14.6 2.9v3.5h-3.5" />
                </svg>Play again
              </button>
            </div>
            <div data-foot="" className="mk-sm">
              <div className="mk-w">
                <span>Illustration only. Lines do not represent actual investments or results. Share of stocks from Bessembinder, “Do Stocks Outperform Treasury Bills?”, Journal of Financial Economics, 2018, covering US stocks 1926 to 2016.</span>
                <span>© 2026 Sunny. Investing carries risk, and you can lose money. Nothing on this page is advice or an offer.</span>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
