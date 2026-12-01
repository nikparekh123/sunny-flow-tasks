/* eslint-disable @typescript-eslint/no-explicit-any */
// Research, the fourth tab (handoff 2026-11-29-research README §1-§2, Explorations 212 "the rail"). SpaceX is the only
// idea for now (Nik, 30 Nov: "dont show NVDA for now"), but the tab keeps the full design (Nik, 30 Nov: "I never thought
// you will remove the main page of research"): it opens on All ideas, one card per idea, and the ideas strip (All ideas,
// then each idea with its logo and dot) sits on top of every page. /research is the list, /research/spacex the idea,
// /research/spacex/sc a section (old /research/sc links still land on the section).
//   wide (960 px of content and up): a sticky rail on the left (the idea, its price, the holding line, one row per
//     section) and the open section on the right; Now is the default.
//   narrow: the shelf: the idea's header, Now, then a card per section; a section opens with ‹ SpaceX and tabs.
// Every page change slides in (deeper from the right, back from the left; a fade under Reduce Motion) and starts at the
// top. The holding line follows the account: Nicolay and Together show Nicolay's, Sunny none; the eye hides it.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useBooks, useResearch, useResearchIdeas, type J } from '../lib/data';
import { useWeb } from '../lib/state';
import { Disc } from '../income/ui';
import {
  AMB, BOX, GREY, INK, INK2, RED, SHORT, PILL, L8,
  Alerts, DetailCards, Links, Owners, Prize, Promises, Questions, Rivals, Rules, Scorecard, Tripped, Valuation, Week,
} from '../research/parts';

const NARROW_UNDER = 960;
const ORDER = ['now', 'sc', 'ru', 'rv', 'pr', 'qa', 'ow', 'lk', 'tm'];
const IDEAS = ['spacex'];

