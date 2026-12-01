/* eslint-disable @typescript-eslint/no-explicit-any */
// Research's pieces (handoff 2026-11-29-research README §2; reference/SunnyResearch.dc.html, look rail). Every figure is
// the server's display string (sunny-research); raw values only size the bars. Outlines at the strengths Nik picked on
// 30 Nov (C): card edges 10%, dividers 8%, ringed pills 20%; cards #121212 on the black page.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { type J } from '../lib/data';

export const INK = 'var(--ink)', INK2 = 'var(--ink2)', GREY = 'var(--grey)', RED = 'var(--red)', AMB = 'var(--orange)', GRN = 'var(--green)';
export const BOX = 'var(--raised)', RING = 'inset 0 0 0 1px var(--ring)', L8 = '1px solid var(--rule)', PILL = 'inset 0 0 0 1px rgba(var(--l), .2)';
export const card: CSSProperties = { borderRadius: 20, background: BOX, boxShadow: RING };
const TONE: Record<string, string> = { helps: GRN, hurts: RED, neutral: GREY, watch: AMB };
/** A state's dot: [word, fill, ring]. */
export const STATE: Record<string, [string, string, string]> = {
  trip: ['Tripped', RED, 'none'], watch: ['Watching', AMB, 'none'], clear: ['Clear', 'transparent', `inset 0 0 0 1.5px ${GREY}`],
  late: ['Late', AMB, 'none'], open: ['Open', 'transparent', `inset 0 0 0 1.5px ${GREY}`], kept: ['Kept', GRN, 'none'],
  part: ['In part', GREY, 'none'], dropped: ['Dropped', 'transparent', `inset 0 0 0 1.5px ${GREY}`],
  ok: ['On track', 'transparent', `inset 0 0 0 1.5px ${GREY}`],
};
export const NAMES: Record<string, string> = {
  now: 'Now', sc: 'Scorecard', ru: 'Rules and regulators', rv: 'Rivals and partners', pr: 'Musk promise ledger',
  qa: 'What shareholders are asking', ow: 'Owners and insiders', lk: 'Links and notes', tm: 'Size of the prize',
};
export const SHORT: Record<string, string> = { sc: 'Scorecard', ru: 'Rules', rv: 'Rivals', pr: 'Promises', qa: 'Questions', ow: 'Owners', lk: 'Links and notes', tm: 'Size of the prize' };

export const Dot = ({ c, ring = 'none', size = 8 }: { c: string; ring?: string; size?: number }) => (
  <span aria-hidden="true" style={{ flex: 'none', boxSizing: 'border-box', width: size, height: size, borderRadius: '50%', background: c, boxShadow: ring }} />
);
export const Pill = ({ children, strong }: { children: ReactNode; strong?: boolean }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', height: 22, padding: '0 9px', borderRadius: 11, boxShadow: PILL, fontSize: 12, lineHeight: '12px', fontWeight: 500, color: strong ? INK : INK2, whiteSpace: 'nowrap' }}>{children}</span>
);
export const Ext = ({ href, children, style }: { href: string | null | undefined; children: ReactNode; style?: CSSProperties }) =>
  href ? <a href={href} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'none', ...style }}>{children}</a> : <span style={style}>{children}</span>;
const Tone = ({ t, w, pt = 0 }: { t: string; w: string; pt?: number }) => (
  <span style={{ display: 'flex', alignItems: 'center', gap: 8, paddingTop: pt, fontSize: 14, lineHeight: '19px', fontWeight: 500, color: INK2 }}><Dot c={TONE[t] ?? GREY} />{w}</span>
);
const StateWord = ({ s }: { s: string }) => { const x = STATE[s] ?? STATE.open; return <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, lineHeight: '19px', fontWeight: 500, color: INK2, whiteSpace: 'nowrap' }}><Dot c={x[1]} ring={x[2]} />{x[0]}</span>; };
/** A section's title block: the name, its one line and when it was updated. */
export const Head = ({ t, sum, upd, size = 32 }: { t: string; sum?: string; upd?: string; size?: number }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <h2 style={{ margin: 0, fontSize: size, lineHeight: 1.2, fontWeight: 700, letterSpacing: '-.01em' }}>{t}</h2>
    {sum ? <span style={{ fontSize: 15, lineHeight: '20px', color: INK2 }}>{sum}</span> : null}
    {upd ? <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>{upd}</span> : null}
  </div>
);
const Label = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, color: GREY, ...style }}>{children}</span>;

/* ── Now: the tripped card, the alerts box, This week, Valuation (README §2.2) ── */
export function Tripped({ d, toSc }: { d: J; toSc: () => void }) {
  const t = d.tripped;
  return (
    <div role="alert" style={{ boxSizing: 'border-box', padding: '22px 26px 24px', borderRadius: 20, background: BOX, boxShadow: 'inset 0 0 0 1.5px rgba(var(--l), .42)', display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '16px', fontWeight: 500, color: GREY }}><Dot c={RED} /><span style={{ color: INK }}>Tripped</span><span>· {t.at}</span></div>
      <span style={{ fontSize: 28, lineHeight: '34px', fontWeight: 700, letterSpacing: '-.01em', textWrap: 'pretty' }}>{t.t}</span>
      <span style={{ fontSize: 17, lineHeight: '23px', fontWeight: 500, color: INK2 }}>{t.s}</span>
      <div style={{ display: 'flex', gap: '10px 24px', flexWrap: 'wrap', alignItems: 'center', paddingTop: 4 }}>
        {t.url ? <Ext href={t.url} style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{t.src} ↗</Ext> : null}
        <button type="button" className="bare" onClick={toSc} style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, color: INK2 }}>Open the scorecard ›</button>
      </div>
    </div>
  );
}

