// Performance: one layout for the whole book, the shares, the calls sold, the puts and the hedge. The chart always shows
// all parts; a tile only fades the others back. One company or one sector narrows everything except the hedge.
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { usePage } from '../lib/data';
import { MINUS, num, pct, price, strike, usd, words } from '../lib/fmt';
import { ACCT_NAME, useApp } from '../lib/state';
import { useCss } from '../ui/style';
import { C } from '../ui/tokens';

const T = { card: '#1A1B1E', pop: 'rgb(33,34,38)', ink: C.ink, ink2: C.ink2, mu: C.mute, hair: 'rgba(255,255,255,0.09)', hair2: 'rgba(255,255,255,0.2)', trk: 'rgba(255,255,255,0.06)', c2: 'rgb(141,144,151)', c3: 'rgb(79,81,87)', grn: 'rgb(140,178,155)', red: 'rgb(208,134,138)', blue: 'rgb(118,131,165)', blueL: 'rgb(154,165,193)', blueT: 'rgb(186,193,212)', blueBg: 'rgba(118,131,165,0.16)', selBg: 'rgb(228,229,232)', selC: 'rgb(16,17,19)' };
const CSS = `
.pf .pf-u{all:unset;-webkit-tap-highlight-color:transparent}
.pf .pf-btn{cursor:pointer;user-select:none;-webkit-user-select:none}
.pf .pf-tab{cursor:pointer;transition:background .2s ease,border-color .2s ease,scale .2s ease;border:1px solid ${T.hair}}
.pf .pf-tab:hover{border-color:${T.mu}}
.pf .pf-tab[aria-pressed=true]{border-color:${T.ink};background:${T.trk}}
.pf .pf-col{transition:background .15s ease}
.pf .pf-col:hover{background:${T.trk}}
.pf .pf-row{cursor:pointer;transition:background .15s ease}
.pf .pf-row:hover,.pf .pf-row[data-on=true],.pf .pf-menu .pf-row:focus-visible{background:${T.trk}}
.pf .pf-row:active{scale:none}
.pf .pf-list .pf-row:focus-visible{outline-offset:-3px}
@keyframes pfWipe{from{clip-path:inset(-20px 100% -20px 0)}to{clip-path:inset(-20px -20px -20px 0)}}
.pf-wipe{animation:pfWipe 1.1s .25s cubic-bezier(.3,.7,.2,1) both}
@keyframes pfRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.pf-rise{animation:pfRise .45s cubic-bezier(.3,.7,.2,1) both}
@keyframes pfIn{from{opacity:0;transform:translateY(-4px)}to{opacity:1;transform:none}}
.pf-menu{animation:pfIn .16s ease both;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.2) transparent}
@media (prefers-reduced-motion:reduce){.pf-wipe,.pf-rise,.pf-menu{animation:none}}`;

type N3 = [number, number, number];
interface Co { t: string; n: string; s: number; w: number | null; sh: number; av?: number | null; px: number | null; put: number | null; call: [number, string] | null }
type CRow = [number, number | null, number[], number[], number[], N3];
interface Run { a: number; e: number; on: boolean; d: string; qq: number | null }
interface Period { k: string; t: string; title: string; cap: string; cnt: string; lab: string[]; base: number | null; tot: { sh: number[]; ca: number[]; pu: number[]; he: number[] }; c: CRow[]; rh: number; sl: string; sn: string; apart: string | null; H: { st: number[]; he: number[]; runs: Run[]; from: string; to: string } }
interface Data { co: Co[]; secs: string[]; P: Period[] }
type Key = 'sh' | 'ca' | 'pu' | 'he';

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const addUp = (a: number[][], n: number) => Array.from({ length: n }, (_, i) => a.reduce((x, r) => x + (r[i] ?? 0), 0));
const zero = (v: number) => Math.abs(v) < 0.5;
const col = (v: number) => (zero(v) ? T.ink : v < 0 ? T.red : T.grn);
const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const WORD = ['', '', '', '', 'four', 'five', 'six', 'seven', 'eight'];
const pill: CSSProperties = { display: 'flex', padding: 3, borderRadius: 999, background: T.trk };
const lab13: CSSProperties = { fontSize: 13, lineHeight: '18px' }, lab12: CSSProperties = { fontSize: 12, lineHeight: '16px' };
/** Arrows, Home and End walk through a group of buttons. */
const walk = (e: KeyboardEvent<HTMLElement>) => {
  const to = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: -1e3, End: 1e3 }[e.key]; if (!to) return;
  const b = [...e.currentTarget.querySelectorAll('button')], i = b.indexOf(document.activeElement as HTMLButtonElement); if (i < 0) return;
  e.preventDefault(); b[Math.max(0, Math.min(b.length - 1, i + to))].focus();
};

