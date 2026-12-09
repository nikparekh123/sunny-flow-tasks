// Home's Yield and Theta cards (handoff 2026-12-07 §1; SunnyIncome part="yield" and part="theta"). They replace the
// Sundial today card ("All quiet"): the right rail draws them narrow, the narrow layout wide in the main column, Yield
// first, 16 apart. Neither has a button. The numbers are sunny-home's `yt` (one build per book, Together its own):
// a week runs Saturday to Friday and goes by its Monday; the five finished weeks, then this week dashed.
//   Yield = premium kept on the contracts closed that week (bought back, expired or assigned; Nik 9 Dec 2026, was by
//   expiry week) ÷ what the shares cost at the week's end (plus the cash behind sold IWM puts). This week's bar is what
//   it comes to if every leg expiring by Friday expires.
//   Theta = time decay earned on what was sold, burned on what was bought (LEAPS and hedges), from each close's theta;
//   this week adds today to Friday at today's price. The multiple (earned ÷ burned) is the grey line above the bars.
// Card style from the design: title 17/22 narrow (20/26 wide), one grey line, the hero 34/40 over a hairline, the chart,
// then rows. Dollar figures follow the privacy switch; percentages and multiples show.
import { useMemo, type CSSProperties } from 'react';
import type { J } from '../lib/data';
import { useWeb } from '../lib/state';
import { ln, MU, W } from '../income/model';

const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const mOf = (iso: string) => Number(iso.slice(5, 7)), dOf = (iso: string) => Number(iso.slice(8, 10));
const md = (iso: string) => `${MO[mOf(iso) - 1]} ${dOf(iso)}`;
/** "Nov 30 to Dec 4", "Nov 2 to 6". */
const span = (a: string, b: string) => `${md(a)} to ${mOf(a) === mOf(b) ? dOf(b) : md(b)}`;
/** Under each bar: the month only when it changes. */
const dateL = (ws: { mon: string }[], j: number) => (j && mOf(ws[j - 1].mon) === mOf(ws[j].mon) ? String(dOf(ws[j].mon)) : md(ws[j].mon));
const sg = (v: number) => (v < 0 ? '−' : '');
const pc = (v: number) => `${sg(v)}${Math.abs(v).toFixed(2)}%`;
const usd = (v: number) => `${sg(v)}$${Math.round(Math.abs(v)).toLocaleString('en-US')}`;
const fx = (r: number) => `${r >= 9.95 ? String(Math.round(r)) : r.toFixed(1)}×`;
const HATCH = `repeating-linear-gradient(135deg, ${MU} 0 2px, transparent 2px 4px)`;

function shell(narrow: boolean): CSSProperties {
  return { boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0, padding: narrow ? '16px 16px 4px' : '20px 22px 10px',
    borderRadius: narrow ? 22 : 20, background: 'var(--raised)', boxShadow: 'inset 0 0 0 1px var(--ring)' };
}

function Head({ title, line, narrow }: { title: string; line: string; narrow: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0 }}>
      <span style={{ fontSize: narrow ? 17 : 20, lineHeight: narrow ? '22px' : '26px', fontWeight: 700, letterSpacing: '-.01em' }}>{title}</span>
      <span style={{ fontSize: 13, lineHeight: '16px', color: MU, textWrap: 'pretty' } as CSSProperties}>{line}</span>
    </div>
  );
}

function Hero({ big, sub }: { big: string; sub: string }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingTop: 12, borderTop: `1px solid ${ln(0.08)}` }}>
      <span style={{ fontSize: 34, lineHeight: '40px', fontWeight: 700, letterSpacing: '-.02em' }}>{big}</span>
      <span style={{ fontSize: 13, lineHeight: '16px', color: MU, textWrap: 'pretty' } as CSSProperties}>{sub}</span>
    </div>
  );
}

function Rows({ rows }: { rows: [string, string][] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {rows.map(([l, v]) => (
        <div key={l} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '2px 12px', padding: '10px 0', borderTop: `1px solid ${ln(0.08)}` }}>
          {/* Words, not figures: Inter's tabular figures set the hyphen in "5-week" a digit wide. */}
          <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, color: MU, fontVariantNumeric: 'normal' }}>{l}</span>
          <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{v}</span>
        </div>
      ))}
    </div>
  );
}

