// The day as one line (Right now, Nik 29 December 2026), in the measures of his design's right-now.js. Every point on it was measured: his account's
// readings, five-minute prices of the markets. Dots are moments, rings are what still comes. The mouse or a finger on the line goes back in time.
import { less } from '../lib/motion';

export interface Moment1 { m: number; k: string; n: string; t: string; s: string; v: number | null; p: number | null; tc?: 1; w?: string; /** good for him: his whole position is up */ g?: 0 | 1 }
/** The few gray words of what happened, with a dot: green when it was good for him. */
export interface Ev { t: string; g: 0 | 1 }
/** The list that adds up: every row is the whole position, and all rows together are exactly the change at the top. */
export interface Made {
  by: string; rows: { k: string; n: string; sh: number; op: number; v: number; p: number | null; only: string; ev: Ev | null }[]; hedge: { v: number; ev: Ev | null } | null;
  rest: { c: number; v: number; L: { k: string; n: string; v: number }[]; few: number; fv: number }; also: { k: string; n: string; t: string; g: 0 | 1; p: number | null }[];
}
export interface Now {
  /** `past` is a saved day, finished */ when: 'open' | 'quiet' | 'pre' | 'post' | 'weekend' | 'past'; day: string; dl: string; /** minutes from 3:00 AM that are drawn before the open */ om: number; /** now, in minutes after 9:30 */ now: number; len: number;
  value: number; usd: number | null; pct: number | null; own: number | null; say: string; h: string; none: string;
  L: [number, number][]; M: { n: string; c: string; p: [number, number][]; e: 0 | 1 }[]; E: Moment1[];
  soon: { m: number; t: string; n: string; s: string; c: 'y' | 'd' | 'i' }[]; step: { k: string; n: string; q: number }[]; next: { w: string; t: string; s: string; y?: 1; m?: number }[]; near: { k: string; n: string; s: string; p: number }[];
  made?: Made | null; vs?: { t: string; s: string; b: [number, number] } | null; in: Record<string, string>;
}
/** What the page has to know: `m` minutes after 9:30, `live` = at now, `on` = the moment that is lit. */
export interface Look { m: number; live: boolean; on: number; ready: boolean }
export interface Feed { d: Now; /** the amount beside the end of the line: in dollars, or in percent while amounts are hidden */ tag: string; hot: number; ol: number; /** he came here from another day: the line is drawn faster */ came?: boolean }

export const INK = '#E4E5E8', I2 = '#AEB1B8', MU = '#8B8E95', DIM = '#5E6168', G = '#00ECA0', R = '#FF3D52', Y = '#FFF000', PAGE = '#101113';
const NIGHT = 390, F = 'Inter, system-ui, sans-serif', RING = { y: Y, d: DIM, i: INK }, cl = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const clock = (m: number) => { const k = Math.round(m) + 570, h = Math.floor(k / 60); return `${((h + 11) % 12) + 1}:${String(k % 60).padStart(2, '0')} ${h > 11 ? 'PM' : 'AM'}`; };
/** A value on a measured line, between its two readings. Outside of them: its first or its last one. */
export function on(P: [number, number][], m: number) {
  if (m <= P[0][0]) return P[0][1]; const n = P.length - 1; if (m >= P[n][0]) return P[n][1];
  let a = 0, b = n; while (b - a > 1) { const c = (a + b) >> 1; if (P[c][0] <= m) a = c; else b = c; }
  return P[a][1] + ((P[b][1] - P[a][1]) * (m - P[a][0])) / (P[b][0] - P[a][0] || 1);
}
/** How steep his line is at each reading, so it bends softly through all of them, as in the design. Between two readings it never goes over or under them. */
const steep = new WeakMap<[number, number][], number[]>();
function slopes(P: [number, number][]) {
  const old = steep.get(P); if (old) return old; const n = P.length, h = P.slice(1).map((q, i) => q[0] - P[i][0] || 1), s = P.slice(1).map((q, i) => (q[1] - P[i][1]) / h[i]);
  const K = P.map((_, i) => (i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / s[i - 1] + (h[i] + 2 * h[i - 1]) / s[i]))); steep.set(P, K); return K;
}
/** His account at a minute, on that soft line. */
export function mineAt(P: [number, number][], m: number) {
  const n = P.length - 1; if (n < 1 || m <= P[0][0] || m >= P[n][0]) return on(P, m);
  let a = 0, b = n; while (b - a > 1) { const c = (a + b) >> 1; if (P[c][0] <= m) a = c; else b = c; }
  const K = slopes(P), h = P[b][0] - P[a][0] || 1, t = (m - P[a][0]) / h, u = 1 - t; return P[a][1] * u * u * (1 + 2 * t) + K[a] * h * t * u * u + P[b][1] * t * t * (3 - 2 * t) - K[b] * h * t * t * u;
}
/** Has the page a line of the account, and one of the markets? */
export const parts = (d: Now) => ({ mine: d.L.length > 1, night: d.M.length > 0 });

