// Home: his account and its stories on the first screen, then the numbers, the market and the book sliding over it.
import { usePage } from '../lib/data';
import { useApp } from '../lib/state';
import { useMoment } from '../Shell';
import Banner from './Banner';
import Blend from './Blend';
import { AccountMenu, SixNumbers, SixPrices } from './TopRow';

export default function Home() {
  const { acct, hide } = useApp(), { m, at } = useMoment(), { data: d } = usePage(acct, 'home');
  return (
    <div style={{ maxWidth: 1440, margin: '0 auto', padding: '104px 48px 112px', boxSizing: 'border-box' }}>
      <main style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}><AccountMenu values={d?.accts ?? null} /></div>
        <div data-stage="" style={{ marginTop: 6, marginBottom: 22, zIndex: 0, height: 'clamp(360px,calc(100vh - 262px),820px)' }}><Banner d={d} acct={acct} m={m} at={at} hide={hide} /></div>
        <SixNumbers d={d} acct={acct} />
        <SixPrices d={d} m={m} />
        <div style={{ position: 'relative', zIndex: 1, paddingTop: 40 }}><Blend acct={acct} moment={m} key={acct} /></div>
      </main>
    </div>
  );
}
