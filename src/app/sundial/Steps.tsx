// The step card under every position: asleep, warm or awake. It only shows, it never places an order.
import { memo, useLayoutEffect, useRef } from 'react';
import { useApp } from '../lib/state';
import { less } from '../lib/motion';
import { useCss } from '../ui/style';
import { awake, tell, under, type S1 } from './StepsDraw';

/** Cards that already opened in front of him. Going to another page and back does not open them again. */
const woke = new Set<string>();
const CSS = '@keyframes csTick{to{transform:rotate(360deg)}}@keyframes csBreath{0%,100%{opacity:.4}50%{opacity:1}}.cs-t{animation:csTick 12s steps(12) infinite}.cs-d{animation:csBreath 4s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.cs-t,.cs-d{animation:none}}';
export const StepCard = memo(function StepCard({ steps, t, nm, acct, can, onOpen }: { steps: S1[]; t: string; nm: string; acct: string; can: boolean; onOpen: (t: string) => void }) {
  useCss('steps', CSS); useApp();
  const el = useRef<HTMLButtonElement>(null), up = awake(steps), h = under(steps), key = `${acct}:${t}`;
  // it wakes the way the hedge check does: the strip opens into the card, once, when he can see it
  useLayoutEffect(() => {
    if (!up) { woke.delete(key); return; } if (woke.has(key)) return; const e = el.current?.firstElementChild?.firstElementChild as HTMLElement | null; if (!e) return;
    if (less() || !window.IntersectionObserver) { woke.add(key); return; }
    const H = e.offsetHeight, shut = `inset(0 0 ${Math.max(0, H - 56)}px 0 round 28px)`; e.style.clipPath = shut;
    const io = new IntersectionObserver((E) => { if (!E[E.length - 1].isIntersecting) return; io.disconnect(); woke.add(key); e.style.clipPath = ''; e.animate([{ clipPath: shut }, { clipPath: 'inset(0 0 0 0 round 28px)' }], { duration: 750, delay: 250, fill: 'backwards', easing: 'cubic-bezier(.3,.9,.25,1)' }); }, { threshold: 0.1 });
    io.observe(el.current!); return () => { io.disconnect(); e.style.clipPath = ''; };
  }, [up, key]);
  return <button ref={el} type="button" data-step={t} data-no-motion disabled={!can} onClick={() => onOpen(t)} aria-label={tell(steps, nm)} style={{ all: 'unset', cursor: can ? 'pointer' : 'default', position: 'relative', zIndex: 1, display: 'block', width: '100%', marginTop: 10, borderRadius: 28, fontFamily: "'Inter',system-ui,-apple-system,sans-serif", fontVariantNumeric: 'tabular-nums', color: '#E4E5E8', WebkitFontSmoothing: 'antialiased' }}><span aria-hidden="true" style={{ display: 'block' }} dangerouslySetInnerHTML={{ __html: h }} /></button>;
});