export function Alerts({ d, narrow }: { d: J; narrow: boolean }) {
  const a = d.alerts;
  const [open, setOpen] = useState(false);
  const dc = a.st === 'trip' ? RED : AMB;
  return (
    <div style={{ ...card, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <button type="button" className="bare" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        style={{ boxSizing: 'border-box', width: '100%', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 12px', padding: '18px 22px', textAlign: 'left' }}>
        {a.st === 'clear'
          ? <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none' }}><circle cx="12" cy="12" r="10" style={{ fill: 'none', stroke: GREY, strokeWidth: 1.8 }} /><path d="M7.5 12.5l3 3 6-6.5" style={{ fill: 'none', stroke: INK, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>
          : <Dot c={dc} />}
        <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>{a.t}</span>
        <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>{d.alerts.rows[0]?.meta?.replace(/^Auto · c/, 'C') ?? ''}</span>
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, color: INK2 }}>{open ? 'Hide' : `See all ${a.n}`}</span>
      </button>
      {!open && (a.ws ?? (a.w ? [a.w] : [])).map((w: J, i: number) => (
        <div key={w.k ?? i} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: narrow ? '0 20px 20px 20px' : '0 22px 20px 42px' }}>
          <span style={{ fontSize: 17, lineHeight: '23px', fontWeight: 500, textWrap: 'pretty' }}>{w.text}</span>
          <span style={{ fontSize: 15, lineHeight: '20px', color: INK2 }}>{w.check}</span>
          <span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{w.meta}</span>
        </div>
      ))}
      {open && (
        <div style={{ borderTop: L8, padding: '4px 22px 8px' }}>
          {a.rows.map((b: J, i: number) => (
            <div key={b.k} style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr) auto' : '112px minmax(0,1fr) auto', gridTemplateAreas: narrow ? "'st mt' 'tx tx'" : "'st tx mt'",
              gap: '2px 20px', alignItems: 'baseline', padding: '12px 0', borderTop: i ? L8 : 'none' }}>
              <span style={{ gridArea: 'st' }}><StateWord s={b.st} /></span>
              <span style={{ gridArea: 'tx', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{b.text}</span><span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{b.check}</span></span>
              <span style={{ gridArea: 'mt', fontSize: 13, lineHeight: '17px', color: GREY, whiteSpace: 'nowrap', textAlign: 'right' }}>{b.meta}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Week({ d, narrow }: { d: J; narrow: boolean }) {
  const w = d.week;
  return (
    <section aria-label="This week" style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px 14px', flexWrap: 'wrap' }}><h2 style={{ margin: 0, fontSize: 24, lineHeight: '30px', fontWeight: 700, letterSpacing: '-.01em' }}>This week</h2><span style={{ fontSize: 15, lineHeight: '20px', color: GREY }}>{w.sum}</span></div>
      {w.quiet ? (
        <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: 6, padding: '20px 22px' }}>
          <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>Quiet week</span>
          {w.last ? <span style={{ fontSize: 15, lineHeight: '21px', color: INK2 }}>{w.last}</span> : null}
        </div>
      ) : (
        <div style={{ ...card, padding: '2px 22px 8px' }}>
          {w.days.map((day: J) => (
            <div key={day.d} style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ padding: '18px 0 6px', fontSize: 13, lineHeight: '16px', fontWeight: 500, color: GREY }}>{day.d}</span>
              {day.items.map((it: J) => (
                <div key={it.k} role="group" aria-label={`${it.tw}. ${it.line}. ${it.tag}. Source: ${it.src}`}
                  style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr) auto' : '96px minmax(0,1fr) auto', gridTemplateAreas: narrow ? "'tw src' 'bd bd'" : "'tw bd src'",
                    gap: narrow ? '8px 12px' : '4px 20px', alignItems: 'start', padding: '14px 0 15px', borderTop: L8 }}>
                  <span style={{ gridArea: 'tw' }}><Tone t={it.tone} w={it.tw} pt={it.big ? 1 : 0} /></span>
                  <div style={{ gridArea: 'bd', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                      <span style={{ minWidth: 0, fontSize: it.big ? 17 : 15, lineHeight: it.big ? '23px' : '21px', fontWeight: 500, textWrap: 'pretty' }}>{it.line}</span>
                      {it.big ? <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', height: 20, marginTop: 2, padding: '0 8px', borderRadius: 10, background: INK, color: 'var(--page)', fontSize: 12, lineHeight: '12px', fontWeight: 500 }}>Big</span> : null}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px 10px', flexWrap: 'wrap' }}><Pill>{it.tag}</Pill>{it.was ? <span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{it.was}</span> : null}</div>
                  </div>
                  <Ext href={it.url} style={{ gridArea: 'src', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, maxWidth: 180, textAlign: 'right' }}>
                    <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 500, color: INK2 }}>{it.src}{it.url ? ' ↗' : ''}</span>
                    <span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{it.at}</span>
                  </Ext>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export function Valuation({ d }: { d: J }) {
  const v = d.val;
  const mx = Math.max(1, ...v.rows.map((r: J) => r.hi));
  const vk = (x: number) => Math.min(56, Math.round(x / 12 * 56));
  const wk: J[] = v.weeks ?? [];
  return (
    <section aria-label="Valuation" style={{ flex: '1 1 360px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px 14px', flexWrap: 'wrap' }}><h2 style={{ margin: 0, fontSize: 24, lineHeight: '30px', fontWeight: 700, letterSpacing: '-.01em' }}>Valuation</h2><span style={{ fontSize: 15, lineHeight: '20px', color: GREY }}>Price live · sales Q3</span></div>
      <div style={{ ...card, display: 'flex', flexDirection: 'column', gap: '20px 40px', padding: '20px 22px 22px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ fontSize: 34, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.02em' }}>{v.mult}</span><span style={{ fontSize: 15, lineHeight: '20px', color: INK2 }}>{v.sub}</span></div>
          <div role="img" aria-label={'The price against sales: ' + v.rows.map((r: J) => `${r.l}, ${r.d}, ${r.m}`).join('; ')} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Label>The price against sales</Label>
            {v.rows.map((r: J) => {
              const c = r.cur ? INK : INK2, bg = r.cur ? INK : GREY;
              return (
                <div key={r.l} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '6px 12px', alignItems: 'baseline' }}>
                  <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: c }}>{r.l}</span>
                  <span style={{ fontSize: 20, lineHeight: '24px', fontWeight: 700, color: c, whiteSpace: 'nowrap' }}>{r.m}</span>
                  <span style={{ gridColumn: '1 / -1', display: 'flex', height: 8, borderRadius: 4, background: 'rgba(var(--l), .08)', overflow: 'hidden' }}>
                    <span style={{ width: `${(r.lo / mx * 100).toFixed(1)}%`, background: bg }} />
                    <span style={{ width: `${((r.hi - r.lo) / mx * 100).toFixed(1)}%`, background: `repeating-linear-gradient(135deg,${bg} 0 2px,transparent 2px 5px)` }} />
                  </span>
                  <span style={{ gridColumn: '1 / -1', fontSize: 13, lineHeight: '17px', color: GREY }}>{r.d}</span>
                </div>
              );
            })}
          </div>
        </div>
        {v.qs?.cols?.length >= 2 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 18, borderTop: L8 }}>
            <Label>The multiple, quarter by quarter</Label>
            <QBars cols={v.qs.cols.map((c: J) => ({ x: c.x, v: c.d, n: c.v, hi: c.cur }))} trend={v.qs.trend} label={String(v.qs.a ?? '').replace(v.qs.trend?.a ?? '', '')} />
          </div>
        ) : null}
        {v.pieces && v.pieces.length ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 18, borderTop: L8 }}>
            <Label>What the price assumes</Label>
            <div role="img" aria-label={v.pieces.map((p: J) => `${p.l} ${p.d}`).join(', ')} style={{ display: 'flex', gap: 2, height: 12, borderRadius: 6, overflow: 'hidden' }}>
              {v.pieces.map((p: J) => <span key={p.k} style={{ flex: `${Math.max(1, p.f)} 1 0`, minWidth: 4, background: p.bg }} />)}
            </div>
            {v.pieces.map((p: J) => (
              <div key={p.k} style={{ display: 'grid', gridTemplateColumns: '10px minmax(0,1fr) auto', gap: '2px 10px', alignItems: 'baseline' }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: p.bg }} />
                <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{p.l}</span>
                <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, textAlign: 'right' }}>{p.d}</span>
                <span /><span style={{ gridColumn: '2 / 4', fontSize: 13, lineHeight: '17px', color: GREY }}>{p.s}</span>
              </div>
            ))}
            {v.piecesUpd ? <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>{v.piecesUpd}</span> : null}
          </div>
        ) : null}
        {v.exp && wk.length ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 18, borderTop: L8 }}>
            <Label>Expected weekly move</Label>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><span style={{ fontSize: 24, lineHeight: '28px', fontWeight: 700 }}>{v.exp.d}</span><span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>from options, a week out</span></div>
            <div role="img" aria-label={`Real weekly moves, ${wk[0].wk} to ${wk[wk.length - 1].wk}: ${wk.map((w) => w.v + '%').join(', ')}. Options expect ${v.exp.d}.`} style={{ position: 'relative', height: 56, marginTop: 6 }}>
              <span style={{ position: 'absolute', left: 0, right: 0, bottom: vk(v.exp.v), borderTop: `1.5px dashed ${GREY}` }} />
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'flex-end', gap: 6 }}>
                {wk.map((w) => <span key={w.wk} style={{ flex: 1, height: Math.max(2, vk(w.v)), borderRadius: '3px 3px 1px 1px', background: w.v > v.exp.v ? INK : 'var(--grey5)' }} />)}
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, lineHeight: '16px', fontWeight: 500, color: GREY }}><span>{wk[0].wk}</span><span>Real weekly moves</span><span>{wk[wk.length - 1].wk}</span></div>
            {v.read ? <span style={{ fontSize: 15, lineHeight: '21px', textWrap: 'pretty' }}>{v.read}</span> : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/* ── Details cards (the shelf, under 960 px of content) ── */
export function DetailCards({ d, go }: { d: J; go: (k: string) => void }) {
  return (
    <section aria-label="Details" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <h2 style={{ margin: 0, fontSize: 24, lineHeight: '30px', fontWeight: 700, letterSpacing: '-.01em' }}>Details</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 12 }}>
        {d.det.map((s: J) => (
          <button key={s.k} type="button" className="bare rs-card" onClick={() => go(s.k)} aria-label={`${s.t}. ${s.big}. ${s.line}${s.mk ? '. ' + s.mk : ''}`}
            style={{ boxSizing: 'border-box', gridColumn: s.groups ? 'span 2' : 'auto', display: 'flex', flexWrap: 'wrap', gap: '20px 40px', minHeight: 196, padding: '18px 20px 20px', textAlign: 'left', ...card }}>
            <div style={{ flex: '1 1 240px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 24 }}><span style={{ flex: 1, minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: GREY }}>{s.t}</span><span aria-hidden="true" style={{ flex: 'none', fontSize: 20, lineHeight: '20px', color: 'var(--grey4)' }}>›</span></div>
              <span style={{ paddingTop: 10, fontSize: 28, lineHeight: '34px', fontWeight: 700, letterSpacing: '-.01em', textWrap: 'balance' }}>{s.big}</span>
              <span style={{ paddingTop: 6, fontSize: 15, lineHeight: '21px', color: INK2, textWrap: 'pretty' }}>{s.line}</span>
              <span style={{ flex: 1, minHeight: 16 }} />
              {s.mk ? <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, lineHeight: '19px', fontWeight: 500 }}><Dot c={s.mdc === 'trip' ? RED : AMB} />{s.mk}</span> : null}
              {s.sub ? <span style={{ paddingTop: 4, fontSize: 13, lineHeight: '17px', color: GREY }}>{s.sub}</span> : null}
            </div>
            {s.groups ? (
              <div style={{ flex: '1 1 260px', minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                {s.groups.map((g: J, i: number) => { const x = STATE[g.w === 'ok' ? 'ok' : g.w]; return (
                  <div key={g.g} style={{ display: 'grid', gridTemplateColumns: '10px minmax(0,1fr) auto', gap: '2px 10px', alignItems: 'baseline', padding: '10px 0', borderTop: i ? L8 : 'none' }}>
                    <Dot c={x[1]} ring={x[2]} />
                    <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{g.g}</span>
                    <span style={{ fontSize: 14, lineHeight: '19px', fontWeight: 500, color: INK2, textAlign: 'right' }}>{x[0]}</span>
                    <span /><span style={{ gridColumn: '2 / 4', fontSize: 13, lineHeight: '17px', color: GREY }}>{g.s}</span>
                  </div>
                ); })}
              </div>
            ) : null}
          </button>
        ))}
      </div>
    </section>
  );
}

/* ── Scorecard (README §2.3): number cards, the Starship status card, fact cards ── */
function NumCard({ c }: { c: J }) {
  const lv = c.ln ? c.ln.v : null;
  return (
    <div role="group" aria-label={`${c.t}. ${c.d}, ${c.tr}`} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '18px 20px', ...card }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 24 }}>
        <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: GREY }}>{c.t}</span>
        <span style={{ flex: 'none', fontSize: 13, lineHeight: '16px', fontWeight: 500, color: GREY, whiteSpace: 'nowrap' }}>{c.per}</span>
      </div>
      <span style={{ paddingTop: 10, fontSize: 34, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.02em' }}>{c.d}</span>
      <span style={{ paddingTop: 4, fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{c.tr}</span>
      <div style={{ marginTop: 24 }}>
        <QBars card cols={c.cols.map((b: J) => ({ x: b.x, v: b.v, n: b.n }))} line={lv} trend={c.trend}
          label={c.t + ': ' + c.cols.map((b: J) => `${b.x} ${b.v ?? 'not reported'}`).join(', ') + (c.ln ? '. ' + c.ln.t : '')} />
      </div>
      {c.miss ? <span style={{ paddingTop: 8, fontSize: 12, lineHeight: '16px', color: GREY }}>{c.miss}</span> : null}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
        {c.ln ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 14, borderTop: L8 }}>
            <Tone t={c.tone} w={c.tw} />
            {c.read ? <span style={{ fontSize: 15, lineHeight: '21px', textWrap: 'pretty' }}>{c.read}</span> : null}
            <span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{c.ln.t}</span>
          </div>
        ) : null}
        <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>{c.upd}</span>
      </div>
    </div>
  );
}
/** A quarter bar chart (a scorecard number; the multiple, quarter by quarter). Nik's line is a dashed rule. Sunny's
    trend (handoff 2026-11-30 §8, fitted by the server): a dashed best-fit line from the first quarter it fits to a ghost
    bar for the next quarter (a dashed grey outline, a 6% fill).
    `card` (a scorecard card, handoff 2026-12-01 §5; Nik: cramped and unreadable): a 112 px chart with nothing written
    inside it, bars at most 48 px wide and centred, 4 px between columns; under a hairline, each value under its bar
    (13/16, the latest in ink at 500) with its quarter under it (12/16 grey, written Q3 ’25), n/a for a missing quarter,
    Trend under the ghost. Without `card` (Valuation's multiple, unchanged): 88 px, the figure over each bar. */
