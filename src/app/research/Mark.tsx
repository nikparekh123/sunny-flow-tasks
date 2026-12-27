// One dot on a price line, with its price and name under it.
import { price, strike } from '../lib/fmt';
import type { along } from './parts';

/** A price is written in full, a strike without empty cents. */
export const show = (q: [string, number] | { l: string; v: number }) => { const [l, v] = Array.isArray(q) ? q : [q.l, q.v]; return /^(Now|Year|Lowest|Highest$)/.test(l) ? price(v) : strike(v); };
/** The same names in a narrow window, where the long ones would touch. */
const SHORT: Record<string, string> = { 'The report': 'Report', 'Your puts': 'Puts', 'Your put': 'Put' };
export function Mark({ r, whole }: { r: ReturnType<typeof along>[number]; whole?: boolean }) {
  return (
    <>
      <span style={{ position: 'absolute', left: r.x, top: 1, width: 12, height: 12, marginLeft: -6, borderRadius: '50%', background: r.c, zIndex: r.l === 'Now' ? 1 : undefined }} />
      <span style={{ position: 'absolute', left: r.lx, top: 26, transform: r.tf, display: 'flex', flexDirection: 'column', alignItems: r.al, whiteSpace: 'nowrap' }}>
        <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{whole ? strike(r.v < 20 ? Math.round(r.v * 100) / 100 : Math.round(r.v)) : show(r)}</span><span className="co-m">{whole && SHORT[r.l] ? <><span className="co-wide">{r.l}</span><span className="co-slim">{SHORT[r.l]}</span></> : r.l}</span>
      </span>
    </>
  );
}
