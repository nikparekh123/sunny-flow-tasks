// The Sundial tab, Dec 7 (handoff 2026-12-07 §2.1, §3, §5): the two-band board (sundial/Board2.tsx) on the board2
// reply, the only full-width page (WebLayout gives it .sw-full). The board follows the account menu: Sunny = a,
// Nicolay = b, Together = both. Under 960 px the bottom band is one column. Controls open from a name card's sliders
// button (that ticker) or the All card's (the list), as a panel over a scrim; the page does not narrow beside it.
import { useCallback, useEffect, useState } from 'react';
import { boardAccount, useBoard2 } from '../lib/data';
import { useWeb } from '../lib/state';
import { Board2 } from '../sundial/Board2';
import { Controls2 } from '../sundial/Controls2';

const NARROW_UNDER = 960;

export default function Sundial() {
  const { book, mask } = useWeb();
  const [tk, setTk] = useState('all');
  useEffect(() => setTk('all'), [book]);
  const q = useBoard2(book);
  const account = boardAccount(book);
  const [narrow, setNarrow] = useState(() => window.innerWidth < NARROW_UNDER);
  useEffect(() => {
    const fit = () => setNarrow(window.innerWidth < NARROW_UNDER);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  // a picked name that left the account goes back to All
  useEffect(() => {
    if (tk !== 'all' && q.data && !(q.data.names ?? []).some((n: { k: string }) => n.k === tk)) setTk('all');
  }, [q.data, tk]);

  const [ctl, setCtl] = useState<{ open: boolean; tk: string | null; n: number }>({ open: false, tk: null, n: 0 });
  const openCtl = useCallback((t: string | null) => setCtl((c) => ({ open: true, tk: t, n: c.n + 1 })), []);
  const closeCtl = useCallback(() => setCtl((c) => ({ ...c, open: false })), []);
  useEffect(() => setCtl((c) => ({ ...c, open: false })), [book]);

  return (
    <>
      <div aria-busy={!q.data}>
        {q.data
          ? <Board2 data={q.data} at={q.dataUpdatedAt} narrow={narrow} tk={tk} setTk={setTk} mask={mask} onCtl={openCtl} />
          : <div style={{ padding: narrow ? '92px 20px' : '128px max(48px, calc((100% - 1440px) / 2 + 48px))', background: 'var(--s2-band-a)', minHeight: 320 }}>
              <h1 style={{ margin: 0, fontSize: narrow ? 34 : 48, lineHeight: narrow ? '40px' : '52px', fontWeight: 700, letterSpacing: '-.03em' }}>Sundial</h1>
              <p style={{ margin: '12px 0 0', fontSize: 15, lineHeight: '20px', color: 'var(--grey)' }}>{q.isError ? 'Sundial is not answering. It tries again in a minute.' : 'Loading'}</p>
            </div>}
      </div>
      <Controls2 open={ctl.open} tk={ctl.tk} nonce={ctl.n} board={q.data} account={account} onClose={closeCtl} />
    </>
  );
}
