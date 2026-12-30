// The story on the marketing page (the design's sunny-lines.js, 26 Dec 2026): one page that plays by itself for about
// 41 seconds. Four lines run through all five parts and never restart; the headline is typed and deleted as on Home.
// The lines are made up, only the 4% beside the one that climbs is real.
// mount(root, from): [data-h] headlines (words in data-t: | new line), [data-b] the paragraph of each, [data-foot] the
// small print, [data-again] the button, [data-room] and [data-cv] the canvases, [data-box] the page's width.
// A click goes on to the next part. `from` = the second to go on from (back from the login).
import { room as glow } from '../ui/Room';

const sin = Math.sin, INK = '228,229,232', LO = '#8B8E95', RED = '255,61,82', DROP = 0.105;
/* the colors of the sun by height: how high, then red, green, blue */
const SUN = [[0, 242, 36, 122], [0.16, 255, 58, 63], [0.42, 255, 122, 26], [0.72, 255, 196, 33], [1, 255, 236, 110]];
/* how long each headline stays, in seconds, and how far along the lines are when each one starts (and when all is done) */
const STAY = [7, 8, 9, 10], AT = [0.05, 0.25, 0.44, 0.64, 0.85], LAST = 7.4, OVER = 1.07;
const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), mix = (a: number, b: number, t: number) => a + (b - a) * t;
const io = (x: number) => { x = cl(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const hs = (i: number) => { const v = sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const ns = (x: number, k: number) => { const i = Math.floor(x); let t = x - i; t = t * t * (3 - 2 * t); return mix(hs(i + k * 13.7), hs(i + 1 + k * 13.7), t) - 0.5; };
const wig = (x: number, k: number) => (ns(x * 13, k) * 0.5 + ns(x * 31, k + 40) * 0.28 + ns(x * 74, k + 80) * 0.14) * cl(x * 14);

interface Line { f: (x: number) => number; al: number; wd: number; up?: 1; down?: 1 }
/* how high each line is at x, in parts of the height */
const L: Line[] = [
  { f: (x) => 0.02 * sin(cl(x / 0.34) * 3.14) - DROP * Math.pow(cl((x - 0.2) / 0.8), 1.35) + wig(x, 63) * 0.034, al: 0.62, wd: 2, down: 1 },
  { f: (x) => 0.018 * x + wig(x, 7) * 0.026, al: 0.55, wd: 2 },
  { f: (x) => 0.145 * x + wig(x, 19) * 0.03, al: 0.78, wd: 2.2 },
  /* slow at first, with rests and small steps back on the way. It goes on past the end of the others and leaves at the top */
  { f: (x) => { const d = Math.max(0, x - 0.44) / 0.63, e = (Math.exp(4.1 * d) - 1) / (Math.exp(4.1) - 1); return -0.018 * sin(cl(x / 0.5) * 5.4) + 0.03 * x + wig(x, 31) * 0.036 * (1 - cl(d * 1.4) * 0.7) + 0.94 * e * (1 + (0.36 * ns(x * 27, 55) + 0.2 * ns(x * 58, 71) + 0.07 * ns(x * 120, 90)) * (1 - 0.8 * io((d - 0.8) / 0.2))); }, al: 1, wd: 2.6, up: 1 },
];
/* the one label, beside the line that climbs, at the end (Bessembinder, 2018): on a wide screen, and on a phone */
const WIDE = ['About 4% of stocks', 'created all of the market’s', 'gain above Treasury bills,', '1926 to 2016'];
const SLIM = ['About 4%', 'of stocks created', 'all of the market’s', 'gain above', 'Treasury bills,', '1926 to 2016'];

interface Part { h: HTMLElement; a: HTMLElement; c: HTMLElement; z: HTMLElement; b: HTMLElement; n: number; o: number; k: number; T: string }
export function mount(root: HTMLElement, from: number | null = null) {
  const q = <T extends HTMLElement>(n: string) => root.querySelector<T>(`[data-${n}]`)!, all = (n: string) => [...root.querySelectorAll<HTMLElement>(`[data-${n}]`)];
  const cv = q<HTMLCanvasElement>('cv'), back = q<HTMLCanvasElement>('room'), foot = q('foot'), again = q('again'), box = q('box'), c = cv.getContext('2d')!, sheet = document.createElement('canvas');
  let W = 0, H = 0, z = 1, last = 0, raf = 0, dead = false, ph = false, base = 0.68, x0 = 0, x1 = 0, u = 0, clock = 0, gone = 1, wipe = 0, shown = false, rt = 0;
  const rm = matchMedia('(prefers-reduced-motion: reduce)').matches, ST = [0];
  STAY.forEach((s, i) => ST.push(ST[i] + s));
  const N = ST.length, END = ST[N - 1] + LAST;
  if (rm) clock = END;   /* less motion: the last part, still */
  const bs = all('b');
  const PG: Part[] = all('h').map((h, i) => {
    const s = document.createElement('span'), a = document.createElement('span'), cr = document.createElement('span'), cc = document.createElement('span'), r = document.createElement('span');
    h.textContent = ''; s.setAttribute('aria-hidden', 'true'); s.style.whiteSpace = 'pre-line';
    cr.style.cssText = 'position:relative;display:inline-block;width:0;height:.9em;vertical-align:-.12em';
    cc.style.cssText = `position:absolute;left:4px;top:0;width:1.5px;height:100%;border-radius:1px;background:${LO}`;
    r.style.visibility = 'hidden'; cr.appendChild(cc); s.append(a, cr, r); h.appendChild(s);
    return { h, a, c: cc, z: r, b: bs[i], n: -1, o: -1, k: -1, T: '' };
  });
  let cur = 0, mode: 'in' | 'out' = 'in', tt = -0.5, n0 = 0, o0 = 0;

  function size() {
    const a = root.clientWidth, b = root.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
    if ((a === W && b === H && d === z) || !a || !b) return;
    const first = !W, moved = a !== W || b !== H;
    W = a; H = b; z = d; ph = W < 760;
    PG.forEach((P) => { P.T = P.h.dataset.t!.replace(/\|/g, '\n').replace(/~/g, ph ? ' ' : '\n'); P.n = -1; });
    cv.width = Math.round(W * z); cv.height = Math.round(H * z);
    const rh = Math.round(H * 1.12), light = () => { back.width = W; back.height = rh; back.getContext('2d')!.drawImage(glow(W, rh, '#101113'), 0, 0); };
    back.style.height = `${rh}px`;
    /* the glow is worked out point by point: while a window is being dragged the old one stretches, and it is redrawn once at rest */
    if (first) light(); else if (moved) { clearTimeout(rt); rt = window.setTimeout(() => { if (!dead) light(); }, 120); }
    fit();
  }
  function fit() {
    const R = root.getBoundingClientRect(), r = box.getBoundingClientRect(), p = parseFloat(getComputedStyle(box).paddingLeft) || 0;
    x0 = r.left - R.left + p; x1 = r.right - R.left - p; x1 -= ph ? 126 : 250;
    base = Math.min((again.getBoundingClientRect().top - R.top - (ph ? 22 : 30)) / H, (foot.getBoundingClientRect().top - R.top - (ph ? 18 : 28)) / H - DROP);
  }
  const rgb = (a: number) => `rgba(${INK},${a.toFixed(3)})`;
  /* the line that climbs has the colors of the logo's sun (Nik, 29 December). They belong to the height: pink, red, orange, gold */
  const sun = (h: number, a: number) => { h = cl(h); let i = 0; while (i < 3 && h > SUN[i + 1][0]) i++; const A = SUN[i], B = SUN[i + 1], t = (h - A[0]) / (B[0] - A[0]); return `rgba(${[1, 2, 3].map((k) => Math.round(mix(A[k], B[k], t))).join(',')},${a.toFixed(3)})`; };
  const high = (y: number) => (base * H - y) / (base * H - H * 0.06);
  const sky = (a: number, low = false) => { const g = c.createLinearGradient(0, base * H, 0, H * 0.06); g.addColorStop(0, sun(0, 0)); g.addColorStop(0.035, sun(0, 0)); for (let i = 0; i <= 10; i++) g.addColorStop(0.1 + (0.9 * i) / 10, sun(0.1 + (0.9 * i) / 10 - 0.06, a * (low ? 0.35 + (0.65 * i) / 10 : 1))); return g; };
  function line(l: Line, to: number, al: number) {
    if (al < 0.012 || to < 0.002) return;
    const S = 420, P = new Path2D(), span = x1 - x0, tip = (a: number) => (l.up ? sun(high(Y), a) : `rgba(${RED},${a.toFixed(3)})`);
    const pa = l.up ? io((to - 0.66) / 0.1) : l.down ? io((to - 0.55) / 0.2) : 0;
    let X = x0, Y = 0, s: CanvasGradient;
    /* the points stand on a fixed grid and only the last one moves, so the part already drawn never trembles */
    for (let b = 0; ; b++) { const x = Math.min(to, (b * OVER) / S); X = x0 + x * span; Y = (base - l.f(x)) * H; if (b) P.lineTo(X, Y); else P.moveTo(X, Y); if (x >= to) break; }
    if (l.up) {   /* the soft light under it, faded at both ends */
      const sw = Math.ceil(W / 3), sh = Math.ceil(H / 3), o = sheet.getContext('2d')!, F = new Path2D(P);
      const fd = (a: number, b: number, ca: string, cz: string) => { const g = o.createLinearGradient(a, 0, b, 0); g.addColorStop(0, ca); g.addColorStop(1, cz); o.fillStyle = g; o.fillRect(0, 0, W, H); };
      if (sheet.width !== sw || sheet.height !== sh) { sheet.width = sw; sheet.height = sh; }
      o.setTransform(sw / W, 0, 0, sh / H, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, H);
      F.lineTo(X, H); F.lineTo(x0, H); F.closePath();
      const g = o.createLinearGradient(0, Math.max(0, Y - 20), 0, H * (base + 0.06)); g.addColorStop(0, rgb(0.17 * al)); g.addColorStop(1, rgb(0)); o.fillStyle = g; o.fill(F);
      o.globalCompositeOperation = 'destination-in'; fd(x0, x0 + (X - x0) * 0.5, 'rgba(0,0,0,0)', '#000'); fd(X - (X - x0) * 0.2, X, '#000', 'rgba(0,0,0,0)');
      if (pa > 0.01) { o.globalCompositeOperation = 'source-atop'; o.fillStyle = sky(pa * 0.85, true); o.fillRect(0, 0, W, H); }
      c.drawImage(sheet, 0, 0, W, H);
    }
    s = c.createLinearGradient(x0, 0, X, 0); s.addColorStop(0, rgb(al * 0.06)); s.addColorStop(0.35, rgb(al * 0.45)); s.addColorStop(1, rgb(al));
    c.strokeStyle = s; c.lineWidth = l.wd; c.lineJoin = c.lineCap = 'round'; c.stroke(P);
    if (pa > 0.01) {
      if (l.up) s = sky(pa * al); else { s = c.createLinearGradient(x0, 0, X, 0); s.addColorStop(0.72, tip(0)); s.addColorStop(1, tip(pa * al)); }
      c.strokeStyle = s; c.stroke(P);
      s = c.createRadialGradient(X, Y, 0, X, Y, 22); s.addColorStop(0, tip(0.38 * pa * al)); s.addColorStop(1, tip(0)); c.fillStyle = s; c.fillRect(X - 22, Y - 22, 44, 44);
    }
    const dot = (r: number, f: string) => { c.fillStyle = f; c.beginPath(); c.arc(X, Y, r, 0, 7); c.fill(); };
    dot(10, rgb(al * 0.14 * (1 - pa))); c.globalAlpha = Math.min(1, al * 3); dot(4.5, 'rgb(20,21,23)'); c.globalAlpha = 1; dot(4.5, rgb(al)); if (pa > 0.01) dot(5, tip(pa * al));
  }
  function tag(a: number) {
    if (a < 0.01) return;
    const T = ph ? SLIM : WIDE, l = L[3], lh = ph ? 16 : 18; let k = OVER, Y = Math.max(ph ? 146 : 112, H * 0.17);
    for (; k > 0.5; k -= 0.002) if ((base - l.f(k)) * H > Y - 26) break;
    const X = x0 + k * (x1 - x0) + (ph ? 13 : 22);
    c.globalAlpha = a; c.textBaseline = 'middle'; c.textAlign = 'left'; Y -= ((T.length - 1) * lh + 2) / 2;
    T.forEach((t, i) => { c.font = i ? `400 ${ph ? 12 : 14}px Inter,system-ui,sans-serif` : `500 ${ph ? 16 : 18}px Inter,system-ui,sans-serif`; c.fillStyle = i ? LO : '#FFC421'; c.fillText(t, X, Y + (i ? 3 + i * lh : 0)); });
    c.globalAlpha = 1;
  }
  function draw() { c.setTransform(z, 0, 0, z, 0, 0); c.clearRect(0, 0, W, H); L.forEach((l) => line(l, l.up ? u : Math.min(1, u), l.al * gone)); tag(gone * io((u - OVER + 0.012) / 0.012)); }
  function show(P: Part, n: number, b: number, k: number) {
    n = Math.max(0, Math.min(P.T.length, Math.round(n)));
    if (P.n !== n) { P.n = n; P.a.textContent = P.T.slice(0, n); P.z.textContent = P.T.slice(n); }
    if (P.o !== b) { P.o = b; P.b.style.opacity = b.toFixed(3); }
    if (P.k !== k) { P.k = k; P.c.style.opacity = String(k); }
  }
  function only(j: number) { PG.forEach((P, i) => { P.h.style.visibility = P.b.style.visibility = i === j ? 'visible' : 'hidden'; if (i !== j) show(P, 0, 0, 0); }); }
  function step() { for (let i = N - 1; i > 0; i--) if (clock >= ST[i]) return i; return 0; }
  function words(dt: number) {
    const want = wipe ? 0 : step(), P = PG[cur], len = P.T.length, cps = Math.max(30, len / 1.5);
    if (P.n < 0) only(cur);
    if (rm) { if (want !== cur) { cur = want; only(cur); } show(PG[cur], 999, 1, 0); return; }
    if (mode === 'in' && want !== cur) { mode = 'out'; tt = 0; n0 = P.n; o0 = P.o; }
    tt += dt;
    if (mode === 'out') { const d = Math.max(0.2, Math.min(0.55, n0 / 80)); show(P, n0 * (1 - tt / d), o0 * (1 - cl(tt / 0.35)), 1); if (tt >= d + 0.1) { cur = want; only(cur); mode = 'in'; tt = 0; } return; }
    const m = tt * cps, done = tt - len / cps; show(P, m + sin(m * 1.7) * 0.45, io((tt - 0.55) / 0.8), done > 1.3 ? 0 : done > 0 ? (Math.floor(done / 0.3) % 2 ? 0 : 1) : 1);
  }
  /* where the lines should be now */
  function goal() { const i = step(); return i === N - 1 ? mix(AT[i], OVER + 0.004, cl((clock - ST[i]) / LAST)) : mix(AT[i], AT[i + 1], (clock - ST[i]) / STAY[i]); }
  function frame(ts: number) {
    raf = 0; if (dead || !cv.isConnected) return;
    size(); const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; if (!W) { wake(); return; }
    if (wipe) { wipe += dt; gone = 1 - io(wipe / 0.5); if (wipe > 0.75) { wipe = 0; gone = 1; u = 0; clock = 0; } } else { clock = rm ? clock : Math.min(END + 2, clock + dt); u = rm ? goal() : mix(u, goal(), 1 - Math.exp(-dt * 3.2)); }
    words(dt); draw();
    const e = clock >= END && !wipe && !rm; if (shown !== e) { shown = e; again.style.opacity = e ? '1' : '0'; again.style.visibility = e ? 'visible' : 'hidden'; }
    if ((rm || clock >= END + 2) && !wipe) { last = 0; return; }
    wake();
  }
  function wake() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  function go(j: number) { j = Math.max(0, Math.min(N - 1, j)); if (wipe || j === step()) return; if (j < step()) u = Math.min(u, AT[j] + 0.02); clock = rm ? (j === N - 1 ? END : ST[j + 1] - 0.01) : ST[j]; wake(); }
  const play = () => { if (rm || wipe) return; wipe = 0.001; wake(); };
  const click = (e: MouseEvent) => { if (!(e.target as Element).closest('button')) go(step() + 1); };
  const key = (e: KeyboardEvent) => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (e.key === 'ArrowRight') go(step() + 1); if (e.key === 'ArrowLeft') go(step() - 1); };
  if (from != null && !rm) { clock = Math.max(0, Math.min(END + 2, from)); u = goal(); cur = step(); tt = clock - ST[cur] - (cur ? 0.65 : 0.5); }
  root.addEventListener('click', click); again.addEventListener('click', play); document.addEventListener('keydown', key);
  document.fonts?.ready.then(() => { if (!dead && W) { fit(); wake(); } });
  const ro = new ResizeObserver(wake); ro.observe(root); wake();
  return {
    at: () => clock,
    stop() { dead = true; cancelAnimationFrame(raf); clearTimeout(rt); ro.disconnect(); root.removeEventListener('click', click); again.removeEventListener('click', play); document.removeEventListener('keydown', key); },
  };
}
