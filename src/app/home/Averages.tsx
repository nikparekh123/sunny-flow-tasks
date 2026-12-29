// Above or below its averages (design: Averages, 28 December). First what crossed and what is close, each average in its own
// column. Behind "See all": every company once, from strong to weak, with four small bars. It works the same with 22 or 100.
import { memo, useEffect, useRef, useState } from 'react';
import { useCss } from '../ui/style';
import type { Pack } from './BlendParts';

const CSS = `.avg button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.app .avg button:focus-visible{outline:2px solid #E4E5E8;outline-offset:2px;border-radius:8px}.avg-r{transition:background .15s}.avg .avg-r:hover{background:rgba(255,255,255,.05)!important}.avg .avg-m{transition:left .9s cubic-bezier(.3,.8,.25,1),top .9s cubic-bezier(.3,.8,.25,1),opacity .5s ease}@media (prefers-reduced-motion:reduce){.avg .avg-m{transition:none}}
@media (max-width:1240px){.avg-c{grid-template-columns:repeat(2,minmax(0,1fr))!important;row-gap:32px}.avg-c>div:nth-child(odd){padding-left:0!important;border-left:0!important}.avg-c>div:nth-child(even){padding-right:0!important}.avg-k{display:none}}`;
const AV = ['20\u2011day', '50\u2011day', '100\u2011day', '200\u2011day'], MU = '#8B8E95', I2 = '#AEB1B8', HAIR = '1px solid rgba(255,255,255,.08)', W = ['', 'one', 'two', 'three', 'all four'];
const LV: [number, string][] = [[4, 'above all'], [3, 'above three'], [2, 'above two'], [1, 'above one'], [0, 'below all']];
interface R { k: string; n: string; a: (number | null)[]; y: (number | null)[]; i: number }
/** 1 = it closed below and is above now, -1 = the other way. */
const cr = (r: R, i: number) => (r.a[i] == null || r.y[i] == null || r.a[i]! >= 0 === r.y[i]! >= 0 ? 0 : r.a[i]! >= 0 ? 1 : -1), ups = (r: R) => AV.filter((_, i) => cr(r, i) > 0).length, dns = (r: R) => AV.filter((_, i) => cr(r, i) < 0).length;
const num = (v: number | null) => (v == null ? 'too new' : `${v < 0 ? '\u2212' : '+'}${Math.abs(v) < 0.95 ? Math.abs(v).toFixed(1) : Math.round(Math.abs(v))}%`);
/** 4 = above all it has, else above how many of the four. */
const lv = (r: R, f: 'a' | 'y') => { const h = r[f].filter((v) => v != null) as number[], u = h.filter((v) => v >= 0).length; return h.length && u === h.length ? 4 : Math.min(u, 3); };
const Mark = ({ c }: { c: number }) => <svg aria-hidden="true" width="9" height="8" viewBox="0 0 9 8" style={{ flex: 'none' }}><path d={c > 0 ? 'M4.5 0 9 8H0z' : 'M0 0H9L4.5 8z'} fill={c > 0 ? '#00ECA0' : '#FF3D52'} /></svg>;

