// Sundial's read: what happened in one or two sentences, how the day, the week or the month adds up, and small marks
// that are only there when they are true (design: the top card of Sundial).
import { Fragment, useMemo, useState } from 'react';
import { isoOf, ny, WL } from '../lib/days';
import { usd, words } from '../lib/fmt';
import { useApp } from '../lib/state';
import { C, type Data } from './CardData';
import { some, useMoved } from './Moved';
import { mine, useViews } from './ViewsStore';

const T = { mu: '#8B8E95', ink: '#E4E5E8', card: '#1A1B1E', ring: 'inset 0 0 0 1px rgba(255,255,255,.06)', hair: 'rgba(255,255,255,.08)', trk: 'rgba(255,255,255,.12)' };
const N5 = ['none', 'one', 'two', 'three', 'four', 'five'];
export function PanelRead({ data }: { data: Data }) {
  useApp(); const s = useViews(), [tf, setTf] = useState<'d' | 'w' | 'm'>('d');
  // named as Performance names them: puts sold count with the calls sold, and the name says so when there were any
  const NM = ['Shares', 'Calls bought', data.legs[tf].ps ? 'Calls and puts sold' : 'Calls sold', 'Puts bought', 'Hedge'], V = data.legs[tf].v, tot = data.legs[tf].tot, x = V.map((q) => q ?? 0), kf = (q: number) => usd(q, true) || '$0', day = WL[new Date(`${data.sess}T12:00:00Z`).getUTCDay()];
  const Wd0 = data.sess === isoOf(ny()) ? 'Today' : day, by = data.legs[tf].by, nms = useMemo(() => new Map(data.names.map((n) => [n.t, n.nm])), [data]), mv = useMoved(by, nms, tf);
  const Wd = tf === 'd' ? (data.sess === isoOf(ny()) ? 'Today' : day) : tf === 'w' ? 'This week' : 'This month';
  const neg = Math.max(0, ...x.map((q) => -q)), pos = Math.max(0, ...x), span = neg + pos || 1, zx = (neg / span) * 100, prot = x[2] + x[3] + x[4], n = V.filter((q) => q != null).length;
  const cell = (i: number) => ({ pad: i ? '0 18px' : '0 18px 0 0', bl: i ? `1px solid ${T.hair}` : 'none' });
  const LEG = {
    h: `How ${Wd.toLowerCase() === 'today' ? 'today' : Wd} adds up`, ai: 'center', zx: `${zx.toFixed(2)}%`,
    TF: ([['d', Wd0], ['w', '1 week'], ['m', 'This month']] as const).map(([k, l]) => ({ l, on: tf === k, bg: tf === k ? '#E4E5E8' : 'transparent', fg: tf === k ? '#161616' : '#AEB1B8', go: () => setTf(k) })),
    note: `Shares ${x[0] < 0 ? 'lost' : 'made'} ${usd(Math.abs(x[0]))}, and protection ${prot < 0 ? 'cost' : x[0] < 0 && prot <= -x[0] ? 'gave back' : 'made'} ${usd(Math.abs(prot))}.`,
    L: [...V.map((q, i) => (q == null ? { l: NM[i], v: 'None', c: '#AEB1B8', bc: '', a: `${NM[i]}, none`, bD: 'none', tD: 'none', s: '', x: '0', w: '0', ...cell(i) }
      : { l: NM[i], v: kf(q), c: q < 0 ? C.r : C.g, bc: q < 0 ? C.r : C.g, a: `${NM[i]} ${kf(q)}`, bD: 'block', tD: 'none', s: '', x: `${(q < 0 ? zx - (-q / span) * 100 : zx).toFixed(2)}%`, w: `${Math.max(1.5, (Math.abs(q) / span) * 100).toFixed(2)}%`, ...cell(i) })),
    { l: Wd, v: kf(tot), c: T.ink, bc: '', a: `${Wd} in total ${kf(tot)}`, bD: 'none', tD: 'block', s: `all ${N5[n]} together`, x: '0', w: '0', pad: '0 0 0 18px', bl: '1px solid rgba(255,255,255,.18)' }],
  };
  // under the range his view asks for; without a view, the board's own test
  const low = data.names.filter((q) => { const m = mine(s.set, q.t), w = m.v == null || !q.sh ? null : s.rg[String(m.v)]; return w ? q.d < (q.sh * w[0]) / 100 : q.bad; }).sort((p, q) => p.d / Math.max(1, p.sh) - q.d / Math.max(1, q.sh)).map((q) => q.nm);
  const all = (a: string[]) => (a.length > 3 ? `${a.slice(0, 3).join(', ')} and ${a.length - 3} more` : a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]);
  const RD = { head: words(data.read), F: [{ l: 'Delta in danger', v: low.length ? all(low) : 'None', c: low.length ? C.r : C.mu, k: low.length ? C.r : T.ink }, ...data.marks.map((q) => ({ l: q[0], v: q[1], c: q[2] === 'y' ? C.y : q[2] === 'r' ? '#C27A7C' : C.mu, k: T.ink }))] };
  const v = { LEG, RD, T };
  return (
              <section aria-label="Sundial's read of today" data-no-motion="" style={{ display: "flex", flexDirection: "column", gap: "14px", padding: "28px", borderRadius: "28px", background: v.T.card, boxShadow: v.T.ring }}>
                <span style={{ fontSize: "13px", lineHeight: "18px", fontWeight: "600", color: v.T.mu }}>Sundial’s read</span>
                <p style={{ margin: "0", maxWidth: "1040px", fontSize: "24px", lineHeight: "1.28", fontWeight: "600", letterSpacing: "-.015em", textWrap: "pretty" }}>{v.RD.head}</p>
                <div aria-label={`${v.LEG.h}, by leg`} style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "14px 0 12px", borderTop: `1px solid ${v.T.hair}`, borderBottom: `1px solid ${v.T.hair}` }}>
                  <div style={{ display: "flex", alignItems: v.LEG.ai, justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                    <span style={{ flex: "1 1 300px", minWidth: "0", fontSize: "13px", lineHeight: "18px", color: v.T.mu }}>{v.LEG.note}</span>
                    <>
                      <span style={{ alignSelf: "center", order: "3" }}>
                        <span role="group" aria-label="Over how long" style={{ flex: "none", display: "inline-flex", padding: "3px", borderRadius: "999px", background: "#25262A" }}>
                          {(v.LEG.TF || []).map((h: any, _i: number) => <Fragment key={_i}>
                            <button type="button" aria-pressed={h.on} onClick={h.go} style={{ all: "unset", cursor: "pointer", height: "28px", padding: "0 12px", borderRadius: "999px", fontSize: "13px", lineHeight: "28px", fontWeight: "600", whiteSpace: "nowrap", background: h.bg, color: h.fg }}>{h.l}</button>
                          </Fragment>)}
                        </span>
                      </span>
                    </>
                  </div>
                  <div className="rd-t" style={{ display: "flex", flexWrap: "wrap", gap: "14px 0" }}>
                    {(v.LEG.L || []).map((g: any, _i: number) => <Fragment key={_i}>
                      <div {...mv.tile(_i)} style={{ flex: "1 1 150px", minWidth: "0", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: "6px", padding: g.pad, borderLeft: g.bl }}>
                        <span style={{ fontSize: "13px", lineHeight: "18px", color: v.T.mu, whiteSpace: "nowrap" }}><span className={_i < 4 && some(by, _i) ? 'sm-u' : undefined}>{g.l}</span></span>
                        <span style={{ fontSize: "20px", lineHeight: "26px", fontWeight: "700", letterSpacing: "-.02em", color: g.c, whiteSpace: "nowrap" }}>{g.v}</span>
                        <span role="img" aria-label={g.a} style={{ position: "relative", display: g.bD, height: "6px", borderRadius: "3px", background: v.T.trk }}>
                          <span style={{ position: "absolute", top: "0", bottom: "0", left: g.x, width: g.w, borderRadius: "3px", background: g.bc, transition: "left .5s cubic-bezier(.2,.7,.2,1),width .5s cubic-bezier(.2,.7,.2,1)" }} />
                          <span style={{ position: "absolute", top: "-3px", bottom: "-3px", left: v.LEG.zx, width: "1.5px", marginLeft: "-.75px", background: v.T.ink }} />
                        </span>
                        <span style={{ display: g.tD, fontSize: "12px", lineHeight: "16px", color: v.T.mu, whiteSpace: "nowrap" }}>{g.s}</span>
                      </div>
                    </Fragment>)}
                  </div>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 28px", paddingTop: "4px" }}>
                  {(v.RD.F || []).map((f: any, _i: number) => <Fragment key={_i}>
                    <span style={{ display: "flex", alignItems: "baseline", gap: "8px", fontSize: "15px", lineHeight: "20px", color: v.T.mu }}>
                      <span aria-hidden="true" style={{ flex: "none", width: "6px", height: "6px", borderRadius: "50%", background: f.c, transform: "translateY(-2px)" }} />
                      <span>{f.l}{' '}
                        <span style={{ fontWeight: "600", color: f.k }}>{f.v}</span></span>
                    </span>
                  </Fragment>)}
                </div>
                {mv.card}
              </section>
  );
}
