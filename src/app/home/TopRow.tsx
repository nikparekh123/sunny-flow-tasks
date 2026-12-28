// Under the big chart: the six numbers, and the six prices for the part of the day.
import { usd } from '../lib/fmt';
import { warm } from '../lib/data';
import type { Moment } from '../lib/days';
import { set, type Acct } from '../lib/state';

const MUTE = 'rgb(139,142,149)', INK = 'rgb(228,229,232)', HAIR = '1px solid rgba(255,255,255,.08)';

const SIX = [['realized', 'Realized'], ['open', 'Unrealized'], ['tv', 'Time value ›'], ['margin', 'Margin'], ['interest', 'Interest'], ['fees', 'Fees']] as const;
export function SixNumbers({ d, acct }: { d: any; acct: Acct }) {
  const s = d?.stats;
  return (
    <div style={{ position: 'relative', zIndex: 1, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(172px,1fr))', gap: '16px 20px', padding: '18px 0', borderBottom: HAIR }}>
      {SIX.map(([k, l]) => {
        const x = s?.[k], under = !x ? '\u00A0' : x.S != null ? `Sunny ${usd(x.S)} · Nicolay ${usd(x.N)}` : x.all != null ? `${usd(x.all)} since ${s.since}` : '\u00A0';
        const inner = <><span style={{ fontSize: 12, color: MUTE, whiteSpace: 'nowrap' }}>{l}</span>{x ? <span style={{ fontSize: 20, lineHeight: '24px', fontWeight: 500, color: INK }}>{usd(x.v)}</span> : <Shape w={78} h={24} />}<span style={{ fontSize: 12, lineHeight: '16px', color: MUTE, whiteSpace: 'nowrap' }}>{under}</span></>;
        const css = { all: 'unset', display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 } as const;
        return k === 'tv' ? <button key={k} type="button" aria-label={`Time value ${x ? usd(x.v) : ''}, open Calls sold`} aria-haspopup="dialog" onPointerEnter={() => warm(acct, 'timevalue')} onClick={() => set({ tv: true })} style={{ ...css, cursor: 'pointer' }}>{inner}</button> : <div key={k} style={{ ...css, cursor: 'default' }}>{inner}</div>;
      })}
    </div>
  );
}
/** What stands in place of a number the very first time, before anything is saved on this device. */
const Shape = ({ w, h }: { w: number; h: number }) => <span aria-hidden="true" style={{ display: 'block', height: h }}><span style={{ display: 'block', width: w, height: h - 8, marginTop: 4, borderRadius: 6, background: 'rgba(255,255,255,.06)' }} /></span>;

const price = (v: number | null, k: string) => (v == null ? '' : k === 'rate' ? `${v.toFixed(2)}%` : v.toLocaleString('en-US', k === 'int' ? { maximumFractionDigits: 0 } : k === 'one' ? { minimumFractionDigits: 1, maximumFractionDigits: 1 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
export function SixPrices({ d, m }: { d: any; m: Moment }) {
  const x = d?.ix?.[m] ?? (m === 'open' ? d?.ix?.pre : d?.ix?.weekend), R: [string, number | null, number | null, string][] = x?.r ?? Array.from({ length: 6 }, () => ['\u00A0', null, null, '']);
  return (
    <div style={{ position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column', gap: 10, padding: '18px 0 20px', borderBottom: HAIR }}>
      <span style={{ fontSize: 13, fontWeight: 500, color: MUTE }}>{x?.l ?? '\u00A0'}</span>
      {x?.h && <span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 500, letterSpacing: '-.01em' }}>{x.h[0]}{x.h[1] && <>{' '}<span style={{ fontWeight: 400, color: 'rgba(242,242,242,0.72)' }}>{x.h[1]}</span></>}</span>}
      <div style={{ display: 'grid', fontVariantNumeric: 'tabular-nums', gridTemplateColumns: 'repeat(6,minmax(0,1fr))' }}>
        {R.map(([n, v, c, k], i) => {
          // only the three indexes are green or red: a rate, the VIX or the dollar going up is not good or bad
          const a = c == null ? '' : k === 'rate' ? Math.abs(c).toFixed(2) : Math.abs(c).toFixed(1), flat = !a || +a === 0, up = (c ?? 0) > 0;
          return (
            <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, paddingLeft: i ? 22 : 0, borderLeft: i ? HAIR : 'none' }}>
              <span style={{ fontSize: 12, fontWeight: 400, letterSpacing: '.04em', color: MUTE }}>{n}</span>
              {v == null && !x ? <Shape w={90} h={26} /> : <span style={{ fontSize: 20, lineHeight: '26px', fontWeight: 500 }}>{price(v, k)}</span>}
              <span style={{ fontSize: 13, fontWeight: 400, color: 'rgb(174,177,184)' }}>{flat ? '' : <><span aria-label={up ? 'up' : 'down'} style={{ color: i > 2 ? 'rgb(219,220,224)' : up ? '#00ECA0' : '#FF3D52' }}>{up ? '▲' : '▼'}</span>{' '}</>}{a ? `${a}${k === 'rate' ? ' points' : '%'}` : '\u00A0'}</span>
            </div>);
        })}
      </div>
    </div>
  );
}
