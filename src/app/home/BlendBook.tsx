// The second chapter: his book from above. How it is set, which bets move together, what the world does to it,
// inflation, cheap or expensive, and what is moving by bet.
import { memo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { pct1, words } from '../lib/fmt';
import { st } from '../ui/style';
import { Block, Chapter, circ, cos, dot, Fact, lane, line, panel, sideC, sideL, T, tint, type Pack, type Part } from './BlendParts';

const card = { background: T.card, boxShadow: T.ring } as const;
const Dot = ({ c, s = 7 }: { c: string; s?: number }) => <span aria-hidden="true" style={{ flex: 'none', width: s, height: s, borderRadius: '50%', background: c }} />;

function Setup({ d }: { d: Pack }) {
  return (
    <Block small t="How the book is set right now" s={cos(d.n)}>
      <div className="hp-row" style={{ display: 'grid', gridTemplateColumns: `repeat(${d.SET.length},minmax(0,1fr))`, gap: 12 }}>
        {d.SET.map((c: Pack) => {
          const he = c.id === 'hedge', mu = he ? 'rgb(206,210,222)' : 'rgba(255,255,255,0.74)';
          const B: { f: number; bg: string }[] = (c.BAR ? c.BAR.map((f: number, i: number) => ({ f, bg: dot(i) })) : c.days ? Array.from({ length: c.days[1] }, (_, i) => ({ f: 1, bg: i < c.days[0] ? T.blue : T.trk })) : he ? [{ f: 1, bg: T.blue }] : c.rng ? [{ f: c.rng[0], bg: T.trk }, { f: c.rng[1], bg: T.ink }, { f: c.rng[2], bg: T.hair }] : [{ f: c.bar, bg: T.ink }, { f: 100 - c.bar, bg: T.trk }]).filter((q: { f: number }) => q.f > 0);
          const say = c.BAR ? `Bet weights, biggest ${Math.round(c.BAR[0])} percent` : c.days ? `${c.days[0]} of ${c.days[1]} trading days gone` : he ? 'The hedge is on, with no end date' : c.rng ? `${c.rng[0]} in range, ${c.rng[1]} outside it, ${c.rng[2]} without a view` : `Puts under ${c.bar} percent of the shares`;
          return (
            <div key={c.id} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', borderRadius: 28, overflow: 'hidden', background: he ? 'rgb(37,39,45)' : T.dark, color: he ? T.ink : 'rgb(236,237,240)' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '26px 26px 22px' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap' }}>{he && <Dot c={T.blue} />}{c.st}{c.st2 && <span style={{ fontWeight: 400, color: mu }}>{c.st2}</span>}</span>
                  <span style={{ fontSize: 24, lineHeight: '30px', fontWeight: 600, letterSpacing: '-.02em', textWrap: 'balance', minHeight: 60 }}>{c.nm}</span>
                </div>
                <div role="img" aria-label={say} style={{ display: 'flex', gap: 3, height: 8 }}>{B.map((s, i) => <span key={i} style={{ flex: s.f, minWidth: 2, borderRadius: 4, background: s.bg }} />)}</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(calc(50% - 4px),max-content) minmax(0,1fr)', gap: '14px 12px' }}>{c.F.map((f: Pack) => <Fact key={f.l} l={f.l} v={words(f.v)} s={words(f.s)} mu={mu} />)}</div>
              </div>
              <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', padding: '22px 26px 24px', background: he ? 'rgb(50,54,64)' : 'rgba(0,0,0,0.2)' }}>
                <span style={{ fontSize: 13, lineHeight: '18px', color: mu }}>{c.hL}</span>
                <span style={{ fontSize: 60, lineHeight: '62px', fontWeight: 600, letterSpacing: '-.04em', whiteSpace: 'nowrap' }}>{words(c.h)}</span>
                <span style={{ marginTop: 4, fontSize: 13, lineHeight: '18px', color: mu }}>{c.hS}</span>
                <span style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 4, fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap' }}>
                  {c.R.map((r: Pack) => <span key={r.l} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span style={{ color: mu }}>{r.l}</span><span style={{ fontWeight: 600, color: sideL(r.z) }}>{words(r.v)}</span></span>)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </Block>
  );
}

/** The bets on a ring, tied by how much they moved together. */
const Ring = memo(function Ring({ d }: { d: Pack }) {
  const U = (d.U as Pack[]).filter((u) => u.k !== 'c'), n = U.length, R = 178, P = d.RL.P as [number, number, number][];
  const pt = (i: number) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [380 + Math.cos(a) * R, 260 + Math.sin(a) * R, a]; }, f = (v: number) => v.toFixed(1);
  const tie = ([i, j]: [number, number, number]) => { const a = pt(i), b = pt(j); return `M${f(a[0])} ${f(a[1])}Q${f(380 + (a[0] + b[0] - 760) * 0.12)} ${f(260 + (a[1] + b[1] - 520) * 0.12)} ${f(b[0])} ${f(b[1])}`; }, all = (t: (r: number) => boolean) => P.filter((q) => t(q[2])).map(tie).join('');
  const thin = all((r) => r > 0 && r < 0.28), mid = all((r) => r >= 0.28 && r < 0.5), thick = all((r) => r >= 0.5), neg = all((r) => r < 0);
  return (
    <Block t="Which bets move together" s="thicker means closer">
      <div className="hp-col" style={{ boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.5fr)', gap: 20, alignItems: 'center', padding: '28px 30px', borderRadius: 28, background: T.viz, boxShadow: T.ring, overflow: 'hidden' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22, minWidth: 0 }}>
          {d.RL.G.map((g: Pack) => (
            <span key={g.t} style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 16, borderTop: `1px solid ${T.hair}` }}>
              <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>{g.t}</span>
              {g.R.map((r: Pack) => <span key={r.l} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap' }}><span style={{ color: T.ink2, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.l}</span><span style={{ fontWeight: 600 }}>{r.v}</span></span>)}
            </span>
          ))}
        </div>
        <div className="hn-rl" style={{ position: 'relative', width: '100%' }}>
          <svg viewBox="0 0 760 520" role="img" aria-label="Your bets on a ring, linked by how much they move together" style={{ display: 'block', width: '100%', height: 'auto' }}>
            <path d={circ(380, 260, R)} fill="none" stroke={T.hair} strokeWidth="1" />
            <g className="hn-base">
              {thin && <path d={thin} fill="none" stroke={T.ink} strokeWidth="1" opacity=".22" />}
              {mid && <path d={mid} fill="none" stroke={T.ink} strokeWidth="2" opacity=".4" />}
              {thick && <><path d={thick} fill="none" stroke={T.ink} strokeWidth="3.4" opacity=".7" /><path d={thick} fill="none" stroke={T.page} strokeWidth="1.2" opacity=".9" className="hn-flow" /></>}
              {neg && <path d={neg} fill="none" stroke={T.dnF} strokeWidth="1.6" strokeDasharray="4 6" opacity=".8" />}
            </g>
            {U.map((_, i) => { const k = P.filter((q) => q[0] === i || q[1] === i).map(tie).join(''); return k ? <path key={i} d={k} fill="none" stroke={T.ink} strokeWidth="2.2" className={`hn-k hn-k${i}`} /> : null; })}
            {U.map((u, i) => { const q = pt(i); return <path key={i} d={circ(q[0], q[1], 5 + Math.sqrt(u.w) * 3.4)} fill={dot(i)} />; })}
          </svg>
          {U.map((u, i) => {
            const q = pt(i), c = Math.cos(q[2]), s = Math.sin(q[2]), r = R + 5 + Math.sqrt(u.w) * 3.4 + 14;
            return (
              <span key={i} tabIndex={0} className={`hn-lab hn-lab${i}`} style={{ position: 'absolute', left: `${(((380 + c * r) / 760) * 100).toFixed(2)}%`, top: `${(((260 + s * r) / 520) * 100).toFixed(2)}%`, transform: `translate(${c > 0.3 ? '0' : c < -0.3 ? '-100%' : '-50%'},${Math.abs(c) > 0.3 ? '-50%' : s < 0 ? '-100%' : '0'})`, display: 'flex', flexDirection: 'column', whiteSpace: 'nowrap' }}>
                <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 600 }}>{u.n}</span>
                <span style={{ fontSize: 12, lineHeight: '14px', color: T.mu }}>{u.w.toFixed(1)}% · {cos(u.c)}</span>
              </span>
            );
          })}
        </div>
      </div>
    </Block>
  );
});

function Outside({ L }: { L: Pack[] }) {
  const a = { fontSize: 15, lineHeight: '22px', whiteSpace: 'nowrap' } as const, b = { fontSize: 14, lineHeight: '20px', color: T.mu, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;
  return (
    <Block t="What the world does to your book" s="if each one keeps rising">
      <div className="hp-row hp-wld" style={{ boxSizing: 'border-box', display: 'grid', gridTemplateColumns: `repeat(${L.length},minmax(0,1fr))`, padding: '24px 0', borderRadius: 28, ...card }}>
        {L.map((f, i) => (
          <div key={f.n} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 14, padding: '2px 24px', borderLeft: `1px solid ${i ? T.hair : 'transparent'}`, minWidth: 0 }}>
            <span style={a}><span style={{ fontWeight: 600 }}>{f.n}</span> <span style={{ color: T.mu }}>{f.v}</span></span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span style={b}>{f.bl}</span>
              <span style={{ fontSize: 40, lineHeight: '50px', fontWeight: 600, letterSpacing: '-.03em', color: tint(f.bv) }}>{pct1(f.bv)}</span>
              <span title={f.bs} style={b}>{f.bs}</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 14, borderTop: `1px solid ${T.hair}` }}>
              {f.E.map((e: Pack) => (
                <span key={e.k + e.b} title={`${e.k} ${e.b}: ${e.n}`} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                  <span aria-hidden="true" style={{ flex: 'none', marginTop: 7, width: 6, height: 6, borderRadius: '50%', background: e.z > 0 ? T.upF : e.z < 0 ? T.dnF : T.soft }} />
                  <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}><span style={{ ...a, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.k} {e.b}</span><span style={b}>{e.n}</span></span>
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </Block>
  );
}

const IC: Record<string, string> = { en: 'M13 2L4 14h7l-1 8 9-12h-7z', gas: 'M4 21V5a2 2 0 012-2h6a2 2 0 012 2v16M3 21h12M6 9h6M14 11h2a2 2 0 012 2v4a1.5 1.5 0 003 0V8l-3-3', home: 'M3 11l9-8 9 8M5 10v10h14V10M10 20v-6h4v6', food: 'M7 3v8M5 3v5a2 2 0 004 0V3M7 11v10M17 3c-2 2-3 5-3 8h3zM17 11v10', shirt: 'M8 3l4 3 4-3 5 4-3 4-2-1v11H8V10l-2 1-3-4z', go: 'M2 12l20-8-6 17-4-8z', med: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z', car: 'M3 17v-4l2-5.5A2 2 0 017 6h10a2 2 0 012 1.5L21 13v4H3zM3 13h18M6 17v2M18 17v2' };
const Inflation = memo(function Inflation({ q }: { q: Pack }) {
  const two = (l: string, v: string, s: string) => <span style={{ display: 'flex', flexDirection: 'column' }}><span style={{ fontSize: 13, lineHeight: '18px', opacity: 0.85 }}>{l}</span><span style={{ fontSize: 24, lineHeight: '32px', fontWeight: 700 }}>{v}</span><span style={{ fontSize: 13, lineHeight: '18px', opacity: 0.85 }}>{s}</span></span>;
  const share = (v: number) => (v > 0 && v < 1 ? `${v.toFixed(1)}%` : `${Math.round(v)}%`), cut = { overflow: 'hidden', textOverflow: 'ellipsis' } as const, line2 = 'rgb(198,200,205)';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 32, minWidth: 0, paddingTop: 56 }}>
      <Chapter gap k="" t="The economy: inflation" h={q.h} p={q.p} />
      <div className="hp-col hp-onx" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,2.1fr)', gap: 16, alignItems: 'stretch' }}>
        <div style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 24, padding: 30, borderRadius: 28, background: T.dark, color: 'rgb(236,237,240)' }}>
          <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600, opacity: 0.9 }}>All prices, against a year ago</span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ fontSize: 104, lineHeight: '100px', fontWeight: 700, letterSpacing: '-.05em' }}>{q.v}</span>
            <span style={{ fontSize: 15, lineHeight: '22px', opacity: 0.9 }}>{/not published/.test(q.vs) ? String(q.vs).split(' · ').map((w, i) => <span key={w} style={{ display: i ? 'inline-block' : 'block', whiteSpace: 'pre' }}>{i > 1 ? ' · ' : ''}{w}</span>) : q.vs}</span>
          </div>
          <div style={{ display: 'flex', gap: 28, paddingTop: 18, borderTop: '1px solid rgba(255,255,255,0.25)' }}>{two('Without food and energy', q.core, q.coreS)}{two('On the month', q.mm, q.mmS)}</div>
        </div>
        <div className="hp-two" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 12 }}>
          {q.I.map((c: Pack) => {
            const k = line(c.p, 200, 44, 4), down = c.v < 0;
            return (
              <div key={c.n} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 18, padding: 20, borderRadius: 24, ...card, minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ flex: 'none', width: 40, height: 40, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.08)', color: line2 }}><svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block' }}><path d={IC[c.ic]} /></svg></span>
                  <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{c.n}</span>
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <span style={{ fontSize: 32, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.03em', color: down ? T.mu : T.ink }}>{pct1(c.v)}</span>
                  {k && <svg viewBox="0 0 200 44" preserveAspectRatio="none" role="img" aria-label={`${c.n} over the past year${c.was == null ? '' : `, from ${pct1(c.was)}`} to ${pct1(c.v)}`} style={{ display: 'block', width: '100%', height: 44, overflow: 'visible' }}>
                    <path d={k.tr} style={{ fill: 'none', stroke: T.mu, strokeWidth: 1.5, strokeDasharray: '4 4' }} vectorEffect="non-scaling-stroke" />
                    <path d={k.sp} style={{ fill: 'none', stroke: down ? T.mu : line2, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' }} vectorEffect="non-scaling-stroke" />
                  </svg>}
                  <span style={{ display: 'flex', flexDirection: 'column', fontSize: 12, lineHeight: '16px', color: T.mu, whiteSpace: 'nowrap', minWidth: 0 }}><span style={cut}>{c.was == null ? '' : `a year ago ${pct1(c.was)}`}</span><span style={{ minHeight: 16, ...cut }}>{c.sub}</span></span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {q.sd?.length > 0 && <Block t="Which of your companies feel it" s="if prices stay this hot · the biggest companies on each side">
        <div className="hp-col" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 16 }}>
          {q.sd.map((s: Pack) => (
            <div key={s.l} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', borderRadius: 28, ...card, overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, padding: '24px 26px 20px' }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{s.l}</span><span style={{ fontSize: 13, lineHeight: '18px', color: T.mu }}>{s.s}</span></span>
                <span style={{ fontSize: 40, lineHeight: '46px', fontWeight: 700, letterSpacing: '-.035em', color: s.v ? sideC(s.z) : T.ink }}>{share(s.v)}</span>
              </div>
              {s.R.map((r: Pack) => (
                <div key={r.n} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '12px 26px', borderTop: `1px solid ${T.hair}` }}>
                  <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{r.n}</span><span style={{ fontSize: 13, lineHeight: '18px', color: T.mu, whiteSpace: 'nowrap', ...cut }}>{r.w}</span></span>
                  <span style={{ flex: 'none', padding: '4px 10px', borderRadius: 999, background: T.trk, fontSize: 12, lineHeight: '16px', color: T.ink2, whiteSpace: 'nowrap' }}>{r.t}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </Block>}
    </div>
  );
});

/** A short list under a number: a dot, a title, and rows of a name and a value. */
export function Short({ g, top }: { g: Pack; top?: boolean }) {
  return (
    <span style={{ display: 'flex', flexDirection: 'column', gap: 5, ...(top ? {} : { paddingTop: 14, borderTop: `1px solid ${T.hair}` }) }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 14, lineHeight: '20px', fontWeight: 600 }}><span><span aria-hidden="true" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: 8, width: 7, height: 7, borderRadius: '50%', background: g.z ? T.dnF : T.ink }} />{g.t}</span><span>{g.n}</span></span>
      {g.R.map((r: Pack) => <span key={r.l} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 13, lineHeight: '18px', whiteSpace: 'nowrap' }}><span style={{ color: T.ink2, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.l}</span><span style={{ fontWeight: 600 }}>{r.v}</span></span>)}
    </span>
  );
}

