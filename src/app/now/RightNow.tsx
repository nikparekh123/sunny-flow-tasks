// Right now (Nik, 29 December 2026): the first page. The day as one line, and what touched his account today. It only shows.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ny } from '../lib/days';
import { usePage } from '../lib/data';
import { full, MINUS, pct1, usd, words } from '../lib/fmt';
import { less } from '../lib/motion';
import { ACCT_NAME, every, set, useApp } from '../lib/state';
import { useCss } from '../ui/style';
import { clock, G, INK, mountNow, MU, on, parts, R, Y, type Look, type Moment1, type Now } from './NowChart';

const HL = 'rgba(255,255,255,.08)';
/** His design's own measures (right-now.js), for the web. */
const CSS = `.rn{font-variant-numeric:tabular-nums;color:${INK};-webkit-font-smoothing:antialiased}.rn-p,.rn canvas{font-variant-numeric:normal}.rn *{box-sizing:border-box}.rn button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.rn button:focus-visible{outline:2px solid ${INK};outline-offset:2px;border-radius:12px}.rn-w{font-size:14px;line-height:20px;color:${MU}}.rn-h{margin:0;min-height:68px;display:flex;align-items:center;font-size:44px;line-height:52px;font-weight:500;letter-spacing:-.025em;text-wrap:balance}.rn-u{min-height:24px;font-size:17px;line-height:24px;color:${MU};white-space:nowrap}.rn-u b{font-weight:400;color:#C6C8CD}.rn canvas{display:block;width:calc(100% + 48px);height:clamp(270px,38vh,370px);margin:28px -24px 0;touch-action:pan-y}.rn canvas.sh{height:150px}
.rn button.rn-k{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;width:100%;margin-top:18px}.rn-k .rn-b{transition:color .16s ease}.rn-k:hover .rn-b{color:#fff}.rn-k .rn-d{white-space:nowrap;color:#AEB1B8;font-weight:400}.rn-o{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:0 16px;margin-top:28px}.rn-o>div{cursor:default}.rn-o .rn-l{display:flex;align-items:center;gap:8px;white-space:nowrap}.rn-o .rn-l i{flex:none;width:12px;height:2px;border-radius:1px}.rn-o .rn-b{margin-top:4px;white-space:nowrap}.rn-o .rn-b.q{font-weight:400;color:${MU}}.rn-g{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:0 72px;margin-top:56px;align-items:start}.rn-t{margin:0;font-size:22px;line-height:28px;font-weight:600;letter-spacing:-.01em}.rn-f{margin-top:12px}.rn-x{display:grid;grid-template-rows:1fr;transition:grid-template-rows .6s cubic-bezier(.32,.72,0,1),opacity .6s ease .15s}.rn-x.off{grid-template-rows:0fr;opacity:0}.rn-x>div{min-height:0;overflow:hidden}
.rn button.rn-r{display:grid;grid-template-columns:84px 10px minmax(0,1fr) auto;gap:0 20px;align-items:center;width:100%;min-height:84px;border-top:1px solid ${HL};transition:background .2s ease}.rn-x:first-child .rn-r{border-top:0}.rn button.rn-r:hover,.rn button.rn-r.on{background:linear-gradient(90deg,transparent,rgba(255,255,255,.04) 10%,rgba(255,255,255,.04) 90%,transparent)}.rn-r i{width:10px;height:10px;border-radius:50%;box-shadow:inset 0 0 0 1.75px ${MU};transition:background .2s,box-shadow .2s}.rn-r.new i{background:${INK};box-shadow:none}.rn-r.on i{background:${Y};box-shadow:none}.rn-m{font-size:15px;line-height:20px;color:${MU}}.rn-r.new .rn-m{color:${INK}}.rn-b{display:block;font-size:17px;line-height:24px;font-weight:500}.rn-s{display:block;margin-top:2px;font-size:15px;line-height:21px;color:${MU}}.rn-v{text-align:right;white-space:nowrap}
.rn button.rn-st{display:flex;align-items:center;gap:20px;width:100%;margin:20px 0 8px;padding:18px 22px;border-radius:18px;background:${Y};color:#161616}.rn-st+.rn-st{margin-top:0!important}.rn-st span{font-size:17px;line-height:24px;font-weight:600}.rn-st span+span{margin-left:auto}.rn-c{padding:24px 26px 26px;border-radius:24px;background:#1A1B1E;box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)}.rn-c+.rn-c{margin-top:16px}.rn-l{font-size:14px;line-height:20px;color:${MU}}.rn-n{display:grid;grid-template-columns:84px minmax(0,1fr);gap:0 14px;margin-top:18px}.rn-n .rn-m{line-height:24px}.rn-big{margin-top:16px;font-size:24px;line-height:30px;font-weight:600;letter-spacing:-.02em}.rn-bar{display:flex;gap:3px;height:8px;margin-top:20px}.rn-bar i{border-radius:2px;background:#4A4B50}.rn-bar i:first-child{border-radius:4px 2px 2px 4px}.rn-bar i:last-child{border-radius:2px 4px 4px 2px}.rn-ln{display:grid;grid-template-columns:44px 1fr;gap:0 10px;align-items:center;font-size:14px;line-height:24px;color:${MU}}.rn-ln i{display:block;height:8px;min-width:2px;border-radius:4px}.rn-q{margin:16px 0 0;font-size:17px;line-height:25px;color:#AEB1B8}
@media (max-width:1100px){.rn-g{grid-template-columns:minmax(0,1fr) 320px;gap:0 40px}.rn-h{font-size:34px;line-height:42px}}@media (max-width:820px){.rn-g{grid-template-columns:minmax(0,1fr)}.rn-z{margin-top:48px}}
@media (prefers-reduced-motion:reduce){.rn-x{transition:none}}`;