export default function Research() {
  const { idea: rawIdea, pg: rawPg } = useParams();
  const legacy = !!rawIdea && ORDER.includes(rawIdea);
  const idea = legacy ? 'spacex' : rawIdea && IDEAS.includes(rawIdea) ? rawIdea : null;
  const list = !idea;
  const pg = list ? 'list' : legacy ? rawIdea! : rawPg && ORDER.includes(rawPg) ? rawPg : 'now';
  const nav = useNavigate();
  const qc = useQueryClient();
  const { book, privacy } = useWeb();
  const { data: members } = useBooks();
  const q = useResearch('spacex');
  const iq = useResearchIdeas();
  const d: J = q.data;
  const ideas: J[] | null = iq.data?.ideas ?? null;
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

  // the move: deeper from the right, back from the left, 48 px over 420 ms; changing idea (or to and from All ideas)
  // rises 12 px; a 160 ms fade under Reduce Motion. Every change starts at the top.
  const view = list ? 'list' : `${idea}/${pg}`;
  const prev = useRef(view);
  useLayoutEffect(() => {
    const from = prev.current; prev.current = view;
    if (from === view) return;
    window.scrollTo({ top: 0 });
    const m = main.current; if (!m || !m.animate) return;
    const rm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const [fi, fp] = from.split('/'), [ti, tp] = view.split('/');
    let t = 'translateY(12px)';
    if (fi === ti && fp && tp) {
      const dir = ORDER.indexOf(tp) === 0 ? -1 : ORDER.indexOf(fp) === 0 ? 1 : ORDER.indexOf(tp) > ORDER.indexOf(fp) ? 1 : -1;
      t = `translateX(${dir * 48}px)`;
    }
    m.animate(rm ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: t }, { opacity: 1, transform: 'none' }],
      { duration: rm ? 160 : 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }, [view]);

  const go = useCallback((k: string, then?: () => void) => { nav(k === 'now' ? `/research/${idea ?? 'spacex'}` : `/research/${idea ?? 'spacex'}/${k}`); if (then) setTimeout(then, 80); }, [nav, idea]);
  const goIdea = useCallback((k: string) => nav(k === 'list' ? '/research' : `/research/${k}`), [nav]);
  const refresh = useCallback(() => void qc.invalidateQueries({ queryKey: ['sw', 'research', 'spacex'] }), [qc]);
  const focusLink = () => go('lk', () => (document.querySelector('[data-r-in]') as HTMLInputElement | null)?.focus());
  const openNote = () => { setNoteOpen(true); go('lk', () => (document.querySelector('[data-r-note]') as HTMLTextAreaElement | null)?.focus()); };

  if (list ? !ideas : !d) {
    return (
      <div ref={box} aria-busy="true" style={{ maxWidth: 1440 }}>
        {(list ? iq.isError : q.isError) ? <p style={{ marginTop: 24, fontSize: 15, color: GREY }}>Research is not answering. It tries again shortly.</p> : null}
      </div>
    );
  }

  const strip = ideas ? <Strip ideas={ideas} on={list ? 'list' : idea!} go={goIdea} /> : null;
  if (list) {
    return (
      <div ref={box} style={{ maxWidth: 1440 }}>
        <div ref={main} style={{ display: 'flex', flexDirection: 'column', gap: narrow ? 28 : 40 }}>
          {strip}
          <IdeasList ideas={ideas!} book={book} privacy={privacy} go={goIdea} />
        </div>
      </div>
    );
  }

  const hold = holdLine(d.hold, book, privacy);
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
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px 24px', minHeight: 36, flexWrap: 'wrap' }}>
                {strip}
                {addBtns}
              </div>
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
                <nav aria-label="Details" style={{ display: 'flex', gap: 28, overflowX: 'auto', scrollbarWidth: 'none', boxShadow: 'inset 0 -1px 0 rgba(var(--l), .1)' }}>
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
        <nav aria-label="Sections" style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: 6, borderRadius: 20, background: BOX, boxShadow: 'inset 0 0 0 1px rgba(var(--l), .1)' }}>
          {rows.map((r) => (
            <button key={r.k} type="button" className="bare rs-row" onClick={() => go(r.k)} aria-current={r.k === pg ? 'page' : undefined}
              style={{ boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 8px', gap: '2px 10px', alignItems: 'center', padding: '11px 14px 12px', borderRadius: 14,
                background: r.k === pg ? 'var(--hover-2)' : 'transparent', textAlign: 'left', transition: 'background-color .2s' }}>
              <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: INK }}>{r.t}</span>
              <span aria-hidden="true" style={{ width: 8, height: 8, borderRadius: '50%', background: r.mk ? r.mdc : 'transparent' }} />
              <span style={{ gridColumn: '1 / -1', fontSize: 13, lineHeight: '17px', color: GREY }}>{r.s}</span>
            </button>
          ))}
        </nav>
        <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>{d.updated}</span>
      </aside>
      <div ref={main} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 40 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px 24px', minHeight: 36, flexWrap: 'wrap' }}>
          {strip}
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

/** The holding line follows the account picked: Nicolay and Together show Nicolay's, Sunny none; the eye hides it. */
function holdLine(hold: J, book: string | null | undefined, privacy: boolean): string {
  const h = book === 'S' ? null : hold?.N ?? (book === 'T' ? hold?.S : null) ?? null;
  return h ? (privacy ? h.priv : h.d) : '';
}

const DOT: Record<string, [string, string, string]> = { trip: ['Tripped', RED, 'none'], watch: ['Watching', AMB, 'none'], clear: ['All clear', 'transparent', 'inset 0 0 0 1.5px var(--grey)'] };

/** The ideas strip on top of every Research page: All ideas, then each idea with its logo, and a dot while a breaker
    watches (amber) or trips (red). The picked chip is a #424242 fill; the rest a 20% ring. */
