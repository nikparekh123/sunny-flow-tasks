// The whole book in plain words (design: Book metrics).
import { Fragment } from 'react';
import { words } from '../lib/fmt';
import { useApp } from '../lib/state';
import type { Data, Pos } from './CardData';
import { mine, useViews } from './ViewsStore';

const T = { mu: '#8B8E95', ink: '#E4E5E8', card: '#1A1B1E', ring: 'inset 0 0 0 1px rgba(255,255,255,.06)', hair: 'rgba(255,255,255,.08)', trk: 'rgba(255,255,255,.12)' };
export function PanelMetrics({ data }: { data: Data }) {
  useApp(); const s = useViews(), bad = data.names.filter((q: Pos) => { const m = mine(s.set, q.t), w = m.v == null || !q.sh ? null : s.rg[String(m.v)]; return w ? q.d < (q.sh * w[0]) / 100 : q.bad; }).length, last = data.metrics.length - 1;
  const v = { T, BM: data.metrics.map((m, i) => ({ l: m[0], d: m[1], v: words(m[2]), w: i === last && bad ? `${bad} in danger` : '', bb: i === last || (i === last - 1 && last % 2) ? 'transparent' : T.hair })) };
  return (
              <section aria-label="Book metrics" style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: "10px", flexWrap: "wrap" }}>
                  <h2 style={{ margin: "0", fontSize: "22px", lineHeight: "28px", fontWeight: "600", letterSpacing: "-.01em" }}>Book metrics</h2>
                  <span style={{ fontSize: "15px", lineHeight: "20px", color: v.T.mu }}>The whole book, in plain words</span>
                </div>
                <div style={{ borderRadius: "24px", background: v.T.card, boxShadow: v.T.ring, padding: "8px 28px", display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", columnGap: "56px" }}>
                  {(v.BM || []).map((m: any, _i: number) => <Fragment key={_i}>
                    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "20px", padding: "14px 0", borderBottom: `1px solid ${m.bb}` }}>
                      <span style={{ minWidth: "0", display: "flex", flexDirection: "column", gap: "2px" }}>
                        <span style={{ fontSize: "15px", lineHeight: "20px", fontWeight: "600" }}>{m.l}</span>
                        <span style={{ fontSize: "13px", lineHeight: "18px", color: v.T.mu, textWrap: "pretty" }}>{m.d}</span>
                      </span>
                      <span style={{ flex: "none", maxWidth: "46%", textAlign: "right", fontSize: "15px", lineHeight: "20px", fontWeight: "600" }}>{m.v}{m.w && <span style={{ display: "block" }}>{m.w}</span>}</span>
                    </div>
                  </Fragment>)}
                </div>
              </section>
  );
}