export function YieldCard({ yt, narrow }: { yt: J; narrow: boolean }) {
  const { mask } = useWeb();
  const m = useMemo(() => {
    const Y = yt?.yield;
    const done = ((Y?.weeks ?? []) as J[]).filter((w) => Number(w.base) > 0)
      .map((w) => ({ mon: String(w.mon), fri: String(w.fri), kept: Number(w.kept), y: Number(w.kept) / Number(w.base) * 100 }));
    if (!done.length || !yt?.week) return null;
    const cb = Number(Y.cur?.base ?? 0), cur = { mon: String(yt.week.mon), y: cb > 0 ? Number(Y.cur?.pot ?? 0) / cb * 100 : 0 };
    const all = [...done, cur], last = done[done.length - 1], av = done.reduce((a, w) => a + w.y, 0) / done.length;
    const mx = Math.max(...all.map((w) => w.y), 1e-9);
    return { done, cur, all, last, av, mx, base: Number(Y.base ?? 0), iwm: !!Y.iwm };
  }, [yt]);
  if (!m) return null;
  const CH = narrow ? 96 : 112, h = (v: number) => `${Math.max(2, (v / m.mx) * CH).toFixed(1)}px`;
  const cols = m.all.map((w, j) => {
    const now = j === m.all.length - 1, on = !now && j === m.all.length - 2;
    return { k: w.mon, v: `${sg(w.y)}${Math.abs(w.y).toFixed(2)}`, l: dateL(m.all, j), h: h(w.y), now, on };
  });
  const n = cols.length;
  return (
    <section aria-label="Yield" className="tnum" style={shell(narrow)}>
      <Head title="Yield" narrow={narrow} line={`Premium kept on ${mask(`$${Math.round(m.base / 1e3).toLocaleString('en-US')}K`)} of shares${m.iwm ? ' and IWM cash' : ''}`} />
      <Hero big={pc(m.last.y)} sub={`Last week, ${span(m.last.mon, m.last.fri)} · ${mask(usd(m.last.kept))} ${m.last.kept < 0 ? 'given back' : 'kept'}`} />
      <div role="img" aria-label={`Yield by week: ${m.all.map((w, j) => `${md(w.mon)} ${cols[j].v}%`).join(', ')}. The last, dashed, is this week if Friday expires.`}
        style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, columnGap: 4, alignItems: 'end', height: CH, borderBottom: `1px solid ${ln(0.08)}` }}>
          {cols.map((c) => (
            <div key={c.k} style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', height: '100%', minWidth: 0 }}>
              <span style={{ boxSizing: 'border-box', width: '100%', maxWidth: 32, height: c.h, borderRadius: '6px 6px 2px 2px',
                background: c.now ? 'transparent' : c.on ? W : 'var(--yt-bar)', border: c.now ? `1.5px dashed ${MU}` : 'none' }} />
            </div>
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, columnGap: 4, paddingTop: 8 }}>
          {cols.map((c) => (
            <div key={c.k} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
              <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: c.on ? 500 : 400, color: c.on ? W : MU, whiteSpace: 'nowrap' }}>{c.v}</span>
              <span style={{ fontSize: 12, lineHeight: '16px', fontWeight: 500, color: MU, whiteSpace: 'nowrap' }}>{c.l}</span>
            </div>
          ))}
        </div>
      </div>
      <Rows rows={[[`${m.done.length}-week average`, `${pc(m.av)} · ${sg(Math.round(m.av * 52))}${Math.abs(Math.round(m.av * 52))}% a year`], ['This week', `up to ${pc(m.cur.y)} by Friday`]]} />
    </section>
  );
}

