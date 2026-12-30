// Right now (Nik, 29 December 2026): the first page. The day as one line, and what touched his account today. It only shows.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ny } from '../lib/days';
import { usePage } from '../lib/data';
import { full, MINUS, pct1, usd, words } from '../lib/fmt';
import { bring, useSaved, type SavedDay } from '../lib/saved';
import { less } from '../lib/motion';
import { ACCT_NAME, every, set, useApp } from '../lib/state';
import { useCss } from '../ui/style';
import { dayNow, DayRow, DAYS_CSS, named, useCells, type RowHandle } from './Days';
import { clock, G, INK, mineAt, mountNow, MU, on, parts, R, Y, type Ev, type Look, type Made, type Moment1, type Now } from './NowChart';

const HL = 'rgba(255,255,255,.08)';
/** His design's own measures (right-now.js), for the web. */
const CSS = `.rn{font-variant-numeric:tabular-nums;color:${INK};-webkit-font-smoothing:antialiased}.rn-p,.rn canvas{font-variant-numeric:normal}.rn *{box-sizing:border-box}.rn button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.rn button:focus-visible{outline:2px solid ${INK};outline-offset:2px;border-radius:12px}.rn-hd{min-height:96px}.rn-h{margin:0;min-height:68px;display:flex;align-items:center;font-size:44px;line-height:52px;font-weight:500;letter-spacing:-.025em;text-wrap:balance}.rn-u{font-size:17px;line-height:24px;color:#AEB1B8;white-space:nowrap}.rn canvas{display:block;width:calc(100% + 48px);height:clamp(270px,38vh,370px);margin:28px -24px 0;touch-action:pan-y}.rn canvas.sh{height:150px}
.rn button.rn-k{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;width:100%;margin-top:18px}.rn-k .rn-b{transition:color .16s ease}.rn-k:hover .rn-b{color:#fff}.rn-k .rn-d{white-space:nowrap;color:#AEB1B8;font-weight:400}.rn-o{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:0 16px;margin-top:28px}.rn-o>div{cursor:default}.rn-o .rn-l{display:flex;align-items:center;gap:8px;white-space:nowrap}.rn-o .rn-l i{flex:none;width:12px;height:2px;border-radius:1px}.rn-o .rn-b{margin-top:4px;white-space:nowrap}.rn-o .rn-b.q{font-weight:400;color:${MU}}.rn-g{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:0 72px;margin-top:56px;align-items:start}.rn-t{margin:0;font-size:22px;line-height:28px;font-weight:600;letter-spacing:-.01em}.rn-f{margin-top:12px}.rn-x{display:grid;grid-template-rows:1fr;transition:grid-template-rows .6s cubic-bezier(.32,.72,0,1),opacity .6s ease .15s}.rn-x.off{grid-template-rows:0fr;opacity:0}.rn-x>div{min-height:0;overflow:hidden}
.rn button.rn-r{display:grid;grid-template-columns:84px 10px minmax(0,1fr) auto;gap:0 20px;align-items:center;width:100%;min-height:84px;border-top:1px solid ${HL};transition:background .2s ease}.rn button.rn-r:hover,.rn button.rn-r.on{background:linear-gradient(90deg,transparent,rgba(255,255,255,.04) 10%,rgba(255,255,255,.04) 90%,transparent)}.rn-r i{width:10px;height:10px;border-radius:50%;box-shadow:inset 0 0 0 1.75px ${MU};transition:background .2s,box-shadow .2s}.rn-r.new i{background:${INK};box-shadow:none}.rn-r.on i{background:${Y};box-shadow:none}.rn-m{font-size:15px;line-height:20px;color:${MU}}.rn-r.new .rn-m{color:${INK}}.rn-b{display:block;font-size:17px;line-height:24px;font-weight:500}.rn-s{display:block;margin-top:2px;font-size:15px;line-height:21px;color:${MU}}.rn-v{text-align:right;white-space:nowrap}
.rn button.rn-st{display:flex;align-items:center;gap:20px;width:100%;margin:20px 0 8px;padding:18px 22px;border-radius:18px;background:${Y};color:#161616}.rn-st+.rn-st{margin-top:0!important}.rn-st span{font-size:17px;line-height:24px;font-weight:600}.rn-st span+span{margin-left:auto}.rn-c{padding:24px 26px 26px;border-radius:24px;background:#1A1B1E;box-shadow:inset 0 0 0 1px rgba(255,255,255,.07)}.rn-c+.rn-c{margin-top:16px}.rn-l{font-size:14px;line-height:20px;color:${MU}}.rn-n{display:grid;grid-template-columns:84px minmax(0,1fr);gap:0 14px;margin-top:18px}.rn-n .rn-m{line-height:24px}.rn-big{margin-top:16px;font-size:24px;line-height:30px;font-weight:600;letter-spacing:-.02em}.rn-ln{display:grid;grid-template-columns:44px 1fr;gap:0 10px;align-items:center;font-size:14px;line-height:24px;color:${MU}}.rn-ln i{display:block;height:8px;min-width:2px;border-radius:4px}.rn-q{margin:16px 0 0;font-size:17px;line-height:25px;color:#AEB1B8}
.rn-made{margin-top:8px}.rn .rn-y{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,232px) 76px;gap:0 24px;align-items:center;width:100%;padding:15px 0;border-top:1px solid ${HL}}.rn-made>.rn-y:first-child{border-top:0}.rn-y .rn-b{transition:color .16s ease}.rn button.rn-y:hover>span:first-child .rn-b{color:#fff}.rn-ev{display:flex;align-items:center;gap:9px;font-size:15px;line-height:21px;color:#AEB1B8;transition:color .2s ease}.rn-ev i{flex:none;width:7px;height:7px;border-radius:50%}.rn-ev.on{color:${INK}}.rn .rn-tot{display:flex;justify-content:space-between;border-top-color:rgba(255,255,255,.2)}.rn .rn-tot .rn-b{font-weight:600}.rn .rn-o1{display:flex;justify-content:space-between;width:100%;padding:9px 0;font-size:15px;line-height:21px;color:#AEB1B8;transition:color .16s ease}.rn button.rn-o1:hover{color:${INK}}.rn div.rn-o1{color:${MU}}.rn-rest:not(.off)>div{padding-bottom:12px}.rn-at{margin:28px 0 6px;font-size:15px;line-height:21px;font-weight:400;color:${MU}}.rn .rn-al{padding:9px 0;border-top:0}
@media (max-width:1100px){.rn .rn-y{grid-template-columns:minmax(0,1fr) minmax(0,190px) 72px;gap:0 16px}.rn-g{grid-template-columns:minmax(0,1fr) 320px;gap:0 40px}.rn-h{font-size:34px;line-height:42px}}@media (max-width:1000px){.rn-o{grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 16px}.rn-o>div:first-child{grid-column:1/-1}}@media (max-width:820px){.rn-hd{min-height:112px}.rn-g{grid-template-columns:minmax(0,1fr)}.rn-z{margin-top:48px}}
@media (prefers-reduced-motion:reduce){.rn-x{transition:none}}`;

