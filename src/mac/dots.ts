// The only pop-up on the Mac (Nik, 29 December 2026): on a dot of a timeline, when the mouse has rested on the dot itself for a second. It fades in
// and away slowly, and the next dot waits a full second again. A step lights up on the line, on the small line of its row and in the list at once.
// The dots carry their numbers in `data-stp` (vite.mac.config.ts puts it there). The same card as mac/SunnyMac/UI/DotCard.swift.
import { usd } from '@/app/lib/fmt';
import { pr } from '@/app/sundial/StepsDraw';
import { word } from './bridge';

const WAIT = 1000; let card: HTMLDivElement | null = null, cur: HTMLElement | null = null, tm = 0;
/** The dot itself, or the nearest one of a small line. `row` = a row of the list: it lights up its dot, without a card. */
function find(e: EventTarget | null, x: number, y: number): [HTMLElement, boolean] | null {
  if (!(e instanceof Element)) return null; const a = e.closest<HTMLElement>('[data-stp]'); if (a) return [a, a.nodeName !== 'SPAN'];
  let b: HTMLElement | null = null, bd = 9; e.closest('[data-trk]')?.querySelectorAll<HTMLElement>('[data-stp]').forEach((s) => { const q = s.getBoundingClientRect(), d = Math.max(Math.abs(q.x + q.width / 2 - x), Math.abs(q.y + q.height / 2 - y)); if (d < bd) { bd = d; b = s; } });
  return b ? [b, false] : null;
}
function light(t: HTMLElement | null) {
  document.querySelectorAll('.stp-l').forEach((e) => e.classList.remove('stp-l')); if (!t) return;
  t.closest('[data-k],section')?.querySelectorAll<HTMLElement>('[data-stp]').forEach((e) => { if (e.dataset.stp === t.dataset.stp) e.classList.add('stp-l'); });
}
function off() { clearTimeout(tm); if (!cur) return; cur.classList.remove('stp-o'); cur = null; light(null); card?.classList.remove('on'); }
function show(t: HTMLElement) {
  if (!t.isConnected) return; const [, p, q, k] = (t.dataset.stp ?? '').split('|').map(Number);
  if (!card?.isConnected) { card = document.createElement('div'); card.className = 'stp-c'; card.setAttribute('aria-hidden', 'true'); (document.querySelector('.mw') ?? document.body).append(card); }
  card.innerHTML = `<div><b>${pr(p)}</b><span>${usd(p * q)} of shares</span></div><p>For the calls at ${pr(k)}</p>`;
  const r = t.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight, up = r.top - 14 - h > 12;
  card.style.transform = `translate(${Math.round(Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)))}px,${Math.round(up ? r.top - 14 - h : r.bottom + 14)}px)`; void card.offsetWidth; card.classList.add('on'); t.classList.add('stp-o');
}
document.addEventListener('mousemove', (e) => {
  if (e.buttons) return off(); const a = find(e.target, e.clientX, e.clientY); if (!a) return off(); if (a[0] === cur) return;
  off(); cur = a[0]; light(cur); if (!a[1]) tm = window.setTimeout(() => { if (cur === a[0]) show(a[0]); }, WAIT);
});
for (const k of ['pointerdown', 'scroll', 'keydown', 'mouseleave']) document.addEventListener(k, off, true);
document.documentElement.addEventListener('mouseleave', off);
if (word.less) document.documentElement.dataset.less = '1';
