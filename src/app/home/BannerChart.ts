// The big chart at the top of Home and the words over it, ported from the design's home-banner-big.js (30 December 2026): same
// sizes, colours and timing. From top to bottom (Nik, 30 December): the account line, the headline, the second sentence, the chart.
// None of them ever moves: their place comes from the longest text that has to fit, never from the story. No title stands over a story.
// The value rests under the account line with the account's own line in the chart; then a story is typed, the value moves into
// the account line and the lines grow. Ten stories run one into the next, then the value comes back once, and each time it is the
// next one's: Together, Sunny, Nicolay. Nothing in a story opens anything; only the dots under the chart go to another story.
// It never runs out: deck.ts picks the next story when one is needed (Nik, 28 December: hundreds of them, the account after every ten). Every line
// is a real series from the page's package, so nothing here is random: the design's small waves are gone.
import { less } from '../lib/motion';
import { pct1, usd, words } from '../lib/fmt';
import type { Moment } from '../lib/days';
import { next as pick, told, type Heaps } from './deck';
import { NEON as LIT, stroke, under, type Frame } from '../ui/stroke';

export interface Line { n: string; p: number[]; /** the text beside its end, when it is not the line's own number */ v?: string; x?: number[]; u?: 1 | 2 | 'p' | '$' | 'K' | 'M' | 'B' | 'm' | 'n' | 'c'; lev?: 1 }
export interface Story { id: string; w: string; c: 'g' | 'r' | 'y' | 'w'; l: Line[]; o?: string; t?: 1 | 'g' | 'r'; sp?: number; mk?: string; usd?: 1; till?: string; /** the finder's: kind, subject, rounded number, session, company */ k?: string; g?: string; n?: number; day?: string; co?: string; /** told by the clock's own story now */ old?: 1; /** the small word above it (Earnings), and why it matters to him (you own it) */ a?: string; y?: string; xd?: { en?: [string, string]; band?: [number, string]; stop?: number; /** the day it comes out: an open dot */ open?: 1 };
  /** the ways to tell it: letter (R read, T trend, B behind it, Y your book, S beside, N next), headline, second sentence. `h`, `s` and `by` are the one deck.ts took */ v?: Way[]; h?: string; s?: string; by?: string;
  /** just happened, the morning after, coming up with its day and time */ j?: 'now' | 'yest' | 'next'; nx?: [string, string] }
export type Way = [by: string, h: string, s: string];
/** One account's turn at the top: its name, value, small line and own line. `num` rolls like wheels; null while amounts are hidden. */
export interface Turn { name: string; value: string; num: number | null; today: string; you: Line | null; youName: string }
/** What the chart asks for on every frame. `key` starts the round again when it changes. The first turn is the whole of what he sees. */
export interface Feed { key: string; moment: Moment; turns: Turn[]; heaps: Heaps; cd: string }
export interface Banner { redraw(): void; hold(on: boolean): void; stop(): void; go(t: number, n?: number): void }

