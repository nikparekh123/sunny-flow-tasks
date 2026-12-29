// Performance: what the book made since a day he picks, one line, and beside it where it came from (design of 29 Dec 2026).
// One sentence with four blanks decides everything: Show ___ of ___ since ___ against ___. The sums are in model.ts, the
// drawing in PerfChart.ts. The rows of the list always add up to its last one. The mouse on a row draws that part beside the
// total, a click keeps it. The mouse on the chart goes back in time, and the list shows that day.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { usePage, warm } from '../lib/data';
import { usd } from '../lib/fmt';
import { less } from '../lib/motion';
import { ACCT_NAME, set, useApp, type Acct } from '../lib/state';
import { useCss } from '../ui/style';
import { FIRST, FUND, MON, from, months, read, rows, view, type Book, type Days, type L, type Now, type Of, type Part, type Pick, type View } from './model';
import { mountPerf, type Chart, type Feed } from './PerfChart';

const CSS = `
.pz button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}
.pz .pz-t{border-bottom:1px solid rgba(228,229,232,.36);color:#E4E5E8;transition:border-color .2s}
.pz .pz-t:hover,.pz .pz-t[aria-expanded=true]{border-color:#E4E5E8}
.pz .pz-m:hover,.pz .pz-m:focus-visible{background:rgba(255,255,255,.07)}
.pz .pz-m:focus-visible{outline-offset:-2px!important}
.pz-s{scrollbar-width:none}.pz-s::-webkit-scrollbar{display:none}
@keyframes pzIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.pz-p{animation:pzIn .16s ease both}
@media (prefers-reduced-motion:reduce){.pz-p{animation:none}}`;
const MU = '#8B8E95', KEEP = 'sunny.perf';
const kept = (): Pick => { try { return { ...FIRST, ...JSON.parse(sessionStorage.getItem(KEEP) ?? '{}') }; } catch { return FIRST; } };
type Menu = 'st' | 'of' | 'since' | 'vs';
interface Row { id: string; t: string; on: boolean; go: () => void }
interface Group { t?: string; cols?: string; rows: Row[]; date?: ReactNode }

