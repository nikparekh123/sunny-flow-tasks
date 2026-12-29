// The chart at the top of a company's page, from the design's company-banner.js: the price rests with the past year's line.
// Then it is deleted, the story is typed in its place, the price moves to the small line, and the chart changes to what the
// words are about. Five stories run one into the next, then the price comes back once. A click brings the next one.
// Every line is real data, so nothing is added to make it look lively.
import { MINUS, pct, price as money, usd } from '../lib/fmt';

/** [name, values evenly over the time shown, unit, 1 = a level that does not move]. A unit that starts with = is the text beside the line's end */
export type BLine = [string, number[], string, 1?];
export interface BStory { k: string; w: string; c: 'g' | 'r' | 'y' | 'w'; l: BLine[]; q: string; to?: number }
export interface BState { id: string; value: string; today: string; you: [string, number[]]; st: BStory[] }

const HI = '#E4E5E8', LO = '#8B8E95', CY = 17, F = 'Inter, system-ui, sans-serif', S0 = 3.7, S1 = 15.1;
const NEON: Record<string, string> = { g: '0,236,160', r: '255,61,82', y: '255,240,0' };
const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), mix = (a: number, z: number, t: number) => a + (z - a) * t;
const io = (v: number) => { const x = cl(v); return x * x * x * (x * (x * 6 - 15) + 10); };
interface Ln { n: string; P: [number, number][]; u: string; v: string; old: boolean; lo: number; hi: number }
const made = new WeakMap<object, Ln>();
/** A line ready to draw: its points in time, its lowest and highest. `to` = where today is when the story goes on into the future:
    the first line goes on to where the words take it, the others stay where they are now. */
function ready(l: BLine, to?: number, stay?: boolean): Ln {
  const was = made.get(l); if (was) return was;
  const v = l[1], n = v.length, P: [number, number][] = l[3] ? [[0, v[0]], [1, v[0]]] : to && stay ? [...v.map((y, i) => [(i / (n - 1)) * to, y] as [number, number]), [to + 0.01, v[n - 1]], [1, v[n - 1]]] : to ? [...v.slice(0, -1).map((y, i) => [n > 2 ? (i / (n - 2)) * to : to, y] as [number, number]), [mix(to, 1, 0.5), mix(v[n - 2], v[n - 1], 0.45)], [1, v[n - 1]]] : v.map((y, i) => [i / (n - 1), y]);
  const o = { n: l[0], P, u: l[2] === '%' || l[2][0] === '=' ? '' : l[2], v: l[2][0] === '=' ? l[2].slice(1) : '', old: !!l[3], lo: Math.min(...v), hi: Math.max(...v) };
  made.set(l, o); return o;
}
const val = (s: Ln, at: number) => {
  const P = s.P, x = cl(at); if (s.old) return P[0][1];
  let i = 0, z = P.length - 2; while (i < z) { const m = (i + z + 1) >> 1; if (P[m][0] < x) i = m; else z = m - 1; }
  const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], h = c[0] - b[0], t = (x - b[0]) / h, m0 = c[0] === a[0] ? 0 : ((c[1] - a[1]) / (c[0] - a[0])) * h, m1 = d[0] === b[0] ? 0 : ((d[1] - b[1]) / (d[0] - b[0])) * h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[1] + (t3 - t2) * m1;
};
/** The number beside the end of a line, in the line's own unit. */
const lab = (s: Ln, v: number) => { const a = Math.abs(v), m = v < 0 ? MINUS : ''; return s.u === 'B' && a < 0.0995 ? `${m}$${Math.round(a * 1000)}M` : s.u === 'B' ? `${m}$${a >= 100 ? Math.round(a) : a.toFixed(1)}B` : s.u === 'M' ? `${m}$${Math.round(a)}M` : s.u === '$' ? money(v) : s.u === 'm' ? `${m}${a.toFixed(1).replace(/\.0$/, '')}M` : s.u === 'c' ? `${m}${Math.round(a).toLocaleString('en-US')}` : s.u === 'p' ? `${m}${a.toFixed(1).replace(/\.0$/, '')}%` : s.u ? `${m}${a.toFixed(+s.u)}%` : pct(v); };
const el = (tag: string, css: string, to?: HTMLElement) => { const e = document.createElement(tag); e.style.cssText = css; to?.appendChild(e); return e; };
const put = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };
const full = (s: string) => (s && !/[.!?]$/.test(s) ? `${s}.` : s);
const add = (s: string, q: number, a: number, cps: number) => { const n = (q - a) * cps; return s.slice(0, Math.max(0, Math.floor(n + Math.sin(n * 1.7) * 0.45))); };
const del = (s: string, q: number, a: number, cps: number) => s.slice(0, Math.max(0, s.length - Math.max(0, Math.floor((q - a) * cps))));
/** One line of text: the old one is deleted, the new one is typed, and later the other way round. */
const swap = (o: string, nw: string, z: string, q: number, A: number[]): [string, 0 | 1] => (q < A[0] ? [o, 0] : q < A[1] ? [del(o, q, A[0], A[4]), 0] : q < A[2] ? [add(nw, q, A[1], A[5]), 1] : q < A[3] ? [del(nw, q, A[2], 46), 1] : [add(z, q, A[3], A[4]), 0]);
export const say = (s: BState) => s.st.map((x) => `${x.w}.`).join(' ');