export default function Performance() {
  useCss('performance', CSS);
  const { acct, hide } = useApp(), { data } = usePage<Data>(acct, 'performance');
  const [ly, setLy] = useState(0), [un, setUn] = useState<'d' | 'p'>('d'), [tm, setTm] = useState('month'), [lv, setLv] = useState<'stock' | 'sector'>('stock');
  const [pick, setPick] = useState<{ st: string | null; sec: string | null }>({ st: null, sec: null });
  const [ch, setCh] = useState(236), box = useRef<HTMLDivElement>(null);

  // the chart grows until the card ends 40 px above the bottom of the window, whatever its size
  const fit = useRef(() => {}); const chNow = useRef(ch); chNow.current = ch;
  fit.current = () => {
    const e = box.current; if (!e || !e.offsetHeight) return;
    const sc = e.closest<HTMLElement>('[data-scroll]'), end = e.getBoundingClientRect().bottom - (sc ? sc.getBoundingClientRect().top : 0) + (sc ? sc.scrollTop : window.scrollY), vh = sc ? sc.clientHeight : window.innerHeight;
    const n = Math.round(Math.max(236, Math.min(720, chNow.current + vh - 40 - end)));
    if (Math.abs(n - chNow.current) > 2) setCh(n);
  };
  useLayoutEffect(() => { fit.current(); });
  useEffect(() => { const f = () => fit.current(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, []);

  const page = (kids: React.ReactNode) => (
    <div className="pf" style={{ maxWidth: 1440, margin: '0 auto', padding: '78px 48px 40px', boxSizing: 'border-box', color: T.ink, fontVariantNumeric: 'tabular-nums' }}>
      <div ref={box} style={{ position: 'relative', display: 'flex', flexDirection: 'column', gap: 16 }}>{kids}</div>
    </div>
  );
  const P = data?.P.find((x) => x.k === tm) ?? data?.P.find((x) => x.k === 'month') ?? data?.P[0];
  if (!data || !P) return page(<Shapes h={ch} />);

  const st = pick.st ? data.co.find((c) => c.t === pick.st) ?? null : null, sIx = !st && pick.sec ? data.secs.indexOf(pick.sec) : -1;
  const secRows = sIx >= 0 ? P.c.filter((r) => data.co[r[0]].s === sIx) : [], sec = secRows.length ? pick.sec : null, filt = !!(st || sec);
  const rows = st ? P.c.filter((r) => data.co[r[0]].t === st.t) : sec ? secRows : P.c;
  // one company by the hour exists only when the readings carry it; else its day is one group
  const G = filt ? Math.max(1, ...rows.map((r) => r[2].length)) : P.lab.length, split = G === P.lab.length, lab = split ? P.lab : [P.title], cnt = split || P.k !== 'day' ? P.cnt : P.cnt === 'the day by the hour' ? 'the whole day' : P.cnt;
  const S: Record<Key, number[]> = filt ? { sh: addUp(rows.map((r) => r[2]), G), ca: addUp(rows.map((r) => r[3]), G), pu: addUp(rows.map((r) => r[4]), G), he: Array(G).fill(0) } : P.tot;
  const bases = rows.map((r) => r[1]).filter((b): b is number => b != null), base = filt ? (bases.length ? sum(bases) : null) : P.base;
  const tSh = sum(S.sh), tCa = sum(S.ca), tPu = sum(S.pu), tHe = sum(P.tot.he), tot = tSh + tCa + tPu + (filt ? 0 : tHe);

  const pc = (v: number, sg = true, b: number | null = base) => (b ? pct((v / b) * 100, sg) : 'None');
  const fm = (v: number, sg = true, b: number | null = base) => (un === 'p' ? pc(v, sg, b) : usd(v, sg));
  const alt = (v: number, b: number | null = base) => (un === 'p' ? usd(v, true) : b ? pc(v, true, b) : '');
  const who = st ? `All of ${st.n}` : sec ? `All of ${sec}` : acct === 'T' ? 'Whole book' : `All of ${ACCT_NAME[acct]}`;
  const NM = [who, P.sn, P.sl, 'Puts bought', 'Hedge'], TV = [tot, tSh, tCa, tPu, tHe];
  const of = acct === 'T' ? 'the book' : ACCT_NAME[acct], nCo = P.c.length;
  const sub = `${st ? st.n : sec ?? `${acct === 'T' ? 'Whole book' : ACCT_NAME[acct]}, ${nCo} ${nCo === 1 ? 'company' : 'companies'}`} \u00b7 ${P.title}`;
  const toSt = (t: string | null) => setPick({ st: t, sec: null }), toSec = (s: string) => setPick((o) => ({ st: null, sec: o.sec === s && !o.st ? null : s }));

  return page(<>
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, marginBottom: 8 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
        <h1 style={{ margin: 0, fontSize: 32, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.01em' }}>Performance</h1>
        <span style={{ fontSize: 15, lineHeight: '20px', color: T.mu, whiteSpace: 'nowrap' }}>{sub}</span>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 'none' }}>
        <div role="group" aria-label="Show it in" onKeyDown={walk} style={pill}>
          {([['d', '$', 'Dollars'], ['p', '%', 'Percent']] as const).map(([k, l, a]) => <button key={k} type="button" aria-label={a} aria-pressed={un === k} onClick={() => setUn(k)} className="pf-u pf-btn" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 30, borderRadius: 999, ...lab13, fontWeight: 600, background: un === k ? T.selBg : 'transparent', color: un === k ? T.selC : T.mu }}>{l}</button>)}
        </div>
        <Picker name={st ? st.n : sec ?? 'All companies'} cur={st?.t ?? null} n={nCo} rows={(st && !rows.length ? [st, ...P.c.map((r) => data.co[r[0]])] : P.c.map((r) => data.co[r[0]]))} go={toSt} />
        <div role="group" aria-label="How long" onKeyDown={walk} style={pill}>
          {data.P.map((m) => <button key={m.k} type="button" aria-pressed={m === P} onClick={() => setTm(m.k)} className="pf-u pf-btn" style={{ display: 'flex', alignItems: 'center', height: 30, padding: '0 13px', borderRadius: 999, ...lab13, fontWeight: 600, whiteSpace: 'nowrap', background: m === P ? T.selBg : 'transparent', color: m === P ? T.selC : T.mu }}>{m.t}</button>)}
        </div>
      </div>
    </div>
    <div role="group" aria-label="Which part" onKeyDown={walk} style={{ display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: 10 }}>
      {NM.map((n, i) => (
        <button key={i} type="button" aria-pressed={i === ly} onClick={() => setLy(i)} className="pf-u pf-tab" style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 2, padding: '13px 18px 14px', borderRadius: 20, minWidth: 0, overflow: 'hidden' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, ...lab13, color: i === ly ? T.ink : T.mu, whiteSpace: 'nowrap' }}>{i === 4 && <span style={{ flex: 'none', width: 8, height: 8, borderRadius: '50%', background: T.blue }} />}{n}</span>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 10, whiteSpace: 'nowrap' }}>
            <span style={{ fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-.015em' }}>{fm(TV[i], true, i === 4 ? P.base : base)}</span>
            <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', ...lab12, color: T.mu }}>{alt(TV[i], i === 4 ? P.base : base)}{i === 4 && filt ? ' \u00b7 whole book' : ''}</span>
          </span>
        </button>
      ))}
    </div>
    {st && (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 26 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, height: 26, boxSizing: 'border-box', padding: '0 10px', borderRadius: 999, background: T.trk, ...lab12, whiteSpace: 'nowrap' }}>
          <span style={{ fontWeight: 600 }}>{st.n}</span>
          <span style={{ color: T.mu }}>{[st.t, data.secs[st.s], st.w ? `${st.w.toFixed(1)}% of ${of}` : 'not held now'].join(' \u00b7 ')}</span>
        </span>
        <button type="button" onClick={() => toSt(null)} className="pf-u pf-btn" style={{ ...lab12, fontWeight: 600, color: T.mu, textDecoration: 'underline', textUnderlineOffset: 3 }}>Show all companies</button>
        <span style={{ ...lab12, color: T.mu }}>{ly === 4 ? (P.H.runs.length ? `The hedge covers the whole ${acct === 'T' ? 'book' : 'account'}, so it is not split by company.` : 'The hedge is never split by company.') : 'Shares, calls sold and puts for this company only. The hedge is not counted.'}</span>
      </div>
    )}
    <div style={{ background: T.card, borderRadius: 28, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
      {ly === 4 ? <Hedge P={P} h={ch} fm={(v, sg = true) => fm(v, sg, P.base)} /> : (
        <div style={{ display: 'flex', gap: 32, alignItems: 'stretch' }}>
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Head {...{ ly, st, sec, P, NM, cnt, fm, alt }} v={TV[ly]} real={sum(rows.map((r) => (ly ? r[5][ly - 1] : sum(r[5])))) + (ly || filt ? 0 : P.rh)} />
            <Chart S={S} lab={lab} h={ch} ly={ly} filt={filt} name={ly ? `${NM[ly]}, running total` : 'Running total'} sold={P.sl} fm={fm} hush={hide && un === 'd'} />
          </div>
          {!st && <List {...{ data, P, ly, un, lv, setLv, sec, toSt, toSec }} h={ch} clear={() => setPick({ st: null, sec: null })} />}
        </div>
      )}
      {ly !== 4 && st && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
          <Tile n="Shares held" v={st.sh ? num(st.sh) : 'None'} s={st.av ? `average ${price(st.av)}` : ''} /><Tile n="Price now" v={price(st.px) || 'Not in yet'} />
          <span style={{ flex: 'none', width: 1, background: T.hair }} />
          <Tile n="Put bought" v={st.put ? strike(st.put) : 'None'} /><Tile n="First call sold" v={st.call ? strike(st.call[0]) : 'None'} s={st.call ? `to ${st.call[1]}` : ''} />
        </div>
      )}
    </div>
    {P.apart && !filt && <span style={{ position: 'absolute', left: 28, right: 28, top: '100%', marginTop: 12, ...lab12, color: T.mu, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{words(P.apart)}</span>}
  </>);
}

const Tile = ({ n, v, s = '' }: { n: string; v: string; s?: string }) => (
  <div style={{ flex: 1, minWidth: 0, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 1, padding: '10px 14px 11px', borderRadius: 16, border: `1px solid ${T.hair}` }}>
    <span style={{ ...lab12, color: T.mu, whiteSpace: 'nowrap' }}>{n}</span>
    <span style={{ display: 'flex', alignItems: 'baseline', gap: 8, whiteSpace: 'nowrap' }}><span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 700, letterSpacing: '-.01em' }}>{v}</span><span style={{ ...lab12, color: T.mu }}>{s}</span></span>
  </div>
);

