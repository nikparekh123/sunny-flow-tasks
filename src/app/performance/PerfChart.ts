// The chart of Performance, drawn with Home's own line (ui/stroke). Lines that stay change shape, new ones draw in from the
// left, and the numbers at their ends never overlap. All together is one line whose color is the money, over one single
// gradient. Pointing at it, or the arrow keys, turns every number at the right into that day's.
import { val } from '../home/BannerChart';
import { less } from '../lib/motion';
import { usd } from '../lib/fmt';
import { NEON, dot, stroke, tint, under, type Frame } from '../ui/stroke';
import type { L, Stick } from './model';

export interface Feed { id: string; L: L[]; X: [number, string][]; D: string[]; sticks: Stick[]; hide: boolean; near: ((id: string | null) => void) | null; at: ((i: number | null) => void) | null }
export interface Chart { redraw(): void; key(k: string): boolean; leave(): void; stop(): void }

const N = 241, RIGHT = 146, WIDE = 220, F = "'Inter', system-ui, sans-serif";
type C3 = number[];
/** All together: coral when lost, warm white around zero, blue to violet when made. */
const TONES: [number, C3][] = [[-1, [226, 92, 92]], [-0.4, [245, 146, 124]], [0, [255, 232, 220]], [0.28, [172, 206, 255]], [0.62, [104, 142, 255]], [1, [104, 88, 240]]];
const tone = (t: number): C3 => { t = Math.max(-1, Math.min(1, t)); let i = 0; while (i < TONES.length - 2 && t > TONES[i + 1][0]) i++; const p = TONES[i], q = TONES[i + 1], k = (t - p[0]) / (q[0] - p[0]); return [0, 1, 2].map((j) => Math.round(p[1][j] + (q[1][j] - p[1][j]) * k)); };
const ink = (a: C3, al: number) => `rgba(${a.join(',')},${al.toFixed(3)})`, cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** Green when made, red when lost, and neither at zero. Only the lines the page is about. */
const lit = (l: L, v: number) => (!(l.pop || l.tail) || Math.abs(v) < 0.5 ? undefined : v < 0 ? NEON.r : NEON.g);
interface S { l: L; from: number[]; v: number[]; to: number[]; src: number[]; a: number; g: number; w: number; dur: number; q: number; y: number | null; ex: number; ey: number; sh: number; r: number }

