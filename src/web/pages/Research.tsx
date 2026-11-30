/* eslint-disable @typescript-eslint/no-explicit-any */
// Research, the fourth tab (handoff 2026-11-29-research README §1-§2, Explorations 212 "the rail"). SpaceX is the only
// idea for now (Nik, 30 Nov: "dont show NVDA for now"), so the tab opens straight on SpaceX with no ideas list or strip
// (the reference's `ideas one`); they come back with a second idea.
//   wide (960 px of content and up): a sticky rail on the left (the idea, its price, the holding line, one row per
//     section) and the open section on the right; Now is the default.
//   narrow: the shelf: the idea's header, Now, then a card per section; a section opens with ‹ SpaceX and tabs.
// Every page change slides in (deeper from the right, back from the left; a fade under Reduce Motion) and starts at the
// top. The holding line follows the account: Nicolay and Together show Nicolay's, Sunny none; the eye hides it.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useBooks, useResearch, type J } from '../lib/data';
import { useWeb } from '../lib/state';
import { Disc } from '../income/ui';
import {
  AMB, BOX, GREY, INK, INK2, RED, NAMES, SHORT, PILL,
  Alerts, DetailCards, Links, Owners, Prize, Promises, Questions, Rivals, Rules, Scorecard, Tripped, Valuation, Week,
} from '../research/parts';

const NARROW_UNDER = 960;
const ORDER = ['now', 'sc', 'ru', 'rv', 'pr', 'qa', 'ow', 'lk', 'tm'];

