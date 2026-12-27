// The top of the Calls sold panel, ported from the design's calls-story.js: same sizes, colours and timing.
// Scene 0, up to now: what the calls were sold for and what they are worth. The space between is green while buying them
// back costs less than he got, red where it costs more. Scene 1, from now on: dotted because it has not happened yet, the
// time value melting to nothing at the last end date. A click brings the other one; an open end date (mark) holds scene 1.
// Both lines are one real point a day, so the design's made-up waves are gone.
import { less } from '../lib/motion';
import { usd } from '../lib/fmt';

export interface TvData { sold: number; worth: number; since: string; back: number; x: number[]; ls: number[]; lw: number[]; ends: { l: string; m: number; tv: number }[] }
export interface TvFeed { mark: number | null; data: TvData; key: string }
export interface TvBox { next(): void; redraw(): void; stop(): void; set(scene: number): void }

const F = "'Inter', system-ui, sans-serif", HI = '#E4E5E8', LO = '#8B8E95', L = 10;
const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), mix = (a: number, z: number, t: number) => a + (z - a) * t, io = (x: number) => { x = cl(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const along = (X: number[], V: number[], t: number) => { const n = X.length - 1; if (n < 1) return V[0] ?? 0; let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; if (X[m] <= t) a = m; else b = m; } const h = X[a + 1] - X[a]; return mix(V[a], V[a + 1], h > 0 ? cl((t - X[a]) / h) : 1); };
/** The old words are deleted, the new ones typed, like on Home. */
const swap = (o: string, n: string, t: number, d: number, r: number) => (t < d ? o.slice(0, Math.max(0, Math.ceil(o.length - (t * o.length) / d))) : n.slice(0, Math.max(0, Math.floor((t - d) * r))));
type E = HTMLElement & { _t?: string };
function el(tag: string, css: string, to: HTMLElement) { const e = document.createElement(tag) as E; e.style.cssText = css; e.setAttribute('aria-hidden', 'true'); to.appendChild(e); return e; }
const put = (e: E, t: string) => { if (e._t !== t) { e._t = t; e.textContent = t; } };

export function mountTv(box: HTMLElement, get: () => TvFeed): TvBox {
  box.textContent = '';
  const big = el('div', `height:56px;font-size:52px;line-height:56px;font-weight:500;letter-spacing:-.04em;white-space:pre;color:${HI}`, box), sm = el('div', 'height:24px;font-size:17px;line-height:24px;white-space:pre;color:#AEB1B8', box);
  const cv = el('canvas', `position:absolute;left:-${L}px;top:92px;height:236px;width:calc(100% + ${2 * L}px)`, box) as unknown as HTMLCanvasElement, c = cv.getContext('2d')!;
  let rm = less(), u = rm ? 99 : 0, scene = 0, t = 99, fg = 0, last = 0, raf = 0, vis = false, dead = false, W = 0, H = 0, z = 1, held = false, was = '';
  const go = (s: number) => { if (s === scene) return; scene = s; t = 0; if (s) fg = 0; if (rm) { t = 99; fg = 1; } };
  const size = () => { const d = Math.min(3, Math.max(2, window.devicePixelRatio || 1)), a = cv.clientWidth, b = cv.clientHeight; if (a === W && b === H && d === z) return; W = a; H = b; z = d; cv.width = Math.round(a * z); cv.height = Math.round(b * z); };
  const dot = (x: number, y: number, r: number, a: number, hollow?: boolean) => { c.globalAlpha = a; c.beginPath(); c.arc(x, y, r, 0, 7); if (hollow) { c.fillStyle = '#141517'; c.fill(); c.lineWidth = 2; c.strokeStyle = HI; c.stroke(); } else { c.fillStyle = HI; c.fill(); } c.globalAlpha = 1; };
  function draw() {
    const D = get().data, mk = get().mark, END = D.ends.map((e) => e.m), A = Math.max(0.2, D.back), B = Math.max(0.2, ...END), lastEnd = D.ends[D.ends.length - 1], left = D.ends.reduce((s, e) => s + e.tv, 0), TOPV = Math.max(...D.ls, ...D.lw, left, 1) * 1.04;
    const sold = (m: number) => along(D.x, D.ls, 1 + m / A), worth = (m: number) => along(D.x, D.lw, 1 + m / A), ahead = (m: number) => D.ends.reduce((s, e) => s + (m >= e.m ? 0 : e.tv * Math.sqrt((e.m - m) / e.m)), 0);
    const TXT = [D.sold >= D.worth ? [usd(D.sold - D.worth), `yours so far, of the ${usd(D.sold)} you sold`] : [usd(D.worth - D.sold), `more than the ${usd(D.sold)} you sold them for`], [usd(left), `of time value left, gone by ${lastEnd?.l ?? ''}`]];
    const e = io(t / 1.7), m = scene ? e : 1 - e, wide = W - 2 * L, bot = H - 34, top = 14, grow = io((u - 0.45) / 3.6), n = mix(-A, 0, grow), v0 = mix(-A, 0, m), v1 = mix(0, B, m), xr = wide - mix(104, 6, m);
    const X = (q: number) => L + ((q - v0) / (v1 - v0)) * xr, Y = (v: number) => bot - (v / TOPV) * (bot - top), N = 300, past = 1 - m;
    put(big, t > 90 ? TXT[scene][0] : swap(TXT[1 - scene][0], TXT[scene][0], t, 0.3, 16)); put(sm, t > 90 ? TXT[scene][1] : swap(TXT[1 - scene][1], TXT[scene][1], t, 0.3, 46));
    c.setTransform(z, 0, 0, z, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; c.beginPath(); c.moveTo(L, bot + 0.5); c.lineTo(L + mix(xr, wide, m), bot + 0.5); c.stroke();
    let p = new Path2D(), g = new Path2D(), ey = 0, sy = 0; const f = new Path2D();
    for (let i = 0; i <= N; i++) { const q = mix(-A, n, i / N), x = X(q); sy = Y(sold(q)); ey = Y(worth(q)); if (i) { p.lineTo(x, sy); f.lineTo(x, ey); g.lineTo(x, sy); } else { p.moveTo(x, sy); f.moveTo(x, ey); g.moveTo(x, sy); } }
    for (let i = N; i >= 0; i--) { const q = mix(-A, n, i / N); g.lineTo(X(q), Y(worth(q))); } g.closePath();
    const a0 = X(-A), a1 = X(0), grad = (S: [number, string][]) => { const s = c.createLinearGradient(a0, 0, a1, 0); S.forEach(([k, v]) => s.addColorStop(k, v)); return s; };
    if (past > 0.01) {
      c.globalAlpha = past;
      for (const [edge, col, a] of [[bot, '0,236,160', 0.26], [0, '255,61,82', 0.3]] as [number, string, number][]) { const cp = new Path2D(p); cp.lineTo(X(n), edge); cp.lineTo(X(-A), edge); cp.closePath(); c.save(); c.clip(cp); c.fillStyle = grad([[0, `rgba(${col},.03)`], [1, `rgba(${col},${a})`]]); c.fill(g); c.restore(); }
      c.strokeStyle = grad([[0, 'rgba(139,142,149,.2)'], [0.4, 'rgba(139,142,149,.8)'], [1, 'rgba(139,142,149,1)']]); c.lineWidth = 2; c.stroke(p); c.globalAlpha = 1;
    }
    c.strokeStyle = grad([[0, 'rgba(228,229,232,.2)'], [0.4, 'rgba(228,229,232,.8)'], [1, 'rgba(228,229,232,1)']]); c.lineWidth = 2.5; c.globalAlpha = 1 - cl((m - 0.8) / 0.2); c.stroke(f); c.globalAlpha = 1;
    /* what is ahead */
    if (m > 0.01 && fg > 0) {
      const to = B * fg; p = new Path2D(); for (let i = 0; i <= N; i++) { const q = (to * i) / N; if (i) p.lineTo(X(q), Y(ahead(q))); else p.moveTo(X(q), Y(ahead(q))); } g = new Path2D(p); g.lineTo(X(to), bot); g.lineTo(X(0), bot); g.closePath();
      c.globalAlpha = m; c.fillStyle = 'rgba(228,229,232,.06)'; c.fill(g); c.setLineDash([0.1, 6]); c.strokeStyle = HI; c.lineWidth = 2.5; c.stroke(p); c.setLineDash([]); c.globalAlpha = 1;
      END.forEach((d, j) => { const k = cl((to - d + 0.5) / 0.5) * m, on = mk === j; if (k <= 0) return; if (on) { c.globalAlpha = 0.45 * k; c.strokeStyle = HI; c.lineWidth = 1; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(X(d), top); c.lineTo(X(d), bot); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; } dot(X(d), Y(ahead(d)), on ? 6 : 4.5, k, !on); });
    }
    // what can melt is a little less than what they are worth when a stock stands above its strike, so the dot moves to it
    const sx = X(n), ny = mix(ey, Y(left), n > -1e-6 ? m : 0); if (past > 0.01) dot(sx, sy, 3.5, past * 0.6); dot(sx, ny, 4.5, 1);
    c.textAlign = 'left';
    if (past > 0.01) {
      let ys = sy, yw = ey; const up = ys <= yw, gp = 46 - Math.abs(yw - ys); if (gp > 0) { ys += (up ? -gp : gp) / 2; yw += (up ? gp : -gp) / 2; }
      const over = Math.max(ys, yw) + 18 - bot, under = 14 - Math.min(ys, yw), by = over > 0 ? -over : under > 0 ? under : 0; ys += by; yw += by;   // both names stay on the canvas
      for (const [v, w, y, col] of [[usd(grow > 0.999 ? D.sold : sold(n)), 'Sold for', ys, '#AEB1B8'], [usd(grow > 0.999 ? D.worth : worth(n)), 'Worth now', yw, HI]] as [string, string, number, string][]) { c.globalAlpha = past * cl((u - 0.3) / 0.5); c.font = `500 16px ${F}`; c.fillStyle = col; c.fillText(v, sx + 14, y + 1); c.font = `400 13px ${F}`; c.fillStyle = LO; c.fillText(w, sx + 14, y + 18); }
      c.globalAlpha = 1;
    }
    /* dates: the last end always, the others only where there is room */
    c.font = `400 13px ${F}`; c.fillStyle = LO; c.globalAlpha = past; c.fillText(D.since, L, bot + 24); c.textAlign = 'right'; c.fillText('Now', L + xr, bot + 24);
    c.globalAlpha = m; c.textAlign = 'left'; c.fillText('Now', L, bot + 24); c.textAlign = 'right'; const lw = (s: string) => c.measureText(s).width; if (lastEnd) c.fillText(lastEnd.l, L + wide, bot + 24);
    c.textAlign = 'center'; let from = L + 44; const till = L + wide - lw(lastEnd?.l ?? '') - 16; D.ends.slice(0, -1).forEach((q) => { const x = X(q.m), w = lw(q.l) / 2; if (m > 0.99 && x - w > from && x + w < till) { c.fillText(q.l, x, bot + 24); from = x + w + 16; } }); c.globalAlpha = 1;
  }
  function frame(ts: number) {
    raf = 0; if (dead) return; size(); const S = get(), dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
    if (S.key !== was) { was = S.key; u = rm ? 99 : 0; scene = 0; t = 99; fg = 0; }
    u += dt; if (t < 99) t += dt; const mk = S.mark; if (mk != null) { held = true; if (!scene) go(1); } else if (held) { held = false; t = Math.max(t, 2); }
    if (scene) { if (rm) fg = 1; else if (t > 0.8) fg = Math.min(1, fg + dt / 2.6); }
    /* two lines: drawn by 4 s, stay until 9. Ahead: stays 9 s. After that each one stays 9 s */
    if (!rm && mk == null) { if (!scene && u > 9 && t > 9) go(1); else if (scene && t > 10 && t < 98) go(0); }
    if (W && H) draw(); if (vis && !rm) raf = requestAnimationFrame(frame); else last = 0;
  }
  const wake = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
  const mq = matchMedia('(prefers-reduced-motion: reduce)'), mch = () => { rm = less(); if (rm) { u = 99; t = 99; if (scene) fg = 1; } wake(); }; mq.addEventListener('change', mch);
  const ob = new IntersectionObserver((S) => { vis = S[S.length - 1].isIntersecting; if (vis) { last = 0; wake(); } }), ro = new ResizeObserver(wake); ob.observe(box); ro.observe(box); void document.fonts?.ready.then(wake);
  return { next() { if (get().mark != null) return; u = Math.max(u, 5); go(1 - scene); last = 0; wake(); }, redraw: wake, stop() { dead = true; cancelAnimationFrame(raf); ob.disconnect(); ro.disconnect(); mq.removeEventListener('change', mch); box.textContent = ''; }, set(s) { u = 99; go(s); t = 5; fg = 1; wake(); } };
}
