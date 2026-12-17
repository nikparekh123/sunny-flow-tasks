// The Sundial tab, Dec 16 (handoff 2026-12-16): the collar page (sundial/Collar.tsx) on the sundial 'collar' reply, the
// only full-width page (WebLayout gives it .sw-full). It follows the account menu: Sunny = a, Nicolay = b, Together =
// both. Under 960 px it is the phone's layout. A name opens in its own row: there is no side panel and no Controls on
// this page (Sundial never sizes). Dec 9's To do and the book (sundial/Queue.tsx) is retired.
import { useEffect, useState } from 'react';
import { useCollar } from '../lib/data';
import { useWeb } from '../lib/state';
import { Collar } from '../sundial/Collar';

const NARROW_UNDER = 960;

export default function Sundial() {
  const { book, mask } = useWeb();
  const q = useCollar(book);
  const [narrow, setNarrow] = useState(() => window.innerWidth < NARROW_UNDER);
  useEffect(() => {
    const fit = () => setNarrow(window.innerWidth < NARROW_UNDER);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  return (
    <div aria-busy={!q.data}>
      {q.data?.names
        ? <Collar d={q.data} narrow={narrow} mask={mask} />
        : <div style={{ padding: narrow ? '92px 20px' : '112px max(48px, calc((100% - 1440px) / 2 + 48px))', background: 'var(--sc-page)', minHeight: '100vh' }}>
            <h1 style={{ margin: 0, fontSize: narrow ? 34 : 48, lineHeight: narrow ? '40px' : '52px', fontWeight: 700, letterSpacing: '-.03em' }}>Sundial</h1>
            <p style={{ margin: '12px 0 0', fontSize: 15, lineHeight: '20px', color: 'var(--grey)' }}>{q.isError ? 'Sundial is not answering. It tries again in a minute.' : 'Loading'}</p>
          </div>}
    </div>
  );
}
