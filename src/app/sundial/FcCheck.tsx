// The hedge check: the hedge button beside Sundial's tabs, a quiet line on the hedge card, and the run laid over that
// card. All three follow one clock, so they always show the same step. It plays once for each new reason it woke up.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { clock, md, ny } from '../lib/days';
import { words } from '../lib/fmt';
import { less } from '../lib/motion';
import { useApp } from '../lib/state';
import { cx, st, useCss } from '../ui/style';
import type { Check } from './CalcModel';

const CSS = `@keyframes hlInA{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}@keyframes hlInB{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes hlFlow{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}.hlG{background-size:150% 100%;animation:hlFlow 7s ease-in-out infinite}
@keyframes hlTurn{to{transform:rotate(360deg)}}@keyframes hlBack{to{transform:rotate(-360deg)}}
@keyframes hlBreath{0%,100%{transform:scale(.8);opacity:.55}50%{transform:scale(1.25);opacity:1}}@keyframes hlPing{0%{transform:scale(.4);opacity:.9}100%{transform:scale(1.9);opacity:0}}
.hoT{animation:hlTurn 12s steps(12) infinite}.hoA{animation:hlTurn 1.8s linear infinite}.hoB{animation:hlBack 1.2s linear infinite}.hoD{animation:hlBreath 4s ease-in-out infinite}.hoP{animation:hlPing 1.5s ease-out infinite}
.hlA{animation:hlInA .5s steps(22) both}.hlB{animation:hlInB .5s steps(22) both}
@media (prefers-reduced-motion:reduce){.hlA,.hlB,.hlG,.hoA,.hoB,.hoD,.hoP,.hoT{animation:none}}`;
const GR = 'linear-gradient(100deg,#0B3BD9 0%,#3D5BFF 26%,#6A35D9 52%,#B4276E 76%,#C92A3A 100%)';
const MU = '#8B8E95', INK = '#E4E5E8', CELL = 'rgba(255,255,255,.1)', AMB = '#FFF000', LIT = '#00ECA0';
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), low = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

// ---- the clock ----
const at = (c: Check) => { const F = 6, match = F + c.funds.length, ans = match + 1 + c.sizes.length; return { F, match, ans, rest: ans + 1 }; };
const S = { c: null as Check | null, k: -1, t: null as ReturnType<typeof setTimeout> | null, subs: new Set<() => void>() };
const tell = () => S.subs.forEach((f) => f());
const KEY = 'sunny.check';
const seen = (): Record<string, string[]> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { return {}; } };
const items = (c: Check) => { const [d, w, ...r] = c.id.split('|'); return { k: `${d}|${w}`, r }; };
function mark(c: Check) { const { k, r } = items(c), a = seen(); a[k] = [...new Set([...(a[k] ?? []), ...r])]; try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(a).slice(-8)))); } catch { /* private window: it plays again next time */ } }
function tick() {
  if (S.t) clearTimeout(S.t);
  S.t = null;
  const c = S.c; if (!c) return;
  const A = at(c), k = S.k; if (k >= A.rest || !S.subs.size) return;
  const ms = k === 0 ? 1600 : k === 1 ? 3200 : k === 2 ? 1600 : k < 5 ? 1700 : k === 5 ? 1900 : k < A.match ? 1300 : k === A.match ? 1900 : k < A.ans ? 1200 : c.a === 1 ? 3200 : 14000;
  S.t = setTimeout(() => { S.t = null; S.k++; if (S.k === A.ans && S.c) mark(S.c); tell(); tick(); }, ms);
}
function give(c: Check) {
  const was = S.c; S.c = c;
  if (was && was.id === c.id) { if (!S.t) tick(); return; }
  const { k, r } = items(c), old = seen()[k] ?? [];
  // k 0 is the circle asleep, a moment before it wakes
  S.k = !less() && r.some((x) => !old.includes(x)) ? 0 : at(c).rest;
  tell(); tick();
}
// the clock stops when nobody looks and goes on where it was
const sub = (f: () => void) => { S.subs.add(f); if (!S.t) tick(); return () => { S.subs.delete(f); if (!S.subs.size && S.t) { clearTimeout(S.t); S.t = null; } }; };
function useCheck(c: Check | null | undefined) {
  useCss('hedge-check', CSS); useApp();
  const k = useSyncExternalStore(sub, () => S.k, () => -1);
  useEffect(() => { if (c) give(c); }, [c]);
  if (!c) return null;
  const A = at(c), n = S.c?.id === c.id ? k : A.rest, chg = c.a !== 1, run = n > 0 && n < A.ans, wait = n <= 0 || n >= A.rest;
  const when = c.at ? clock(ny(new Date(c.at))) : md(c.day), short = when.replace(/ [AP]M$/, '');
  const say = n <= 0 ? '' : n === 1 ? c.w : n === 2 ? 'running the hedge' : n === 3 ? 'reading your total book' : n === 4 ? 'reading your delta' : n === 5 ? 'reading your bets'
    : n < A.match ? (n - A.F < 3 ? `running ${c.funds[n - A.F].t}` : 'running 11 sector funds') : n === A.match ? `${c.match} is a good match` : n < A.ans ? `running ${c.sizes[n - A.match - 1].l}${/delta/.test(c.sizes[n - A.match - 1].l) ? ' of QQQ' : ''}` : chg ? 'found a change' : 'nothing to change';
  const left = n >= A.rest && chg, ans = n === A.ans, col = run ? '#E4E5E8' : (ans && chg) || left ? AMB : INK;
  return { A, k: n, chg, run, wait, when, short, say, left, ans, col, go: n === 1 ? '.5' : run ? '.32' : '0', cl: n % 2 ? 'hlA' : 'hlB', mu: run ? '#C6C8CD' : MU };
}
type V = NonNullable<ReturnType<typeof useCheck>>;

