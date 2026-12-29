// Quiet movement, from the design's sunny-motion.js: what is on the screen when a page opens rises once, the first cards of a row one after
// the other. What he scrolls to is simply there: nothing fades because of a scroll (Nik, 29 December). Small lines draw from left to right.
// Off when the device asks for less motion.
import { useEffect, type RefObject } from 'react';
const E = 'cubic-bezier(.2,.7,.2,1)';
export const less = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export function useMotion(root: RefObject<HTMLElement>, dep: unknown) {
  useEffect(() => {
    const el = root.current;
    if (!el || less() || !window.IntersectionObserver) return;
    const seen = new WeakSet<Element>(), rows = new WeakSet<Element>();
    const io = new IntersectionObserver((L) => {
      const came: Element[] = [];
      L.forEach((x) => { if (!x.isIntersecting) return; io.unobserve(x.target); run(x.target as HTMLElement, came); });
      came.forEach((r) => rows.add(r));
    }, { threshold: 0 });
    function run(e: HTMLElement, came: Element[]) {
      if (e.tagName.toLowerCase() === 'svg') { e.animate([{ clipPath: 'inset(-12px 100% -12px -12px)' }, { clipPath: 'inset(-12px -12px -12px -12px)' }], { duration: 1300, delay: 160, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'backwards' }); return; }
      const p = e.parentElement; if (!p || (e.closest('[data-scroll]')?.scrollTop ?? 0) > 0) return;   // taken away just before it would rise, or he scrolled to it
      const row = p.classList.contains('hp-row'), i = row ? Math.min(6, [...p.children].indexOf(e)) : 0;
      if (row) { if (rows.has(p)) return; if (!came.includes(p)) came.push(p); }   // a card that arrives by swiping its row is simply there
      e.animate([{ opacity: 0, transform: `translateY(${row ? 14 : 20}px)` }, { opacity: 1, transform: 'none' }], { duration: row ? 520 : 640, delay: i * 70, easing: E, fill: 'backwards' });
    }
    const Q = 'section>div,.hp-row>div,svg[preserveAspectRatio="none"]';
    const put = (e: Element) => { if (seen.has(e) || e.closest('.pf-wipe,.hn-wipe,[data-no-motion]')) return; seen.add(e); io.observe(e); };
    const scan = (n: Node) => { if (n.nodeType !== 1) return; const e = n as Element; if (e.matches(Q)) put(e); e.querySelectorAll(Q).forEach(put); };
    const mo = new MutationObserver((M) => M.forEach((m) => m.addedNodes.forEach(scan)));
    mo.observe(el, { childList: true, subtree: true });
    scan(el);
    return () => { mo.disconnect(); io.disconnect(); };
  }, [root, dep]);
}