function QBars({ cols, line, trend, label, card: cd }: { cols: { x: string; v: string | null; n: number | null; hi?: boolean }[]; line?: number | null; trend?: J; label: string; card?: boolean }) {
  const tv: number | null = trend && typeof trend.v === 'number' ? trend.v : null;
  const all = tv != null ? [...cols, { x: trend.x, v: trend.d, n: tv, ghost: true }] : cols;
  const N = all.length, ghost = tv != null ? N - 1 : -1;
  let latest = -1; cols.forEach((b, i) => { if (b.hi) latest = i; }); if (latest < 0) cols.forEach((b, i) => { if (b.n != null) latest = i; });
  const pos = cols.map((b) => b.n).filter((v): v is number => v != null && v > 0).concat(line == null ? [] : [line]).concat(tv != null && tv > 0 ? [tv] : []);
  const lo = Math.min(...pos), hi = Math.max(...pos), bb = Math.max(0, lo - (hi - lo) * 0.6);
  const H = cd ? 112 : 88, k0 = cd ? 8 : 10, kr = cd ? 92 : 50, miss = cd ? 20 : 26;
  const kk = (v: number) => (v <= 0 ? 3 : Math.round(k0 + (v - bb) / ((hi - bb) || 1) * kr));
  const qx = (x: string, i: number) => (i === ghost ? 'Trend' : String(x).replace(' 20', ' \u2019'));
  // A missing quarter: the design writes an em dash; Nik's rule is no em dashes anywhere, so n/a (the note under says why).
  const val = (b: J) => (b.n == null ? 'n/a' : String(b.v ?? '').replace(/^-/, '\u2212'));
  const cg = cd ? 4 : 0;
  return (
    <div role="img" aria-label={label + (trend?.a ?? '')}>
      <div style={{ position: 'relative', height: H }}>
        {line != null ? <span style={{ position: 'absolute', left: 0, right: 0, bottom: kk(line), borderTop: `1.5px dashed ${GREY}` }} /> : null}
        {tv != null && trend.i0 != null ? (
          <svg aria-hidden="true" viewBox={`0 0 ${N * 100} ${H}`} preserveAspectRatio="none" style={{ position: 'absolute', top: 0, bottom: 0, left: -4, width: 'calc(100% + 8px)', height: H, overflow: 'visible', pointerEvents: 'none' }}>
            <line x1={(trend.i0 + 0.5) * 100} y1={H - kk(trend.a0)} x2={(ghost + 0.5) * 100} y2={H - kk(tv)} stroke={INK} strokeWidth={1.5} strokeDasharray="6 4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          </svg>
        ) : null}
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: -4, right: -4, display: 'grid', gridTemplateColumns: `repeat(${N},minmax(0,1fr))`, columnGap: cg }}>
          {all.map((b: J, i: number) => { const ms = b.n == null, g = i === ghost, top = i === latest, h = ms ? miss : kk(b.n); return (
            <div key={b.x + i} style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', bottom: 0, boxSizing: 'border-box', height: h, borderRadius: '4px 4px 1px 1px',
                ...(cd ? { left: '50%', transform: 'translateX(-50%)', width: 'min(48px, calc(100% - 16px))' } : { left: 6, right: 6 }),
                background: ms ? 'transparent' : g ? 'rgba(var(--l), .06)' : top ? INK : 'var(--grey5)', border: ms ? '1.5px dashed var(--grey4)' : g ? `1.5px dashed ${GREY}` : 'none' }} />
              {cd ? null : <span style={{ position: 'absolute', zIndex: 1, left: '50%', bottom: h + 4, transform: 'translateX(-50%)', padding: '0 3px', borderRadius: 3, background: BOX, textAlign: 'center', fontSize: 13, lineHeight: '16px', fontWeight: top && !ms ? 500 : 400, color: top && !ms ? INK : g ? INK2 : GREY, whiteSpace: 'nowrap' }}>{ms ? 'No data' : b.v}</span>}
            </div>
          ); })}
        </div>
      </div>
      {cd ? (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${N},minmax(0,1fr))`, columnGap: 4, margin: '12px -4px 0', paddingTop: 12, borderTop: L8 }}>
          {all.map((b: J, i: number) => { const ms = b.n == null, g = i === ghost, top = i === latest && !ms; return (
            <div key={b.x + i} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: top ? 500 : 400, color: top ? INK : g ? INK2 : GREY, whiteSpace: 'nowrap' }}>{val(b)}</span>
              <span style={{ fontSize: 12, lineHeight: '16px', fontWeight: 500, color: GREY, whiteSpace: 'nowrap' }}>{qx(b.x, i)}</span>
            </div>
          ); })}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${N},minmax(0,1fr))`, margin: '6px -4px 0' }}>{all.map((b: J, i: number) => <span key={b.x + i} style={{ textAlign: 'center', fontSize: 12, lineHeight: '16px', fontWeight: 500, color: i === ghost ? INK2 : GREY, whiteSpace: 'nowrap' }}>{b.x}</span>)}</div>
      )}
    </div>
  );
}

