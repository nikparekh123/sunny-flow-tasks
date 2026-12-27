// The big chart of a company's page. It stays still and fades while the page slides over it, like the top of Home.
import { memo, useEffect, useRef } from 'react';
import { pct } from '../lib/fmt';
import { mount, say, type Banner, type BState } from './banner';

const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** The box is pinned where it stands; the page moves over it. Returns what undoes it. */
function stage(box: HTMLElement, hold: (on: boolean) => void) {
  const h = box.closest<HTMLElement>('[data-stage]'), sc = box.closest<HTMLElement>('[data-scroll]');
  if (!h || !sc) return () => {};
  const pin = () => { h.style.position = 'relative'; h.style.top = '0'; let t = 0; for (let e: HTMLElement | null = h; e && e !== sc; e = e.offsetParent as HTMLElement | null) t += e.offsetTop; h.style.position = 'sticky'; h.style.top = `${t}px`; };
  const paint = () => {
    const y = Math.max(0, sc.scrollTop), H = h.offsetHeight || 1, t = cl(y / (H * 0.86)), e = t * t * (3 - 2 * t), sh = y * 0.1, ed = H + 22 - y + sh, bl = Math.round(e * 10) / 2;
    box.style.opacity = (1 - e).toFixed(3); box.style.filter = bl ? `blur(${bl}px)` : 'none'; box.style.transform = `translateY(${(-sh).toFixed(1)}px)`;
    const m = y > 1 ? `linear-gradient(#000 ${(ed - 150).toFixed(0)}px,transparent ${(ed - 8).toFixed(0)}px)` : 'none';
    box.style.webkitMaskImage = m; box.style.maskImage = m; box.style.pointerEvents = e > 0.7 ? 'none' : 'auto'; hold(e > 0.97);
  };
  const rs = () => { pin(); paint(); };
  sc.addEventListener('scroll', paint, { passive: true }); window.addEventListener('resize', rs); rs();
  return () => { sc.removeEventListener('scroll', paint); window.removeEventListener('resize', rs); };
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