function Dial({ v, size }: { v: V; size: number }) {
  return <span aria-hidden="true" style={{ position: 'relative', flex: 'none', width: size, height: size, color: v.col }}>
    <span className={cx(v.k === 1 && 'hoP')} style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '1px solid currentColor', opacity: 0, boxSizing: 'border-box' }} />
    <svg width={size} height={size} viewBox="0 0 20 20" style={{ position: 'relative', display: 'block' }}>
      <g className={cx(v.run ? 'hoA' : v.wait && 'hoT')} style={{ transformOrigin: '10px 10px', opacity: v.wait ? 0.85 : 1, transition: 'opacity .6s ease' }}><circle cx="10" cy="10" r="8.5" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeDasharray: v.run ? '18 35.4' : v.wait ? '9 44.4' : '53.4 0', transition: 'stroke-dasharray .7s cubic-bezier(.2,.7,.2,1)' }} /></g>
      <g className={cx(v.run && 'hoB')} style={{ transformOrigin: '10px 10px', opacity: v.run ? 1 : 0, transition: 'opacity .6s ease' }}><circle cx="10" cy="10" r="5.2" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeDasharray: '9 23.7' }} /></g>
      <circle className={cx(v.wait && 'hoD')} cx="10" cy="10" r="2" style={{ fill: 'currentColor', transformOrigin: '10px 10px' }} />
    </svg>
  </span>;
}

/** The one hedge button beside the tabs (Nik, 29 Dec 2026). Asleep it says how the hedge stands and a press opens it. When a check runs it opens
 *  to the left, says each step, ends on the answer and closes again; a press on it then opens Forecast. `play` is off where the run is shown elsewhere. */
