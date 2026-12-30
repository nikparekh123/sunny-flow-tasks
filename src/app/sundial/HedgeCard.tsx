// The hedge as a card, always the first of the positions (Nik, 30 Dec 2026). It looks like a company's card and says what a hedge is for: what it gives
// back when the fund falls. It is no company: no number before its name, not in the count, the bets or the score. A press opens the hedge. The words of the
// Mac and the phone are the same (HedgeCard.swift).
import { memo } from 'react';
import { MO } from '../lib/days';
import { num, pct1, price, strike, usd } from '../lib/fmt';
import { useApp } from '../lib/state';
import { st } from '../ui/style';
import { C, type HedgeC } from './CardData';
import type { month } from './facts';

const k = (v: number) => usd(v, true), md = (d: string) => `${MO[+d.slice(5, 7) - 1]} ${+d.slice(8, 10)}`, MT = { color: C.mu }, BIG = { fontWeight: 600, color: C.ink };
/** Every word of the card, for all three apps the same. `day` = "today", or the weekday of the last session. */
function hedgeWords(c: HedgeC, tk: string, day: string) {
  const o = c.o, l = !o ? 'Calls bought' : o.k === 'b' ? 'Options bought' : o.k === 'p' ? 'Puts bought' : 'Calls bought', K = !o ? '' : o.lo === o.hi ? strike(o.lo) : `${strike(o.lo)} to ${strike(o.hi)}`;
  return {
    since: c.up == null ? 'Not in yet' : pct1(c.up), sinceD: c.upD == null ? '' : `(${k(c.upD)})`, sinceC: c.up == null ? C.mu : c.up < 0 ? C.rT : C.gT,
    Q: [
      { l: 'Short', v: num(c.sh), s: `at ${price(c.avg)}`, g: '', c: '' },
      { l, v: o ? num(o.n) : 'None', s: o ? `${K}, ${md(o.ex)}` : '', g: o?.g ? `${num(o.g[0], true)}% (${k(o.g[1])})` : '', c: o?.g && o.g[1] < 0 ? C.rT : C.gT },
      { l: `Made ${day}`, v: k(c.day), s: o ? 'both together' : 'the short alone', g: '', c: '' },
    ],
    fall: { l: `If ${tk} falls 10%`, v: k(c.f10), s: 'what the hedge gives back' }, delta: { l: 'Delta', v: num(c.d), s: !o ? 'from the short' : `the short and the ${o.k === 'c' ? 'calls' : o.k === 'p' ? 'puts' : 'options'}` },
    R: [
      ['Covers your loss', c.cov == null || c.loss == null ? 'No loss to cover' : `${c.cov}%`, c.cov == null || c.loss == null ? '' : `of ${usd(c.loss)}`],
      [`If ${tk} falls 20%`, k(c.f20), ''], [`If ${tk} rises 10%`, k(c.r10), ''],
      [c.since ? `On since ${md(c.since)}` : 'All of it so far', c.sum == null ? 'Not in yet' : k(c.sum), ''],
    ],
  };
}
export const HedgeCard = memo(function HedgeCard({ c, tk, day, lead, mo, onOpen }: { c: HedgeC; tk: string; day: string; lead: 'fair' | 'delta'; mo: ReturnType<typeof month>; onOpen: () => void }) {
  useApp();   // hidden amounts
  const w = hedgeWords(c, tk, day), dl = lead === 'delta', F = dl ? w.delta : w.fall, O = dl ? w.fall : w.delta, ml = mo ? `Last month ${mo.pct < 0 ? '\u2212' : '+'}${Math.abs(mo.pct).toFixed(1)}%` : '', dn = c.mv < 0;
  const aria = `Your hedge, ${tk}. ${dn ? 'Down' : 'Up'} ${pct1(Math.abs(c.mv), false)} ${day === 'today' ? day : `on ${day}`}. Short ${num(c.sh)}, ${w.since} since sold short.${c.o ? ` ${w.Q[1].l} ${w.Q[1].v}, ${w.Q[1].s}.` : ''} If ${tk} falls 10 percent, ${k(c.f10)}.`;
  return (
    <div role="group" aria-label={aria} onClick={onOpen} className={st('hover', 'cursor:pointer')} style={{ boxSizing: 'border-box', width: '100%', height: 508, display: 'flex', flexDirection: 'column', borderRadius: 28, overflow: 'hidden', background: '#1A1B1E', color: C.ink, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', WebkitFontSmoothing: 'antialiased' }}>
      <span style={{ display: 'flex', flexDirection: 'column', padding: '26px 26px 22px' }}>
        <span style={{ height: 18, fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>Your hedge</span>
        <span style={{ marginTop: 12, display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <button type="button" aria-haspopup="dialog" aria-label={`Open the hedge, ${tk}`} onClick={(e) => { e.stopPropagation(); onOpen(); }} style={{ all: 'unset', cursor: 'pointer', fontSize: 24, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em' }}>{tk}</button>
          <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{price(c.px)}</span>
          <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}><span style={{ fontSize: 12, color: dn ? C.r : C.g }}>{dn ? '▼' : '▲'}</span> {pct1(Math.abs(c.mv), false)}</span>
        </span>
        <span style={{ marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, height: 22, fontSize: 14, lineHeight: '20px', ...MT }}><span>Since sold short <span style={{ fontWeight: 600, color: w.sinceC }}>{w.since}</span> {w.sinceD}</span>
          {mo && <svg role="img" aria-label={ml} width="60" height="22" viewBox="0 0 60 22" style={{ flex: 'none', display: 'block' }}><title>{ml}</title><path d={mo.d} fill="none" stroke="#8B8E95" strokeWidth="1.500" strokeLinejoin="round" strokeLinecap="round" /><circle cx="57" cy={mo.y} r="2.500" fill={mo.up ? C.g : C.r} /></svg>}</span>
        <span style={{ marginTop: 28, display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 12 }}>
          {w.Q.map((q) => <span key={q.l} style={{ display: 'flex', flexDirection: 'column', minWidth: 0, fontSize: 12, lineHeight: '16px', ...MT }}><span>{q.l}</span><span style={{ marginTop: 2, fontSize: 18, lineHeight: '24px', letterSpacing: '-.015em', ...BIG, ...(q.v === 'None' ? { color: C.ink2 } : {}) }}>{q.v}</span><span>{q.s}</span><span style={{ marginTop: 6, minHeight: 16, fontWeight: 600, color: q.c }}>{q.g}</span></span>)}
        </span>
      </span>
      <span style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', padding: '22px 26px 24px', background: '#222327', ...MT }}>
        <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, fontSize: 13, lineHeight: '18px' }}><span>{F.l}</span><span>{O.l} <span style={{ marginLeft: 1, ...BIG }}>{O.v}</span></span></span>
        <span style={{ fontSize: 60, lineHeight: '62px', letterSpacing: '-.04em', ...BIG }}>{F.v}</span>
        <span style={{ marginTop: 4, fontSize: 13, lineHeight: '18px' }}>{F.s}</span>
        <span style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 3, fontSize: 14, lineHeight: '20px' }}>
          {w.R.map(([l, v, s]) => <span key={l} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>{l}</span><span><span style={BIG}>{v}</span>{s && <span style={{ marginLeft: 6 }}>{s}</span>}</span></span>)}
        </span>
      </span>
    </div>
  );
});
