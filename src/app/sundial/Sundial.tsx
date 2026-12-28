// Sundial's frame: the title, the tabs Today, Forecast, Planner and Coverage (My views opens inside Today), the hedge check and the
// hedge button beside them. The tab is in the address, so a page can be opened again or sent.
import { useCallback, useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { clock, moment, ny, prev, W, WL, MO } from '../lib/days';
import { usePage, warm } from '../lib/data';
import { ACCT_NAME, set, useApp, type Acct } from '../lib/state';
import { useMoment } from '../Shell';
import { st } from '../ui/style';
import type { Data } from './CardData';
import Coverage from './Coverage';
import Forecast from './Forecast';
import HedgeCheck from './HedgeCheck';
import { HedgePill } from './HedgePill';
import { HedgeNote, HedgeSheet } from './HedgeSheet';
import Planner from './Planner';
import Today from './Today';
import { pull, seed } from './ViewsStore';

const TABS = [['today', 'Today', '/sundial'], ['forecast', 'Forecast', '/sundial/forecast'], ['planner', 'Planner', '/sundial/planner'], ['coverage', 'Coverage', '/sundial/coverage']] as const;
/** "Mon Dec 21 · 11:20 AM" */
function When() {
  useMoment(); const q = ny(), m = moment(q), t = m === 'open' ? clock(q) : m === 'pre' ? 'before the open' : m === 'post' ? 'at the close' : `${WL[prev(q).getDay()]}’s close`;
  return <span style={{ fontSize: 15, lineHeight: '20px', color: '#8B8E95' }}>{W[q.getDay()]} {MO[q.getMonth()]} {q.getDate()} · {t}</span>;
}
/** Whose numbers: three words, the one picked is bright. Only for a login that sees both. */
const WHO: Acct[] = ['T', 'S', 'N'];
function Whose({ acct }: { acct: Acct }) {
  const key = (e: KeyboardEvent<HTMLDivElement>) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const j = (WHO.indexOf(acct) + d + 3) % 3; set({ acct: WHO[j] }); (e.currentTarget.children[j] as HTMLElement).focus(); };
  return <div role="radiogroup" aria-label="Whose" onKeyDown={key} style={{ display: 'flex', gap: 18, marginTop: 4 }}>
    {WHO.map((a) => { const on = a === acct; return <button key={a} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} onClick={() => set({ acct: a })} className={st('hover', 'color:#E4E5E8')} style={{ all: 'unset', cursor: 'pointer', fontSize: 15, lineHeight: '28px', fontWeight: on ? 600 : 400, color: on ? '#F2F2F2' : '#8B8E95', transition: 'color .2s' }}>{ACCT_NAME[a]}</button>; })}
  </div>;
}
/** The page's own shapes, only the very first time on a device. */
function Shapes({ missing }: { missing: boolean }) {
  const B = (h: number, r = 28, w?: number) => <span style={{ flex: 'none', width: w ?? '100%', height: h, borderRadius: r, background: '#1A1B1E', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.06)' }} />;
  return <div aria-busy={!missing} style={{ boxSizing: 'border-box', maxWidth: 1440, margin: '0 auto', padding: '4px 48px 112px', display: 'flex', flexDirection: 'column', gap: 44 }}>
    {missing && <p role="status" style={{ margin: 0, fontSize: 15, lineHeight: '20px', color: '#8B8E95' }}>Sundial could not be loaded. It tries again by itself.</p>}
    {B(300)}<div style={{ display: 'flex', gap: 12, overflow: 'hidden' }}>{B(508, 28, 380)}{B(508, 28, 380)}{B(508, 28, 380)}{B(508, 28, 380)}</div>
  </div>;
}

export default function Sundial() {
  const { tab = 'today' } = useParams(), nav = useNavigate(), { acct, accts, uid, hedge } = useApp(), { data, missing } = usePage<Data>(acct, 'sundial');
  const i = tab === 'forecast' ? 1 : tab === 'planner' ? 2 : tab === 'coverage' || tab === 'steps' ? 3 : 0, H = data?.hedge ?? null, close = useCallback(() => set({ hedge: false }), []), open = useCallback(() => set({ hedge: true }), []);
  // his own views, notes and ranges come with the page. Another person picked here: after the page has drawn, not while it draws
  const sown = useRef(false); if (data && !sown.current) { sown.current = true; seed(acct, data); }
  useLayoutEffect(() => { if (data) seed(acct, data); }, [acct, data]);
  useEffect(() => { void pull(); }, [uid]);
  useEffect(() => { accts.forEach((a) => { if (a !== acct) warm(a, 'sundial'); }); }, [accts, acct]);
  useEffect(() => close, [close]);
  const go = (j: number) => nav(TABS[j][2]), key = (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const j = (i + d + TABS.length) % TABS.length; go(j); (e.currentTarget.querySelectorAll('[role=tab]')[j] as HTMLElement).focus(); };
  return (
    <div style={{ position: 'relative', paddingTop: 48, fontFamily: "'Inter',system-ui,-apple-system,sans-serif", fontVariantNumeric: 'tabular-nums' }}>
      <div style={{ boxSizing: 'border-box', width: '100%', maxWidth: 1440, margin: '0 auto', padding: '32px 48px 20px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px 24px', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><h1 style={{ margin: 0, fontSize: 32, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.01em' }}>Sundial</h1><When />{accts.includes('T') && <Whose acct={acct} />}</div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
          <div role="tablist" aria-label="Sundial views" onKeyDown={key} style={{ position: 'relative', flex: 'none', display: 'inline-flex', padding: 4, borderRadius: 999, background: 'rgba(255,255,255,.12)' }}>
            <span aria-hidden="true" style={{ position: 'absolute', top: 4, left: 4, width: 128, height: 40, borderRadius: 999, background: '#E4E5E8', transform: `translateX(${i * 128}px)`, transition: 'transform .38s cubic-bezier(.3,.8,.25,1)' }} />
            {TABS.map(([k, l], j) => <button key={k} type="button" role="tab" aria-selected={i === j} tabIndex={i === j ? 0 : -1} onPointerEnter={() => (j === 1 || j === 2) && warm(acct, 'forecast')} onClick={() => go(j)} style={{ all: 'unset', cursor: 'pointer', position: 'relative', boxSizing: 'border-box', width: 128, height: 40, textAlign: 'center', padding: '10px 0', borderRadius: 999, fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap', color: i === j ? '#1A1B1E' : '#E4E5E8', transition: 'color .3s ease' }}>{l}</button>)}
          </div>
          {(i === 0 || i === 2) && <div style={{ flex: 1, minWidth: 0 }}><HedgeCheck acct={acct} onOpen={() => go(1)} /></div>}
          <div style={{ flex: 'none', marginLeft: 'auto' }}>{H && <HedgePill z={H.z} onOpen={open} />}</div>
        </div>
      </div>
      <div key={TABS[i][0]} role="tabpanel" aria-label={TABS[i][1]} style={{ animation: 'snIn20 .35s ease backwards' }}>
        {i === 1 ? <Forecast acct={acct} /> : i === 2 ? <Planner acct={acct} /> : data ? i === 3 ? <Coverage acct={acct} data={data} /> : <Today acct={acct} data={data} views={tab === 'views'} /> : <Shapes missing={missing} />}
      </div>
      {H && data && <div style={{ position: 'fixed', inset: 0, zIndex: 58, pointerEvents: 'none' }}><HedgeNote h={H} day={data.sess} open={hedge} onOpen={open} /></div>}
      {H && <HedgeSheet h={H} open={hedge} onClose={close} />}
    </div>
  );
}
