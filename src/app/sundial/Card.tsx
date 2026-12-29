// One position as a tall card (design: Sundial Card). It is drawn again only when its own numbers, view or notes change.
import { Fragment, memo, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useApp } from '../lib/state';
import { cx, st } from '../ui/style';
import { build, C, gap, nf, read, say, tidy, type Big, type HedgeD, type Pos, type Say } from './CardData';
import type { month } from './facts';
import { StepCard } from './Steps';
import type { S1 } from './StepsDraw';
import { addNote, editNote, endNote, type Mine, type Note, type Ranges } from './ViewsStore';

interface P { /** the last month of closes as a small line, its dot in the color of the day */ mo: ReturnType<typeof month>; steps: S1[]; acct: string; n: Pos; m: Mine; rg: Ranges; hz: HedgeD['z'] | null; lead: 'fair' | 'delta'; big: Big | null; hot: boolean; notes: Note[]; book: string; can: boolean; edit: boolean; when: string; onOpen: (t: string) => void; onView: (t: string) => void }
const W = { mt: '#8B8E95', cbg: '#1A1B1E', pbg: '#222327' }, Z = { pad: '26px', nm: '24px', px: '15px', gn: '10px', gq: '12px' };
export const Card = memo(function Card(p: P) {
  useApp();   // hidden amounts
  const { n, notes: L } = p, [open, setOpen] = useState(false), [q, setQ] = useState(''), c = build(n, p.m, p.rg, p.hz, p.when), g = gap(n, p.m, p.rg), dl = p.lead === 'delta', can = !n.legs.some((l) => l[5] == null);
  if (!p.edit && p.m.v == null) { c.vT = 'No view set'; c.dot = 'none'; } if (!p.edit && !c.has) c.F.fair.s = '';
  // one small mark beside delta: an arrow for the way it has to go, a check when it is where he wants it, nothing without a view
  const w = !g ? { kp: '', sm: false, big: false, p: '', c: '', al: '' } : { kp: dl ? '' : nf(g.lo) === nf(g.hi) ? nf(g.lo) : `${nf(g.lo)} to ${nf(g.hi)}`, sm: !dl, big: dl, p: g.ok ? 'M2 6.4l2.7 2.7L10 3.4' : g.off > 0 ? 'M6 1.8v8.4M2.6 6.8L6 10.2l3.4-3.4' : 'M6 10.2V1.8M2.6 5.2L6 1.8l3.4 3.4', c: g.ok ? '#8CB29B' : p.hot ? '#FFF000' : '#8B8E95', al: g.ok ? 'Delta is in your range' : g.off > 0 ? 'Delta is above your range' : 'Delta is below your range' };
  const step = (x: Say) => (x[2] === 'shares' ? (x[1] >= 100 ? 50 : 10) : 1), add = (x: string) => addNote(p.book, n.t, x), stop = (e: MouseEvent) => e.stopPropagation(), tog = () => setOpen(!open);
  // opening and closing the note box swaps the button that was pressed for another one, so the focus is handed over
  const note = useRef<HTMLDivElement>(null), press = useRef<HTMLButtonElement>(null), was = useRef(open);
  useEffect(() => { if (was.current === open) return; was.current = open; const a = document.activeElement; if (a && a !== document.body && !note.current?.contains(a) && a !== press.current) return; (open ? note.current?.querySelector('button') : press.current)?.focus({ preventScroll: true }); }, [open]);
  const mo = p.mo ? `Last month ${p.mo.pct < 0 ? '\u2212' : '+'}${Math.abs(p.mo.pct).toFixed(1)}%` : '';
  const v = {
    w, rank: n.rk, c, t: W, z: Z, f: p.big ?? c.F[p.lead], Q: c.Q.map((x) => ({ ...x, gT: x.g })), ro: !p.can,
    onView: (e: MouseEvent) => { stop(e); p.onView(n.t); }, vAl: `Your view: ${c.vT}. ${p.edit ? 'Change it in My views' : 'Open My views'}`, vCu: 'pointer', vTi: 0,
    canOpen: can, noOpen: !can, onOpen: () => can && p.onOpen(n.t), onOpenB: (e: MouseEvent) => { stop(e); p.onOpen(n.t); }, cur: can ? 'pointer' : 'auto', sel: false, ring: 'none',
    open, bare: !open && !L.length && p.can, drawer: open || L.length > 0, tog, tgT: open ? 'Close' : 'Add another', tgM: open ? '6px' : '38px',
    TD: L.map((y) => { const x = read(y.x); return { t: y.x, num: open && !!x && !y.d, bc: y.d ? C.ink : C.mu, bg: y.d ? C.ink : 'transparent', sk: y.d ? '#101113' : 'rgba(228,229,232,.45)', c: y.d ? C.mu : C.ink, td: y.d ? 'line-through' : 'none', done: () => endNote(y.id, 'done'), rm: () => endNote(y.id, 'removed'), less: () => x && editNote(y.id, say([x[0], Math.max(1, x[1] - (x[2] === 'shares' && x[1] <= 100 ? 10 : step(x))), x[2]])), more: () => x && editNote(y.id, say([x[0], x[1] + step(x), x[2]])) }; }),
    RT: c.RT.filter((r) => !L.some((y) => { const x = read(y.x); return x && x[0] === r[0] && x[2] === r[2]; })).map((r) => ({ t: say(r), go: () => add(say(r)) })),
    q, onQ: (e: { target: { value: string } }) => setQ(e.target.value), onK: (e: KeyboardEvent) => { if (e.key !== 'Enter') return; e.preventDefault(); if (q.trim()) { add(tidy(q)); setQ(''); } },
  };
  return (
      <>
              <div style={{ width: "100%", display: "flex", flexDirection: "column", fontFamily: "'Inter',system-ui,-apple-system,sans-serif", fontVariantNumeric: "tabular-nums", color: "#E4E5E8", WebkitFontSmoothing: "antialiased" }}>
          <div role="group" aria-label={v.c.aria} onClick={v.onOpen} style={{ boxSizing: "border-box", position: "relative", zIndex: "1", cursor: v.cur, boxShadow: v.ring, display: "flex", flexDirection: "column", height: "508px", borderRadius: "28px", overflow: "hidden", background: v.t.cbg, transition: "background .4s ease,box-shadow .22s ease" }}>
            <span style={{ display: "flex", flexDirection: "column", padding: `26px ${v.z.pad} 22px` }}>
              <span style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", height: "18px" }}>
                <button type="button" onClick={v.onView} aria-label={v.vAl} tabIndex={v.vTi} style={{ all: "unset", cursor: v.vCu, display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "13px", lineHeight: "18px", fontWeight: "600", color: "#E4E5E8", whiteSpace: "nowrap", padding: "6px 0", margin: "-6px 0" }}>
                  <span aria-hidden="true" style={{ display: v.c.arr, fontSize: "12px", lineHeight: "18px", letterSpacing: ".06em", color: v.c.vC }}>{v.c.vA}</span>
                  <span aria-hidden="true" style={{ display: v.c.dash, width: "10px", height: "2px", borderRadius: "1px", background: "#8B8E95" }} />
                  <span aria-hidden="true" style={{ display: v.c.dot, width: "7px", height: "7px", borderRadius: "50%", background: "#FFF000" }} />{v.c.vT}
                </button>
                {v.c.eOn && <>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "13px", lineHeight: "18px", color: "#E4E5E8", whiteSpace: "nowrap" }}>
                    <span aria-hidden="true" style={{ width: "7px", height: "7px", borderRadius: "50%", background: "#FFF000" }} />{v.c.eT}
                  </span>
                </>}
              </span>
              <span style={{ marginTop: "12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                <span style={{ minWidth: "0", display: "flex", alignItems: "baseline", gap: v.z.gn, whiteSpace: "nowrap" }}>
                  <span style={{ fontSize: v.z.nm, lineHeight: "32px", fontWeight: "600", letterSpacing: "-.02em" }}>
                    <span aria-label={`Position ${v.rank} by size.`} style={{ marginRight: ".28em", fontWeight: "500", color: "#8B8E95" }}>{v.rank}.</span>{v.canOpen && <>
                      <button type="button" onClick={v.onOpenB} aria-expanded={v.sel} aria-label={`Open ${v.c.nm}`} style={{ all: "unset", cursor: "pointer" }}>{v.c.nm}</button>
                    </>}
                    {v.noOpen && <>{v.c.nm}
                    </>}
                  </span>
                  <span style={{ fontSize: v.z.px, lineHeight: "20px", fontWeight: "500", color: "#E4E5E8" }}>{v.c.px}</span>
                  <span style={{ fontSize: v.z.px, lineHeight: "20px", fontWeight: "500", color: "#E4E5E8" }}>
                    <span style={{ fontSize: "12px", color: v.c.tC }}>{v.c.tA}</span>{' '}{v.c.tV}
                  </span>
                </span>
              </span>
              <span style={{ marginTop: "8px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", height: "22px", fontSize: "14px", lineHeight: "20px", color: v.t.mt, whiteSpace: "nowrap" }}><span>Since bought{' '}
                <span style={{ fontWeight: "600", color: v.c.sC }}>{v.c.s}</span>{' '}{v.c.sD}</span>
                {p.mo && <svg role="img" aria-label={mo} width="60" height="22" viewBox="0 0 60 22" style={{ flex: "none", display: "block" }}><title>{mo}</title><path d={p.mo.d} fill="none" stroke="#8B8E95" strokeWidth="1.500" strokeLinejoin="round" strokeLinecap="round" /><circle cx="57" cy={p.mo.y} r="2.500" fill={p.mo.up ? '#00ECA0' : '#FF3D52'} /></svg>}</span>
              <span style={{ marginTop: "28px", display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: v.z.gq }}>
                {(v.Q || []).map((q: any, _i: number) => <Fragment key={_i}>
                  <span style={{ display: "flex", flexDirection: "column", minWidth: "0", whiteSpace: "nowrap" }}>
                    <span style={{ fontSize: "12px", lineHeight: "16px", color: v.t.mt }}>{q.l}</span>
                    <span style={{ marginTop: "2px", fontSize: "18px", lineHeight: "24px", fontWeight: "600", letterSpacing: "-.015em", color: q.c }}>{q.v}</span>
                    <span style={{ fontSize: "12px", lineHeight: "16px", color: v.t.mt }}>{q.s}</span>
                    <span style={{ marginTop: "6px", minHeight: "16px", fontSize: "12px", lineHeight: "16px", fontWeight: "600", color: q.gc }}>{q.gT}</span>
                  </span>
                </Fragment>)}
              </span>
            </span>
            <span style={{ marginTop: "auto", display: "flex", flexDirection: "column", padding: `22px ${v.z.pad} 24px`, background: v.t.pbg, transition: "background .4s ease" }}>
              <span style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "10px", fontSize: "13px", lineHeight: "18px", color: v.t.mt, whiteSpace: "nowrap" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}>
                  <span aria-hidden="true" style={{ display: v.f.dot, width: "7px", height: "7px", borderRadius: "50%", background: "#FFF000" }} />{v.f.l}
                  {v.w.big && <>
                    <svg role="img" aria-label={v.w.al} width="12" height="12" viewBox="0 0 12 12" style={{ flex: "none", display: "block" }}>
                      <title>{v.w.al}</title>
                      <path d={v.w.p} fill="none" stroke={v.w.c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </>}
                </span>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                  <span>{v.f.l2}</span>
                  <span style={{ fontWeight: "600", color: v.f.c2 }}>{v.f.v2}</span>
                  {v.w.sm && <>
                    <svg role="img" aria-label={v.w.al} width="12" height="12" viewBox="0 0 12 12" style={{ flex: "none", display: "block" }}>
                      <title>{v.w.al}</title>
                      <path d={v.w.p} fill="none" stroke={v.w.c} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </>}
                </span>
              </span>
              <span style={{ fontSize: "60px", lineHeight: "62px", fontWeight: "600", letterSpacing: "-.04em", color: v.f.c, whiteSpace: "nowrap" }}>{v.f.v}</span>
              <span style={{ marginTop: "4px", display: "flex", justifyContent: "space-between", gap: "10px", fontSize: "13px", lineHeight: "18px", color: v.t.mt, whiteSpace: "nowrap" }}>
                <span>{v.f.s}</span>
                {v.w.kp && <>
                  <span>{"Keep "}{v.w.kp}</span>
                </>}
              </span>
              <span style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "3px", fontSize: "14px", lineHeight: "20px", color: v.t.mt, whiteSpace: "nowrap" }}>
                <span style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                  <span>Analysts, on average</span>
                  <span>
                    <span style={{ fontWeight: "600", color: v.c.tgC }}>{v.c.tg}</span>
                    {v.c.tgP && <span style={{ marginLeft: "6px" }}>{v.c.tgP}</span>}
                  </span>
                </span>
                <span style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                  <span>If it falls 20%</span>
                  <span>
                    <span style={{ fontWeight: "600", color: "#E4E5E8" }}>{v.c.d2}</span>
                  </span>
                </span>
                <span style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                  <span>Calls protect</span>
                  <span>
                    <span style={{ fontWeight: "600", color: v.c.protC }}>{v.c.prot}</span>
                    <span style={{ marginLeft: v.c.prG }}>{v.c.prS}</span>
                  </span>
                </span>
                <span style={{ display: "flex", justifyContent: "space-between", gap: "10px" }}>
                  <span>Hedge, if the market falls</span>
                  <span>
                    <span style={{ fontWeight: "600", color: v.c.hbC }}>{v.c.hb}</span>
                  </span>
                </span>
              </span>
            </span>
          </div>
          {p.steps.length > 0 && <StepCard steps={p.steps} t={n.t} nm={n.nm} acct={p.acct} can={can} onOpen={p.onOpen} />}
          {v.bare && <>
            <button ref={press} type="button" onClick={v.tog} aria-label={`Add a note for ${v.c.nm}`} style={{ all: "unset", cursor: "pointer", alignSelf: "flex-start", marginLeft: v.z.pad, height: "44px", fontSize: "13px", lineHeight: "44px", color: "#8B8E95" }} className={cx(st('hover', "color:#E4E5E8"))}>Add a note</button>
          </>}
          {v.drawer && <>
            <div style={{ boxSizing: "border-box", margin: "-28px 12px 0", padding: "38px 14px 8px", borderRadius: "0 0 22px 22px", background: "#17181B", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.05)", display: "flex", flexDirection: "column" }}>
              {(v.TD || []).map((n: any, _i: number) => <Fragment key={_i}>
                <div style={{ display: "flex", alignItems: "center", gap: "6px", height: "40px" }}>
                  <button type="button" onClick={n.done} disabled={v.ro} aria-label={`Done: ${n.t}`} title="Done" style={{ all: "unset", cursor: v.ro ? "default" : "pointer", flex: "none", width: "32px", height: "32px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span style={{ boxSizing: "border-box", width: "20px", height: "20px", borderRadius: "50%", border: `1.5px solid ${n.bc}`, background: n.bg, display: "flex", alignItems: "center", justifyContent: "center", transition: "background .2s ease" }}>
                      <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10" style={{ display: "block" }}>
                        <path d="M2 5.2l2 2 4-4.4" fill="none" stroke={n.sk} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  </button>
                  <span style={{ flex: "1", minWidth: "0", fontSize: "14px", lineHeight: "20px", fontWeight: "500", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: n.c, textDecoration: n.td }}>{n.t}</span>
                  {n.num && <>
                    <span style={{ flex: "none", display: "flex", gap: "2px", padding: "2px", borderRadius: "999px", background: "rgba(255,255,255,.07)" }}>
                      <button type="button" onClick={n.less} aria-label="Fewer" style={{ all: "unset", cursor: "pointer", width: "28px", height: "28px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" style={{ display: "block" }}>
                          <path d="M2 6h8" stroke="#E4E5E8" strokeWidth="1.6" strokeLinecap="round" />
                        </svg>
                      </button>
                      <button type="button" onClick={n.more} aria-label="More" style={{ all: "unset", cursor: "pointer", width: "28px", height: "28px", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" style={{ display: "block" }}>
                          <path d="M2 6h8M6 2v8" stroke="#E4E5E8" strokeWidth="1.6" strokeLinecap="round" />
                        </svg>
                      </button>
                    </span>
                  </>}
                  {!v.ro && <button type="button" onClick={n.rm} aria-label={`Remove ${n.t}`} style={{ all: "unset", cursor: "pointer", flex: "none", padding: "0 8px", height: "32px", fontSize: "13px", lineHeight: "32px", color: "#8B8E95" }} className={cx(st('hover', "color:#E4E5E8"))}>Remove</button>}
                </div>
              </Fragment>)}
              {v.open && <>
                <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "8px 6px 4px" }}>
                  <div ref={note} role="group" aria-label="Ready notes" style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                    {(v.RT || []).map((r: any, _i: number) => <Fragment key={_i}>
                      <button type="button" onClick={r.go} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", height: "32px", padding: "0 12px", borderRadius: "999px", background: "rgba(255,255,255,.08)", fontSize: "13px", lineHeight: "32px", fontWeight: "500", color: "#E4E5E8", whiteSpace: "nowrap" }} className={cx(st('hover', "background:rgba(255,255,255,.14)"))}>{r.t}</button>
                    </Fragment>)}
                  </div>
                  <input type="text" value={v.q} onChange={v.onQ} onKeyDown={v.onK} placeholder="Or type it, then Enter" aria-label={`Type a note for ${v.c.nm}`} autoComplete="off" spellCheck="false" style={{ all: "unset", boxSizing: "border-box", width: "100%", height: "36px", padding: "0 14px", borderRadius: "12px", background: "rgba(255,255,255,.05)", fontSize: "13px", lineHeight: "36px", color: "#E4E5E8" }} />
                </div>
              </>}
              {v.ro ? <span style={{ height: "8px" }} /> : <button ref={press} type="button" onClick={v.tog} aria-expanded={v.open} style={{ all: "unset", cursor: "pointer", alignSelf: "flex-start", marginLeft: v.tgM, height: "36px", fontSize: "13px", lineHeight: "36px", color: "#8B8E95" }} className={cx(st('hover', "color:#E4E5E8"))}>{v.tgT}</button>}
            </div>
          </>}
        </div>
      
      </>
  );
});
