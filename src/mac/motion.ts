// The web's quiet movement (src/app/lib/motion.ts) for a page that is as tall as its content: the window around it says which part he sees,
// so what he sees when it opens rises once, and what he scrolls to is simply there.
import { useEffect, type RefObject } from 'react';
import { less } from '@/app/lib/motion';
const E = 'cubic-bezier(.32,.72,0,1)', Q = 'section>div,.hp-row>div,svg[preserveAspectRatio="none"]';
let view: [number, number] = [0, 0]; const subs = new Set<() => void>();
export function seen(y: number, h: number) { view = [y, h]; subs.forEach((f) => f()); }
/** What moves without end (the light on the hedge, the turning words of Research) moves only while he can see it: not behind another page, and
    on Home not further down than he has scrolled. It goes on where it was. Everything that ends by itself is left alone. */
let on = false, home = false; const held = new WeakSet<Animation>();
const sees = (a: Animation) => { if (!home) return true; const b = (a.effect as KeyframeEffect | null)?.target?.getBoundingClientRect(); return !!b && b.bottom > view[0] && b.top < view[0] + view[1]; };
export const endless = () => document.getAnimations().filter((a) => a.effect?.getTiming().iterations === Infinity).forEach((a) => {
  const go = on && sees(a); if (go && held.has(a)) { held.delete(a); a.play(); } else if (!go && a.playState === 'running') { a.pause(); held.add(a); }
});
export function stand(b: boolean, h: boolean) { on = b; home = h; endless(); }
subs.add(endless); document.addEventListener('animationstart', endless, true);
export function useRise(root: RefObject<HTMLElement>, on: boolean) {
  useEffect(() => {
    const el = root.current; if (!el || !on || less()) return;
    const wait = new Set<HTMLElement>(), known = new WeakSet<Element>(), rows = new WeakSet<Element>(); let raf = 0;
    const look = () => {
      raf = 0; const end = view[0] + view[1], came = new Set<Element>(); if (!view[1]) return;
      wait.forEach((e) => {
        if (!e.isConnected) { wait.delete(e); return; } const b = e.getBoundingClientRect(); if (!b.height || b.top > end) return; wait.delete(e);
        if (b.bottom < view[0]) return;   // already above what he sees
        if (e.tagName.toLowerCase() === 'svg') { e.animate([{ clipPath: 'inset(-12px 100% -12px -12px)' }, { clipPath: 'inset(-12px -12px -12px -12px)' }], { duration: 1300, delay: 160, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'backwards' }); return; }
        const p = e.parentElement; if (!p || view[0] > 0) return; const row = p.classList.contains('hp-row'), i = row ? Math.min(6, [...p.children].indexOf(e)) : 0; if (row) { if (rows.has(p)) return; came.add(p); }
        e.animate([{ opacity: 0, transform: `translateY(${row ? 14 : 20}px)` }, { opacity: 1, transform: 'none' }], { duration: row ? 520 : 640, delay: i * 70, easing: E, fill: 'backwards' });
      });
      came.forEach((p) => rows.add(p));
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(look); };
    const put = (e: Element) => { if (known.has(e) || e.closest('.pf-wipe,.hn-wipe,[data-no-motion]')) return; known.add(e); wait.add(e as HTMLElement); };
    const scan = (n: Node) => { if (n.nodeType !== 1) return; const e = n as Element; if (e.matches(Q)) put(e); e.querySelectorAll(Q).forEach(put); ask(); };
    const mo = new MutationObserver((M) => M.forEach((m) => m.addedNodes.forEach(scan))); mo.observe(el, { childList: true, subtree: true }); scan(el); subs.add(ask);
    return () => { mo.disconnect(); subs.delete(ask); cancelAnimationFrame(raf); };
  }, [root, on]);
}
