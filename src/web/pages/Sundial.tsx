// The Sundial tab, Dec 9 (handoff 2026-12-09): To do and the book (sundial/Queue.tsx) on the board2 reply's `q`, the
// only full-width page (WebLayout gives it .sw-full). It follows the account menu: Sunny = a, Nicolay = b, Together =
// both. Under 960 px the rows stack and the book is a block a name. Controls open from a name's settings button in the
// book (that ticker), as a panel over a scrim; the page does not narrow beside it. The Dec 7 board (Board2.tsx) is
// retired (§10).
import { useCallback, useEffect, useState } from 'react';
import { boardAccount, useBoard2 } from '../lib/data';
import { useWeb } from '../lib/state';
import { Queue } from '../sundial/Queue';
import { Controls2 } from '../sundial/Controls2';

const NARROW_UNDER = 960;

export default function Sundial() {
  const { book, mask } = useWeb();
  const q = useBoard2(book);
  const account = boardAccount(book);
  const [narrow, setNarrow] = useState(() => window.innerWidth < NARROW_UNDER);
  useEffect(() => {
    const fit = () => setNarrow(window.innerWidth < NARROW_UNDER);
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const [ctl, setCtl] = useState<{ open: boolean; tk: string | null; n: number }>({ open: false, tk: null, n: 0 });
  const openCtl = useCallback((t: string | null) => setCtl((c) => ({ open: true, tk: t, n: c.n + 1 })), []);
  const closeCtl = useCallback(() => setCtl((c) => ({ ...c, open: false })), []);
  useEffect(() => setCtl((c) => ({ ...c, open: false })), [book]);

  return (
    <>
      <div aria-busy={!q.data}>
        {q.data?.q
          ? <Queue data={q.data} narrow={narrow} who={book === 'S' ? 'Sunny' : book === 'N' ? 'Nicolay' : 'Together'} account={account} onCtl={openCtl} mask={mask} />
          : <div style={{ padding: narrow ? '92px 20px' : '112px max(48px, calc((100% - 1440px) / 2 + 48px))', background: 'var(--sq-page)', minHeight: '100vh' }}>
              <h1 style={{ margin: 0, fontSize: narrow ? 34 : 48, lineHeight: narrow ? '40px' : '52px', fontWeight: 700, letterSpacing: '-.03em' }}>Sundial</h1>
              <p style={{ margin: '12px 0 0', fontSize: 15, lineHeight: '20px', color: 'var(--grey)' }}>{q.isError ? 'Sundial is not answering. It tries again in a minute.' : 'Loading'}</p>
            </div>}
      </div>
      <Controls2 open={ctl.open} tk={ctl.tk} nonce={ctl.n} board={q.data} account={account} onClose={closeCtl} />
    </>
  );
}
