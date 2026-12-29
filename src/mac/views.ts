// My views on the Mac is the web's page. What he sets there is saved by the page itself, to the same place as on the web, and told to the window
// at once, so the cards in Today follow before the save has even arrived. A save that fails goes back here and there.
import { useEffect, useRef } from 'react';
import { mine, setRange as range, setView as view, useViews } from '@/app/sundial/ViewsStore';
import { post } from './bridge';
export { mine, setFirst, useViews } from '@/app/sundial/ViewsStore';

/** What he touched. Everything else the window reads from the server itself. */
const hit = new Set<string>(), keep = new Set<string>();
export const setView: typeof view = (t, p) => { hit.add(t); view(t, p); };
export const setRange: typeof range = (v, lo, hi) => { keep.add(String(v)); range(v, lo, hi); };
export function useTell() {
  const D = useViews(), told = useRef<Record<string, string>>({});
  useEffect(() => {
    const say = (k: string, m: Record<string, unknown>) => { const j = JSON.stringify(m); if (told.current[k] !== j) { told.current[k] = j; post({ do: 'mine', ...m }); } };
    hit.forEach((t) => { const m = mine(D.set, t); say(t, { t, v: m.v, lo: m.lo, hi: m.hi }); });
    keep.forEach((k) => { const g = D.rg[k]; if (g) say(`r${k}`, { r: +k, lo: g[0], hi: g[1] }); });
  }, [D.set, D.rg]);
}
