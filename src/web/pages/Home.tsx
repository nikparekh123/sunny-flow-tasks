// Home (handoff 2026-11-08-web, README 1; handoff 2026-11-24 §3): one main column. The right rail that held Yield and
// Theta is gone with them (handoff 2026-12-16 §8: the book is a collar now, no weekly calls; it held nothing else).
// The moment tabs pick which brief the page reads: the live one, or the last saved brief of another moment.
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccountMenu } from '../components/AccountMenu';
import Sections from '../home/Sections';
import Top from '../home/Top';
import { tabStates } from '../home/top/tabs';
import { TAB_OF, useBriefLog, useHome, usePrefetchFromHome, type J, type Tab } from '../lib/data';
import { useWeb } from '../lib/state';

export default function Home() {
  const { book } = useWeb();
  const home = useHome(book);
  const log = useBriefLog(book);
  const secRef = useRef<HTMLDivElement>(null);

  const payload = home.data?.payload;
  const curDoc = payload?.brief?.doc;
  const cur: Tab = TAB_OF[String(curDoc?.moment ?? '')] ?? 'pre';
  const [picked, setPicked] = useState<Tab | null>(null);
  // A new moment or another book opens on the live brief.
  useEffect(() => { setPicked(null); }, [cur, book]);

  // Once Home is up, read ahead what its clicks open: each name held on Positions, then its ticker page.
  const held = useMemo(() => ((payload?.brief?.names ?? []) as J[]).map((n) => String(n.t)).filter(Boolean), [payload]);
  usePrefetchFromHome(book, held, held.length > 0);

  if (!book || !payload) {
    return (
      <div aria-busy={home.isLoading || !book} style={{ display: 'flex', flexDirection: 'column' }}>
        <AccountMenu />
      </div>
    );
  }

  const tabs = tabStates(cur, curDoc, log.data, picked ?? cur, payload.calendar);
  const want = picked ?? cur;
  const tab: Tab = tabs.find((t) => t.k === want)?.enabled ? want : cur;
  const current = tab === cur;
  const doc = current ? curDoc : log.data?.[tab]?.doc ?? curDoc;

  return (
    <div style={{ display: 'flex', gap: 48, alignItems: 'flex-start' }}>
      <main style={{ flex: '1 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Top payload={payload} doc={doc} tab={tab} current={current} tabs={tabStates(cur, curDoc, log.data, tab, payload.calendar)}
          onTab={(t) => setPicked(t === cur ? null : t)} railSlot={null} sectionsRef={secRef} />
        <div ref={secRef} style={{ display: 'flex', flexDirection: 'column' }}>
          <Sections doc={doc} payload={payload} book={book} />
        </div>
      </main>
    </div>
  );
}