export interface Banner { next: () => void; go: (t: number, n?: number) => void; wake: () => void; hold: (on: boolean) => void; stop: () => void }
export function mount(box: HTMLElement, get: () => BState): Banner {
  box.textContent = '';
  const cv = el('canvas', 'position:absolute;inset:0;width:100%;height:100%', box) as HTMLCanvasElement, c = cv.getContext('2d')!, w = el('div', 'position:absolute;left:0;right:0;top:0', box), sheet = document.createElement('canvas'), B0 = 60, B1 = 44, TOP = 134;
  cv.setAttribute('aria-hidden', 'true'); w.setAttribute('aria-hidden', 'true');
  const r1 = el('div', `display:flex;align-items:center;height:68px;line-height:68px;font-variant-numeric:tabular-nums;color:${HI};white-space:pre;font-weight:500`, w), big = el('span', '', r1), c1 = el('span', `display:inline-block;width:1.5px;border-radius:1px;flex:none;background:${LO};height:42px;margin-left:4px`, r1);
  const r2 = el('div', `display:flex;align-items:center;height:24px;line-height:24px;font-size:17px;font-variant-numeric:tabular-nums;color:${LO};white-space:pre`, w), sm = el('span', 'flex:none', r2), ar = el('span', 'flex:none', r2), s2 = el('span', 'overflow:hidden;text-overflow:ellipsis', r2);
  // where we are: story n and its own clock q. The first starts from the price (q 0), the others start typing at once (S0).
  // The last goes back to the price (q 17), the others stop when their words are gone (S1)
  let L = 1;
  const first = (n: number) => n % L === 0, last = (n: number) => n % L === L - 1, len = (n: number) => (last(n) ? CY : S1) - (first(n) ? 0 : S0);
  const begin = (n: number) => { let t = 0; for (let i = 0; i < n; i++) t += len(i); return t; };
  const at = (u: number): [number, number] => { const g = begin(L); let n = Math.floor(u / g) * L, t = u - Math.floor(u / g) * g; while (t >= len(n)) { t -= len(n); n++; } return [n, t + (first(n) ? 0 : S0)]; };
  let pos: [number, number] = [0, 0], u = 0, then = 0, vis = false, raf = 0, dead = false, held = false, z = 1, W = 0, H = 0, was = '', still = 0;
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches, fits = new Map<string, number>();
  const fit = (t: string) => { if (!W) return B1; const k = t + W; let v = fits.get(k); if (!v) { c.save(); c.font = `500 ${B1}px ${F}`; v = Math.max(16, Math.min(B1, Math.floor(((B1 * (W - 8)) / (c.measureText(t).width || 1)) * 1.02))); c.restore(); if (fits.size > 60) fits.clear(); fits.set(k, v); } return v; };
  const size = () => { const d = Math.min(3, Math.max(2, window.devicePixelRatio || 1)), a = box.clientWidth, b = box.clientHeight; if (a === W && b === H && d === z) return; W = a; H = b; z = d; cv.width = Math.round(W * z); cv.height = Math.round(H * z); };
  const rgb = (a: number) => `rgba(228,229,232,${a.toFixed(3)})`;
  function line(f: (x: number) => number, to: number, x0: number, x1: number, X: (x: number) => number, Y: (y: number) => number, al: number, wd: number, fill: number, pop: string, pa: number, dash?: boolean, from?: number): [number, number] {
    const N = 220, p = new Path2D(); let xe = 0, ye = 0, st = 0;
    for (let i = 0; i <= N; i++) { const x = i / N; if (x > to) break; if (from && x < from) continue; xe = X(x); ye = Y(f(x)); if (st++) p.lineTo(xe, ye); else p.moveTo(xe, ye); }
    if (to < 1) { xe = X(to); ye = Y(f(to)); p.lineTo(xe, ye); }
    if (fill > 0.003) {
      const sw = Math.ceil(W / 3), sh = Math.ceil(H / 3), o = sheet.getContext('2d')!, q = new Path2D(p);
      const fd = (a: number, b: number, ca: string, cz: string) => { const g = o.createLinearGradient(a, 0, b, 0); g.addColorStop(0, ca); g.addColorStop(1, cz); o.fillStyle = g; o.fillRect(0, 0, W, H); };
      if (sheet.width !== sw || sheet.height !== sh) { sheet.width = sw; sheet.height = sh; }
      o.setTransform(sw / W, 0, 0, sh / H, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, H); q.lineTo(xe, H); q.lineTo(x0, H); q.closePath();
      const g = o.createLinearGradient(0, TOP - 20, 0, H); g.addColorStop(0, rgb(fill)); g.addColorStop(1, rgb(0)); o.fillStyle = g; o.fill(q);
      o.globalCompositeOperation = 'destination-in'; fd(x0, x0 + (x1 - x0) * 0.5, 'rgba(0,0,0,0)', '#000'); fd(xe - 90, xe, '#000', 'rgba(0,0,0,0)'); c.drawImage(sheet, 0, 0, W, H);
    }
    let s = c.createLinearGradient(x0, 0, x1, 0); s.addColorStop(0, rgb(al * 0.06)); s.addColorStop(0.35, rgb(al * 0.45)); s.addColorStop(1, rgb(al));
    c.strokeStyle = dash ? rgb(al) : s; c.lineWidth = wd; c.lineJoin = c.lineCap = 'round'; if (dash) c.setLineDash([0.1, 6]); c.stroke(p); c.setLineDash([]);
    if (pop && pa > 0.01) { s = c.createLinearGradient(x0, 0, x1, 0); s.addColorStop(0.72, `rgba(${NEON[pop]},0)`); s.addColorStop(1, `rgba(${NEON[pop]},${pa.toFixed(3)})`); c.strokeStyle = s; c.stroke(p); }
    return [xe, ye];
  }
  const range = (A: Ln[], zero: boolean): [number, number] => { let a = zero ? 0 : 1e9, b = zero ? 0 : -1e9; for (const s of A) { if (s.lo < a) a = s.lo; if (s.hi > b) b = s.hi; } return a === b ? [a - 1, b + 1] : [a, b]; };
  let yl: { of: unknown; ln: Ln } | null = null;
  interface Tag { x: number; y: number; a: number; da: number; n: string; v: string; q?: string; k?: 1; cmp?: boolean; dim?: boolean; old?: boolean; pop?: string; lit?: number; l: number; L: string[]; ex: number }
  function draw(S: BState) {
    if (yl?.of !== S.you) yl = { of: S.you, ln: ready([S.you[0], S.you[1], '%']) };
    const you = yl.ln; L = Math.max(1, S.st.length); pos = at(u);
    const none = !S.st.length, n = rm ? Math.max(0, still - 1) : pos[0], q = none || (rm && !still) ? 1 : rm ? 12 : pos[1], F1 = first(n), F2 = last(n), N: BStory = S.st[n % L] ?? { k: '', w: '', c: 'w', l: [], q: '' }, says = full(N.w), few = N.l.slice(0, 4).map((l, j) => ready(l, l[3] ? undefined : N.to, !!j));
    const unit = few[0]?.u ?? '', cmp = few.length > 1 || !unit, bz = (q > 3 && q < 6.4) || (q > 14 && q < 15.8), ca = none || rm || q < 2.6 || q > 16.3 ? 0 : bz || q % 1.1 < 0.6 ? 1 : 0;
    const T = swap(S.value, says, F2 ? S.value : '', q, [3, 3.7, 14, 15.1, 14, 19]), tx = T[1] || (!F2 && q > 14) ? 1 : 0;
    put(big, T[0]); r1.style.fontSize = `${tx ? fit(says) : B0}px`; r1.style.letterSpacing = tx ? '-.025em' : '-.035em'; c1.style.opacity = String(ca);
    // the small line: how the day is going. Only its arrow is bright
    const tl = swap(S.today, `${S.value}  ${S.today}`, S.today, F1 || q > 9 ? (F2 || q < 14 ? q : 9) : 9, [3, 3.7, 14.3, 15.1, 60, 40])[0], ai = tl.search(/[▲▼]/);
    put(sm, ai < 0 ? tl : tl.slice(0, ai)); put(ar, ai < 0 ? '' : tl.charAt(ai)); put(s2, ai < 0 ? '' : tl.slice(ai + 1)); ar.style.color = tl.charAt(ai) === '▼' ? `rgb(${NEON.r})` : `rgb(${NEON.g})`;
    const m = none ? 0 : (F1 ? io((q - 3.4) / 1.9) : 1) * (F2 ? 1 - io((q - 14.1) / 1.5) : 1), k2 = (F1 ? 1 : io((q - 3.6) / 0.4)) * (F2 ? 1 : 1 - io((q - 14.1) / 0.9)), M2 = m * k2, grow = q < 14 ? io((q - 3.7) / 5.6) : 1;
    const x0 = 0, x1 = W - 150, bot = H - 34, X = (x: number) => mix(x0, x1, x), [a, b] = range([you], true), fr = (s: number, un?: unknown) => (un ? 0.98 : Math.max(0.7, Math.min(1, 0.66 + s * 0.06))), tall = bot - TOP, h1 = tall * fr(b - a), t1 = TOP + (tall - h1) * 0.55, Y = (y: number) => t1 + h1 - ((y - a) / (b - a)) * h1;
    const RO = few.length ? range(few, !unit) : [0, 1], pd = unit ? (RO[1] - RO[0]) * 0.12 : 0, h2 = tall * fr(RO[1] - RO[0], unit), t2 = TOP + (tall - h2) * 0.55, YO = (y: number) => t2 + h2 - ((y - RO[0] + pd) / (RO[1] - RO[0] + pd * 2)) * h2, tags: Tag[] = [], tag = (g: Omit<Tag, 'l' | 'L' | 'ex'>) => { tags.push({ ...g, l: 0, L: [], ex: 0 }); };
    c.setTransform(z, 0, 0, z, 0, 0); c.clearRect(0, 0, W, H); c.lineWidth = 1;
    const base = (y: number, al: number) => { if (al < 0.01) return; c.strokeStyle = `rgba(139,142,149,${(0.2 * al).toFixed(3)})`; c.beginPath(); c.moveTo(x0, Math.round(y) + 0.5); c.lineTo(x1, Math.round(y) + 0.5); c.stroke(); };
    base(Y(0), 1 - m); if (!unit && few.length) base(YO(0), M2);
    const pa = mix(1, 0, m);
    if (pa > 0.002) { const E = line((x) => val(you, x), 1, x0, x1, X, Y, pa, mix(2.75, 1.8, m), 0.1 * (1 - m), '', 0); tag({ x: E[0], y: E[1], a: pa, da: pa, n: you.n, v: pct(you.P[you.P.length - 1][1]) }); }
    if (M2 > 0.002) few.forEach((s, j) => {
      const old = s.old, lit = io((grow - 0.8) / 0.2) * M2, pop = j || N.c === 'w' ? '' : N.c, sp = (!old && N.to) || 0;
      let al = M2 * (j ? (old ? 0.5 : cmp ? [1, 0.7, 0.5, 0.36][j] : 0.66) : 1); if (old) al *= io(grow / 0.35);
      const to = old ? 1 : Math.max(0.002, grow); let p = line((x) => val(s, x), sp ? Math.min(to, sp) : to, x0, x1, X, YO, al, j && cmp ? 2 : 2.75, old || (cmp && j) ? 0 : (j ? 0.03 : 0.1) * M2, sp ? '' : pop, lit, old);
      if (sp) {
        const nx = X(sp), ny = YO(val(s, sp)); if (to > sp) p = line((x) => val(s, x), to, x0, x1, X, YO, al * 0.9, 2.5, 0, '', 0, true, sp);
        const na = io((grow - sp) / 0.12) * M2; if (na > 0.01 && !j) { c.fillStyle = rgb(na); c.beginPath(); c.arc(nx, ny, 4, 0, 7); c.fill(); c.globalAlpha = na; c.font = `400 14px ${F}`; c.textAlign = 'left'; c.fillStyle = LO; c.fillText('today', nx + 9, ny + 21); c.globalAlpha = 1; }
      }
      tag({ x: p[0], y: p[1], a: M2 * io((grow - 0.86) / 0.14), da: al, old, n: s.n, q: cmp && !j ? N.q : '', v: s.v || lab(s, grow >= 1 ? s.P[s.P.length - 1][1] : val(s, grow)), k: 1, cmp, dim: cmp && !!j, pop, lit });
    });
    for (const g of tags) {
      if (g.da < 0.01 || g.old) continue; const col = g.pop ? NEON[g.pop] : '';
      if (col && g.lit! > 0.01) { const h = c.createRadialGradient(g.x, g.y, 0, g.x, g.y, 22); h.addColorStop(0, `rgba(${col},${(0.38 * g.lit!).toFixed(3)})`); h.addColorStop(1, `rgba(${col},0)`); c.fillStyle = h; c.fillRect(g.x - 22, g.y - 22, 44, 44); } else { c.fillStyle = rgb(g.da * 0.14); c.beginPath(); c.arc(g.x, g.y, 10, 0, 7); c.fill(); }
      c.fillStyle = 'rgb(20,21,23)'; c.globalAlpha = Math.min(1, g.da * 3); c.beginPath(); c.arc(g.x, g.y, 4.5, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = rgb(g.da); c.beginPath(); c.arc(g.x, g.y, 4.5, 0, 7); c.fill();
      if (col) { c.fillStyle = `rgba(${col},${g.lit!.toFixed(3)})`; c.beginPath(); c.arc(g.x, g.y, 5, 0, 7); c.fill(); }
    }
    // the names beside the ends: long words go on to another line, and labels that meet are moved apart
    const P = tags.filter((g) => g.a > 0.01).sort((p, r) => p.y - r.y), room = W - x1 - 22; c.font = `400 14px ${F}`;
    for (const g of P) { g.l = g.y; const nm = g.cmp ? [g.n, g.q ?? ''] : g.n.split(', '); for (const t of nm) { if (!t) continue; let r = ''; for (const wd of t.split(' ')) { if (r && c.measureText(`${r} ${wd}`).width > room) { g.L.push(r); r = wd; } else r = r ? `${r} ${wd}` : wd; } g.L.push(r); } g.ex = Math.max(0, g.L.length - (nm[1] ? 2 : 1)) * 16; }
    for (let it = 0; it < 30; it++) for (let j = 1; j < P.length; j++) { const ov = ((P[j].cmp && P[j - 1].cmp ? (P[j - 1].q ? 58 : 42) : 54) + P[j - 1].ex) * Math.min(1, P[j].a * 1.6, P[j - 1].a * 1.6) - (P[j].l - P[j - 1].l); if (ov > 0) { P[j].l += ov / 2; P[j - 1].l -= ov / 2; } }
    const end = P[P.length - 1], lo = end ? end.l + (end.cmp && !end.q ? 24 : 40) + end.ex - (H - 2) : 0; if (lo > 0) for (const g of P) g.l -= lo;
    c.textAlign = 'left';
    for (const g of P) {
      const lx = x1 + 20; c.globalAlpha = g.a; c.font = `500 20px ${F}`; c.fillStyle = g.dim ? '#AEB1B8' : HI; c.fillText(g.v, lx, g.l + 1);
      if (g.pop && g.lit! > 0.01) { c.globalAlpha = g.a * g.lit!; c.fillStyle = `rgb(${NEON[g.pop]})`; c.fillText(g.v, lx, g.l + 1); c.globalAlpha = g.a; }
      c.fillStyle = LO; c.font = `400 14px ${F}`; g.L.forEach((t, i) => c.fillText(t, lx, g.l + 18 + i * 16)); c.globalAlpha = 1;
    }
  }
  function frame(ts: number) {
    raf = 0; if (dead) return; if (held) { then = 0; return; } size(); const S = get();
    if (S.id !== was) { was = S.id; u = 0; still = 0; }
    u += then ? Math.min(0.05, (ts - then) / 1000) : 0; then = ts; if (W && H) draw(S);
    if (vis && !rm && S.st.length) raf = requestAnimationFrame(frame); else then = 0;
  }
  const wake = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
  const ob = new IntersectionObserver((e) => { vis = e[e.length - 1].isIntersecting; if (vis) { then = 0; wake(); } }), ro = new ResizeObserver(wake); ob.observe(box); ro.observe(box);
  document.fonts?.ready.then(() => { fits.clear(); wake(); });
  return {
    next() { if (rm) still = still >= L ? 0 : still + 1; else { const [n, q] = pos; if (first(n) && q < 2.9) u += 2.9 - q; else if (q < 14 && !last(n)) u += 14 - q; else if (last(n)) u += CY - q + 2.4; } wake(); },
    go(t, n) { u = n == null ? t : begin(n) + t - (first(n) ? 0 : S0); wake(); }, wake, hold(on) { if (held !== on) { held = on; if (!on) wake(); } }, stop() { dead = true; cancelAnimationFrame(raf); ob.disconnect(); ro.disconnect(); },
  };
}
