// The days on top of Right now (Nik, 30 December 2026), in the measures of his design's right-now.js. Whole weeks, Monday to Friday: last week and
// this week, so a day never changes its place. The filled circle is the day he looks at; today has a ring when that is another day. Days to come,
// closed days and days that were not saved are only a quiet number. Back in time a week at a time, as far as the first saved day.
import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import { ny, today as cal } from '../lib/days';
import { less } from '../lib/motion';

const INK = '#E4E5E8', I2 = '#AEB1B8', MU = '#8B8E95', DIM = '#5E6168', SHOW = 10, WEEK = 5;
export const DAYS_CSS = `.rn-dt{--c:40px;--g:18px;margin:8px 0 40px}.rn-dw{position:relative;width:calc(${SHOW}*(var(--c) + var(--g)) - var(--g));margin:0 auto}.rn-dy{position:relative;display:flex;gap:var(--g);overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;scrollbar-width:none;padding:2px 0}.rn-dy::-webkit-scrollbar{display:none}
.rn .rn-dd{flex:none;display:flex;flex-direction:column;align-items:center;width:var(--c)}.rn .rn-dd.mn{scroll-snap-align:start}.rn .rn-dd:focus-visible{outline:none}.rn-dd:focus-visible i{outline:2px solid ${INK};outline-offset:-4px}.rn-dd span{font-size:14px;line-height:20px;color:${MU};white-space:nowrap;transition:color .2s ease}
.rn-dd i{display:block;width:var(--c);height:var(--c);margin-top:10px;border-radius:50%;background:rgba(255,255,255,.05);font-style:normal;font-size:16px;line-height:var(--c);font-weight:500;text-align:center;color:${I2};transition:background .2s ease,color .2s ease,box-shadow .2s ease}.rn-dd:not(.no):hover i{background:rgba(255,255,255,.12);color:${INK}}
.rn .rn-dd.no{cursor:default}.rn-dd.no span{color:${DIM}}.rn-dd.no i{background:none;color:${DIM};font-weight:400}.rn-dd.td i{color:${INK};box-shadow:inset 0 0 0 1.5px rgba(228,229,232,.45)}.rn .rn-dd.on span{color:${INK}}.rn .rn-dd.on i{background:${INK};color:#101113;box-shadow:none}
.rn .rn-ar{position:absolute;bottom:calc(2px + (var(--c) - 32px)/2);display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:50%;transition:background .16s ease,opacity .2s ease}.rn-ar.l{left:-56px}.rn-ar.r{right:-56px}.rn-ar path{fill:none;stroke:${INK};stroke-opacity:.16;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round;transition:stroke-opacity .35s ease}.rn-dw.sc .rn-ar path{stroke-opacity:.8}.rn .rn-ar:hover{background:rgba(255,255,255,.08)}.rn .rn-ar:hover path,.rn .rn-ar:focus-visible path{stroke-opacity:.8}.rn .rn-ar.no{opacity:0;pointer-events:none}
.rn-in.go{animation:rnGo .3s ease both}@keyframes rnGo{from{opacity:0}to{opacity:1}}
@media (max-width:760px){.rn-dt{--g:12px;--c:min(40px,calc((100vw - 96px - 108px)/10))}.rn-dd i{font-size:14px}.rn .rn-ar{display:none}}
@media (prefers-reduced-motion:reduce){.rn-in.go{animation:none}}`;

const W = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const p2 = (n: number) => String(n).padStart(2, '0'), key = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, add = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n), of = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
/** "Wed, Dec 16" */
export const named = (k: string) => { const d = of(k); return `${W[d.getDay()]}, ${MO[d.getMonth()]} ${d.getDate()}`; };
/** The day this page is about. Until 4:00 AM it is still the day before, as on the rest of the page. */
export const dayNow = () => { const q = ny(); q.setHours(q.getHours() - 4); return key(q); };
export interface Cell { k: string; no: number; w: string; mo: string; /** the first market day of a month says its month */ first: boolean; now: boolean; on: boolean }
/** From the week of the first saved day, at least last week, to the end of this week. Without the weekends. */
export function cells(now: string, list: string[]): Cell[] {
  const t = of(now), w = t.getDay(), fri = add(t, w === 0 ? -2 : w === 6 ? -1 : 5 - w), old = list[0] ? of(list[0]) : null, a = add(fri, -11), b = old ? add(old, 1 - (old.getDay() || 7)) : a, has = new Set(list), out: Cell[] = []; let mo = -1;
  for (let d = b < a ? b : a; d <= fri; d = add(d, 1)) {
    const g = d.getDay(); if (g % 6 === 0) continue; const k = key(d), open = !cal(d).closed, before = add(d, 1 - d.getDate()); let first = false;
    if (open && d.getMonth() !== mo) { let f = before; while (cal(f).closed || cal(f).we) f = add(f, 1); first = key(f) === k; mo = d.getMonth(); }
    const isNow = k === now && open; out.push({ k, no: d.getDate(), w: W[g], mo: MO[d.getMonth()], first, now: isNow, on: isNow || (k < now && has.has(k)) });
  }
  return out;
}
const cl = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export interface RowHandle { /** back to this week */ home: () => void }

