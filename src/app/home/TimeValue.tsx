// Calls sold: the panel behind Time value. What the calls open now were sold for, what they are worth, the last day, and
// how each end date closes. The sheet it slides up in belongs to the Shell; the chart is TvChart.ts.
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { usd } from '../lib/fmt';
import { usePage } from '../lib/data';
import { useApp, type Acct } from '../lib/state';
import { useCss } from '../ui/style';
import { SoldList, type SoldCo } from './SoldList';
import { ny } from '../lib/days';
import { mostOf } from './most';
import { mountTv, type TvBox, type TvData, type TvFeed } from './TvChart';

const CSS = `
.csc,.csc *{box-sizing:border-box}.csc button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.csc button:focus-visible{outline:2px solid #E4E5E8;outline-offset:2px;border-radius:12px}
.csc{scrollbar-width:none;color:#E4E5E8;font-family:'Inter',system-ui,-apple-system,sans-serif;font-size:16px;line-height:22px;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}.csc::-webkit-scrollbar{display:none}
.csc-x{display:grid;transition:grid-template-rows .32s cubic-bezier(.32,.72,0,1),opacity .25s,visibility .32s}.csc-x>div{min-height:0;overflow:hidden}
.csc .csc-r{display:grid;grid-template-columns:minmax(0,1fr) auto 12px;column-gap:14px;align-items:center;width:100%;height:76px}.csc-r>span{display:flex;flex-direction:column;gap:1px}.csc-r svg{display:block;transition:transform .28s cubic-bezier(.32,.72,0,1)}
.csc-b{font-size:17px;line-height:24px;font-weight:500}.csc-m{font-size:15px;line-height:20px;color:#8B8E95}
.csc-c{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 12px;align-items:center;height:48px;padding-right:26px;font-size:17px;line-height:24px;font-weight:500}.csc-c .csc-m{font-weight:400}.csc-g{border-top:1px solid rgba(255,255,255,.08)}
.csc-h{padding-right:26px;display:flex;justify-content:space-between}
.csc-w{background:#1A1B1E}.csc-w .csc-2{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:0 88px;align-items:start}.csc-w .csc-2>div:first-child{position:sticky;top:72px}.csc-w .csc-2>div+div>.csc-g:first-child{margin-top:0!important;border-top-color:transparent}@media (max-width:900px){.csc-w .csc-2{grid-template-columns:minmax(0,1fr)}}
.csc-s{position:absolute;left:4px;top:4px;bottom:4px;width:80px;border-radius:999px;background:#E4E5E8;transition:transform .38s cubic-bezier(.32,.72,0,1)}.csc .csc-t{position:relative;width:80px;height:28px;border-radius:999px;font-size:14px;line-height:28px;font-weight:500;text-align:center;transition:color .25s}.csc .csc-t:focus-visible{border-radius:999px}
@media (prefers-reduced-motion:reduce){.csc-x,.csc-r svg,.csc-s,.csc .csc-t{transition:none}}
`;
interface Row { n: string; v: number; s?: string; k?: string }
interface Data extends TvData { none?: true; day: { l: string; v: number; r: Row[] }; ends: { l: string; m: number; v: number; tv: number; s: string; r: Row[]; /** companies with more calls than shares and close to a strike, and why */ look?: { t: string[]; w: string[] } }[]; puts: { paid: number; worth: number } | null; /** every company he sold calls on, with its calls */ co?: SoldCo[] }
const col = (v: number) => (v < 0 ? '#FF3D52' : '#00ECA0');   // the one place the design lets a whole number be bright

