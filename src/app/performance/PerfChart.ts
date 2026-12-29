// The chart of Performance, drawn with Home's own line (ui/stroke): the total, a row he picked beside it, and what he compares it
// with as dots. No numbers here, they are in the list "Where it came from". Lines that stay change shape, new ones draw in from
// the left. Pointing at it, or the arrow keys, goes back in time: the page is told the day, and the list shows that one.
import { val } from '../home/BannerChart';
import { less } from '../lib/motion';
import { usd } from '../lib/fmt';
import { NEON, dot, stroke, under, type Frame } from '../ui/stroke';
import type { L, Part, Stick } from './model';

export interface Feed { id: string; L: L[]; X: [number, string][]; D: string[]; sticks: Stick[]; /** the rows of the list, for the Mac's card between two dates */ parts: Part[]; at: ((i: number | null) => void) | null }
export interface Chart { redraw(): void; key(k: string): boolean; leave(): void; stop(): void }

const N = 241, F = "'Inter', system-ui, sans-serif";
/** The room right of the lines: only for the light of the last dot. Two or more funds say their names there. */
const SIDE = 26;
const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Green when made, red when lost, and neither at zero. Only the total. */
const lit = (l: L, v: number) => (!l.main || Math.abs(v) < 0.5 ? undefined : v < 0 ? NEON.r : NEON.g);
interface S { l: L; v: number[]; to: number[]; src: number[]; a: number; g: number; w: number; dur: number; ex: number; ey: number; r: number }

