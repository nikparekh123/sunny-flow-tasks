// The first and the last chapter: the world (his book against the market, markets, sectors, the economy) and what is coming.
import { memo } from 'react';
import type { Moment } from '../lib/days';
import { pct1, words } from '../lib/fmt';
import { Block, Chapter, line, MapCard, T, tint, TileMap, type Pack, type Part } from './BlendParts';

const card = { background: T.card, boxShadow: T.ring } as const;

function IndexCard({ c, word, month }: { c: Pack; word: string; month: string }) {
  const k = line(c.sp, 240, 64, 5), down = (c.m ?? (k?.up ? 1 : -1)) < 0, id = `hbM${c.n.replace(/\W/g, '')}`, lc = down ? T.r : T.g, big = +c.v.toFixed(1), mine = c.n === 'Your book';
  return (
    <div style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, padding: '22px 24px 20px', borderRadius: 28, ...card, minWidth: 0 }}>
      <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, whiteSpace: 'nowrap' }}>
        <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{c.n}</span>
        <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu, overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.sub}</span>
      </span>
      <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, whiteSpace: 'nowrap' }}>
        <span style={{ fontSize: 40, lineHeight: '44px', fontWeight: 600, letterSpacing: '-.03em', color: big < 0 ? T.r : big > 0 ? T.g : T.ink }}>{pct1(c.v)}</span>
        <span style={{ fontSize: 13, lineHeight: '18px', color: T.mu }}>{word}</span>
      </span>
      {k && <span style={{ position: 'relative', display: 'block', marginRight: 5 }}>
        <svg viewBox="0 0 240 64" preserveAspectRatio="none" role="img" aria-label={`${c.n} over the past month${c.m == null ? '' : `, ${month.toLowerCase()} ${pct1(c.m)}`}, trend ${k.up ? 'up' : 'down'}`} style={{ display: 'block', width: '100%', height: 64, overflow: 'visible' }}>
          <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="240" y2="0"><stop offset="0" style={{ stopColor: lc, stopOpacity: 0.15 }} /><stop offset=".45" style={{ stopColor: lc, stopOpacity: 0.55 }} /><stop offset="1" style={{ stopColor: lc }} /></linearGradient></defs>
          <path d={k.tr} style={{ fill: 'none', stroke: T.mu, strokeWidth: 1.5, strokeDasharray: '4 4' }} vectorEffect="non-scaling-stroke" />
          <path d={k.sp} style={{ fill: 'none', stroke: `url(#${id})`, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' }} vectorEffect="non-scaling-stroke" />
        </svg>
        <span aria-hidden="true" style={{ position: 'absolute', left: '100%', top: k.end, width: 7, height: 7, margin: '-3.5px 0 0 -3.5px', borderRadius: '50%', background: lc, boxShadow: mine ? `0 0 12px 3px ${lc.replace('rgb', 'rgba').replace(')', ',.42)')}` : 'none' }} />
      </span>}
      {c.m != null && <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap' }}>
        <span style={{ color: T.mu }}>{month}</span>
        <span style={{ fontWeight: 600, color: tint(c.m) }}>{pct1(c.m)}</span>
      </span>}
    </div>
  );
}