const Worth = memo(function Worth({ d }: { d: Pack }) {
  const nav = useNavigate(), q = d.VA, U = d.U as Pack[], P = q.P as [number, number, number, number, number | null][], vx = (g: number) => 70 + (g / 70) * 720, vy = (e: number) => 410 - ((e - 6) / 48) * 380, pc = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`;
  const path = (u: number, over: boolean) => P.filter((p) => p[3] === u && ((p[4] ?? 0) < 0) === over).map((p) => circ(vx(p[0]), vy(p[1]), 2.6 + Math.sqrt(p[2]) * 2.2)).join(''), qd = (g: boolean, e: boolean) => cos(P.filter((p) => p[0] >= 20 === g && p[1] >= 22 === e).length);
  const L: [string, string, string, string, string, boolean?][] = [[pc(82, 820), pc(44, 440), 'none', 'Expensive, slow', qd(false, true)], [pc(778, 820), pc(44, 440), 'translateX(-100%)', 'Expensive, growing', qd(true, true)], [pc(vx(20) - 10, 820), pc(398, 440), 'translate(-100%,-100%)', 'Cheap, slow', qd(false, false)], [pc(778, 820), pc(396, 440), 'translate(-100%,-100%)', 'Cheap, growing', qd(true, false)], [pc(430, 820), '100%', 'translate(-50%,-100%)', 'expected earnings growth, 0% or less to 70% or more', '', true], ['0%', pc(30, 440), 'none', 'P/E 54+', '', true], ['0%', pc(410, 440), 'translateY(-100%)', 'P/E 6', '', true]];
  const [fa, fb] = lane(q.D, 200, 180, 52, 7, 2.8), inP = new Set(P.map((p) => p[3]));
  return (
    <Block t="Cheap or expensive" s={q.of ? 'red is above its fair value' : ''}>
      <div className="hp-col hn-ma" style={{ boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'minmax(0,1.9fr) minmax(0,1fr)', gap: 32, padding: '28px 30px 24px', borderRadius: 28, background: T.viz, boxShadow: T.ring, overflow: 'hidden' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <div className="hp-plt" style={{ position: 'relative', width: '100%' }}>
            <svg viewBox="0 0 820 440" role="img" aria-label="Each position by expected growth and price to earnings" style={{ display: 'block', width: '100%', height: 'auto' }}>
              <path d="M70 30H790V410H70Z" fill="none" stroke={T.hair} strokeWidth="1" />
              <path d={`M${vx(20).toFixed(1)} 30V410M70 ${vy(22).toFixed(1)}H790`} fill="none" stroke={T.hair2} strokeWidth="1" strokeDasharray="3 5" />
              <g className="hn-wipe">{U.map((_, i) => inP.has(i) && <g key={i} className={`hn-b hn-m${i}`}><path d={path(i, false) || 'M0 0'} fill={T.ink} opacity=".86" /><path d={path(i, true) || 'M0 0'} fill={T.dnF} /></g>)}</g>
            </svg>
            {L.map(([x, y, tf, a, b, quiet]) => <span key={a} style={{ position: 'absolute', left: x, top: y, transform: tf, display: 'flex', flexDirection: 'column', whiteSpace: 'nowrap', pointerEvents: 'none' }}><span style={{ fontSize: quiet ? 12 : 13, lineHeight: '16px', fontWeight: quiet ? 400 : 600, color: quiet ? T.mu : T.ink }}>{a}</span><span style={{ fontSize: 12, lineHeight: '14px', color: T.mu }}>{b}</span></span>)}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 16px', paddingTop: 14, borderTop: `1px solid ${T.hair}` }}>
            <span style={{ fontSize: 12, lineHeight: '18px', color: T.mu }}>Point at a bet:</span>
            {U.map((u, i) => inP.has(i) && <span key={i} tabIndex={0} className={`hn-lab hn-lab${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap' }}><Dot c={dot(i, u.k)} />{u.n}</span>)}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 13, lineHeight: '18px', color: T.mu }}>Priced under their fair value</span>
            <span style={{ fontSize: 60, lineHeight: '62px', fontWeight: 600, letterSpacing: '-.04em' }}>{q.of ? <>{q.n}<span style={{ fontSize: 22, letterSpacing: '-.01em', color: T.mu }}> of {q.of}</span></> : 'Not set'}</span>
            <span style={{ fontSize: 14, lineHeight: '20px', color: T.ink2, textWrap: 'pretty' }}>{q.say}</span>
            {!q.of && <button type="button" onClick={() => nav('/sundial/views')} className={st('hover', 'color:#E4E5E8')} style={{ all: 'unset', cursor: 'pointer', alignSelf: 'flex-start', paddingTop: 6, fontSize: 13, lineHeight: '20px', fontWeight: 600, color: T.ink2 }}>My views ›</button>}
          </span>
          {q.D.length > 0 && <><div style={{ position: 'relative', width: '100%' }}>
            <svg viewBox="0 0 400 96" role="img" aria-label="Every position from over fair value on the left to under fair value on the right" style={{ display: 'block', width: '100%', height: 'auto' }}>
              <path d="M10 52H390" fill="none" stroke={T.hair} strokeWidth="1" /><path d="M200 8V92" fill="none" stroke={T.hair2} strokeWidth="1" strokeDasharray="3 5" />
              <path d={fa || 'M0 0'} fill={T.ink} opacity=".86" /><path d={fb || 'M0 0'} fill={T.dnF} />
            </svg>
          </div>
          <span style={{ marginTop: -8, display: 'flex', justifyContent: 'space-between', fontSize: 12, lineHeight: '16px', color: T.mu }}><span>40% over</span><span>at fair value</span><span>40% under</span></span></>}
          {q.L.map((g: Pack) => <Short key={g.t} g={g} />)}
        </div>
      </div>
      {q.AN.length > 0 && <div style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 14, padding: '22px 30px', borderRadius: 28, ...card }}>
        <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>Are analysts raising or cutting?<span style={{ fontWeight: 400, color: T.mu }}> / earnings forecasts over the last 90 days, by bet · white raised, red cut</span></span>
        <div className="hp-col" style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: '10px 48px' }}>
          {q.AN.map((a: Pack) => { const t = `${a.r} raised · ${a.c} cut`; return (
            <span key={a.u} className="hp-ana" style={{ display: 'grid', gridTemplateColumns: '170px minmax(0,1fr) 150px', gap: 14, alignItems: 'center', fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, minWidth: 0 }}><Dot c={dot(a.u)} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{U[a.u].n}</span></span>
              <span role="img" aria-label={t} style={{ display: 'flex', gap: 2, height: 8 }}>{([[a.r, T.ink], [a.f, T.trk], [a.c, T.dnF]] as const).map(([f, c]) => f > 0 && <span key={c} style={{ flex: f, borderRadius: 4, background: c }} />)}</span>
              <span style={{ textAlign: 'right', color: T.ink2 }}>{t}</span>
            </span>
          ); })}
        </div>
      </div>}
    </Block>
  );
});

