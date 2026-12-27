// Forecast, inside Sundial: the hedge and its check, the most he can lose, What if, and five past periods.
import { useApp, type Acct } from '../lib/state';
import { usePage } from '../lib/data';
import { md } from '../lib/days';
import { usd } from '../lib/fmt';
import { useCss } from '../ui/style';
import { C, FONT } from '../ui/tokens';
import { and, sp, type Pack } from './CalcModel';
import { HedgeCard, MostCard, RING } from './FcHedge';
import { Head, WhatIf } from './FcWhatIf';

export const CSS = `.cq-sl{-webkit-appearance:none;appearance:none;display:block;width:100%;height:30px;margin:0;padding:0;background:transparent;cursor:pointer}.cq-sl:focus,.cq-sl:focus-visible{outline:none!important}
.cq-sl::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(to right,var(--cq-fill) 0,var(--cq-fill) var(--cq-pct),var(--cq-trk) var(--cq-pct),var(--cq-trk) 100%)}
.cq-sl::-moz-range-track{height:6px;border-radius:3px;background:linear-gradient(to right,var(--cq-fill) 0,var(--cq-fill) var(--cq-pct),var(--cq-trk) var(--cq-pct),var(--cq-trk) 100%)}
.cq-sl::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:24px;height:24px;margin-top:-9px;border-radius:50%;border:none;background:var(--cq-th);box-shadow:0 1px 6px rgba(0,0,0,.35);transition:transform .15s ease}
.cq-sl::-moz-range-thumb{width:24px;height:24px;border-radius:50%;border:none;background:var(--cq-th);box-shadow:0 1px 6px rgba(0,0,0,.35)}
.cq-sl:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 4px rgba(127,127,127,.4)}.cq-sl:active::-webkit-slider-thumb{transform:scale(1.12)}
.cq-b,.cq-p{transition:height .42s cubic-bezier(.22,.9,.24,1)}.cq-c{transition:background-color .45s ease,box-shadow .3s ease,color .3s ease!important}
@keyframes cqIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}.cq-in{animation:cqIn .5s cubic-bezier(.22,.9,.24,1) both}
/* the whole search pill shows the focus, not a box inside it */.cq-find input:focus-visible{outline:none!important}.cq-find:focus-within{box-shadow:0 0 0 2px #E4E5E8}
/* the planner's plus and minus boxes; three cards in a narrow window leave them little room */.cq-n{container-type:inline-size;padding:10px 0}.cq-nl{padding:0 10px}.cq-nr{gap:4px;padding:0 10px}.cq-nv{font-size:18px}.cq-nw{font-size:14px}
@container (max-width:118px){.cq-nr{gap:2px;padding:0 5px}.cq-nv{font-size:16px}.cq-nw{font-size:12px}}
@media (prefers-reduced-motion:reduce){.cq-b,.cq-p,.cq-c{transition:none!important}.cq-in{animation:none}}`;
export const wrap = { boxSizing: 'border-box', width: '100%', color: C.ink, fontFamily: FONT, fontVariantNumeric: 'tabular-nums', WebkitFontSmoothing: 'antialiased' } as const;
export const inner = { boxSizing: 'border-box', maxWidth: 1440, margin: '0 auto', padding: '4px 48px 72px', display: 'flex', flexDirection: 'column', gap: 44 } as const;
/** The first time on a device: the shapes of the cards, nothing else. */
export const Shape = ({ h, r = 28 }: { h: number; r?: number }) => <div style={{ height: h, borderRadius: r, background: C.card, boxShadow: RING }} />;

export default function Forecast({ acct }: { acct: Acct }) {
  const { data: p } = usePage<Pack>(acct, 'forecast'), { hide } = useApp();
  useCss('forecast', CSS);
  return <div style={wrap} aria-busy={!p}><div style={inner}>
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>{p?.hedge ? <><HedgeCard p={p} hide={hide} /><MostCard p={p} hide={hide} /></> : <><Shape h={274} /><Shape h={71} r={20} /></>}</div>
    {p?.cs ? <><WhatIf p={p} acct={acct} hide={hide} /><Past p={p} /></> : <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}><Head t="What if" s="" /><Shape h={196} r={20} /><Shape h={82} r={22} /><Shape h={454} /></div>}
  </div></div>;
}

const when = (a: string, b: string) => `${md(a)}${a.slice(0, 4) === b.slice(0, 4) ? '' : `, ${a.slice(0, 4)}`} to ${md(b)}, ${b.slice(0, 4)}`;
function Past({ p }: { p: Pack }) {
  const y = p.young, who = y.length > 4 ? `${y.slice(0, 3).join(', ')} and ${y.length - 3} more` : and(y), row = (l: string, v: string, c: string) => <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span>{l}</span><span style={{ fontWeight: 600, color: c }}>{v}</span></span>;
  if (!p.past.length) return null;
  return <section aria-label="Past periods" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    <Head t="Past periods" s="Nice to know: today’s book replayed through five real stretches" />
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: 12 }}>
      {p.past.map((x) => <div key={x.t} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '20px 22px', borderRadius: 22, background: C.card, boxShadow: RING }}>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 18, lineHeight: '22px', fontWeight: 600 }}>{x.t}</span><span style={{ fontSize: 12, lineHeight: '16px', color: C.mute }}>{when(x.from, x.to)}</span></span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 14, lineHeight: '20px', color: C.mute, whiteSpace: 'nowrap' }}>{row('QQQ', sp(x.q, x.q % 1 && Math.abs(x.q) < 10 ? 1 : 0), x.q < 0 ? C.loss : C.gain)}{row('No hedge', usd(x.a, true), C.ink)}{x.b != null && row('With the hedge', usd(x.b, true), C.ink)}</span>
      </div>)}
    </div>
    <p style={{ margin: 0, fontSize: 13, lineHeight: '20px', color: C.mute }}>{y.length > 0 && `${who} ${y.length === 1 ? 'is' : 'are'} too new for ${p.past.length > 1 ? 'some of these dates' : 'these dates'}, so ${y.length === 1 ? 'it uses its' : 'they use their'} bet’s average. `}This page never places orders: you trade in IBKR.</p>
  </section>;
}
