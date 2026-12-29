// The third chapter: inside his book. Every company, what to look at, movers, the averages, and the wall of calls sold.
import Averages from './Averages';
import { memo, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { MINUS, pct1, words } from '../lib/fmt';
import { Short } from './BlendBook';
import { Block, Chapter, cos, dot, lane, MapCard, mvOf, T, tint, TileMap, type Pack, type Part } from './BlendParts';

const card = { background: T.card, boxShadow: T.ring } as const, cut = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;
const and = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]);

const Companies = memo(function Companies({ d, v }: { d: Pack; v: Pack }) {
  const C = d.C as any[][], mv = new Map((v.BT as Pack[]).map((b) => [b.u, b.mv]));
  return (
    <Block t="Your companies" s="every position, bet by bet · point at one for its numbers">
      <div className="hn-hs" style={{ display: 'flex', gap: 14 }}>
        {(d.U as Pack[]).map((u, i) => {
          const L = C.filter((c) => c[2] === i), up = L.filter((c) => +(mvOf(c, v.k) ?? 0).toFixed(1) > 0).length;
          return (
            <MapCard key={u.n} t={u.n} dotC={dot(i, u.k)} mv={u.k === 'c' ? null : mv.get(i) ?? null} s={`${u.k === 'c' ? 'no shares' : `${u.w.toFixed(1)}% of the book`} · ${cos(u.c)} · ${up} up`}>
              <TileMap items={L.map((c) => { const m = mvOf(c, v.k); return { s: c[1], v: Math.max(c[3], 0.02), p: m, tip: [c[1], m == null ? '' : pct1(m) || '0.0%', c[3] ? `${c[3].toFixed(1)}% of the book` : 'calls only'].filter(Boolean).join(' · ') }; })} />
            </MapCard>
          );
        })}
      </div>
    </Block>
  );
});

/** The three counts: a press opens Sundial with only those companies. */
function Three({ L, t, s }: { L: Pack[]; t: string; s: string }) {
  const nav = useNavigate(), go = (q: Pack) => nav('/sundial', { state: { every: true, ...(q.t?.length ? { only: { l: q.l, t: q.t, d: q.d } } : {}) } });
  return (
    <Block small t={t} s={s}>
      <div className="hp-row" style={{ display: 'grid', gridTemplateColumns: `repeat(${L.length},minmax(0,1fr))`, gap: 12 }}>
        {L.map((q) => (
          <button key={q.l} type="button" onClick={() => go(q)} style={{ all: 'unset', cursor: 'pointer', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 22, padding: '24px 26px', borderRadius: 28, background: T.dark, color: 'rgb(236,237,240)' }}>
            <span style={{ flex: 'none', minWidth: 64, fontSize: 60, lineHeight: '62px', fontWeight: 600, letterSpacing: '-.04em' }}>{q.n}</span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}><span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em', whiteSpace: 'nowrap' }}>{q.l}</span><span style={{ fontSize: 14, lineHeight: '20px', color: 'rgba(255,255,255,0.78)', textWrap: 'pretty' }}>{words(q.s)}</span></span>
            <span aria-hidden="true" style={{ marginLeft: 'auto', flex: 'none', width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: T.trk, color: T.ink }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}><path d="M9 6l6 6-6 6" /></svg></span>
          </button>
        ))}
      </div>
    </Block>
  );
}

function Movers({ L, s }: { L: Pack[]; s: string }) {
  return (
    <Block small t="Movers" s={s}>
      <div className="hp-row hp-one hp-mv" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 28 }}>
        {L.map((g) => (
          <div key={g.t} style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
            <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>{g.t}<span style={{ fontWeight: 400, color: T.mu }}>{g.s}</span></span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 8 }}>
              {g.R.map((m: Pack) => (
                <div key={m.nm} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10, padding: '16px 18px', borderRadius: 20, background: T.tile, minWidth: 0 }}>
                  <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600, ...cut }}>{m.nm}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}><span style={{ fontSize: 24, lineHeight: '30px', fontWeight: 600, letterSpacing: '-.03em', color: tint(m.v) }}>{pct1(m.v)}</span><span title={words(m.d)} style={{ fontSize: 12, lineHeight: '16px', color: T.tileMu }}>{words(m.d)}</span></span>
                  <span title={words(m.tag)} style={{ fontSize: 12, lineHeight: '16px', fontWeight: 600 }}>{words(m.tag)}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Block>
  );
}

const DAYS = [20, 50, 100, 200];
function Above({ d }: { d: Pack }) {
  return (
    <Block t="Above or below its averages" s={`all ${d.RC.P.length} companies`}>
      <div style={{ boxSizing: 'border-box', padding: '28px 34px 26px', borderRadius: 28, background: T.viz, boxShadow: T.ring }}><Averages rc={d.RC} /></div>
      <Pattern d={d} />
    </Block>
  );
}