export default memo(function Averages({ rc }: { rc: Pack }) {
  useCss('avg', CSS);
  const [list, setList] = useState(false), [pick, setPick] = useState<string | null>(null), [more, setMore] = useState<Record<number, boolean>>({}), [was, setWas] = useState(false), t = useRef<ReturnType<typeof setTimeout>>(), box = useRef<HTMLDivElement>(null);
  useEffect(() => () => clearTimeout(t.current), []);
  const D: R[] = (rc.P as Pack[]).map((p, i) => ({ k: p.t, n: p.n, a: p.a, y: p.y, i })), on = String(rc.on), today = on === 'today', day = on.replace(/^on /, '');
  // the headline: one company crossing several, then the longest average that was crossed, then the count
  const X: { r: R; i: number; c: number }[] = []; [3, 2, 1, 0].forEach((i) => D.forEach((r) => { const c = cr(r, i); if (c) X.push({ r, i, c }); }));
  const top = [...D].sort((a, b) => Math.max(ups(b), dns(b)) - Math.max(ups(a), dns(a)) || a.i - b.i)[0], m = top ? Math.max(ups(top), dns(top)) : 0, all = D.filter((r) => lv(r, 'a') === 4).length;
  const say = !D.length ? '' : m > 1 ? `${top.n}${ups(top) >= dns(top) ? ' crossed above ' : ' fell below '}${m === 4 ? 'all four averages ' : `${W[m]} of its four averages `}${on}.` : X.length ? `${X[0].r.n}${X[0].c > 0 ? ' rose above its ' : ' fell below its '}${AV[X[0].i]} average ${on}.` : `${all} of your ${D.length} companies ${all === 1 ? 'is' : 'are'} above all ${all === 1 ? 'its' : 'their'} averages.`;
  const h = D.find((r) => r.k === pick) ?? (m > 1 ? top : X.length ? X[0].r : D[0]), open = (k: string) => { setPick(k); setList(true); };
  const flip = () => { clearTimeout(t.current); setWas(false); setList(!list); }, play = () => { clearTimeout(t.current); setWas(true); t.current = setTimeout(() => setWas(false), 1500); };
  const C = AV.map((a, i) => {
    const L = D.filter((r) => r.a[i] != null), up = L.filter((r) => r.a[i]! >= 0).length, U0 = X.filter((x) => x.i === i).sort((p, q) => q.c - p.c || p.r.i - q.r.i), Uu = U0.filter((x) => x.c > 0), Ud = U0.filter((x) => x.c < 0), nu = Math.max(4 - Ud.length, Math.min(Uu.length, 2)), nd = 4 - Math.min(nu, Uu.length);
    const U = U0.length > 5 ? [...Uu.slice(0, nu), ...Ud.slice(0, nd), ...Uu.slice(nu), ...Ud.slice(nd)] : U0, N = L.filter((r) => r.a[i]! < 0 && r.a[i]! >= -1 && !cr(r, i)).sort((p, q) => q.a[i]! - p.a[i]!), uc = U.length > 5 ? 4 : 5, nc = N.length > 3 ? 2 : 3;
    return { a, i, up, of: L.length, U: U.slice(0, uc), ue: U.length > uc ? `and ${U.length - uc} more` : U.length ? '' : 'None', N: N.slice(0, nc), ne: N.length > nc ? `and ${N.length - nc} more` : N.length ? '' : 'None', q: N.length, x: U0.length };
  });
  const xH = 4 + Math.max(1, Math.min(5, Math.max(...C.map((c) => c.x)))) * 34, nH = 4 + Math.max(1, Math.min(3, Math.max(...C.map((c) => c.q)))) * 34;
  // every name once, from strong to weak. While it plays, where they stood at the close before
  const f = was ? 'y' : 'a', sum = (r: R) => r[f].reduce<number>((q, v) => q + (v ?? 0), 0), cn = (r: R) => ups(r) + dns(r), left = (i: number) => `calc((100% - 80px) / 5 * ${i} + ${i * 20}px)`, P: { r: R; g: number; j: number; cut: number }[] = []; let rows = 0;
  const G = LV.map(([n, l], g) => { const L = D.filter((r) => lv(r, f) === n).sort((a, b) => (was ? 0 : cn(b) - cn(a)) || sum(b) - sum(a)), long = L.length > 11, cut = long && !more[g] ? 10 : L.length; rows = Math.max(rows, cut + (long ? 1 : 0)); L.forEach((r, j) => P.push({ r, g, j, cut })); return { l, g, n: L.length, cut, long }; });
  P.sort((a, b) => a.r.i - b.r.i);
  const head = { fontSize: 13, lineHeight: '18px', color: MU }, none = { display: 'block', paddingLeft: 18, fontSize: 14, lineHeight: '30px', color: MU }, row = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', height: 34, fontSize: 16, lineHeight: '22px', gap: 10 } as const;
  return (
    <div ref={box} className="avg" data-no-motion style={{ color: '#E4E5E8' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, minHeight: 34 }}>
        <span style={{ fontSize: 24, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em', fontVariantNumeric: 'normal' }}>{say}</span>
        <span style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 20 }}>
          {list && <button type="button" onClick={play} style={{ display: 'inline-flex', alignItems: 'center', gap: 7, height: 32, padding: '0 14px', borderRadius: 999, background: '#25262A', fontSize: 13, lineHeight: '32px', fontWeight: 600 }}><svg aria-hidden="true" width="9" height="10" viewBox="0 0 9 10" style={{ display: 'block' }}><path d="M0 0L9 5L0 10Z" fill="currentColor" /></svg>Play {today ? 'today' : day}’s moves</button>}
          <button type="button" onClick={flip} aria-expanded={list} style={{ height: 32, fontSize: 15, lineHeight: '32px', color: I2 }}>{list ? '\u2039 Back' : `See all ${D.length} \u203a`}</button>
        </span>
      </div>
      {!list && <div className="avg-c" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', marginTop: 24 }}>
        {C.map((c) => (
          <div key={c.a} style={{ display: 'flex', flexDirection: 'column', minWidth: 0, padding: `0 ${c.i < 3 ? 28 : 0}px 0 ${c.i ? 28 : 0}px`, borderLeft: c.i ? HAIR : 0 }}>
            <span style={{ fontSize: 15, lineHeight: '20px', color: MU }}>{c.a}</span>
            <span style={{ marginTop: 4, fontSize: 32, lineHeight: '38px', fontWeight: 600, letterSpacing: '-.02em' }}>{c.up}<span style={{ marginLeft: 7, fontSize: 15, fontWeight: 400, letterSpacing: 0, color: MU }}>of {c.of} above</span></span>
            <span aria-hidden="true" style={{ display: 'block', height: 4, marginTop: 12, borderRadius: 2, background: 'rgba(255,255,255,.1)' }}><span style={{ display: 'block', width: `${((c.up / (c.of || 1)) * 100).toFixed(1)}%`, height: 4, borderRadius: 2, background: '#E4E5E8' }} /></span>
            <span style={{ ...head, marginTop: 22 }}>Crossed {on}</span>
            <div style={{ minHeight: xH, paddingTop: 4 }}>
              {c.U.map((x) => <button key={x.r.k} type="button" onClick={() => open(x.r.k)} aria-label={`${x.r.n}, crossed ${x.c > 0 ? 'above' : 'below'}, ${num(x.r.a[c.i])}`} style={row}><span style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 500 }}><Mark c={x.c} />{x.r.n}</span><span style={{ color: I2 }}>{num(x.r.a[c.i])}</span></button>)}
              {c.ue && <span style={none}>{c.ue}</span>}
            </div>
            <span style={{ ...head, marginTop: 12 }}>Just below, within 1%</span>
            <div style={{ minHeight: nH, paddingTop: 4 }}>
              {c.N.map((r) => <button key={r.k} type="button" onClick={() => open(r.k)} style={row}><span style={{ paddingLeft: 18, color: '#C6C8CD' }}>{r.n}</span><span style={{ color: I2 }}>{num(r.a[c.i])}</span></button>)}
              {c.ne && <span style={none}>{c.ne}</span>}
            </div>
          </div>
        ))}
      </div>}
      {list && <div style={{ marginTop: 24 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: '0 20px' }}>{G.map((g) => <div key={g.l} style={{ display: 'flex', alignItems: 'baseline', gap: 8, padding: '0 10px 12px', borderBottom: HAIR }}><span style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600 }}>{g.n}</span><span style={{ fontSize: 14, lineHeight: '20px', color: MU }}>{g.l}</span></div>)}</div>
        <div style={{ position: 'relative', height: rows * 32, marginTop: 8 }}>
          {P.map(({ r, g, j, cut }) => { const me = r.k === h?.k, see = j < cut; return (
            <button key={r.k} type="button" className="avg-m avg-r" tabIndex={see ? 0 : -1} aria-hidden={!see || undefined} aria-label={`${r.n}, ${LV[g][1]}${me ? ', shown below' : ''}`} onMouseEnter={() => setPick(r.k)} onClick={() => setPick(r.k)}
              style={{ position: 'absolute', left: left(g), top: Math.min(j, cut) * 32, width: 'calc((100% - 80px) / 5)', opacity: see ? 1 : 0, pointerEvents: see ? 'auto' : 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, height: 32, padding: '0 10px', borderRadius: 10, background: me ? 'rgba(255,255,255,.07)' : 'transparent' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: me ? 600 : 400, color: me ? '#F2F3F5' : '#C6C8CD', whiteSpace: 'nowrap' }}><span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.n}</span>{!was && ups(r) > 0 && <Mark c={1} />}{!was && dns(r) > 0 && <Mark c={-1} />}</span>
              <span aria-hidden="true" style={{ flex: 'none', display: 'flex', gap: 3 }}>{r[f].map((v, i) => <span key={i} style={{ width: 5, height: 14, borderRadius: 2, background: v == null ? 'transparent' : v >= 0 ? '#E4E5E8' : 'rgba(255,255,255,.14)' }} />)}</span>
            </button>
          ); })}
          {G.map((g) => g.long && <button key={g.l} type="button" onClick={() => setMore({ ...more, [g.g]: !more[g.g] })} style={{ position: 'absolute', left: left(g.g), top: g.cut * 32, height: 32, padding: '0 10px', fontSize: 14, lineHeight: '32px', color: MU }}>{more[g.g] ? 'Show less' : `and ${g.n - 10} more`}</button>)}
        </div>
        <div aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: 28, marginTop: 16, paddingTop: 18, borderTop: HAIR, fontSize: 15, lineHeight: '22px' }}>
          <span style={{ fontWeight: 600, minWidth: 130 }}>{h?.n}</span>
          {h?.a.map((v, i) => <span key={i} style={{ whiteSpace: 'nowrap' }}><span style={{ color: MU, fontVariantNumeric: 'normal' }}>{AV[i]}</span> <span style={{ fontWeight: 500, color: v == null ? MU : v >= 0 ? '#8CB29B' : '#D0868A' }}>{num(v)}</span></span>)}
          <span className="avg-k" style={{ marginLeft: 'auto', fontSize: 13, color: MU, fontVariantNumeric: 'normal' }}>The four small bars are the 20, 50, 100 and 200‑day average. Bright means above.</span>
        </div>
      </div>}
    </div>
  );
});
