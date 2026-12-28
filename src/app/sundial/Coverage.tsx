// The page Coverage: where shares are added on the way up, so every call he sold is covered before its strike. The sentence, the
// filters and the rows are drawn in CoverDraw.ts. It only shows, it never places an order.
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import { less } from '../lib/motion';
import { useApp, type Acct } from '../lib/state';
import { useCss } from '../ui/style';
import type { Data } from './CardData';
import { board, keyOf, still, type Pick, type Show, type Still } from './CoverDraw';
import { stepsOf } from './StepsDraw';
import { mine, useViews } from './ViewsStore';

const FIRST: Pick = { f: 'all', days: 10, open: '', cov: false };
/** How far ahead he looks stays while the site is open. */
let days = FIRST.days;
export default memo(function Coverage({ acct, data }: { acct: Acct; data: Data }) {
  useCss('coverage', '.cvb button:focus:not(:focus-visible){outline:none}.cvb button:focus-visible{outline:2px solid #E4E5E8!important;outline-offset:2px;border-radius:12px}');
  const s = useViews(), { hide } = useApp(), [st, setSt] = useState<Pick>(() => ({ ...FIRST, days })), el = useRef<HTMLDivElement>(null), go = useRef(''), back = useRef('');
  const A = useMemo(() => [...data.names].sort((a, b) => a.rk - b.rk).flatMap((n) => stepsOf(data.steps, n.t, n.nm, mine(s.set, n.t))), [data, s.set]), now = useRef(A); now.current = A;
  // the rows are put in order when he comes, when he picks something and when he returns. New prices change the numbers, never the order
  const [at, setAt] = useState<Still>(() => still(A)), sort = () => setAt(still(now.current)), ids = `${acct} ${data.sess} ${A.map((o) => keyOf(o) + o.state + o.miss + o.view).join()}`, was = useRef(ids);
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible') setAt(still(now.current)); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  const known = was.current === ids ? at : still(A); if (was.current !== ids) was.current = ids;
  useEffect(() => { sort(); }, [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setSt((x) => ({ ...FIRST, days: x.days })); }, [acct]);
  const h = useMemo(() => board(A, st, known), [A, st, known, hide]); // eslint-disable-line react-hooks/exhaustive-deps
  const tap = (e: MouseEvent) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-f],[data-d],[data-open],[data-cov],[data-go]'); if (!b || b.disabled) return; const d = b.dataset;
    back.current = d.f ? `[data-f="${d.f}"]` : d.d ? `[data-d="${d.d}"]` : d.open ? `[data-open="${d.open}"]` : ''; go.current = d.go ?? ''; if (d.d) days = +d.d; if (!d.open) sort();
    setSt((x) => (d.f ? { ...x, f: (x.f === d.f ? 'all' : d.f) as Show, open: '' } : d.d ? { ...x, days: +d.d } : d.go ? { ...x, f: 'all', open: d.go } : d.open ? { ...x, open: x.open === d.open ? '' : d.open } : { ...x, cov: true }));
  };
  // a name in the sentence opens its row and brings it under the top bar. The key he pressed keeps the focus
  useLayoutEffect(() => {
    const e = el.current; if (!e) return; const n = back.current ? e.querySelector<HTMLElement>(back.current) : null; if (n && document.activeElement !== n && (document.activeElement === document.body || !document.activeElement)) n.focus({ preventScroll: true }); back.current = '';
    if (!go.current) return; const r = e.querySelector<HTMLElement>(`[data-k="${CSS.escape(go.current)}"]`), sc = e.closest<HTMLElement>('[data-scroll]'); go.current = ''; if (!r || !sc) return;
    sc.scrollTo({ top: sc.scrollTop + r.getBoundingClientRect().top - Math.max(0, sc.getBoundingClientRect().top) - 110, behavior: less() ? 'auto' : 'smooth' }); r.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }, [h]);
  return <div ref={el} className="cvb" data-no-motion onClick={tap} style={{ boxSizing: 'border-box', maxWidth: 1440, margin: '0 auto', padding: '24px 48px 80px', color: '#E4E5E8', fontVariantNumeric: 'tabular-nums' }} dangerouslySetInnerHTML={{ __html: h }} />;
});