function StageCard({ c }: { c: J }) {
  return (
    <div role="group" aria-label={`${c.t}. Next: ${c.next}`} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '18px 20px', ...card }}>
      <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, color: GREY, minHeight: 24 }}>{c.t}</span>
      <span style={{ paddingTop: 12, fontSize: 13, lineHeight: '16px', fontWeight: 500, color: GREY }}>Next</span>
      <span style={{ paddingTop: 2, fontSize: 24, lineHeight: '30px', fontWeight: 700 }}>{c.next}</span>
      <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{c.nextD}</span>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 12 }}>
        {c.stages.map((s: J) => (
          <div key={s.l} style={{ display: 'grid', gridTemplateColumns: '10px minmax(0,1fr) auto', gap: 12, alignItems: 'center', padding: '6px 0' }}>
            <Dot size={10} c={s.s === 'done' ? INK : 'transparent'} ring={s.s === 'done' ? 'none' : s.s === 'next' ? `inset 0 0 0 2px ${INK}` : 'inset 0 0 0 1.5px var(--grey4)'} />
            <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: s.s === 'next' ? 500 : 400, color: s.s === 'later' ? GREY : INK }}>{s.l}</span>
            <span style={{ fontSize: 13, lineHeight: '16px', color: GREY, whiteSpace: 'nowrap' }}>{s.d}</span>
          </div>
        ))}
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 14, borderTop: L8 }}><Tone t={c.tone} w={c.tw} /><span style={{ fontSize: 15, lineHeight: '21px', textWrap: 'pretty' }}>{c.read}</span></div>
        <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>{c.upd}</span>
      </div>
    </div>
  );
}
function FactCard({ f, upd }: { f: J; upd: string }) {
  return (
    <div role="group" aria-label={f.t} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', padding: '18px 20px', ...card }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 24 }}><span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: GREY }}>{f.t}</span><span style={{ flex: 'none', fontSize: 13, lineHeight: '16px', fontWeight: 500, color: GREY }}>{f.per}</span></div>
      <div style={{ display: 'flex', flexDirection: 'column', marginTop: 6 }}>
        {f.rows.map((r: J, i: number) => (
          <div key={r.l} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '2px 12px', alignItems: 'baseline', padding: '11px 0', borderTop: i ? L8 : 'none' }}>
            <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', color: INK2 }}>{r.l}</span><span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500, textAlign: 'right', whiteSpace: 'nowrap' }}>{r.v}</span>
            {r.s ? <span style={{ gridColumn: '1 / -1', fontSize: 13, lineHeight: '17px', color: GREY }}>{r.s}</span> : null}
          </div>
        ))}
      </div>
      <span style={{ flex: 1, minHeight: 12 }} />
      <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>{upd}</span>
    </div>
  );
}
// Two cards a row (handoff 2026-12-01 §5): each at least 290 px or half the width, 16 apart; one a row under about 600 px.
const GRID: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(max(290px,calc(50% - 8px)),1fr))', gap: 16 };
export function Scorecard({ d, h }: { d: J; h: number }) {
  const s = d.sc;
  return (
    <section aria-label="Scorecard" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <Head t="Scorecard" sum={s.sum} upd={s.upd} size={h} />
      {s.groups.map((g: J) => (
        <div key={g.g} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>{g.g}</span>
          <div style={GRID}>{g.core.map((c: J) => (c.kind === 'stage' ? <StageCard key={c.k} c={c} /> : <NumCard key={c.k} c={c} />))}</div>
          {g.ctx.length + g.fx.length ? <>
            <Label style={{ paddingTop: 4 }}>Context</Label>
            <div style={GRID}>{g.ctx.map((c: J) => <NumCard key={c.k} c={c} />)}{g.fx.map((f: J) => <FactCard key={f.k} f={f} upd={s.upd} />)}</div>
          </> : null}
        </div>
      ))}
    </section>
  );
}

