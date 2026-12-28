// Forecast's first two cards: the hedge (what to hold, QQQ day by day, the 20 trading days, the result of each day) and
// the most he can lose. Nothing here places an order.
import { memo, type CSSProperties } from 'react';
import { md, moment, ny } from '../lib/days';
import { usd } from '../lib/fmt';
import { C } from '../ui/tokens';
import { and, cm, sp, type Hedge, type Pack } from './CalcModel';
import { Foot, Inside } from './FcCheck';

export const RING = 'inset 0 0 0 1px rgba(255,255,255,.05)', HAIR = 'rgba(255,255,255,.08)', FOOT = '#222327';
const AX = 'rgba(255,255,255,.28)', DASH = 'rgba(255,255,255,.34)', FAINT = 'rgba(255,255,255,.12)';
const col = (n: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap: n });

/** What he holds with the hedge: "short 1,000 with 12 calls". */
export const holds = (h: Hedge) => { const o = [h.calls ? `${cm(h.calls)} call${h.calls === 1 ? '' : 's'}` : '', h.puts ? `${cm(h.puts)} put${h.puts === 1 ? '' : 's'}` : ''].filter(Boolean); return `short ${cm(h.short)}${o.length ? ` with ${and(o)}` : ''}`; };
function words(p: Pack) {
  const h = p.hedge, A = cm(h.asked), days = (n: number) => `${n} trading day${n === 1 ? '' : 's'}`, end = h.end ? md(h.end) : '', whose = p.holder ? `, in ${p.holder}’s account` : '', cnt = h.stay ? `On for ${days(h.gone)}` : `${h.gone} of 20 trading days · ${h.left} left`;
  if (h.state === 'run') {
    const more = Math.round(h.has - h.asked);
    return { st: `${h.drift ? 'The hedge has drifted' : 'Hedge on'} / ${h.stay ? 'until you end it' : `${days(h.left)} left`}`, t: `Hold ${A} delta of QQQ`, cnt,
      s: `You have ${cm(h.has)}: ${holds(h)}${whose}. ${h.drift ? `That is ${cm(Math.abs(more))} ${more > 0 ? 'more' : 'less'} than it should be.` : h.stay ? 'It stays on until you end it.' : `Close it on ${end}, unless a new −3% day starts the 20 again.`}` };
  }
  if (h.state === 'start') return { st: 'Hedge suggested / worked out by the system', t: `Hedge ${A} delta of QQQ`, cnt: `${h.gone} of 20 trading days gone · ${h.left} left`, s: `QQQ fell ${sp(Math.abs(h.fell?.q ?? 3)).slice(1)} on ${h.fell ? md(h.fell.d) : ''}. The hedge stays on until ${end}. This turns to Hedge on by itself once IBKR shows it.` };
  if (h.state === 'close') return { st: 'Close the hedge', t: 'Close the QQQ hedge', cnt: '20 of 20 trading days', s: `20 trading days done and no new −3% day. You still have ${cm(h.has)}: ${holds(h)}${whose}. This clears by itself once IBKR shows it closed.` };
  if (h.other) return { st: 'No hedge needed here', t: 'Nothing to do', cnt: '', s: 'The hedge for both accounts is in the other account.' };
  const near = h.tr >= 0 && h.fell && h.gone <= 20;
  return { st: 'No hedge needed', t: 'Nothing to do', cnt: h.fell && h.tr >= 0 ? `${days(h.gone)} since ${md(h.fell.d)}` : '', s: near ? `QQQ fell ${sp(Math.abs(h.fell!.q)).slice(1)} on ${md(h.fell!.d)}, but no day of the past year would cost this account ${usd(22500)} or more, so it needs no hedge.` : `No −3% day in the last ${days(h.quiet)}.` };
}

