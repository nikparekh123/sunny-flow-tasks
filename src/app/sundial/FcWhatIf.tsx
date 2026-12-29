// What if: pick what moves, slide how much, choose over how long. The answer is worked out on the page (CalcModel).
import { useMemo, useState, type CSSProperties } from 'react';
import { usd } from '../lib/fmt';
import type { Acct } from '../lib/state';
import { C } from '../ui/tokens';
import { SPANS, and, cm, how, sp, whatIf, type Driver, type Pack } from './CalcModel';
import { FOOT, RING } from './FcHedge';

const TRK = 'rgba(255,255,255,.1)', PICK = `inset 0 0 0 2px ${C.ink}`, LANE = 'rgba(255,255,255,.045)', AX = 'rgba(255,255,255,.3)', CH = 330, bare: CSSProperties = { all: 'unset', cursor: 'pointer', boxSizing: 'border-box' };
const HATCH = 'repeating-linear-gradient(135deg, rgba(255,255,255,.4) 0 1.5px, rgba(255,255,255,.06) 1.5px 7px)';
const s12 = { fontSize: 12, lineHeight: '16px', color: C.mute } as const, col = (n: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap: n });
const NAME: Record<string, [string, string, string]> = { qqq: ['QQQ', 'Nasdaq 100', 'idx'], spy: ['SPY', 'S&P 500', 'idx'], iwm: ['IWM', 'Russell 2000', 'idx'], usd: ['Dollar', 'US dollar', 'usd'], y10: ['10-year rate', 'in points', 'y10'], gld: ['Gold', 'spot', 'gld'], slv: ['Silver', 'spot', 'slv'], oil: ['Oil', 'WTI', 'oil'] };
const IC: Record<string, string> = { idx: 'M3 17l5-5 4 3 8-9M15 6h5v5', usd: 'M12 3v18M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.300-4.500 3.200c0 4.300 9 2.300 9 6.600 0 1.900-2 3.200-4.500 3.200s-4.500-1.300-4.500-3', y10: 'M6 18L18 6M7.5 10a2.2 2.2 0 100-4.400 2.200 2.200 0 000 4.400zM16.500 18.400a2.200 2.200 0 100-4.400 2.200 2.200 0 000 4.400z', gld: 'M9 6h6l2 5H7l2-5zM4 13h6l2 5H2l2-5zM14 13h6l2 5H12l2-5z', slv: 'M12 4c4 0 7 1.300 7 3s-3 3-7 3-7-1.300-7-3 3-3 7-3zM5 7v5c0 1.700 3 3 7 3s7-1.300 7-3V7M5 12v5c0 1.700 3 3 7 3s7-1.300 7-3v-5', oil: 'M12 3c3.500 4.500 6 7.800 6 11a6 6 0 01-12 0c0-3.200 2.500-6.500 6-11z' };