const GRID = 'minmax(0,1fr) 52px 132px 60px 64px';
function Bets({ v, day, per }: { v: Pack; day: string; per: string }) {
  const [pick, setPick] = useState<string | null>(null), L = v.BT as Pack[], b = L.find((q) => q.nm === pick) ?? L[0], p = panel(b.u);
  const heatA = `${cos(b.n)}, one square each: ${b.up} up, ${b.dn} down${b.n - b.up - b.dn ? `, ${b.n - b.up - b.dn} flat` : ''}`, sm = { fontSize: 12, lineHeight: '16px', color: p.mu } as const, cut = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } as const;
  const sq = (k: number) => (k < b.up ? (k < Math.ceil(b.up / 3) ? T.upF : T.up2) : k < b.n - b.dn ? T.trk : k >= b.n - Math.max(1, Math.floor(b.dn / 3)) ? T.dnF : T.dn2), add = (q: Pack) => { const a = (q.mv * q.w) / 100; return Math.abs(a) < 0.005 ? '0.00%' : `${a < 0 ? '−' : '+'}${Math.abs(a).toFixed(2)}%`; };
  return (
    <Block small t="What is moving, by bet" s={`${per} · pick a bet to see inside it`}>
      <div className="hp-col hp-one" style={{ boxSizing: 'border-box', display: 'grid', gridTemplateColumns: 'minmax(0,1.12fr) minmax(0,1fr)', gap: 28, padding: '28px 28px 28px 20px', borderRadius: 28, ...card }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <div className="hp-bet" style={{ display: 'grid', gridTemplateColumns: GRID, gap: 14, alignItems: 'center', padding: '0 12px 8px', fontSize: 12, lineHeight: '16px', color: T.mu, whiteSpace: 'nowrap' }}><span>Bet</span><span style={{ textAlign: 'right' }}>Of book</span><span style={{ textAlign: 'center' }}>{day}</span><span style={{ textAlign: 'right' }}>Move</span><span style={{ textAlign: 'right' }}>Adds</span></div>
          {L.map((q) => {
            const w = q.mv == null ? 0 : Math.min(50, (Math.abs(q.mv) / 5.6) * 50), on = q === b;
            return (
              <button key={q.nm} type="button" aria-pressed={on} onClick={() => setPick(q.nm)} className="hp-bet" style={{ all: 'unset', cursor: 'pointer', boxSizing: 'border-box', display: 'grid', gridTemplateColumns: GRID, gap: 14, alignItems: 'center', padding: '9px 12px', borderRadius: 14, background: on ? p.bg : 'transparent', transition: 'background .18s ease' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}><Dot c={dot(q.u)} /><span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{q.nm}</span><span title={q.sec ? `${cos(q.n)} · ${q.sec}` : undefined} style={{ fontSize: 12, lineHeight: '16px', color: on ? p.mu : T.mu, whiteSpace: 'normal' }}>{cos(q.n)}{q.sec ? ` · ${q.sec}` : ''}</span></span></span>
                <span style={{ textAlign: 'right', fontSize: 14, lineHeight: '20px', fontWeight: 600 }}>{q.w.toFixed(1)}%</span>
                <span aria-hidden="true" style={{ position: 'relative', height: 14 }}><span style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, background: T.hair2 }} /><span style={{ position: 'absolute', top: 2, bottom: 2, left: `${q.mv < 0 ? 50 - w : 50}%`, width: `${w}%`, borderRadius: 3, background: q.mv < 0 ? 'rgb(190,153,155)' : 'rgb(151,167,157)' }} /></span>
                <span style={{ textAlign: 'right', fontSize: 14, lineHeight: '20px', fontWeight: 600, color: on && q.mv ? sideL(Math.sign(+q.mv.toFixed(1))) : tint(q.mv) }}>{pct1(q.mv)}</span>
                <span style={{ textAlign: 'right', fontSize: 13, lineHeight: '20px', color: T.ink2 }}>{q.mv == null ? '' : add(q)}</span>
              </button>
            );
          })}
        </div>
        <div className="hn-in" aria-live="polite" style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 20, padding: '26px 28px', borderRadius: 22, background: p.bg, minWidth: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '18px', fontWeight: 600 }}><Dot c={dot(b.u)} />{b.st}<span style={{ fontWeight: 400, color: p.mu }}> / {b.w.toFixed(1)}% of the book · {cos(b.n)}</span></span>
            <span style={{ fontSize: 24, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em' }}>{b.nm}</span>
            {b.say && <span style={{ fontSize: 14, lineHeight: '20px', color: p.mu, textWrap: 'pretty' }}>{words(b.say)}</span>}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span role="img" aria-label={heatA} style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{Array.from({ length: b.n }, (_, k) => <span key={k} style={{ width: 22, height: 22, borderRadius: 6, background: sq(k) }} />)}</span>
            <span style={sm}>{heatA}</span>
          </div>
          <div className="hp-two" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: '16px 12px' }}>{b.F.map((f: Pack) => <Fact key={f.l} l={f.l} v={words(f.v)} s={f.s} mu={p.mu} c={sideL(f.z)} />)}</div>
          {b.D.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>What drives it</span>
            <div className="hp-two" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 8 }}>
              {b.D.map((q: Pack) => (
                <span key={q.l} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 2, padding: '12px 14px', borderRadius: 14, background: p.bg2, minWidth: 0 }}>
                  <span style={{ ...sm, ...cut }}>{q.l}</span>
                  <span style={{ fontSize: 15, lineHeight: '22px', fontWeight: 600 }}>{q.v} <span style={{ fontSize: 12, fontWeight: 400, whiteSpace: 'nowrap', color: q.d.includes('point') ? p.mu : sideL(q.z) }}>{q.d}</span></span>
                  <span style={{ ...sm, ...cut }}>{q.n}</span>
                </span>
              ))}
            </div>
          </div>}
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 4, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.1)', fontSize: 14, lineHeight: '20px', whiteSpace: 'nowrap' }}>
            {([['Up most', b.hi, sideL(1)], ['Down most', b.lo, sideL(-1)]] as const).map(([l, x, c]) => <span key={l} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span style={{ color: p.mu }}>{l}</span><span><span style={{ fontWeight: 600 }}>{x ? x[0] : 'None'}</span>{x && <span style={{ color: c }}> {pct1(x[1])}</span>}</span></span>)}
          </div>
        </div>
      </div>
    </Block>
  );
}

export const Book = memo(function Book({ d, v, mo, hide: _ }: Part) {
  const day = v.k === 'd' && !v.today ? d.sd : v.day;
  return (
    <section aria-label="Your book, from above" style={{ display: 'flex', flexDirection: 'column', gap: 48, minWidth: 0 }}>
      <Chapter k="2 · " t={{ pre: 'Your book, from above', open: 'Your book, right now', post: 'Your book today', weekend: 'Your book this week' }[mo]} h={v.b1} p={words(v.b2)} />
      <Setup d={d} />
      {v.slow && d.RL && d.RL.G.length > 0 && <Ring d={d} />}
      {mo !== 'open' && v.FX?.length > 0 && <Outside L={v.FX} />}
      {d.INF && <Inflation q={d.INF} />}
      {v.slow && d.VA && <Worth d={d} />}
      {v.BT.length > 0 && <Bets v={v} day={day} per={v.k === 'p' ? 'moves are pre-market' : v.k === 'w' ? 'moves are this week' : v.today ? 'moves are today' : `moves are from ${d.sd}`} />}
    </section>
  );
});
