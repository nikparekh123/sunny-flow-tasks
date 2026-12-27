// "Right now", market hours only: the day as a line with a pin where something happened, and up to five cards.
import { memo, useEffect, useState } from 'react';
import { ny } from '../lib/days';
import { words } from '../lib/fmt';
import { line, T, type Pack } from './BlendParts';

const mins = () => { const q = ny(); return q.getHours() * 60 + q.getMinutes(); };
const hm = (m: number) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')}`;
const until = (m: number) => { const h = Math.floor(m / 60), r = m % 60; return m < 1 ? 'now' : `in ${[h ? `${h} h` : '', r ? `${r} min` : ''].filter(Boolean).join(' ')}`; };
const pinS = { width: 22, height: 22, boxSizing: 'border-box', borderRadius: '50%', fontSize: 12, lineHeight: '22px', fontWeight: 700, textAlign: 'center' } as const;

export default memo(function Now({ n, hide: _ }: { n: Pack; hide: boolean }) {
  // the clock runs on its own, so only this part draws again each minute
  const [at, setAt] = useState(mins); useEffect(() => { const id = setInterval(() => setAt(mins()), 10_000); return () => clearInterval(id); }, []);
  const x = (m: number) => `${(Math.max(0, Math.min(1, (m - 570) / (n.end - 570))) * 100).toFixed(2)}%`, t = Math.min(at, n.end), frac = (t - 570) / (n.end - 570), P = n.P as Pack[], C = n.C as Pack[], fut = (p: Pack) => p.f && p.m > at;
  const small = { position: 'absolute', top: 38, fontSize: 12, lineHeight: '14px', whiteSpace: 'nowrap' } as const, fp = P.find((p) => p.f);
  return (
    <section aria-label="What matters right now" className="hn-in" style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0, fontSize: 24, lineHeight: '30px', fontWeight: 700, letterSpacing: '-.02em' }}>Right now</h3>
        <span style={{ flex: 1, fontSize: 15, lineHeight: '20px', color: T.mu }}>what matters for the book today{P.length ? ', at the time it happened' : ''}</span>
      </div>
      <div role="img" aria-label={`Today from 9:30 to ${hm(n.end)}, now ${hm(t)}. ${P.map((p) => `${hm(p.m)}, ${p.a}`).join('. ')}`} style={{ position: 'relative', height: 58, margin: '0 10px' }}>
        <span style={{ position: 'absolute', left: 0, right: 0, top: 19, height: 2, borderRadius: 1, background: T.trk }} />
        <span style={{ position: 'absolute', left: 0, top: 19, height: 2, borderRadius: 1, width: x(t), background: T.ink }} />
        <span style={{ position: 'absolute', left: x(t), top: 14, width: 12, height: 12, marginLeft: -6, boxSizing: 'border-box', borderRadius: '50%', background: T.page, border: `2px solid ${T.ink}` }} />
        {P.map((p) => { const c = fut(p) ? T.y : T.ink; return (
          <span key={p.k} title={`${hm(p.m)} · ${p.a}`}>
            <span style={{ ...pinS, position: 'absolute', left: x(p.m), top: 9, marginLeft: -11, background: T.page, color: c, boxShadow: `inset 0 0 0 1.5px ${c}` }}>{p.k}</span>
            {fut(p) && <span style={{ ...small, left: x(p.m), transform: 'translateX(-50%)', color: T.y }}>{p.tm}</span>}
          </span>
        ); })}
        <span style={{ ...small, left: 0, color: T.mu, opacity: frac < 0.07 ? 0 : 1 }}>9:30</span>
        <span style={{ ...small, left: x(t), transform: 'translateX(-50%)', fontWeight: 600, opacity: fp && fut(fp) && Math.abs(fp.m - t) < (n.end - 570) * 0.05 ? 0 : 1 }}>now {hm(t)}</span>
        <span style={{ ...small, right: 0, color: T.mu, opacity: frac > 0.93 ? 0 : 1 }}>{hm(n.end)}</span>
      </div>
      <div className="hp-row" style={{ display: 'grid', gridTemplateColumns: `repeat(${C.length},minmax(0,1fr))`, gap: 12 }}>{C.map((c) => <Card key={c.k} c={c} at={at} fut={!!fp && c.pin === fp.k && fut(fp)} />)}</div>
    </section>
  );
});

function Card({ c, at, fut }: { c: Pack; at: number; fut: boolean }) {
  const pc = fut ? T.y : T.ink, k = c.k === 'calls' ? line(c.sp, 200, 34, 4) : null, bar = { height: 8, borderRadius: 4 }, row = { display: 'flex', alignItems: 'center', gap: 8 } as const;
  return (
    <div style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, padding: '16px 18px', borderRadius: 20, background: T.card, boxShadow: T.ring, minWidth: 0 }}>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 22 }}>
        <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu }}>{c.l}</span>
        {c.pin && <span style={{ ...pinS, flex: 'none', color: pc, boxShadow: `inset 0 0 0 1.5px ${pc}` }}>{c.pin}</span>}
      </span>
      <div style={{ height: 38, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        {c.k === 'drive' && <div style={{ display: 'flex', gap: 2, height: 10, borderRadius: 5, overflow: 'hidden' }}>{c.B.map((w: number, i: number) => <span key={i} style={{ width: `${w}%`, background: i ? T.mu : c.z < 0 ? T.r : T.g, opacity: [1, 0.55, 0.35, 0.2][i] }} />)}</div>}
        {c.k === 'vs' && <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, lineHeight: '14px', color: T.mu }}>
          <span style={row}><span style={{ width: 34 }}>Book</span><span style={{ ...bar, width: `${c.w[0]}%`, background: T.ink }} /></span>
          <span style={row}><span style={{ width: 34 }}>QQQ</span><span style={{ ...bar, width: `${c.w[1]}%`, background: T.mu, opacity: 0.45 }} /></span>
        </div>}
        {c.k === 'line' && <span style={{ fontSize: 12, lineHeight: '14px', color: T.mu }}>{c.ls}</span>}
        {k && <span style={{ position: 'relative', display: 'block', marginRight: 5 }}>
          <svg viewBox="0 0 200 34" preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block', width: '100%', height: 34, overflow: 'visible' }}><path d={k.sp} style={{ fill: 'none', stroke: T.ink2, strokeWidth: 2, strokeLinejoin: 'round', vectorEffect: 'non-scaling-stroke' }} /></svg>
          <span aria-hidden="true" style={{ position: 'absolute', left: '100%', top: k.end, width: 7, height: 7, margin: '-3.5px 0 0 -3.5px', borderRadius: '50%', background: c.Z < 0 ? T.r : T.g, boxShadow: `0 0 12px 3px ${c.Z < 0 ? 'rgba(255,61,82,.42)' : 'rgba(0,236,160,.42)'}` }} />
        </span>}
        {c.k === 'next' && <span style={{ fontSize: 13, lineHeight: '18px', color: T.y, fontWeight: 600 }}>{c.at ? (c.at > at ? until(c.at - at) : 'out now') : c.w0}</span>}
      </div>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span style={{ fontSize: 24, lineHeight: '28px', fontWeight: 700, letterSpacing: '-.025em', color: T.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{words(c.v)}</span>
        <span style={{ fontSize: 13, lineHeight: '18px', color: T.mu, textWrap: 'pretty' }}>{words(c.s)}</span>
      </span>
    </div>
  );
}
