// What he sold (Nik, 29 December 2026: "I really want to know what I have sold and how much it's gone up, how much it's gone up today"). One row a
// company, a press opens every call of it, a press on a column sorts by it. Gain: what he sold them for, less what they cost to buy back now.
// The list adds up to the totals over it. It only shows.
import { useMemo, useState, type ReactNode } from 'react';
import { strike, usd } from '../lib/fmt';
import { useCss } from '../ui/style';

/** One line of calls: strike, end, how many, sold for, worth now, and the day where it is known call by call. */
export type SoldCall = [number, string, number, number, number, number?];
export interface SoldCo { t: string; nm: string; px: number | null; mv: number | null; day: number; L: SoldCall[] }
const MU = '#8B8E95', INK = '#E4E5E8', I2 = '#AEB1B8', G = '#00ECA0', R = '#FF3D52';
const CSS = `.csc .mc-r{display:grid;width:100%;grid-template-columns:minmax(150px,1.5fr) minmax(56px,.5fr) minmax(80px,.7fr) minmax(80px,.7fr) minmax(70px,1.1fr) minmax(120px,.9fr) minmax(120px,.9fr) 14px;gap:0 20px;align-items:center;font-size:15px;line-height:21px}.csc .mc-r>*{min-width:0;white-space:nowrap}.mc-n{text-align:right}.csc .mc-s{font-size:13px;line-height:18px}
.csc .mc-h button{font-size:13px;line-height:18px;color:${MU};transition:color .15s}.csc .mc-h button:hover,.csc .mc-h button[aria-pressed=true]{color:${INK}}
.csc .mc-c{min-height:60px;border-top:1px solid rgba(255,255,255,.07)}.csc .mc-c:hover{background:linear-gradient(90deg,transparent,rgba(255,255,255,.03) 8%,rgba(255,255,255,.03) 92%,transparent)}
.mc-o{display:grid;grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows .3s cubic-bezier(.32,.72,0,1),visibility 0s .3s}.mc-o>div{overflow:hidden;min-height:0;opacity:0;transition:opacity .25s ease}.mc-o.on{grid-template-rows:1fr;visibility:visible;transition:grid-template-rows .3s cubic-bezier(.32,.72,0,1)}.mc-o.on>div{opacity:1}
.csc .mc-l{min-height:40px}.mc-l:last-child{margin-bottom:14px}.mc-v{display:block;transition:transform .3s cubic-bezier(.32,.72,0,1)}.mc-c[aria-expanded=true] .mc-v{transform:rotate(180deg)}
@media (max-width:1100px){.csc .mc-r{grid-template-columns:minmax(130px,1.4fr) 44px 64px 64px minmax(104px,1fr) minmax(104px,1fr) 14px;gap:0 14px}.mc-b{display:none!important}}@media (prefers-reduced-motion:reduce){.mc-o,.mc-o>div,.mc-v{transition:none}}`;
const tone = (v: number) => (Math.abs(v) < 0.5 ? MU : v < 0 ? R : G), pc = (v: number) => `${Math.abs(v) < 0.5 ? '' : v < 0 ? '\u2212' : '+'}${Math.round(Math.abs(v))}%`;
type By = 'nm' | 'n' | 'sold' | 'now' | 'gain' | 'day';
interface One { t: string; nm: string; px: number | null; mv: number | null; n: number; sold: number; now: number; gain: number; day: number; L: SoldCall[] }
const sum = (L: SoldCall[], i: 2 | 3 | 4) => L.reduce((a, x) => a + x[i], 0);
/** The bar: its length is what he sold them for against the biggest, the bright part is what is his already, red when they cost more now. */
const Bar = ({ sold, now, most }: { sold: number; now: number; most: number }) => <span className="mc-b" aria-hidden="true" style={{ display: 'block', height: 4 }}><i style={{ display: 'block', position: 'relative', height: 4, borderRadius: 2, width: `${Math.max(3, (sold / most) * 100).toFixed(1)}%`, background: 'rgba(255,255,255,.16)', overflow: 'hidden' }}><i style={{ position: 'absolute', left: 0, top: 0, height: 4, width: `${Math.min(100, (Math.abs(sold - now) / Math.max(1, sold)) * 100).toFixed(1)}%`, background: sold < now ? R : G }} /></i></span>;
const Two = ({ v, of, s }: { v: number | null; of: number; s?: boolean }) => <span className={`mc-n${s ? ' mc-s' : ''}`}>{v != null && <><span style={{ fontWeight: s ? 500 : 600, color: tone(v) }}>{usd(v, true)}</span><span className="mc-s" style={{ display: 'inline-block', minWidth: 38, marginLeft: 9, color: MU }}>{of > 0 ? pc((v / of) * 100) : ''}</span></>}</span>;