const Dot = () => <span aria-hidden="true" style={{ display: 'inline-block', width: 8, height: 8, marginLeft: 8, borderRadius: '50%', background: '#FFF000', verticalAlign: 'middle', flex: 'none' }} />;
/** Two names fit the row, more are counted. The same words as on the Mac and the phone. */
const under = (x: Data['ends'][number]) => { const L = x.look?.t ?? []; return L.length ? `${x.s.split(',')[0]}, ${L.length > 2 ? `${L.length} need` : `${L.join(' and ')} ${L.length === 1 ? 'needs' : 'need'}`} a look` : x.s; };
/** One line that opens, with what is inside it. */
function Fold({ t, s, v, c, dot, on, go, children }: { t: string; s: string; v: string; c?: string; dot?: boolean; on: boolean; go: () => void; children: ReactNode }) {
  return <>
    <button type="button" onClick={go} aria-expanded={on} className="csc-r">
      <span><span className="csc-b">{t}{dot && <Dot />}</span><span className="csc-m">{s}</span></span>
      <span style={{ color: c }} className="csc-b">{v}</span>
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" style={{ transform: on ? 'rotate(180deg)' : 'none' }}><path d="M2.500 4.500 6 8l3.500-3.500" fill="none" stroke="#8B8E95" strokeWidth="1.600" strokeLinecap="round" strokeLinejoin="round" /></svg>
    </button>
    <div style={{ gridTemplateRows: on ? '1fr' : '0fr', opacity: on ? 1 : 0, visibility: on ? 'visible' : 'hidden' }} className="csc-x"><div>{children}</div></div>
  </>;
}
const Line = ({ r, sub, v, c, dot }: { r: Row; sub?: string; v: string; c?: string; dot?: boolean }) => <span className="csc-c">
  <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, minWidth: 0 }}><span style={{ whiteSpace: 'nowrap' }}>{r.n}{dot && <Dot />}</span><span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} className="csc-m">{sub}</span></span>
  <span style={{ fontWeight: 500, color: c }}>{v}</span>
</span>;

/** So far or Ahead, under the chart. It stays where he puts it; the left and right keys work on it. */
function Way({ v, set }: { v: number; set: (v: number) => void }) {
  const key = (e: KeyboardEvent<HTMLDivElement>) => { if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return; e.preventDefault(); const n = e.key === 'ArrowRight' ? 1 : 0; set(n); e.currentTarget.querySelectorAll('button')[n]?.focus(); };
  return <div role="tablist" aria-label="Calls sold" onKeyDown={key} style={{ position: 'relative', display: 'flex', width: 'fit-content', margin: '26px auto 24px', padding: 4, borderRadius: 999, background: '#2A2B2E' }}>
    <span aria-hidden="true" className="csc-s" style={{ transform: `translateX(${v * 80}px)` }} />
    {['So far', 'Ahead'].map((n, i) => <button key={n} type="button" role="tab" aria-selected={v === i} tabIndex={v === i ? 0 : -1} onClick={() => set(i)} className="csc-t" style={{ color: v === i ? '#101113' : '#AEB1B8' }}>{n}</button>)}
  </div>;
}

