// "Every position", the search, the switch for the big number, and the filter with its three groups. One filter at a time;
// one with nothing in it is left out (design: the line above the cards).
import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cx, st } from '../ui/style';
import { C, VW, type Pos } from './CardData';
import { mine, type Mine } from './ViewsStore';

export const ECON = ['Ahead of its industry', 'In step with its industry', 'Behind its industry', 'Helped by rates, oil or spending', 'Hurt by rates, prices or spending', 'Its industry is slowing'];
const ECOL = ['#7BA386', '#8B8E95', '#FFF000', '#7BA386', '#DA9092', '#FFF000'];
/** Is this company in that filter? */
export function inFilter(f: string, n: Pos, set: Record<string, Mine>, rich: string[]): boolean {
  if (f === 'all') return true; if (f === 'neg') return n.d < 0; if (f === 'iv') return rich.includes(n.t); if (f[0] === 'p') return (n.prot ?? 0) >= +f.slice(1);
  if (f[0] === 'v') return n.el?.[2] === ECON[+f.slice(1)]; const x = mine(set, n.t).v; return f === 'wn' ? x == null : x === +f.slice(1);
}
/** How the cards stand. Position is how they always stood and is the start; the same one pressed again turns it round. */
export type By = 'need' | 'view' | 'delta' | 'size';
export interface Sort { by: By; up: boolean }
const BY: [By, string, string, string][] = [['need', 'Needs you first', '', ''], ['view', 'Your view', 'Bullish first', 'Bearish first'], ['delta', 'Delta', 'High to low', 'Low to high'], ['size', 'Position', 'Biggest first', 'Smallest first']];
/** A step that is ready, then a move of 5% or more, then the rest by size. Without a view a company stands last, whichever way. */
export function sorted(L: Pos[], s: Sort, view: (t: string) => number | null | undefined, ready: (t: string) => boolean): Pos[] {
  const d = s.up ? 1 : -1, v: Record<By, (n: Pos) => number> = { need: (n) => -(ready(n.t) ? 1e3 : Math.abs(n.mv) >= 5 ? 100 + Math.abs(n.mv) : 0), view: (n) => { const x = view(n.t); return x == null ? 9 : x * d; }, delta: (n) => n.d * d, size: (n) => -n.rk * d };
  return L.slice().sort((a, b) => v[s.by](a) - v[s.by](b) || a.rk - b.rk);
}
interface P { sort: Sort; onSort: (s: Sort) => void; names: Pos[]; set: Record<string, Mine>; rich: string[]; f: string; onF: (f: string) => void; lead: 'fair' | 'delta'; onLead: (l: 'fair' | 'delta') => void; q: string; onQ: (q: string) => void; cnt: string; onViews: () => void; only?: Only | null }
/** Only these companies: Home's counts open Sundial with them, under Home's own name for them. */
export interface Only { l: string; t: string[]; d?: number }
export function Filter(p: P) {
  const [pop, setPop] = useState(false), btn = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null), shut = () => { setPop(false); btn.current?.focus({ preventScroll: true }); };
  useEffect(() => { if (pop) box.current?.querySelector('button')?.focus({ preventScroll: true }); }, [pop]);
  // the menu of Sort: a press sorts and leaves it open, so he can turn it round
  const [sp, setSp] = useState(false), sb = useRef<HTMLButtonElement>(null), sx = useRef<HTMLDivElement>(null), so = p.sort.by !== 'size' || p.sort.up, done = () => { setSp(false); sb.current?.focus({ preventScroll: true }); };
  useEffect(() => { if (sp) sx.current?.querySelector<HTMLElement>('[aria-checked=true]')?.focus({ preventScroll: true }); }, [sp]);
  const cnt = (f: string) => p.names.filter((n) => inFilter(f, n, p.set, p.rich)).length, one = (f: string, l: string, x: { a?: string; aC?: string; dC?: string } = {}) => { const n = cnt(f), on = p.f === f; return { f, l, n, on, go: () => p.onF(on ? 'all' : f), a: x.a ?? '', aD: x.a ? 'inline' : 'none', aC: x.aC ?? '', dD: x.dC ? 'block' : 'none', dC: x.dC ?? '', bg: on ? '#313237' : 'transparent', c: on ? '#E4E5E8' : '#C6C8CD' }; };
  const G = [
    { t: 'Protection', O: [one('neg', 'Negative delta'), one('p10', 'Calls protect over 10%'), one('p20', 'Over 20%'), one('p30', 'Over 30%'), one('iv', 'High volatility')] },
    { t: 'Your views', O: [...VW.map(([id, l, a, c]) => one(`w${id}`, l, { a, aC: c ? C[c] : '' })), one('wn', 'Not set', { dC: C.y })] },
    { t: 'Industry and economy', O: ECON.map((l, i) => one(`v${i}`, l, { dC: ECOL[i] })) },
  ].map((g) => ({ ...g, O: g.O.filter((o) => o.n || o.on) })), hot = p.f === 'only' && p.only ? { l: p.only.l, n: p.names.filter((n) => p.only!.t.includes(n.t)).length } : G.flatMap((g) => g.O).find((o) => o.on), up = p.names.filter((n) => (n.up ?? 0) >= 0).length;
  const pick = (l: string, k: 'fair' | 'delta') => ({ l, on: p.lead === k, bg: p.lead === k ? '#E4E5E8' : 'transparent', fg: p.lead === k ? '#161616' : '#AEB1B8', go: () => p.onLead(k) });
  const v = {
    FL: { btn, box, G, sub: `${up} up, ${p.names.length - up} down since bought`, has: !!hot, hot: hot?.l, hn: hot?.n, clr: () => p.onF('all'), pop, tap: () => setPop(!pop), done: shut, mv: () => { setPop(false); p.onViews(); }, key: (e: KeyboardEvent) => { if (e.key === 'Escape' && pop) { e.stopPropagation(); shut(); } else if (e.key === 'Escape' && sp) { e.stopPropagation(); done(); } }, fb: hot ? '#E4E5E8' : '#25262A', fc: hot ? '#161616' : '#E4E5E8' },
    SQ: { v: p.q, on: (e: { target: { value: string } }) => p.onQ(e.target.value), cnt: p.cnt }, SV: { LD: [pick('To fair value', 'fair'), pick('Delta', 'delta')] },
  };
  return (
                <div onKeyDown={v.FL.key} style={{ position: "relative", zIndex: "6", display: "flex", alignItems: "center", gap: "10px", minHeight: "44px", color: "#E4E5E8" }}>
                  <h2 style={{ margin: "0", fontSize: "22px", lineHeight: "28px", fontWeight: "600", letterSpacing: "-.01em" }}>Every position</h2>
                  <span style={{ flex: "1", fontSize: "15px", lineHeight: "20px", color: "#8B8E95" }}>{v.FL.sub}</span>
                  {v.FL.has && <>
                    <button type="button" onClick={v.FL.clr} aria-label="Clear the filter" style={{ all: "unset", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "8px", height: "40px", padding: "0 12px", fontSize: "14px", lineHeight: "20px", color: "#AEB1B8", whiteSpace: "nowrap" }}>{v.FL.hot}{" "}{v.FL.hn}
                      <svg aria-hidden="true" width="10" height="10" viewBox="0 0 14 14" style={{ display: "block" }}>
                        <path d="M2 2l10 10M12 2L2 12" fill="none" stroke="#AEB1B8" strokeWidth="2" strokeLinecap="round" />
                      </svg></button>
                  </>}
                  <label className="find" style={{ boxSizing: "border-box", display: "flex", alignItems: "center", gap: "8px", width: "260px", height: "40px", padding: "0 8px 0 14px", borderRadius: "999px", background: "#25262A", color: "#8B8E95" }}>
                    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" style={{ flex: "none", display: "block" }}>
                      <circle cx="11" cy="11" r="7" />
                      <path d="M20 20l-3.800-3.800" />
                    </svg>
                    <input type="text" value={v.SQ.v} onChange={v.SQ.on} placeholder="Find a position" aria-label="Find a position by name or ticker" autoComplete="off" spellCheck="false" style={{ all: "unset", flex: "1", minWidth: "0", font: "inherit", fontSize: "14px", lineHeight: "20px", color: "#E4E5E8" }} />
                    <span style={{ flex: "none", fontSize: "12px", lineHeight: "16px", whiteSpace: "nowrap", paddingRight: "6px" }}>{v.SQ.cnt}</span>
                  </label>
                  <span role="group" aria-label="Big number on the card" style={{ flex: "none", boxSizing: "border-box", display: "inline-flex", height: "40px", padding: "3px", borderRadius: "999px", background: "#25262A" }}>
                    {(v.SV.LD || []).map((h: any, _i: number) => <Fragment key={_i}>
                      <button type="button" aria-pressed={h.on} onClick={h.go} style={{ all: "unset", cursor: "pointer", height: "34px", padding: "0 14px", borderRadius: "999px", fontSize: "13px", lineHeight: "34px", fontWeight: "600", whiteSpace: "nowrap", background: h.bg, color: h.fg }}>{h.l}</button>
                    </Fragment>)}
                  </span>
                  <span style={{ position: "relative", zIndex: sp ? "2" : "auto", flex: "none" }}>
                    <button ref={sb} type="button" aria-haspopup="menu" aria-expanded={sp} onClick={() => setSp(!sp)} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", display: "inline-flex", alignItems: "center", gap: "8px", height: "40px", padding: "0 16px", borderRadius: "999px", background: so ? '#E4E5E8' : '#25262A', color: so ? '#161616' : '#E4E5E8', fontSize: "14px", lineHeight: "20px", fontWeight: "600" }}>
                      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}>
                        <path d="M4 2v10M1.500 9.500L4 12l2.500-2.500M10 12V2M7.500 4.500L10 2l2.500 2.500" />
                      </svg>Sort
                    </button>
                    {sp && <>
                      <span aria-hidden="true" onClick={done} style={{ position: "fixed", inset: "0" }} />
                      <div ref={sx} role="menu" aria-label="Sort by" onKeyDown={(e) => { const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!d) return; e.preventDefault(); const B = [...e.currentTarget.querySelectorAll('button')]; B[(B.indexOf(document.activeElement as HTMLButtonElement) + d + B.length) % B.length]?.focus(); }} style={{ position: "absolute", right: "0", top: "52px", boxSizing: "border-box", width: "280px", padding: "16px 10px 10px", borderRadius: "20px", background: "#1A1B1E", boxShadow: "0 0 0 1px rgba(255,255,255,.08),0 24px 60px rgba(0,0,0,.55)" }}>
                        <span style={{ display: "block", padding: "0 12px 8px", fontSize: "13px", lineHeight: "18px", color: "#8B8E95" }}>Sort by</span>
                        {BY.map(([k, l, a, b]) => { const on = p.sort.by === k; return <button key={k} type="button" role="menuitemradio" aria-checked={on} onClick={() => p.onSort({ by: k, up: on && k !== 'need' ? !p.sort.up : false })} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", gap: "8px", height: "40px", padding: "0 12px", borderRadius: "10px", background: on ? '#2C2D31' : 'transparent', color: on ? '#E4E5E8' : '#C6C8CD', fontSize: "14px", lineHeight: "20px", whiteSpace: "nowrap" }} className={cx(st('hover', "background:#2C2D31"))}>
                          <span style={{ flex: "1" }}>{l}</span><span style={{ fontSize: "13px", color: "#8B8E95" }}>{on && p.sort.up ? b : a}</span>
                        </button>; })}
                      </div>
                    </>}
                  </span>
                  <button ref={v.FL.btn} type="button" aria-haspopup="dialog" aria-expanded={v.FL.pop} onClick={v.FL.tap} style={{ all: "unset", cursor: "pointer", flex: "none", boxSizing: "border-box", display: "inline-flex", alignItems: "center", gap: "8px", height: "40px", padding: "0 16px", borderRadius: "999px", background: v.FL.fb, color: v.FL.fc, fontSize: "14px", lineHeight: "20px", fontWeight: "600" }}>
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.500" strokeLinecap="round" style={{ display: "block" }}>
                      <path d="M1.500 3.500h11M3.500 7h7M5.500 10.500h3" />
                    </svg>Filter
                  </button>
                  {v.FL.pop && <>
                    <div aria-hidden="true" onClick={v.FL.done} style={{ position: "fixed", inset: "0", zIndex: "0" }} />
                    <div ref={v.FL.box} role="dialog" aria-label="Filter" style={{ zIndex: "1", position: "absolute", right: "0", top: "52px", boxSizing: "border-box", width: "940px", maxWidth: "100%", padding: "24px 20px 16px", borderRadius: "24px", background: "#1A1B1E", boxShadow: "0 0 0 1px rgba(255,255,255,.08),0 24px 60px rgba(0,0,0,.55)" }}>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: "20px" }}>
                        {(v.FL.G || []).map((g: any, _i: number) => <Fragment key={_i}>
                          <div>
                            <span style={{ display: "block", padding: "0 12px 8px", fontSize: "13px", lineHeight: "18px", color: "#8B8E95" }}>{g.t}</span>
                            {(g.O || []).map((o: any, _i: number) => <Fragment key={_i}>
                              <button type="button" aria-pressed={o.on} onClick={o.go} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", width: "100%", display: "flex", alignItems: "center", gap: "8px", height: "34px", padding: "0 12px", borderRadius: "10px", background: o.bg, color: o.c, fontSize: "14px", lineHeight: "20px", whiteSpace: "nowrap" }} className={cx(st('hover', "background:#2C2D31"))}>
                                <span aria-hidden="true" style={{ display: o.aD, fontSize: "12px", letterSpacing: ".06em", color: o.aC }}>{o.a}</span>
                                <span aria-hidden="true" style={{ display: o.dD, flex: "none", width: "7px", height: "7px", borderRadius: "50%", background: o.dC }} />
                                <span style={{ flex: "1", minWidth: "0", overflow: "hidden", textOverflow: "ellipsis" }}>{o.l}</span>
                                <span style={{ color: "#8B8E95" }}>{o.n}</span>
                              </button>
                            </Fragment>)}
                          </div>
                        </Fragment>)}
                      </div>
                      <div style={{ marginTop: "18px", padding: "14px 0 0 12px", borderTop: "1px solid rgba(255,255,255,.08)", display: "flex", alignItems: "center", gap: "12px" }}>
                        <button type="button" onClick={v.FL.mv} style={{ all: "unset", cursor: "pointer", marginLeft: "auto", padding: "0 12px", height: "34px", fontSize: "13px", lineHeight: "34px", fontWeight: "600", color: "#AEB1B8" }} className={cx(st('hover', "color:#E4E5E8"))}>{"My views ›"}</button>
                        <button type="button" onClick={v.FL.done} style={{ all: "unset", cursor: "pointer", padding: "0 18px", height: "34px", borderRadius: "999px", background: "#E4E5E8", color: "#161616", fontSize: "13px", lineHeight: "34px", fontWeight: "600" }}>Done</button>
                      </div>
                    </div>
                  </>}
                </div>
  );
}
