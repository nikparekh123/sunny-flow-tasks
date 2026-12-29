// A Research card under the mouse gets a little lighter (mac.css) and its facts stop turning, so he can read the one that is there. A fact that is
// just coming or going first finishes its move, so none ever stands half faded. When the mouse goes on, they turn again from where they were.
import { endless } from './motion';

const LAP = 9000, IN = 450, STAY = 2700, OUT = 3150;   // rsCyc in research/Research.tsx: 9 s, in until 5%, there until 30%, gone at 35%
let cur: Element | null = null, tm = 0; const still = new Set<Animation>();
const facts = (t: Element) => [...t.querySelectorAll('.rs-t')].flatMap((e) => e.getAnimations()).filter((a) => a.effect?.getTiming().iterations === Infinity);
/** How long until one fact stands there alone: 0 now, else in milliseconds. */
function wait(A: Animation[]) {
  const at = A.map((a) => (((Number(a.currentTime ?? 0) - Number(a.effect!.getTiming().delay ?? 0)) % LAP) + LAP) % LAP), there = (d: number) => { const p = at.map((v) => (v + d) % LAP); return p.some((v) => v >= IN && v <= STAY) && !p.some((v) => v < IN || (v > STAY && v < OUT)); };
  for (let d = 0; d < 1500; d += 30) if (there(d)) return d; return 0;
}
function go() { clearTimeout(tm); if (!cur) return; cur.classList.remove('rs-on'); cur = null; still.forEach((a) => a.play()); still.clear(); endless(); }
document.addEventListener('mousemove', (e) => {
  const t = e.target instanceof Element ? e.target.closest('.rs-tile') : null; if (t === cur) return; go(); if (!t) return; cur = t; t.classList.add('rs-on');
  tm = window.setTimeout(() => { if (cur !== t) return; for (const a of facts(t)) if (a.playState === 'running') { a.pause(); still.add(a); } }, wait(facts(t)));
});
document.documentElement.addEventListener('mouseleave', go);
