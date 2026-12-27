// Everything on Home under the six prices, in four chapters: the world, his book from above, inside it, and what is coming.
// The design file is "Home Blend". The numbers and sentences come ready from the server (supabase/functions/sunny-pages/blend.ts).
import { memo } from 'react';
import { usePage } from '../lib/data';
import type { Moment } from '../lib/days';
import { useApp, type Acct } from '../lib/state';
import { useCss } from '../ui/style';
import { Book } from './BlendBook';
import { Inside } from './BlendInside';
import Now from './BlendNow';
import { CSS, T, type Pack } from './BlendParts';
import { Coming, World } from './BlendWorld';

export default memo(function Blend({ acct, moment }: { acct: Acct; moment: Moment }) {
  useCss('blend', CSS);
  const { data: d, missing } = usePage<Pack>(acct, 'blend'), { hide } = useApp();
  if (!d) return missing ? null : <Shapes />;
  // the package holds the versions of the day that were true when it was made; in the seconds around a change it shows the last one
  const mo = (d.V?.[moment] ? moment : d.mo) as Moment, v = d.V?.[mo]; if (!v) return null;
  return (
    <div style={{ boxSizing: 'border-box', width: '100%', color: T.ink, fontVariantNumeric: 'tabular-nums' }}>
      <div style={{ boxSizing: 'border-box', maxWidth: 1440, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 136 }}>
        {v.NOW?.C.length > 0 && <Now n={v.NOW} hide={hide} />}
        <World d={d} v={v} mo={mo} />
        <Book d={d} v={v} mo={mo} hide={hide} />
        <Inside d={d} v={v} mo={mo} hide={hide} />
        <Coming d={d} v={v} mo={mo} />
      </div>
    </div>
  );
});

/** The very first time on a device, before anything is known: the shapes of the first cards. */
function Shapes() {
  const bar = (w: number | string, h: number) => <span style={{ display: 'block', width: w, maxWidth: '100%', height: h, borderRadius: 8, background: T.card }} />;
  return (
    <div aria-busy="true" aria-label="Loading" style={{ display: 'flex', flexDirection: 'column', gap: 48 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>{bar(170, 20)}{bar(720, 46)}{bar(480, 24)}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {bar(330, 26)}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 12 }}>{[0, 1, 2, 3].map((i) => <span key={i} style={{ height: 212, borderRadius: 28, background: T.card, boxShadow: T.ring }} />)}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{bar(130, 26)}<span style={{ height: 234, borderRadius: 28, background: T.card, boxShadow: T.ring }} /></div>
    </div>
  );
}
