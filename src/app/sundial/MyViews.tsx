// My views (design: Sundial Views): his lowest and highest fair value and one view for each company, and how much delta
// each view keeps. A login that may not change them sees the same page, and nothing in it can be pressed.
import { Fragment, useEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { price } from '../lib/fmt';
import { useApp } from '../lib/state';
import { cx, st } from '../ui/style';
import { build, C, VW, type Data } from './CardData';
import { kept } from './keep';
import { mine, setFirst, setRange, setView, useViews } from './ViewsStore';

const txt = (v: number | null) => (v == null ? '' : String(v)), money = (t: string) => { const v = parseFloat(t.replace(/[^0-9.]/g, '')); return v > 0 ? v : null; };
const part = (t: string) => { const v = parseFloat(t.replace(/[\u2212\u2013]/g, '-').replace(/[^0-9.-]/g, '')); return Number.isNaN(v) ? null : Math.max(-100, Math.min(100, v)); };
type In = ChangeEvent<HTMLInputElement>;
export default function MyViews({ data, hot: h0, onBack }: { data: Data; hot: string; onBack: () => void }) {
  useApp();
  const D = useViews(), [raw, setRaw] = useState<Record<string, { lo?: string; hi?: string }>>({}), [rt, setRt] = useState<Record<string, { lo?: string; hi?: string }>>({}), [hot, setHot] = useState(h0), [on, setOn] = useState(false), box = useRef<HTMLDivElement>(null);
  const keys = data.names.map((n) => n.t).join();
  // companies with nothing set come first. Worked out when the page opens, so a row never jumps away while he fills it in
  const order = useMemo(() => { const has = (t: string) => { const m = mine(D.set, t); return m.v != null || m.lo != null || m.hi != null ? 1 : 0; }; return keys.split(',').sort((a, b) => has(a) - has(b)); }, [keys]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // after the frame's own return to the top: at the company he came from, else at the start of this page
    const a = requestAnimationFrame(() => requestAnimationFrame(() => {
      setOn(true); const el = box.current, e = h0 && el?.querySelector(`[data-row="${h0}"]`), sc = el?.closest('[data-scroll]');
      if (e) e.scrollIntoView({ block: 'center' }); else if (el && sc) sc.scrollTop += el.getBoundingClientRect().top - 150 - Math.max(0, sc.getBoundingClientRect().top);
    }));
    const b = setTimeout(() => setHot(''), 2600);
    return () => { cancelAnimationFrame(a); clearTimeout(b); };
  }, [h0]);
  const ro = !D.edit, bad = D.bad.startsWith('range:') || D.bad === 'first', move = (e: KeyboardEvent, t: string, i: number) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || ro) return; e.preventDefault(); const j = (i + d + 5) % 5; setView(t, { v: VW[j][0] }); (e.currentTarget.parentElement?.children[j] as HTMLElement | undefined)?.focus(); };
  const v = {
    setRef: box, op: on ? 1 : 0, ty: on ? '0px' : '10px', hs: '30px', tp: '22px 24px 24px', tc: 'repeat(5,minmax(0,1fr))', tg: '20px', td: 'column' as const, ta: 'stretch', tw: '100%', back: onBack, ro, cap: bad ? 'Not saved. Try again.' : 'as a percent of your shares', capC: bad ? '#FFF000' : '#8B8E95',
    gt: 'minmax(120px,170px) minmax(196px,220px) minmax(96px,112px) minmax(96px,112px) minmax(96px,112px) minmax(84px,1fr) minmax(80px,100px) minmax(112px,120px)',
    FS: ([['fair', 'Fair value'], ['delta', 'Delta']] as const).map(([k, l]) => { const o = D.first === k; return { l, on: o, bg: o ? '#E4E5E8' : 'transparent', fg: o ? '#161616' : '#AEB1B8', go: () => { kept.lead = null; setFirst(k); } }; }),
    TG: VW.map(([id, l, a, c]) => { const g = D.rg[String(id)] ?? [0, 0], w = rt[id] ?? {}, tx = (x: number) => String(x).replace('-', '\u2212'), lo = w.lo ?? tx(g[0]), hi = w.hi ?? tx(g[1]), x = part(lo), y = part(hi), put = (k: 'lo' | 'hi', t: string) => { const n = { lo, hi, [k]: t }, x1 = part(n.lo), y1 = part(n.hi); setRt((o) => ({ ...o, [id]: { ...o[id], [k]: t } })); if (x1 != null && y1 != null && x1 <= y1) setRange(id, x1, y1); }; return { l, a, aD: a ? 'inline' : 'none', dD: a ? 'none' : 'block', aC: c ? C[c] : '', lo, hi, er: x == null || y == null || x > y || D.bad === `range:${id}` ? '#FFF000' : 'transparent', onlo: (e: In) => put('lo', e.target.value), onhi: (e: In) => put('hi', e.target.value) }; }),
    ST: order.map((t) => data.names.find((n) => n.t === t)).filter((n) => !!n).map((n) => {
      const m = mine(D.set, n.t), b = build(n, m, D.rg, data.hedge?.z ?? null), wrong = !!m.lo && !!m.hi && m.lo > m.hi, no = D.bad === `view:${n.t}`, rw = raw[n.t] ?? {}, put = (k: 'lo' | 'hi', x: string) => { setView(n.t, { [k]: money(x) }); setRaw((o) => ({ ...o, [n.t]: { ...o[n.t], [k]: x } })); };
      return { k: n.t, dv: b.F.delta.v, ds: b.F.delta.s, dc: b.F.delta.c, two: b.two, nm: n.nm, px: price(n.px), bg: hot === n.t ? 'rgba(255,255,255,.08)' : 'transparent', lo: no ? txt(m.lo) : rw.lo ?? txt(m.lo), hi: no ? txt(m.hi) : rw.hi ?? txt(m.hi), er: wrong || no ? '#FFF000' : 'transparent', onLo: (e: In) => put('lo', e.target.value), onHi: (e: In) => put('hi', e.target.value),
        has: b.has, xL: b.xL, wZ: b.wZ, xN: b.xN, dC: b.dC, jT: no ? 'Not saved' : wrong ? 'Low is above high' : b.jT, jC: no || wrong || !b.has ? '#FFF000' : b.jC,
        VB: VW.map(([id, l, a, c], i) => { const o = m.v === id; return { l, a, aD: a ? 'inline' : 'none', dD: a ? 'none' : 'block', on: o, ti: o || (m.v == null && !i) ? 0 : -1, bg: o ? 'rgba(255,255,255,.14)' : 'transparent', c: o ? (c ? C[c] : '#E4E5E8') : '#5E6168', go: () => setView(n.t, { v: id }), key: (e: KeyboardEvent) => move(e, n.t, i) }; }) };
    }),
  };
  return (
      <>
      <div ref={v.setRef} style={{ opacity: v.op, transform: `translateY(${v.ty})`, transition: "opacity .36s ease,transform .45s cubic-bezier(.2,.7,.2,1)", display: "flex", flexDirection: "column", gap: "24px", fontFamily: "'Inter',system-ui,-apple-system,sans-serif", fontVariantNumeric: "tabular-nums", color: "#E4E5E8", WebkitFontSmoothing: "antialiased" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <button type="button" onClick={v.back} style={{ all: "unset", cursor: "pointer", alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: "8px", height: "34px", fontSize: "14px", lineHeight: "20px", fontWeight: "500", color: "#AEB1B8" }} className={cx(st('hover', "color:#E4E5E8"))}>
            <svg aria-hidden="true" width="8" height="12" viewBox="0 0 8 12" style={{ display: "block" }}>
              <path d="M6.5 1.5L2 6l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>Every position
          </button>
          <h2 style={{ margin: "0", fontSize: v.hs, lineHeight: "1.2", fontWeight: "600", letterSpacing: "-.01em" }}>My views</h2>
          <span style={{ fontSize: "15px", lineHeight: "22px", color: "#8B8E95" }}>What you think each company is worth, and how much delta to keep. The cards follow.</span>
        </div>
        <div style={{ borderRadius: "24px", background: "#1A1B1E", padding: v.tp, display: "flex", flexDirection: "column", gap: "14px" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "15px", lineHeight: "20px", fontWeight: "600" }}>Delta to keep{' '}
              <span role="status" style={{ fontWeight: "400", color: v.capC }}>{v.cap}</span></span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "10px", fontSize: "14px", lineHeight: "20px", color: "#8B8E95" }}>Cards open with
              <span role="group" aria-label="Cards open with" style={{ display: "inline-flex", padding: "3px", borderRadius: "999px", background: "#25262A" }}>
                {(v.FS || []).map((h: any, _i: number) => <Fragment key={_i}>
                  <button type="button" aria-pressed={h.on} onClick={h.go} style={{ all: "unset", cursor: "pointer", height: "28px", padding: "0 12px", borderRadius: "999px", fontSize: "13px", lineHeight: "28px", fontWeight: "600", whiteSpace: "nowrap", background: h.bg, color: h.fg }}>{h.l}</button>
                </Fragment>)}
              </span></span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: v.tc, gap: v.tg }}>
            {(v.TG || []).map((g: any, _i: number) => <Fragment key={_i}>
              <div role="group" aria-label={g.l} style={{ display: "flex", flexDirection: v.td, alignItems: v.ta, justifyContent: "space-between", gap: "8px" }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", fontSize: "13px", lineHeight: "18px", whiteSpace: "nowrap" }}>
                  <span aria-hidden="true" style={{ display: g.aD, fontSize: "10px", letterSpacing: ".06em", color: g.aC }}>{g.a}</span>
                  <span aria-hidden="true" style={{ display: g.dD, width: "10px", height: "2px", borderRadius: "1px", background: "#8B8E95" }} />{g.l}
                </span>
                <span style={{ display: "flex", alignItems: "center", gap: "8px", width: v.tw }}>
                  <span style={{ position: "relative", display: "block", flex: "1", minWidth: "0" }}>
                    <input type="text" readOnly={v.ro} value={g.lo} onChange={g.onlo} aria-label={`Lowest delta to keep when ${g.l}, percent`} style={{ all: "unset", boxSizing: "border-box", width: "100%", height: "36px", padding: "0 24px 0 12px", borderRadius: "10px", background: "rgba(255,255,255,.06)", boxShadow: `inset 0 0 0 1px ${g.er}`, fontSize: "15px", lineHeight: "36px", fontWeight: "600", color: "#E4E5E8" }} />
                    <span aria-hidden="true" style={{ position: "absolute", right: "10px", top: "0", fontSize: "14px", lineHeight: "36px", color: "#8B8E95" }}>%</span>
                  </span>
                  <span aria-hidden="true" style={{ flex: "none", fontSize: "13px", color: "#8B8E95" }}>to</span>
                  <span style={{ position: "relative", display: "block", flex: "1", minWidth: "0" }}>
                    <input type="text" readOnly={v.ro} value={g.hi} onChange={g.onhi} aria-label={`Highest delta to keep when ${g.l}, percent`} style={{ all: "unset", boxSizing: "border-box", width: "100%", height: "36px", padding: "0 24px 0 12px", borderRadius: "10px", background: "rgba(255,255,255,.06)", boxShadow: `inset 0 0 0 1px ${g.er}`, fontSize: "15px", lineHeight: "36px", fontWeight: "600", color: "#E4E5E8" }} />
                    <span aria-hidden="true" style={{ position: "absolute", right: "10px", top: "0", fontSize: "14px", lineHeight: "36px", color: "#8B8E95" }}>%</span>
                  </span>
                </span>
              </div>
            </Fragment>)}
          </div>
        </div>
        <>
          <div style={{ borderRadius: "28px", background: "#1A1B1E", overflow: "hidden" }}>
            <div aria-hidden="true" style={{ display: "grid", gridTemplateColumns: v.gt, gap: "20px", alignItems: "center", height: "44px", padding: "0 24px", fontSize: "13px", color: "#8B8E95" }}>
              <span>Company</span>
              <span>What you think</span>
              <span style={{ whiteSpace: "nowrap" }}>Lowest fair value</span>
              <span style={{ whiteSpace: "nowrap" }}>Highest fair value</span>
              <span style={{ whiteSpace: "nowrap" }}>Second opinion</span>
              <span style={{ whiteSpace: "nowrap" }}>Where it is now</span>
              <span />
              <span>Delta</span>
            </div>
            {(v.ST || []).map((r: any, _i: number) => <Fragment key={r.k}>
              <div data-row={r.k} style={{ display: "grid", gridTemplateColumns: v.gt, gap: "20px", alignItems: "center", height: "64px", padding: "0 24px", borderTop: "1px solid rgba(255,255,255,.07)", background: r.bg, transition: "background .6s ease" }}>
                <span style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: "0" }}>
                  <span style={{ display: "flex", flexDirection: "column", minWidth: "0" }}>
                    <span style={{ fontSize: "15px", lineHeight: "20px", fontWeight: "600", whiteSpace: "nowrap" }}>{r.nm}</span>
                    <span style={{ fontSize: "13px", lineHeight: "18px", color: "#8B8E95" }}>{r.px}</span>
                  </span>
                </span>
                <span role="radiogroup" aria-label={`What you think of ${r.nm}`} style={{ display: "flex", gap: "2px", padding: "3px", borderRadius: "12px", background: "rgba(255,255,255,.05)" }}>
                  {(r.VB || []).map((b: any, _i: number) => <Fragment key={_i}>
                    <button type="button" role="radio" disabled={v.ro} tabIndex={b.ti} onKeyDown={b.key} aria-checked={b.on} aria-label={b.l} title={b.l} onClick={b.go} style={{ all: "unset", cursor: "pointer", flex: "1 1 0", height: "30px", borderRadius: "9px", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", lineHeight: "1", letterSpacing: ".04em", background: b.bg, color: b.c }}>
                      <span style={{ display: b.aD }}>{b.a}</span>
                      <span style={{ display: b.dD, width: "10px", height: "2px", borderRadius: "1px", background: b.c }} />
                    </button>
                  </Fragment>)}
                </span>
                <span style={{ position: "relative", display: "block" }}>
                  <span aria-hidden="true" style={{ position: "absolute", left: "12px", top: "0", fontSize: "15px", lineHeight: "36px", color: "#8B8E95" }}>{"$"}</span>
                  <input type="text" readOnly={v.ro} inputMode="decimal" value={r.lo} onChange={r.onLo} placeholder="Low" aria-label={`Lowest fair value for ${r.nm}`} style={{ all: "unset", boxSizing: "border-box", width: "100%", height: "36px", padding: "0 12px 0 24px", borderRadius: "10px", background: "rgba(255,255,255,.06)", fontSize: "15px", lineHeight: "36px", fontWeight: "600", color: "#E4E5E8", boxShadow: `inset 0 0 0 1px ${r.er}` }} />
                </span>
                <span style={{ position: "relative", display: "block" }}>
                  <span aria-hidden="true" style={{ position: "absolute", left: "12px", top: "0", fontSize: "15px", lineHeight: "36px", color: "#8B8E95" }}>{"$"}</span>
                  <input type="text" readOnly={v.ro} inputMode="decimal" value={r.hi} onChange={r.onHi} placeholder="High" aria-label={`Highest fair value for ${r.nm}`} style={{ all: "unset", boxSizing: "border-box", width: "100%", height: "36px", padding: "0 12px 0 24px", borderRadius: "10px", background: "rgba(255,255,255,.06)", fontSize: "15px", lineHeight: "36px", fontWeight: "600", color: "#E4E5E8", boxShadow: `inset 0 0 0 1px ${r.er}` }} />
                </span>
                <span style={{ display: "flex", flexDirection: "column", whiteSpace: "nowrap" }}>
                  <span style={{ fontSize: "15px", lineHeight: "20px", fontWeight: r.two.s ? "600" : "400", color: r.two.c }}>{r.two.v}</span>
                  {r.two.s && <span style={{ fontSize: "13px", lineHeight: "18px", color: "#8B8E95" }}>{r.two.s}</span>}
                </span>
                <span aria-hidden="true" style={{ position: "relative", display: "block", height: "14px" }}>
                  {r.has && <>
                    <span style={{ position: "absolute", left: "0", right: "0", top: "6.5px", height: "1px", background: "rgba(255,255,255,.14)" }} />
                    <span style={{ position: "absolute", left: r.xL, width: r.wZ, top: "4.5px", height: "5px", borderRadius: "3px", background: "#00ECA0" }} />
                    <span style={{ position: "absolute", left: r.xN, top: "1.5px", width: "11px", height: "11px", marginLeft: "-5.5px", borderRadius: "50%", background: r.dC, boxShadow: "0 0 0 3px #1A1B1E" }} />
                  </>}
                </span>
                <span style={{ justifySelf: "end", textAlign: "right", fontSize: "14px", lineHeight: "20px", whiteSpace: "nowrap", color: r.jC }}>{r.jT}</span>
                <span style={{ display: "flex", flexDirection: "column", whiteSpace: "nowrap" }}>
                  <span style={{ fontSize: "15px", lineHeight: "20px", fontWeight: "600", color: r.dc }}>{r.dv}</span>
                  <span style={{ fontSize: "13px", lineHeight: "18px", color: "#8B8E95" }}>{r.ds}</span>
                </span>
              </div>
            </Fragment>)}
          </div>
        </>
      </div>
      </>
  );
}