/** A change in points needs a wider last column than a percent; the whole group gets it, so the numbers stay in line. */
const wide = (g: Pack) => g.R.some((r: Pack) => r.d.includes('point'));
const Markets = memo(function Markets({ v }: { v: Pack }) {
  return (
    <Block t="Markets" s={`${v.wS}, and the past month`}>
      <div className="hp-col hp-mkt" style={{ boxSizing: 'border-box', display: 'grid', gridTemplateColumns: `repeat(${Math.max(2, v.OV.length)},minmax(0,1fr))`, padding: '10px 0', borderRadius: 28, ...card }}>
        {v.OV.map((g: Pack, i: number) => (
          <div key={g.t} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 6, padding: '16px 28px 10px', borderLeft: `1px solid ${i ? T.hair : 'transparent'}` }}>
            <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, paddingBottom: 6 }}>{g.t}<span style={{ fontWeight: 400, color: T.mu }}>{g.s}</span></span>
            {g.R.map((r: Pack) => {
              const k = line(r.sp, 64, 20, 2), rate = r.d.includes('point');
              return (
                <span key={r.n} style={{ display: 'grid', gridTemplateColumns: `minmax(0,1fr) 64px auto ${wide(g) ? 84 : 64}px`, gap: 12, alignItems: 'center', padding: '7px 0', fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap' }}>
                  <span title={`${r.n} ${r.s}`} style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}><span style={{ fontWeight: 600 }}>{r.n}</span> <span style={{ fontSize: 12, color: T.mu }}>{r.s}</span></span>
                  {k ? <svg viewBox="0 0 64 20" preserveAspectRatio="none" role="img" aria-label={`${r.n}, past month ${k.up ? 'up' : 'down'}`} style={{ display: 'block', width: 64, height: 20, overflow: 'visible' }}>
                    <path d={k.tr} style={{ fill: 'none', stroke: T.mu, strokeWidth: 1, strokeDasharray: '3 3' }} vectorEffect="non-scaling-stroke" />
                    <path d={k.sp} style={{ fill: 'none', stroke: T.ink, strokeWidth: 1.5, strokeLinejoin: 'round', strokeLinecap: 'round' }} vectorEffect="non-scaling-stroke" />
                  </svg> : <span />}
                  <span style={{ fontWeight: 600 }}>{r.v}</span>
                  <span style={{ textAlign: 'right', color: rate ? T.mu : r.z > 0 ? T.up : r.z < 0 ? T.dn : T.ink }}>{r.d}</span>
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </Block>
  );
});

const Sectors = memo(function Sectors({ L, k, mo, on }: { L: Pack[]; k: string; mo: Moment; on: string }) {
  const w = k === 'w', mv = (s: Pack): number | null => (w ? s.k : s.d), S = L.filter((s) => mv(s) != null).sort((a, b) => mv(b)! - mv(a)!); if (S.length < 2) return null;
  const up = S.filter((s) => mv(s)! > 0).length, live = mo === 'open', say = `${up} of ${S.length} ${live ? (up === 1 ? 'is up' : 'are up') : `rose ${on}`} · ${S[0].t} ${live ? 'leads' : 'led'}, ${S[S.length - 1].t} ${live ? 'trails' : 'trailed'} · sized by what each company is worth`;
  return (
    <Block t="Sectors" s={say}>
      <div className="hn-hs" style={{ display: 'flex', gap: 14 }}>
        {S.map((s) => (
          <MapCard key={s.t} t={s.t} s={s.w == null ? '' : `${s.w}% of the S&P 500`} mv={mv(s)}>
            <TileMap tick items={s.I.map((q: any[]) => ({ s: q[0], v: q[2], p: q[w ? 4 : 3], tip: `${q[1]} · ${pct1(q[w ? 4 : 3])}` }))} />
          </MapCard>
        ))}
      </div>
    </Block>
  );
});

const Economy = memo(function Economy({ e }: { e: Pack }) {
  return (
    <Block t="The economy" s={`the ${['', 'one', 'two', 'three'][e.B.length]} that changed most, then the other ${['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'][e.S.length] ?? e.S.length}`}>
      <div className="hp-eco" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 12 }}>
        {e.B.map((i: Pack) => {
          const lo = Math.min(...i.p), hi = Math.max(...i.p);
          return (
            <div key={i.n} className="hp-card" style={{ boxSizing: 'border-box', minWidth: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '22px 26px', borderRadius: 28, ...card }}>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' }}>{i.n}</span>
                <span style={{ fontSize: 40, lineHeight: '50px', fontWeight: 600, letterSpacing: '-.03em' }}>{i.v}</span>
                <span style={{ fontSize: 14, lineHeight: '20px', minHeight: 40, color: T.mu, textWrap: 'pretty' }}>{i.s}</span>
              </span>
              <span role="img" aria-label={`The last ${i.p.length} readings, now ${i.v}`} style={{ flex: 'none', display: 'flex', alignItems: 'flex-end', gap: 6, height: 56 }}>
                {i.p.map((h: number, n: number) => <span key={n} style={{ width: 26, height: Math.round(14 + ((h - lo) / (hi - lo || 1)) * 36), borderRadius: 6, background: n === i.p.length - 1 ? T.ink : T.trk }} />)}
              </span>
            </div>
          );
        })}
      </div>
      <div className="hp-eco9" style={{ boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', columnGap: 48, padding: '10px 26px', borderRadius: 28, ...card }}>
        {e.S.map((i: Pack, n: number) => (
          <span key={i.n} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, height: 60, borderTop: `1px solid ${n > 2 ? T.hair : 'transparent'}`, minWidth: 0 }}>
            <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' }}>{i.n}</span>
              <span style={{ fontSize: 13, lineHeight: '18px', color: T.mu, textWrap: 'pretty' }}>{i.s}</span>
            </span>
            <span style={{ flex: 'none', fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em' }}>{i.v}</span>
          </span>
        ))}
      </div>
    </Block>
  );
});

export const World = memo(function World({ d, v, mo }: Omit<Part, 'hide'>) {
  const word = mo === 'pre' && v.pt ? 'pre-market' : mo === 'pre' && !v.today ? d.sd : v.k === 'w' ? 'this week' : v.today ? 'today' : d.sd, on = v.k === 'w' ? 'this week' : v.k === 'p' || !v.today ? `on ${d.sd}` : 'today';
  const t = mo === 'pre' && v.pt ? ['Where things point', 'what pre-market prices imply for the open'] : ['The book against the market', mo === 'open' ? 'today, live' : mo === 'weekend' ? 'this week, and the past month' : `${v.today ? 'today' : `on ${d.sd}`}, and the past month`];
  return (
    <section aria-label="The world" style={{ display: 'flex', flexDirection: 'column', gap: 48, minWidth: 0 }}>
      <Chapter k="1 · " t={{ pre: 'The world overnight', open: 'The market, live', post: 'How the day went', weekend: 'The week, looking back' }[mo]} h={v.w1} p={v.w2} />
      <Block t={t[0]} s={t[1]}>
        <div className="hp-row" style={{ display: 'grid', gridTemplateColumns: `repeat(${v.MKC.length},minmax(0,1fr))`, gap: 12 }}>{v.MKC.map((c: Pack) => <IndexCard key={c.n} c={c} word={word} month={v.mlab} />)}</div>
      </Block>
      <Markets v={v} />
      <Sectors L={d.SEC} k={v.k} mo={mo} on={on} />
      {v.slow && d.ECO && <Economy e={d.ECO} />}
    </section>
  );
});

export const Coming = memo(function Coming({ d, v, mo }: Omit<Part, 'hide'>) {
  const small = { fontSize: 12, lineHeight: '16px', color: T.mu } as const, U = d.UP as Pack[], val = { fontSize: 14, lineHeight: '20px', fontWeight: 600 } as const;
  return (
    <section aria-label="What is coming" style={{ display: 'flex', flexDirection: 'column', gap: 48, minWidth: 0 }}>
      <Chapter k="4 · " t={v.L4} h={v.c1} p={v.c2} />
      {mo === 'weekend' && v.NW && (
        <Block t="Next week, day by day" s="who reports and what comes out">
          <div className="hp-row" style={{ display: 'grid', gridTemplateColumns: `repeat(${v.NW.length},minmax(0,1fr))`, gap: 12 }}>
            {v.NW.map((q: Pack) => (
              <div key={q.dt} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12, padding: '22px 24px', borderRadius: 24, ...card, minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}><span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600 }}>{q.d}</span><span style={small}>{q.dt}</span></span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={small}>Reports</span><span style={{ ...val, textWrap: 'pretty' }}>{q.e}</span></span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingTop: 12, borderTop: `1px solid ${T.hair}` }}><span style={small}>Out</span><span style={{ fontSize: 14, lineHeight: '20px', textWrap: 'pretty' }}>{q.r}</span></span>
              </div>
            ))}
          </div>
        </Block>
      )}
      {U.length > 0 && (
        <Block t="Earnings in your companies" s={U.length === 1 ? 'the only one with a date' : `your next ${['', '', 'two', 'three', 'four'][U.length] ?? U.length}`}>
          <div className="hp-row" style={{ boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 12 }}>
            {U.map((u) => (
              <div key={u.n} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10, padding: '20px 24px', borderRadius: 24, background: T.tile, minWidth: 0 }}>
                <span style={{ fontSize: 12, lineHeight: '16px', color: T.tileMu, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.est ? 'Expected ' : ''}{u.w}</span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em', whiteSpace: 'nowrap' }}>{u.n}</span></span>
                <span style={{ fontSize: 13, lineHeight: '18px', color: T.tileMu }}><span style={{ fontWeight: 600, color: T.ink }}>{u.b}</span> of the book</span>
              </div>
            ))}
          </div>
        </Block>
      )}
      {mo !== 'weekend' && v.OUT?.length > 0 && (
        <Block t="Economy releases" s="what each one means for the book">
          <div style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 6, padding: '24px 26px 14px', borderRadius: 28, ...card }}>
            <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13, lineHeight: '18px', fontWeight: 600, paddingBottom: 8 }}><span>{v.oT}</span><span style={{ fontWeight: 400, color: T.mu }}>times in ET</span></span>
            {v.OUT.map((o: Pack) => (
              <span key={o.t + o.n} className="hp-tab" style={{ display: 'grid', gridTemplateColumns: '92px minmax(0,1.2fr) 64px 64px 64px minmax(0,1.3fr)', gap: 12, alignItems: 'center', padding: '12px 0', borderTop: `1px solid ${T.hair}` }}>
                <span style={{ ...val, whiteSpace: 'nowrap' }}>{o.t}</span>
                <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{o.n}</span><span style={{ ...small, whiteSpace: 'nowrap' }}>{o.s}</span></span>
                {(o.n === 'Markets closed' || o.n === 'Markets close early' ? [] : [['Prior', o.p], ['Forecast', o.f], ['Actual', o.a]] as const).map(([l, x]) => <span key={l} style={{ display: 'flex', flexDirection: 'column' }}><span style={small}>{l}</span><span style={{ ...val, color: l === 'Actual' && (x === 'due' || x === 'not in yet') ? T.mu : T.ink }}>{x}</span></span>)}
                <span style={{ gridColumn: '-2 / -1', fontSize: 13, lineHeight: '18px', color: T.ink2, textWrap: 'pretty' }}>{words(o.w)}</span>
              </span>
            ))}
          </div>
        </Block>
      )}
    </section>
  );
});