export const DayRow = memo(function DayRow({ C, sel, pick, sight, hand }: { C: Cell[]; /** the day he looks at; null is today, or no day at all when the market is closed */ sel: string | null; pick: (k: string | null) => void; /** the days in sight, so they are here before he presses one */ sight: (days: string[]) => void; hand: Ref<RowHandle> }) {
  const row = useRef<HTMLDivElement>(null), max = C.length - SHOW, [a, setA] = useState(max), [moves, setMoves] = useState(false), born = useRef(performance.now()), quiet = useRef<ReturnType<typeof setTimeout>>();
  const step = () => { const b = row.current?.children; return b && b.length > 1 ? (b[1] as HTMLElement).offsetLeft - (b[0] as HTMLElement).offsetLeft : 58; };
  const at = useCallback(() => cl(Math.round((row.current?.scrollLeft ?? 0) / step() / WEEK) * WEEK, 0, max), [max]);
  const slide = useCallback((i: number, quick = false) => row.current?.scrollTo({ left: cl(i, 0, max) * step(), behavior: quick || less() ? 'auto' : 'smooth' }), [max]);
  // more days came in on the left, or a new week began: the same days stay in sight
  const was = useRef(C[0]?.k), far = useRef(0);
  useLayoutEffect(() => { const from = was.current; was.current = C[0]?.k; const same = from === C[0]?.k; slide(same && far.current ? max - far.current : max - (far.current || 0), true); setA(at()); }, [C[0]?.k, C.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const e = row.current!; let w = e.clientWidth; const ro = new ResizeObserver(() => { if (e.clientWidth === w) return; w = e.clientWidth; slide(max - far.current, true); }); ro.observe(e); return () => ro.disconnect(); }, [max, slide]);
  const scrolled = () => { const i = at(); far.current = max - i; if (i !== a) setA(i); if (performance.now() - born.current < 700) return; setMoves(true); clearTimeout(quiet.current); quiet.current = setTimeout(() => setMoves(false), 900); };
  useEffect(() => () => clearTimeout(quiet.current), []);
  useEffect(() => { sight(C.slice(Math.max(0, a - WEEK), a + SHOW).filter((x) => x.on && !x.now).map((x) => x.k)); }, [C, a, sight]);
  useImperativeHandle(hand, () => ({ home: () => slide(max) }), [max, slide]);
  // the left and right keys go one day, when nothing else has the keyboard
  useEffect(() => {
    const ky = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || !/^Arrow(Left|Right)$/.test(e.key) || !(t === document.body || row.current?.contains(t))) return;
      e.preventDefault(); const L = C.filter((x) => x.on), live = L.findIndex((x) => x.now), i = sel ? L.findIndex((x) => x.k === sel) : live < 0 ? L.length : live, z = i + (e.key === 'ArrowLeft' ? -1 : 1); if (z < 0 || z > L.length || (z === L.length && live >= 0)) return;
      const to = L[z] ?? null; pick(to && !to.now ? to.k : null); const g = to ? C.indexOf(to) : C.length - 1, f = at(); if (g < f) slide(Math.floor(g / WEEK) * WEEK); else if (g > f + SHOW - 1) slide(Math.floor(g / WEEK) * WEEK - WEEK);
    };
    window.addEventListener('keydown', ky); return () => window.removeEventListener('keydown', ky);
  }, [C, sel, pick, at, slide]);
  const live = C.some((x) => x.now), end = a >= max;
  return <div className="rn-dt" role="group" aria-label="Which day"><div className={`rn-dw${moves ? ' sc' : ''}`}>
    <Arrow side="l" off={a <= 0} go={() => slide(at() - WEEK)} />
    <div className="rn-dy" ref={row} onScroll={scrolled}>
      {C.map((x, j) => { const on = sel ? x.k === sel : x.now; return <button key={x.k} type="button" disabled={!x.on} className={`rn-dd${j % WEEK ? '' : ' mn'}${x.now ? ' td' : ''}${x.on ? '' : ' no'}${on ? ' on' : ''}`} aria-pressed={on} aria-label={`${x.now ? 'Today, ' : ''}${named(x.k)}${x.on ? '' : ', nothing here'}`}
        onClick={() => pick(x.now || (!live && x.k === sel) ? null : x.k)}><span>{x.first || (!end && j === a) ? x.mo : x.w[0]}</span><i>{x.no}</i></button>; })}
    </div>
    <Arrow side="r" off={end} go={() => slide(at() + WEEK)} />
  </div></div>;
});
const Arrow = ({ side, off, go }: { side: 'l' | 'r'; off: boolean; go: () => void }) => <button type="button" className={`rn-ar ${side}${off ? ' no' : ''}`} aria-label={side === 'l' ? 'The week before' : 'The week after'} tabIndex={off ? -1 : 0} aria-hidden={off} onClick={go}><svg aria-hidden="true" width="8" height="12" viewBox="0 0 8 12"><path d={side === 'l' ? 'M6.5 1.25L1.75 6l4.75 4.75' : 'M1.5 1.25L6.25 6l-4.75 4.75'} /></svg></button>;
/** The ten days in sight, or fewer in a small window: kept here so the page and the test read the same list. */
export const useCells = (now: string, list: string[] | null) => useMemo(() => cells(now, list ?? []), [now, list]);