/** So long a new moment is the sentence at the top, in minutes. */
const FRESH = 30;
const minute = () => { const q = ny(); return q.getHours() * 60 + q.getMinutes() - 570; };
export const until = (m: number) => { const h = Math.floor(m / 60), r = m % 60; return [h ? `${h} h` : '', r || !h ? `${r} min` : ''].filter(Boolean).join(' '); };
const Tri = ({ v, flat = 0.5 }: { v: number; flat?: number }) => <span style={{ color: v >= flat ? G : v <= -flat ? R : MU }}>{v >= flat ? '▲' : v <= -flat ? '▼' : ''}</span>;
const Pct = ({ v }: { v: number }) => <><Tri v={v} flat={0.05} /> {Math.abs(v).toFixed(1)}%</>;

/** Before the open: what already moved, newest first. */
const Row = memo(function Row({ e, i, fresh, lit, onHot, onOpen }: { e: Moment1; i: number; fresh: boolean; lit: boolean; onHot: (i: number) => void; onOpen: (k: string) => void }) {
  const at = e.w ?? clock(e.m), v = e.v == null || Math.round(e.v) === 0 ? null : e.v;
  return <button type="button" className={`rn-r${fresh ? ' new' : ''}${lit ? ' on' : ''}`} style={fresh ? { borderTop: 0 } : undefined} onClick={() => onOpen(e.k)} onPointerEnter={(p) => { if (p.pointerType !== 'touch') onHot(i); }} onPointerLeave={() => onHot(-1)} aria-label={`${at}, ${e.t}. ${words(e.s)}. Open`}>
    <span className="rn-m">{at}</span><i /><span className="rn-p"><span className="rn-b">{e.t}</span><span className="rn-s">{words(e.s)}</span></span>
    <span className="rn-v">{v != null && <span className="rn-b" style={{ color: v < 0 ? R : G }}>{usd(v, true)}</span>}{e.p != null && <span className={v != null ? 'rn-s' : 'rn-b'}>{pct1(e.p)}</span>}</span>
  </button>;
});