const minute = () => { const q = ny(); return q.getHours() * 60 + q.getMinutes() - 570; };
export const until = (m: number) => { const h = Math.floor(m / 60), r = m % 60; return [h ? `${h} h` : '', r || !h ? `${r} min` : ''].filter(Boolean).join(' '); };
const Tri = ({ v, flat = 0.5 }: { v: number; flat?: number }) => <span style={{ color: v >= flat ? G : v <= -flat ? R : MU }}>{v >= flat ? '▲' : v <= -flat ? '▼' : ''}</span>;
const Pct = ({ v }: { v: number }) => <><Tri v={v} flat={0.05} /> {Math.abs(v).toFixed(1)}%</>;

const Row = memo(function Row({ e, i, fresh, lit, wait, onHot, onOpen }: { e: Moment1; i: number; fresh: boolean; lit: boolean; /** still closed: it opens on top once the line is drawn, or when it has just come */ wait: boolean; onHot: (i: number) => void; onOpen: (k: string) => void }) {
  const [open, setOpen] = useState(!wait); useEffect(() => { if (!wait && !open) { const id = requestAnimationFrame(() => setOpen(true)); return () => cancelAnimationFrame(id); } }, [wait, open]);
  const at = e.w ?? clock(e.m), v = e.v == null || Math.round(e.v) === 0 ? null : e.v;
  return <div className={`rn-x${open ? '' : ' off'}`}><div><button type="button" className={`rn-r${fresh ? ' new' : ''}${lit ? ' on' : ''}`} onClick={() => onOpen(e.k)} onPointerEnter={(p) => { if (p.pointerType !== 'touch') onHot(i); }} onPointerLeave={() => onHot(-1)} aria-label={`${at}, ${e.t}. ${words(e.s)}. Open`}>
    <span className="rn-m">{at}</span><i /><span className="rn-p"><span className="rn-b">{e.t}</span><span className="rn-s">{words(e.s)}</span></span>
    <span className="rn-v">{v != null && <span className="rn-b" style={{ color: v < 0 ? R : G }}>{usd(v, true)}</span>}{e.p != null && <span className={v != null ? 'rn-s' : 'rn-b'}>{pct1(e.p)}</span>}</span>
  </button></div></div>;
});

function Card({ l, children }: { l: string; children: React.ReactNode }) { return <div className="rn-c"><div className="rn-l">{l}</div>{children}</div>; }

export default function RightNow() {
  useCss('right-now', CSS); const app = useApp(), acct = every(app), { data: got, missing } = usePage<Now>(acct, 'now');
  // "200-day" stays in one piece. In a sentence the figures have their own widths (.rn-p): with equal ones the dash is as wide as a digit
  const data = useMemo(() => got && JSON.parse(JSON.stringify(got).replace(/-(?=(day|week|year)\b)/g, '\u2011')) as Now, [got]);
  if (!data) return <div aria-busy={!missing} style={{ maxWidth: 1440, minHeight: '100vh', margin: '0 auto', padding: '100px 48px 112px', boxSizing: 'border-box' }}><div className="rn"><div className="rn-w">Right now</div>{missing && <p className="rn-q" role="status">This page could not be loaded. It tries again by itself.</p>}</div></div>;
  return <div style={{ maxWidth: 1440, margin: '0 auto', padding: '100px 48px 112px', boxSizing: 'border-box' }}><Body key={acct} d={data} name={app.accts.length > 1 ? ACCT_NAME[acct] : ''} hide={app.hide} acct={app.acct} all={acct} /></div>;
}

