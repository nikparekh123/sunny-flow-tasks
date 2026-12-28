// The third chapter: inside his book. Every company, what to look at, movers, the averages, and the wall of calls sold.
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
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}><span style={{ fontSize: 24, lineHeight: '30px', fontWeight: 600, letterSpacing: '-.03em', color: tint(m.v) }}>{pct1(m.v)}</span><span title={words(m.d)} style={{ fontSize: 12, lineHeight: '16px', color: T.tileMu, ...cut }}>{words(m.d)}</span></span>
                  <span title={words(m.tag)} style={{ fontSize: 12, lineHeight: '16px', fontWeight: 600, ...cut }}>{words(m.tag)}</span>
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
/** More than 16 companies take turns on two rows of a lane, still in order from left to right. */
const ROW = 52;
/** A place on the lane. With two rows the ends are closer than half a chip, so the whole lane is drawn half a chip in. */
const spot = (at: number, two: boolean) => (two ? `calc(${at.toFixed(2)}% + var(--cw) * ${(0.5 - at / 100).toFixed(4)})` : `${at.toFixed(2)}%`);
/** One chip on a lane. It starts where it stood the session before and slides to where it is now. */
function Chip({ q, li, i, two, at, was, pick, on, go, run }: { q: Pack; li: number; i: number; two: boolean; at: number; was: number; pick: boolean; on: boolean; go: () => void; run: number }) {
  const v = q.a[li] as number, up = v >= 0, y = q.y[li] as number | null, crossed = y != null && y >= 0 !== up, bright = up ? T.g : T.r, fc = up ? T.upF : T.dnF, w = 'var(--cw)';
  return (
    <button type="button" className={`hn-q ${run % 2 ? 'hn-slB' : 'hn-slA'}`} aria-pressed={on} aria-label={`${q.n}, ${Math.abs(v).toFixed(1)}% ${up ? 'above' : 'below'} its ${DAYS[li]}-day average${crossed ? `, just crossed ${up ? 'above' : 'below'}` : ''}`} onClick={go}
      style={{ left: spot(at, two), ...(two && i % 2 ? { top: 38 + ROW } : null), opacity: pick && !on ? 0.28 : 1, '--dx': two ? `calc((100cqw - var(--cw)) * ${((was - at) / 100).toFixed(4)})` : `${(was - at).toFixed(2)}cqw`, animationDelay: `${(li * 0.12 + i * 0.012).toFixed(2)}s`, zIndex: on ? 5 : undefined } as CSSProperties}>
      {crossed && <><span aria-hidden="true" className="hn-halo" style={{ position: 'absolute', left: `calc(${w} / -2 - 4px)`, top: -16, boxSizing: 'border-box', width: `calc(${w} + 8px)`, height: 32, borderRadius: 16, border: `2px solid ${fc}` }} />
        <svg aria-hidden="true" width="10" height="8" viewBox="0 0 10 8" style={{ position: 'absolute', left: -5, top: -29 }}><path d={up ? 'M5 0L10 8H0Z' : 'M0 0H10L5 8Z'} fill={fc} /></svg></>}
      <span className="hn-chip" style={{ position: 'absolute', left: `calc(${w} / -2)`, top: -12, width: w, height: 24, borderRadius: 12, backgroundColor: on ? bright : 'rgb(57,58,64)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, lineHeight: 1, fontWeight: 600, letterSpacing: '-.01em', color: on ? 'rgb(29,30,33)' : 'rgb(219,220,224)' }}>{q.t}</span>
      <span aria-hidden="true" style={{ position: 'absolute', left: 0, top: 19, transform: 'translateX(-50%)', fontSize: 12, lineHeight: '14px', fontWeight: 600, whiteSpace: 'nowrap', color: on ? bright : 'rgb(181,184,190)' }}>{v < 0 ? MINUS : '+'}{Math.abs(v).toFixed(Math.abs(v) < 0.95 ? 1 : 0)}</span>
    </button>
  );
}

function Averages({ d }: { d: Pack }) {
  const r = d.RC, P = r.P as Pack[], [pick, setPick] = useState<string | null>(null), [run, setRun] = useState(0), q = P.find((x) => x.t === pick) ?? null, slots = P.length + 1, two = P.length > 16;
  const day = r.on === 'today' ? 'today’s' : `${String(r.on).replace('on ', '')}’s`, foot = { borderTop: `1px solid ${T.hair}` };
  /** Where each one stands on a lane, in slots, with the white bar between below and above. */
  const place = (li: number, k: 'a' | 'y') => { const L = P.filter((x) => x.a[li] != null && x[k][li] != null).sort((a, b) => a[k][li] - b[k][li]), nb = L.filter((x) => x[k][li] < 0).length; return { L, nb, n: L.length + 1, x: new Map(L.map((x, i) => [x.t, ((i + 0.5 + (i >= nb ? 1 : 0)) / (L.length + 1)) * 100])) }; };
  let sum: { say: string; C: { l: string; v: string; c: string; s: string }[] } | null = null;
  if (q) {
    const H = DAYS.map((n, i) => ({ n, v: q.a[i] as number | null, y: q.y[i] as number | null, k: q.k[i] as number | null })).filter((x) => x.v != null) as { n: number; v: number; y: number | null; k: number | null }[], ab = H.filter((x) => x.v >= 0), be = H.filter((x) => x.v < 0), cr = H.filter((x) => x.y != null && x.y >= 0 !== x.v >= 0), near = H.filter((x) => Math.abs(x.v) <= 2 && !cr.includes(x)), nm = (A: typeof H) => and(A.map((x) => `${x.n}-day`)), all = H.length === 4 ? 'all four of its averages' : `its ${nm(H)}`;
    sum = {
      say: [!be.length ? `Above ${all}.` : !ab.length ? `Below ${all}.` : `Below its ${nm(be)}, above its ${nm(ab)}.`, ...cr.map((x) => `Crossed ${x.v >= 0 ? 'above' : 'below'} its ${x.n}-day ${r.on}.`), near.length ? `Within 2% of its ${nm(near)}, so it could cross soon.` : ''].filter(Boolean).join(' '),
      C: DAYS.map((n, i) => { const x = H.find((h) => h.n === n); return x ? { l: `${n}-day`, v: pct1(x.v) || '0.0%', c: x.v < 0 ? 'rgb(194,123,125)' : 'rgb(29,30,33)', s: cr.includes(x) ? `crossed ${r.on}` : x.k == null ? '' : `a week ago ${pct1(x.k)}` } : { l: `${n}-day`, v: 'Not yet', c: 'rgba(29,30,33,0.62)', s: `under ${n} days old` }; }),
    };
  }
  return (
    <Block t="Above or below its averages" s={`all ${P.length}, furthest below to furthest above · pick one for its summary, pick it again to put it away`}>
      <div className="hn-rc" style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 6, padding: '26px 30px 22px', borderRadius: 28, background: T.viz, boxShadow: T.ring }}>
        <div className="hp-lane" style={{ display: 'grid', gridTemplateColumns: '150px minmax(0,1fr)', gap: '0 16px', fontSize: 12, lineHeight: '16px', color: T.mu }}>
          <span />
          <span style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 18, whiteSpace: 'nowrap' }}>
            <span>furthest below its average</span>
            <span className="hp-mid">the white bar is the average · the number is how far away, in %</span>
            <button type="button" onClick={() => setRun(run + 1)} style={{ all: 'unset', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 999, background: T.trk, color: T.ink, fontSize: 12, lineHeight: '18px', fontWeight: 600 }}><svg aria-hidden="true" width="9" height="10" viewBox="0 0 9 10" style={{ display: 'block' }}><path d="M0 0L9 5L0 10Z" fill="currentColor" /></svg>Play {day} moves</button>
            <span>furthest above</span>
          </span>
        </div>
        {DAYS.map((n, li) => {
          const { L, nb, x } = place(li, 'a'), was = place(li, 'y'), bar = spot(((nb + 0.5) / (L.length + 1)) * 100, two), [up, of] = r.L[li], edge = L.filter((p) => Math.abs(p.a[li]) <= 2).map((p) => p.n), eN = [3, 2, 1].find((k) => edge.slice(0, k).join(', ').length + (edge.length > k ? 4 : 0) <= 33) ?? 1, s = `${up} of ${of} above`;
          return (
            <div key={n} className="hp-lane" style={{ display: 'grid', gridTemplateColumns: '150px minmax(0,1fr)', gap: '0 16px', alignItems: 'center', ...foot }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em' }}>{n}-day</span>
                <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu }}>{s}</span>
                <span role="img" aria-label={s} style={{ display: 'flex', gap: 2, height: 5, width: 118, margin: '3px 0 4px' }}>{of > up && <span style={{ flex: of - up, borderRadius: 3, background: T.dnF }} />}{up > 0 && <span style={{ flex: up, borderRadius: 3, background: T.ink }} />}</span>
                <span title={edge.length > eN ? edge.join(', ') : undefined} style={{ fontSize: 12, lineHeight: '16px', color: T.ink2 }}>{edge.length ? `At the edge: ${edge.slice(0, eN).join(', ')}${edge.length > eN ? ` +${edge.length - eN}` : ''}` : 'None at the edge'}</span>
              </span>
              <span data-no-motion style={{ position: 'relative', height: two ? 96 + ROW : 96, containerType: 'inline-size', '--cw': `min(48px,calc(${two ? 200 : 100}cqw / ${Math.max(17, slots)} - 3px))` } as CSSProperties}>
                <span aria-hidden="true" style={{ position: 'absolute', left: 0, width: bar, top: 10, bottom: 10, borderRadius: '14px 0 0 14px', background: T.hi }} />
                <span aria-hidden="true" style={{ position: 'absolute', left: bar, right: 0, top: 10, bottom: 10, borderRadius: '0 14px 14px 0', background: T.hi }} />
                <span aria-hidden="true" style={{ position: 'absolute', left: bar, top: 2, bottom: 2, width: 2, marginLeft: -1, borderRadius: 1, background: T.ink }} />
                {L.map((p, i) => <Chip key={p.t} q={p} li={li} i={i} two={two} at={x.get(p.t)!} was={was.x.get(p.t) ?? x.get(p.t)!} pick={!!q} on={p === q} go={() => setPick(p === q ? null : p.t)} run={run} />)}
              </span>
            </div>
          );
        })}
        <div aria-live="polite" style={{ ...foot, paddingTop: 12 }}>
          {q && sum && (
            <div className="hn-sm" style={{ boxSizing: 'border-box', marginBottom: 12, padding: '18px 24px', borderRadius: 20, background: T.ink, color: 'rgb(29,30,33)', display: 'flex', alignItems: 'center', gap: 32, minWidth: 0 }}>
              <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, whiteSpace: 'nowrap' }}><span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 700 }}>{q.n}</span><span style={{ fontSize: 13, lineHeight: '18px', color: 'rgba(29,30,33,0.62)' }}>{d.U[q.u]?.n} · {q.w.toFixed(1)}% of the book</span></span>
                <span style={{ fontSize: 15, lineHeight: '21px', fontWeight: 500, textWrap: 'pretty' }}>{sum.say}</span>
              </span>
              <span style={{ flex: 'none', display: 'flex', gap: 28 }}>{sum.C.map((c) => <span key={c.l} style={{ display: 'flex', flexDirection: 'column', gap: 1, whiteSpace: 'nowrap' }}><span style={{ fontSize: 12, lineHeight: '16px', color: 'rgba(29,30,33,0.62)' }}>{c.l}</span><span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 700, color: c.c }}>{c.v}</span><span style={{ fontSize: 12, lineHeight: '16px', color: 'rgba(29,30,33,0.62)' }}>{c.s}</span></span>)}</span>
            </div>
          )}
        </div>
        <div className="hp-two" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 12, marginTop: 14 }}>
          {(r.S as Pack[]).map((g, i) => (
            <span key={g.t} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 4, padding: '18px 20px', borderRadius: 20, background: T.card, minWidth: 0 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '18px', fontWeight: 600 }}><span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: '50%', background: [T.ink, T.dnF, T.upF, T.dnF][i] }} />{g.t}</span>
              <span style={{ fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: '-.03em' }}>{g.n}</span>
              <span style={{ fontSize: 13, lineHeight: '18px', color: T.ink2, textWrap: 'pretty' }}>{g.s}</span>
            </span>
          ))}
        </div>
      </div>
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
        <span className="hp-avg" style={{ display: 'grid', gridTemplateColumns: COL, gap: 4, fontSize: 12, lineHeight: '16px', color: T.mu, paddingBottom: 4 }}><span>Bet</span>{DAYS.map((n) => <span key={n} style={{ textAlign: 'center' }}>{n}-day</span>)}</span>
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
      {d.RC?.P.length > 0 && <Averages d={d} />}
      {v.slow && d.WL && <Wall w={d.WL} />}
    </section>
  );
});