export function ThetaCard({ yt, narrow }: { yt: J; narrow: boolean }) {
  const { mask } = useWeb();
  const m = useMemo(() => {
    const H = yt?.theta;
    const done = ((H?.weeks ?? []) as J[]).map((w) => ({ mon: String(w.mon), fri: String(w.fri), e: Number(w.e), b: Number(w.b) }));
    if (!done.length || !yt?.week) return null;
    const cur = { mon: String(yt.week.mon), fri: String(yt.week.fri), e: Number(H.cur?.e ?? 0), b: Number(H.cur?.b ?? 0) };
    const all = [...done, cur], last = done[done.length - 1];
    const sE = done.reduce((a, w) => a + w.e, 0), sB = done.reduce((a, w) => a + w.b, 0);
    return { done, cur, all, last, sE, sB, aN: (sE - sB) / done.length, longs: String(H.longs ?? 'none'), burns: all.some((w) => w.b > 0) };
  }, [yt]);
  if (!m) return null;
  const xr = (w: { e: number; b: number }) => w.e / Math.max(1, w.b), net = (w: { e: number; b: number }) => w.e - w.b;
  const CH = narrow ? 96 : 112, mx = Math.max(...m.all.flatMap((w) => [w.e, w.b]), 1), sc = (v: number) => `${Math.max(2, (v / mx) * CH).toFixed(1)}px`;
  const rs = m.all.map(xr), lo = Math.min(...rs), hi = Math.max(...rs), n = m.all.length;
  const yOf = (r: number) => 22 + (hi - lo > 0.05 ? 1 - (r - lo) / (hi - lo) : 0.5) * 24;
  const cols = m.all.map((w, j) => {
    const now = j === n - 1, on = j === n - 2, y = yOf(rs[j]);
    return { k: w.mon, x: fx(rs[j]), l: dateL(m.all, j), dx: `${((j + 0.5) / n) * 100}%`, dy: `${y.toFixed(1)}px`, ly: `${(y - 23).toFixed(1)}px`,
      he: sc(w.e), hb: sc(w.b), now, on };
  });
  const px = (j: number) => ((j + 0.5) * 100).toFixed(0);
  const solid = rs.slice(0, -1).map((r, j) => `${px(j)},${yOf(r).toFixed(1)}`).join(' ');
  const dash = [n - 2, n - 1].filter((j) => j >= 0).map((j) => `${px(j)},${yOf(rs[j]).toFixed(1)}`).join(' ');
  const what = m.longs === 'leaps' ? 'LEAPS and hedges' : m.longs === 'hedges' ? 'hedges' : 'what you hold';
  const rows: [string, string][] = [[`${m.done.length}-week average`, `${mask(usd(m.aN))} net a week`]];
  if (m.burns) rows.push(['Earned over burned', `${fx(m.sE / Math.max(1, m.sB))} on average`]);
  rows.push(['This week', `about ${mask(usd(net(m.cur)))} net${m.burns ? `, ${fx(xr(m.cur))}` : ''} by Friday`]);
  const grid: CSSProperties = { display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` };
  return (
    <section aria-label="Theta" className="tnum" style={shell(narrow)}>
      <Head title="Theta" narrow={narrow} line={`Time decay earned on what you sold, burned on ${what}`} />
      <Hero big={mask(usd(net(m.last)))}
        sub={`Last week net, ${span(m.last.mon, m.last.fri)} · ${mask(usd(m.last.e))} earned, ${mask(usd(m.last.b))} burned${m.burns ? `, ${fx(xr(m.last))}` : ''}`} />
      <div role="img" aria-label={`Theta by week, earned over burned: ${m.all.map((w, j) => `${md(w.mon)} ${cols[j].x}`).join(', ')}. Earned and burned bars side by side. The last, dashed, is this week at today’s price.`}
        style={{ display: 'flex', flexDirection: 'column' }}>
        <div aria-hidden="true" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 14px', paddingBottom: 10, fontSize: 12, lineHeight: '16px', fontWeight: 500, color: MU }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ flex: 'none', width: 8, height: 8, borderRadius: 2, background: W }} />Earned</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ flex: 'none', width: 8, height: 8, borderRadius: 2, background: HATCH }} />Burned</span>
          {m.burns && <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><span style={{ flex: 'none', width: 12, height: 2, borderRadius: 1, background: MU }} />Earned ÷ burned</span>}
        </div>
        {m.burns && (
          <div style={{ position: 'relative', height: 52 }}>
            <svg aria-hidden="true" viewBox={`0 0 ${n * 100} 52`} preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }}>
              <polyline points={solid} fill="none" stroke={MU} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
              <polyline points={dash} fill="none" stroke={MU} strokeWidth={1.5} strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
            </svg>
            {cols.map((c) => (
              <span key={c.k} style={{ display: 'contents' }}>
                <span style={{ position: 'absolute', left: c.dx, top: c.ly, transform: 'translateX(-50%)', fontSize: 13, lineHeight: '16px', fontWeight: c.on ? 500 : 400, color: c.on ? W : MU, whiteSpace: 'nowrap' }}>{c.x}</span>
                <span style={{ boxSizing: 'border-box', position: 'absolute', left: c.dx, top: c.dy, width: 7, height: 7, borderRadius: '50%', transform: 'translate(-50%, -50%)',
                  background: c.now ? 'var(--raised)' : c.on ? W : MU, border: c.now ? `1.5px solid ${MU}` : 'none' }} />
              </span>
            ))}
          </div>
        )}
        <div style={{ ...grid, alignItems: 'end', height: CH, marginTop: 8, borderBottom: `1px solid ${ln(0.16)}` }}>
          {cols.map((c) => (
            <div key={c.k} style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-end', gap: 3, height: '100%', minWidth: 0 }}>
              <span style={{ boxSizing: 'border-box', flex: '0 1 16px', minWidth: 0, height: c.he, borderRadius: '4px 4px 1px 1px',
                background: c.now ? 'transparent' : c.on ? W : 'var(--yt-bar)', border: c.now ? `1.5px dashed ${MU}` : 'none' }} />
              <span style={{ flex: '0 1 16px', minWidth: 0, height: c.hb, borderRadius: '4px 4px 1px 1px', background: HATCH, opacity: c.now ? 0.5 : 1 }} />
            </div>
          ))}
        </div>
        <div style={{ ...grid, paddingTop: 6 }}>
          {cols.map((c) => (
            <div key={c.k} style={{ minWidth: 0, display: 'flex', justifyContent: 'center' }}>
              <span style={{ fontSize: 12, lineHeight: '16px', fontWeight: 500, color: MU, whiteSpace: 'nowrap' }}>{c.l}</span>
            </div>
          ))}
        </div>
      </div>
      <Rows rows={rows} />
    </section>
  );
}

/** Yield then Theta, 16 apart: the rail (narrow) or the main column under 960 px (wide). */
export function YieldTheta({ payload, narrow }: { payload: J; narrow: boolean }) {
  const yt = payload?.yt;
  if (!yt) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <YieldCard yt={yt} narrow={narrow} />
      <ThetaCard yt={yt} narrow={narrow} />
    </div>
  );
}