function Pattern({ d }: { d: Pack }) {
  const COL = '220px repeat(4,minmax(0,1fr))', bg = (a: number, of: number) => { const f = of ? a / of : 0; return !of ? T.hi : f >= 0.5 ? `rgba(255,255,255,${(0.05 + (f - 0.5) * 0.5).toFixed(2)})` : `rgba(218,144,146,${(0.14 + (0.5 - f) * 0.72).toFixed(2)})`; };
  return (
    <div style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16, padding: '26px 30px 24px', borderRadius: 28, ...card }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>The pattern, by bet<span style={{ fontWeight: 400, color: T.mu }}> / how many of each bet’s companies are above each average</span></span>
        <span style={{ fontSize: 20, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.015em', textWrap: 'pretty' }}>{d.RC.say}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span className="hp-avg" style={{ display: 'grid', gridTemplateColumns: COL, gap: 4, fontSize: 12, lineHeight: '16px', color: T.mu, paddingBottom: 4 }}><span>Bet</span>{DAYS.map((n) => <span key={n} style={{ textAlign: 'center', fontVariantNumeric: 'normal' }}>{n}‑day</span>)}</span>
        {(d.RC.G as Pack[]).map((g) => (
          <span key={g.u} className="hp-avg" style={{ display: 'grid', gridTemplateColumns: COL, gap: 4, alignItems: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, fontSize: 14, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' }}><span aria-hidden="true" style={{ flex: 'none', width: 7, height: 7, borderRadius: '50%', background: dot(g.u, d.U[g.u].k) }} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.U[g.u].n}</span></span>
            {(g.C as [number, number][]).map(([a, of], i) => <span key={i} style={{ boxSizing: 'border-box', height: 34, borderRadius: 9, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, lineHeight: '18px', fontWeight: 600, background: bg(a, of), color: of ? T.ink : T.mu }}>{of ? `${a} of ${of}` : 'Not yet'}</span>)}
          </span>
        ))}
      </div>
      <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu }}>A lighter cell means most of that bet is above the average. A red cell means most of it is below.</span>
    </div>
  );
}

function Wall({ w }: { w: Pack }) {
  const [a, b] = lane(w.D, 320, 290, 78, 9, 3.6);
  return (
    <Block t="Your wall" s="where your calls sold sit against what analysts expect">
      <div className="hp-col" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)', gap: 12 }}>
        <div style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16, padding: '26px 30px 24px', borderRadius: 28, background: T.viz, boxShadow: T.ring, minWidth: 0 }}>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}><span style={{ fontSize: 40, lineHeight: '46px', fontWeight: 600, letterSpacing: '-.04em' }}>{w.h}</span><span style={{ fontSize: 14, lineHeight: '20px', color: T.ink2 }}>{w.say}</span></span>
          <div style={{ position: 'relative', width: '100%' }}>
            <svg viewBox="0 0 640 150" role="img" aria-label="Each calls-sold strike against the average analyst target" style={{ display: 'block', width: '100%', height: 'auto' }}>
              <path d="M20 78H620" fill="none" stroke={T.hair} strokeWidth="1" /><path d="M320 10V146" fill="none" stroke={T.hair2} strokeWidth="1" strokeDasharray="3 5" />
              <g className="hn-wipe"><path d={a || 'M0 0'} fill={T.ink} opacity=".86" /><path d={b || 'M0 0'} fill={T.dnF} /></g>
            </svg>
          </div>
          <span style={{ marginTop: -8, display: 'flex', justifyContent: 'space-between', fontSize: 12, lineHeight: '16px', color: T.mu }}><span>wall 40% below the target</span><span>at the target</span><span>wall 40% above</span></span>
        </div>
        <div style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 16, padding: '26px 30px 24px', borderRadius: 28, ...card, minWidth: 0 }}>{(w.L as Pack[]).map((g, i) => <Short key={g.t} g={g} top={!i} />)}</div>
      </div>
    </Block>
  );
}

export const Inside = memo(function Inside({ d, v, mo, hide: _ }: Part) {
  const on = v.k === 'p' ? 'before the bell' : v.k === 'w' ? 'this week' : v.today ? 'today' : `on ${d.sd}`;
  const td: [string, string] = mo === 'pre' ? ['At the open', v.k === 'p' ? 'if pre-market prices hold' : `as of ${d.sd}’s close`] : mo === 'open' ? ['Worth a look', 'live'] : mo === 'post' ? ['At the close', 'where things ended'] : [`For ${d.nd}`, `as of ${d.sd}’s close`];
  return (
    <section aria-label="Inside your book" style={{ display: 'flex', flexDirection: 'column', gap: 48, minWidth: 0 }}>
      <Chapter k="3 · " t={mo === 'post' ? 'What you did, and what moved' : 'Inside your book'} h={v.i1} p={words(v.i2)} />
      <Companies d={d} v={v} />
      <Three L={v.TD} t={td[0]} s={td[1]} />
      {v.MG.length > 0 && <Movers L={v.MG} s={`${on}, in your companies`} />}
      {d.RC?.P.length > 0 && <Above d={d} />}
      {v.slow && d.WL && <Wall w={d.WL} />}
    </section>
  );
});
