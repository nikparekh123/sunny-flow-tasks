/* eslint-disable @typescript-eslint/no-explicit-any */
// The company pop-up (from the design's position-panel.js, drawing and timing as they were): a sheet from the bottom with
// what the whole position makes at any price on any day. Every option is priced on its own strike, last day and volatility,
// with no drift, so today's price and day give exactly today's worth. It shows only, it never places an order.
import { MINUS, usd } from '../lib/fmt';
import type { Leg, Pos } from './CardData';
import { gap, VW } from './CardData';
import type { Mine, Ranges } from './ViewsStore';

const G = '#00ECA0', R = '#FF3D52', Y = '#FFF000', INK = '#E4E5E8', MU = '#8B8E95', DAY = 864e5;
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const cm = (v: number) => Math.round(v).toLocaleString('en-US');
/** A price on the chart: whole dollars from $200, cents under it. */
const px$ = (v: number) => '$' + (v >= 1000 ? cm(v) : v >= 200 ? v.toFixed(0) : v.toFixed(2).replace(/\.00$/, ''));
const k$ = (v: number) => usd(v, true), pct = (v: number) => (v < 0 ? '\u2193' : '\u2191') + Math.abs(v).toFixed(1) + '%', mi = (v: number | string) => String(v).replace('-', MINUS);