type Fm = (v: number, sg?: boolean, b?: number | null) => string;
/** The three numbers over the chart: made, realized, unrealized. */
function Head({ ly, st, sec, P, NM, cnt, fm, alt, v, real }: { ly: number; st: Co | null; sec: string | null; P: Period; NM: string[]; cnt: string; fm: Fm; alt: (v: number) => string; v: number; real: number }) {
  const on = st ? ` on ${st.n}` : sec ? ` in ${sec}` : '', a = alt(v);
  const H = [{ l: ly ? `${NM[ly]}${on} \u00b7 ${low(P.cap)}` : st || sec ? `Made${on}` : P.cap, v: fm(v), s: `${a ? `${a} \u00b7 ` : ''}${cnt}`, f: 40 }, { l: 'Realized', v: fm(real), s: 'in the bank', f: 28 }, { l: 'Unrealized', v: fm(v - real), s: 'not sold yet', f: 28 }];
  return (
    <div style={{ display: 'flex', gap: 48, alignItems: 'flex-start' }}>
      {H.map((h, i) => <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, ...lab13, color: T.mu, whiteSpace: 'nowrap' }}>{h.l}</span>
        <span style={{ fontSize: h.f, lineHeight: '44px', fontWeight: 700, letterSpacing: '-.03em', whiteSpace: 'nowrap' }}>{h.v}</span>
        <span style={{ ...lab13, color: T.mu, whiteSpace: 'nowrap' }}>{h.s}</span>
      </div>)}
    </div>
  );
}

