// Allocation: what he has in shares, by the bets they make. Companies that move together stand in one column. The columns go
// by size, a bet or one company alike; after seven the small ones stand in one (Nik, 28 December). A press singles one out.
import { useLayoutEffect, useRef, useState } from 'react';
import { full, pct1 } from '../lib/fmt';
import { useApp } from '../lib/state';
import type { Data } from './CardData';

const T = { mu: '#8B8E95', ink: '#E4E5E8', card: '#1A1B1E', ring: 'inset 0 0 0 1px rgba(255,255,255,.06)' };
const p1 = (x: number) => pct1(x, false), GRAY = '74,77,83';
// the design's three quiet colors, and two of the same family for the days there are more bets
const HUE = ['61,60,66', '58,49,45', '47,55,51', '45,53,63', '60,56,44', '56,48,58', '50,58,58'];
interface Bucket { k: string; t: string; now: number; /** its share when bought: only a bet has one */ was?: number; hue: string; ms: [string, number][]; /** the small ones, drawn as one block */ rest?: true }
function buckets(data: Data, MOST: number): Bucket[] {
  const all = data.bets.flatMap((b): Bucket[] => (b.id === 'own' ? b.ms.map((m) => ({ k: `own:${m[0]}`, t: m[0], now: m[1], hue: GRAY, ms: [m] })) : [{ k: b.id, t: b.ms.length > 1 ? b.n ?? `Moves with ${b.ms[0][0]}` : b.ms[0][0], now: b.now, was: b.was, hue: HUE[(+b.id.slice(1) - 1) % HUE.length], ms: b.ms }])).sort((a, b) => b.now - a.now);
  const small = all.slice(MOST); if (small.length < 2) return all;
  const ms = small.flatMap((b) => b.ms).sort((a, b) => b[1] - a[1]);
  // the last one takes what rounding leaves over, so what stands on the card adds up to 100.0%
  const sum = small.reduce((a, b) => a + b.now, 0), left = 100 - all.slice(0, MOST).reduce((a, b) => a + Math.round(b.now * 10) / 10, 0);
  return [...all.slice(0, MOST), { k: 'rest', t: `${ms.length} more`, now: Math.abs(left - sum) < 0.5 ? left : sum, hue: GRAY, ms, rest: true }];
}
/** `small` is Planner's, while no company is picked there: lower, and with two columns less in a narrow window. */
export function PanelAllocation({ data, small }: { data: Data; small?: boolean }) {
  useApp(); const [sel, setSel] = useState<string | null>(null), me = useRef<HTMLElement>(null), [thin, setThin] = useState(false), H0 = small ? 330 : 396, cs = buckets(data, thin ? 5 : 7);
  useLayoutEffect(() => { const e = me.current; if (!e || !small || !window.ResizeObserver) return; const f = () => setThin(e.clientWidth < 760), o = new ResizeObserver(f); f(); o.observe(e); return () => o.disconnect(); }, [small, !cs.length]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!cs.length) return null;
  // the score stands over the last columns while they are low enough, else above them all
  const kk = H0 / Math.max(1, cs[0].now), room = !cs.some((c, i) => (i + 1) / cs.length > 0.68 && c.now * kk > H0 - (small ? 120 : 176));
  // his score of real bets, the same number as on Home and the Planner, and the session before
  const [cor, corWas] = data.corr, [n, was] = data.score ?? [null, null];
  const SP = {
    pad: small ? '24px 24px 22px' : '28px 30px 18px', gap: small ? '18px' : room ? '14px' : '24px', hp: room ? 'absolute' as const : 'static' as const, ha: room ? 'right' as const : 'left' as const,
    n: n?.toFixed(1) ?? '', was: was != null ? `was ${was.toFixed(1)} yesterday` : '', sub: cor != null ? `Correlation ${cor.toFixed(2)}${corWas != null ? `, was ${corWas.toFixed(2)}` : ''}.` : '',
    note: `${data.calls.length ? `${data.calls.length > 1 ? `${data.calls.slice(0, -1).join(', ')} and ${data.calls[data.calls.length - 1]}` : data.calls[0]} ${data.calls.length > 1 ? 'are' : 'is'} calls only, so ${data.calls.length > 1 ? 'they are' : 'it is'} not here. ` : ''}Click a bet to single it out.`,
    C: cs.map((c) => { const on = sel === c.k, list = c.ms.map((m) => `${m[0]} ${p1(m[1])}`).join(', '), also = c.rest ? c.ms.map((m) => m[0]) : c.ms.filter((m, i) => i && m[1] * kk - 2 < 15).map((m) => m[0]);
      return { k: c.k, al: `${c.t}, ${p1(c.now)}${c.ms.length > 1 ? `: ${list}` : ''}`, tip: c.ms.length > 1 ? `${c.t}: ${list}` : c.t, on, go: () => setSel(on ? null : c.k), op: sel && !on ? '.3' : '1', bg: `rgb(${c.hue})`, v: p1(c.now), t: c.t, was: c.was != null ? `was ${p1(c.was)} at buy` : '', also: also.length ? `also ${also.join(', ')}` : '',
        B: (c.rest ? [[c.t, c.now] as [string, number]] : c.ms).map(([nm, now]) => { const h = Math.max(3, now * kk - 2), lab = h >= 15, tall = h > 40; return { h: `${h.toFixed(1)}px`, r: small ? (tall ? '9px' : h > 12 ? '6px' : '2px') : tall ? '8px' : h > 12 ? '4px' : '2px', p: small ? `${tall ? '9px' : '0'} 8px` : `${tall ? '10px' : '0'} 12px`, ai: tall ? 'flex-start' : 'center', ac: tall ? 'flex-start' : 'center', wrap: h > 44 ? 'wrap' as const : 'nowrap' as const, fs: tall && !small ? '14px' : '12px', nm: lab ? nm : '', v: lab ? p1(now) : '', tip: c.rest ? list : `${nm} ${p1(now)}` }; }) }; }),
  };
  const v = { SP, T, BK: { val: full(data.shares) } };
  return (
              <section ref={me} aria-label="Allocation" style={{ display: "flex", flexDirection: "column", gap: small ? "14px" : "12px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "2px 10px", flexWrap: "wrap" }}>
                  <h2 style={{ margin: "0", fontSize: "22px", lineHeight: "28px", fontWeight: "600", letterSpacing: "-.01em" }}>Allocation</h2>
                  <span style={{ fontSize: "15px", lineHeight: "20px", color: v.T.mu }}>{v.BK.val}{" in shares, by the bets they make"}</span>
                </div>
                <div style={{ position: "relative", borderRadius: "28px", background: v.T.card, boxShadow: v.T.ring, padding: v.SP.pad, display: "flex", flexDirection: "column", gap: v.SP.gap }}>
                  <div style={{ position: v.SP.hp, top: small ? "22px" : "28px", right: small ? "24px" : "30px", display: "flex", flexDirection: "column", gap: small ? "0" : "4px", textAlign: v.SP.ha }}>
                    {v.SP.n && <>
                      <span style={{ fontSize: small ? "13px" : "14px", lineHeight: small ? "18px" : "20px", color: v.T.mu }}>Real bets, your score</span>
                      <span style={small ? { fontSize: "32px", lineHeight: "38px", fontWeight: "600", letterSpacing: "-.02em" } : { fontSize: "60px", lineHeight: "1.08", fontWeight: "600", letterSpacing: "-.035em" }}>{v.SP.n}</span>
                      {v.SP.was && <span style={{ fontSize: small ? "13px" : "14px", lineHeight: small ? "18px" : "20px", color: v.T.mu }}>{v.SP.was}</span>}
                    </>}
                    {v.SP.sub && <span style={{ fontSize: small ? "13px" : "14px", lineHeight: small ? "18px" : "20px", color: v.T.mu }}>{v.SP.sub}</span>}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: `repeat(${cs.length},minmax(0,1fr))`, gridTemplateRows: `${H0}px auto`, gap: small ? "12px 10px" : "10px 12px" }}>
                    {v.SP.C.map((c) => (
                      <button key={c.k} type="button" aria-pressed={c.on} aria-label={c.al} onClick={c.go} style={{ all: "unset", cursor: "pointer", minWidth: "0", gridRow: "span 2", display: "grid", gridTemplateRows: "subgrid", opacity: c.op, transition: "opacity .3s ease" }}>
                        <span style={{ alignSelf: "end", display: "flex", flexDirection: "column", gap: "2px", minWidth: "0", containerType: "inline-size" }}>
                          {c.B.map((b, i) => (
                            <span key={i} title={b.tip} className={b.wrap === 'wrap' ? 'al-b' : 'al-b al-1'} style={{ flex: "none", boxSizing: "border-box", height: b.h, borderRadius: b.r, background: c.bg, color: v.T.ink, padding: b.p, display: "flex", flexWrap: b.wrap, justifyContent: "space-between", alignItems: b.ai, alignContent: b.ac, gap: "0 6px", overflow: "hidden", fontSize: b.fs, lineHeight: "16px", fontWeight: small ? "500" : "600", whiteSpace: "nowrap" }}>
                              {/* what does not fit drops to a second line nobody sees: first the number, which stands under the column anyway, then the name. Never cut */}
                              {b.wrap === 'wrap' ? <><span style={{ minWidth: "0", maxWidth: "100%", height: "16px", overflow: "hidden", whiteSpace: "normal" }}>{"\u200B"}<span style={{ display: "inline-block", whiteSpace: "nowrap" }}>{b.nm}</span></span>
                                <span className="al-v" style={{ fontWeight: small ? "400" : "500", opacity: ".82" }}>{b.v}</span></>
                                : <span style={{ flex: "1", minWidth: "0", height: "16px", overflow: "hidden", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0 6px" }}><span style={{ flex: "none", maxWidth: "100%" }}>{b.nm}</span><span className="al-v" style={{ flex: "none", fontWeight: small ? "400" : "500", opacity: ".82" }}>{b.v}</span></span>}
                            </span>))}
                        </span>
                        <span style={{ minHeight: "76px", minWidth: "0", display: "flex", flexDirection: "column", gap: "1px" }}>
                          <span style={{ fontSize: small ? "17px" : "20px", lineHeight: "24px", fontWeight: "600", letterSpacing: small ? "-.01em" : "-.02em" }}>{c.v}</span>
                          <span style={{ fontSize: "13px", lineHeight: "17px", fontWeight: "500", color: v.T.ink }} title={c.tip}>{c.t}</span>
                          {c.was && <span style={{ fontSize: "12px", lineHeight: "16px", color: v.T.mu }}>{c.was}</span>}
                          {c.also && <span style={{ fontSize: "12px", lineHeight: "16px", color: v.T.mu, overflowWrap: "break-word", textWrap: "pretty" }}>{c.also}</span>}
                        </span>
                      </button>))}
                  </div>
                  <span style={{ fontSize: "13px", lineHeight: "18px", color: v.T.mu }}>{v.SP.note}</span>
                </div>
              </section>
  );
}