const Amt = ({ v }: { v: number }) => <span className="rn-b" style={{ color: v < 0 ? R : v > 0 ? G : MU }}>{usd(v, true)}</span>;
const What = ({ e, on }: { e: Ev | null; on: boolean }) => <span>{e && <span className={`rn-ev rn-p${on ? ' on' : ''}`}><i style={{ background: e.g ? G : R }} />{e.t}</span>}</span>;
/** What made the day. All rows together are exactly the number at the top; a press on a row opens the company. */
const List = memo(function List({ m, who, past, lit, onHot, onOpen }: { m: Made; who: string; past: boolean; lit: string; onHot: (k: string) => void; onOpen: (k: string) => void }) {
  const [more, setMore] = useState(false), hot = (k: string) => ({ onPointerEnter: (p: React.PointerEvent) => { if (p.pointerType !== 'touch') onHot(k); }, onPointerLeave: () => onHot(''), onClick: () => onOpen(k) }), r = m.rest, name = r.c === 1 ? '1 other' : `${r.c} others`;
  return <>
    <div className="rn-made">
      {m.rows.map((x) => <button key={x.k} type="button" className="rn-y" {...hot(x.k)}><span><span className="rn-b">{x.n}</span><span className="rn-s">{x.only || `Shares ${usd(x.sh, true)}, options ${usd(x.op, true)}`}</span></span><What e={x.ev} on={lit === x.k} /><span className="rn-v"><Amt v={x.v} />{x.p != null && <span className="rn-s">{pct1(x.p)}</span>}</span></button>)}
      {m.hedge && <div className="rn-y"><span><span className="rn-b">The hedge</span><span className="rn-s">QQQ sold, and its calls</span></span><What e={m.hedge.ev} on={lit === 'hedge'} /><span className="rn-v"><Amt v={m.hedge.v} /></span></div>}
      {r.c > 0 && (r.L.length ? <><button type="button" className="rn-y" aria-expanded={more} onClick={() => setMore(!more)}><span><span className="rn-b">{name}</span><span className="rn-s">Click to {more ? 'close' : 'see more'}</span></span><span /><span className="rn-v"><Amt v={r.v} /></span></button>
        <div className={`rn-x rn-rest${more ? '' : ' off'}`} {...{ inert: more ? undefined : '' }}><div>{r.L.map((x) => <button key={x.k} type="button" className="rn-o1" {...hot(x.k)}><span>{x.n}</span><span>{usd(x.v, true)}</span></button>)}{r.few > 0 && <div className="rn-o1"><span>{r.few} smaller {r.few === 1 ? 'one' : 'ones'}</span><span>{usd(r.fv, true)}</span></div>}</div></div></>
        : <div className="rn-y"><span className="rn-b">{name}</span><span /><span className="rn-v"><Amt v={r.v} /></span></div>)}
      <div className="rn-y rn-tot"><span className="rn-b">{who}</span><span className="rn-b">{usd(m.rows.reduce((a, x) => a + x.v, 0) + (m.hedge?.v ?? 0) + (r.c ? r.v : 0), true)}</span></div>
    </div>
    {m.also.length > 0 && <><h3 className="rn-at">{past ? 'Also that day' : 'Also today'}</h3>{m.also.map((x) => <button key={x.k} type="button" className="rn-y rn-al" {...hot(x.k)}><span className="rn-b">{x.n}</span><What e={x} on={lit === x.k} /><span className="rn-v"><span className="rn-s" style={{ margin: 0, lineHeight: '22px' }}>{x.p == null ? '' : pct1(x.p)}</span></span></button>)}</>}
  </>;
});
/** "You are down 0.1%, mostly Lululemon and SpaceX." */
const whole = (d: Now) => { const p = d.pct, w = d.when === 'post' ? 'You ended' : 'You are'; if (p == null) return d.when === 'post' ? d.say : 'Today so far.'; const f = Math.abs(p) < 0.05; return `${w} ${f ? 'flat' : `${p > 0 ? 'up' : 'down'} ${Math.abs(p).toFixed(1)}%`}${!f && d.made?.by ? `, mostly ${d.made.by}` : ''}.`; };

