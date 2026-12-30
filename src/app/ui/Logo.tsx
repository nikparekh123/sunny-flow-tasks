// The logo on the page. It opens once when the site loads, then it stands still, and it moves only twice a day: at sunset the shadow comes
// back, at sunrise it leaves. With less motion the right one is simply there. The icon of the browser's tab follows the same clock.
import { useLayoutEffect, useMemo, useRef, useSyncExternalStore, type CSSProperties } from 'react';
import { less } from '../lib/motion';
import { MOON, MOVE, SUN, draw, glide, isNight, tile, type Move } from './logo-draw';

let dark = isNight();
const ears = new Set<() => void>(), hear = (f: () => void) => { ears.add(f); return () => { ears.delete(f); }; };
const look = () => { const n = isNight(); if (n !== dark) { dark = n; ears.forEach((f) => f()); } };
setInterval(look, 5000); document.addEventListener('visibilitychange', look);
/** The sun by day, the moon from sunset to sunrise. */
export const useDark = () => useSyncExternalStore(hear, () => dark);
/** The tab starts with the sun and gets the moon after sunset. */
export function tabIcon() {
  const f = () => document.querySelectorAll<HTMLLinkElement>('link[data-logo]').forEach((l) => { const h = `/favicon-${dark ? 'moon' : 'sun'}.${l.dataset.logo}`; if (l.getAttribute('href') !== h) l.href = h; });
  f(); hear(f);
}

let came = false;   // it opens once for each time the site is loaded
export function Logo({ size, intro = false }: { size: number; intro?: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = cv.current!; let raf = 0;
    const still = () => { cancelAnimationFrame(raf); raf = 0; draw(c, size, dark ? MOON : SUN, 0); };
    const play = (k: Move) => {
      const [end, at] = MOVE[k]; let t = 0, was = 0; cancelAnimationFrame(raf);
      const f = (now: number) => { t += was ? Math.min(0.05, (now - was) / 1000) : 0; was = now; if (t >= end) { still(); return; } draw(c, size, ...at(t)); raf = requestAnimationFrame(f); };   // while the page is busy it waits, it never jumps
      draw(c, size, ...at(0)); raf = requestAnimationFrame(f);
    };
    if (intro && !came && !less()) play(dark ? 'night' : 'day'); else still();
    if (intro) came = true;
    const off = hear(() => { if (document.hidden || less()) still(); else play(dark ? 'sunset' : 'sunrise'); }), fit = () => { if (!raf) still(); };   // zooming the page asks for a sharper one
    window.addEventListener('resize', fit);
    return () => { off(); window.removeEventListener('resize', fit); cancelAnimationFrame(raf); };
  }, [size, intro]);
  return <canvas ref={cv} aria-hidden="true" style={{ flex: 'none', display: 'block', width: size, height: size }} />;
}
/** The logo's colors for the one button and the number of a login: gold by day, white and soft blue at night. */
export const shine = (dark: boolean) => (dark ? 'linear-gradient(100deg,#FFFFFF 0%,#DFE6FF 50%,#AAB9FF 100%)' : 'linear-gradient(100deg,#FFDC4E 0%,#FFB226 45%,#FF7A3A 100%)');
/** On the login it opens with every step: `open` from 0, closed, to 1, all open. It glides there and it never jumps. */
export function OpenLogo({ size, open, style }: { size: number; open: number; style?: CSSProperties }) {
  const cv = useRef<HTMLCanvasElement>(null), d = useRef(open * SUN), moon = useDark();
  useLayoutEffect(() => {
    const c = cv.current!, to = open * SUN, a = d.current, only = moon ? 'night' : 'day', T = glide(to - a); let raf = 0, t0 = 0;
    const at = (v: number) => { d.current = v; draw(c, size, v, 0, only); };
    if (less() || Math.abs(to - a) < 0.001) { at(to); return; }
    at(a); const f = (now: number) => { t0 = t0 || now; const t = Math.min(1, (now - t0) / 1000 / T); at(a + (to - a) * (1 - (1 - t) ** 3)); if (t < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [size, open, moon]);
  return <canvas ref={cv} aria-hidden="true" style={{ flex: 'none', display: 'block', width: size, height: size, ...style }} />;
}
/** The app icon, on its dark square: beside a message. */
export function Tile({ size = 40 }: { size?: number }) {
  const moon = useDark(), svg = useMemo(() => tile(size, moon), [size, moon]);
  return <span aria-hidden="true" style={{ flex: 'none', display: 'block', width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