/** Grouped bars for each week, month or quarter, and the running total as a line with open dots over them, on its own scale. */
function Chart({ S, lab, h, ly, filt, name, sold, fm, hush }: { S: Record<Key, number[]>; lab: string[]; h: number; ly: number; filt: boolean; name: string; sold: string; fm: Fm; hush: boolean }) {
  const defs = ([['sh', 'Shares', T.ink], ['ca', sold, T.c2], ['pu', 'Puts bought', T.c3], ['he', 'Hedge', T.blue]] as [Key, string, string][]).filter((d) => !(d[0] === 'he' && filt)), hl = ly ? (['', 'sh', 'ca', 'pu'] as const)[ly] : null;
  const G = lab.length, nb = defs.length, R = lab.map((_, g) => defs.map((d) => S[d[0]][g] ?? 0));
  let mu = 0, md = 0; R.forEach((r) => r.forEach((v) => { if (v > mu) mu = v; if (-v > md) md = -v; })); if (mu + md <= 0) mu = 1;
  const pt = 40, pb = md > 0 ? 8 : 0, sc = (h - pt - pb) / (mu + md), z = pt + mu * sc, bw = G <= 5 ? 40 : G <= 7 ? 24 : 13, gp = 4, gw = nb * bw + (nb - 1) * gp + 16;
  let run = 0; const cum = R.map((r) => (run += hl ? r[defs.findIndex((d) => d[0] === hl)] : sum(r))), lo = Math.min(0, ...cum), hi = Math.max(0, ...cum);
  const X = (g: number) => ((g + 0.5) / G) * 100, LY = (v: number) => 30 + ((hi - v) / (hi - lo || 1)) * (h - 30 - 46);
  const down = run < 0, pop = down ? C.red : C.green, ring = down ? 'rgb(218,144,146)' : 'rgb(123,163,134)', empty = R.every((r) => r.every(zero));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', ...lab13, whiteSpace: 'nowrap' }}>
        {defs.map((d) => <span key={d[0]} style={{ display: 'flex', alignItems: 'center', gap: 7, color: hl && hl !== d[0] ? T.mu : T.ink2 }}><span style={{ flex: 'none', width: 14, height: 5, borderRadius: 3, background: d[2] }} />{d[1]}</span>)}
        <span style={{ display: 'flex', alignItems: 'center', gap: 7, color: T.ink2 }}><span style={{ flex: 'none', boxSizing: 'border-box', width: 9, height: 9, borderRadius: '50%', border: `2px solid ${ring}`, background: T.card }} />{name}</span>
      </div>
      <div style={{ position: 'relative', height: h }}>
        <span style={{ position: 'absolute', left: 0, right: 0, top: 0, borderTop: `1px dotted ${T.hair2}` }} />
        <span style={{ position: 'absolute', left: 0, right: 0, top: `${z.toFixed(1)}px`, borderTop: `1px solid ${T.hair2}` }} />
        {!hush && !empty && <span style={{ position: 'absolute', right: 0, top: 5, ...lab12, color: T.mu }}>{fm(mu, md > 0)}</span>}
        {!hush && <span style={{ position: 'absolute', right: 0, top: `${z.toFixed(1)}px`, marginTop: -20, ...lab12, color: T.mu }}>0</span>}
        <div style={{ position: 'absolute', left: 0, right: 72, top: 0, bottom: 0 }}>
          {lab.map((l, g) => {
            const tip = `${l} \u00b7 ${defs.map((d, k) => `${low(d[1])} ${fm(R[g][k])}`).join(', ')} \u00b7 ${low(name)} ${fm(cum[g])}`;
            return <span key={g} title={tip} role="img" aria-label={tip} className="pf-col pf-rise" style={{ position: 'absolute', left: `${X(g).toFixed(2)}%`, top: 0, bottom: 0, width: gw, marginLeft: -gw / 2, borderRadius: 10, animationDelay: `${(g * 0.05).toFixed(2)}s` }}>
              {defs.map((d, k) => { const v = R[g][k], bh = Math.max(Math.abs(v) * sc, zero(v) ? 0 : 2); return <span key={d[0]} style={{ position: 'absolute', left: 8 + k * (bw + gp), width: bw, top: `${(v >= 0 ? z - bh : z + 1).toFixed(1)}px`, height: `${bh.toFixed(1)}px`, background: d[2], opacity: hl && hl !== d[0] ? 0.18 : 1, borderRadius: v >= 0 ? '5px 5px 0 0' : '0 0 5px 5px', transition: 'opacity .25s ease' }} />; })}
            </span>;
          })}
          <div className="pf-wipe" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            <svg viewBox={`0 0 1000 ${h}`} preserveAspectRatio="none" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', overflow: 'visible' }}>
              <path d={`M${cum.map((v, g) => `${(X(g) * 10).toFixed(1)} ${LY(v).toFixed(1)}`).join(' L')}`} fill="none" stroke={pop} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            {cum.map((v, g) => <Fragment key={g}>
              <span style={{ position: 'absolute', left: `${X(g).toFixed(2)}%`, top: `${LY(v).toFixed(1)}px`, boxSizing: 'border-box', width: 11, height: 11, margin: '-5.5px 0 0 -5.5px', borderRadius: '50%', border: `2px solid ${pop}`, background: T.card }} />
              {(G <= 7 || g === G - 1 || g % 3 === 0) && <span style={{ position: 'absolute', left: `${X(g).toFixed(2)}%`, top: `${LY(v).toFixed(1)}px`, transform: 'translate(-50%,-28px)', padding: '0 6px', borderRadius: 9, background: 'rgba(33,34,38,0.86)', fontSize: 12, lineHeight: '18px', fontWeight: 600, color: pop, whiteSpace: 'nowrap' }}>{fm(v)}</span>}
            </Fragment>)}
          </div>
        </div>
      </div>
      <div style={{ position: 'relative', height: 16, marginRight: 72 }}>
        {lab.map((l, g) => <span key={g} style={{ position: 'absolute', left: `${X(g).toFixed(2)}%`, top: 0, transform: 'translateX(-50%)', ...lab12, color: T.mu, whiteSpace: 'nowrap' }}>{l}</span>)}
      </div>
    </div>
  );
}