function Card({ l, children }: { l: string; children: React.ReactNode }) { return <div className="rn-c"><div className="rn-l">{l}</div>{children}</div>; }

/** "200-day" stays in one piece. In a sentence the figures have their own widths (.rn-p): with equal ones the dash is as wide as a digit. */
const whole200 = <T,>(o: T) => JSON.parse(JSON.stringify(o).replace(/-(?=(day|week|year)\b)/g, '\u2011')) as T;
/** A saved day as the same page, finished: nothing to do and nothing still to come. */
const finished = (r: SavedDay): Now => ({ when: 'past', day: r.day, dl: '', om: 0, now: r.len, len: r.len, value: r.value, usd: r.usd, pct: r.pct, own: r.own, say: r.say || 'How the day went.', h: 'What made the day', none: '', L: r.L, M: [], E: r.E, soon: [], step: [], next: [], near: [], made: r.made, vs: r.vs, in: r.in });
const NOTHING = 'It tries again by itself.';

export default function RightNow() {
  useCss('right-now', CSS + DAYS_CSS); const app = useApp(), acct = every(app), { data: got, missing } = usePage<Now>(acct, 'now'), data = useMemo(() => got && whole200(got), [got]), loc = useLocation();
  // the row of days. The page always opens on today; Right now in the menu, pressed again, comes back to it, and so does leaving the page
  const [now, setNow] = useState(dayNow), saved = useSaved(acct), C = useCells(now, saved.list), [sel, setSel] = useState<string | null>(null), [came, setCame] = useState(false), hand = useRef<RowHandle>(null);
  const pick = useCallback((k: string | null) => { setSel((o) => { if (o !== k) setCame(true); return k; }); if (k) void bring(acct, [k]); }, [acct]), sight = useCallback((L: string[]) => { void bring(acct, L); }, [acct]);
  useEffect(() => { const id = setInterval(() => setNow(dayNow()), 20_000); return () => clearInterval(id); }, []);
  const first = useRef(loc.key); useEffect(() => { if (first.current === loc.key) return; first.current = loc.key; pick(null); hand.current?.home(); }, [loc.key, pick]);
  useEffect(() => { pick(null); }, [now, acct, pick]);   // a new day began
  const rec = sel ? saved.get(sel) : null, lost = !!sel && !rec && !saved.busy(sel), d = useMemo(() => (rec ? whole200(finished(rec)) : null), [rec]), show = sel ? d : data;
  useEffect(() => { if (!lost || !sel) return; const id = setInterval(() => { void bring(acct, [sel]); }, 5000); return () => clearInterval(id); }, [lost, sel, acct]);
  return <div aria-busy={!show && !missing && !lost} style={{ maxWidth: 1440, minHeight: '100vh', margin: '0 auto', padding: '100px 48px 112px', boxSizing: 'border-box' }}>
    <div className="rn" data-no-motion=""><DayRow C={C} sel={sel} pick={pick} sight={sight} hand={hand} /></div>
    {show ? <div className={`rn-in${came ? ' go' : ''}`} key={`${acct}|${sel ?? ''}`}><Body d={show} came={came} name={app.accts.length > 1 ? ACCT_NAME[acct] : ''} hide={app.hide} acct={app.acct} all={acct} /></div>
      : (sel ? lost : missing) && <div className="rn"><p className="rn-q" role="status">{sel ? 'This day' : 'This page'} could not be loaded. {NOTHING}</p></div>}
  </div>;
}

