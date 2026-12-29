// The three web tabs of Sundial. All of them stay in the page, so another tab is there at once and every one keeps its place.
import { memo, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { usePage, warm } from '@/app/lib/data';
import { useApp } from '@/app/lib/state';
import type { Data } from '@/app/sundial/CardData';
import Coverage from '@/app/sundial/Coverage';
import Forecast from '@/app/sundial/Forecast';
import Planner from '@/app/sundial/Planner';
import { pull, seed } from '@/app/sundial/ViewsStore';

const T = ['forecast', 'planner', 'coverage'] as const;
const F = memo(Forecast), P = memo(Planner), C = memo(Coverage);
export default function Tabs({ path, box }: { path: string; box: RefObject<HTMLDivElement> }) {
  const { acct, accts, uid } = useApp(), { data } = usePage<Data>(acct, 'sundial'), now = path.split('/')[2] ?? 'forecast', [seen, setSeen] = useState<string[]>([now]), tops = useRef<Record<string, number>>({}), was = useRef(now);
  if (!seen.includes(now)) setSeen([...seen, now]);
  // each tab goes back to where he left it
  if (was.current !== now) { tops.current[was.current] = box.current?.scrollTop ?? 0; }
  useLayoutEffect(() => { if (was.current === now) return; was.current = now; if (box.current) box.current.scrollTop = tops.current[now] ?? 0; }, [now, box]);
  const sown = useRef(false); if (data && !sown.current) { sown.current = true; seed(acct, data); }
  useLayoutEffect(() => { if (data) seed(acct, data); }, [acct, data]);
  useEffect(() => { const f = () => void pull(); f(); window.addEventListener('mac-on', f); return () => window.removeEventListener('mac-on', f); }, [uid]);   // his views may have been changed in the list beside it
  useEffect(() => { accts.forEach((a) => { if (a !== acct) { warm(a, 'sundial'); warm(a, 'forecast'); } }); }, [accts, acct]);
  // the other tabs are drawn once behind this one, one after the other, so the very first press finds its page there
  useEffect(() => { const id = T.map((t, i) => setTimeout(() => setSeen((x) => (x.includes(t) ? x : [...x, t])), 120 * (i + 1))); return () => id.forEach(clearTimeout); }, []);
  return <>{T.map((t) => seen.includes(t) && <div key={t} data-tab={t} hidden={t !== now} role="tabpanel" aria-label={t}>
    {t === 'forecast' ? <F acct={acct} /> : t === 'planner' ? <P acct={acct} /> : data ? <C acct={acct} data={data} /> : null}
  </div>)}</>;
}