function N(x: number) { const t = 1 / (1 + .2316419 * Math.abs(x)), d = .3989423 * Math.exp(-x * x / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; }
/** One option: what it is worth, and its delta. */
function opt(put: boolean, S: number, K: number, T: number, iv: number): [number, number] {
  S = Math.max(S, .0001); if (T <= 0 || iv <= 0) { const itm = put ? S < K : S > K; return [itm ? Math.abs(S - K) : 0, itm ? (put ? -1 : 1) : 0]; }
  const q = iv * Math.sqrt(T), a = (Math.log(S / K) + iv * iv / 2 * T) / q, b = a - q; return put ? [K * N(-b) - S * N(-a), N(a) - 1] : [S * N(a) - K * N(b), N(a)];
}
interface L1 { c: boolean; q: number; K: number; e: number; iv: number; now: number; paid: number }
/** The position and how it is worth, from today (days from today, New York). */
function model(n: Pos, today: string) {
  const T0 = Date.parse(today + 'T00:00:00Z'), day = (iso: string) => Math.max(0, Math.round((Date.parse(iso + 'T00:00:00Z') - T0) / DAY));
  const L: L1[] = n.legs.map((l: Leg) => ({ c: !l[0], q: l[1], K: l[2], e: day(l[3]), iv: l[4], now: l[5] ?? 0, paid: l[6] })), first = (f: (l: L1) => boolean) => { const a = L.filter(f).map((l) => l.e); return a.length ? Math.min(...a) : null; };
  const pe = first((l) => !l.c && l.q > 0), end = Math.max(1, first((l) => l.c && l.q < 0) ?? pe ?? 365), V0 = n.sh * n.px + L.reduce((a, l) => a + l.q * 100 * l.now, 0);
  /* S, days from today: what it is worth, and its delta. An option that ended earlier no longer counts: it is held at what it is worth at today's price */
  const raw = (S: number, t: number): [number, number] => { let v = n.sh * S, d = n.sh; for (const x of L) { if (x.e < t) { v += x.q * 100 * opt(!x.c, n.px, x.K, 0, 0)[0]; continue; } const o = opt(!x.c, S, x.K, (Math.max(x.e, t ? x.e : .5) - t) / 365, x.iv); v += x.q * 100 * o[0]; d += x.q * 100 * o[1]; } return [v, d]; };
  const b0 = raw(n.px, 0), gapv = V0 - b0[0], gapd = n.d - b0[1];
  return {
    n, L, T0, end, so: (n.sh ? n.upD ?? 0 : 0) + L.reduce((a, l) => a + l.q * 100 * (l.now - l.paid), 0),
    /** Made from today, and the delta there. What the formula and the board still disagree on today runs out by the end date, and with the distance from today's price */
    at: (S: number, t: number): [number, number] => { const r = raw(S, t), f = 1 - Math.min(t, end) / end; return [r[0] + gapv * f - V0, r[1] + gapd * f * Math.max(0, 1 - Math.abs(S / n.px - 1) * 10)]; },
    /** Delta far above every strike, with the options that are still there on that day */
    up: (t: number) => n.sh + L.reduce((a, l) => a + (l.c && l.e >= t ? l.q * 100 : 0), 0),
  };
}
/** The ways back into the range his view asks for. Each says where it leaves him. Only strikes he already has are named. */
function ways(m: ReturnType<typeof model>, mine: Mine, rg: Ranges): [string, string, number][] {
  const n = m.n, g = gap(n, mine, rg), W: [string, string, number][] = []; if (!g || g.ok) return W;
  const pc = (d: number) => Math.round((n.d + d) / n.sh * 100), a = Math.abs(g.off), Q = m.L.filter((l) => l.c && l.q < 0).sort((x, y) => x.K - y.K), dl = (l: L1) => opt(false, n.px, l.K, Math.max(l.e, .5) / 365, l.iv)[1] * 100;
  if (g.off > 0) {
    const l = Q[0], free = Math.floor(n.sh / 100) - n.cs, c = l ? Math.min(free, Math.ceil(a / dl(l))) : 0;
    if (l && c > 0) { const d = new Date(m.T0 + l.e * DAY); W.push(['Sell ' + c + ' more' + (c === 1 ? ' call' : ' calls') + ' at ' + px$(l.K), MO[d.getUTCMonth()] + ' ' + d.getUTCFullYear(), pc(-c * dl(l))]); }
    W.push(['Sell ' + cm(a) + ' shares', '', pc(-a)]);
  } else {
    let left = a, got = 0, cnt = 0, lo: number | null = null, hi = 0; for (const l of Q) { if (left <= 0) break; const d = dl(l), c = Math.min(-l.q, Math.max(1, Math.round(left / d))); cnt += c; got += c * d; left -= c * d; lo ??= l.K; hi = l.K; }
    if (cnt) W.push(['Buy back ' + cnt + (cnt === 1 ? ' call' : ' calls'), lo === hi ? px$(hi) : px$(lo!) + ' to ' + px$(hi), pc(got)]); W.push(['Buy ' + cm(a) + ' shares', '', pc(a)]);
  }
  return W;
}
/* If a strike is used. Calls sold add up from the lowest strike: when the price is past $200, the ones at $170 and $185 are gone too, so each strike counts every call at or under it, and each put every put at or over it. Money is since bought, with what was paid for puts and taken in for calls */
function used(m: ReturnType<typeof model>, K: number, c: boolean, sold: boolean): [string, string, 1?] {
  const n = m.n, sh = (v: number) => cm(v) + (Math.round(v) === 1 ? ' share' : ' shares'), lf = (v: number) => (v > 0 ? cm(v) + ' left' : 'None left'), avg = n.avg ?? 0;
  if (c && sold) {
    let Q = 0, g = 0; m.L.forEach((l) => { if (l.c && l.q < 0 && l.K <= K) { Q -= l.q * 100; g -= l.q * 100 * (l.K - avg + l.paid); } });
    if (Q <= n.sh) return ['If exercised: sells ' + sh(Q), lf(n.sh - Q) + ', ' + k$(g) + ' on those sold'];
    if (Q <= n.sh + n.cb * 100) return ['If exercised: covered', (n.sh ? 'Your shares and calls bought cover ' : 'Your calls bought cover ') + sh(Q)];
    return ['If exercised: ' + cm(Q - n.sh - n.cb * 100) + ' short', (n.sh ? 'You own ' + cm(n.sh) + (n.cb ? ' and calls on ' + cm(n.cb * 100) : '') : 'You hold calls on ' + cm(n.cb * 100)) + ', they take ' + cm(Q), 1];
  }
  if (c) { const q = m.L.filter((l) => l.c && l.q > 0 && l.K === K).reduce((a, l) => a + l.q, 0); return ['If you use them: buys ' + sh(q * 100), 'Costs ' + usd(q * 100 * K)]; }
  let left = n.sh, u = 0, g = 0, all = 0; m.L.filter((l) => !l.c && l.q > 0 && l.K >= K).sort((a, b) => b.K - a.K).forEach((l) => { const t = Math.min(l.q * 100, left); all += l.q * 100; left -= t; u += t; g += t * (l.K - avg) - l.q * 100 * l.paid; });
  return n.sh ? ['If you use them: sells ' + sh(u), lf(n.sh - u) + ', ' + k$(g) + ' on those sold'] : ['If you use them: ' + cm(all) + ' short', 'You own no shares', 1];
}

const CSS = '.pp{position:absolute;inset:0;z-index:60;font-family:Inter,system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;color:#E4E5E8;-webkit-font-smoothing:antialiased;overflow:hidden;visibility:hidden}.pp.fx{position:fixed}.pp.on{visibility:visible}.pp *{box-sizing:border-box}'
    + '.pp-b{position:absolute;inset:0;background:rgba(24,25,28,.62);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);opacity:0;transition:opacity .3s ease}.pp.up .pp-b{opacity:1}'
    + '.pp-s{position:absolute;left:0;right:0;bottom:0;height:75%;display:flex;flex-direction:column;border-radius:28px 28px 0 0;background:#000;transform:translateY(102%);transition:transform .44s cubic-bezier(.2,.8,.2,1);outline:none}.pp.up .pp-s{transform:none}.pp.dg .pp-s{transition:none}'
    + '.pp-sc{flex:1;min-height:0;overflow-y:auto;scrollbar-width:none;padding:0 max(48px,calc(50% - 720px)) 40px}.pp-sc::-webkit-scrollbar{display:none}'
    + '.pp button{all:unset;box-sizing:border-box;cursor:pointer}.pp button:focus-visible,.pp input:focus-visible,.pp-c:focus-visible{outline:2px solid #E4E5E8;outline-offset:3px;border-radius:8px}'
    + '.pp-h{flex:none;touch-action:none;position:relative;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:28px max(48px,calc(50% - 720px)) 12px}.pp-h i{position:absolute;left:50%;top:10px;width:40px;height:4px;margin-left:-20px;border-radius:2px;background:rgba(255,255,255,.18)}'
    + '.pp-t{display:flex;align-items:baseline;gap:12px;min-width:0;white-space:nowrap}.pp-t b{font-size:26px;line-height:32px;font-weight:600;letter-spacing:-.02em}.pp-t span{font-size:15px;line-height:20px;color:#AEB1B8}'
    + '.pp button.pp-x{flex:none;width:36px;height:36px;border-radius:50%;background:#1C1C1E;display:flex!important;align-items:center;justify-content:center}.pp button.pp-x:hover{background:#2C2C2E}'
    + '.pp-el{position:relative;margin:0 0 20px;padding-left:16px;font-size:15px;line-height:21px;text-wrap:pretty}.pp-el i{position:absolute;left:0;top:7px;width:8px;height:8px;border-radius:50%}.pp-el b{font-weight:600;margin-right:4px}.pp-el span{color:#AEB1B8}'
    + '.pp-top{display:flex;align-items:flex-start;justify-content:space-between;gap:20px}.pp-big{font-size:52px;line-height:56px;font-weight:600;letter-spacing:-.035em}.pp-sub{margin-top:4px;font-size:15px;line-height:21px;color:#8B8E95}.pp-sub em{white-space:nowrap;font-style:normal;color:#E4E5E8;font-weight:600}'
    + '.pp-seg{flex:none;display:flex;padding:3px;border-radius:999px;background:#1C1C1E}.pp-seg button{height:32px;padding:0 15px;border-radius:999px;display:flex;align-items:center;font-size:13px;font-weight:600;color:#AEB1B8;white-space:nowrap}.pp-seg button[aria-pressed=true]{background:#48484A;color:#FFFFFF}'
    + '.pp-c{position:relative;margin-top:14px;height:clamp(210px,29vh,380px);cursor:crosshair;touch-action:pan-y;user-select:none;-webkit-user-select:none}.pp-c svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;display:block}'
    + '.pp-cw{position:relative}.pp-hit{position:absolute;inset:0;pointer-events:none}.pp .pp-hit button{position:absolute;pointer-events:auto;touch-action:manipulation}.pp-pop{position:absolute;left:0;top:0;padding:10px 14px;border-radius:14px;background:#303136;box-shadow:0 8px 24px rgba(0,0,0,.35);font-size:13px;line-height:18px;color:#AEB1B8;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .16s ease}.pp-pop.on{opacity:1}.pp-pop b{display:block;font-size:15px;line-height:20px;font-weight:600;color:#E4E5E8}.pp-pop b i{display:inline-block;width:7px;height:7px;margin-right:7px;border-radius:50%;background:#FF3D52;vertical-align:1px}'
    + '.pp-ct{display:grid;grid-template-columns:1fr 1fr;gap:48px;margin-top:18px}.pp-l{display:flex;justify-content:space-between;align-items:center;height:24px;font-size:14px;line-height:20px;color:#8B8E95}.pp-l em{font-style:normal;color:#E4E5E8;font-weight:600}'
    + '.pp button.pp-re{font-size:13px;line-height:20px;font-weight:600;color:#E4E5E8;visibility:hidden}.pp button.pp-re.on{visibility:visible}'
    + '.pp input[type=range]{-webkit-appearance:none;appearance:none;display:block;width:100%;height:32px;margin:2px 0 0;background:none;cursor:pointer}.pp input[type=range]::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(90deg,#E4E5E8 var(--p,50%),#2C2C2E var(--p,50%))}.pp input[type=range]::-moz-range-track{height:4px;border-radius:2px;background:linear-gradient(90deg,#E4E5E8 var(--p,50%),#2C2C2E var(--p,50%))}.pp input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:32px;height:20px;margin-top:-8px;border:0;border-radius:10px;background:#F1F2F4}.pp input[type=range]::-moz-range-thumb{width:32px;height:20px;border:0;border-radius:10px;background:#F1F2F4}'
    + '.pp-e{display:flex;justify-content:space-between;font-size:12px;line-height:16px;color:#8B8E95}'
    + '.pp-g{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:20px;margin-top:32px}.pp-g>div{min-width:0}.pp-g span{display:block;font-size:13px;line-height:18px;color:#8B8E95}.pp-g b{display:block;margin:2px 0;font-size:24px;line-height:30px;font-weight:600;letter-spacing:-.02em;white-space:nowrap}'
    + '.pp-w{margin-top:36px;padding:22px 26px;border-radius:22px;background:#111112;display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,2fr);gap:24px;align-items:center}.pp-w h4{margin:0;font-size:17px;line-height:24px;font-weight:600;letter-spacing:-.01em}.pp-w p{margin:2px 0 0;font-size:13px;line-height:18px;color:#8B8E95}.pp-ws{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px}.pp-ws b{display:block;font-size:15px;line-height:20px;font-weight:600}.pp-ws span{display:block;font-size:13px;line-height:18px;color:#8B8E95}'
    + '.pp-st{--cs-bg:#1A1B1E;padding:8px 0 28px;margin-bottom:28px;border-bottom:1px solid rgba(255,255,255,.08)}.pp-st h4{margin:0 0 14px;font-size:17px;line-height:24px;font-weight:600;letter-spacing:-.01em}'
    + '.pp-s:focus{outline:none}'
    /* a few words about the company first, as on the Mac */ + '.pp-ab{margin:4px 0 32px;font-variant-numeric:normal}.pp-ab b{display:block;font-size:20px;line-height:28px;font-weight:600;letter-spacing:-.015em}.pp-ab p{margin:6px 0 0;max-width:820px;font-size:15px;line-height:22px;color:#AEB1B8;text-wrap:pretty}'
    + '.pp-g .pp-pe{color:#E4E5E8}.pp-pe:empty{display:none}'
    + '.pp.lk-gray .pp-b{background:rgba(0,0,0,.62);-webkit-backdrop-filter:none;backdrop-filter:none}.pp.lk-gray .pp-s{background:#1A1B1E}.pp.lk-gray .pp-w{background:#222327}.pp.lk-gray .pp-seg{background:#25262A}.pp.lk-gray .pp button.pp-x,.pp.lk-gray button.pp-x{background:#25262A}@media (prefers-reduced-motion:reduce){.pp-s,.pp-b{transition:none!important}}';
let uid = 0;
const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const words = (a?: { h: string; t: string } | null) => (a ? '<div class="pp-ab">' + (a.h ? '<b>' + esc(a.h) + '</b>' : '') + (a.t ? '<p>' + esc(a.t) + '</p>' : '') + '</div>' : '');
export interface Panel { close: () => void; kill: () => void; update: (n: Pos) => void }
export function openPanel(n0: Pos, o: { today: string; mine: Mine; rg: Ranges; /** its steps, drawn, or nothing */ steps?: () => string; /** a few words about the company: one sentence and a paragraph */ about?: () => { h: string; t: string } | null; onClose: () => void }): Panel {
    let ro: ResizeObserver | null = null;
    if (!document.getElementById('pp-css')) { const s = document.createElement('style'); s.id = 'pp-css'; s.textContent = CSS; document.head.appendChild(s); }
    let m = model(n0, o.today), n = m.n; const root = document.createElement('div'), id = 'pp' + (++uid), last = document.activeElement as HTMLElement | null, nm = esc(n.nm), el = n.el;
    const date = (x: number, wd?: 1) => { const q = new Date(m.T0 + x * DAY); return (wd ? WD[q.getUTCDay()] + ' ' : '') + MO[q.getUTCMonth()] + ' ' + q.getUTCDate() + ' \u2019' + String(q.getUTCFullYear()).slice(2); };
    root.className = 'pp fx lk-gray'; root.setAttribute('data-no-motion', '');
    const far0 = Math.max(...m.L.map((x) => Math.abs(x.K / n.px - 1) * 100), 26), r0 = Math.min(120, Math.ceil(far0 * 1.15 / 5) * 5), W = ways(m, o.mine, o.rg), g = gap(n, o.mine, o.rg), vw = VW.find((v) => v[0] === o.mine.v)?.[1];
    root.innerHTML = '<div class="pp-b"></div><section class="pp-s" role="dialog" aria-modal="true" tabindex="-1" aria-label="' + nm + '"><div class="pp-h"><i></i><div class="pp-t">' + '<b>' + nm + '</b>' + '<span data-r="px">' + px$(n.px) + '</span></div><button class="pp-x" aria-label="Close"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12" stroke="#E4E5E8" stroke-width="1.8" stroke-linecap="round"/></svg></button></div><div class="pp-sc">'
      + '<div data-r="ab">' + words(o.about?.()) + '</div>'
      /* where shares are added on the way up comes first, above the chart */
      + '<div data-r="st">' + (o.steps?.() ?? '') + '</div>'
      /* the outside number: [what it says, the two sides, its group]. A company with no line shows nothing */
      + (el ? '<p class="pp-el"><i style="background:' + (/^Helped|^Ahead/.test(el[2]) ? '#8CB29B' : /^Hurt/.test(el[2]) ? '#D0868A' : /^Behind/.test(el[2]) ? Y : MU) + '"></i><b>' + el[0] + '</b> <span>' + el[1] + '</span></p>' : '')
      + '<div class="pp-top"><div><div class="pp-big" data-r="big"></div><div class="pp-sub" data-r="sub"></div></div><div class="pp-seg" role="group" aria-label="Count profit"><button data-b="0">From today</button><button data-b="1">Since bought</button></div></div>'
      + '<div class="pp-cw"><div class="pp-c" role="slider" tabindex="0" aria-label="Price of ' + nm + '. Use the arrow keys"></div><div class="pp-hit"></div><div class="pp-pop" role="status"></div></div>'
      + '<div class="pp-ct"><div><span class="pp-l"><span data-r="dt"></span></span><input type="range" min="0" max="' + m.end + '" step="1" aria-label="Date"><span class="pp-e"><span>Today</span><span>' + date(m.end) + '</span></span></div><div><span class="pp-l"><span data-r="zm"></span><button class="pp-re">Reset</button></span><input type="range" min="10" max="120" step="5" aria-label="Zoom"><span class="pp-e"><span>Closer</span><span>Wider</span></span></div></div>'
      + '<div class="pp-g"><div><span>Most you can make</span><b data-r="mx"></b><span data-r="mxs"></span></div><div><span>Most you can lose</span><b data-r="mn"></b><span data-r="mns"></span><span data-r="mnp" class="pp-pe"></span></div><div><span>You break even at</span><b data-r="be"></b><span data-r="bes"></span></div><div><span>Your delta there</span><b data-r="dl"></b><span data-r="dls"></span></div><div><span>Time value, each day</span><b data-r="th"></b><span data-r="ths"></span></div></div>'
      + (W.length && g ? '<div class="pp-w"><div><h4>' + cm(Math.abs(g.off)) + ' delta too ' + (g.off > 0 ? 'high' : 'low') + '</h4><p>You have ' + String(g.have).replace('-', '\u2212') + '%. ' + vw + ' is ' + mi(g.want[0]) + ' to ' + mi(g.want[1]) + '%.</p></div><div class="pp-ws">' + W.map((w, i) => { return '<div><b>' + (i ? 'Or ' + w[0].charAt(0).toLowerCase() + w[0].slice(1) : w[0]) + '</b><span>' + [w[1], w[2] == null ? '' : (w[1] ? 'b' : 'B') + 'rings you to ' + String(w[2]).replace('-', '\u2212') + '%'].filter(Boolean).join(', ') + '</span></div>'; }).join('') + '</div></div>' : '')
      + '</div></section>';
    document.body.appendChild(root);
    const q = (s: string) => root.querySelector(s) as HTMLElement, E: Record<string, HTMLElement> = {}; root.querySelectorAll<HTMLElement>('[data-r]').forEach((e) => { E[e.getAttribute('data-r')!] = e; });
    const box = q('.pp-c'), sh = q('.pp-s'), In = root.querySelectorAll('input'), S: { t: number; r: number; b: number; x: number; hov: boolean; pop: { id: string; K: number } | null } = { t: m.end, r: r0, b: 0, x: n.px, hov: false, pop: null }, A: any = {}; let dead = false, atEnd = true, stepH = o.steps?.() ?? '', aboutH = words(o.about?.());
    function bas(v: number) { return v + (S.b ? m.so : 0); }
    function set(k: string, v: string) { if (E[k].textContent !== v) E[k].textContent = v; }
    /* a price that is really a strike is shown as the strike */
    function snap(v: number) { m.L.forEach((l) => { if (Math.abs(v / l.K - 1) < .008) v = l.K; }); return v; }
    function calc() {
      A.lo = n.px * (1 - Math.min(S.r, 92) / 100); A.hi = n.px * (1 + S.r / 100); A.pts = []; const X: number[] = [], C = 220; let i: number; for (i = 0; i <= C; i++) X.push(A.lo + (A.hi - A.lo) * i / C); m.L.forEach(function (l) { if (l.K > A.lo && l.K < A.hi) X.push(l.K); }); X.sort(function (a, b) { return a - b; }); X.forEach(function (x) { A.pts.push([x, bas(m.at(x, S.t)[0])]); });
      /* the most it can make or lose, looked for from zero to far past every strike */
      const top = Math.max(...m.L.map((l) => l.K), n.px) * 3, F: number[] = []; let mn = [0, 1e15], mx = [0, -1e15]; for (i = 0; i <= 900; i++) F.push(top * i / 900); m.L.forEach(function (l) { F.push(l.K); }); F.push(n.px); F.sort(function (a, b) { return a - b; }); const V = F.map((x) => { const v = bas(m.at(x, S.t)[0]); if (v < mn[1]) mn = [x, v]; if (v > mx[1]) mx = [x, v]; return v; }), tol = Math.max(30, (mx[1] - mn[1]) * .002), plate = (z: number[], d: number) => { let j = F.indexOf(z[0]); while (F[j + d] != null && Math.abs(V[j + d] - z[1]) < tol) j += d; return snap(F[j]); };
      const Z: number[] = []; for (i = 1; i < F.length; i++) if ((V[i - 1] < -.5) !== (V[i] < -.5)) Z.push(V[i] === V[i - 1] ? F[i] : F[i - 1] + (F[i] - F[i - 1]) * V[i - 1] / (V[i - 1] - V[i])); 
      const up = m.up(S.t); if (up > 0) { set('mx', 'No limit'); set('mxs', n.cs ? (n.sh ? (n.cb ? 'fewer calls sold than you can cover' : 'fewer calls sold than shares') : 'more calls bought than sold') : 'no calls sold'); } else { set('mx', k$(mx[1])); set('mxs', 'at ' + px$(up === 0 ? plate(mx, -1) : snap(mx[0])) + (up === 0 ? ' or over' : '')); }
      if (up < 0) { let far1: number | null = null; for (i = V.length - 1; i > 0; i--) if (V[i] < 0 && V[i - 1] >= 0) { far1 = F[i]; break; } set('mn', 'No limit'); set('mns', far1 ? 'above ' + px$(Z[Z.length - 1] || far1) + (n.sh ? ', more calls than shares' : ', more calls sold than bought') : n.sh ? 'more calls sold than shares' : 'more calls sold than bought'); } else { const p = plate(mn, 1), at0 = mn[0] < top / 900 && !m.L.some((l) => l.K === p); set('mn', k$(mn[1])); set('mns', at0 ? 'if it goes to $0' : 'at ' + px$(p) + ' or under'); }
      set('be', Z.length ? Z.slice(0, 2).map(px$).join(' and ') : 'None'); E.be.style.fontSize = Z.length > 1 ? '19px' : ''; set('bes', Z.length ? Math.abs(Z[0] / n.px - 1) < .0005 ? 'the price now' : pct((Z[0] / n.px - 1) * 100) + ' from now' : 'at any price');
      const dropped = m.L.filter((l) => l.e < S.t && l.q > 0); /* only when it matters: puts that end before the date he picked no longer protect, so the most he can lose is bigger */ set('mnp', dropped.length ? (dropped[0].c ? 'calls bought end ' : 'puts end ') + date(Math.min(...dropped.filter((l) => l.c === dropped[0].c).map((l) => l.e))).split(' \u2019')[0] : '');
      set('dt', ''); E.dt.innerHTML = '<em>' + date(S.t, 1) + '</em>' + (S.t === 0 ? ' \u00b7 today' : ' \u00b7 in ' + S.t + (S.t === 1 ? ' day' : ' days')); E.zm.innerHTML = 'Zoom <em>' + (S.r > 92 ? '\u221292% to +' + S.r + '%' : '\u00b1' + S.r + '%') + '</em>';
      In[0].style.setProperty('--p', 'calc(16px + ' + S.t / m.end + ' * (100% - 32px))'); In[1].style.setProperty('--p', 'calc(16px + ' + (S.r - 10) / 110 + ' * (100% - 32px))'); In[0].max = String(m.end); In[0].value = String(S.t); In[1].value = String(S.r); q('.pp-re').classList.toggle('on', S.t !== m.end || S.r !== r0);
      root.querySelectorAll('[data-b]').forEach((b) => { b.setAttribute('aria-pressed', String(+b.getAttribute('data-b')! === S.b)); });
    }
    function draw() {
      const w = box.clientWidth, h = box.clientHeight; if (!w) return; const T = 34, B = h - 52, ys: number[] = A.pts.map((p: number[]) => p[1]); let a = Math.min(...ys, 0), b = Math.max(...ys, 0); const pad = (b - a || 1) * .08; a -= pad; b += pad;
      A.X = (v: number) => { return (v - A.lo) / (A.hi - A.lo) * w; }; A.Y = (v: number) => { return T + (b - v) / (b - a) * (B - T); }; A.w = w; A.T = T; A.B = B; const z = A.Y(0), X = A.X, Yy = A.Y;
      /* cut the line where it crosses zero, so each side has its own colour */
      const seg: { s: number; p: number[][] }[] = []; let cur: (typeof seg)[0] | null = null; A.pts.forEach((p: number[], i: number) => { const s = p[1] >= 0 ? 1 : 0; if (!cur) { cur = { s: s, p: [p] }; seg.push(cur); return; } if (s !== cur.s) { const o1 = A.pts[i - 1], c = [o1[0] + (p[0] - o1[0]) * o1[1] / (o1[1] - p[1]), 0]; cur.p.push(c); cur = { s: s, p: [c] }; seg.push(cur); } cur.p.push(p); });
      let ln = '', ar = ''; seg.forEach((s) => { const d = s.p.map((p, i) => { return (i ? 'L' : 'M') + X(p[0]).toFixed(1) + ' ' + Yy(p[1]).toFixed(1); }).join(''); ln += '<path d="' + d + '" fill="none" stroke="' + (s.s ? G : R) + '" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>'; ar += '<path d="' + d + 'L' + X(s.p[s.p.length - 1][0]).toFixed(1) + ' ' + z.toFixed(1) + 'L' + X(s.p[0][0]).toFixed(1) + ' ' + z.toFixed(1) + 'Z" fill="url(#' + id + (s.s ? 'g' : 'r') + ')"/>'; });
      const mv = (n.iv / 100) * Math.sqrt(S.t / 365), l = Math.max(0, X(n.px * (1 - mv))), r = Math.min(w, X(n.px * (1 + mv))); let band = S.t > 0 ? '<rect x="' + l.toFixed(1) + '" y="' + T + '" width="' + (r - l).toFixed(1) + '" height="' + (B - T) + '" fill="url(#' + id + 'b)"/>' : '';
      if (S.t > 0 && r - l > 170) band += '<text x="' + (l + 12).toFixed(1) + '" y="' + (A.Y(bas(m.at(Math.max(A.lo, n.px * (1 - mv)), S.t)[0])) > (T + B) / 2 ? T + 20 : B - 12) + '" fill="' + MU + '" font-size="12">Expected move \u00b1' + (mv * 100).toFixed(0) + '%</text>';
      /* Nik: 'remove all these lines', then 'we need the strike label'. Labels and a small dot on the line, no lines. Strikes too close to read are joined into one */
      let ax = '', dots = ''; const C: any[] = [], half = (c: any) => { return Math.max(c.t.length * 6.2, c.v.length * 7.9) / 2 + 6; }, name = (c: any) => { c.t = (c.q < 0 ? 'Sold ' : 'Bought ') + Math.abs(c.q) + (c.c ? ' call' : ' put') + (Math.abs(c.q) === 1 ? '' : 's'); c.v = (c.o < 0 ? '\u2190 ' : '') + (c.lo === c.hi ? px$(c.lo) : px$(c.lo) + ' to ' + px$(c.hi)) + (c.o > 0 ? ' \u2192' : ''); /* o: past the edge of the zoom, so it waits at that edge with an arrow */ c.x = c.o ? (c.o > 0 ? w + 6 : -6) : (X(c.lo) + X(c.hi)) / 2; c.w = half(c); return c; };
      m.L.forEach((l) => { if (l.e < S.t) return; const o1 = l.K <= A.lo ? -1 : l.K >= A.hi ? 1 : 0; if (!o1) dots += '<circle cx="' + X(l.K).toFixed(1) + '" cy="' + Yy(bas(m.at(l.K, S.t)[0])).toFixed(1) + '" r="3.5" fill="#000" stroke="' + INK + '" stroke-width="1.5"/>'; C.push(name({ c: l.c, q: l.q, lo: l.K, hi: l.K, o: o1 })); }); C.sort((p, q) => p.lo - q.lo);
      /* the same kind, too close to read: joined into one label */
      for (let g = 1; g < C.length; g++) { const c0 = C[g - 1], c1 = C[g]; if (c0.c === c1.c && c0.q * c1.q > 0 && c0.o === c1.o && c1.x - c0.x < c0.w + c1.w) { C.splice(g - 1, 2, name({ c: c0.c, q: c0.q + c1.q, lo: c0.lo, hi: c1.hi, o: c0.o })); g = 0; } }
      /* nothing is dropped: a label that would touch the price now, or its neighbour, steps aside */
      const nw: any = { t: 'Now', v: px$(n.px), now: 1, x: X(n.px) }; nw.w = half(nw); const Lf = C.filter((c) => c.x < nw.x).reverse(), Rt = C.filter((c) => c.x >= nw.x); let e0 = nw.x - nw.w, e1 = nw.x + nw.w; Lf.forEach((c) => { c.x = Math.max(c.w - 6, Math.min(c.x, e0 - c.w)); e0 = c.x - c.w; }); Rt.forEach((c) => { c.x = Math.max(c.x, e1 + c.w); e1 = c.x + c.w; }); for (let z1 = w + 6, k1 = Rt.length - 1; k1 >= 0; k1--) { Rt[k1].x = Math.min(Rt[k1].x, z1 - Rt[k1].w); z1 = Rt[k1].x - Rt[k1].w; }
      C.concat(nw).forEach((c) => { ax += '<text text-anchor="middle" x="' + c.x.toFixed(1) + '" y="' + (B + 24) + '" font-size="12" fill="' + MU + '">' + c.t + '</text><text text-anchor="middle" x="' + c.x.toFixed(1) + '" y="' + (B + 42) + '" font-size="13" font-weight="' + (c.now ? 600 : 500) + '" fill="' + (c.now ? INK : '#C7C9CE') + '">' + c.v + '</text>'; });
      box.innerHTML = '<svg aria-hidden="true"><defs><linearGradient id="' + id + 'b" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FFF" stop-opacity="0"/><stop offset=".25" stop-color="#FFF" stop-opacity=".06"/><stop offset=".75" stop-color="#FFF" stop-opacity=".06"/><stop offset="1" stop-color="#FFF" stop-opacity="0"/></linearGradient><linearGradient id="' + id + 'g" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + T + '" y2="' + z.toFixed(1) + '"><stop offset="0" stop-color="#FFF" stop-opacity=".2"/><stop offset="1" stop-color="#FFF" stop-opacity=".03"/></linearGradient><linearGradient id="' + id + 'r" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + B + '" y2="' + z.toFixed(1) + '"><stop offset="0" stop-color="#FFF" stop-opacity=".2"/><stop offset="1" stop-color="#FFF" stop-opacity=".03"/></linearGradient></defs>' + band + ar + '<path d="M0 ' + z.toFixed(1) + 'H' + w + '" stroke="rgba(255,255,255,.22)" stroke-width="1"/>' + ln + dots + ax + '<g data-h><path data-v stroke="#F1F2F4" stroke-width="1.5"/><circle data-o r="13" fill="rgba(255,255,255,.12)"/><circle data-d r="7" fill="#FFFFFF" stroke="#000" stroke-width="3"/><text data-a font-size="14" font-weight="500" fill="' + INK + '" text-anchor="middle"/><text data-m font-size="20" font-weight="600" fill="' + INK + '"/></g></svg>';
      hits(C); H = {}; ['v', 'o', 'd', 'a', 'm'].forEach((k) => { H[k] = box.querySelector('[data-' + k + ']'); }); point();
    }
    let H: Record<string, any> = {}; const pop = q('.pp-pop'), hit = q('.pp-hit');
    /* a strike can be tapped, on its dot or its label */
    function hits(C: any[]) { hit.innerHTML = ''; const add = (x: number, y: number, w: number, h: number, l: string, f: (e: MouseEvent) => void, d?: 1) => { const b = document.createElement('button'); b.style.cssText = 'left:' + (x - w / 2) + 'px;top:' + (y - h / 2) + 'px;width:' + w + 'px;height:' + h + 'px'; if (d) { b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); } else b.setAttribute('aria-label', l + ', what happens if used'); b.addEventListener('click', f); hit.appendChild(b); };
      C.forEach((c) => { add(c.x, A.B + 28, c.w * 2 - 6, 44, c.t + ' ' + c.v, () => { show(c.q < 0 ? c.hi : c.lo, c.c, c.q < 0); }); });
      const D = m.L.filter((l) => l.e >= S.t && l.K > A.lo && l.K < A.hi); D.forEach((l) => { add(A.X(l.K), A.Y(bas(m.at(l.K, S.t)[0])), 34, 34, '', (e) => { const bx = box.getBoundingClientRect(), at = (e.clientX - bx.left) / (bx.width / box.clientWidth || 1), z = D.slice().sort((a, b) => Math.abs(A.X(a.K) - at) - Math.abs(A.X(b.K) - at))[0]; show(z.K, z.c, z.q < 0); }, 1); });
      if (S.pop) place(); }
    function show(K: number, c: boolean, sold: boolean) { const id = K + '' + c + sold; if (S.pop && S.pop.id === id) { hide(); return; } S.pop = { id: id, K: K }; const t = used(m, K, c, sold); pop.innerHTML = '<b>' + (t[2] ? '<i></i>' : '') + t[0] + '</b>' + t[1]; S.x = Math.max(A.lo, Math.min(A.hi, K)); S.hov = false; point(); place(); pop.classList.add('on'); }
    function place() { if (!S.pop) return; const x = A.X(Math.max(A.lo, Math.min(A.hi, S.pop.K))), y = +H_y(S.pop.K), w = pop.offsetWidth, h = pop.offsetHeight, up = y - h - 18 >= -18; pop.style.left = Math.max(0, Math.min(A.w - w, x - w / 2)).toFixed(1) + 'px'; pop.style.top = (up ? y - h - 18 : y + 20).toFixed(1) + 'px'; }
    function H_y(K: number) { return A.Y(bas(m.at(Math.max(A.lo, Math.min(A.hi, K)), S.t)[0])); }
    function hide() { if (!S.pop) return false; S.pop = null; pop.classList.remove('on'); S.x = n.px; S.hov = false; point(); return true; }
    function point() {
      const x = Math.max(A.lo, Math.min(A.hi, S.x)), a = m.at(x, S.t), v = bas(a[0]), X = A.X(x), y = A.Y(v), now = Math.abs(x / n.px - 1) < .0004, dl = (a[1] < -.5 ? 'short ' : 'long ') + cm(Math.abs(a[1]));
      H.v.setAttribute('d', 'M' + X.toFixed(1) + ' ' + A.T + 'V' + A.B); H.v.style.display = S.hov ? '' : 'none'; H.o.setAttribute('cx', X); H.o.setAttribute('cy', y); H.d.setAttribute('cx', X); H.d.setAttribute('cy', y);
      H.a.textContent = S.hov ? px$(x) + (now ? '' : '  \u00b7  ' + pct((x / n.px - 1) * 100)) + '  \u00b7  \u0394 ' + dl : ''; const aw = (H.a.getComputedTextLength ? H.a.getComputedTextLength() : 180) / 2 + 2; H.a.setAttribute('x', Math.max(aw, Math.min(A.w - aw, X)).toFixed(1)); H.a.setAttribute('y', A.T - 12);
      H.m.textContent = S.hov ? k$(v) : ''; /* beside the dot, on the side the line is not */ const up = a[1] >= 0; let left = X > A.w * .72, below = up !== left; if (below && y > A.B - 44) { if (left ? X + 110 < A.w : X > 110) { left = !left; below = false; } } H.m.setAttribute('text-anchor', left ? 'end' : 'start'); H.m.setAttribute('x', (X + (left ? -18 : 18)).toFixed(1)); H.m.setAttribute('y', Math.max(A.T + 18, Math.min(A.B - 6, y + (below ? 34 : -20))).toFixed(1));
      set('big', k$(v)); const ot = S.b ? a[0] : a[0] + m.so; E.sub.innerHTML = 'If ' + nm + ' is at <em>' + px$(x) + '</em> on ' + date(S.t, 1) + ' \u00b7 ' + (S.b ? 'from today ' : 'since bought ') + '<em>' + k$(ot) + '</em>';
      set('dl', (a[1] < -.5 ? '\u2212' : '') + cm(Math.abs(a[1]))); set('dls', 'at ' + px$(x)); const lt = S.t >= m.end, tx = lt ? n.px : x, tt = lt ? 0 : S.t, th = m.L.length ? m.at(tx, tt + 1)[0] - m.at(tx, tt)[0] : 0; set('th', k$(th)); set('ths', m.L.length ? lt || !tt ? 'right now' : 'on that date' : 'no options');
      box.setAttribute('aria-valuemin', A.lo.toFixed(0)); box.setAttribute('aria-valuemax', A.hi.toFixed(0)); box.setAttribute('aria-valuenow', x.toFixed(2)); box.setAttribute('aria-valuetext', px$(x) + ', ' + k$(v) + ', delta ' + dl);
    }
    function all() { if (S.pop) hide(); calc(); draw(); }
    const mv = (e: PointerEvent) => { if (S.pop) { if (e.type !== 'pointerdown') return; hide(); } const r = box.getBoundingClientRect(), z = r.width / box.clientWidth || 1, x = (e.clientX - r.left) / z; S.x = A.lo + Math.max(0, Math.min(1, x / A.w)) * (A.hi - A.lo); if (Math.abs(A.X(n.px) - x) < 4) S.x = n.px; S.hov = true; point(); }, off = () => { if (S.pop) return; S.x = n.px; S.hov = false; point(); };
    box.addEventListener('pointermove', mv); box.addEventListener('pointerdown', mv); box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') off(); });
    hit.addEventListener('pointermove', mv); q('.pp-sc').addEventListener('pointerdown', (e) => { if (!(e.target as Element).closest('.pp-cw')) hide(); });
    box.addEventListener('keydown', (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); S.hov = true; S.x = Math.max(A.lo, Math.min(A.hi, S.x + d * (A.hi - A.lo) / 100)); point(); } }); box.addEventListener('blur', off);
    In[0].addEventListener('input', () => { const v = +In[0].value, wd = new Date(m.T0 + v * DAY).getUTCDay(); S.t = v && v < m.end ? Math.max(0, v - (wd === 6 ? 1 : wd === 0 ? 2 : 0)) : v; atEnd = S.t === m.end; all(); }); In[1].addEventListener('input', () => { S.r = +In[1].value; all(); });
    q('.pp-re').addEventListener('click', (e) => { e.preventDefault(); S.t = m.end; atEnd = true; S.r = r0; all(); }); root.querySelectorAll('[data-b]').forEach((b) => { b.addEventListener('click', () => { S.b = +b.getAttribute('data-b')!; all(); }); });
    function close() { if (dead) return; dead = true; root.classList.remove('dg'); sh.style.transform = ''; root.classList.remove('up'); document.removeEventListener('keydown', key); ro?.disconnect(); setTimeout(() => root.remove(), 460); last?.focus?.({ preventScroll: true }); o.onClose(); }
    function key(e: KeyboardEvent) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (!hide()) close(); } if (e.key === 'Tab') { const f = [...root.querySelectorAll<HTMLElement>('button,input,[tabindex="0"]')].filter((x) => x.offsetParent && x.tabIndex >= 0 && getComputedStyle(x).visibility !== 'hidden'), i = f.indexOf(document.activeElement as HTMLElement); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } } }
    document.addEventListener('keydown', key); q('.pp-x').addEventListener('click', close);  q('.pp-b').addEventListener('click', close);
    /* pull it down by the top to close */
    let y0: number | null = null; const hd = q('.pp-h'); hd.addEventListener('pointerdown', (e) => { if ((e.target as Element).closest('button')) return; y0 = e.clientY; hd.setPointerCapture(e.pointerId); root.classList.add('dg'); }); hd.addEventListener('pointermove', (e) => { if (y0 != null) sh.style.transform = 'translateY(' + Math.max(0, e.clientY - y0) + 'px)'; }); const up = (e: PointerEvent) => { if (y0 == null) return; const d = e.clientY - y0; y0 = null; root.classList.remove('dg'); void sh.offsetHeight; sh.style.transform = ''; if (d > 90) close(); }; hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up);
    root.classList.add('on'); all(); ro = new ResizeObserver(() => { if (box.clientWidth !== A.w) draw(); }); ro.observe(box);
    void root.offsetWidth; root.classList.add('up'); sh.focus({ preventScroll: true });
    return { close, kill: () => { dead = true; document.removeEventListener('keydown', key); ro?.disconnect(); root.remove(); },
      /* new prices while it is open: the numbers move, what he picked stays */
      update: (x: Pos) => { if (dead || S.pop) return; m = model(x, o.today); n = m.n; set('px', px$(n.px)); { const h = words(o.about?.()); if (h !== aboutH) { aboutH = h; E.ab.innerHTML = h; } } { const h = o.steps?.() ?? ''; if (h !== stepH) { stepH = h; E.st.innerHTML = h; } } if (atEnd) S.t = m.end; S.t = Math.min(S.t, m.end); if (!S.hov) S.x = n.px; calc(); draw(); } };
}
