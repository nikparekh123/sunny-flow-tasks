// Allocation: what he has in shares, by the bets they make. Companies that move together stand in one column. A press on a
// bet singles it out (design: Allocation).
import { Fragment, useState } from 'react';
import { full, pct1 } from '../lib/fmt';
import { useApp } from '../lib/state';
import type { Bet, Data } from './CardData';

const T = { mu: '#8B8E95', ink: '#E4E5E8', card: '#1A1B1E', ring: 'inset 0 0 0 1px rgba(255,255,255,.06)', hair: 'rgba(255,255,255,.08)', trk: 'rgba(255,255,255,.12)' };
const p1 = (x: number) => pct1(x, false), H0 = 396, FEW = 6;
// the design's three quiet colors, and two of the same family for the days there are more bets
const HUE = ['61,60,66', '58,49,45', '47,55,51', '45,53,63', '60,56,44', '56,48,58', '50,58,58'];
export function PanelAllocation({ data }: { data: Data }) {
  useApp(); const [sel, setSel] = useState<string | null>(null);
  const real = data.bets.filter((b) => b.id !== 'own').sort((a, b) => b.now - a.now), own = data.bets.find((b) => b.id === 'own'), oM = own ? own.ms : [];
  const cs: { g: Bet; hue: string; now: number; ms: [string, number][]; w: number; one?: string }[] = [...real.map((g) => ({ g, hue: HUE[(+g.id.slice(1) - 1) % HUE.length], now: g.now, ms: g.ms, w: 2.5 })), ...oM.slice(0, FEW).map((m) => ({ g: own!, hue: '74,77,83', now: m[1], ms: [m], w: 1, one: m[0] })), ...(oM.length > FEW ? [{ g: own!, hue: '74,77,83', now: oM.slice(FEW).reduce((a, m) => a + m[1], 0), ms: oM.slice(FEW), w: 1, one: `${oM.length - FEW} more` }] : [])];
  if (!cs.length) return null;
  const kk = H0 / Math.max(1, ...cs.map((c) => c.now)), tw = cs.reduce((a, c) => a + c.w, 0); let x = 0, room = true; cs.forEach((c) => { x += c.w; if (x / tw > 0.62 && c.now * kk > H0 - 176) room = false; });
  const [cor, was] = data.corr, up = cor - was;
  const SP = {
    pad: '28px 30px 18px', gap: room ? '14px' : '24px', hp: room ? 'absolute' as const : 'static' as const, ha: room ? 'right' as const : 'left' as const, tf: '13px', cg: '12px', lh: '76px', h: `${H0 + 86}px`, gc: cs.map((c) => `minmax(0,${c.w}fr)`).join(' '),
    say: Math.abs(up) < 0.005 ? 'The same as yesterday.' : up > 0 ? 'A little more than yesterday.' : 'A little less than yesterday.', sub: `Correlation ${cor.toFixed(2)}, was ${was.toFixed(2)}.`,
    note: `${data.calls.length ? `${data.calls.length > 1 ? `${data.calls.slice(0, -1).join(', ')} and ${data.calls[data.calls.length - 1]}` : data.calls[0]} ${data.calls.length > 1 ? 'are' : 'is'} calls only, so ${data.calls.length > 1 ? 'they are' : 'it is'} not here. ` : ''}Click a bet to single it out.`,
    C: cs.map((c) => { const on = sel === c.g.id, big = c.w > 1, also = c.ms.filter((m, i) => (i || c.one) && m[1] * kk - 2 < 15).map((m) => m[0]), t = c.one ?? (c.ms.length > 1 ? `Moves with ${c.ms[0][0]}` : c.ms[0][0]);
      return { al: `${t}, ${p1(c.now)}`, on, go: () => setSel(on ? null : c.g.id), op: sel && !on ? '.3' : '1', bg: `rgb(${c.hue})`, v: p1(c.now), vf: big ? '20px' : '15px', t, tw: big ? 500 : 400, tc: big ? T.ink : T.mu, was: big ? `was ${p1(c.g.was)} at buy` : '', also: big && also.length ? `also ${also.join(', ')}` : '',
        B: c.ms.map(([nm, now]) => { const h = Math.max(3, now * kk - 2), lab = h >= 15 && big, tall = h > 40; return { h: `${h.toFixed(1)}px`, r: tall ? '8px' : h > 12 ? '4px' : '2px', p: `${tall ? '10px' : '0'} 12px`, ai: tall ? 'flex-start' : 'center', fs: tall ? '14px' : '12px', nm: lab ? nm : '', v: lab ? p1(now) : '', tip: `${nm} ${p1(now)}` }; }) }; }),
  };
  const v = { SP, T, BK: { val: full(data.shares) } };
  return (
              <section aria-label="Allocation" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "2px 10px", flexWrap: "wrap" }}>
                  <h2 style={{ margin: "0", fontSize: "22px", lineHeight: "28px", fontWeight: "600", letterSpacing: "-.01em" }}>Allocation</h2>
                  <span style={{ fontSize: "15px", lineHeight: "20px", color: v.T.mu }}>{v.BK.val}{" in shares, by the bets they make"}</span>
                </div>
                <div style={{ position: "relative", borderRadius: "28px", background: v.T.card, boxShadow: v.T.ring, padding: v.SP.pad, display: "flex", flexDirection: "column", gap: v.SP.gap }}>
                  <div style={{ position: v.SP.hp, top: "28px", right: "30px", display: "flex", flexDirection: "column", gap: "4px", textAlign: v.SP.ha }}>
                    <span style={{ fontSize: "14px", lineHeight: "20px", color: v.T.mu }}>Moving together</span>
                    <span style={{ fontSize: "18px", lineHeight: "24px", fontWeight: "600", letterSpacing: "-.01em", textWrap: "balance" }}>{v.SP.say}</span>
                    <span style={{ fontSize: "14px", lineHeight: "20px", color: v.T.mu, textWrap: "pretty" }}>{v.SP.sub}</span>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: v.SP.gc, gap: v.SP.cg, alignItems: "end", height: v.SP.h }}>
                    {(v.SP.C || []).map((c: any, _i: number) => <Fragment key={_i}>
                      <button type="button" aria-pressed={c.on} aria-label={c.al} onClick={c.go} style={{ all: "unset", cursor: "pointer", minWidth: "0", display: "flex", flexDirection: "column", gap: "10px", opacity: c.op, transition: "opacity .3s ease" }}>
                        <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                          {(c.B || []).map((b: any, _i: number) => <Fragment key={_i}>
                            <span title={b.tip} style={{ flex: "none", boxSizing: "border-box", height: b.h, borderRadius: b.r, background: c.bg, color: v.T.ink, padding: b.p, display: "flex", justifyContent: "space-between", alignItems: b.ai, gap: "6px", overflow: "hidden", fontSize: b.fs, lineHeight: "16px", fontWeight: "600", whiteSpace: "nowrap" }}>
                              <span style={{ minWidth: "0", overflow: "hidden", textOverflow: "ellipsis" }}>{b.nm}</span>
                              <span style={{ fontWeight: "500", opacity: ".82" }}>{b.v}</span>
                            </span>
                          </Fragment>)}
                        </span>
                        <span style={{ height: v.SP.lh, display: "flex", flexDirection: "column", gap: "1px", overflow: "hidden" }}>
                          <span style={{ fontSize: c.vf, lineHeight: "24px", fontWeight: "600", letterSpacing: "-.02em" }}>{c.v}</span>
                          <span style={{ fontSize: v.SP.tf, lineHeight: "17px", fontWeight: c.tw, color: c.tc, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={c.t}>{c.t}</span>
                          <span style={{ fontSize: "12px", lineHeight: "16px", color: v.T.mu }}>{c.was}</span>
                          <span style={{ fontSize: "12px", lineHeight: "16px", color: v.T.mu, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.also}</span>
                        </span>
                      </button>
                    </Fragment>)}
                  </div>
                  <span style={{ fontSize: "13px", lineHeight: "18px", color: v.T.mu }}>{v.SP.note}</span>
                </div>
              </section>
  );
}