/* ── Rules and regulators ── */
export function Rules({ d, h }: { d: J; h: number }) {
  const r = d.ru;
  return (
    <section aria-label="Rules and regulators" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Head t="Rules and regulators" sum={r.sum} upd={r.upd} size={h} />
      <div style={card}>
        {r.items.map((x: J, i: number) => (
          <div key={x.k} style={{ display: 'flex', flexWrap: 'wrap', gap: '14px 32px', padding: '20px 22px', borderTop: i ? L8 : 'none' }}>
            <div style={{ flex: '0 0 150px', display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{x.who}</span><span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{x.where}</span></div>
            <div style={{ flex: '1 1 300px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 17, lineHeight: '23px', fontWeight: 500, textWrap: 'pretty' }}>{x.t}</span>
              <span style={{ fontSize: 15, lineHeight: '20px', color: INK2, textWrap: 'pretty' }}>{x.read}</span>
              <Tone t={x.tone} w={x.tw} pt={2} />
            </div>
            <div style={{ flex: '0 0 240px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{x.stage}</span>
              <div style={{ display: 'flex', gap: 3 }}>{x.steps.map((l: string, j: number) => <span key={l} style={{ flex: 1, height: 4, borderRadius: 2, background: j <= x.at ? INK : 'rgba(var(--l), .12)' }} />)}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4, fontSize: 12, lineHeight: '16px', color: GREY }}>{x.steps.map((l: string) => <span key={l}>{l}</span>)}</div>
            </div>
            <div style={{ flex: '0 0 170px', display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Label>Next</Label>
              <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{x.nd}</span>
              <span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{x.nw}</span>
              <Ext href={x.url} style={{ paddingTop: 6, fontSize: 13, lineHeight: '17px', fontWeight: 500, color: INK2 }}>{x.src} ↗</Ext>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Rivals and partners ── */
export function Rivals({ d, h, narrow }: { d: J; h: number; narrow: boolean }) {
  const r = d.rv;
  return (
    <section aria-label="Rivals and partners" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Head t="Rivals and partners" sum={r.sum} upd={r.upd} size={h} />
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(320px,1fr))', gap: 12, alignItems: 'stretch' }}>
        {r.pairs.map((p: J) => { const mx = Math.max(...p.rows.map((x: J) => x.v)); return (
          <div key={p.t} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16, padding: '18px 20px 20px', ...card }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>{p.t}</span><span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{p.m}</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {p.rows.map((x: J) => (
                <div key={x.n} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '6px 12px', alignItems: 'baseline' }}>
                  <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: x.ours ? 500 : 400, color: x.ours ? INK : INK2 }}>{x.n}</span><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, textAlign: 'right' }}>{x.d}</span>
                  <span style={{ gridColumn: '1 / -1', height: 6, borderRadius: 3, background: 'rgba(var(--l), .08)', display: 'flex', overflow: 'hidden' }}><span style={{ width: `${Math.max(1.5, x.v / mx * 100).toFixed(1)}%`, borderRadius: 3, background: x.ours ? INK : 'var(--grey4)' }} /></span>
                </div>
              ))}
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 4, paddingTop: 14, borderTop: L8 }}>
              <span style={{ fontSize: 15, lineHeight: '21px', textWrap: 'pretty' }}>{p.read}</span>
              <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>Updated {p.upd} · <Ext href={p.url} style={{ color: GREY }}>{p.src} ↗</Ext></span>
            </div>
          </div>
        ); })}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>Carriers</span>
        <div style={card}>
          {r.partners.map((c: J, i: number) => (
            <div key={c.c} style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr) auto' : 'minmax(110px,220px) minmax(150px,200px) minmax(0,1fr)', gridTemplateAreas: narrow ? "'c w' 'wt wt'" : "'c w wt'",
              gap: '4px 24px', alignItems: 'baseline', padding: '15px 22px', borderTop: i ? L8 : 'none' }}>
              <span style={{ gridArea: 'c', fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{c.c}</span>
              <span style={{ gridArea: 'w', fontSize: 15, lineHeight: '20px', color: INK2 }}>{c.w}</span>
              <span style={{ gridArea: 'wt', fontSize: 15, lineHeight: '20px', color: INK2 }}>{c.what}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Musk promise ledger ── */
function PromiseRow({ o, past, i, narrow }: { o: J; past?: boolean; i: number; narrow: boolean }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr) auto' : '140px minmax(0,1fr) auto', gridTemplateAreas: narrow ? "'du st' 'wh wh'" : "'du wh st'",
      gap: narrow ? '8px 12px' : '4px 24px', alignItems: 'start', padding: '16px 22px', borderTop: i ? L8 : 'none' }}>
      <div style={{ gridArea: 'du', display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{past ? o.done : o.due}</span><span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{past ? o.dl : o.dueS}</span></div>
      <div style={{ gridArea: 'wh', display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
        <span style={{ fontSize: 17, lineHeight: '23px', fontWeight: 500, textWrap: 'pretty' }}>{o.what}</span>
        <span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{o.said}{o.note ? ` · ${o.note}` : ''}</span>
      </div>
      <div style={{ gridArea: 'st', display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-end' }}>
        <StateWord s={o.st} />
        <Ext href={o.url} style={{ fontSize: 13, lineHeight: '17px', fontWeight: 500, color: INK2, whiteSpace: 'nowrap' }}>{past ? 'Source' : o.src} ↗</Ext>
      </div>
    </div>
  );
}
export function Promises({ d, h, narrow }: { d: J; h: number; narrow: boolean }) {
  const p = d.pr;
  const n = (s: string) => p.dots.filter((x: string) => x === s).length;
  return (
    <section aria-label="Musk promise ledger" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Head t="Musk promise ledger" sum="SpaceX promises only" upd={p.upd} size={h} />
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '18px 48px', padding: '20px 22px 22px', ...card }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ fontSize: 34, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.02em' }}>{p.score}</span><span style={{ fontSize: 15, lineHeight: '20px', color: INK2 }}>{p.sub}</span></div>
        <div style={{ flex: '1 1 300px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div role="img" aria-label={`${n('kept')} on time, ${n('late')} late, ${n('dropped')} dropped`} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {p.dots.map((s: string, i: number) => <Dot key={i} size={14} c={s === 'kept' ? INK : s === 'late' ? 'var(--grey4)' : 'transparent'} ring={s === 'dropped' ? `inset 0 0 0 1.5px ${GREY}` : 'none'} />)}
          </div>
          <span style={{ fontSize: 13, lineHeight: '16px', color: GREY }}>On time {n('kept')} · Late {n('late')} · Dropped {n('dropped')} · from 2003 to 2026</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>From the Q3 call · soonest due first</span>
        <div style={card}>{p.open.map((o: J, i: number) => <PromiseRow key={o.k} o={o} i={i} narrow={narrow} />)}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>Past · latest first</span>
        <div style={card}>{p.past.map((o: J, i: number) => <PromiseRow key={o.k} o={o} past i={i} narrow={narrow} />)}</div>
      </div>
    </section>
  );
}

/* ── What shareholders are asking: questions only, never answers ── */
export function Questions({ d, h }: { d: J; h: number }) {
  const q = d.qa;
  if (!q) return <section><Head t="What shareholders are asking" sum="The question portal did not answer; it is asked again every 15 minutes." size={h} /></section>;
  return (
    <section aria-label="What shareholders are asking" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Head t="What shareholders are asking" sum={q.sum} upd={q.upd} size={h} />
      <div style={card}>
        {q.items.map((x: J, i: number) => (
          <div key={x.k} style={{ display: 'grid', gridTemplateColumns: '28px minmax(0,1fr) auto', gap: '6px 16px', alignItems: 'baseline', padding: '16px 22px', borderTop: i ? L8 : 'none' }}>
            <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, color: GREY }}>{x.n}</span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 17, lineHeight: '23px', fontWeight: 500, textWrap: 'pretty' }}>{x.t}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px 10px', flexWrap: 'wrap' }}><Pill>Question</Pill>{x.took ? <span style={{ fontSize: 13, lineHeight: '17px', color: INK2 }}>Taken on the webcast</span> : null}</div>
            </div>
            <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, textAlign: 'right', whiteSpace: 'nowrap' }}>{x.v}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Owners and insiders ── */
export function Owners({ d, h, narrow }: { d: J; h: number; narrow: boolean }) {
  const o = d.ow;
  return (
    <section aria-label="Owners and insiders" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Head t="Owners and insiders" upd={o.upd} size={h} />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-start' }}>
        <div style={{ flex: '999 1 520px', minWidth: 0, ...card }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '20px 22px 14px' }}><Label>Insider filings</Label><span style={{ fontSize: 24, lineHeight: '30px', fontWeight: 700, textWrap: 'pretty' }}>{o.line}</span></div>
          {o.ins.map((r: J) => (
            <div key={r.k} style={{ display: 'grid', gridTemplateColumns: '64px minmax(0,1fr) auto', gap: '4px 16px', alignItems: 'baseline', margin: '0 22px', padding: '13px 0', borderTop: L8 }}>
              <span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{r.d}</span>
              <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{r.w}</span>
              <Ext href={r.url} style={{ fontSize: 13, lineHeight: '17px', fontWeight: 500, color: INK2, whiteSpace: 'nowrap', textAlign: 'right' }}>Filing ↗</Ext>
            </div>
          ))}
          <div style={{ padding: '6px 22px 16px', fontSize: 13, lineHeight: '17px', color: GREY }}>Names and amounts come once the SEC filings can be read in full</div>
        </div>
        <div style={{ flex: '1 1 320px', minWidth: 0, ...card, padding: '18px 22px 16px' }}>
          <span style={{ display: 'block', paddingBottom: 6, fontSize: 13, lineHeight: '16px', fontWeight: 500, color: GREY }}>Large holders · 13G filings</span>
          {o.holders.map((r: J, i: number) => (
            <div key={r.k} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderTop: i ? L8 : 'none' }}>
              <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{r.n}</span>
              <Ext href={r.url} style={{ fontSize: 13, lineHeight: '20px', color: GREY, whiteSpace: 'nowrap' }}>{r.c} · {r.d} ↗</Ext>
            </div>
          ))}
        </div>
      </div>
      <div style={{ ...card, padding: '18px 22px 8px' }}>
        <div style={{ paddingBottom: 6 }}><Label>Board · {o.bn}</Label></div>
        {o.board.map((r: J, i: number) => (
          <div key={r.n} style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr)' : 'minmax(0,1fr) minmax(0,1.4fr)', gap: '4px 20px', alignItems: 'baseline', padding: '12px 0', borderTop: i ? L8 : 'none' }}>
            <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{r.n}</span>
            <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', color: INK2 }}>{r.r}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ── Links and notes: the owners add them; links are kept (reading them comes later) ── */
export function Links({ d, h, narrow, author, onChange, noteOpen, setNoteOpen }: { d: J; h: number; narrow: boolean; author: string; onChange: () => void; noteOpen: boolean; setNoteOpen: (b: boolean) => void }) {
  const l = d.lk;
  const [url, setUrl] = useState(''), [note, setNote] = useState(''), [err, setErr] = useState('');
  const db = supabase as unknown as { from: (t: string) => any };
  const add = async () => {
    const u = url.trim(); if (!u) { setErr('Paste a link first'); return; }
    const full = /^https?:\/\//i.test(u) ? u : `https://${u}`;
    let host = ''; try { host = new URL(full).hostname.replace(/^www\./, ''); } catch { setErr('That is not a link'); return; }
    const site = /youtu/.test(host) ? 'YouTube' : /x\.com|twitter\.com/.test(host) ? 'X' : host;
    const { error } = await db.from('research_page_links').insert({ idea: 'spacex', url: full, site, title: full.replace(/^https?:\/\/(www\.)?/, '') });
    if (error) { setErr('Could not save the link'); return; }
    setUrl(''); setErr(''); onChange();
  };
  const save = async () => {
    const t = note.trim(); if (!t) { setErr('Write the note first'); return; }
    const { error } = await db.from('research_page_notes').insert({ idea: 'spacex', author, body: t });
    if (error) { setErr('Could not save the note'); return; }
    setNote(''); setErr(''); setNoteOpen(false); onChange();
  };
  const field: CSSProperties = { boxSizing: 'border-box', border: 'none', background: 'var(--page)', boxShadow: 'inset 0 0 0 1px rgba(var(--l), .2)', color: INK, font: 'inherit', fontSize: 15, outline: 'none', borderRadius: 12 };
  return (
    <section aria-label="Links and notes" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Head t="Links and notes" sum={`${l.links.length} ${l.links.length === 1 ? 'link' : 'links'} · ${l.notes.length} ${l.notes.length === 1 ? 'note' : 'notes'}`} upd={l.links[0] ? `Last shared ${l.links[0].meta.replace('Shared ', '')}` : undefined} size={h} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 14, ...card }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <input data-r-in="1" type="url" value={url} onChange={(e) => { setUrl(e.target.value); setErr(''); }} onKeyDown={(e) => { if (e.key === 'Enter') void add(); }}
            placeholder="Paste a YouTube, X or article link" aria-label="Link to add" style={{ ...field, flex: '1 1 320px', minWidth: 0, height: 40, padding: '0 14px' }} />
          <button type="button" className="bare" onClick={() => void add()} style={{ boxSizing: 'border-box', height: 40, padding: '0 18px', borderRadius: 20, background: INK, color: 'var(--page)', fontSize: 15, lineHeight: '40px', fontWeight: 500 }}>Add</button>
          <button type="button" className="bare" onClick={() => setNoteOpen(!noteOpen)} aria-expanded={noteOpen} style={{ boxSizing: 'border-box', height: 40, padding: '0 18px', borderRadius: 20, boxShadow: PILL, fontSize: 15, lineHeight: '40px', fontWeight: 500 }}>Add a note</button>
        </div>
        {noteOpen && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <textarea data-r-note="1" value={note} onChange={(e) => { setNote(e.target.value); setErr(''); }} rows={3} placeholder="A note on SpaceX" aria-label="Note" style={{ ...field, width: '100%', padding: '12px 14px', lineHeight: '21px', resize: 'vertical' }} />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="bare" onClick={() => setNoteOpen(false)} style={{ height: 36, padding: '0 16px', fontSize: 15, fontWeight: 500, color: INK2 }}>Cancel</button>
              <button type="button" className="bare" onClick={() => void save()} style={{ boxSizing: 'border-box', height: 36, padding: '0 16px', borderRadius: 18, background: INK, color: 'var(--page)', fontSize: 15, fontWeight: 500 }}>Save note</button>
            </div>
          </div>
        )}
        {err ? <span role="alert" style={{ fontSize: 13, lineHeight: '17px', color: RED }}>{err}</span> : null}
      </div>
      {l.links.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {l.links.map((x: J) => (
            <div key={x.id} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, padding: '18px 22px 20px', ...card }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px 10px', flexWrap: 'wrap', fontSize: 13, lineHeight: '17px', color: GREY }}><span style={{ fontWeight: 500, color: INK2 }}>{x.site}</span><span>{x.meta}</span><span style={{ flex: 1 }} /><span style={{ fontWeight: 500, color: INK2 }}>Saved</span></div>
              <Ext href={x.url} style={{ fontSize: 17, lineHeight: '23px', fontWeight: 500, overflowWrap: 'anywhere' }}>{x.title} ↗</Ext>
            </div>
          ))}
        </div>
      ) : null}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>Notes</span>
        {l.notes.length ? (
          <div style={card}>
            {l.notes.map((n: J, i: number) => (
              <div key={n.id} style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr) auto' : '140px 80px minmax(0,1fr)', gridTemplateAreas: narrow ? "'by sc' 't t'" : "'by sc t'",
                gap: '4px 20px', alignItems: 'baseline', padding: '15px 22px', borderTop: i ? L8 : 'none' }}>
                <span style={{ gridArea: 'by', fontSize: 13, lineHeight: '17px', color: GREY }}>{n.by}</span>
                <span style={{ gridArea: 'sc' }}>{n.sec ? <Pill>{n.sec}</Pill> : null}</span>
                <span style={{ gridArea: 't', minWidth: 0, fontSize: 15, lineHeight: '21px', textWrap: 'pretty', whiteSpace: 'pre-wrap' }}>{n.t}</span>
              </div>
            ))}
          </div>
        ) : <div style={{ ...card, padding: '16px 22px', fontSize: 15, lineHeight: '21px', color: INK2 }}>No notes yet. Add one above.</div>}
      </div>
    </section>
  );
}

/* ── Size of the prize ── */
export function Prize({ d, h }: { d: J; h: number }) {
  const t = d.tm;
  return (
    <section aria-label="Size of the prize" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Head t="Size of the prize" sum="Each market, whose estimate it is, and an independent one where it exists" upd="Updated Nov 30 · by hand" size={h} />
      <div style={card}>
        {t.rows.map((r: J, i: number) => (
          <div key={r.m} style={{ display: 'flex', flexWrap: 'wrap', gap: '10px 32px', alignItems: 'baseline', padding: '20px 22px', borderTop: i ? L8 : 'none' }}>
            <span style={{ flex: '0 0 200px', fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>{r.m}</span>
            <div style={{ flex: '0 0 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Ext href={r.url} style={{ fontSize: r.size.length > 30 ? 17 : 24, lineHeight: r.size.length > 30 ? '23px' : '30px', fontWeight: r.size.length > 30 ? 500 : 700, textWrap: 'pretty' }}>{r.size}</Ext>
              <span style={{ display: 'flex', alignItems: 'center', gap: '8px 10px', flexWrap: 'wrap' }}><Pill strong>{r.whose}</Pill></span>
            </div>
            <div style={{ flex: '1 1 260px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
              <Ext href={r.iurl} style={{ fontSize: 15, lineHeight: '21px', color: INK2, textWrap: 'pretty' }}>{r.ind} ↗</Ext>
              <span style={{ fontSize: 13, lineHeight: '17px', color: GREY }}>{r.priced}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