export function SoldList({ co, day, who }: { co: SoldCo[]; /** "Today", or the day of the last session */ day: string; who: string }) {
  useCss('mac-calls', CSS);
  const [s, setS] = useState<{ by: By; up: boolean }>({ by: 'gain', up: false }), [open, setOpen] = useState<Record<string, string[]>>({}), on = open[who] ?? [];
  const A: One[] = useMemo(() => co.map((c) => { const n = sum(c.L, 2), sold = sum(c.L, 3), now = sum(c.L, 4); return { ...c, n, sold, now, gain: sold - now }; }), [co]);
  // the order is made when he comes, sorts or picks another account, and kept while he looks: a new price never moves a row
  const order = useMemo(() => A.slice().sort((a, b) => (s.by === 'nm' ? a.nm.localeCompare(b.nm) : a[s.by] - b[s.by] || (s.up ? 1 : -1) * a.nm.localeCompare(b.nm)) * (s.up ? 1 : -1)).map((x) => x.t), [who, s, co.map((c) => c.t).sort().join()]); // eslint-disable-line react-hooks/exhaustive-deps
  const L = order.map((t) => A.find((x) => x.t === t)).filter((x): x is One => !!x), most = Math.max(1, ...A.map((x) => x.sold)), can = L.filter((x) => x.L.length).map((x) => x.t), all = can.length > 0 && can.every((t) => on.includes(t));
  const flip = (t: string) => setOpen((o) => { const w = o[who] ?? []; return { ...o, [who]: w.includes(t) ? w.filter((x) => x !== t) : [...w, t] }; });
  const C: ([By, string] | null)[] = [['nm', 'Company'], ['n', 'Calls'], ['sold', 'Sold for'], ['now', 'Worth now'], null, ['gain', 'Your gain'], ['day', day]], T = (f: 'n' | 'sold' | 'now' | 'gain' | 'day') => A.reduce((a, x) => a + x[f], 0), b6 = (x: ReactNode) => <span className="mc-n" style={{ fontWeight: 600 }}>{x}</span>;
  return <section aria-label="What you sold" style={{ marginTop: 48 }}>
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 20, marginBottom: 14 }}>
      <h3 style={{ margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.01em' }}>What you sold</h3>
      <button type="button" className="mc-s" style={{ color: MU }} onClick={() => setOpen((o) => ({ ...o, [who]: all ? [] : can }))}>{all ? 'Close all' : 'Show every call'}</button>
    </div>
    <div className="mc-r mc-h" style={{ height: 32 }}>
      {C.map((c, i) => (!c ? <span key="bar" className="mc-b" /> : <span key={c[0]} className={i ? 'mc-n' : undefined}><button type="button" aria-pressed={s.by === c[0]} onClick={() => setS((x) => ({ by: c[0], up: x.by === c[0] ? !x.up : c[0] === 'nm' }))}>{c[1]}{s.by === c[0] && <span aria-hidden="true" style={{ marginLeft: 4, fontSize: 9, lineHeight: '1px' }}>{s.up ? '\u25B2' : '\u25BC'}</span>}</button></span>))}<span />
    </div>
    {L.map((o) => { const op = on.includes(o.t), k = o.L.length > 0;
      return <div key={o.t}>
        <button type="button" className="mc-r mc-c" aria-expanded={k ? op : undefined} disabled={!k} onClick={() => flip(o.t)}>
          <span><span style={{ fontWeight: 600 }}>{o.nm}</span>{o.px != null && <span className="mc-s" style={{ marginLeft: 10, color: MU }}>{strike(o.px)}</span>}{o.mv != null && <span className="mc-s" style={{ marginLeft: 8, color: I2 }}><span style={{ fontSize: 10, color: o.mv < 0 ? R : G }}>{o.mv < 0 ? '\u25BC' : '\u25B2'}</span> {Math.abs(o.mv).toFixed(1)}%</span>}</span>
          <span className="mc-n">{k ? o.n : ''}</span><span className="mc-n">{k ? usd(o.sold) : ''}</span><span className="mc-n">{k ? usd(o.now) : ''}</span>
          {k ? <Bar sold={o.sold} now={o.now} most={most} /> : <span className="mc-b" />}<Two v={k ? o.gain : null} of={o.sold} /><Two v={o.day} of={o.now + o.day} />
          {k ? <svg className="mc-v" aria-hidden="true" width="12" height="8" viewBox="0 0 12 8"><path d="M1.500 1.500L6 6l4.500-4.500" fill="none" stroke={MU} strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" /></svg> : <span />}
        </button>
        <div className={`mc-o${op ? ' on' : ''}`}><div>{o.L.map((x, i) => { const far = o.px ? (x[0] / o.px - 1) * 100 : null;
          return <div key={i} className="mc-r mc-l"><span className="mc-s" style={{ paddingLeft: 16, color: MU }}><span style={{ color: INK, fontWeight: 500 }}>{strike(x[0])}</span><span style={{ marginLeft: 10 }}>{x[1]}</span>{far != null && <span style={{ marginLeft: 10, color: far < 5 ? '#FFF000' : MU }}>{far < 0 ? 'past it' : `${Math.round(far)}% above`}</span>}</span>
            <span className="mc-n mc-s" style={{ color: I2 }}>{x[2]}</span><span className="mc-n mc-s" style={{ color: I2 }}>{usd(x[3])}</span><span className="mc-n mc-s" style={{ color: I2 }}>{usd(x[4])}</span>
            <Bar sold={x[3]} now={x[4]} most={most} /><Two s v={x[3] - x[4]} of={x[3]} /><Two s v={x[5] ?? null} of={x[4] + (x[5] ?? 0)} /><span /></div>; })}</div></div>
      </div>; })}
    <div className="mc-r" style={{ minHeight: 60, borderTop: '1px solid rgba(255,255,255,.16)' }}><span style={{ fontWeight: 600 }}>All together</span>{b6(T('n'))}{b6(usd(T('sold')))}{b6(usd(T('now')))}<span className="mc-b" /><Two v={T('gain')} of={T('sold')} /><Two v={T('day')} of={T('now') + T('day')} /><span /></div>
  </section>;
}