function Body({ d, came, name, hide, acct, all }: { d: Now; came: boolean; name: string; hide: boolean; acct: 'S' | 'N' | 'T'; all: 'S' | 'N' | 'T' }) {
  const nav = useNavigate(), cv = useRef<HTMLCanvasElement>(null), chart = useRef<ReturnType<typeof mountNow> | null>(null), [look, setLook] = useState<Look>({ m: d.now, live: true, on: -1, ready: less() }), [hot, setHot] = useState(-1), [ol, setOl] = useState(-1);
  // the clock of this page: only for "in 1 h 40 min"
  const [now, setNow] = useState(minute); useEffect(() => { const id = setInterval(() => setNow(minute()), 5000); return () => clearInterval(id); }, []);
  const end = d.L.length ? d.L[d.L.length - 1][1] : 0, tag = useMemo(() => { const v = Math.round(end), a = d.pct ?? 0; return hide ? pct1(a) || '0.0%' : v === 0 ? '$0' : `${v < 0 ? MINUS : '+'}${usd(Math.abs(v))}`; }, [end, d.pct, hide]);
  const feed = useRef({ d, tag, hot, ol, came }); feed.current = { d, tag, hot, ol, came };
  useEffect(() => { const c = (chart.current = mountNow(cv.current!, () => feed.current, setLook)); return () => { chart.current = null; c.stop(); }; }, []);
  useEffect(() => { chart.current?.wake(); }, [d, tag, hot, ol]);
  // a press opens the company on Sundial, in the account he picked there if it holds it
  const open = useCallback((k: string) => { if (k === 'hedge') { nav('/sundial'); return; } const has = feed.current.d.in[k] ?? ''; if (acct !== 'T' && !has.includes(acct)) set({ acct: all }); nav(`/sundial?open=${k}`); }, [nav, acct, all]);
  const p = parts(d), live = look.live, early = !live && look.m < 0 && p.night, n = d.E.length, lit = look.on, NQ = d.M[0];
  const night = (j: number, m: number) => on(d.M[j].p, m + 390), nq = early && NQ ? night(0, look.m) : 0, was = !live && !early ? mineAt(d.L, look.m) : 0;
  const past = d.when === 'past', opens = -now, list = (d.when === 'open' || d.when === 'post' || past) && d.made ? d.made : null, say = live ? (d.when === 'open' && n && look.ready && Math.max(now, d.now) - d.E[n - 1].m <= FRESH ? `${d.E[n - 1].t}.` : d.when === 'pre' ? (opens > 0 ? `The market opens in ${until(opens)}.` : 'The market is open.') : d.when === 'open' || d.when === 'post' ? whole(d) : d.say) : lit >= 0 && Math.abs(d.E[lit].m - look.m) < 1.5 ? `${d.E[lit].t}.`
    : early ? `Futures were ${nq > 0.049 ? 'higher' : nq < -0.049 ? 'lower' : 'flat'}.` : (() => { let b = -1; d.E.forEach((e, i) => { if (e.m >= 0 && look.m >= e.m - 0.4) b = i; }); const q = d.own ? (mineAt(d.L, look.m) / d.own) * 100 : 0; return b >= 0 ? `${d.E[b].t}.` : `The market opened and you were ${Math.abs(q) < 0.05 ? 'flat' : `${q > 0 ? 'up' : 'down'} ${Math.abs(q).toFixed(1)}%`}.`; })();
  const point = useCallback((k: string) => setHot(k ? feed.current.d.E.findIndex((e) => e.k === k) : -1), []), head = d.when === 'post' ? 'What made the day' : d.h;
  const steps = (gap: number) => d.step.map((o, i) => <button key={o.k} type="button" className="rn-st" style={gap ? undefined : { margin: i ? '8px 0 0' : 0 }} onClick={() => open(o.k)}><span>{o.n}, step ready</span><span>Buy {o.q.toLocaleString('en-US')} {o.q === 1 ? 'share' : 'shares'}</span></button>);
  // the sentence, and one plain line under it only for another day or while he is on the line: the moment, the account then, and the day until then
  const way = (v: number, flat: number, s: string) => (Math.abs(v) < flat ? 'flat' : `${v > 0 ? 'up' : 'down'} ${s}`);
  const under = early && NQ ? `${clock(look.m)}, ${NQ.n} ${way(nq, 0.05, `${Math.abs(nq).toFixed(1)}%`)}` : live ? (past && d.usd != null ? `${wday(d.day)}, ${full(d.value)}, ${way(d.usd, 0.5, usd(Math.abs(d.usd)))}` : '') : [clock(look.m), d.own != null ? full(d.own + was) : '', way(was, 0.5, usd(Math.abs(was)))].filter(Boolean).join(', ');
  return (
    <div className="rn" data-no-motion="">
      <div className="rn-hd"><h1 className="rn-h rn-p" aria-live="polite">{say}</h1>{under && <div className="rn-u">{under}</div>}</div>
      <canvas ref={cv} className={p.mine || p.night ? undefined : 'sh'} role="img" aria-label={`The day as one line, with a dot for each moment. ${d.E.map((e) => `${e.w ?? clock(e.m)}, ${e.t}`).join('. ')}`} style={{ cursor: lit >= 0 ? 'pointer' : undefined }} onClick={(e) => { const j = chart.current?.picked() ?? -1; if (j >= 0 && (e.nativeEvent as PointerEvent).pointerType !== 'touch') open(d.E[j].k); }} />
      {p.night && <div className="rn-o" role="group" aria-label="Other markets before the open" style={{ '--n': d.M.length + 1 } as React.CSSProperties}>
        <div><div className="rn-l">Other markets</div><div className="rn-b q">{early ? clock(look.m) : p.mine ? 'Before the open' : clock(-390 + d.om)}</div></div>
        {d.M.map((l, j) => <div key={l.n} onPointerEnter={() => setOl(j)} onPointerLeave={() => setOl(-1)}><div className="rn-l"><i style={{ background: l.c }} />{l.n}</div><div className="rn-b"><Pct v={night(j, early ? look.m : 0)} /></div></div>)}
      </div>}
      <div className="rn-g">
        <section aria-label={head}>
          {list && steps(0)}<h2 className="rn-t" style={list && d.step.length ? { marginTop: 36 } : undefined}>{head}</h2>{!list && steps(20)}
          {list ? <List m={list} past={past} who={past ? name || 'All of it' : `${name || 'All of it'}, ${d.dl}`} lit={lit >= 0 ? d.E[lit].k : ''} onHot={point} onOpen={open} />
            : n ? <div className="rn-f">{d.E.map((e, i) => <Row key={`${e.k}|${e.t}`} e={e} i={i} fresh={i === n - 1} lit={lit === i} onHot={setHot} onOpen={open} />).reverse()}</div> : <p className="rn-q">{d.none}</p>}
        </section>
        <div className="rn-z">
          {d.next.length > 0 && <Card l="Coming up">{d.next.map((x) => <div className="rn-n" key={x.w + x.t}><span className="rn-m" style={x.y ? { color: Y } : undefined}>{x.w}</span><span className="rn-p"><span className="rn-b">{x.t}</span><span className="rn-s">{x.m != null && d.when !== 'pre' && x.m > now ? `In ${until(x.m - now)}` : x.s}</span></span></div>)}</Card>}
          {d.near.length > 0 && <Card l="Close to">{d.near.map((x) => <button key={x.k} type="button" className="rn-k" onClick={() => open(x.k)} aria-label={`${x.n}, ${near(x.p)} away. ${x.s}. Open`}><span className="rn-p"><span className="rn-b">{x.n}</span><span className="rn-s">{x.s}</span></span><span className="rn-b rn-d">{near(x.p)}</span></button>)}</Card>}
          {d.vs && <Card l="Against the market"><div style={{ marginTop: 14 }} aria-hidden="true">{(['You', 'QQQ'] as const).map((l, i) => <div className="rn-ln" key={l}><span>{l}</span><i style={{ width: `${(d.vs!.b[i] / (Math.max(...d.vs!.b) || 1)) * 70}%`, background: i ? '#4A4B50' : INK }} /></div>)}</div><div className="rn-big" style={{ marginTop: 12 }}>{d.vs.t}</div><div className="rn-s">{d.vs.s}</div></Card>}
        </div>
      </div>
    </div>
  );
}
/** "Fri, Dec 18" */
const wday = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const near = (p: number) => (p < 0.1 ? 'under 0.1%' : `${p.toFixed(1)}%`);