/** Beside the chart: every company or sector, best first; with many, the best and the worst that fit. */
function List({ data, P, ly, un, lv, setLv, sec, toSt, toSec, h, clear }: { data: Data; P: Period; ly: number; un: 'd' | 'p'; lv: 'stock' | 'sector'; setLv: (v: 'stock' | 'sector') => void; sec: string | null; toSt: (t: string) => void; toSec: (s: string) => void; h: number; clear: () => void }) {
  const { A, bySec } = useMemo(() => {
    const val = (r: CRow) => (ly ? sum(r[(1 + ly) as 2 | 3 | 4]) : sum(r[2]) + sum(r[3]) + sum(r[4]));
    const A = P.c.map((r) => ({ id: data.co[r[0]].t, n: data.co[r[0]].n, s: data.co[r[0]].s, g: val(r), b: r[1] }));
    const bySec = data.secs.map((n, i) => { const m = A.filter((x) => x.s === i); return { id: n, n, s: i, g: sum(m.map((x) => x.g)), b: sum(m.map((x) => x.b ?? 0)) || null, k: m.length }; }).filter((x) => x.k);
    return { A, bySec };
  }, [data, P, ly]);
  const key = (x: { g: number; b: number | null }) => (un === 'p' ? x.g / (x.b || 1) : x.g), nE = Math.max(4, Math.min(8, Math.floor((h + 110) / 86)));
  // in percent, a company with no money of its own in it (only calls or puts sold, or bought and sold the same day) has no percent, so it is not ranked
  const L = (lv === 'sector' ? bySec : A.filter((x) => !sec || data.secs[x.s] === sec)).filter((x) => un === 'd' || x.b).sort((x, y) => key(y) - key(x)), many = L.length > 8 && L.length > nE * 2, R = many ? [...L.slice(0, nE), ...L.slice(-nE)] : L, mx = Math.max(1e-9, ...R.map((x) => Math.abs(key(x))));
  const note = sec ? `Only ${sec} \u00b7 show all` : lv === 'sector' ? 'best first \u00b7 click to narrow' : many ? `the ${WORD[nE]} best and worst` : 'best first';
  return (
    <div className="pf-list" style={{ flex: 'none', width: 340, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <span role="group" aria-label="List by" onKeyDown={walk} style={{ ...pill, display: 'inline-flex' }}>
          {([['stock', 'By company'], ['sector', 'By sector']] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={lv === k} onClick={() => setLv(k)} className="pf-u pf-btn" style={{ boxSizing: 'border-box', padding: '4px 12px', borderRadius: 999, ...lab12, fontWeight: 600, whiteSpace: 'nowrap', background: lv === k ? T.selBg : 'transparent', color: lv === k ? T.selC : T.mu }}>{l}</button>)}
        </span>
        {sec ? <button type="button" onClick={clear} className="pf-u" style={{ ...lab12, color: T.mu, whiteSpace: 'nowrap', textDecoration: 'underline', textUnderlineOffset: 3, cursor: 'pointer' }}>{note}</button> : <span style={{ ...lab12, color: T.mu, whiteSpace: 'nowrap' }}>{note}</span>}
      </div>
      <div onKeyDown={walk} style={{ flex: 1, border: `1px solid ${T.hair}`, borderRadius: 18, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {R.map((x, i) => (
          <button key={x.id} type="button" data-on={lv === 'sector' && sec === x.n} aria-pressed={lv === 'sector' ? sec === x.n : undefined} onClick={() => (lv === 'sector' ? toSec(x.n) : toSt(x.id))} className="pf-u pf-row" style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', gap: 10, padding: '0 14px', borderTop: `1px solid ${i ? T.hair : 'transparent'}` }}>
            {lv === 'sector' && <span aria-hidden="true" style={{ flex: 'none', width: 8, height: 8, margin: '0 8px', borderRadius: 2, background: x.g < 0 ? T.c3 : T.ink }} />}
            <span style={{ flex: 'none', width: 104, overflow: 'hidden', textOverflow: 'ellipsis', fontSize: 14, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' }}>{x.n}</span>
            <span aria-hidden="true" style={{ flex: 1, height: 6, borderRadius: 3, background: T.trk, position: 'relative' }}><span style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${((Math.abs(key(x)) / mx) * 100).toFixed(1)}%`, borderRadius: 3, background: x.g < 0 ? T.c3 : T.ink }} /></span>
            <span style={{ flex: 'none', width: 72, textAlign: 'right', fontSize: 14, lineHeight: '20px', fontWeight: 600, color: col(x.g) }}>{un === 'p' ? pct((x.g / x.b!) * 100) : usd(x.g, true)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** The company menu: arrows walk it, Escape or a press outside closes it. */
function Picker({ name, cur, n, rows, go }: { name: string; cur: string | null; n: number; rows: Co[]; go: (t: string | null) => void }) {
  const [open, setOpen] = useState(false), [max, setMax] = useState(480), wrap = useRef<HTMLDivElement>(null), btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    if (btn.current) setMax(Math.max(200, window.innerHeight - btn.current.getBoundingClientRect().bottom - 30));
    const f = requestAnimationFrame(() => wrap.current?.querySelector<HTMLElement>('[role=option][aria-selected=true]')?.focus({ preventScroll: false }));
    const out = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); }, esc = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc);
    return () => { cancelAnimationFrame(f); document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc); };
  }, [open]);
  const pickIt = (t: string | null) => { go(t); setOpen(false); btn.current?.focus(); };
  return (
    <div ref={wrap} style={{ position: 'relative' }}>
      <button ref={btn} type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)} onKeyDown={(e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } }} className="pf-u pf-btn" style={{ boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 8, height: 36, padding: '0 14px', borderRadius: 999, background: T.trk, ...lab13, fontWeight: 600, whiteSpace: 'nowrap' }}>{name}
        <svg aria-hidden="true" width="10" height="6" viewBox="0 0 10 6" style={{ display: 'block', flex: 'none' }}><path d="M1 1l4 4 4-4" fill="none" stroke={T.mu} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div role="listbox" aria-label="One company" onKeyDown={walk} className="pf-menu" style={{ position: 'absolute', zIndex: 5, top: 42, right: 0, boxSizing: 'border-box', width: 264, maxHeight: max, overflowY: 'auto', overscrollBehavior: 'contain', padding: 6, borderRadius: 16, background: T.pop, border: `1px solid ${T.hair2}`, boxShadow: '0 16px 40px rgba(0,0,0,0.35)', display: 'flex', flexDirection: 'column' }}>
          {[{ t: null as string | null, n: 'All companies', k: String(n) }, ...rows.map((c) => ({ t: c.t as string | null, n: c.n, k: c.t }))].map((r) => (
            <button key={r.t ?? ''} type="button" role="option" aria-selected={cur === r.t} data-on={cur === r.t} onClick={() => pickIt(r.t)} className="pf-u pf-row" style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10 }}>
              <span style={{ flex: 1, fontSize: 14, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.n}</span><span style={{ ...lab12, color: T.mu }}>{r.k}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Insurance on top of the companies: one chart (alone against with the hedge), every hedge period, and a plain verdict. */
function Hedge({ P, h, fm }: { P: Period; h: number; fm: (v: number, sg?: boolean) => string }) {
  const { st, he, runs, from, to } = P.H, n = st.length;
  const rp = (a: number, b: number) => (zero(b) ? 0 : Math.round((Math.abs(a) / Math.abs(b)) * 100));
  const share = (a: number, b: number) => (rp(a, b) > 100 || zero(b) ? 'more than' : `${rp(a, b)}% of`);
  let lost = 0, gave = 0, cost = 0;
  const rows = runs.map((q, k) => {
    let s0 = 0, h0 = 0;
    for (let i = q.a; i <= q.e; i++) { s0 += st[i]; h0 += he[i]; if (st[i] < 0) { lost += st[i]; gave += he[i]; } else cost += he[i]; }
    const good = s0 < 0 && h0 > 0;
    return { n: `Hedge ${k + 1}${q.on ? ' \u00b7 on now' : ''}`, d: q.d, qq: q.qq == null ? '' : `${q.qq < 0 ? MINUS : q.qq > 0 ? '+' : ''}${Math.abs(q.qq).toFixed(1)}%`, qc: q.qq == null || !q.qq ? T.ink : q.qq < 0 ? T.red : T.grn, s0, h0,
      what: good ? `Took back ${share(h0, s0)} the fall` : s0 < 0 ? 'Did not work: both fell' : h0 < 0 ? `Cost ${share(h0, s0)} the gain` : 'Added to the gain', wc: good ? T.grn : s0 < 0 ? T.red : T.ink2 };
  });
  const fell = sum(rows.map((r) => r.s0)), net = gave + cost, g1 = gave > 0 ? rp(gave, lost) : 0, pw = runs.length === 1 ? 'one hedge period' : `${runs.length} hedge periods`;
  const verdict = !runs.length ? 'No hedge was on in this period.'
    : lost >= 0 ? (net > 0 ? `Nothing to insure yet. Your companies did not fall while the hedge was on, and it added to the gain: ${fm(net)}.` : `Nothing to insure yet. Your companies did not fall while the hedge was on, so it has only been a cost: ${fm(net)}.`)
    : net > 0 && gave > 0 ? `The hedge worked. Across ${pw} it saved you ${fm(gave, false)} of the ${fm(-lost, false)} your companies lost while it was on. After what it ${cost > 0 ? 'added' : 'cost'} on the way up, you are ${fm(net)} better off: it covered ${g1}% of the falls.`
    : net > 0 ? `The hedge did not rise when your companies fell, but it added ${fm(cost, false)} while they rose. Net ${fm(net)}.`
    : fell < 0 ? `It has not worked in this period. Your companies lost ${fm(-fell, false)} while it was on and the hedge did not rise with them. Net ${fm(net)}.`
    : gave > 0 ? `It did its job, at a price. Across ${pw} it took back ${fm(gave, false)} (${g1}%) of the ${fm(-lost, false)} your companies lost while it was on, but cost ${fm(-cost, false)} while they rose. Net ${fm(net)}.`
    : `It has not worked in this period. Your companies lost ${fm(-lost, false)} while it was on and the hedge did not rise with them. Net ${fm(net)}.`;
  const cum = (a: number[]) => a.reduce((o, v) => (o.push(o[o.length - 1] + v), o), [0]), cs = cum(st), cw = cum(st.map((v, i) => v + he[i])), lo = Math.min(...cs, ...cw), hi = Math.max(...cs, ...cw), H = h + 14, pt = 30, pb = 14;
  const X = (i: number) => (i / n) * 1000, Y = (v: number) => pt + ((hi - v) / (hi - lo || 1)) * (H - pt - pb), L = (a: number[]) => a.map((v, i) => `${X(i).toFixed(1)} ${Y(v).toFixed(1)}`), la = L(cs), lw = L(cw), ts = cs[n], tw = cw[n], ya = Y(ts), yw = Y(tw);
  // the two end labels: one above the higher line, one under the lower one, kept inside the box and off each other
  const under = Math.min(Math.max(ya, yw) + 6, H - 21), over = Math.max(1, Math.min(Math.min(ya, yw) - 22, under - 20)), wUp = yw <= ya;
  const TOT = [{ l: 'Saved when stocks fell', v: fm(gave), c: col(gave) }, { l: 'Cost when stocks rose', v: fm(cost), c: col(cost) }, { l: 'Net from the hedge', v: fm(net), c: col(net) }, { l: 'Falls it covered', v: lost < 0 ? `${g1}%` : 'none yet', c: T.ink }];
  const end: CSSProperties = { position: 'absolute', right: 0, padding: '0 6px', borderRadius: 5, background: T.card, fontSize: 12, lineHeight: '18px', whiteSpace: 'nowrap' }, cols: CSSProperties = { display: 'grid', gridTemplateColumns: '1.5fr .7fr .9fr .9fr', gap: 10 }, big: CSSProperties = { textAlign: 'right', fontSize: 14, lineHeight: '20px', fontWeight: 600 };
  return (<>
    <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: '14px 20px', borderRadius: 18, background: T.blueBg }}>
      <span style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 8, ...lab13, color: T.blueT, whiteSpace: 'nowrap' }}><span style={{ flex: 'none', width: 8, height: 8, borderRadius: '50%', background: T.blue }} />Did the hedge do its job?</span>
      <span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.01em', textWrap: 'pretty' }}>{verdict}</span>
    </div>
    <div style={{ display: 'flex', gap: 28, alignItems: 'stretch' }}>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18, ...lab13, whiteSpace: 'nowrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 600 }}><span style={{ width: 16, height: 0, borderTop: `2.5px solid ${T.ink}` }} />Your companies with the hedge</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 7, color: T.mu }}><span style={{ width: 16, height: 0, borderTop: `1.5px dashed ${T.mu}` }} />Your companies alone</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 7, color: T.blueT }}><span style={{ width: 12, height: 12, borderRadius: 3, background: T.blueBg }} />What the hedge added or cost</span>
        </div>
        <div style={{ position: 'relative', height: H, borderTop: `1px solid ${T.hair}`, borderBottom: `1px solid ${T.hair}` }}>
          {runs.map((q, k) => { const x = (q.a / n) * 100, w = ((q.e - q.a + 1) / n) * 100; return (
            <span key={k} style={{ position: 'absolute', top: 0, bottom: 0, left: `${x.toFixed(2)}%`, width: `${w.toFixed(2)}%`, background: T.trk, borderLeft: `1px dashed ${T.blueL}`, borderRight: `1px dashed ${T.blueL}`, boxSizing: 'border-box' }}>
              <span style={{ position: 'absolute', ...(w < 9 && x + w > 95 ? { right: 6 } : { left: 6 }), top: 5, fontSize: 12, lineHeight: '14px', fontWeight: 600, color: T.blueT, whiteSpace: 'nowrap' }}>Hedge {k + 1}</span>
            </span>); })}
          <span style={{ position: 'absolute', left: 0, right: 0, top: `${((Y(0) / H) * 100).toFixed(2)}%`, borderTop: `1px dashed ${T.hair2}` }} />
          <div className="pf-wipe" style={{ position: 'absolute', inset: 0 }}>
            <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" role="img" aria-label="Your companies alone against your companies with the hedge" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}>
              <path d={`M${lw.join(' L')} L${la.slice().reverse().join(' L')} Z`} fill={T.blue} fillOpacity=".28" />
              <path d={`M${la.join(' L')}`} fill="none" stroke={T.mu} strokeWidth="1.5" strokeDasharray="5 4" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              <path d={`M${lw.join(' L')}`} fill="none" stroke={T.ink} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          <span style={{ ...end, top: wUp ? over : under, fontWeight: 600 }}>{'with the hedge '}{fm(tw)}</span>
          <span style={{ ...end, top: wUp ? under : over, color: T.mu }}>{'alone '}{fm(ts)}</span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', ...lab12, color: T.mu }}><span>{from}</span><span>The shaded bands are when a hedge was on. Outside them the two lines move together.</span><span>{to}</span></div>
      </div>
      <div style={{ flex: 'none', width: 470, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${T.hair}`, borderRadius: 18, overflow: 'hidden auto' }}>
          <div style={{ ...cols, flex: 'none', padding: '10px 16px', ...lab12, color: T.mu }}><span>Each hedge period</span><span style={{ textAlign: 'right' }}>QQQ</span><span style={{ textAlign: 'right' }}>Your companies</span><span style={{ textAlign: 'right', color: T.blueT, fontWeight: 600 }}>The hedge</span></div>
          {rows.map((r) => (
            <div key={r.n} style={{ ...cols, flex: '0 0 84px', boxSizing: 'border-box', alignItems: 'center', padding: '8px 16px', borderTop: `1px solid ${T.hair}` }}>
              <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}><span style={{ fontSize: 14, lineHeight: '19px', fontWeight: 600, whiteSpace: 'nowrap' }}>{r.n}</span><span style={{ ...lab12, color: T.mu, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.d}</span><span style={{ ...lab12, color: r.wc, whiteSpace: 'nowrap' }}>{r.what}</span></span>
              <span style={{ ...big, color: r.qc }}>{r.qq}</span><span style={{ ...big, color: col(r.s0) }}>{fm(r.s0)}</span><span style={{ ...big, color: col(r.h0) }}>{fm(r.h0)}</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 8 }}>
          {TOT.map((t) => <div key={t.l} style={{ boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 1, padding: '9px 12px', borderRadius: 14, border: `1px solid ${T.hair}` }}><span style={{ fontSize: 12, lineHeight: '14px', color: T.mu, minHeight: 28 }}>{t.l}</span><span style={{ fontSize: 15, lineHeight: '22px', fontWeight: 700, whiteSpace: 'nowrap', color: t.c }}>{t.v}</span></div>)}
        </div>
      </div>
    </div>
  </>);
}

/** The very first time on a device, before the numbers are here: the cards' shapes. */
function Shapes({ h }: { h: number }) {
  return (<>
    <div aria-busy="true" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, marginBottom: 8, height: 64 }}><div style={{ alignSelf: 'flex-start' }}><h1 style={{ margin: 0, fontSize: 32, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.01em' }}>Performance</h1></div><div style={{ width: 590, height: 36, borderRadius: 999, background: T.trk }} /></div>
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,minmax(0,1fr))', gap: 10 }}>{[0, 1, 2, 3, 4].map((i) => <div key={i} style={{ boxSizing: 'border-box', height: 77, borderRadius: 20, border: `1px solid ${T.hair}` }} />)}</div>
    <div style={{ background: T.card, borderRadius: 28, height: h + 196 }} />
  </>);
}
