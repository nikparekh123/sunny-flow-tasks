// The big chart of a company's page.
import { memo, useEffect, useRef } from 'react';
import { pct } from '../lib/fmt';
import { mount, say, type Banner, type BState } from './banner';

/** It scrolls up with the page and goes under the line of the bar. Out of sight it rests. Returns what undoes it. */
function stage(box: HTMLElement, hold: (on: boolean) => void) {
  const h = box.closest<HTMLElement>('[data-stage]'), sc = box.closest<HTMLElement>('[data-scroll]'); if (!h || !sc) return () => {};
  const at = () => hold(sc.scrollTop > (h.offsetHeight || 1) + 140);
  sc.addEventListener('scroll', at, { passive: true }); at(); return () => sc.removeEventListener('scroll', at);
}
export const CompanyBanner = memo(function CompanyBanner({ s, name }: { s: BState; name: string }) {
  const box = useRef<HTMLDivElement>(null), at = useRef(s), b = useRef<Banner | null>(null);
  at.current = s;
  useEffect(() => {
    const e = box.current!, m = mount(e, () => at.current); b.current = m;
    if (import.meta.env.DEV) (e as any).banner = m;   // a check can jump to any moment
    const off = stage(e, m.hold);
    return () => { off(); m.stop(); b.current = null; };
  }, []);
  useEffect(() => { b.current?.wake(); }, [s]);
  return <button type="button" className="co-bn" onClick={() => b.current?.next()} title={s.st.length ? 'Click for the next one' : undefined} aria-label={`${name} ${s.value}, ${s.today}. ${say(s)}`} style={{ position: 'relative', display: 'block', width: '100%', height: '100%' }}><div ref={box} style={{ position: 'absolute', inset: 0 }} /></button>;
});
/** ▲ 2.3% today, ▼ 0.41% on Thursday. No arrow when it did not move. */
export const dayWords = (move: number, when: string) => `${move ? (move > 0 ? '▲ ' : '▼ ') : ''}${pct(Math.abs(move), false)} ${when === 'today' ? when : `on ${when}`}`;