export default function Performance() {
  useCss('perf', CSS);
  const { acct, accts, hide } = useApp(), d = usePage<Days>(acct, 'perfdays'), w = usePage<Now>(acct, 'perf');
  const [pick, setPick0] = useState(kept), [menu, setMenu] = useState<Menu | null>(null), [over, setOver] = useState<string | null>(null), [kept1, setKept1] = useState<string | null>(null), [at, setAt] = useState<number | null>(null);
  const setPick = useCallback((f: (p: Pick) => Partial<Pick>) => setPick0((p) => { const n = { ...p, ...f(p) }; try { sessionStorage.setItem(KEEP, JSON.stringify(n)); } catch { /* private window */ } return n; }), []);
  // while the other person's numbers are on their way the last picture stays
  const last = useRef<{ b: Book; a: Acct } | null>(null), book = useMemo(() => (d.data?.v === 2 && w.data?.v === 2 ? { b: read(d.data, w.data), a: acct } : null), [d.data, w.data, acct]);
  if (book) last.current = book; const cur = book ?? last.current;
  const many = accts.includes('T'), paint = useRef(new Map<string, string>());   // a login with one account is spoken to as you, without a name
  const v = useMemo(() => { if (!cur || !cur.b.n) return null; const x = view(cur.b, pick, many ? cur.a : 'T', paint.current, many); paint.current = x.paint; return x; }, [cur, pick, hide, many]);   // eslint-disable-line react-hooks/exhaustive-deps -- hidden amounts change the words
  useEffect(() => { if (book) accts.forEach((a) => { if (a !== acct) { warm(a, 'perfdays'); warm(a, 'perf'); } }); }, [!!book]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ---- the rows. They keep their places while he looks: only another question puts them in a new order
  const ask = v && cur ? [cur.a, v.of, pick.since, v.sel.join(''), pick.ru].join('|') : '', order = useRef({ ask: '', ids: [] as string[] });
  const R = useMemo(() => { if (!v) return []; const o = order.current, ids = v.parts.map((q) => q.id); if (o.ask !== ask || o.ids.length !== ids.length || !ids.every((i) => o.ids.includes(i))) order.current = { ask, ids }; return rows(v.parts, order.current.ids); }, [v, ask]);
  const list = !v || R.length > 1, lit = list ? (R.find((q) => q.id === over) ?? R.find((q) => q.id === kept1))?.id ?? null : null;
  const L = useMemo((): L[] => { if (!v) return []; const q = R.find((x) => x.id === lit); return q ? [{ id: `r:${q.id}`, n: q.n, v: q.v, c: q.c, w: 1.75, a: 1, z: 2 }, ...v.L] : v.L; }, [v, R, lit]);

  // ---- the chart asks for what stands now on every frame
  const box = useRef<HTMLDivElement>(null), chart = useRef<Chart | null>(null), feed = useRef<Feed>({ id: '', L: [], X: [], D: [], sticks: [], parts: [], at: setAt });
  feed.current = v ? { id: `${ask}|${pick.bar}`, L, X: v.X, D: v.D, sticks: v.sticks, parts: list ? R : [], at: setAt } : { ...feed.current, L: [] };
  useEffect(() => { const c = mountPerf(box.current!, () => feed.current); chart.current = c; return () => { c.stop(); chart.current = null; }; }, []);
  useEffect(() => { chart.current?.redraw(); });

  // ---- the four blanks and what each opens
  const wrap = useRef<HTMLDivElement>(null), words = v?.words ?? { st: 'the strategy', of: 'the whole book', since: 'the start', vs: 'nothing' };
  const shut = useCallback((focus = true) => { setMenu((m) => { if (m && focus) wrap.current?.querySelector<HTMLElement>(`[data-m=${m}]`)?.focus({ preventScroll: true }); return null; }); }, []);
  const one = (p: Partial<Pick>) => () => { setPick(() => p); shut(); };
  let G: Group[] = [];
  if (v && cur && menu === 'st') G = [{ t: 'Pick one or more', rows: [{ id: 'all', t: 'The whole strategy', on: v.whole, go: () => setPick(() => ({ st: null })) }, ...v.has.map((i) => ({ id: `p${i}`, t: v.partName(i), on: !v.whole && v.sel.includes(i), go: () => setPick(() => { const a = v.whole ? [] : v.sel, n = a.includes(i) ? a.filter((x) => x !== i) : [...a, i].sort(); return { st: n.length && n.length < v.has.length ? n : null }; }) }))] }];
  if (v && cur && menu === 'of') {
    const is = (o: Of) => v.of === o, row = (o: Of, t: string): Row => ({ id: o, t, on: is(o), go: one({ of: o }) });
    G = [...(many ? [{ t: 'Whose', rows: (['T', 'S', 'N'] as Acct[]).map((a) => ({ id: a, t: ACCT_NAME[a], on: acct === a, go: () => set({ acct: a }) })) }] : []),
      { t: 'What', rows: [row('book', 'The whole book'), ...(v.bets ? [row('bets', 'Bets')] : []), ...(v.secs ? [row('secs', 'Sectors')] : []), ...(v.top ? [row('top', 'Top five')] : []), row('cos', 'Every stock')] },
      { t: 'One stock', cols: v.stocks.length > 6 ? 'repeat(3,auto)' : '1fr', rows: v.stocks.map((t) => row(`k:${t}`, cur.b.nm.get(t) ?? t)) }];
  }
  if (v && cur && menu === 'since') {
    const i0 = from(cur.b, pick.since), M = months(cur.b), Y = [...new Set(M.map((m) => m.slice(0, 4)))].reverse(), D = cur.b.D;
    G = [{ rows: [{ id: 'start', t: 'The start', on: !i0, go: one({ since: 'start' }) }], date: <label style={{ display: 'block', padding: '10px 12px 4px' }}><span style={{ display: 'block', paddingBottom: 6, fontSize: 13, lineHeight: '18px', color: MU }}>Your own date</span>
      <input type="date" min={D[0]} max={D[D.length - 1]} value={D[i0]} aria-label="Your own date" onChange={(e) => { const x = e.target.value; if (/^\d{4}-\d\d-\d\d$/.test(x) && x >= D[0] && x <= D[D.length - 1]) setPick(() => ({ since: x === D[0] ? 'start' : x })); }} style={{ boxSizing: 'border-box', width: 172, height: 40, padding: '0 12px', border: 0, borderRadius: 12, background: 'rgba(255,255,255,.07)', color: '#E4E5E8', colorScheme: 'dark', font: '500 15px/40px Inter,system-ui,sans-serif' }} /></label> },
    ...Y.map((y) => { const q = M.filter((m) => m.startsWith(y)); return { t: y, cols: q.length > 7 ? 'repeat(3,auto)' : q.length > 3 ? 'repeat(2,auto)' : '1fr', rows: q.map((m) => ({ id: m, t: MON[+m.slice(5) - 1].slice(0, 3), on: pick.since === m, go: one({ since: m }) })) }; })];
  }
  if (v && menu === 'vs') {
    const tg = (k: string): Row => ({ id: k, t: FUND[k], on: pick.vs.includes(k), go: () => setPick((p) => ({ vs: p.vs.includes(k) ? p.vs.filter((x) => x !== k) : [...p.vs, k].slice(-3) })) });
    G = [{ t: 'Index', rows: [{ id: 'none', t: 'Nothing', on: !pick.vs.length, go: one({ vs: [] }) }, ...['QQQ', 'SPY', 'IWM'].map(tg)] }, { t: 'Sectors', cols: 'repeat(2,auto)', rows: ['XLK', 'XLF', 'XLV', 'XLY', 'XLI', 'XLC', 'XLE', 'TLT'].map(tg) }, { t: 'Groups', rows: ['SMH', 'IGV', 'XRT', 'KWEB'].map(tg) }];
  }
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && menu) { e.stopPropagation(); shut(); } };
  const both = v?.both ?? { b: null, r: null, u: null };

  return (
    <div className="pz" data-no-motion onKeyDown={esc} data-screen-label="Performance" style={{ boxSizing: 'border-box', maxWidth: 1440, margin: '0 auto', padding: '78px 48px 60px', color: '#E4E5E8', fontVariantNumeric: 'tabular-nums', display: 'flex', flexDirection: 'column' }}>
      <h1 style={{ margin: 0, fontSize: 32, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.01em' }}>Performance</h1>
      <div ref={wrap} style={{ position: 'relative', zIndex: 6, marginTop: 6 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 7px', fontSize: 20, lineHeight: '30px', color: MU }}>
          {([['st', 'Show', words.st], ['of', 'of', words.of], ['since', 'since', words.since], ['vs', 'against', words.vs]] as const).map(([m, b, t]) => (
            <span key={m} style={{ whiteSpace: 'nowrap' }}>{b}<button type="button" data-m={m} className="pz-t" aria-haspopup="menu" aria-expanded={menu === m} aria-label={`${b} ${t}`} onClick={() => setMenu(menu === m ? null : m)} style={{ display: 'inline-block', marginLeft: 6, padding: '0 4px', textAlign: 'center', fontWeight: 500, lineHeight: '26px', verticalAlign: 'baseline' }}>{t}</button></span>
          ))}
        </div>
        {menu && G.length > 0 && <>
          <button type="button" aria-label="Close" tabIndex={-1} onClick={() => shut()} style={{ position: 'fixed', inset: 0, cursor: 'default' }} />
          <Drop key={menu} at={menu} groups={G} />
        </>}
      </div>
      <Headline text={v?.say ?? ''} hush={hide} />
      <div role="group" aria-label="Realized or unrealized" style={{ marginTop: 14, display: 'flex', gap: 36 }}>
        {([['b', 'Both'], ['r', 'Realized'], ['u', 'Unrealized']] as const).map(([k, l]) => { const on = pick.ru === k; return (
          <button key={k} type="button" aria-pressed={on} onClick={() => setPick(() => ({ ru: k }))} style={{ display: 'flex', flexDirection: 'column', gap: 1, opacity: on ? 1 : 0.8, transition: 'opacity .2s' }}>
            <span style={{ fontSize: 13, lineHeight: '18px', color: MU, whiteSpace: 'nowrap' }}>{l}</span>
            <span style={{ fontSize: 20, lineHeight: '26px', minHeight: 26, fontWeight: 600, letterSpacing: '-.01em', whiteSpace: 'nowrap' }}>{usd(both[k], true)}</span>
            <span aria-hidden="true" style={{ height: 2, marginTop: 4, borderRadius: 1, background: on ? '#E4E5E8' : 'transparent' }} />
          </button>); })}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: list ? 'minmax(0,1fr) clamp(300px,27vw,380px)' : 'minmax(0,1fr)', gap: '0 clamp(28px,4vw,64px)', alignItems: 'start', marginTop: 18 }}>
      <div style={{ minWidth: 0 }}>
      <div style={{ position: 'relative', height: 'clamp(380px, calc(100vh - 470px), 620px)' }}>
        <div ref={box} role="slider" tabIndex={v ? 0 : -1} aria-label="The line behind the words above. The arrow keys go through the days" aria-valuemin={0} aria-valuemax={v?.days ?? 0} aria-valuenow={at ?? v?.days ?? 0} aria-valuetext={v ? told(v, R, at) : ''} aria-busy={!v}
          onKeyDown={(e) => { if (chart.current?.key(e.key)) e.preventDefault(); else if (e.key === 'Escape') chart.current?.leave(); }} onBlur={() => chart.current?.leave()} style={{ position: 'absolute', inset: 0, cursor: 'crosshair', touchAction: 'pan-y' }} />
        {!v && w.missing && <span style={{ position: 'absolute', left: 0, top: 0, fontSize: 15, lineHeight: '22px', color: MU }}>Performance could not load. Check your connection, then try again.</span>}
      </div>
      <div role="group" aria-label="Little bars" style={{ marginTop: 20, display: 'flex', alignItems: 'center', gap: 22 }}>
          <span style={{ fontSize: 14, lineHeight: '20px', color: MU }}>Bars</span>
          {([['week', 'Week'], ['month', 'Month'], ['year', 'Year']] as const).map(([k, l]) => { const on = pick.bar === k; return (
            <button key={k} type="button" role="checkbox" aria-checked={on} onClick={() => setPick((p) => ({ bar: p.bar === k ? null : k }))} style={{ display: 'flex', alignItems: 'center', gap: 8, height: 38, fontSize: 14, lineHeight: '20px', fontWeight: 500, color: on ? '#E4E5E8' : MU, whiteSpace: 'nowrap' }}>
              <span aria-hidden="true" style={{ boxSizing: 'border-box', width: 18, height: 18, borderRadius: '50%', border: `1.5px solid ${on ? '#E4E5E8' : '#5E6167'}`, background: on ? '#E4E5E8' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><svg width="10" height="10" viewBox="0 0 10 10" style={{ display: 'block' }}><path d="M2 5.2l2 2 4-4.4" fill="none" stroke={on ? '#101113' : 'transparent'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg></span>{l}
            </button>); })}
      </div>
      <p style={{ margin: '14px 0 0', minHeight: 18, fontSize: 13, lineHeight: '18px', color: MU }}>{v?.note ?? ''}</p>
      </div>
      {v && list && <From v={v} R={R} at={at == null ? null : Math.min(at, v.days)} lit={lit} kept={kept1} over={setOver} keep={(id) => { if (kept1 === id) setOver(null); setKept1(kept1 === id ? null : id); }} />}
      </div>
    </div>
  );
}
/** What the chart says out loud: the day, the total, then the rows. */
const told = (v: View, R: Part[], at: number | null) => { const i = Math.min(at ?? v.days, v.days), all = v.L.find((l) => l.main)!; return `${v.D[i] ?? ''}: ${[{ n: all.n, v: all.v }, ...v.L.filter((l) => l.dot).map((l) => ({ n: `the same money in ${l.n}`, v: l.v })), ...(R.length > 1 ? R : [])].map((q) => `${q.n} ${usd(q.v[i], true)}`).join(', ')}`; };

/** Where it came from: the parts, the biggest first, up or down. The last row is the total, and the rows add up to it on every day. */
function From({ v, R, at, lit, kept, over, keep }: { v: View; R: Part[]; at: number | null; lit: string | null; kept: string | null; over: (id: string | null) => void; keep: (id: string) => void }) {
  const i = at ?? v.days, all = v.L.find((l) => l.main)!;
  // one scale for all the small lines, so a small part looks small
  const lines = useMemo(() => {
    let lo = 0, hi = 0; for (const q of R) for (const x of q.v) { if (x < lo) lo = x; if (x > hi) hi = x; } const n = Math.min(v.days, 30), sp = hi - lo || 1;
    return new Map(R.map((q) => [q.id, Array.from({ length: n + 1 }, (_, k) => `${k ? 'L' : 'M'}${((k / Math.max(1, n)) * 72).toFixed(1)} ${(26 - ((q.v[Math.round((k / Math.max(1, n)) * v.days)] - lo) / sp) * 24).toFixed(1)}`).join('')]));
  }, [R, v.days]);
  // a long name takes a second line, the same with and without its dot
  const row: CSSProperties = { boxSizing: 'border-box', height: 54, fontSize: 16, lineHeight: '22px', whiteSpace: 'nowrap' };
  return (
    <section aria-label="Where it came from" onPointerLeave={() => over(null)} style={{ marginTop: 12 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}><h3 style={{ margin: 0, fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-.01em' }}>Where it came from</h3><span style={{ fontSize: 15, lineHeight: '21px', color: MU }}>{at == null ? '' : v.D[at]}</span></div>
      <div style={{ marginTop: 8 }}>
        {R.map((q, k) => { const on = lit === q.id, x = q.v[i] ?? 0; return (
          <button key={q.id} type="button" className="pz-r" aria-pressed={kept === q.id} onClick={() => keep(q.id)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') over(q.id); }} style={{ ...row, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 72px 84px', gap: '0 14px', alignItems: 'center', width: '100%', borderTop: `1px solid ${k ? 'rgba(255,255,255,.07)' : 'transparent'}`, fontWeight: 500 }}>
            <span style={{ display: 'flex', alignItems: 'center', whiteSpace: 'normal', lineHeight: '20px', paddingRight: on ? 0 : 18, transition: 'padding-right .2s ease' }}><span aria-hidden="true" style={{ flex: 'none', width: on ? 8 : 0, height: 8, marginRight: on ? 10 : 0, borderRadius: '50%', background: q.c, transition: 'width .2s ease,margin-right .2s ease' }} />{q.n}</span>
            <svg aria-hidden="true" width="72" height="28" viewBox="0 0 72 28" style={{ display: 'block', overflow: 'visible' }}><path d={lines.get(q.id)} fill="none" stroke={on ? q.c : MU} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ transition: 'stroke .2s ease' }} /></svg>
            <span style={{ textAlign: 'right', color: Math.abs(x) < 0.5 ? '#E4E5E8' : x < 0 ? '#FF3D52' : '#00ECA0' }}>{usd(x, true)}</span>
          </button>); })}
        <div style={{ ...row, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,.2)', fontWeight: 600 }}><span>{v.sum}</span><span>{usd(all.v[i], true)}</span></div>
      </div>
    </section>
  );
}

/** The words are typed, as on Home. A number that only ticks is put in its place at once, and so is everything while amounts are hidden. */
function Headline({ text, hush }: { text: string; hush: boolean }) {
  const el = useRef<HTMLHeadingElement>(null), was = useRef(''), id = useRef(0);
  useLayoutEffect(() => {
    const e = el.current!, shape = (t: string) => t.replace(/[\d.,]+[KM]?/g, '0'), tick = shape(was.current) === shape(text); if (was.current === text) return;
    was.current = text; clearInterval(id.current); if (hush || less() || tick) { e.textContent = text; return; }
    let i = 0; e.textContent = ''; id.current = window.setInterval(() => { i += 2; e.textContent = text.slice(0, i); if (i >= text.length) clearInterval(id.current); }, 34);
  }, [text, hush]);
  // one line, always: a long sentence in a small window gets smaller, so nothing under it moves
  useLayoutEffect(() => { const e = el.current!, c = document.createElement('canvas').getContext('2d')!, fit = () => { c.font = "500 36px Inter,system-ui,sans-serif"; const w = c.measureText(text).width - text.length * 1.08; e.style.fontSize = `${Math.max(22, Math.min(36, Math.floor((36 * e.clientWidth) / Math.max(1, w + 6) * 2) / 2))}px`; }; fit(); const o = new ResizeObserver(fit); o.observe(e); void document.fonts?.ready.then(fit); return () => o.disconnect(); }, [text]);
  useEffect(() => () => { clearInterval(id.current); was.current = ''; }, []);
  return <h2 ref={el} aria-label={text} style={{ margin: '26px 0 0', minHeight: 44, fontSize: 36, lineHeight: '44px', fontWeight: 500, letterSpacing: '-.03em', textWrap: 'pretty' } as CSSProperties} />;
}

/** The list under a blank. The arrow keys go to the nearest choice in that direction. */
function Drop({ at, groups }: { at: Menu; groups: Group[] }) {
  const el = useRef<HTMLDivElement>(null), [left, setLeft] = useState<number | null>(null);
  useLayoutEffect(() => {
    const e = el.current!, put = () => { const p = e.parentElement!, b = p.querySelector<HTMLElement>(`[data-m=${at}]`); if (b) setLeft(Math.max(0, Math.min(b.offsetLeft, p.clientWidth - e.offsetWidth))); };
    put(); window.addEventListener('resize', put); return () => window.removeEventListener('resize', put);
  }, [at, groups.length]);
  const shown = left != null; useEffect(() => { const e = el.current!; if (shown) (e.querySelector<HTMLElement>('[aria-checked=true]') ?? e.querySelector<HTMLElement>('button'))?.focus({ preventScroll: true }); }, [shown]);
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = { ArrowDown: [0, 1], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0] }[e.key]; if (!dir || (e.target as HTMLElement).tagName === 'INPUT') return; e.preventDefault();
    const c = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2], me = c((document.activeElement as HTMLElement).getBoundingClientRect()); let best: HTMLElement | null = null, bd = 1e9;
    el.current!.querySelectorAll<HTMLElement>('button,input').forEach((b) => { const p = c(b.getBoundingClientRect()), a = (p[0] - me[0]) * dir[0] + (p[1] - me[1]) * dir[1], o = Math.abs((p[0] - me[0]) * dir[1]) + Math.abs((p[1] - me[1]) * dir[0]); if (a < 4) return; const q = a + o * 3; if (q < bd) { bd = q; best = b; } });
    (best as HTMLElement | null)?.focus();
  };
  return (
    <div ref={el} role="menu" onKeyDown={key} className="pz-s pz-p" style={{ position: 'absolute', top: 'calc(100% + 10px)', left: left ?? 0, visibility: left == null ? 'hidden' : 'visible', boxSizing: 'border-box', maxHeight: 560, overflowY: 'auto', padding: 14, borderRadius: 22, background: '#222327', boxShadow: '0 24px 60px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.07)', display: 'flex', gap: 14 }}>
      {groups.map((g, i) => (
        <div key={i} role="group" aria-label={g.t} style={{ minWidth: 150 }}>
          {g.t && <span style={{ display: 'block', padding: '4px 12px 6px', fontSize: 13, lineHeight: '18px', color: MU, whiteSpace: 'nowrap' }}>{g.t}</span>}
          <div style={{ display: 'grid', gridTemplateColumns: g.cols ?? '1fr' }}>
            {g.rows.map((o) => <button key={o.id} type="button" className="pz-m" role="menuitemcheckbox" aria-checked={o.on} onClick={o.go} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, padding: '8px 12px', borderRadius: 12, fontSize: 15, lineHeight: '20px', fontWeight: o.on ? 600 : 400, color: o.on ? '#F2F3F5' : '#C6C8CD', whiteSpace: 'nowrap' }}><span>{o.t}</span><svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" style={{ display: 'block', flex: 'none', opacity: o.on ? 1 : 0 }}><path d="M2.2 6.4 4.8 9l5-6" fill="none" stroke="#E4E5E8" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg></button>)}
          </div>
          {g.date}
        </div>
      ))}
    </div>
  );
}
