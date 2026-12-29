// The two doors between a packed page and Sunny for Mac: the page says what happened, and asks the app for everything it needs from the
// server. The page never sees a sign-in. This file comes first, so in tests the clock is already the pretend one when anything else starts.
export type Kind = 'home' | 'sundial' | 'performance' | 'research' | 'company';
export interface Word { page: Kind; acct: 'S' | 'N' | 'T'; accts: ('S' | 'N' | 'T')[]; hide: boolean; uid: string; online: boolean; less: boolean; now: number; room: Record<string, number> }
interface Hands { sunny?: { postMessage(m: unknown): void }; ask?: { postMessage(m: unknown): Promise<{ status: number; body: string }> } }
const w = window as unknown as { sunnyMac?: Word; webkit?: { messageHandlers?: Hands }; __sunny?: unknown }, H = w.webkit?.messageHandlers ?? {};
export const word: Word = w.sunnyMac ?? { page: 'research', acct: 'T', accts: ['S', 'N', 'T'], hide: false, uid: '', online: true, less: false, now: 0, room: { wide: 56, small: 40, first: 108, under: 124, underlow: 104, part: 72 } };
Object.entries(word.room).forEach(([k, v]) => document.documentElement.style.setProperty(`--${k}`, `${v}px`));   // all distances come from the app (Dist in Theme.swift)
export const post = (m: Record<string, unknown>) => { try { H.sunny?.postMessage(m); } catch { /* not inside the app */ } };
export const log = (t: string) => post({ do: 'log', t });
export const listen = (o: Record<string, unknown>) => { w.__sunny = o; };

/** What supabase-js calls instead of the network. The app lets only reading and his own settings through. */
export const ask: typeof fetch = async (to, o) => {
  const u = new URL(typeof to === 'string' ? to : to instanceof URL ? to.href : to.url), head: Record<string, string> = {};
  new Headers(o?.headers).forEach((v, k) => { if (['prefer', 'content-type', 'accept', 'range', 'range-unit'].includes(k)) head[k] = v; });
  const r = await H.ask?.postMessage({ path: u.pathname.slice(1) + u.search, method: o?.method ?? 'GET', head, body: typeof o?.body === 'string' ? o.body : '' });
  if (!r || !r.status) throw new TypeError('The app did not answer');
  return new Response(r.status === 204 ? null : r.body, { status: r.status, headers: { 'content-type': 'application/json' } });
};
if (word.less) { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (q.includes('reduced-motion') ? ({ matches: q.includes('reduce)'), media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => true } as MediaQueryList) : mm(q)); }   // the Mac's own Reduce Motion, for pages that ask the browser
if (word.now) {   // only in tests: the same pretend time as the app around it
  const D = Date, off = word.now - D.now();
  // a locked screen draws nothing, so the clock of the drawings would stand still
  window.requestAnimationFrame = (f) => window.setTimeout(() => f(performance.now()), 16); window.cancelAnimationFrame = (i) => clearTimeout(i);
  window.IntersectionObserver = class {
    private L = new Map<Element, string>(); private t = 0; private m: number[];
    constructor(private f: IntersectionObserverCallback, private o: IntersectionObserverInit = {}) { const m = (o.rootMargin ?? '0px').split(/\s+/).map(parseFloat); this.m = [m[0], m[1] ?? m[0], m[2] ?? m[0], m[3] ?? m[1] ?? m[0]]; }
    private look = () => {
      const r = this.o.root instanceof Element ? this.o.root.getBoundingClientRect() : { top: 0, left: 0, right: innerWidth, bottom: innerHeight }, [a, b, c, d] = this.m, E: IntersectionObserverEntry[] = [];
      this.L.forEach((was, e) => { const q = e.getBoundingClientRect(), on = e.getClientRects().length > 0 && q.bottom >= r.top - a && q.top <= r.bottom + c && q.right >= r.left - d && q.left <= r.right + b, k = String(on); if (k !== was) { this.L.set(e, k); E.push({ isIntersecting: on, target: e, boundingClientRect: q } as IntersectionObserverEntry); } });
      if (E.length) this.f(E, this as unknown as IntersectionObserver);
    };
    observe(e: Element) { this.L.set(e, ''); if (!this.t) this.t = window.setInterval(this.look, 60); } unobserve(e: Element) { this.L.delete(e); } disconnect() { clearInterval(this.t); this.t = 0; this.L.clear(); } takeRecords() { return []; }
  } as unknown as typeof IntersectionObserver;
  window.ResizeObserver = class { private L = new Map<Element, string>(); private t = 0; constructor(private f: ResizeObserverCallback) {} private look = () => { const E: ResizeObserverEntry[] = []; this.L.forEach((was, e) => { const r = e.getBoundingClientRect(), k = `${r.width} ${r.height}`; if (k !== was) { this.L.set(e, k); E.push({ target: e, contentRect: r } as ResizeObserverEntry); } }); if (E.length) this.f(E, this as unknown as ResizeObserver); }; observe(e: Element) { this.L.set(e, ''); if (!this.t) this.t = window.setInterval(this.look, 60); } unobserve(e: Element) { this.L.delete(e); } disconnect() { clearInterval(this.t); this.t = 0; this.L.clear(); } } as unknown as typeof ResizeObserver;
  window.Date = class extends D { constructor(...a: unknown[]) { if (a.length) super(...(a as [number])); else super(D.now() + off); } static now() { return D.now() + off; } } as DateConstructor;
}
/** A page that waits behind another is only see-through, so the browser thinks it is on screen and draws on. Here its drawings get their usual
    pace for the first three seconds, enough to be ready when he comes, and then one picture a second. */
let shown = false, since = 0, line: [number, FrameRequestCallback][] = [], n = 0, wait = 0; const draw = window.requestAnimationFrame.bind(window), drop = window.cancelAnimationFrame.bind(window), real = new Map<number, number>();
const flush = () => { clearTimeout(wait); wait = 0; const L = line; line = []; if (L.length) draw((t) => L.forEach(([, f]) => f(t))); };
window.requestAnimationFrame = (f) => {
  const id = ++n; if (shown || performance.now() - since < 3000) { real.set(id, draw((t) => { real.delete(id); f(t); })); return id; }
  line.push([id, f]); if (!wait) wait = window.setTimeout(flush, 1000); return id;
};
window.cancelAnimationFrame = (id) => { const r = real.get(id); if (r != null) { drop(r); real.delete(id); } else line = line.filter((x) => x[0] !== id); };
export const front = (b: boolean) => { if (b === shown) return; shown = b; since = performance.now(); if (b) flush(); };
window.addEventListener('error', (e) => log(`${e.message} ${e.filename?.split('/').pop()}:${e.lineno}`));
window.addEventListener('unhandledrejection', (e) => log(`promise ${String((e.reason as Error)?.message ?? e.reason)}`));