/** Room over the words. */
export const UP = 24;
const HI = '#E4E5E8', I2 = '#AEB1B8', LO = '#8B8E95', MID = '#C6C8CD', CY = 17, F = "'Inter', system-ui, sans-serif", GR = 10, S0 = 3.7, S1 = 15.1, B0 = 60, HB = 68, SIDE = 150, STEP = 15, LONG = 28, LONG_H = 66, LONG_S = 90;
const NEON = { g: '0,236,160', r: '255,61,82', y: '255,240,0' } as Record<string, string>, OVER: Record<Moment, string> = { open: 'today', post: 'today', pre: 'overnight', weekend: 'this week' };
const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), mix = (a: number, z: number, t: number) => a + (z - a) * t, io = (x: number) => { x = cl(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const cash = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`, rgb = (a: number) => `rgba(228,229,232,${a.toFixed(3)})`;
const neg = (v: number, t: string) => (v < 0 && /[1-9]/.test(t) ? `−${t}` : t), abs1 = (v: number) => Math.abs(v).toFixed(1).replace(/\.0$/, '');
const lab = (s: Line, v: number) => (s.u === 'K' ? usd(v * 1000) : s.u === 'n' ? v.toFixed(1) : s.u === '$' ? neg(v, `$${Math.abs(v).toFixed(2).replace(/\.00$/, '')}`) : s.u === 'B' ? neg(v, `$${abs1(v)}B`) : s.u === 'M' ? neg(v, `$${Math.round(Math.abs(v))}M`) : s.u === 'm' ? neg(v, `${abs1(v)}M`) : s.u === 'c' ? neg(v, Math.round(Math.abs(v)).toLocaleString('en-US')) : s.u === 'p' ? neg(v, `${abs1(v)}%`) : s.u ? `${v.toFixed(s.u)}%` : pct1(v));
/** The value of a line at x (0 to 1). Many points: straight from one to the next. A few (a week of closes): a soft curve through each of them. */
export function val(s: Line, x: number): number {
  const P = s.p, n = P.length; if (n < 2 || s.lev) return P[0] ?? 0;
  x = cl(x); let i: number, t: number, X = s.x;
  if (X) { let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (X[m] <= x) a = m; else b = m; } i = a; const h = X[i + 1] - X[i]; t = h > 0 ? cl((x - X[i]) / h) : 1; } else { const f = x * (n - 1); i = Math.min(n - 2, Math.floor(f)); t = f - i; }
  const b = P[i], c = P[i + 1]; if (n > 60) return b + (c - b) * t;
  // the slopes never point past a neighbour, so the curve cannot rise above a day's real high or under its low
  const d0 = i ? b - P[i - 1] : c - b, d1 = c - b, d2 = i < n - 2 ? P[i + 2] - c : d1, m = (p: number, q: number) => (p * q <= 0 ? 0 : (2 * p * q) / (p + q)), m0 = m(d0, d1), m1 = m(d1, d2), t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * b + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c + (t3 - t2) * m1;
}
const range = (A: Line[], zero: boolean): [number, number] => { let a = zero ? 0 : 1e12, b = zero ? 0 : -1e12; for (const s of A) for (const v of s.p) { if (v < a) a = v; if (v > b) b = v; } return [a, b]; };
function el(tag: string, css: string, to: HTMLElement, txt?: string) { const e = document.createElement(tag); e.style.cssText = css; if (txt != null) e.textContent = txt; to.appendChild(e); return e as HTMLElement & { _t?: string; _o?: number }; }
type E = ReturnType<typeof el>;
const put = (e: E, t: string) => { if (e._t !== t) { e._t = t; e.textContent = t; } }, op = (e: E, v: number) => { if (e._o !== v) { e._o = v; e.style.opacity = String(v); } };
const full = (s: string) => (s && !/[.!?]$/.test(s) ? `${s}.` : s);   // every headline is a sentence and ends with a full stop
const add = (s: string, q: number, a: number, cps: number) => { const n = (q - a) * cps; return s.slice(0, Math.max(0, Math.floor(n + Math.sin(n * 1.7) * 0.45))); }, del = (s: string, q: number, a: number, cps: number) => s.slice(0, Math.max(0, s.length - Math.max(0, Math.floor((q - a) * cps))));
/** One line of text: the old one is deleted, the new one is typed, and later the other way round. */
function swap(o: string, nw: string, z: string, q: number, A: number[]): [string, number] { if (q < A[0]) return [o, 0]; if (q < A[1]) return [del(o, q, A[0], A[4]), 0]; if (q < A[2]) return [add(nw, q, A[1], A[5]), 1]; if (q < A[3]) return [del(nw, q, A[2], 46), 1]; return [add(z, q, A[3], A[4]), 0]; }

export function mountBanner(box: HTMLElement, get: () => Feed): Banner {
  box.textContent = '';
  const cv = el('canvas', `position:absolute;left:0;top:${UP}px;width:100%;height:calc(100% - ${UP}px)`, box) as unknown as HTMLCanvasElement, c = cv.getContext('2d')!, w = el('div', `position:absolute;left:0;right:0;top:${UP}px;font-variant-numeric:tabular-nums`, box), sheet = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true'); w.setAttribute('aria-hidden', 'true');
  const fw = el('div', 'position:absolute;left:0;right:0', w);
  // the whole headline has its place from the first letter: what is not typed yet stands there unseen
  const r1 = el('div', `color:${HI};font-weight:500;letter-spacing:-.025em;text-wrap:balance`, fw), big = el('span', '', r1), c1 = el('span', `position:absolute;left:4px;width:1.5px;border-radius:1px;background:${LO}`, el('span', 'position:relative;display:inline-block;width:0;height:0', r1)), rest = el('span', 'visibility:hidden', r1), sec = el('div', `color:${I2};margin-top:8px;font-size:20px;line-height:28px;letter-spacing:-.005em;text-wrap:balance;opacity:0`, fw);
  const vd = el('div', `position:absolute;left:0;height:${HB}px;font-size:${B0}px;line-height:${HB}px;color:${HI};font-weight:500;letter-spacing:-.035em;white-space:pre`, w), vt = el('span', '', vd), od = el('div', `position:absolute;left:0;top:0;height:${HB}px;display:flex;letter-spacing:-.03em;-webkit-mask-image:linear-gradient(transparent 0,#000 22%,#000 78%,transparent 100%);mask-image:linear-gradient(transparent 0,#000 22%,#000 78%,transparent 100%)`, vd);
  const r2 = el('div', `position:absolute;left:0;right:0;display:flex;align-items:center;height:24px;line-height:24px;font-size:17px;color:${LO};white-space:pre`, w), whom = el('span', `flex:none;color:${MID};transition:opacity .25s ease`, r2), sm = el('span', 'flex:none', r2), ar = el('span', 'flex:none', r2), s2 = el('span', 'overflow:hidden', r2), cd = el('span', `flex:none;color:${HI}`, r2);

  /* where we are: story n and its own clock q. The first of ten starts from the account value (q 0), the others start typing
     at once (S0). The last one goes back to it (q 17), the others stop when their words are gone (S1) */
  const first = (n: number) => n % GR === 0, lastOf = (n: number) => n % GR === GR - 1, len = (n: number) => (lastOf(n) ? CY : S1) - (first(n) ? 0 : S0), LAP = Array.from({ length: GR }, (_, i) => len(i)).reduce((a, b) => a + b, 0);
  const begin = (n: number) => { let t = Math.floor(n / GR) * LAP; for (let i = 0; i < n % GR; i++) t += len(i); return t; };
  const at = (u: number): [number, number] => { let n = Math.floor(u / LAP) * GR, t = u - Math.floor(u / LAP) * LAP; while (t >= len(n)) { t -= len(n); n++; } return [n, t + (first(n) ? 0 : S0)]; };
  let pos: [number, number] = [0, 0], u = 0, last = 0, dt = 0, vis = false, raf = 0, dead = false, held = false, z = 1, W = 0, H = 0, was = '', rm = less(), turn = 0, TOP = 0, laid = 0;
  /* a story is chosen when it starts, so it always has the newest numbers. It stays in its place, so a press on a dot goes back to it */
  let list: Story[] = [], heard = -1;
  const story = (S: Feed, n: number): Story | undefined => { while (list.length <= n) { const s = pick(S.heaps, list, S.turns[0].num == null); if (!s) return undefined; list.push(s); } return list[n]; };
  /* the account value is a row of wheels: each digit rolls on its own, the small ones first, only when the real value changes */
  let cells: { a: E; b: E; p: number | null; g: number; fast?: boolean }[] = [], shape = '', shown = true;
  function wheels(txt: string, spin: boolean): boolean {
    const f = txt.replace(/\d/g, '0');
    if (f !== shape) { shape = f; od.textContent = ''; cells = []; for (const ch of txt) { if (/\d/.test(ch)) { const b = el('span', `position:relative;display:block;height:${HB}px;overflow:hidden`, od); el('span', 'visibility:hidden', b, '0'); cells.push({ a: el('span', 'position:absolute;left:0;top:0;will-change:transform', b, '0'), b: el('span', 'position:absolute;left:0;top:0;will-change:transform', b, '1'), p: null, g: 0 }); } else el('span', 'display:block', od, ch); } }
    const D = txt.replace(/\D/g, ''); let moving = false;
    cells.forEach((k, i) => {
      const t = +D[i], m10 = (v: number) => ((v % 10) + 10) % 10;
      if (k.p == null || spin) { k.p = spin && !rm ? t - 5 - (i + 1) * 3 : t; k.g = t; } else if (m10(Math.round(k.g)) !== t) { let e = t - m10(Math.round(k.g)); if (e > 5) e -= 10; if (e < -5) e += 10; k.g = Math.round(k.g) + e; }
      const d = k.g - k.p, sp = spin || k.fast ? 2.6 + i * 0.35 : 3.2; if (spin) k.fast = true;
      if (Math.abs(d) < 0.004) { k.p = k.g; k.fast = false; } else { k.p += rm ? d : d * (1 - Math.exp(-dt * sp)); moving = !rm; }
      const q = m10(k.p), o = Math.floor(q), r = q - o; put(k.a, String(o)); put(k.b, String((o + 1) % 10)); k.a.style.transform = `translateY(${(-r * HB).toFixed(1)}px)`; k.b.style.transform = `translateY(${((1 - r) * HB).toFixed(1)}px)`;
    });
    return moving;
  }
  /** The room for the words at this width: as many lines as 66 and 90 letters need. Every story then has the same places. */
  function lay() {
    if (laid === W || !W) return; laid = W;
    const h = W >= 1300 ? 40 : 34, hl = W >= 1300 ? 48 : 42, need = (n: number, px: number, wt: number, ls: number) => { c.font = `${wt} ${px}px ${F}`; const t = n * (c.measureText('Security stocks beat the market by 22 points').width / 44 + ls * px); return t <= W ? 1 : Math.max(2, Math.ceil((t * 1.06) / W)); };
    const top = -10, y = top + 24 + 16, a = y + need(LONG_H, h, 500, -0.025) * hl + 8 + need(LONG_S, 20, 400, -0.005) * 28;
    fw.style.top = `${y}px`; r1.style.fontSize = `${h}px`; r1.style.lineHeight = `${hl}px`; c1.style.height = `${Math.round(h * 0.92)}px`; c1.style.top = `${-Math.round(h * 0.8)}px`;
    vd.style.top = `${top + 24 + 4}px`; r2.style.top = `${top}px`; TOP = a + 44;
  }
  /* a long name goes on in the next line, it is never cut */
  const folds: Record<string, string[]> = {}, fold = (t: string, room: number) => { const k = `${Math.round(room)}|${t}`; if (folds[k]) return folds[k]; c.font = `400 14px ${F}`; const R: string[] = []; let cur = ''; for (const w of t.split(' ')) { const n = cur ? `${cur} ${w}` : w; if (!cur || c.measureText(n).width <= room) cur = n; else { R.push(cur); cur = w; } } if (cur) R.push(cur); return (folds[k] = R); };
  function size() { const d = Math.min(3, Math.max(2, window.devicePixelRatio || 1)), a = box.clientWidth, b = box.clientHeight - UP; if (a === W && b === H && d === z) return; W = a; H = b; z = d; cv.width = Math.round(W * z); cv.height = Math.round(H * z); }
  let x1 = 0;
  function line(f: (x: number) => number, to: number, X: (x: number) => number, Y: (v: number) => number, al: number, wd: number, fill: number, pop: string, pa: number, dash?: boolean, from?: number): [number, number] {
    const N = 220, p = new Path2D(), x0 = 0; let xe = 0, ye = 0, n = 0;
    for (let i = 0; i <= N; i++) { const x = i / N; if (x > to) break; if (from && x < from) continue; xe = X(x); ye = Y(f(x)); if (n++) p.lineTo(xe, ye); else p.moveTo(xe, ye); }
    if (to < 1) { xe = X(to); ye = Y(f(to)); p.lineTo(xe, ye); }
    const f0: Frame = { c, sheet, W, H, x0, x1, top: TOP - 20, bot: H };   // one drawing of a line, shared with Performance
    if (fill > 0.003) under(f0, p, xe, HI, fill);
    stroke(f0, p, { color: HI, al, w: wd, dots: dash, neon: pop ? (LIT as Record<string, string>)[pop] ?? '#FFF000' : undefined, tail: pa });
    return [xe, ye];
  }

  /** Draws one frame. True when nothing will move until the next click or new number. */
  function draw(S: Feed): boolean {
    lay(); pos = at(u); const n = pos[0], now = story(S, n), none = !now, over = none, F1 = first(n), F2 = lastOf(n);
    // less movement: nothing is typed and nothing fades, everything is simply there or gone
    const q = over ? 1 : !rm ? pos[1] : pos[1] < 3.35 ? (F1 ? 1 : 10) : pos[1] < 15.1 ? 10 : F2 ? 17 : 10;
    /* the value takes turns, one for each round of ten, and the line behind it is the same person's */
    const who = S.turns, T0 = who[0], g0 = Math.floor(n / GR), VG = who[over ? 0 : g0 % who.length], VH = who[(g0 + 1) % who.length], rests = F1 ? VG : F2 ? VH : T0;
    if (now && q > 9.4 && heard !== n) { heard = n; told(now); }   // the lines are there and the sentence is written: he has seen it
    const N: Story = now ?? { id: '', w: '', c: 'w', l: [] }, says = full(words(N.h ?? N.w)), also = words(N.s), all = N.l, few = all.slice(0, 4), cmp = all.length > 2 || !!N.t || all.some((l) => l.lev), unit = all[0]?.u, XD = N.xd ?? {}, own = !!(unit || cmp || N.xd || N.k || N.o), over1 = OVER[S.moment], num = T0.num, sp0 = N.sp ?? 0;
    const worth = (t: Turn) => (t.num != null ? cash(t.num) : t.value), e = worth(VH), bz = !over && ((q > 3 && q < 6.4) || (q > 14 && q < 15.8)), ca = over || rm || q < 2.6 || q > 16.3 ? 0 : bz || q % 1.1 < 0.6 ? 1 : 0;
    const T = swap(worth(VG), says, F2 ? e : '', q, [3, 3.7, 14, 15.1, 14, 19]), tx = T[1] || (!F2 && q > 14) ? 1 : 0; put(big, tx ? T[0] : ''); put(rest, tx ? says.slice(T[0].length) : says); put(vt, !tx && num == null ? T[0] : '');
    const on = !tx && num != null && (q < 3.35 || q > 14.9); od.style.transition = 'opacity .35s ease'; op(od, on ? 1 : 0); let roll = false; if (num != null) roll = wheels(q < 9 ? worth(VG) : e, on && !shown) && on; shown = on;
    op(c1, tx ? ca : 0);
    /* the second sentence is there all at once, softly, when the headline is written. It leaves a little before the headline does */
    if (q > 3.7) put(sec, also); op(sec, over || !also || !tx ? 0 : q === 10 ? 1 : Math.round(io((q - 3.9 - says.length / 19) / 0.6) * (1 - io((q - 13.9) / 0.35)) * 1000) / 1000);
    /* the name stands first in the small line and is not typed again: it only fades when the person changes */
    if (T0.name || whom._t) { const wn = F1 && q < 3.35 ? VG.name : F2 && q > 14.6 ? VH.name : T0.name; if (whom._t !== wn) { if (!whom._t || !wn || rm) { put(whom, wn); whom.style.marginRight = wn ? '8px' : '0'; op(whom, 1); turn = 0; } else if (!turn) { turn = 1; op(whom, 0); } else if ((turn += dt * 4) > 2) { put(whom, wn); op(whom, 1); turn = 0; } } else if (turn) { turn = 0; op(whom, 1); } }
    /* only the arrow of the small line is bright: which way the book is going */
    const tl = swap(VG.today, `${worth(T0)}  ${T0.today}`, VH.today, F1 || q > 9 ? (F2 || q < 14 ? q : 9) : 9, [3, 3.7, 14.3, 15.1, 60, 40])[0], ai = tl.search(/[▲▼]/); put(sm, ai < 0 ? tl : tl.slice(0, ai)); put(ar, ai < 0 ? '' : tl.charAt(ai)); put(s2, ai < 0 ? '' : tl.slice(ai + 1)); put(cd, S.cd ? `   ${S.cd}` : ''); ar.style.color = ai >= 0 && tl.charAt(ai) === '▼' ? `rgb(${NEON.r})` : `rgb(${NEON.g})`;

    const m = (F1 ? io((q - 3.4) / 1.9) : 1) * (F2 ? 1 - io((q - 14.1) / 1.5) : 1), k2 = (F1 ? 1 : io((q - 3.6) / 0.4)) * (F2 ? 1 : 1 - io((q - 14.1) / 0.9)), M2 = none ? 0 : m * k2, grow = q < 14 ? io((q - 3.7) / 5.6) : 1, x0 = 0; x1 = W - SIDE;
    const bot = H - 34, X = (x: number) => mix(x0, x1, x), you = rests.you, R0 = range(you ? [you] : [], true), R1 = own || !you ? R0 : range([you, ...few], true), a = mix(R0[0], R1[0], m), b = mix(R0[1], R1[1], m) || 0.01, fr = (s: number, un?: unknown) => (un ? 0.98 : Math.max(0.7, Math.min(1, 0.66 + s * 0.06))), tall = bot - TOP, h1 = tall * fr(b - a), t1 = TOP + (tall - h1) * 0.55, Y = (y: number) => t1 + h1 - ((y - a) / (b - a || 1)) * h1;
    const RO = range(few, !unit || (unit === 'K' && !!N.t)), sz = RO[1] - RO[0] || 1, pd = unit && !N.t ? sz * 0.12 : 0, h2 = tall * fr(sz, unit), t2 = TOP + (tall - h2) * 0.55, YO = (y: number) => t2 + h2 - ((y - RO[0] + pd) / (sz + pd * 2)) * h2;
    interface Tag { x: number; y: number; a: number; da: number; n: string; v: string; q?: string; old?: boolean; cmp?: boolean; dim?: boolean; pop?: string; lit?: number; lx?: number; l: number; rows?: string[]; open?: boolean; ring?: boolean }
    const tags: Tag[] = [];
    c.setTransform(z, 0, 0, z, 0, 0); c.clearRect(0, 0, W, H); c.lineWidth = 1;
    const base = (y: number, al: number) => { if (al < 0.01) return; c.strokeStyle = `rgba(139,142,149,${(0.2 * al).toFixed(3)})`; c.beginPath(); c.moveTo(x0, Math.round(y) + 0.5); c.lineTo(x1, Math.round(y) + 0.5); c.stroke(); };
    if (you) base(Y(0), own ? 1 - m : 1); if (own && !unit) base(YO(0), M2);
    if (you) { const pa = mix(1, own ? 0 : 0.4, m), E = line((x) => val(you, x), 1, X, Y, pa, mix(2.75, 1.8, m), 0.1 * (1 - m), '', 0); tags.push({ x: E[0], y: E[1], a: mix(1, own ? 0 : 0.75, m), da: pa, n: rests.youName, v: pct1(val(you, 1)), l: 0 }); }
    if (M2 > 0.002 && N.t && few.length > 1) {
      /* the calls sold: green while they are worth less than he sold them for, red when more. Two amounts: green where the first is above the second, red where it is below */
      const gp = new Path2D(), G0 = Math.max(0.002, grow); for (let i = 0; i <= 160; i++) { const g = (G0 * i) / 160; if (i) gp.lineTo(X(g), YO(val(few[1], g))); else gp.moveTo(X(g), YO(val(few[1], g))); } for (let i = 160; i >= 0; i--) { const g = (G0 * i) / 160; gp.lineTo(X(g), YO(val(few[0], g))); } gp.closePath();
      c.globalAlpha = M2; for (const [edge, col, r] of (N.t === 1 ? [[H, NEON.g, 0.26], [0, NEON.r, 0.3]] : [[0, NEON.g, 0.26], [H, NEON.r, 0.3]]) as [number, string, number][]) { const cp = new Path2D(); cp.moveTo(x0, edge); for (let i = 0; i <= 160; i++) cp.lineTo(X(i / 160), YO(val(few[1], i / 160))); cp.lineTo(x1, edge); cp.closePath(); c.save(); c.clip(cp); const gg = c.createLinearGradient(x0, 0, x1, 0); gg.addColorStop(0, `rgba(${col},.02)`); gg.addColorStop(1, `rgba(${col},${r})`); c.fillStyle = gg; c.fill(gp); c.restore(); } c.globalAlpha = 1;
    }
    if (M2 > 0.002 && XD.band) { const ba = X(XD.band[0]), bk = io((grow - XD.band[0]) / 0.25) * M2, bg = c.createLinearGradient(0, TOP - 6, 0, bot); bg.addColorStop(0, `rgba(139,142,149,${(0.13 * bk).toFixed(3)})`); bg.addColorStop(1, `rgba(139,142,149,${(0.03 * bk).toFixed(3)})`); c.fillStyle = bg; c.beginPath(); c.roundRect(ba, TOP - 6, x1 - ba, bot - TOP + 6, 10); c.fill(); if (XD.band[1]) { c.globalAlpha = bk; c.font = `400 14px ${F}`; c.textAlign = 'center'; c.fillStyle = LO; c.fillText(XD.band[1], (ba + x1) / 2, TOP + 20); c.globalAlpha = 1; } }
    if (M2 > 0.002) few.forEach((s, j) => {
      const old = !!s.lev, lit = io((grow - 0.8) / 0.2) * M2, pop = j || N.c === 'w' ? '' : N.c, to = old ? 1 : Math.min(XD.stop || 1, Math.max(0.002, grow)), sp = old ? 0 : sp0; let al = M2 * (j ? (old ? 0.5 : cmp ? [1, 0.7, 0.5, 0.36][j] : 0.66) : 1); if (old) al *= io(grow / 0.35);
      const V = (x: number) => val(s, x); let p = line(V, sp ? Math.min(to, sp) : to, X, own ? YO : Y, al, j && cmp ? 2 : 2.75, old || N.t || (cmp && j) ? 0 : (j ? 0.03 : 0.1) * M2, sp ? '' : pop, lit, old);
      if (sp) { const nx = X(sp), ny = YO(V(sp)); if (to > sp) p = line(V, to, X, YO, al * 0.9, 2.5, 0, '', 0, true, sp); const na = io((grow - sp) / 0.12) * M2; if (na > 0.01 && !j) { c.fillStyle = rgb(na); c.beginPath(); c.arc(nx, ny, 4, 0, 7); c.fill(); c.globalAlpha = na; c.font = `400 14px ${F}`; c.textAlign = 'left'; c.fillStyle = LO; c.fillText(N.mk || 'today', nx + 9, ny + 21); if (XD.open) { const t = s.v ?? lab(s, V(sp)); c.font = `500 20px ${F}`; c.fillStyle = HI; const hw = c.measureText(t).width / 2; let hit = false; for (let q = sp - 0.004; q > 0 && X(q) > nx - hw - 5; q -= 0.004) { const y = YO(V(q)); if (y < ny - 8 && y > ny - 40) { hit = true; break; } } c.fillText(t, hit ? nx + 2 : nx - hw, ny - 16); /* never on the line: where it runs through that place the number begins at the dot */ } c.globalAlpha = 1; } }
      tags.push({ open: !!XD.open, ring: !j && N.j === 'now', x: p[0], y: p[1], a: M2 * io((grow - 0.86) / 0.14), da: al, old, n: XD.en ? XD.en[1] : cmp ? s.n : `${s.n}, ${N.o || over1}`, q: cmp && !j && !N.t ? N.o || (unit ? 'now' : over1) : '', v: XD.en ? XD.en[0] : s.v ?? lab(s, V(grow)), lx: XD.stop ? p[0] + 14 : 0, cmp, dim: cmp && !!j, pop, lit, l: 0 });
    });
    for (const g of tags) {
      if (g.da < 0.01 || g.old) continue;
      if (g.open) { /* the day it comes out: nothing is known yet */ if (g.a < 0.01) continue; c.globalAlpha = g.a; c.fillStyle = '#101113'; c.strokeStyle = HI; c.lineWidth = 1.75; c.beginPath(); c.arc(g.x, g.y, 5.5, 0, 7); c.fill(); c.stroke(); c.globalAlpha = 1; continue; }
      if (g.ring && (g.lit ?? 0) > 0.01) { /* the point that just came out */ c.strokeStyle = rgb(0.7 * g.lit!); c.lineWidth = 1.5; c.beginPath(); c.arc(g.x, g.y, 11, 0, 7); c.stroke(); }
      const col = g.pop ? NEON[g.pop] : '', lit = g.lit ?? 0;
      if (col && lit > 0.01) { const h = c.createRadialGradient(g.x, g.y, 0, g.x, g.y, 22); h.addColorStop(0, `rgba(${col},${(0.38 * lit).toFixed(3)})`); h.addColorStop(1, `rgba(${col},0)`); c.fillStyle = h; c.fillRect(g.x - 22, g.y - 22, 44, 44); } else { c.fillStyle = rgb(g.da * 0.14); c.beginPath(); c.arc(g.x, g.y, 10, 0, 7); c.fill(); }
      c.fillStyle = 'rgb(20,21,23)'; c.globalAlpha = Math.min(1, g.da * 3); c.beginPath(); c.arc(g.x, g.y, 4.5, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = rgb(g.da); c.beginPath(); c.arc(g.x, g.y, 4.5, 0, 7); c.fill(); if (col) { c.fillStyle = `rgba(${col},${lit.toFixed(3)})`; c.beginPath(); c.arc(g.x, g.y, 5, 0, 7); c.fill(); }
    }
    /* the names at the ends of the lines keep clear of each other */
    const P = tags.filter((g) => g.a > 0.01).sort((p, r) => p.y - r.y); for (const g of P) g.l = g.y;
    for (const g of P) g.rows = (g.cmp ? [g.n, g.q] : g.n.split(', ')).flatMap((t) => (t ? fold(t, W - (g.lx || x1 + 20) - 2) : [])).slice(0, 3);
    const tall1 = (g: Tag) => 26 + 16 * g.rows!.length;   // its number and every row under it
    for (let it = 0; it < 60; it++) for (let j = 1; j < P.length; j++) { const ov = tall1(P[j - 1]) * Math.min(1, P[j].a * 1.6, P[j - 1].a * 1.6) - (P[j].l - P[j - 1].l); if (ov > 0) { P[j].l += ov / 2; P[j - 1].l -= ov / 2; } }
    const lo = P.length ? P[P.length - 1].l + tall1(P[P.length - 1]) - 18 - (H - 2) : 0; if (lo > 0) for (const g of P) g.l -= lo;
    c.textAlign = 'left'; for (const g of P) {
      const lx = g.lx || x1 + 20; c.globalAlpha = g.a; c.font = `500 ${g.open ? 17 : 20}px ${F}`; c.fillStyle = g.dim ? '#AEB1B8' : HI; c.fillText(g.v, lx, g.l + 1); if (g.pop && (g.lit ?? 0) > 0.01) { c.globalAlpha = g.a * g.lit!; c.fillStyle = `rgb(${NEON[g.pop]})`; c.fillText(g.v, lx, g.l + 1); c.globalAlpha = g.a; }
      c.fillStyle = LO; c.font = `400 14px ${F}`; g.rows!.forEach((t, i) => c.fillText(t, lx, g.l + 18 + i * 16)); c.globalAlpha = 1;
    }
    dots(over ? -1 : n, rm ? (q > 9 ? 1 : 0) : (q - (F1 ? 0 : S0)) / ((F2 ? CY : S1) - (F1 ? 0 : S0)));
    return (over || none) && !roll && !turn;
  }
  /* the row never says how many there are. The short line is the story playing, it fills. Up to two behind it and three ahead,
     smaller and fainter to the edges. The row slides one step with each story. A press on a dot goes to that story */
  let seen = '', width = '';
  const row = el('div', 'position:absolute;left:-5px;bottom:-4px;width:150px;height:28px;z-index:1', box), D = Array.from({ length: 8 }, () => {
    const b = el('button', 'all:unset;box-sizing:border-box;cursor:pointer;position:absolute;left:0;top:0;display:flex;align-items:center;height:28px;padding:0 5px;opacity:0;-webkit-tap-highlight-color:transparent', row) as unknown as HTMLButtonElement, t = el('span', 'position:relative;display:block;width:5px;height:5px;border-radius:3px;background:rgba(228,229,232,.3);overflow:hidden', b), f = el('span', `position:absolute;left:0;top:0;bottom:0;width:0;border-radius:3px;background:${HI}`, t), d = { b, t, f, m: -1 };
    b.type = 'button'; b.addEventListener('focus', () => { if (b.matches(':focus-visible')) b.style.outline = `2px solid ${HI}`; }); b.addEventListener('blur', () => { b.style.outline = 'none'; });
    b.addEventListener('click', (ev) => { ev.stopPropagation(); if (d.m < 0) return; u = begin(d.m) + (first(d.m) ? S0 : 0); last = 0; wake(); });
    return d;
  });
  function dots(n: number, fill: number) {
    const k = `${n}/${rm}`;
    if (k !== seen) {
      seen = k; width = ''; const x0 = Math.max(0, Math.min(n, 2)) * STEP;
      for (let i = -3; i < 5; i++) {
        const m = n + i, d = D[((m % 8) + 8) % 8], see = n >= 0 && m >= 0 && i > -3 && i < 4, on = !i && n >= 0, far = Math.abs(i), edge = i === -2 || i === 3;
        const x = i < 0 ? x0 + i * STEP : !i ? x0 : n < 0 ? (i - 1) * STEP : x0 + LONG + 10 + (i - 1) * STEP;
        d.m = see ? m : -1; d.b.style.transition = rm ? 'none' : 'transform .45s cubic-bezier(.3,.8,.25,1),opacity .45s ease'; d.t.style.transition = rm ? 'none' : 'width .45s cubic-bezier(.3,.8,.25,1),transform .45s ease';
        d.b.style.transform = `translateX(${x}px)`; d.b.style.opacity = see ? (edge ? '.45' : i === 2 ? '.75' : '1') : '0'; d.b.style.pointerEvents = see ? '' : 'none'; d.b.tabIndex = see ? 0 : -1; d.b.setAttribute('aria-hidden', String(!see));
        d.t.style.width = on ? `${LONG}px` : '5px'; d.t.style.transform = `scale(${edge ? 0.6 : i === 2 ? 0.8 : 1})`; d.f.style.width = '0'; d.b.setAttribute('aria-label', !see ? '' : on ? 'Story playing' : i < 0 ? (far === 1 ? 'Story before' : `${far} stories before`) : i === 1 ? 'Next story' : `${far} stories ahead`);
      }
    }
    if (n < 0) return; const w = `${(cl(fill) * 100).toFixed(1)}%`; if (w !== width) { width = w; D[n % 8].f.style.width = w; }
  }
  let soon = 0;   // with less movement twice a second is enough
  function frame(ts: number) {
    raf = 0; if (dead) return; if (held) { last = 0; return; } size(); const S = get();
    if (S.key !== was) { was = S.key; u = 0; shown = true; list = []; heard = -1; } else if (list.length && u < 2.9) list = []; /* picked anew until it starts: the numbers of now may just have come in */ else if (!list.length) u = Math.min(u, 2);   // nothing to tell yet: the first story starts when it comes
    dt = last ? Math.min(rm ? 1 : 0.05, (ts - last) / 1000) : 0; u += dt; last = ts; const done = W && H ? draw(S) : false; if (vis && rm && !done) { clearTimeout(soon); soon = window.setTimeout(wake, 500); } else if (vis && !done) raf = requestAnimationFrame(frame); else last = 0;
  }
  const wake = () => { if (!raf && !dead) raf = requestAnimationFrame(frame); };
  const mq = matchMedia('(prefers-reduced-motion: reduce)'), mch = () => { rm = less(); wake(); }; mq.addEventListener('change', mch);
  const ob = new IntersectionObserver((es) => { vis = es[es.length - 1].isIntersecting; if (vis) { last = 0; wake(); } }), ro = new ResizeObserver(wake); ob.observe(box); ro.observe(box);
  void document.fonts?.ready.then(() => { laid = 0; wake(); });
  return {
    redraw: wake, hold(on) { held = on; if (!on) wake(); }, go(t, n) { u = n == null ? t : begin(n) + t - (first(n) ? 0 : S0); wake(); },
    stop() { dead = true; cancelAnimationFrame(raf); clearTimeout(soon); ob.disconnect(); ro.disconnect(); mq.removeEventListener('change', mch); box.textContent = ''; },
  };
}