export function mountPerf(box: HTMLElement, get: () => Feed): Chart {
  const cv = document.createElement('canvas'), c = cv.getContext('2d')!, sheet = document.createElement('canvas'), mem = new Map<string, S>();
  cv.style.cssText = 'display:block;width:100%;height:100%'; cv.setAttribute('aria-hidden', 'true'); box.textContent = ''; box.appendChild(cv);
  let R: [number, number] | null = null, raf = 0, dead = false, born = false, seen = false, W = 0, H = 0, z = 1, last = 0, hx: number | null = null, J0: number | null = null, BA: number | null = null, RT = 0, BS = '', BG = 0, told: number | null = null, rm = less();
  const smp = (v: number[]) => { const s = { n: '', p: v }, o = new Array<number>(N); for (let i = 0; i < N; i++) o[i] = val(s, i / (N - 1)); o[N - 1] = v[v.length - 1]; return o; };

  function frame(ts: number) {
    raf = 0; if (dead || !box.isConnected) return; const G = get(); if (!G.L.length) return;
    const w = box.clientWidth, h = box.clientHeight, d = Math.min(3, Math.max(2, window.devicePixelRatio || 1)); if (!w || !h) return; if (w !== W || h !== H || d !== z) { W = w; H = h; z = d; cv.width = Math.round(W * z); cv.height = Math.round(H * z); }
    if (!seen) return;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016, k = rm ? 1 : 1 - Math.exp(-dt * 6.5), x0 = 0, top = 34, m = G.D.length - 1; last = ts; let mv = false;
    const to = (a: number, b: number, e: number) => { const n = a + (b - a) * k; if (Math.abs(b - n) < e) return b; mv = true; return n; };
    BA = BA == null ? (G.sticks.length ? 1 : 0) : to(BA, G.sticks.length ? 1 : 0, 0.004); const strip = 66 * BA, bot = H - 34 - strip, fund = G.L.filter((l) => l.dot);
    let side = SIDE; if (fund.length > 1) { c.font = `500 14px ${F}`; side = Math.max(...fund.map((l) => Math.ceil(c.measureText(l.n).width))) + 15; } RT = RT ? to(RT, side, 0.5) : side; const x1 = W - RT; box.dataset.x1 = String(x1);

    // ---- where every line is on its way to
    let lo = 0, hi = 0; const ids = new Set<string>(); for (const l of G.L) { ids.add(l.id); for (const v of l.v) { if (v < lo) lo = v; if (v > hi) hi = v; } } const sp = hi - lo || 1; lo -= sp * 0.04; hi += sp * 0.05;
    R = R ? [to(R[0], lo, sp * 0.001), to(R[1], hi, sp * 0.001)] : [lo, hi];
    for (const l of G.L) {
      let s = mem.get(l.id); if (!s) { const v = smp(l.v); s = { l, v: v.slice(), to: v, src: l.v, a: 0, g: rm ? 1 : 0, w: l.w, dur: born ? 1.8 : 4.2, ex: 0, ey: 0, r: 0 }; mem.set(l.id, s); }
      s.l = l; if (s.src !== l.v) { s.src = l.v; s.to = smp(l.v); } if (s.g < 1) { s.g = Math.min(1, s.g + dt / s.dur); mv = true; }
    }
    for (const [id, s] of mem) { const on = ids.has(id); if (on) for (let i = 0; i < N; i++) s.v[i] = to(s.v[i], s.to[i], sp * 0.0006); s.a = to(s.a, on ? s.l.a : 0, 0.004); s.w = to(s.w, s.l.w, 0.02); if (!on && s.a <= 0.004) mem.delete(id); }
    born = true;
    const X = (i: number) => x0 + ((x1 - x0) * i) / (N - 1), Y = (v: number) => bot - ((v - R![0]) / (R![1] - R![0])) * (bot - top), f: Frame = { c, sheet, W, H, x0, x1, top: top - 20, bot: bot + 14 };
    c.setTransform(z, 0, 0, z, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = 'rgba(139,142,149,.2)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, Math.round(Y(0)) + 0.5); c.lineTo(x1, Math.round(Y(0)) + 0.5); c.stroke();

    // ---- the lines. Pointing always lands on a real day
    if (J0 != null) hx = x0 + ((x1 - x0) * Math.min(m, J0)) / Math.max(1, m); const J = hx == null ? m : Math.round(cl((hx - x0) / (x1 - x0)) * m), at = hx != null, jx = (J / m) * (N - 1), all = [...mem.values()].sort((p, q) => p.l.z - q.l.z);
    if (told !== (at ? J : null)) { told = at ? J : null; G.at?.(told); }
    for (const s of all) {
      const g = s.g < 0.5 ? 2 * s.g * s.g : 1 - 2 * (1 - s.g) * (1 - s.g), E = g * (N - 1), n = Math.floor(E), V = s.v, sm = (i: number) => (i <= 0 || i >= N - 1 ? V[i] : (V[i - 1] + 2 * V[i] + V[i + 1]) / 4), p = new Path2D(); let qx = X(0), qy = Y(sm(0)); p.moveTo(qx, qy);
      for (let i = 1; i <= n; i++) { const nx = X(i), ny = Y(sm(i)); p.quadraticCurveTo(qx, qy, (qx + nx) / 2, (qy + ny) / 2); qx = nx; qy = ny; } p.lineTo(qx, qy); if (E > n) { qx = X(E); qy = Y(sm(n) + (sm(n + 1) - sm(n)) * (E - n)); p.lineTo(qx, qy); }
      const al = s.a; if (al > 0.004) { if (s.l.main) under(f, p, qx, '#E4E5E8', 0.1 * al); stroke(f, p, { color: s.l.c, al, w: s.w, dots: s.l.dot, neon: lit(s.l, s.l.v[s.l.v.length - 1]), tail: at ? 0 : cl((g - 0.8) / 0.2) }); }
      const j = Math.min(N - 2, Math.floor(jx)); s.r = s.l.v[Math.min(J, s.l.v.length - 1)]; s.ex = at ? x0 + ((x1 - x0) * J) / m : qx; s.ey = at ? Y(sm(j) + (sm(j + 1) - sm(j)) * (jx - j)) : qy;
    }

    // ---- the little sticks: thin and white, up is made, down is lost and fainter. Never green or red
    if (strip > 2 && G.sticks.length) {
      const B = G.sticks, key = `${B.length}|${G.id}`; if (key !== BS) { BS = key; BG = rm ? 1 : 0; } if (BG < 1) { BG = Math.min(1, BG + dt / 0.7); mv = true; }
      const mxb = Math.max(1e-6, ...B.map((b) => b.v)), mnb = Math.max(0, ...B.map((b) => -b.v)), t0 = bot + 26, hh = strip - 28, zb = t0 + (hh * mxb) / (mxb + mnb), eg = 1 - (1 - BG) ** 3, few = B.length < 4, bw = B.length > 40 ? 2 : 2.5;
      c.globalAlpha = BA!; c.strokeStyle = 'rgba(174,177,184,.2)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, zb); c.lineTo(x1, zb); c.stroke(); c.lineCap = 'round'; c.lineWidth = bw; c.textAlign = 'left'; c.font = `400 13px ${F}`;
      B.forEach((b, i) => {
        const xm = x0 + ((x1 - x0) * (b.a + b.b)) / 2, hq = Math.max(0.5, (Math.abs(b.v) / (mxb + mnb)) * hh * eg - bw / 2), fr = J / m, on = at && (J ? fr > b.a + 1e-9 && fr <= b.b + 1e-9 : !i), dn = b.v < 0, ed = dn ? zb + 3 + bw / 2 : zb - 3 - bw / 2;
        c.strokeStyle = '#F2F3F5'; c.globalAlpha = BA! * (on ? 1 : (dn ? 0.24 : 0.55) * (at ? 0.6 : 1)); c.beginPath(); c.moveTo(xm, ed); c.lineTo(xm, dn ? ed + hq : ed - hq); c.stroke();
        if (on || few) { c.globalAlpha = BA!; c.fillStyle = on ? '#F2F3F5' : '#8B8E95'; const tx = `${b.l}  ${usd(b.v, true)}`, tw = c.measureText(tx).width; if (few) c.fillText(tx, xm + 10, zb - 7); else c.fillText(tx, Math.max(x0, Math.min(W - tw, xm - tw / 2)), H - 6); }
      }); c.globalAlpha = 1;
    }
    // the dates under it. While he is on a day, the bar of that day says its number there instead
    if (!at || G.sticks.length < 4 || strip < 60) { c.font = `400 13px ${F}`; c.fillStyle = '#8B8E95'; for (const [q, t] of G.X) { c.textAlign = q ? 'center' : 'left'; c.fillText(t, x0 + (x1 - x0) * q, H - 6); } }
    if (at) { const x = s0(x0 + ((x1 - x0) * J) / m); c.strokeStyle = 'rgba(228,229,232,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 22); c.lineTo(x, bot + 6); c.stroke(); c.font = `500 14px ${F}`; c.fillStyle = '#E4E5E8'; const tw = c.measureText(G.D[J]).width / 2; c.textAlign = 'center'; c.fillText(G.D[J], Math.max(tw, Math.min(x1 - tw, x)), 14); }

    // ---- the dots, and the names of the funds right of their ends when there are two or more
    for (const s of all) if (s.a >= 0.05) dot(c, s.ex, s.ey, { color: s.l.c, al: s.a, r: 3.5, ring: 8, neon: lit(s.l, s.r), lit: at ? 1 : cl((s.g - 0.7) / 0.25) });
    if (fund.length > 1) {
      c.font = `500 14px ${F}`; c.textAlign = 'left'; const P = fund.map((l) => ({ s: mem.get(l.id)!, y: Y(mem.get(l.id)!.v[N - 1]) + 5 })).sort((p, q) => p.y - q.y);
      for (let k = 0; k < 40; k++) for (let i = 1; i < P.length; i++) { const o = 18 - (P[i].y - P[i - 1].y); if (o > 0) { P[i].y += o / 2; P[i - 1].y -= o / 2; } }
      for (const { s, y } of P) { const a = Math.min(1, s.a / s.l.a) * cl((s.g - 0.8) * 5); if (a < 0.01) continue; c.globalAlpha = a; c.fillStyle = '#AEB1B8'; c.fillText(s.l.n, x1 + 14, y); } c.globalAlpha = 1;
    }
    if (mv) wake(); else last = 0;
  }
  const s0 = (x: number) => Math.round(x) + 0.5, wake = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); }, days = () => get().D.length - 1;
  function pos(e: PointerEvent) { const r = box.getBoundingClientRect(), x = ((e.clientX - r.left) * W) / r.width; J0 = null; hx = x > W - RT + 6 ? null : Math.max(0, x); wake(); }
  const leave = () => { hx = null; J0 = null; wake(); };
  const mq = matchMedia('(prefers-reduced-motion: reduce)'), mch = () => { rm = less(); wake(); }; mq.addEventListener('change', mch);
  box.addEventListener('pointermove', pos); box.addEventListener('pointerdown', pos); box.addEventListener('pointerleave', leave);
  const ro = new ResizeObserver(wake), io = new IntersectionObserver((e) => { if (e[e.length - 1].isIntersecting) { seen = true; last = 0; wake(); } }, { threshold: 0.15 }); ro.observe(box); io.observe(box); void document.fonts?.ready.then(wake); wake();
  return {
    redraw: wake, leave,
    key(k) { const m = days(), J = J0 ?? (hx == null ? m : Math.round(cl(hx / (W - RT)) * m)), n = k === 'ArrowLeft' ? J - 1 : k === 'ArrowRight' ? J + 1 : k === 'Home' ? 0 : k === 'End' ? m : null; if (n == null) return false; J0 = Math.max(0, Math.min(m, n)); wake(); return true; },
    stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mq.removeEventListener('change', mch); box.removeEventListener('pointermove', pos); box.removeEventListener('pointerdown', pos); box.removeEventListener('pointerleave', leave); box.textContent = ''; },
  };
}