export function One({ c, name, on, play, onSheet, onForecast }: { c: Check | null | undefined; name: string; on: boolean; play: boolean; onSheet: () => void; onForecast: () => void }) {
  const v = useCheck(c), live = play && !!v && !v.wait, k = live ? v.k : 0, chg = !!v?.chg, end = live && v.ans, lab = useRef<HTMLSpanElement>(null), [w, setW] = useState(0);
  useLayoutEffect(() => { const f = () => { if (lab.current) setW(Math.ceil(lab.current.getBoundingClientRect().width)); }; f(); void document.fonts?.ready.then(f); }, [name]);
  const s = !live ? name : end ? (chg ? `Found a change: ${low(c!.t)}` : on ? 'Hedge on, nothing to change' : 'Nothing to change') : cap(v.say), names = k === 1 && c!.names && s.length + c!.names.length < 66 ? c!.names : '';
  const last = v ? ` Last checked ${v.when}, ${chg ? 'found a change' : 'nothing to change'}.` : '';
  const D = { ...(v ?? {}), k, run: live && !end, wait: !live, col: (live ? end && chg : !on || chg) ? AMB : live ? INK : LIT } as V;
  return <div style={{ display: 'flex', width: '100%', minWidth: 0, fontVariantNumeric: 'tabular-nums' }}>
    <button type="button" aria-haspopup={live ? undefined : 'dialog'} onClick={live ? onForecast : onSheet} title={live ? '' : last.trim()} aria-label={live ? `Hedge check: ${s}. Opens Forecast` : `${name}.${last} Open the hedge`} className={st('hover', 'box-shadow:inset 0 0 0 1px rgba(255,255,255,.2)')}
      style={{ all: 'unset', cursor: 'pointer', position: 'relative', isolation: 'isolate', overflow: 'hidden', boxSizing: 'border-box', flex: 'none', width: live ? 500 : w ? 49 + w : 'auto', maxWidth: '100%', height: 32, marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px 0 9px', whiteSpace: 'nowrap', borderRadius: 999, background: '#1A1B1E', transition: 'width .75s cubic-bezier(.3,.9,.25,1)', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.085)', fontFamily: "'Inter',system-ui,sans-serif", fontSize: 13, lineHeight: '18px', fontWeight: 500, color: INK }}>
      <span aria-hidden="true" className="hlG" style={{ position: 'absolute', inset: 0, zIndex: -1, borderRadius: 'inherit', backgroundImage: GR, opacity: !live || end ? 0 : k === 1 ? 0.5 : 0.32, transition: 'opacity 1.1s ease', WebkitMaskImage: 'linear-gradient(90deg,#000 15%,rgba(0,0,0,.25) 100%)', maskImage: 'linear-gradient(90deg,#000 15%,rgba(0,0,0,.25) 100%)' }} />
      <Dial v={D} size={16} />
      <span key={live ? `s${k}` : 'name'} ref={live ? undefined : lab} className={live ? v.cl : undefined} style={{ flex: 'none', whiteSpace: 'nowrap', color: INK }}>{s}</span>
      {names && <span className={v!.cl} style={{ flex: 'none', whiteSpace: 'nowrap', opacity: 0.78, color: INK }}>{names}</span>}
      <span style={{ flex: 'none', marginLeft: 'auto', color: AMB }}>{end && chg ? 'See it ›' : ''}</span>
    </button>
  </div>;
}

/** The quiet line on the hedge card. A press shows the last answer again. */
export function Foot({ c }: { c: Check }) {
  const v = useCheck(c); if (!v) return null;
  return <button type="button" onClick={() => { S.k = v.A.ans; tell(); tick(); }} aria-label={`${v.left ? `Found a change: ${c.t}` : 'Nothing to change'}. Show the last check`} style={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 9, fontSize: 13, lineHeight: '18px', color: v.left ? INK : MU, alignSelf: 'flex-start', padding: '6px 0', margin: '-6px 0' }}>
    <Dial v={v} size={14} />
    <span style={{ whiteSpace: 'nowrap' }}>{v.left ? `Found ${c.at ? 'at' : 'on'} ${v.short}: ${low(c.t)} ›` : `Last checked ${v.short}, nothing to change`}</span>
  </button>;
}

const cells = (color: string) => `repeating-linear-gradient(90deg,${color} 0 2px,transparent 2px 5px)`;
/** The run, laid over the hedge card: each line fills as it is read, then one of the answers lights up. */
export function Inside({ c }: { c: Check }) {
  const v = useCheck(c); if (!v) return null;
  const { A, k } = v, live = k > 0 && k < A.rest, on = live ? k : 99;
  const txt = (t: string) => <span style={{ flex: '1 1 auto', minWidth: 0, textWrap: 'pretty', color: INK }}>{t}</span>;
  const cell = (t: string, n: string, w: number | null, was: boolean, best: boolean, tw: number) => <span key={t} style={{ flex: '1 1 0', minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, whiteSpace: 'nowrap', opacity: was ? 1 : 0.4, transition: 'opacity .35s ease', color: best ? INK : v.mu }}>
    <span style={{ flex: 'none', width: tw }}>{t}</span>
    <span aria-hidden="true" style={{ display: 'block', flex: 1, height: 7, background: cells(CELL) }}><span style={{ display: 'block', height: 7, width: was && w != null ? `${Math.max(0, Math.min(100, w))}%` : '0%', background: cells(best ? LIT : v.mu), transition: 'width .7s steps(12)' }} /></span>
    <span style={{ flex: 'none', width: 38, textAlign: 'right' }}>{was ? n : ''}</span>
  </span>;
  const rows: [string, React.ReactNode, number][] = [['Your hedge', txt(c.hedge), 2], ['Your total book', txt(words(c.book)), 3], ['Your delta', txt(c.delta), 4], ['Your bets', txt(c.bets), 5],
    ['Moves with it', c.funds.map((f, i) => cell(f.t, f.c == null ? '' : f.c.toFixed(2), f.c == null ? null : f.c * 100, on >= A.F + i, on >= A.match && f.t === c.match, 30)), A.F],
    ['Covers a 10% drop', c.sizes.map((z, i) => cell(cap(z.l), `${z.c}%`, z.c, on >= A.match + 1 + i, on >= A.ans && i === c.pick, 74)), A.match + 1]];
  const why = v.ans ? words(c.r) : v.run && k > 1 ? `${cap(c.w)}.` : '', N = ['Close', 'Keep', 'Add', ...(c.a === 3 ? ['Take some off'] : [])];
  return <div aria-live="polite" aria-label="The hedge check" aria-hidden={!live} style={{ position: 'absolute', inset: 0, zIndex: 2, pointerEvents: 'none', isolation: 'isolate', overflow: 'hidden', display: 'flex', borderRadius: 28, background: '#1A1B1E', opacity: live ? 1 : 0, visibility: live ? 'visible' : 'hidden', transition: `opacity .8s ease,visibility 0s linear ${live ? '0s' : '.8s'}`, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.07)', fontSize: 13, lineHeight: '18px', color: INK }}>
    <span aria-hidden="true" className="hlG" style={{ position: 'absolute', inset: 0, zIndex: -1, backgroundImage: GR, opacity: k === 1 ? 0.5 : v.run ? 0.3 : 0, transition: 'opacity 1.1s ease', WebkitMaskImage: 'linear-gradient(90deg,#000 20%,transparent 92%)', maskImage: 'linear-gradient(90deg,#000 20%,transparent 92%)' }} />
    <div style={{ flex: 'none', boxSizing: 'border-box', width: 400, padding: '24px 26px', display: 'flex', flexDirection: 'column' }}>
      <span style={{ display: 'flex', alignItems: 'center', gap: 12, color: v.mu }}><Dial v={v} size={20} />{v.run ? 'Hedge check' : v.chg ? 'Found a change' : `Ran ${v.when}`}</span>
      <span style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span key={`t${k}`} className={v.cl} style={{ fontSize: 24, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em', whiteSpace: k === 1 ? 'normal' : 'nowrap' }}>{v.ans && v.chg ? c.t : cap(v.say)}</span>
        {k === 1 && c.names && <span className={v.cl} style={{ color: v.mu }}>{c.names}</span>}
        <span style={{ color: v.mu, textWrap: 'pretty' }}>{why}</span>
      </span>
      <div role="group" aria-label="The answers it can give" style={{ marginTop: 'auto', paddingTop: 14, display: 'flex', gap: 22 }}>
        {N.map((l, i) => { const lit = v.ans && c.a === i; return <span key={l} aria-current={lit} style={{ display: 'flex', alignItems: 'center', gap: 8, color: lit ? INK : v.mu, transition: 'color .4s ease' }}><span aria-hidden="true" style={{ width: 5, height: 5, borderRadius: 1, background: lit ? (c.a === 1 ? INK : AMB) : CELL, transition: 'background .4s ease' }} />{l}</span>; })}
      </div>
    </div>
    <div style={{ flex: 1, minWidth: 0, boxSizing: 'border-box', padding: '18px 28px', background: 'rgba(255,255,255,.035)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      {rows.map(([l, x, need]) => <Fragment key={l}><div style={{ display: 'grid', gridTemplateColumns: '136px minmax(0,1fr)', gap: 20, alignItems: 'center', height: 34, opacity: on >= need ? 1 : 0.3, transition: 'opacity .4s ease' }}>
        <span style={{ color: v.mu }}>{l}</span>
        <span style={{ display: 'flex', gap: 32, alignItems: 'center', minWidth: 0, opacity: on >= need ? 1 : 0, transition: 'opacity .35s ease' }}>{x}</span>
      </div></Fragment>)}
    </div>
  </div>;
}