export default function Research() {
  const { pg: raw } = useParams();
  const pg = raw && ORDER.includes(raw) ? raw : 'now';
  const nav = useNavigate();
  const qc = useQueryClient();
  const { book, privacy } = useWeb();
  const { data: members } = useBooks();
  const q = useResearch('spacex');
  const d: J = q.data;
  const box = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  useEffect(() => {
    const el = box.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < NARROW_UNDER));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // the move: deeper from the right, back from the left, 48 px over 420 ms; a 160 ms fade under Reduce Motion
  const prev = useRef(pg);
  useLayoutEffect(() => {
    const from = prev.current; prev.current = pg;
    if (from === pg) return;
    window.scrollTo({ top: 0 });
    const m = main.current; if (!m || !m.animate) return;
    const rm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const dir = ORDER.indexOf(pg) === 0 ? -1 : ORDER.indexOf(from) === 0 ? 1 : ORDER.indexOf(pg) > ORDER.indexOf(from) ? 1 : -1;
    m.animate(rm ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translateX(${dir * 48}px)` }, { opacity: 1, transform: 'none' }],
      { duration: rm ? 160 : 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }, [pg]);

  const go = useCallback((k: string, then?: () => void) => { nav(k === 'now' ? '/research' : `/research/${k}`); if (then) setTimeout(then, 80); }, [nav]);
  const refresh = useCallback(() => void qc.invalidateQueries({ queryKey: ['sw', 'research', 'spacex'] }), [qc]);
  const focusLink = () => go('lk', () => (document.querySelector('[data-r-in]') as HTMLInputElement | null)?.focus());
  const openNote = () => { setNoteOpen(true); go('lk', () => (document.querySelector('[data-r-note]') as HTMLTextAreaElement | null)?.focus()); };

  if (!d) {
    return (
      <div ref={box} aria-busy="true" style={{ maxWidth: 1440 }}>
        {q.isError ? <p style={{ marginTop: 24, fontSize: 15, color: GREY }}>Research is not answering. It tries again shortly.</p> : null}
      </div>
    );
  }

  // the holding line follows the account picked; the eye hides it
  const h = book === 'S' ? null : d.hold?.N ?? (book === 'T' ? d.hold?.S : null) ?? null;
  const hold: string = h ? (privacy ? h.priv : h.d) : '';
  const author = (members ?? []).some((m) => m.book_id === 'S' && m.role === 'owner') ? 'Nik' : 'Nicolay';
  const H = narrow ? 28 : 32;
  const rows = [{ k: 'now', t: 'Now', s: d.alerts.t, mk: d.st !== 'clear', mdc: d.st === 'trip' ? RED : AMB },
    ...d.det.map((x: J) => ({ k: x.k, t: x.t, s: x.big, mk: !!x.mk, mdc: x.mdc === 'trip' ? RED : AMB }))];

  const section = (k: string) => {
    switch (k) {
      case 'sc': return <Scorecard d={d} h={H} />;
      case 'ru': return <Rules d={d} h={H} />;
      case 'rv': return <Rivals d={d} h={H} narrow={narrow} />;
      case 'pr': return <Promises d={d} h={H} narrow={narrow} />;
      case 'qa': return <Questions d={d} h={H} />;
      case 'ow': return <Owners d={d} h={H} narrow={narrow} />;
      case 'lk': return <Links d={d} h={H} narrow={narrow} author={author} onChange={refresh} noteOpen={noteOpen} setNoteOpen={setNoteOpen} />;
      case 'tm': return <Prize d={d} h={H} />;
      default: return null;
    }
  };
  const now = (
    <>
      {d.tripped ? <Tripped d={d} toSc={() => go('sc')} /> : null}
      <Alerts d={d} narrow={narrow} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: narrow ? 28 : '40px 32px', alignItems: 'stretch' }}>
        <Week d={d} narrow={narrow} />
        <Valuation d={d} />
      </div>
    </>
  );
  const addBtns = (
    <div style={{ display: 'flex', gap: 8 }}>
      <button type="button" className="bare rs-ghost" onClick={focusLink} style={btn}>Add a link</button>
      <button type="button" className="bare rs-ghost" onClick={openNote} style={btn}>Add a note</button>
    </div>
  );

  if (narrow) {
    return (
      <div ref={box} style={{ maxWidth: 1440 }}>
        <div ref={main} style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {pg === 'now' ? (
            <>
              <Header d={d} hold={hold} big />
              {now}
              <DetailCards d={d} go={(k) => go(k)} />
            </>
          ) : (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <button type="button" className="bare rs-ghost" onClick={() => go('now')} style={{ ...btn, alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 16px 0 10px' }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>{d.name}
                </button>
                <nav aria-label="Details" style={{ display: 'flex', gap: 28, overflowX: 'auto', scrollbarWidth: 'none', boxShadow: 'inset 0 -1px 0 rgba(255,255,255,.1)' }}>
                  {ORDER.slice(1).map((k) => (
                    <button key={k} type="button" className="bare" onClick={() => go(k)} aria-current={k === pg ? 'page' : undefined}
                      style={{ flex: 'none', padding: '8px 0 11px', fontSize: 15, lineHeight: '20px', fontWeight: k === pg ? 500 : 400, color: k === pg ? INK : GREY, boxShadow: `inset 0 -2px 0 ${k === pg ? INK : 'transparent'}`, whiteSpace: 'nowrap' }}>{SHORT[k]}</button>
                  ))}
                </nav>
              </div>
              {section(pg)}
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div ref={box} style={{ maxWidth: 1440, display: 'flex', gap: 48, alignItems: 'flex-start' }}>
      <aside aria-label={d.name} style={{ flex: '0 0 320px', position: 'sticky', top: 88, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Header d={d} hold={hold} />
        <nav aria-label="Sections" style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: 6, borderRadius: 20, background: BOX, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.1)' }}>
          {rows.map((r) => (
            <button key={r.k} type="button" className="bare rs-row" onClick={() => go(r.k)} aria-current={r.k === pg ? 'page' : undefined}
              style={{ boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 8px', gap: '2px 10px', alignItems: 'center', padding: '11px 14px 12px', borderRadius: 14,
                background: r.k === pg ? '#1E1E1E' : 'transparent', textAlign: 'left', transition: 'background-color .2s' }}>
              <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: INK }}>{r.t}</span>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: r.mk ? r.mdc : 'transparent' }} />
              <span style={{ gridColumn: '1 / -1', fontSize: 13, lineHeight: '17px', color: GREY, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.s}</span>
            </button>
          ))}
        </nav>
        <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>{d.updated}</span>
      </aside>
      <div ref={main} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 40 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 36, flexWrap: 'wrap' }}>
          <nav aria-label="Path" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>
            {pg === 'now'
              ? <span style={{ color: INK }}>{d.name}</span>
              : <><button type="button" className="bare" onClick={() => go('now')} style={{ color: GREY, fontWeight: 500 }}>{d.name}</button><span aria-hidden="true" style={{ color: '#5A5A5A' }}>›</span><span aria-current="page" style={{ color: INK }}>{NAMES[pg]}</span></>}
          </nav>
          {pg === 'now' ? addBtns : null}
        </div>
        {pg === 'now' ? now : section(pg)}
      </div>
    </div>
  );
}

const btn = { boxSizing: 'border-box' as const, height: 36, padding: '0 16px', borderRadius: 18, boxShadow: PILL, fontSize: 15, lineHeight: '36px', fontWeight: 500, whiteSpace: 'nowrap' as const, color: INK };

/** The idea: logo, name and ticker, the price and the day's move, the company value, the holding line. */
function Header({ d, hold, big }: { d: J; hold: string; big?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: big ? 14 : 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: big ? 12 : 10 }}>
        <Disc t={d.ticker} size={big ? 40 : 32} fs={9} />
        <span style={{ fontSize: big ? 28 : 20, lineHeight: big ? '34px' : '24px', fontWeight: 700 }}>{d.name}</span>
        <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, color: GREY }}>{d.ticker}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px 12px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: big ? 48 : 40, lineHeight: big ? '52px' : '44px', fontWeight: 700, letterSpacing: '-.02em' }}>{d.price.d}</span>
        <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>{d.price.mv}</span>
      </div>
      <span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{d.value.d}</span>
      {hold ? <span style={{ fontSize: 13, lineHeight: '17px', color: INK2 }}>{hold}</span> : null}
      {big ? <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>{d.updated}</span> : null}
    </div>
  );
}