function Strip({ ideas, on, go }: { ideas: J[]; on: string; go: (k: string) => void }) {
  const chips = [{ k: 'list', t: 'All ideas', tk: '', st: 'clear' }, ...ideas.map((i) => ({ k: i.k, t: i.name, tk: i.ticker, st: i.st }))];
  return (
    <div role="group" aria-label="Ideas" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {chips.map((c) => {
        const picked = c.k === on, dot = c.st === 'trip' ? RED : c.st === 'watch' ? AMB : null;
        return (
          <button key={c.k} type="button" className={picked ? 'bare' : 'bare rs-ghost'} onClick={() => go(c.k)} aria-pressed={picked}
            aria-label={c.t + (dot ? `, ${DOT[c.st][0]}` : '')}
            style={{ boxSizing: 'border-box', height: 36, padding: `0 16px 0 ${c.tk ? 6 : 16}px`, borderRadius: 18, display: 'inline-flex', alignItems: 'center', gap: 8,
              background: picked ? 'var(--chip-on)' : 'transparent', boxShadow: picked ? 'none' : PILL, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: INK, whiteSpace: 'nowrap', transition: 'background-color .2s' }}>
            {c.tk ? <Disc t={c.tk} size={24} fs={6} /> : null}
            <span>{c.t}</span>
            {dot ? <span aria-hidden="true" style={{ flex: 'none', width: 6, height: 6, borderRadius: '50%', background: dot }} /> : null}
          </button>
        );
      })}
    </div>
  );
}

/** All ideas (Explorations 211a): one card per idea, what needs Nik first (the server sorts tripped, watching, clear). */
function IdeasList({ ideas, book, privacy, go }: { ideas: J[]; book: string | null | undefined; privacy: boolean; go: (k: string) => void }) {
  const n = (st: string) => ideas.filter((i) => i.st === st).length;
  const sum = `${ideas.length} ${ideas.length === 1 ? 'idea' : 'ideas'}` + ([['trip', 'tripped'], ['watch', 'watching'], ['clear', 'all clear']] as const)
    .filter(([st]) => n(st)).map(([st, w]) => ` · ${n(st)} ${w}`).join('');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h1 style={{ margin: 0, fontSize: 32, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.01em' }}>Research</h1>
        <span style={{ fontSize: 15, lineHeight: '20px', color: GREY }}>{sum}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(340px, 100%), 1fr))', gap: 12 }}>
        {ideas.map((i) => {
          const [sw, dc, ds] = DOT[i.st] ?? DOT.clear;
          const hold = holdLine(i.hold, book, privacy) || 'Not held';
          return (
            <button key={i.k} type="button" className="bare rs-card" onClick={() => go(i.k)}
              aria-label={`${i.name}, ${i.price?.d}, ${i.price?.mv}. ${sw}${i.st === 'clear' ? '' : ': ' + i.stLine}. ${i.wk}.`}
              style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '18px 20px 20px', borderRadius: 20, background: BOX, textAlign: 'left', color: INK,
                boxShadow: i.st === 'trip' ? 'inset 0 0 0 1.5px rgba(var(--l), .42)' : 'inset 0 0 0 1px rgba(var(--l), .1)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Disc t={i.ticker} size={32} fs={8} />
                <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>{i.name}</span>
                <span style={{ flex: 1, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: GREY }}>{i.ticker}</span>
                <span aria-hidden="true" style={{ flex: 'none', marginLeft: 4, fontSize: 20, lineHeight: '20px', color: 'var(--grey4)' }}>›</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px 12px', flexWrap: 'wrap', paddingTop: 14 }}>
                <span style={{ fontSize: 34, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.02em' }}>{i.price?.d}</span>
                <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{i.price?.mv}</span>
              </div>
              <span style={{ paddingTop: 4, fontSize: 13, lineHeight: '17px', color: GREY }}>{hold}</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 16, paddingTop: 14, borderTop: L8 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>
                  <span aria-hidden="true" style={{ flex: 'none', boxSizing: 'border-box', width: 8, height: 8, borderRadius: '50%', background: dc, boxShadow: ds }} />{sw}
                </span>
                <span style={{ fontSize: 15, lineHeight: '21px', color: INK2, textWrap: 'pretty' } as React.CSSProperties}>{i.stLine}</span>
              </div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4, marginTop: 14, paddingTop: 14, borderTop: L8 }}>
                <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, color: GREY }}>{i.wk}</span>
                <span style={{ fontSize: 15, lineHeight: '21px', textWrap: 'pretty' } as React.CSSProperties}>{i.wkLine}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
