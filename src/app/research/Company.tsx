// One company: the big chart, his position, and the price. When its report is in, the parts between fill themselves.
import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePage } from '../lib/data';
import { price, usd, words } from '../lib/fmt';
import { useApp } from '../lib/state';
import { useCss } from '../ui/style';
import type { BState, BStory } from './banner';
import { CompanyBanner, dayWords } from './CompanyBanner';
import { Mark, show } from './Mark';
import { ReportParts } from './Report';
import { G, INK, MU, R, along, type Pos, type Rep } from './parts';

const CO_CSS = `.co *{box-sizing:border-box}.co button{all:unset;box-sizing:border-box;cursor:pointer}.co button:focus-visible{outline:2px solid #E4E5E8;outline-offset:2px;border-radius:12px}.app .co .co-bn:active{scale:none}
.co-slim{display:none}@media (max-width:1360px){.co .co-rg{font-size:30px}.co-wide{display:none}.co-slim{display:inline}}.co-g{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.co-c{display:flex;flex-direction:column;gap:12px;padding:22px 24px 20px;border-radius:28px;background:#1A1B1E;min-width:0}.co-2{grid-column:span 2}.co-4{grid-column:span 4}
.co-h{margin:0;font-size:24px;line-height:30px;font-weight:700;letter-spacing:-.02em}.co-n{font-size:40px;line-height:44px;font-weight:600;letter-spacing:-.03em;white-space:nowrap}.co-m{font-size:13px;line-height:18px;color:#8B8E95}.co-l{font-size:15px;line-height:20px;font-weight:600}.co-s{display:flex;flex-direction:column;gap:14px}
.co-rows{display:flex;flex-direction:column}.co-rows>*+*{border-top:1px solid rgba(255,255,255,.07)}.co-r{display:flex;align-items:center;gap:12px;min-height:48px;font-size:15px;line-height:20px}`;
const FRAME = { boxSizing: 'border-box', maxWidth: 1440, margin: '0 auto', padding: '78px 48px 184px', color: INK, fontVariantNumeric: 'tabular-nums' } as const;
interface Data { t: string; n: string; bet: string; held: boolean; price: number; move: number; when: string; you: [string, number[]] | null; st: BStory[]; pos: Pos[] | null; sits: [string, number][]; side: { t: string; v: string; s: string; none?: 1 } | null; rep: Rep | null; /** its fair value when that comes from its cash */ cash?: [number, number] | null; put: number | null }

export default function Company() {
  const { t = '' } = useParams(), T = decodeURIComponent(t).toUpperCase(), app = useApp(), nav = useNavigate();
  const { data: now, missing } = usePage<Data>(app.acct, `company:${T}`), kept = useRef<Data | null>(null);
  useCss('company', CO_CSS);
  // moving to another account keeps the page standing until the other one is there
  if (now) kept.current = now; else if (kept.current && kept.current.t !== T) kept.current = null;
  const d = now ?? (missing ? null : kept.current);
  const back = () => nav('/research', { state: { back: true } });
  const s = useMemo<BState | null>(() => {
    if (!d?.you) return null;
    const st = d.st.map((x) => ({ ...x, w: words(x.w) }));
    return { id: `${app.acct}/${d.t}/${st.map((x) => x.k).join()}`, value: price(d.price), today: dayWords(d.move, d.when), you: d.you, st };
  }, [d, app.hide, app.acct]);
  useEffect(() => { const w = document.title; if (d) document.title = `${d.n} · Sunny`; return () => { document.title = w; }; }, [d?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={FRAME}><div className="co" data-screen-label="Company">
      <div style={{ position: 'relative', zIndex: 2, display: 'flex', alignItems: 'center', gap: 12, height: 44 }}>
        <button type="button" aria-label="Back to Research" onClick={back} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 44, height: 44, marginLeft: -14 }}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#AEB1B8" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        {d && <><h1 style={{ margin: '0 0 0 -8px', fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.02em' }}>{d.n}</h1><span style={{ fontSize: 15, lineHeight: '28px', color: MU }}>{d.bet}</span></>}
      </div>
      <div data-stage="" style={{ marginTop: 14, marginBottom: 22, zIndex: 0, height: 'clamp(360px,calc(100vh - 320px),820px)' }}>{s && <CompanyBanner key={T} s={s} name={d!.n} />}</div>
      <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 48 }} aria-busy={!d && !missing}>
        {d ? <Body d={d} hide={app.hide} /> : missing ? <span style={{ fontSize: 15, lineHeight: '22px', color: MU }}>We couldn’t find {T}. Check the spelling.</span>
          : <><section className="co-g" style={{ height: 66 }} aria-label="Your position" /><section className="co-s"><h2 className="co-h">The price</h2><div className="co-g"><div className="co-c co-2" style={{ height: 164 }} /><div className="co-c co-2" /></div></section></>}
      </div>
    </div></div>
  );
}
const Body = memo(function Body({ d, hide: _ }: { d: Data; hide: boolean }) {
  return (
    <>
      {d.pos && <section aria-label="Your position" className="co-g">
        {d.pos.map((p) => (
          <span key={p.l} style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, paddingLeft: 24 }}>
            <span className="co-m">{p.l}</span>
            <span style={{ fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-.015em', color: p.x ? (p.x > 0 ? G : R) : INK }}>{p.usd != null ? usd(p.usd, true) : p.v}</span>
            <span className="co-m">{p.s}</span>
          </span>
        ))}
      </section>}
      {d.rep ? <ReportParts r={d.rep} cash={d.cash ?? null} px={d.price} put={d.put} many={d.sits.some((q) => q[0] === 'Your puts')} id={d.t} /> : <ThePrice d={d} />}
    </>
  );
});
/** Where the price sits: his puts, what he paid, now, the first call he sold. The stretch from what he paid to now has a color. */
function ThePrice({ d }: { d: Data }) {
  const L = along(d.sits.map((q) => [q[0], q[1], q[0] === 'Now' ? INK : MU]), 17, 13), only = !d.side, from = L.find((r) => r.l === 'You paid' || r.l === 'Your calls'), nw = L.find((r) => r.l === 'Now')!;
  return (
    <section aria-label="The price" className="co-s">
      <h2 className="co-h">The price</h2>
      <div className="co-g">
        <div className={only ? 'co-c co-4' : 'co-c co-2'}>
          <span className="co-l">Where it sits</span>
          <div role="img" aria-label={d.sits.map((q) => `${q[0]} ${show(q)}`).join(', ')} style={{ position: 'relative', height: 66, margin: '22px 6px 0' }}>
            <span style={{ position: 'absolute', left: 0, right: 0, top: 6, height: 2, borderRadius: 1, background: 'rgba(255,255,255,.12)' }} />
            {from && <span style={{ position: 'absolute', left: `${Math.min(from.at, nw.at)}%`, width: `${Math.abs(nw.at - from.at)}%`, top: 6, height: 2, background: nw.at >= from.at ? G : R }} />}
            {L.map((r) => <Mark key={r.l} r={r} />)}
          </div>
        </div>
        {d.side && <div className="co-c co-2">
          <span className="co-l">{d.side.t}</span>
          <span style={{ fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: '-.025em', color: d.side.none ? '#AEB1B8' : undefined }}>{d.side.v}</span>
          <span style={{ maxWidth: 440, fontSize: 15, lineHeight: '22px', color: MU, textWrap: 'pretty' as never }}>{d.side.s}</span>
        </div>}
      </div>
    </section>
  );
}