export default function TimeValue({ acct, onClose }: { acct: Acct; onClose: () => void }) {
  useCss('csc', CSS);
  const { hide } = useApp(), { data } = usePage(acct, 'timevalue'), d = data as Data | null | undefined, [t, setT] = useState(false), [e, setE] = useState<number | null>(null), [v, setV] = useState(0);
  const el = useRef<HTMLDivElement>(null), ch = useRef<TvBox | null>(null), feed = useRef<TvFeed | null>(null), ok = !!d && !d.none && !!d.ls?.length;
  const F = ok ? d!.ahead : undefined, view = F ? v : 0, way = (n: number) => { setV(n); if (!n) setE(null); };
  feed.current = ok ? { view, mark: e, data: d!, key: acct } : null;
  useEffect(() => { if (!ok) return; const b = (ch.current = mountTv(el.current!, () => feed.current!)); return () => { ch.current = null; b.stop(); }; }, [ok]);
  useEffect(() => { ch.current?.redraw(); }, [d, e, view, hide, acct]);
  // a call sold that got dearer costs him, one that got cheaper helps him
  const up = d?.day?.r.filter((r) => r.v < 0) ?? [], dn = d?.day?.r.filter((r) => r.v > 0) ?? [], sum = (R: Row[]) => R.reduce((a, r) => a + r.v, 0);
  const then = d?.day?.l === 'Today' ? 'today' : `on ${d?.day?.l}`;
  const most = F && mostOf(F.M, F.last, ny()), say = ok ? `You sold calls for ${usd(d!.sold)}. They are worth ${usd(d!.worth)} now${d!.sold > d!.worth ? `, so ${usd(d!.sold - d!.worth)} is yours` : ''}. The rest is time value, gone by ${d!.ends[d!.ends.length - 1]?.l} if each stock stays under its strike.${F ? ` ${usd(F.M[0])} of it becomes yours in the next month, if the stocks stay here.${most ? ` Three quarters of it by ${most.by}.` : ''}` : ''}` : '';
  return (
    <div data-no-motion="" className="csc csc-w" style={{ position: 'relative', width: '100%', height: '100%', overflowY: 'auto', padding: '0 max(48px,calc(50% - 720px)) 40px' }}>
      <div style={{ position: 'sticky', top: 0, zIndex: 2, padding: '28px 0 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#1A1B1E' }}>
        <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: 10, width: 40, height: 4, marginLeft: -20, borderRadius: 2, background: 'rgba(255,255,255,.18)' }} />
        <span style={{ fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em' }}>Calls sold</span>
        <button type="button" onClick={onClose} aria-label="Close" style={{ width: 36, height: 36, borderRadius: '50%', background: '#25262A', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" style={{ display: 'block' }}><path d="M2 2l10 10M12 2L2 12" fill="none" stroke="#E4E5E8" strokeWidth="1.800" strokeLinecap="round" /></svg></button>
      </div>
      <div className="csc-2">
        <div>
          {d?.none ? <p style={{ margin: '12px 0 0', color: '#AEB1B8' }}>No calls sold right now.</p> : <>
            <div ref={el} role="img" aria-label={say} style={{ marginTop: 12, position: 'relative', width: '100%', height: 448 }} />
            {F ? <Way v={v} set={way} /> : <div style={{ height: 14 }} />}
            <p style={{ margin: 0, fontSize: 15, lineHeight: '21px', color: '#AEB1B8', textWrap: 'balance' } as object}>All of it becomes yours if each stock stays under its strike.{F?.miss ? ` ${F.miss} ${F.miss === 1 ? 'call has' : 'calls have'} no price now and ${F.miss === 1 ? 'is' : 'are'} left out of Ahead.` : ''}</p>
          </>}
        </div>
        {d && <div>
          {ok && <>
            <div style={{ marginTop: 22 }} className="csc-g">
              <Fold t={d.day.l} s={[dn.length ? `${dn.length} made money` : '', up.length ? (dn.length ? `${up.length} lost` : `${up.length} lost money`) : ''].filter(Boolean).join(', ') || 'No change'} v={usd(d.day.v, true)} c={d.day.v ? col(d.day.v) : undefined} on={t} go={() => setT(!t)}>
                <div style={{ paddingBottom: 16 }}>
                  {up.length > 0 && <span className="csc-m csc-h"><span>Lost {then}</span><span>{usd(sum(up), true)}</span></span>}
                  {up.map((r) => <Line key={r.n} r={r} sub={r.s} v={usd(r.v, true)} c={col(r.v)} />)}
                  {dn.length > 0 && <span style={{ marginTop: up.length ? 16 : 0 }} className="csc-m csc-h"><span>Made money {then}</span><span>{usd(sum(dn), true)}</span></span>}
                  {dn.map((r) => <Line key={r.n} r={r} sub={r.s} v={usd(r.v, true)} c={col(r.v)} />)}
                </div>
              </Fold>
            </div>
            <h3 style={{ margin: '26px 0 10px', fontSize: 15, lineHeight: '20px', fontWeight: 500, color: '#8B8E95' }}>When they end</h3>
            {d.ends.map((x, i) => <div key={x.l} className="csc-g"><Fold t={x.l} s={under(x)} dot={!!x.look?.t.length} v={usd(x.v)} on={e === i} go={() => { setE(e === i ? null : i); setV(1); }}><div style={{ paddingBottom: x.look ? 16 : 12 }}>{x.r.map((r) => <Line key={r.n} r={r} sub={r.k} v={usd(r.v)} dot={x.look?.t.includes(r.n)} />)}{x.look?.w.map((w) => <p key={w} style={{ margin: 0, padding: '8px 26px 0 0', fontSize: 15, lineHeight: '21px', color: '#8B8E95' }}>{w}</p>)}</div></Fold></div>)}
          </>}
          {d.puts && <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', height: 56, paddingRight: 26, fontSize: 17, lineHeight: '24px' }} className="csc-g"><span style={{ whiteSpace: 'nowrap' }} className="csc-m">Puts you bought for {usd(d.puts.paid)}</span><span style={{ fontWeight: 500 }}>{usd(d.puts.worth)} now</span></div>}
        </div>}
      </div>
      {ok && !!d!.co?.length && <SoldList co={d!.co} day={d!.day.l} who={acct} />}
    </div>
  );
}