const Icon = ({ d }: { d: string }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
/** The shares of the bets are whole numbers that add up to 100, so a tiny bet arrives as 0. */
const part = (w: number) => (w < 1 ? 'Under 1' : String(Math.round(w)));
export const Pm = ({ up }: { up?: boolean }) => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" style={{ display: 'block', flex: 'none' }}><path d={up ? 'M12 6v12M6 12h12' : 'M6 12h12'} /></svg>;
export const Head = ({ t, s }: { t: string; s: string }) => <div style={{ display: 'flex', alignItems: 'center', gap: '10px 14px', flexWrap: 'wrap' }}><h2 style={{ margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.01em' }}>{t}</h2><span style={{ flex: 1, minWidth: 200, fontSize: 15, lineHeight: '20px', color: C.mute }}>{s}</span></div>;

const amtT = (d: Driver, v: number, sign = true) => `${!sign || !v ? '' : v < 0 ? '−' : '+'}${d.pts ? Math.abs(v).toFixed(2) : Math.abs(v)}${d.pts ? ' pt' : '%'}`;
interface Side { h: number; mh: number; bg: string; inn: string; fill: string; v: string; s: string }
const OFF: Side = { h: 0, mh: 0, bg: 'transparent', inn: '0%', fill: 'transparent', v: '', s: '' };
interface Bar { l: string; s: string; up: Side; dn: Side; w: number; big: boolean; c: string }
const rgba = (r: string, a: number) => `rgba(${r},${a})`, RD = '255,61,82', GN = '0,236,160';

export function WhatIf({ p, acct }: { p: Pack; acct: Acct; hide: boolean }) {
  const [dr, setDr] = useState(''), [hgOn, setHg] = useState(true), [tf, setTf] = useState('d'), [am, setAm] = useState<Record<string, number>>({});
  const D = p.drivers.find((x) => x.id === dr) ?? p.drivers[0], h = p.hedge, can = h.state !== 'none', hg = can && hgOn, name = useMemo(() => new Map(p.cs.map((c) => [c.t, c.n])), [p]);
  const label = (d: Driver) => (d.k === 'bet' ? (d.own ? 'On their own' : d.n ?? d.tk.slice(0, 2).map((t) => name.get(t) ?? t).join(', ')) : d.k === 'all' ? 'Whole book' : NAME[d.id]?.[0] ?? d.id);
  // in a sentence: "AI and space fall", "Software falls", "Those on their own fall", "QQQ falls"
  const many = D.k === 'bet' && (D.many ?? true), said = D.k === 'bet' ? (D.own ? 'Those on their own' : D.n ?? and(D.tk.slice(0, 2).map((t) => name.get(t) ?? t))) : label(D);
  const amt = am[D.id] ?? D.at, span = SPANS.find((x) => x[0] === tf)!, put = (v: number) => setAm((a) => ({ ...a, [D.id]: Math.max(-D.mx, Math.min(D.mx, Math.round(v * 100) / 100)) }));
  const R = useMemo(() => whatIf(p, D, amt, span[2]), [p, D, amt, span]), bets = p.drivers.filter((x) => x.k === 'bet');
  const shown = hg ? R.net : R.book, LIM = usd(25000).replace('.0', ''), deep = R.book < -25000, still = R.net < -25000;
  const verb = amt < 0 ? (many ? 'fall' : 'falls') : amt > 0 ? (many ? 'rise' : 'rises') : many ? 'do not move' : 'does not move';
  const names = (d: Driver) => d.tk.map((t) => name.get(t) ?? t), some = (d: Driver, max: number) => { const a = names(d); return a.length > max + 1 ? `${a.slice(0, max).join(', ')} and ${a.length - max} more` : a.join(', '); };

  // ---- the columns ----
  const parts = bets.map((b) => R.byBet.get(b.id) ?? 0), vals = [...parts, R.book, ...(can ? [R.hedge, R.net] : [])], ng = Math.max(0, ...vals.map((v) => -v)), ps = Math.max(0, ...vals), ixM = Math.max(0.01, ...R.ix.map(Math.abs)), ngI = Math.max(0, ...R.ix.map((v) => -v)), psI = Math.max(0, ...R.ix);
  // the line at zero slides to give the taller side more room, and back to the middle as the move gets small
  const ease = Math.min(1, Math.abs(amt) / (D.mx * 0.25)), Zt = Math.max(0.22, Math.min(0.78, Math.max(ng / (ng + ps || 1), ngI > 0 && psI === 0 ? 0.22 : 0))), Z = 0.5 + (Zt - 0.5) * ease;
  const bar = (l: string, s: string, v: number, o: { lit?: boolean; big?: boolean; pct?: boolean; ghost?: number; off?: boolean } = {}): Bar => {
    const big = !!o.big, lit = !!(o.lit || big), nil = o.pct ? 0.05 : 0.5, side = (x: number) => (x < 0 ? 'dn' : 'up') as 'dn' | 'up', a = lit ? 1 : 0.5;
    const fr = (x: number) => (o.pct ? (Math.abs(x) / ixM) * (x < 0 ? Math.min(1, ngI / ixM || 1) : 1) : x < 0 ? (ng ? -x / ng : 0) : ps ? x / ps : 0), txt = (x: number) => (o.pct ? sp(x) : usd(x, true));
    const paint = (k: 'dn' | 'up') => `linear-gradient(${k === 'dn' ? 'to bottom' : 'to top'}, ${rgba(k === 'dn' ? RD : GN, (big ? 0.7 : 0.35) * a)}, ${rgba(k === 'dn' ? RD : GN, a)})${big ? `, ${FOOT}` : ''}`;
    const mk = (x: number, ghost: boolean, inn: string, V: string, S: string): Side => { const k = side(x), pane = (k === 'dn' ? Z : 1 - Z) * CH; return { h: Math.round(Math.max(0, pane - (big ? 62 : 30)) * Math.min(1, fr(x)) * ease), mh: Math.abs(x) >= nil ? 4 : 0, bg: ghost ? HATCH : paint(k), inn, fill: paint(k), v: V, s: S }; };
    const r: Bar = { l, s, up: OFF, dn: OFF, w: big ? 58 : 40, big, c: !big ? C.ink : v <= -nil ? C.red : v >= nil ? C.green : C.ink }, g = o.ghost != null && Math.abs(o.ghost) >= 50 ? o.ghost : null;
    if (o.off) { r[side(v)] = mk(v, true, '0%', '', `would add ${txt(v)}`); return r; }
    if (g == null) { r[side(v)] = mk(v, false, '0%', txt(v), ''); return r; }
    const gs = `no hedge ${txt(g)}`;
    if (side(v) !== side(g)) { r[side(v)] = mk(v, false, '0%', txt(v), ''); r[side(g)] = mk(g, true, '0%', '', gs); }
    else if (Math.abs(g) > Math.abs(v)) r[side(v)] = mk(g, true, `${((Math.abs(v) / Math.abs(g)) * 100).toFixed(2)}%`, txt(v), gs);
    else r[side(v)] = mk(v, false, '0%', txt(v), gs);
    return r;
  };
  const note = (b: Driver) => {
    if (b.id === D.id) return b.own ? 'you moved them' : 'you moved it';
    if (D.k === 'all') return `${part(b.w ?? 0)}% of the book`;
    const cs = p.cs.filter((c) => (c.bet ?? 'own') === b.id);
    if (D.k === 'factor') { const top = [...cs].sort((x, y) => Math.abs(R.byCo.get(y.t) ?? 0) - Math.abs(R.byCo.get(x.t) ?? 0))[0]; return top ? `mostly ${top.n.length > 11 ? top.t : top.n}` : ''; }
    const w = cs.reduce((x, c) => x + c.w, 0), v = w > 0 ? cs.reduce((x, c) => x + (c.b[D.id] ?? 0) * c.w, 0) / w : 0;
    return v >= 0.6 ? 'follows closely' : v >= 0.3 ? 'follows' : v >= 0.1 ? 'follows a little' : v <= -0.1 ? 'the other way' : 'barely moves';
  };
  const G = [
    { t: 'Your bets, in dollars', fx: `${bets.length > 5 ? 6.2 : Math.max(2, bets.length)} 1 0`, two: bets.length > 4, B: bets.map((b, i) => bar(label(b), note(b), parts[i], { lit: D.id === b.id || D.k === 'all' })) },
    { t: 'Whole book', fx: can ? '2.75 1 0' : '1.4 1 0', two: false, B: !can ? [bar('Your book', 'no hedge needed', R.book, { big: true })] : hg ? [bar('The hedge', `${cm(h.has || h.asked)} delta of QQQ`, R.hedge, { lit: true }), bar('Your book', 'striped is no hedge', R.net, { big: true, ghost: R.book })] : [bar('The hedge', 'off', R.hedge, { off: true }), bar('Your book', 'no hedge', R.book, { big: true })] },
    { t: 'The indexes, in percent', fx: '3 1 0', two: false, B: [bar('QQQ', 'Nasdaq 100', R.ix[0], { pct: true, lit: D.id === 'qqq' }), bar('SPY', 'S&P 500', R.ix[1], { pct: true, lit: D.id === 'spy' }), bar('IWM', 'Russell 2000', R.ix[2], { pct: true, lit: D.id === 'iwm' })] }];

  // ---- the words ----
  const rel = D.link == null ? null : Math.abs(D.link), W = rel == null ? '' : rel < 0.1 ? 'None' : rel < 0.3 ? 'Weak' : rel < 0.6 ? 'Medium' : 'Strong', low = (D.id === 'usd' || D.id === 'y10' ? 'the ' : '') + label(D).toLowerCase(), left = h.state === 'start' ? 20 : h.left;
  const rows = [...(!can ? [] : hg ? [{ l: 'No hedge', v: usd(R.book, true) }, { l: 'The hedge adds', v: usd(R.hedge, true) }] : [{ l: 'With the hedge', v: usd(R.net, true) }, { l: 'The hedge would add', v: usd(R.hedge, true) }]), ...(W ? [{ l: 'Link to the book', v: `${W} (${D.link!.toFixed(2).replace('-', '−')})` }] : [])];
  const relS = `${rel == null ? (D.k === 'index' ? 'The other two indexes show their usual move beside the one you moved.' : 'How the other bets and the indexes follow is their usual link to what you moved.')
    : rel < 0.3 ? `The book and ${low} have barely moved together over six months, so do not act on these numbers.` : (D.mkt ?? 0) >= 0.5 ? `${(D.mkt ?? 0) >= 0.8 ? 'Almost all' : 'Most'} of this is the market moving with ${low}, not ${low} itself.` : `Much of this is ${low} itself, not the market moving with it.`}${span[2] === 1 ? '' : ` Over a longer stretch your options have less time left${hg && R.cut ? `, and the hedge only runs its ${left} trading day${left === 1 ? '' : 's'}${h.state === 'start' ? '' : ' left'}.` : '.'}`}`;
  const st = hg ? (still ? `Past ${LIM} even hedged` : deep ? `Past ${LIM} unhedged` : `Inside ${LIM}`) : deep ? `Past ${LIM}${can ? ' without the hedge' : ''}` : `Inside ${LIM}`;
  const whole = p.max.worth, groups: [string, Driver[], number][] = [['Your bets', p.drivers.filter((x) => x.k === 'bet' || x.k === 'all'), 204], ['The market', p.drivers.filter((x) => x.k === 'index'), 132], ['Factors', p.drivers.filter((x) => x.k === 'factor'), 132]];
  const ticks = D.pts ? [-1, -0.5, 0, 0.5, 1] : [-20, -10, 0, 10, 20];

  return <section aria-label="What if" style={col(16)}>
    <Head t="What if" s={can ? 'Choose with or without the hedge, pick what moves, slide how much.' : 'Pick what moves, slide how much.'} />
    <div style={{ display: 'flex', gap: 20, alignItems: 'stretch', overflowX: 'auto', scrollbarWidth: 'none', scrollSnapType: 'x proximity', padding: '2px 2px 6px', margin: 0 }}>
      <div role="group" aria-label="Hedge" style={{ flex: 'none', ...col(8), scrollSnapAlign: 'start' }}>
        <span style={s12}>Hedge</span>
        <div style={{ boxSizing: 'border-box', flex: 1, width: 204, minHeight: 164, ...col(10), justifyContent: 'space-between', padding: '14px 12px 12px', borderRadius: 20, background: hg ? FOOT : C.card, boxShadow: RING }}>
          <span style={col(9)}>
            <span style={{ display: 'flex', width: 30, height: 30, borderRadius: '50%', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,.08)', color: hg ? C.green : C.mute }}><Icon d="M12 3l7 3v5c0 4.500-3 8.300-7 10-4-1.700-7-5.500-7-10V6l7-3z" /></span>
            <span style={{ fontSize: 15, lineHeight: '19px', fontWeight: 600, letterSpacing: '-.01em' }}>{hg ? 'With the hedge' : can ? 'Without the hedge' : 'No hedge'}</span>
            <span style={{ fontSize: 12, lineHeight: '14px', color: C.mute, textWrap: 'pretty' }}>{!can ? 'The system asks for none in this account.' : h.state === 'run' && !h.drift ? `Your ${cm(h.has)} delta of QQQ is enough today. Shares and calls are up to you.` : `${cm(h.asked)} delta of QQQ, worked out by the system. ${h.short ? `You have ${cm(h.has)}: shares` : 'Shares'} and calls are up to you.`}</span>
          </span>
          <span role="group" aria-label="Show the scenario with or without the hedge" style={{ display: 'flex', padding: 3, borderRadius: 999, background: 'rgba(255,255,255,.1)' }}>
            {[true, false].map((x) => <button key={String(x)} type="button" aria-pressed={hg === x} disabled={x && !can} onClick={() => setHg(x)} style={{ ...bare, flex: 1, textAlign: 'center', padding: '6px 4px', borderRadius: 999, fontSize: 12, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap', background: hg === x ? C.ink : 'transparent', color: hg === x ? C.card : C.ink, ...(x && !can ? { opacity: 0.4, cursor: 'default' } : {}) }}>{x ? 'With' : 'Without'}</button>)}
          </span>
        </div>
      </div>
      {groups.map(([t, L, w]) => <div key={t} role="group" aria-label={t} style={{ flex: 'none', ...col(8), scrollSnapAlign: 'start' }}>
        <span style={s12}>{t}</span>
        <div style={{ flex: 1, display: 'flex', gap: 6, alignItems: 'stretch' }}>
          {L.map((d) => { const on = d.id === D.id, ic = NAME[d.id]; return <button key={d.id} type="button" aria-pressed={on} aria-label={label(d) + (d.k === 'bet' ? `: ${names(d).join(', ')}` : '')} onClick={() => setDr(d.id)} className="cq-c" style={{ ...bare, flex: 'none', width: w, minHeight: 164, ...col(10), justifyContent: 'space-between', padding: '14px 12px 13px', borderRadius: 20, background: on ? FOOT : C.card, boxShadow: on ? PICK : RING }}>
            <span style={{ ...col(9), minWidth: 0 }}>
              {ic && <span style={{ display: 'flex', width: 30, height: 30, borderRadius: '50%', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,.08)', color: C.ink2 }}><Icon d={IC[ic[2]]} /></span>}
              <span style={{ ...col(2), minWidth: 0 }}>
                <span style={{ fontSize: 15, lineHeight: '19px', fontWeight: 600, letterSpacing: '-.01em' }}>{label(d)}</span>
                {d.k !== 'index' && d.k !== 'factor' && <span style={{ fontSize: 12, lineHeight: '14px', fontWeight: 600, color: C.mute }}>{d.k === 'all' ? usd(whole) : `${part(d.w ?? 0)}% of the book`}</span>}
              </span>
            </span>
            <span style={{ fontSize: 12, lineHeight: '14px', color: C.mute, textWrap: 'pretty' }}>{ic ? ic[1] : d.k === 'all' ? `All ${p.n} companies move together` : some(d, 3)}</span>
          </button>; })}
        </div>
      </div>)}
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '14px 22px 12px 24px', borderRadius: 22, background: C.card, boxShadow: RING }}>
      <span style={{ flex: 'none', minWidth: 150, ...col(2) }}>
        <span style={s12}>{said}{amt ? ` ${verb}` : ''}</span>
        <span style={{ fontSize: 32, lineHeight: '38px', fontWeight: 600, letterSpacing: '-.03em', whiteSpace: 'nowrap' }}>{amtT(D, amt)}</span>
      </span>
      <span style={{ flex: 1, minWidth: 0, ...col(4) }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          {[-1, 1].map((k) => { const b = <button key={k} type="button" aria-label={k < 0 ? 'Less' : 'More'} onClick={() => put(amt + k * D.step)} style={{ ...bare, flex: 'none', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, lineHeight: 1, background: TRK }}><Pm up={k > 0} /></button>;
            return k < 0 ? [b, <span key="r" style={{ flex: 1, minWidth: 0, display: 'flex' }}><input type="range" className="cq-sl" aria-label="How much it moves" aria-valuetext={amtT(D, amt)} min={-D.mx} max={D.mx} step={D.step} value={amt} onChange={(e) => put(parseFloat(e.target.value))} style={{ '--cq-fill': C.ink2, '--cq-trk': TRK, '--cq-th': C.ink, '--cq-pct': `${(((amt + D.mx) / (2 * D.mx)) * 100).toFixed(1)}%` } as CSSProperties} /></span>] : b; })}
        </span>
        <span aria-hidden="true" style={{ position: 'relative', height: 14, margin: '0 60px', fontSize: 12, lineHeight: '14px', color: C.mute }}>{ticks.map((v, i) => <span key={v} style={{ position: 'absolute', top: 0, left: `calc(12px + (100% - 24px) * ${i / 4})`, transform: 'translateX(-50%)', whiteSpace: 'nowrap' }}>{v ? amtT(D, v) : '0'}</span>)}</span>
      </span>
    </div>
    <div role="group" aria-label="Over how long" style={{ display: 'flex', alignItems: 'stretch', gap: 8 }}>
      <span style={{ flex: 'none', width: 188, boxSizing: 'border-box', paddingLeft: 24, ...col(2), justifyContent: 'center' }}><span style={s12}>Over</span><span style={{ fontSize: 20, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.02em', whiteSpace: 'nowrap' }}>{span[1]}</span></span>
      {SPANS.map((t) => { const on = t[0] === tf; return <button key={t[0]} type="button" aria-pressed={on} onClick={() => setTf(t[0])} className="cq-c" style={{ ...bare, flex: '1 1 0', minWidth: 0, ...col(2), padding: '12px 16px 12px', borderRadius: 18, background: on ? FOOT : C.card, boxShadow: on ? PICK : RING }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' }}>{t[1]}</span><span style={{ ...s12, whiteSpace: 'nowrap' }}>{how(amt, D, t[2])}</span></button>; })}
    </div>
    <div className="cq-c cq-in fc-w" style={{ display: 'flex', borderRadius: 28, overflow: 'hidden', background: C.card, boxShadow: RING }}>
      <div className="cq-c" aria-live="polite" style={{ boxSizing: 'border-box', flex: 'none', width: 310, ...col(28), justifyContent: 'space-between', padding: '28px 28px 26px', background: FOOT }}>
        <span style={col(10)}>
          <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, color: deep || (hg && still) ? C.ink : C.mute }}>{st}</span>
          <span style={{ fontSize: 28, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em', textWrap: 'balance' }}>{said} {verb}{amt ? ` ${amtT(D, amt, false)} ${span[3]}` : ''}</span>
          <span style={{ fontSize: 13, lineHeight: '18px', color: C.mute, textWrap: 'pretty' }}>{D.k === 'factor' ? `How the book has usually moved when ${low} moved, over six months.` : D.k === 'index' ? `${label(D)} moves and each company follows by its own link.` : D.k === 'all' ? `All ${p.n} companies move together` : some(D, 6)}</span>
        </span>
        <span style={col(4)}>
          <span style={{ fontSize: 13, lineHeight: '18px', color: C.mute }}>{hg ? (h.state === 'start' ? 'With the hedge' : 'With the hedge on') : can ? 'Without the hedge' : 'Your book'}</span>
          <span style={{ fontSize: 60, lineHeight: '62px', fontWeight: 600, letterSpacing: '-.04em', whiteSpace: 'nowrap' }}>{usd(shown, true)}</span>
          <span style={{ fontSize: 13, lineHeight: '18px', color: C.mute }}>{p.own > 0 ? `${sp((shown / p.own) * 100)} of the ${acct === 'T' ? 'accounts’' : 'account’s'} own money` : ''}</span>
          <span style={{ marginTop: 12, ...col(3), fontSize: 14, lineHeight: '20px', color: C.mute, whiteSpace: 'nowrap' }}>{rows.map((w) => <span key={w.l} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>{w.l}</span><span style={{ fontWeight: 600, color: C.ink }}>{w.v}</span></span>)}</span>
        </span>
      </div>
      <div style={{ boxSizing: 'border-box', flex: 1, minWidth: 0, padding: '24px 26px 24px 8px', display: 'flex', alignItems: 'stretch' }}>
        {G.map((g, gi) => <div key={g.t} style={{ boxSizing: 'border-box', flex: g.fx, minWidth: 0, ...col(16), padding: '0 4px 0 18px', borderLeft: `1px solid ${gi ? 'rgba(255,255,255,.1)' : 'transparent'}` }}>
          <span style={{ ...s12, whiteSpace: 'nowrap' }}>{g.t}</span>
          <div style={{ display: 'flex' }}>{g.B.map((b) => <Column key={b.l} b={b} zt={Math.round((1 - Z) * CH)} zb={Math.round(Z * CH)} two={g.two} />)}</div>
        </div>)}
      </div>
    </div>
    <p style={{ margin: 0, fontSize: 14, lineHeight: '20px', color: rel != null && rel < 0.3 ? C.ink2 : C.mute, textWrap: 'pretty' }}>{W && <span style={{ fontWeight: 600 }}>{W === 'Strong' ? 'Strong link.' : W === 'Medium' ? 'Medium link.' : W === 'Weak' ? 'Weak link. Not reliable.' : 'No link. Not reliable.'} </span>}{relS}</p>
  </section>;
}

function Column({ b, zt, zb, two }: { b: Bar; zt: number; zb: number; two: boolean }) {
  const half = (x: Side, up: boolean) => { const r = up ? '999px 999px 0 0' : '0 0 999px 999px', V = <span style={{ display: x.v ? 'block' : 'none', fontSize: b.big ? 26 : 16, lineHeight: 1, fontWeight: 600, letterSpacing: '-.02em', whiteSpace: 'nowrap', color: b.c }}>{x.v}</span>, N = <span style={{ display: x.s ? 'block' : 'none', fontSize: 12, lineHeight: '14px', color: C.mute, whiteSpace: 'nowrap' }}>{x.s}</span>;
    return <span className="cq-p" style={{ position: 'relative', boxSizing: 'border-box', width: '100%', height: up ? zt : zb, display: 'flex', flexDirection: up ? 'column-reverse' : 'column', alignItems: 'center', gap: 8, ...(up ? { borderBottom: `1px solid ${AX}` } : {}) }}>
      <span className="cq-b" style={{ display: 'flex', flexDirection: 'column', justifyContent: up ? 'flex-end' : 'flex-start', flex: 'none', width: b.w, height: x.h, minHeight: x.mh, borderRadius: r, overflow: 'hidden', background: x.bg }}><span className="cq-b" style={{ height: x.inn, borderRadius: r, background: x.fill }} /></span>
      <span style={{ ...col(3), alignItems: 'center' }}>{up ? <>{N}{V}</> : <>{V}{N}</>}</span>
    </span>; };
  return <div style={{ flex: 1, minWidth: 0, ...col(0), alignItems: 'center' }}>
    <span style={{ position: 'relative', width: '100%', ...col(0), alignItems: 'center' }}>
      <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: b.w, marginLeft: -b.w / 2, borderRadius: 999, background: LANE }} />
      {half(b.up, true)}{half(b.dn, false)}
    </span>
    <span style={{ boxSizing: 'border-box', width: '100%', padding: '12px 2px 0', ...col(0), alignItems: 'center', textAlign: 'center' }}>
      <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: two ? 'normal' : 'nowrap', ...(two ? { minHeight: 36, textWrap: 'balance' } : {}) }}>{b.l}</span>
      <span style={{ maxWidth: '100%', fontSize: 12, lineHeight: '14px', color: C.mute, textWrap: 'balance', ...(two ? { minHeight: 28 } : {}) }}>{b.s}</span>
    </span>
  </div>;
}