export const HedgeCard = memo(function HedgeCard({ p }: { p: Pack; hide: boolean }) {
  const h = p.hedge, w = words(p), none = h.state === 'none', on = h.state === 'run' || h.state === 'close', hot = on ? (h.state === 'run' && !h.drift ? C.green : C.yellow) : none ? C.mute : C.yellow;
  const n = h.bars.length || 1, x = (i: number) => `${(((i + 0.5) / n) * 100).toFixed(3)}%`, day = new Map(h.days.map((d) => [d.d, d.b + d.h]));
  const big = Math.max(...h.days.map((d) => Math.abs(d.b + d.h)), 0) / 1000, px = big > 0 ? Math.min(4, 16 / big) : 4;   // the biggest day still fits its half
  const book = h.sum ? h.sum.b : h.days.reduce((s, d) => s + d.b, 0), hedge = h.sum ? h.sum.h : h.days.reduce((s, d) => s + d.h, 0), net = book + hedge;
  const on0 = Math.max(0, h.bars.findIndex((b) => b.d != null && h.since != null && b.d >= h.since));   // the first day it was on, or the first day shown
  const td = h.bars[h.now]?.d, isToday = td === p.day && moment(ny()) !== 'weekend', close = h.endI - h.now < 6 && h.endI > h.now, L: { t: string; i: number; w: number; c: string; a: string }[] = [];
  if (h.tr >= 0 && h.fell && h.now - h.tr > 4) L.push({ t: md(h.fell.d), i: h.tr, w: 600, c: C.ink, a: '-50%' });
  if (td) L.push({ t: isToday ? `today, ${md(td)}` : md(td), i: h.now, w: 600, c: C.ink, a: close && !none ? '-92%' : h.now > n - 4 ? '-85%' : '-50%' });
  if (!none && h.end && h.endI > h.now) L.push({ t: `ends ${md(h.end)}`, i: h.endI, w: 400, c: C.mute, a: close ? '-8%' : h.endI > n - 4 ? '-62%' : '-50%' });
  return <section aria-label="The hedge" style={{ position: 'relative', display: 'flex', borderRadius: 28, overflow: 'hidden', background: C.card, boxShadow: RING, minHeight: 240 }}>
    <div style={{ flex: 'none', boxSizing: 'border-box', width: 400, ...col(16), justifyContent: 'space-between', padding: '24px 26px 24px' }}>
      <span style={col(8)}>
        <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, color: none ? C.mute : C.ink }}>{w.st}</span>
        <span style={{ fontSize: 24, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em', whiteSpace: 'nowrap' }}>{w.t}</span>
        <span style={{ fontSize: 13, lineHeight: '18px', color: C.mute, textWrap: 'pretty' }}>{w.s}</span>
      </span>
      <Foot c={p.check} />
    </div>
    <div style={{ flex: 1, minWidth: 0, boxSizing: 'border-box', ...col(6), justifyContent: h.days.length ? 'flex-start' : 'center', padding: '22px 28px 20px', background: FOOT }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, fontSize: 12, lineHeight: '16px', color: C.mute }}><span>QQQ, day by day</span><span style={{ fontWeight: 600, color: C.ink }}>{w.cnt}</span></div>
      <div role="img" aria-label={`QQQ’s moves day by day${h.fell && h.tr >= 0 ? `, with the fall of ${sp(h.fell.q)} on ${md(h.fell.d)}` : ''}`} style={{ position: 'relative', height: 84 }}>
        <span style={{ position: 'absolute', left: 0, right: 0, top: 30, height: 1, background: AX }} />
        <span style={{ position: 'absolute', left: 0, right: 0, top: 72, borderTop: `1px dashed ${DASH}` }} />
        <span style={{ position: 'absolute', ...(h.now < h.bars.length - 4 ? { right: 0 } : { left: 0 }), top: 56, fontSize: 12, lineHeight: '14px', color: C.mute }}>−3%</span>
        <span style={{ position: 'absolute', top: 0, bottom: 0, left: x(h.now), width: 1, background: DASH }} />
        <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
          {h.bars.map((b, i) => { const q = i <= h.now ? b.q : null, z = q == null ? 0 : Math.max(2, Math.min(q >= 0 ? 30 : 54, Math.round(Math.abs(q) * 14))); return <span key={i} style={{ flex: '1 1 0', position: 'relative' }}><span style={{ position: 'absolute', left: '50%', width: 6, marginLeft: -3, top: q == null ? 29 : q >= 0 ? 30 - z : 30, height: z, borderRadius: 3, background: i === h.tr ? C.red : '#7C7F86' }} /></span>; })}
        </div>
        {h.tr >= 0 && h.fell && <span style={{ position: 'absolute', left: `calc(${x(h.tr)} + 9px)`, top: 50, fontSize: 12, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap' }}>{md(h.fell.d)} {sp(h.fell.q)}</span>}
      </div>
      <div aria-hidden="true" style={{ display: 'flex', height: 6 }}>
        {h.stay ? h.bars.map((_, i) => <span key={i} style={{ flex: '1 1 0', height: 6, background: i >= on0 ? hot : 'transparent', borderRadius: i === on0 ? '3px 0 0 3px' : i === h.bars.length - 1 ? '0 3px 3px 0' : 0 }} />) : h.bars.map((_, i) => { const k = h.tr >= 0 ? i - h.tr : 0, span = k >= 1 && k <= 20, used = span && k <= h.gone;
          // what is lit is what is left, as on Sundial's hedge button; asked for but not on yet: the days gone are striped
          const bg = !span ? 'transparent' : none ? FAINT : h.state === 'run' ? (used ? FAINT : hot) : used ? (on ? hot : `repeating-linear-gradient(135deg, ${hot} 0 2px, transparent 2px 5px)`) : FAINT;
          return <span key={i} style={{ flex: '1 1 0', height: 6, background: bg, borderRadius: !span ? 0 : k === 1 ? '3px 0 0 3px' : k === 20 ? '0 3px 3px 0' : 0 }} />; })}
      </div>
      <div style={{ position: 'relative', height: 16, fontSize: 12, lineHeight: '16px', color: C.mute }}>{L.map((l) => <span key={l.t} style={{ position: 'absolute', top: 0, left: x(l.i), transform: `translateX(${l.a})`, whiteSpace: 'nowrap', fontWeight: l.w, color: l.c }}>{l.t}</span>)}</div>
      {on && h.days.length > 0 && <div style={{ ...col(4), marginTop: 6, paddingTop: 12, borderTop: `1px solid ${HAIR}` }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, fontSize: 12, lineHeight: '16px', color: C.mute }}>
          <span>Your result per day, book and hedge together</span>
          <span>{h.state === 'close' ? 'Over the 20 trading days' : `Since ${h.since ? md(h.since) : ''}`}: book {usd(book, true)}, hedge {usd(hedge, true)}, net <span style={{ whiteSpace: 'nowrap', fontWeight: 600, fontSize: 14, color: net < 0 ? C.loss : C.gain }}>{usd(net, true)}</span></span>
        </div>
        <div role="img" aria-label={`Each day since the hedge went on: ${h.days.map((d) => `${md(d.d)} ${usd(d.b + d.h, true)}`).join(', ')}`} style={{ position: 'relative', height: 34 }}>
          <span style={{ position: 'absolute', left: 0, right: 0, top: 17, height: 1, background: AX }} />
          <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
            {h.bars.map((b, i) => { const v = b.d ? day.get(b.d) : undefined, z = v == null ? 0 : Math.max(2, Math.round((Math.abs(v) / 1000) * px)); return <span key={i} title={v == null ? undefined : `${md(b.d!)}: ${usd(v, true)}`} style={{ flex: '1 1 0', position: 'relative' }}>{v != null && <span style={{ position: 'absolute', left: '50%', width: 6, marginLeft: -3, top: v >= 0 ? 17 - z : 17, height: z, borderRadius: 3, background: v < 0 ? C.loss : C.gain }} />}</span>; })}
          </div>
        </div>
      </div>}
    </div>
    <Inside c={p.check} />
  </section>;
});

export const MostCard = memo(function MostCard({ p }: { p: Pack; hide: boolean }) {
  const m = p.max, h = p.hedge, keep = m.worth > 0 ? Math.round((m.keep / m.worth) * 100) : 0, lose = 100 - keep, t12 = { fontSize: 12, lineHeight: '16px', color: C.mute, whiteSpace: 'nowrap' } as const;
  const say = h.state === 'none' ? 'No hedge is on.' : `The ${h.state === 'start' ? 'suggested hedge would be' : 'hedge is'} extra: ${usd(p.q10, true)} if QQQ falls 10%.`;
  return <div aria-label="The most you can lose" role="group" style={{ boxSizing: 'border-box', borderRadius: 20, background: C.card, boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.08)', padding: '14px 22px', display: 'flex', alignItems: 'center', gap: 36, minWidth: 0 }}>
    <div style={{ flex: 'none', ...col(1), minWidth: 0 }}>
      <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, whiteSpace: 'nowrap' }}>
        <span style={{ fontSize: 13, lineHeight: '18px', color: C.mute }}>The most you can lose</span>
        <span style={{ fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-.02em' }}>{usd(-m.lose)}</span>
        <span style={t12}>from today</span>
      </span>
      <span style={t12}>Every price at zero while your puts last. {say}</span>
    </div>
    <div style={{ flex: 1, minWidth: 0, ...col(8) }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
        {([['Your puts keep', m.keep, '#6B6E75'], ['You could lose', m.lose, C.red]] as const).map(([l, v, c]) => <span key={l} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, lineHeight: '16px', whiteSpace: 'nowrap' }}>
          <span aria-hidden="true" style={{ flex: 'none', width: 8, height: 8, borderRadius: 2, background: c }} /><span style={{ color: C.mute }}>{l}</span><span style={{ fontWeight: 600 }}>{usd(v)}</span></span>)}
        <span style={{ ...t12, marginLeft: 'auto' }}>{lose}% of {usd(m.worth)}, shares and options</span>
      </div>
      <div role="img" aria-label={`Of ${usd(m.worth)} in shares and options, puts keep ${keep}%, and the red ${lose}% is what could be lost`} style={{ display: 'flex', gap: 2, height: 4, borderRadius: 2, overflow: 'hidden', background: 'rgba(255,255,255,.1)', opacity: 0.75 }}><div style={{ width: `${keep}%`, background: '#6B6E75' }} /><div style={{ width: `${lose}%`, background: C.red }} /></div>
    </div>
  </div>;
});
