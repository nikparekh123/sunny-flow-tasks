// The Sundial tab (handoff 2026-11-27 README §1-§2): Income is called Sundial; the tab is the five-column board
// (sundial/Board.tsx), web 207a, and under 960 px of content the phone layout (207c). The realized banner and the
// calendar left the tab (README §5). The board follows the account menu: Nicolay = Sundial's book (NVDA, SpaceX),
// Together = both books, Sunny = his names once Sundial covers them (empty until then; Nik 27 Nov: NVDA and SpaceX only).
// Controls (handoff 2026-12-01 §1.3): the sliders button after the chips opens the 380 px panel on the right; from a
// 1280 px window the page narrows beside it on the panel's own curve, so the board stays in full view.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useBoard } from '../lib/data';
import { useWeb } from '../lib/state';
import { Board } from '../sundial/Board';
import { ControlsPanel } from '../sundial/Controls';

const NARROW_UNDER = 960;
const PANEL = 380, NARROW_PAGE_FROM = 1280, CURVE = 'cubic-bezier(.32,.72,0,1)';

/** Every login sees the board; the server leaves the orders out of Nicolay's (29 Nov 2026: results only). */
export default function Sundial() {
  const { book, mask } = useWeb();
  const [tk, setTk] = useState('all');
  useEffect(() => setTk('all'), [book]);
  // One reply carries every chip's view (sundial build 2026-11-27.4), so a chip switches at once (Nik 27 Nov: slow).
  const q = useBoard(book, 'all');
  const view = q.data?.views?.[tk] ?? (tk === 'all' ? q.data : undefined);
  const box = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < NARROW_UNDER));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Controls: with All picked it opens the list, with a name picked that name's page
  const [ctl, setCtl] = useState<{ open: boolean; tk: string | null; n: number }>({ open: false, tk: null, n: 0 });
  const openCtl = useCallback(() => setCtl((c) => ({ open: true, tk: tk === 'all' ? null : tk, n: c.n + 1 })), [tk]);
  const closeCtl = useCallback(() => setCtl((c) => ({ ...c, open: false })), []);
  useEffect(() => setCtl((c) => ({ ...c, open: false })), [book]);
  // The room the page gives up: the panel's width (and a 24 px gap) less what already lies right of the page
  const [give, setGive] = useState(0);
  useEffect(() => {
    const fit = () => {
      const el = box.current;
      if (!el || window.innerWidth < NARROW_PAGE_FROM) { setGive(0); return; }
      const now = parseFloat(el.style.marginRight) || 0;
      const right = window.innerWidth - (el.getBoundingClientRect().right + now);
      setGive(Math.max(0, PANEL + 24 - right));
    };
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [ctl.open]);

  return (
    <>
      <div ref={box} aria-busy={!q.data} style={{ maxWidth: 1440, marginRight: ctl.open ? give : 0, transition: `margin-right .45s ${CURVE}` }}>
        <Board data={view ?? q.data} narrow={narrow} tk={tk} setTk={setTk} mask={mask} onCtl={openCtl} />
        {q.isError && !q.data && <p style={{ marginTop: 24, fontSize: 15, color: 'var(--grey)' }}>Sundial is not answering. It tries again in a minute.</p>}
      </div>
      <ControlsPanel open={ctl.open} tk={ctl.tk} nonce={ctl.n} onClose={closeCtl} />
    </>
  );
}
