// Home: always every account this login sees. The value and its stories on the first screen, then the numbers, the market and the book sliding over it.
import { usePage } from '../lib/data';
import { every, useApp } from '../lib/state';
import { useMoment } from '../Shell';
import Banner from './Banner';
import Blend from './Blend';
import { SixNumbers, SixPrices } from './TopRow';

export default function Home() {
  const app = useApp(), { hide } = app, acct = every(app), { m, at } = useMoment(), { data: d } = usePage(acct, 'home'), { data: all } = usePage(acct, 'market'), { data: now } = usePage(acct, 'marketnow');
  return (
    <div style={{ maxWidth: 1440, margin: '0 auto', padding: '104px 48px 112px', boxSizing: 'border-box' }}>
      <main style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div data-stage="" style={{ marginTop: 8, marginBottom: 26, zIndex: 0, height: 'clamp(360px,calc(100vh - 236px),850px)' }}><Banner d={d} now={now} all={all} acct={acct} m={m} at={at} hide={hide} /></div>
        <SixNumbers d={d} acct={acct} />
        <SixPrices d={d} m={m} />
        <div style={{ position: 'relative', zIndex: 1, paddingTop: 40 }}><Blend acct={acct} moment={m} key={acct} /></div>
      </main>
    </div>
  );
}