interface Dot { x: number; y: number; m: number; name: { x: number; y: number } | null }
/** The canvas is this much wider on both sides, so the glow at the end of the line is whole. */
export const PAD = 24;
export function mountNow(cv: HTMLCanvasElement, get: () => Feed, tell: (l: Look) => void) {
  const c = cv.getContext('2d')!, still = less(); let dead = false, raf = 0, last = 0, timer: ReturnType<typeof setTimeout> | undefined;
  // s runs from -1 (3:00 AM) over 0 (9:30) to 1 (now); before the open it ends at 0
  const S = { s: 9, to: 9, g: still ? 1 : 0, nw: still ? 1 : 0, pick: -1, said: '', key: '', fresh: '', ready: still };
  let dots: Dot[] = [], laid = '';
  const top = (d: Now) => (parts(d).mine ? 1 : 0), low = (d: Now) => (parts(d).night ? -1 : 0);
  const toM = (d: Now, s: number) => (s < 0 || !parts(d).mine ? -NIGHT + (s + 1) * d.om : s * d.now), ofM = (d: Now, m: number) => (m < 0 ? (m + NIGHT) / d.om - 1 : m / d.now);
  /** 3:00 to 9:30 takes a fifth of the width, a sixth after the close, half before the open. */
  const geo = (d: Now, W: number) => { const p = parts(d), x0 = 7, x1 = W - 7, xO = p.night ? x0 + (x1 - x0) * (d.when === 'pre' ? 0.5 : d.when === 'post' ? 0.16 : 0.2) : x0, xe = p.mine ? x0 + (x1 - x0) * (d.when === 'post' ? 1 : d.when === 'past' ? (W < 600 ? 0.82 : 0.93) : 0.66) : p.night ? x0 + ((xO - x0) * d.om) / NIGHT : x0; return { x0, x1, xO, xe, xN: p.mine ? xO : xe }; };
  function wake() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  function say() {
    const { d, hot } = get(), live = S.s > top(d) - 0.005, m = toM(d, cl(S.s, low(d), top(d))), i = live ? hot : hot >= 0 ? hot : S.pick, k = `${live ? 'n' : Math.round(m)}|${i}|${S.ready}`;
    if (k !== S.said) { S.said = k; tell({ m, live, on: i, ready: S.ready }); } return i;
  }
  /** Where every dot and every name stands. Dots of the same minute stand side by side; a name takes the first free place beside its dot, or shows only when it is picked. */
  function lay(d: Now, W: number, H: number, YY: (v: number) => number, X: (m: number) => number, xe: number, tagW: number, font: string) {
    const f = (m: number) => (m < 0 ? (d.M[0] ? on(d.M[0].p, m + NIGHT) * ((d.own ?? 0) / 100) : 0) : parts(d).mine ? mineAt(d.L, m) : 0), end = d.when === 'post' ? xe : xe - 13, back = (x: number) => (x <= X(0) ? null : ((x - X(0)) / (xe - X(0))) * d.now);
    const xs = d.E.map((e) => X(e.m)), gap = (i: number) => (d.E[i].tc ? 3.5 : 5) + (d.E[i - 1].tc ? 3.5 : 5) + 4;
    for (let i = 1; i < xs.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + gap(i));
    if (xs.length && xs[xs.length - 1] > end) { xs[xs.length - 1] = end; for (let i = xs.length - 1; i > 0; i--) xs[i - 1] = Math.min(xs[i - 1], xs[i] - gap(i)); }
    const D: Dot[] = d.E.map((e, i) => { const m = Math.abs(xs[i] - X(e.m)) < 0.5 ? e.m : back(xs[i]) ?? e.m; return { x: xs[i], y: YY(f(m)), m: e.m, name: null }; });
    // what a name may not touch: the line, the dots, the amount at the end, other names
    type Box = [number, number, number, number]; const way: [number, number][] = [], taken: Box[] = [];
    if (parts(d).mine) for (let x = X(0); x <= xe; x += 4) way.push([x, YY(mineAt(d.L, back(x) ?? 0))]);
    if (d.when !== 'post' && parts(d).mine) taken.push([xe - 14, YY(d.L[d.L.length - 1][1]) - 14, xe + 20 + tagW, YY(d.L[d.L.length - 1][1]) + 14]);
    D.forEach((q) => taken.push([q.x - 7, q.y - 7, q.x + 7, q.y + 7]));
    const hits = (b: Box) => taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]) || way.some(([x, y]) => x > b[0] && x < b[2] && y > b[1] - 4 && y < b[3] + 4);
    c.font = font;
    [...d.E.keys()].filter((i) => !(d.E[i].tc && d.when === 'post')).sort((a, b) => (d.E[a].tc ?? 0) - (d.E[b].tc ?? 0) || b - a).forEach((i) => {
      const q = D[i], w = c.measureText(d.E[i].n).width, mid = cl(q.x - w / 2, 0, W - w), at = (x: number, y: number): [number, number, Box] => [x, y, [x - 4, y - 11, x + w + 4, y + 2]];
      // as in the design: over its dot, under it when the dot is a low point of the line. On a slope it stands beside it, away from the line
      const y0 = q.x - 22 > X(0) ? YY(f(back(q.x - 22) ?? 0)) : YY(0), y1 = YY(f(back(Math.min(xe, q.x + 22)) ?? 0)), falls = y1 > y0, low = Math.max(y0, y1) <= q.y + 1 && Math.min(y0, y1) < q.y - 1.5, v = low ? 32 : -18, away = at(cl(falls === low ? q.x - w : q.x, 0, W - w), q.y + v), right = at(q.x + 13, q.y + 1), left = at(q.x - 13 - w, q.y + 1), zero = YY(0);
      const P = [at(mid, q.y + v), ...(falls === low ? [away, left, right] : [right, away, left]), at(mid, q.y + (low ? -18 : 32)), at(mid, q.y + (low ? 42 : -30))], clear = P.filter(([, , b]) => b[0] >= -4 && b[2] <= W + 4 && b[1] > 2 && b[3] < H - 34 && !hits(b));
      // the line of zero does not run through a name, when another place is free
      const best = clear.find(([, y]) => zero < y - 11 || zero > y + 2) ?? clear[0]; if (best) { q.name = { x: best[0], y: best[1] }; taken.push(best[2]); }
    });
    return D;
  }
  function frame(ts: number) {
    raf = 0; if (dead) return; const { d, tag, hot, ol } = get(), W = cv.clientWidth - 2 * PAD, H = cv.clientHeight, z = Math.min(3, Math.max(2, devicePixelRatio || 1)), dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016; last = ts; let mv = false;
    if (W <= 0 || !H) { timer = setTimeout(wake, 200); return; }
    if (cv.width !== Math.round((W + 2 * PAD) * z) || cv.height !== Math.round(H * z)) { cv.width = Math.round((W + 2 * PAD) * z); cv.height = Math.round(H * z); }
    const p = parts(d), hi0 = top(d), lo0 = low(d), key = `${d.day}${d.when === 'pre' ? 'p' : d.when === 'weekend' ? 'w' : ''}`, newest = d.E.length ? `${d.E[d.E.length - 1].k}|${d.E[d.E.length - 1].t}` : '';
    if (S.key !== key) { S.key = key; S.s = S.to = hi0; S.pick = -1; S.fresh = newest; } else if (S.fresh !== newest) { S.fresh = newest; S.nw = still ? 1 : 0; }
    if (S.to > hi0) S.s = S.to = hi0;
    if (S.g < 1) { S.g = Math.min(1, S.g + dt / (get().came ? 0.8 : 1.3)); mv = true; } else if (!S.ready) { S.ready = true; mv = true; }
    if (S.ready && S.nw < 1) { S.nw = Math.min(1, S.nw + dt / 0.5); mv = true; }
    if (S.s !== S.to) { S.s += (S.to - S.s) * (still ? 1 : 1 - Math.exp(-dt * 20)); if (Math.abs(S.to - S.s) < 0.0012) S.s = S.to; mv = true; }
    const lit = say(), live = S.s > hi0 - 0.005, { x0, x1, xO, xe, xN } = geo(d, W), T = 40, B = H - 66, PC = (d.own ?? 100) / 100, end = d.L.length ? d.L[d.L.length - 1][1] : 0;
    const g0 = 1 - Math.pow(1 - S.g, 3), ga = p.night ? (p.mine ? cl(g0 / 0.35, 0, 1) : g0) : 1, ge = p.night ? cl((g0 - 0.35) / 0.65, 0, 1) : g0, bold = `500 14px ${F}`, thin = `400 14px ${F}`, big = `500 18px ${F}`;
    c.setTransform(z, 0, 0, z, PAD * z, 0); c.clearRect(-PAD, 0, W + 2 * PAD, H); c.lineCap = c.lineJoin = 'round'; c.textBaseline = 'alphabetic'; c.globalAlpha = 1;
    // one scale for all: one percent of a market is as high as one percent of his account. Never less than half a percent, so a quiet day looks quiet
    let lo = 0, hi = 0; d.L.forEach((q) => { lo = Math.min(lo, q[1]); hi = Math.max(hi, q[1]); }); d.M.forEach((l) => l.p.forEach((q) => { lo = Math.min(lo, q[1] * PC); hi = Math.max(hi, q[1] * PC); }));
    if (d.when === 'past') { lo = Math.min(lo, -0.25 * PC); hi = Math.max(hi, 0.25 * PC); }   // a small day looks small
    { const need = 0.5 * PC - (hi - lo); if (need > 0) { lo -= need / 2; hi += need / 2; } const sp = hi - lo || 1; lo -= sp * 0.06; hi += sp * 0.08; }
    const YY = (v: number) => B - ((v - lo) / (hi - lo)) * (B - T), X = (m: number) => (m < 0 || !p.mine ? x0 + ((xN - x0) * (m + NIGHT)) / d.om : xO + ((xe - xO) * m) / d.now), here = toM(d, S.s), px = X(here); let yl = H * 0.42;
    if (p.night || p.mine) { c.strokeStyle = 'rgba(139,142,149,.18)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x0, Math.round(YY(0)) + 0.5); c.lineTo(x1, Math.round(YY(0)) + 0.5); c.stroke(); }
    if (p.night) {
      for (let j = d.M.length - 1; j >= 0; j--) {
        const l = d.M[j], path = new Path2D(), xf = x0 + ((xN - x0) * l.p[l.p.length - 1][0]) / d.om, stop = x0 + (xN - x0) * ga; let first = true;
        for (const [m, v] of l.p) { const x = x0 + ((xN - x0) * m) / d.om; if (x > stop + 0.5) break; if (first) path.moveTo(x, YY(v * PC)); else path.lineTo(x, YY(v * PC)); first = false; }
        const picked = ol === j; let fg: string | CanvasGradient = picked ? INK : l.c;
        if (!picked && (p.mine || l.e)) { fg = c.createLinearGradient(x0, 0, xf, 0); fg.addColorStop(0, `${l.c}00`); fg.addColorStop(0.22, l.c); fg.addColorStop(0.5, l.c); fg.addColorStop(1, `${l.c}00`); }
        c.strokeStyle = fg; c.lineWidth = picked ? 1.75 : 1.25;
        for (const [a, b, o] of [[-10, live ? W : px, ol >= 0 && !picked ? 0.25 : 1], [live ? W : px, W, 0.22]]) { if (b <= a) continue; c.save(); c.beginPath(); c.rect(a, -10, b - a, H + 20); c.clip(); c.globalAlpha = o; c.stroke(path); c.restore(); }
      }
      if (!p.mine) yl = YY(on(d.M[0].p, d.om) * PC);
    }
    c.font = big; const tagW = d.when === 'post' || !p.mine ? 0 : c.measureText(tag).width;
    if (p.mine) {
      const path = new Path2D(), stop = xO + (xe - xO) * ge, my = (x: number) => YY(mineAt(d.L, ((x - xO) / (xe - xO)) * d.now)); path.moveTo(xO, my(xO));
      for (let x = xO + 1.5; x < stop; x += 1.5) path.lineTo(x, my(x)); path.lineTo(stop, my(stop));
      yl = YY(end); const tone = end < 0 ? '255,61,82' : '0,236,160';
      const draw = (a: number, b: number) => {
        c.save(); c.beginPath(); c.rect(a, -10, b - a, H + 20); c.clip(); let q = c.createLinearGradient(xO, 0, xe, 0); q.addColorStop(0, `rgba(228,229,232,${p.night ? 0.45 : 0.12})`); q.addColorStop(0.3, 'rgba(228,229,232,.7)'); q.addColorStop(1, 'rgba(228,229,232,1)'); c.strokeStyle = q; c.lineWidth = 2.25; c.stroke(path);
        if (live) { q = c.createLinearGradient(xO, 0, xe, 0); q.addColorStop(0.82, `rgba(${tone},0)`); q.addColorStop(1, `rgba(${tone},${ge})`); c.strokeStyle = q; c.stroke(path); } c.restore();
      };
      const g1 = c.globalAlpha; draw(-10, live ? W + 10 : px); if (!live) { c.globalAlpha = 0.22; draw(px, W + 10); c.globalAlpha = g1; }
    }
    // what still comes: rings on a dotted line at the height of now
    if (d.soon.length) {
      const xs = p.mine ? xe + (tagW ? 16 + tagW + 10 : 16) : p.night ? xe + 14 : x0, x2 = p.mine ? xe : p.night ? xO : x0, from = p.mine ? d.now : 0, all = p.night || p.mine ? d.len - from : 1; c.globalAlpha = cl((S.g - 0.7) / 0.3, 0, 1);
      c.strokeStyle = 'rgba(139,142,149,.4)'; c.lineWidth = 1.25; c.setLineDash([0.1, 6]); c.beginPath(); c.moveTo(xs, yl); c.lineTo(x1, yl); c.stroke(); c.setLineDash([]);
      const L = d.soon.map((o, i) => { const f = p.night || p.mine ? (o.m - from) / (all || 1) : o.m; let x = x2 + (x1 - x2) * cl(f, 0, 1); if (p.mine && o.m < d.len) x = Math.min(Math.max(x, xs + 20), x1 - 24 * (d.soon.length - 1 - i)); return { o, x }; }), names: [number, number][] = [], times: [number, number][] = [];
      if (!p.mine && p.night) { c.font = bold; const w = c.measureText(`Now ${clock(-NIGHT + d.om)}`).width / 2 + 2; times.push([xe - w, xe + w]); }   // the time of now stands on the same line
      L.forEach(({ o, x }) => { c.fillStyle = PAGE; c.strokeStyle = RING[o.c]; c.lineWidth = 1.75; c.beginPath(); c.arc(x, yl, 5.5, 0, 7); c.fill(); c.stroke(); });
      // the line of zero never runs through a name: then it goes under its ring
      const under = (p.mine || p.night) && Math.abs(YY(0) - (yl - 25)) < 8;
      // the ones that move rates say their name first; a name or a time that would touch another one is left out
      for (const { o, x } of [...L].sort((a, b) => +(b.o.c === 'y') - +(a.o.c === 'y'))) {
        const put = (t: string, y: number, font: string, col: string, B2: [number, number][]) => { c.font = font; const w = c.measureText(t).width, a = x > x1 - 60 ? W - w : x < x0 + 40 ? 0 : x - w / 2; if (B2.some(([q, r]) => a < r + 12 && a + w > q - 12)) return; B2.push([a, a + w]); c.textAlign = 'left'; c.fillStyle = col; c.fillText(t, a, y); };
        put(o.n, under ? yl + 30 : yl - 20, bold, I2, names); put(o.t, p.mine || p.night ? H - 14 : yl + 34, thin, MU, times);
      }
      c.globalAlpha = 1;
    }
    const lk = `${W}x${H}|${d.now}|${d.usd}|${d.E.length}|${newest}|${d.when}|${tag}`;
    if (laid !== lk || !dots.length) { laid = lk; dots = lay(d, W, H, YY, X, xe, tagW, bold); }
    const front: (() => void)[] = [];   // the picked name stands before the time line
    dots.forEach((q, j) => {
      const e = d.E[j], isNew = j === d.E.length - 1 && d.when === 'open'; if (p.mine && e.m >= 0 && q.x > xO + (xe - xO) * ge + 1) return;
      const mine = lit === j, past = live || here >= e.m - 1; c.globalAlpha = (past ? 1 : 0.35) * (isNew ? S.nw : 1); c.fillStyle = c.strokeStyle = mine ? Y : e.g ? G : R; c.lineWidth = e.tc ? 1.5 : 1.75; c.beginPath(); c.arc(q.x, q.y, mine ? 6 : e.tc ? 3.5 : 5, 0, 7); c.fill(); c.stroke();
      if (q.name || mine) { c.font = e.tc && !mine ? thin : bold; c.textAlign = 'left'; c.fillStyle = mine || (live && !e.tc) ? INK : I2; const w = c.measureText(e.n).width, at = q.name ?? { x: cl(q.x - w / 2, 0, W - w), y: q.y > 46 ? q.y - 18 : q.y + 32 }; if (!q.name || (mine && !live)) front.push(() => { c.font = bold; c.fillStyle = PAGE; c.beginPath(); c.roundRect(at.x - 7, at.y - 16, w + 14, 23, 8); c.fill(); c.textAlign = 'left'; c.fillStyle = INK; c.fillText(e.n, at.x, at.y); }); else c.fillText(e.n, at.x, at.y); }
      c.globalAlpha = 1;
    });
    if (p.mine || p.night) {
      const lb = live ? (d.when === 'post' || d.when === 'past' ? clock(d.len) : `Now ${clock(p.mine ? d.now : -NIGHT + d.om)}`) : clock(here); c.font = bold; const lw = c.measureText(lb).width / 2, lx = cl(px, lw, W - lw); c.font = thin; c.fillStyle = MU; c.textAlign = 'left';
      const K: [string, number][] = [...(p.night ? [['3:00 AM', 0] as [string, number]] : []), ...(p.mine ? [['9:30 AM', xO] as [string, number]] : [])]; let right = -20;
      for (const [t, x] of K) { const w = c.measureText(t).width, a = x < 20 ? 0 : x - w / 2; if (a < right + 14 || (S.g > 0.9 && a + w > lx - lw - 14 && a < lx + lw + 14)) continue; c.fillText(t, a, H - 14); right = a + w; }
      if (!live) { c.strokeStyle = 'rgba(228,229,232,.3)'; c.lineWidth = 1; c.beginPath(); c.moveTo(Math.round(px) + 0.5, 6); c.lineTo(Math.round(px) + 0.5, H - 36); c.stroke(); }
      if (S.g > 0.9) { c.font = bold; c.textAlign = 'center'; c.fillStyle = INK; const near = !live && d.when !== 'post' && lx + lw > xe - 40; c.fillStyle = PAGE; if (near) c.fillRect(lx - lw - 8, H - 30, lw * 2 + 16, 24); c.fillStyle = INK; c.fillText(lb, lx, H - 14); }
      if (S.g > 0.96 && (!p.mine || here < 0)) { if (d.M[0]) { c.fillStyle = INK; c.beginPath(); c.arc(px, YY(on(d.M[0].p, here + NIGHT) * PC), 4.5, 0, 7); c.fill(); } }
      else if (S.g > 0.96) {
        const v = live ? end : mineAt(d.L, here), y = YY(v), rgb = v < 0 ? '255,61,82' : '0,236,160', col = v < 0 ? R : G;
        if (lit < 0 || live) { const q = c.createRadialGradient(px, y, 0, px, y, 22); q.addColorStop(0, `rgba(${rgb},.36)`); q.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = q; c.fillRect(px - 22, y - 22, 44, 44); c.fillStyle = col; c.beginPath(); c.arc(px, y, 4.5, 0, 7); c.fill(); }
        if (live && d.when !== 'post') { c.textAlign = 'left'; c.font = big; c.fillStyle = col; c.fillText(tag, px + 16, y + 6); }
      }
    }
    front.forEach((f) => f());
    if (mv) wake(); else last = 0; void hot;
  }
  function ptr(e: PointerEvent) {
    const { d } = get(), p = parts(d); if ((!p.mine && !p.night) || S.g < 1) return; const r = cv.getBoundingClientRect(), W = cv.clientWidth - 2 * PAD, x = ((e.clientX - r.left) * (W + 2 * PAD)) / r.width - PAD, { x0, xO, xe, xN } = geo(d, W);
    let s = p.mine ? (p.night && x < xO ? (x - x0) / (xO - x0) - 1 : (x - xO) / (xe - xO)) : (x - x0) / (xN - x0) - 1, at = -1, near = 13;
    dots.forEach((q, j) => { const g = Math.abs(q.x - x); if (g < near) { near = g; at = j; } }); if (at >= 0) s = ofM(d, dots[at].m);
    s = cl(s, low(d), top(d)); if (at < 0 && s > top(d) - 0.015) s = top(d); S.pick = at; S.to = s; wake();
  }
  const back = () => { S.pick = -1; S.to = top(get().d); wake(); };
  const move = (e: PointerEvent) => { if (e.pointerType === 'mouse' || e.buttons) ptr(e); }, up = (e: PointerEvent) => { if (e.pointerType !== 'mouse') back(); };
  cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', ptr); cv.addEventListener('pointerleave', back); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', back);
  const ro = new ResizeObserver(wake); ro.observe(cv); document.fonts?.ready.then(() => { laid = ''; wake(); }); wake();
  return { wake, /** the moment under the mouse, or -1 */ picked: () => S.pick, stop() { dead = true; clearTimeout(timer); cancelAnimationFrame(raf); ro.disconnect(); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerdown', ptr); cv.removeEventListener('pointerleave', back); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', back); } };
}