function Body({ d, name, hide, acct, all }: { d: Now; name: string; hide: boolean; acct: 'S' | 'N' | 'T'; all: 'S' | 'N' | 'T' }) {
  const nav = useNavigate(), cv = useRef<HTMLCanvasElement>(null), chart = useRef<ReturnType<typeof mountNow> | null>(null), [look, setLook] = useState<Look>({ m: d.now, live: true, on: -1, ready: less() }), [hot, setHot] = useState(-1), [ol, setOl] = useState(-1);
  // the clock of this page: only for "in 1 h 40 min"
  const [now, setNow] = useState(minute); useEffect(() => { const id = setInterval(() => setNow(minute()), 5000); return () => clearInterval(id); }, []);
  const end = d.L.length ? d.L[d.L.length - 1][1] : 0, tag = useMemo(() => { const v = Math.round(end), a = d.pct ?? 0; return hide ? pct1(a) || '0.0%' : v === 0 ? '$0' : `${v < 0 ? MINUS : '+'}${usd(Math.abs(v))}`; }, [end, d.pct, hide]);
  const feed = useRef({ d, tag, hot, ol }); feed.current = { d, tag, hot, ol };
  useEffect(() => { const c = (chart.current = mountNow(cv.current!, () => feed.current, setLook)); return () => { chart.current = null; c.stop(); }; }, []);
  useEffect(() => { chart.current?.wake(); }, [d, tag, hot, ol]);
  // a press opens the company on Sundial, in the account he picked there if it holds it
  const open = useCallback((k: string) => { if (k === 'hedge') { nav('/sundial'); return; } const has = feed.current.d.in[k] ?? ''; if (acct !== 'T' && !has.includes(acct)) set({ acct: all }); nav(`/sundial?open=${k}`); }, [nav, acct, all]);
  const p = parts(d), live = look.live, early = !live && look.m < 0 && p.night, n = d.E.length, lit = look.on, NQ = d.M[0];
  const night = (j: number, m: number) => on(d.M[j].p, m + 390), nq = early && NQ ? night(0, look.m) : 0, was = !live && !early ? on(d.L, look.m) : 0;
  const opens = -now, say = live ? (d.when === 'open' && n && look.ready ? `${d.E[n - 1].t}.` : d.when === 'pre' ? (opens > 0 ? `The market opens in ${until(opens)}.` : 'The market is open.') : d.say || (d.when === 'open' ? 'Today so far.' : '')) : lit >= 0 && Math.abs(d.E[lit].m - look.m) < 1.5 ? `${d.E[lit].t}.`
    : early ? `Futures were ${nq > 0.049 ? 'higher' : nq < -0.049 ? 'lower' : 'flat'}.` : (() => { let b = -1; d.E.forEach((e, i) => { if (e.m >= 0 && look.m >= e.m - 0.4) b = i; }); return b >= 0 ? `${d.E[b].t}.` : 'Nothing had happened yet.'; })();
  // the last moment opens on top of the list once the line is drawn, and again each time a new one comes
  const seen = useRef<Set<string> | null>(null), id = (e: Moment1) => `${e.k}|${e.t}`; if (!seen.current) seen.current = new Set((d.when === 'open' && !less() ? d.E.slice(0, -1) : d.E).map(id));
  useEffect(() => { if (look.ready) d.E.forEach((e) => seen.current!.add(id(e))); }, [d, look.ready]);
  const under = live ? (d.when === 'pre' || d.when === 'weekend' || d.usd == null ? null : <><Tri v={d.usd} /> {usd(Math.abs(d.usd))} {d.dl}</>) : null;
  return (
    <div className="rn" data-no-motion="">
      <div className="rn-w">Right now</div><h1 className="rn-h rn-p" aria-live="polite">{say}</h1>
      <div className="rn-u">{early && NQ ? <><span style={{ color: INK }}>{clock(look.m)}</span>&nbsp; {NQ.n} <Pct v={nq} /></>
        : live ? <>{name && <><b>{name}</b>&nbsp; </>}<span>{full(d.value)}</span>{under && <> &nbsp;{under}</>}</>
        : <><span style={{ color: INK }}>{clock(look.m)}</span>&nbsp; {d.own != null && <span>{full(d.own + was)}</span>} &nbsp;<Tri v={was} /> {usd(Math.abs(was))} at that moment</>}</div>
      <canvas ref={cv} className={p.mine || p.night ? undefined : 'sh'} role="img" aria-label={`The day as one line, with a dot for each moment. ${d.E.map((e) => `${e.w ?? clock(e.m)}, ${e.t}`).join('. ')}`} style={{ cursor: lit >= 0 ? 'pointer' : undefined }} onClick={(e) => { const j = chart.current?.picked() ?? -1; if (j >= 0 && (e.nativeEvent as PointerEvent).pointerType !== 'touch') open(d.E[j].k); }} />
      {p.night && <div className="rn-o" role="group" aria-label="Other markets before the open" style={{ '--n': d.M.length + 1 } as React.CSSProperties}>
        <div><div className="rn-l">Other markets</div><div className="rn-b q">{early ? clock(look.m) : p.mine ? 'Before the open' : clock(-390 + d.om)}</div></div>
        {d.M.map((l, j) => <div key={l.n} onPointerEnter={() => setOl(j)} onPointerLeave={() => setOl(-1)}><div className="rn-l"><i style={{ background: l.c }} />{l.n}</div><div className="rn-b"><Pct v={night(j, early ? look.m : 0)} /></div></div>)}
      </div>}
      <div className="rn-g">
        <section aria-label={d.h}><h2 className="rn-t">{d.h}</h2>
          {d.step.map((o) => <button key={o.k} type="button" className="rn-st" onClick={() => open(o.k)}><span>{o.n}, step ready</span><span>Buy {o.q.toLocaleString('en-US')} {o.q === 1 ? 'share' : 'shares'}</span></button>)}
          {n ? <div className="rn-f">{d.E.map((e, i) => <Row key={id(e)} e={e} i={i} fresh={i === n - 1} lit={lit === i} wait={!seen.current!.has(id(e)) && !look.ready} onHot={setHot} onOpen={open} />).reverse()}</div> : <p className="rn-q">{d.none}</p>}
        </section>
        <div className="rn-z">
          {d.next.length > 0 && <Card l="Coming up">{d.next.map((x) => <div className="rn-n" key={x.w + x.t}><span className="rn-m" style={x.y ? { color: Y } : undefined}>{x.w}</span><span className="rn-p"><span className="rn-b">{x.t}</span><span className="rn-s">{x.m != null && d.when !== 'pre' && x.m > now ? `In ${until(x.m - now)}` : x.s}</span></span></div>)}</Card>}
          {d.near.length > 0 && <Card l="Close to">{d.near.map((x) => <button key={x.k} type="button" className="rn-k" onClick={() => open(x.k)} aria-label={`${x.n}, ${near(x.p)} away. ${x.s}. Open`}><span className="rn-p"><span className="rn-b">{x.n}</span><span className="rn-s">{x.s}</span></span><span className="rn-b rn-d">{near(x.p)}</span></button>)}</Card>}
          {d.drive && <Card l="Driving today"><div className="rn-bar" aria-hidden="true">{d.drive.b.map((b, i) => <i key={i} style={{ flex: `${b} 1 0`, ...(i ? { opacity: 1 - i * 0.22 } : { background: d.drive!.z < 0 ? R : G }) }} />)}</div><div className="rn-big">{d.drive.t}</div><div className="rn-s">{words(d.drive.s)}</div></Card>}
          {d.vs && <Card l="Against the market"><div style={{ marginTop: 14 }} aria-hidden="true">{(['You', 'QQQ'] as const).map((l, i) => <div className="rn-ln" key={l}><span>{l}</span><i style={{ width: `${(d.vs!.b[i] / (Math.max(...d.vs!.b) || 1)) * 70}%`, background: i ? '#4A4B50' : INK }} /></div>)}</div><div className="rn-big" style={{ marginTop: 12 }}>{d.vs.t}</div><div className="rn-s">{d.vs.s}</div></Card>}
        </div>
      </div>
    </div>
  );
}
const near = (p: number) => (p < 0.1 ? 'under 0.1%' : `${p.toFixed(1)}%`);
