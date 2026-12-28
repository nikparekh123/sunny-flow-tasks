// Every open note of every card in one line (design: Sundial Notes). A press on the circle and it is done. Never an order.
import { Fragment } from 'react';
import { isoOf, next, ny, WL } from '../lib/days';
import { useMoment } from '../Shell';
import type { Pos } from './CardData';
import { less } from '../lib/motion';
import { st } from '../ui/style';
import { awake, type S1 } from './StepsDraw';
import { endNote, undoNote, useViews } from './ViewsStore';

/** One yellow pill, however many steps are reached: only the names. A name slides to its card. Sunny writes it, he cannot tick it off. */
function Reached({ L, onOpen }: { L: Pos[]; onOpen: (t: string) => void }) {
  const more = L.length > 4 ? L.length - 3 : 0, S = more ? L.slice(0, 3) : L, lab = L.length > 1 ? `${L.length} steps reached:` : 'Step reached:';
  const slide = (t: string) => { const e = document.querySelector(`[data-step="${CSS.escape(t)}"]`); if (e) e.scrollIntoView({ behavior: less() ? 'auto' : 'smooth', block: 'center', inline: 'center' }); else onOpen(t); };
  const W = [...S.map((n, i) => ({ t: n.t, nm: n.nm, w: n.nm + (i < S.length - 1 ? ',' : '') })), ...(more ? [{ t: L[3].t, nm: L[3].nm, w: `and ${more} more` }] : [])];
  return <span role="group" aria-label={lab} style={{ boxSizing: 'border-box', maxWidth: '100%', display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: '0 5px', minHeight: 32, padding: '5px 14px', borderRadius: 16, background: '#FFF000', color: '#161616', fontWeight: 500 }}>
    <span>{lab}</span>{W.map((x) => <button key={x.t} type="button" onClick={() => slide(x.t)} aria-label={`Go to ${x.nm}`} className={st('hover', 'text-decoration:underline')} style={{ all: 'unset', cursor: 'pointer', lineHeight: '22px', fontWeight: 700, whiteSpace: 'nowrap' }}>{x.w}</button>)}
  </span>;
}

export function Notes({ names, books, steps, onOpen }: { names: Pos[]; books: string[]; steps: Map<string, S1[]>; onOpen: (t: string) => void }) {
  const { m } = useMoment(), s = useViews(), nm = (t: string) => names.find((n) => n.t === t)?.nm, low = (x: string) => x[0].toLowerCase() + x.slice(1), q = ny(), nx = next(q), tom = new Date(q.getFullYear(), q.getMonth(), q.getDate() + 1);
  const late = m === 'post' && q.getHours() >= 4, bad = s.bad.startsWith('note:') ? s.notes.find((n) => `note:${n.id}` === s.bad) : null;
  const TL = names.flatMap((n) => s.notes.filter((y) => y.t === n.t && books.includes(y.b)).map((y) => ({ id: y.id, nm: n.nm, t: y.x, can: s.own.includes(y.b), go: () => endNote(y.id, 'done'), c: y.d ? '#8B8E95' : '#E4E5E8', td: y.d ? 'line-through' : 'none', bc: y.d ? '#E4E5E8' : '#8B8E95', bg: y.d ? '#E4E5E8' : 'transparent', sk: y.d ? '#101113' : 'rgba(228,229,232,.45)' })));
  const un = s.un && nm(s.un.n.t) && books.includes(s.un.n.b) ? s.un : null, no = s.bad.startsWith('note:');
  const hit = names.filter((n) => awake(steps.get(n.t) ?? []));
  const v = {
    lab: m === 'open' ? 'To do today' : m === 'weekend' ? `To do ${WL[nx.getDay()]}` : late ? (isoOf(nx) === isoOf(tom) ? 'To do tomorrow' : `To do ${WL[nx.getDay()]}`) : 'To do when it opens', TL, anyT: TL.length > 0 || !!un || no || hit.length > 0,
    hasU: !!un || no, canU: !!un && !no, uT: no ? `${bad ? `${nm(bad.t) ?? ''}, ${low(bad.x)}, not saved` : 'That note was not saved'}` : un ? `${nm(un.n.t)}, ${low(un.n.x)}, ${un.w}` : '', undo: undoNote,
  };
  return (
      <>
      {v.anyT && <>
        <div style={{ display: "flex", alignItems: "center", gap: "4px 18px", flexWrap: "wrap", minHeight: "52px", boxSizing: "border-box", padding: "8px 20px", borderRadius: "18px", background: "#1A1B1E", fontFamily: "'Inter',system-ui,-apple-system,sans-serif", color: "#E4E5E8", fontSize: "14px", lineHeight: "20px" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontWeight: "600" }}>
            <span aria-hidden="true" style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#FFF000" }} />{v.lab}
          </span>
          {hit.length > 0 && <Reached L={hit} onOpen={onOpen} />}
          {(v.TL || []).map((t: any, _i: number) => <Fragment key={t.id}>
            <button type="button" onClick={t.go} disabled={!t.can} aria-label={`Done: ${t.nm}, ${t.t}`} style={{ all: "unset", cursor: t.can ? "pointer" : "default", display: "inline-flex", alignItems: "center", gap: "8px", height: "36px", whiteSpace: "nowrap", color: t.c, textDecoration: t.td }}>
              <span aria-hidden="true" style={{ boxSizing: "border-box", width: "20px", height: "20px", borderRadius: "50%", border: `1.5px solid ${t.bc}`, background: t.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <svg width="10" height="10" viewBox="0 0 10 10" style={{ display: "block" }}>
                  <path d="M2 5.2l2 2 4-4.4" fill="none" stroke={t.sk} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span>
                <span style={{ color: "#8B8E95" }}>{t.nm}</span>{' '}{t.t}
              </span>
            </button>
          </Fragment>)}
          {v.hasU && <>
            <span role="status" style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: "12px", color: "#8B8E95", whiteSpace: "nowrap" }}>{v.uT}
              {v.canU && <button type="button" onClick={v.undo} style={{ all: "unset", cursor: "pointer", height: "36px", lineHeight: "36px", fontWeight: "600", color: "#E4E5E8" }}>Undo</button>}</span>
          </>}
        </div>
      </>}
      </>
  );
}