export function mountPerf(box: HTMLElement, get: () => Feed): Chart {
  const cv = document.createElement('canvas'), c = cv.getContext('2d')!, sheet = document.createElement('canvas'), glass = document.createElement('canvas'), mem = new Map<string, S>();
  cv.style.cssText = 'display:block;width:100%;height:100%'; cv.setAttribute('aria-hidden', 'true'); box.textContent = ''; box.appendChild(cv);
  let R: [number, number] | null = null, raf = 0, dead = false, born = false, seen = false, W = 0, H = 0, z = 1, last = 0, hx: number | null = null, J0: number | null = null, BA: number | null = null, RT = 0, named: unknown = null, long = 0, BS = '', BG = 0, LB = 0, rm = less();
  const smp = (v: number[]) => { const s = { n: '', p: v }, o = new Array<number>(N); for (let i = 0; i < N; i++) o[i] = val(s, i / (N - 1)); o[N - 1] = v[v.length - 1]; return o; };

  /** One gradient for the whole area, never strips: the color goes softly from left to right, and one fade from the top down into the black. */
  function money(s: S, p: Path2D, X: (i: number) => number, Y: (v: number) => number, top: number, bot: number, ex: number) {
    const mx = Math.max(0, ...s.v), mn = -Math.min(0, ...s.v), up = Math.max(mx, mn * 0.4, 1e-6), dn = Math.max(mn, mx * 0.4, 1e-6), al = s.a * s.q, xa = X(0), xz = X(N - 1);
    if (ex - xa > 2) {
      const sw = Math.round(W * z), sh = Math.round(H * z), o = glass.getContext('2d')!, fp = new Path2D(p), end = bot + 16; if (glass.width !== sw || glass.height !== sh) { glass.width = sw; glass.height = sh; }
      o.setTransform(sw / W, 0, 0, sh / H, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, H); let g = o.createLinearGradient(xa, 0, xz, 0);
      for (let i = 0; i <= 24; i++) { let a = 0, b = 0; for (let q = -32; q <= 32; q++) { const wq = Math.exp((-q * q) / 360), v = s.v[Math.max(0, Math.min(N - 1, i * 10 + q))]; a += (v < 0 ? v / dn : v / up) * wq; b += wq; } g.addColorStop(i / 24, ink(tone((a / b) * 1.15), Math.min(1, 0.55 + i * 0.12))); }
      fp.lineTo(ex, end); fp.lineTo(xa, end); fp.closePath(); o.fillStyle = g; o.fill(fp);
      o.globalCompositeOperation = 'destination-in'; g = o.createLinearGradient(0, top, 0, end); for (let i = 0; i <= 12; i++) { const q = 1 - i / 12; g.addColorStop(i / 12, `rgba(0,0,0,${(0.66 * (q * q * (3 - 2 * q) * 0.5 + q * 0.5)).toFixed(3)})`); } o.fillStyle = g; o.fillRect(0, 0, W, H);
      c.globalAlpha = al; c.drawImage(glass, 0, 0, W, H); c.globalAlpha = 1;
    }
    const yT = Y(up), yB = Y(-dn), g = c.createLinearGradient(0, yT, 0, yB); for (const [t, k] of TONES) g.addColorStop(cl((Y(t < 0 ? t * dn : t * up) - yT) / (yB - yT)), ink(k, 1));
    c.strokeStyle = g; c.globalAlpha = al; c.lineWidth = s.w; c.stroke(p); c.globalAlpha = 1;
  }
  function star(x: number, y: number, v: number, a: number) { const h = v < 0 ? [255, 150, 130] : [168, 140, 255], r = 22, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, ink([255, 255, 255], a)); g.addColorStop(0.15, ink([255, 250, 255], 0.92 * a)); g.addColorStop(0.3, ink(h, 0.42 * a)); g.addColorStop(0.6, ink(h, 0.12 * a)); g.addColorStop(1, ink(h, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }

  function frame(ts: number) {
    raf = 0; if (dead || !box.isConnected) return; const G = get(); if (!G.L.length) return;
    const w = box.clientWidth, h = box.clientHeight, d = Math.min(3, Math.max(2, window.devicePixelRatio || 1)); if (!w || !h) return; if (w !== W || h !== H || d !== z) { W = w; H = h; z = d; cv.width = Math.round(W * z); cv.height = Math.round(H * z); }
    if (!seen) return;
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016, k = rm ? 1 : 1 - Math.exp(-dt * 6.5), x0 = 0, top = 34, m = G.D.length - 1; last = ts; let mv = false;
    const to = (a: number, b: number, e: number) => { const n = a + (b - a) * k; if (Math.abs(b - n) < e) return b; mv = true; return n; };
    BA = BA == null ? (G.sticks.length ? 1 : 0) : to(BA, G.sticks.length ? 1 : 0, 0.004); const strip = 66 * BA, bot = H - 34 - strip; LB = bot;
    // many lines in a low window: the name stands beside its number, not under it, and the lines give it the room
    const tight = G.L.filter((l) => l.lab).length * 36 > H - 34 - (G.sticks.length ? 66 : 0) - top + 26;
    // a long name makes the lines a little shorter, it is never cut
    if (named !== G.L) { named = G.L; c.font = `400 13px ${F}`; long = Math.ceil(Math.max(0, ...G.L.filter((l) => l.lab).map((l) => c.measureText(l.n).width))); }
    const side = tight ? Math.max(WIDE, Math.min(long, 240) + 96) : Math.max(RIGHT, Math.min(long, 240) + 23); RT = RT ? to(RT, side, 0.5) : side; const x1 = W - RT;

    // ---- where every line is on its way to
    let lo = 0, hi = 0; const ids = new Set<string>(); for (const l of G.L) { ids.add(l.id); for (const v of l.v) { if (v < lo) lo = v; if (v > hi) hi = v; } } const sp = hi - lo || 1; lo -= sp * 0.04; hi += sp * 0.05;
    R = R ? [to(R[0], lo, sp * 0.001), to(R[1], hi, sp * 0.001)] : [lo, hi];
    for (const l of G.L) {
      let s = mem.get(l.id); if (!s) { const v = smp(l.v); s = { l, from: v, v: v.slice(), to: v, src: l.v, a: 0, g: rm ? 1 : 0, w: l.w, dur: born ? 1.8 : 4.2, q: l.glow ? 1 : 0, y: null, ex: 0, ey: 0, sh: 0, r: 0 }; mem.set(l.id, s); }
      s.l = l; if (s.src !== l.v) { s.src = l.v; s.to = smp(l.v); } if (s.g < 1) { s.g = Math.min(1, s.g + dt / s.dur); mv = true; }
    }
    for (const [id, s] of mem) { const on = ids.has(id); if (on) for (let i = 0; i < N; i++) s.v[i] = to(s.v[i], s.to[i], sp * 0.0006); s.a = to(s.a, on ? s.l.a : 0, 0.004); s.w = to(s.w, s.l.w, 0.02); s.q = to(s.q, on && s.l.glow ? 1 : 0, 0.004); if (!on && s.a <= 0.004) mem.delete(id); }
    born = true;
    const X = (i: number) => x0 + ((x1 - x0) * i) / (N - 1), Y = (v: number) => bot - ((v - R![0]) / (R![1] - R![0])) * (bot - top), f: Frame = { c, sheet, W, H, x0, x1, top: top - 20, bot: bot + 14 };
    c.setTransform(z, 0, 0, z, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round';
    c.strokeStyle = 'rgba(139,142,149,.2)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, Math.round(Y(0)) + 0.5); c.lineTo(x1, Math.round(Y(0)) + 0.5); c.stroke();
    c.font = `400 13px ${F}`; c.fillStyle = '#8B8E95'; for (const [q, t] of G.X) { c.textAlign = q ? 'center' : 'left'; c.fillText(t, x0 + (x1 - x0) * q, H - 6); }

    // ---- the lines. Pointing always lands on a real day
    if (J0 != null) hx = x0 + ((x1 - x0) * Math.min(m, J0)) / m; const J = hx == null ? m : Math.round(cl((hx - x0) / (x1 - x0)) * m), at = hx != null, jx = (J / m) * (N - 1), all = [...mem.values()].sort((p, q) => p.l.z - q.l.z);
    for (const s of all) {
      const g = s.g < 0.5 ? 2 * s.g * s.g : 1 - 2 * (1 - s.g) * (1 - s.g), E = g * (N - 1), n = Math.floor(E), V = s.v, sm = (i: number) => (i <= 0 || i >= N - 1 ? V[i] : (V[i - 1] + 2 * V[i] + V[i + 1]) / 4), p = new Path2D(); let qx = X(0), qy = Y(sm(0)); p.moveTo(qx, qy);
      for (let i = 1; i <= n; i++) { const nx = X(i), ny = Y(sm(i)); p.quadraticCurveTo(qx, qy, (qx + nx) / 2, (qy + ny) / 2); qx = nx; qy = ny; } p.lineTo(qx, qy); if (E > n) { qx = X(E); qy = Y(sm(n) + (sm(n + 1) - sm(n)) * (E - n)); p.lineTo(qx, qy); }
      if (s.q > 0) money(s, p, X, Y, top, bot, qx);
      const al = s.a * (1 - s.q); if (al > 0.004) { if (s.l.fill) under(f, p, qx, '#E4E5E8', 0.1 * al); stroke(f, p, { color: s.l.c, al, w: s.w, dots: s.l.dot, neon: lit(s.l, s.l.v[s.l.v.length - 1]), tail: at ? 0 : cl((g - 0.8) / 0.2) }); }
      const j = Math.min(N - 2, Math.floor(jx)); s.r = s.l.v[Math.min(J, s.l.v.length - 1)]; s.ex = at ? x0 + ((x1 - x0) * J) / m : qx; s.ey = at ? Y(sm(j) + (sm(j + 1) - sm(j)) * (jx - j)) : qy; s.sh = at ? 1 : s.g;
    }

    // ---- the little sticks: thin and white, up is made, down is lost and fainter. Never green or red
    if (strip > 2 && G.sticks.length) {
      const B = G.sticks, key = `${B.length}|${G.id}`; if (key !== BS) { BS = key; BG = rm ? 1 : 0; } if (BG < 1) { BG = Math.min(1, BG + dt / 0.7); mv = true; }
      const mxb = Math.max(1e-6, ...B.map((b) => b.v)), mnb = Math.max(0, ...B.map((b) => -b.v)), t0 = bot + 26, hh = strip - 28, zb = t0 + (hh * mxb) / (mxb + mnb), eg = 1 - (1 - BG) ** 3, few = B.length < 4, bw = B.length > 40 ? 2 : 2.5;
      c.globalAlpha = BA!; c.strokeStyle = 'rgba(174,177,184,.2)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, zb); c.lineTo(x1, zb); c.stroke(); c.lineCap = 'round'; c.lineWidth = bw; c.textAlign = 'left'; c.font = `400 13px ${F}`;
      B.forEach((b, i) => {
        const xm = x0 + ((x1 - x0) * (b.a + b.b)) / 2, hq = Math.max(0.5, (Math.abs(b.v) / (mxb + mnb)) * hh * eg - bw / 2), fr = J / m, on = at && (J ? fr > b.a + 1e-9 && fr <= b.b + 1e-9 : !i), dn = b.v < 0, ed = dn ? zb + 3 + bw / 2 : zb - 3 - bw / 2;
        c.strokeStyle = '#F2F3F5'; c.globalAlpha = BA! * (on ? 1 : (dn ? 0.24 : 0.55) * (at ? 0.6 : 1)); c.beginPath(); c.moveTo(xm, ed); c.lineTo(xm, dn ? ed + hq : ed - hq); c.stroke();
        if (on || few) { c.globalAlpha = BA!; c.fillStyle = on ? '#F2F3F5' : '#8B8E95'; const tx = `${b.l}  ${usd(b.v, true)}`, tw = c.measureText(tx).width; if (few) c.fillText(tx, xm + 10, zb - 7); else c.fillText(tx, Math.min(x1 + 22, W - tw - 2), zb + 4); }
      }); c.globalAlpha = 1;
    }
    if (at) { const x = s0(x0 + ((x1 - x0) * J) / m); c.strokeStyle = 'rgba(228,229,232,.28)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, 22); c.lineTo(x, bot + 6); c.stroke(); c.font = `500 14px ${F}`; c.fillStyle = '#E4E5E8'; const tw = c.measureText(G.D[J]).width / 2; c.textAlign = 'center'; c.fillText(G.D[J], Math.max(tw, Math.min(x1 - tw, x)), 14); }

    // ---- the dots and the numbers at the right
    for (const s of all) { if (!s.l.lab || s.a < 0.05) continue; if (s.q > 0.5) { star(s.ex, s.ey, s.r, Math.min(1, s.a * (s.q * 2 - 1))); continue; } dot(c, s.ex, s.ey, { color: s.l.c, al: s.a, r: 3.5, ring: 8, neon: lit(s.l, s.r), lit: at ? 1 : cl((s.g - 0.7) / 0.25) }); }
    const Tg = all.filter((s) => s.l.lab && ids.has(s.l.id)).sort((p, q) => q.r - p.r || (p.l.id < q.l.id ? -1 : 1)), gap = Math.min(tight ? 24 : 44, (bot - top + 26) / Math.max(1, Tg.length)); let P = Tg.map((s) => Y(s.r));
    for (let it = 0; it < 60; it++) for (let j = 1; j < P.length; j++) { const o = gap - (P[j] - P[j - 1]); if (o > 0) { P[j] += o / 2; P[j - 1] -= o / 2; } }
    const over = P.length ? P[P.length - 1] + 20 - (bot + 18) : 0; if (over > 0) P = P.map((y) => y - over); if (P.length && P[0] < 18) P = P.map((y, i) => Math.max(y, 18 + i * gap));
    c.textAlign = 'left';
    Tg.forEach((s, i) => {
      s.y = s.y == null ? P[i] : to(s.y, P[i], 0.3); const a = Math.min(1, s.a * 1.3) * cl((s.sh - 0.55) * 4), lx = x1 + 20, room = W - lx - 1, gw = s.q > 0.5, wt = gw ? 600 : 500, fz = gw && s.l.big ? 24 : tight ? 15 : 17, tx = usd(s.r, true); if (a < 0.01) return;
      c.globalAlpha = a; c.fillStyle = gw ? (s.r < 0 ? '#F5927C' : '#F2F3F5') : lit(s.l, s.r) ?? (s.l.pop || s.l.tail ? '#F2F3F5' : '#AEB1B8'); c.font = `${wt} ${fz}px ${F}`; const tw = c.measureText(tx).width; if (tw > room) c.font = `${wt} ${Math.floor(((fz * room) / tw) * 10) / 10}px ${F}`; c.fillText(tx, lx, s.y + 1);   // a long number gets smaller, never cut
      c.font = `400 13px ${F}`; c.fillStyle = '#8B8E95'; const nx = tight ? lx + 73 : lx, nr = W - nx - 1; let nm = s.l.n; if (c.measureText(nm).width > nr) { while (nm.length > 3 && c.measureText(`${nm}\u2026`).width > nr) nm = nm.slice(0, -1); nm = `${nm.trimEnd()}\u2026`; } c.fillText(nm, nx, s.y + (tight ? 0.5 : 18)); c.globalAlpha = 1;
    });
    if (mv) wake(); else last = 0;
  }
  const s0 = (x: number) => Math.round(x) + 0.5, wake = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); }, days = () => get().D.length - 1;
  function pos(e: PointerEvent) {
    const r = box.getBoundingClientRect(), x = ((e.clientX - r.left) * W) / r.width, y = ((e.clientY - r.top) * H) / r.height, G = get(), x1 = W - RT; J0 = null; hx = x > x1 + 6 ? null : Math.max(0, x);
    if (G.near && R) { let best: string | null = null, bd = 26; if (hx != null) { const m = days(), J = Math.round(cl(hx / x1) * m); for (const l of G.L) { if (l.id === 'all' || l.dot) continue; const q = Math.abs(LB - ((l.v[J] - R[0]) / (R[1] - R[0])) * (LB - 34) - y); if (q < bd) { bd = q; best = l.id; } } } G.near(best); }
    wake();
  }
  const leave = () => { hx = null; J0 = null; const G = get(); G.near?.(null); G.at?.(null); wake(); };
  const mq = matchMedia('(prefers-reduced-motion: reduce)'), mch = () => { rm = less(); wake(); }; mq.addEventListener('change', mch);
  box.addEventListener('pointermove', pos); box.addEventListener('pointerdown', pos); box.addEventListener('pointerleave', leave);
  const ro = new ResizeObserver(wake), io = new IntersectionObserver((e) => { if (e[e.length - 1].isIntersecting) { seen = true; last = 0; wake(); } }, { threshold: 0.15 }); ro.observe(box); io.observe(box); void document.fonts?.ready.then(wake); wake();
  return {
    redraw: wake, leave,
    key(k) { const m = days(), J = J0 ?? (hx == null ? m : Math.round(cl(hx / (W - RT)) * m)), n = k === 'ArrowLeft' ? J - 1 : k === 'ArrowRight' ? J + 1 : k === 'Home' ? 0 : k === 'End' ? m : null; if (n == null) return false; J0 = Math.max(0, Math.min(m, n)); get().at?.(J0); wake(); return true; },
    stop() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); mq.removeEventListener('change', mch); box.removeEventListener('pointermove', pos); box.removeEventListener('pointerdown', pos); box.removeEventListener('pointerleave', leave); box.textContent = ''; },
  };
}
