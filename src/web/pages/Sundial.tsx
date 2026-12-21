// The Sundial tab, Dec 16 (handoff 2026-12-16): the collar page (sundial/Collar.tsx) on the sundial 'collar' reply, the
// only full-width page (WebLayout gives it .sw-full). It follows the account menu: Sunny = a, Nicolay = b, Together =
// both. Under 960 px it is the phone's layout. A name opens in its own row: there is no side panel and no Controls on
// this page (Sundial never sizes). Dec 9's To do and the book (sundial/Queue.tsx) is retired.
import { useEffect, useState } from 'react';
import { useCollar, useForecast } from '../lib/data';
import { useWeb } from '../lib/state';
import { Collar } from '../sundial/Collar';

const NARROW_UNDER = 960;

export default function Sundial() {
  const { book, mask } = useWeb();
  const q = useCollar(book);
  const fq = useForecast(book), fh = fq.data?.hedge ? { ...fq.data.hedge, day: fq.data.day } : null;
  const [narrow, setNarrow] = useState(() => window.innerWidth < NARROW_UNDER);
  useEffect(() => {
    const fit = () => setNarrow(window.innerWidth < NARROW_UNDER);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  return (
    <div aria-busy={!q.data}>
      {q.data?.names
        ? <Collar d={q.data} narrow={narrow} mask={mask} embed hedge={fh} />
        : <p style={{ margin: 0, padding: narrow ? '0 16px' : '0 max(48px, calc((100% - 1440px) / 2 + 48px))', fontSize: 15, lineHeight: '20px', color: 'var(--grey)' }}>{q.isError ? 'Sundial is not answering. It tries again in a minute.' : 'Loading'}</p>}
    </div>
  );
}
