// The Sundial board, Dec 7 (handoff 2026-12-07 §2, SunnySundial.dc.html brd 226). Two bands like Apple's store:
//   top band     the title, the who line and the name cards, in the header's 1440 column (fill full width)
//   bottom band  edge to edge, four columns: To buy · To sell · To close · Working with Banked under it
// Every number, word and order is the server's (sundial mode 'board2'); this file lays it out and picks the open date.
// Under 960 px the bottom band is one column. Cards keep the order they first showed in (§2.8, no moving cards).
import { memo, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { BOARD2_EVERY, type J } from '../lib/data';
import { clock12, ny, useNY } from '../lib/clock';
import { Disc } from '../income/ui';

const T = {
  bA: 'var(--s2-band-a)', cA: 'var(--s2-card-a)', bB: 'var(--s2-band-b)', cB: 'var(--s2-card-b)', on: 'var(--s2-on)', onInk: 'var(--s2-on-ink)',
  tint: 'var(--s2-tint)', hl: 'var(--s2-hl)', trk: 'var(--s2-trk)', dash: 'var(--s2-dash)', dng: 'var(--s2-dng)', wk: 'var(--s2-wk)', lock: 'var(--s2-lock)',
  ink: 'var(--ink)', ink2: 'var(--ink2)', mu: 'var(--grey)', red: 'var(--red)', grn: 'var(--green)',
};

/* ── words and numbers (the reference's kC, mC, f2) ── */
const A = Math.abs;
const MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const kC = (x: number) => (A(x) >= 1000 ? `$${(A(x) / 1000).toFixed(1)}K` : `$${Math.round(A(x)).toLocaleString('en-US')}`);
const sgn = (x: number) => (x > 0.5 ? '+' : x < -0.5 ? '−' : '');
const mC = (x: number) => sgn(x) + kC(x);
const f2 = (x: number) => `$${(+x).toFixed(2)}`;
const cm = (x: number) => Math.round(x).toLocaleString('en-US');
const kf = (K: number) => (Number.isInteger(+K) ? String(+K) : (+K).toFixed(2));
const contract = (n: number, K: number, type: string) => `${n} $${kf(K)} ${type}${n === 1 ? '' : 's'}`;
const md = (iso: string) => `${MO[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(8, 10))}`;
const mdy = (iso: string, day: string) => md(iso) + (iso.slice(0, 4) !== day.slice(0, 4) ? ` ${iso.slice(0, 4)}` : '');
const at12 = (iso: string | null | undefined) => (iso ? clock12(ny(new Date(iso))) : '');
const pct = (x: number) => `${x < 0 ? '−' : ''}${A(x)}%`;
const safeW = (s: J) => (s.capped ? `+${s.pct}%+` : `+${s.pct}%`);
const left = (mins: number) => { const m = Math.max(0, Math.ceil(mins)); return (Math.floor(m / 60) ? `${Math.floor(m / 60)} hr ` : '') + `${m % 60} min`; };

/* ── motion (very subtle, none under Reduce Motion) ── */
type Anim = HTMLElement & { __ib?: 1 };
function useEntrance(root: React.RefObject<HTMLDivElement | null>, dep: unknown) {
  useEffect(() => {
    const r = root.current;
    if (!r || !r.animate) return;
    const rm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let n = 0;
    r.querySelectorAll<Anim>('[data-ib]').forEach((el) => {
      if (el.__ib) return; el.__ib = 1; if (rm) return;
      el.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
        { duration: 460, delay: (+(el.getAttribute('data-ib') ?? 0)) * 70 + Math.min(n++, 8) * 30, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
    });
    r.querySelectorAll<Anim>('[data-ib-pulse]').forEach((el) => {
      if (el.__ib) return; el.__ib = 1; if (rm) return;
      el.animate([{ transform: 'scale(1)', opacity: 0.55 }, { transform: 'scale(2.8)', opacity: 0 }], { duration: 2200, iterations: Infinity, easing: 'ease-out' });
    });
  }, [root, dep]);
}

/** No moving cards (§2.8): the order a card first showed in holds while the page is open; new cards go to the end. */
function useStable<X>(items: X[], key: (x: X) => string): X[] {
  const seen = useRef(new Map<string, number>());
  for (const x of items) { const k = key(x); if (!seen.current.has(k)) seen.current.set(k, seen.current.size); }
  return [...items].sort((a, b) => seen.current.get(key(a))! - seen.current.get(key(b))!);
}

/* ── pieces ── */
const t13: CSSProperties = { fontSize: 13, lineHeight: '16px', fontWeight: 400, color: T.mu };
const t15m: CSSProperties = { fontSize: 15, lineHeight: '20px', fontWeight: 400, color: T.mu };
const t15p: CSSProperties = { fontSize: 15, lineHeight: '22px', fontWeight: 400, color: T.mu, textWrap: 'pretty' } as CSSProperties;
const t17: CSSProperties = { fontSize: 17, lineHeight: '22px', fontWeight: 600 };
const hero: CSSProperties = { fontSize: 34, lineHeight: '40px', fontWeight: 700, letterSpacing: '-.02em' };
const ell: CSSProperties = { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' };
const Dot = ({ c, s = 8 }: { c: string; s?: number }) => <span aria-hidden="true" style={{ flex: 'none', width: s, height: s, borderRadius: '50%', background: c }} />;
const Logo = ({ t, size }: { t: string; size: number }) => <Disc t={t} size={size} fs={Math.max(6, size * 0.28)} pct={62} />;
const NameLine = ({ k, name, right }: { k: string; name: string; right?: ReactNode }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
    <Logo t={k} size={28} /><span style={{ flex: '1 1 auto', minWidth: 0, ...t17, ...ell }}>{name}</span>
    {right != null && <span style={{ flex: 'none', ...t13, whiteSpace: 'nowrap' }}>{right}</span>}
  </div>
);
const Empty = ({ children, r = 24 }: { children: ReactNode; r?: number }) => (
  <div style={{ padding: r === 24 ? '20px 24px' : '16px 20px', borderRadius: r, border: `1px dashed ${T.dash}`, ...t15m }}>{children}</div>
);
function Ring({ frac }: { frac: number }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" style={{ flex: 'none' }} aria-hidden="true">
      <circle cx="8" cy="8" r="6" fill="none" stroke={T.trk} strokeWidth="2" />
      <circle cx="8" cy="8" r="6" fill="none" stroke={T.ink2} strokeWidth="2" strokeLinecap="round" strokeDasharray={`${(37.7 * Math.max(0, Math.min(1, frac))).toFixed(2)} 40`} transform="rotate(-90 8 8)" />
    </svg>
  );
}
function ColHead({ title, sum, right, small, top }: { title: string; sum: string; right?: ReactNode; small?: boolean; top?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: `${top ?? 0}px 4px 4px` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, height: 28 }}>
        <h2 style={{ margin: 0, fontSize: small ? 17 : 22, lineHeight: small ? '22px' : '28px', fontWeight: small ? 600 : 700, whiteSpace: 'nowrap' }}>{title}</h2>
        {right}
      </div>
      <span style={{ height: 20, ...t15m, ...ell }}>{sum}</span>
    </div>
  );
}
/** The ring on To sell counts down to the next update (§2.8); its own clock, so only it ticks each second. */
function UpTimer({ at, every }: { at: number; every: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const rem = Math.max(0, Math.ceil((at + every - now) / 1000)), tot = every / 1000;
  const t = rem >= 60 ? `${Math.round(rem / 60)} min` : `${rem} sec`;
  return (
    <span role="timer" aria-label={`Next update in ${t}`} style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, color: T.mu }}>
      <Ring frac={rem / tot} /><span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, whiteSpace: 'nowrap' }}>{t}</span>
    </span>
  );
}
/** To close's clock: the time to the close (a 6.5-hour day on the ring). */
function CloseTimer({ closeMins, open }: { closeMins: number; open: boolean }) {
  const n = useNY(15_000), m = closeMins - (n.mins + new Date().getSeconds() / 60);
  if (!open || m <= 0) return <span style={{ flex: 'none', fontSize: 13, lineHeight: '16px', fontWeight: 500, color: T.mu }}>Closed</span>;
  return (
    <span role="timer" aria-label={`${left(m)} to the close`} style={{ flex: 'none', display: 'flex', alignItems: 'center', gap: 6, color: T.mu }}>
      <Ring frac={m / 390} /><span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, whiteSpace: 'nowrap' }}>{left(m)}</span>
    </span>
  );
}
function Until({ mins }: { mins: number }) {
  const n = useNY(15_000);
  return <>{left(mins - n.mins)}</>;
}

/* ── the name cards (§2.3) ── */
const SliderIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path d="M2.5 5.5h1.7M8.8 5.5h6.7M2.5 12.5h6.7M13.8 12.5h1.7" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }} />
    <circle cx="6.5" cy="5.5" r="2.3" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 }} />
    <circle cx="11.5" cy="12.5" r="2.3" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 }} />
  </svg>
);
function NameCard({ c, on, w, mask, pick, onCtl }: { c: J; on: boolean; w: number; mask: (s: string) => string; pick: () => void; onCtl?: () => void }) {
  const all = c.k === 'all';
  const cells: [string, string, boolean?][] = all
    ? [['Shares', cm(c.shares)], ['Collected', mask(mC(c.collected))], ['Weeks in', String(c.weeksIn)], ['Safe to', c.safeLo === c.safeHi ? `+${c.safeLo}%` : `+${c.safeLo}–${c.safeHi}%`, c.under]]
    : [['Share avg', c.shareAvg != null && c.shares > 0 ? f2(c.shareAvg) : 'None'], ['Collected', mask(mC(c.collected))], ['Weeks in', String(c.weeksIn)], ['Safe to', safeW(c.safe), c.under]];
  const foot = all ? (c.earnings ? `Next earnings · ${c.earnings.k}, ${String(c.earnings.label).replace(/^Earnings /, '')}` : 'No earnings ahead')
    : c.earnings?.label ?? 'No earnings date';
  const name = all ? 'All' : c.name;
  return (
    <div data-nc={c.k} style={{ position: 'relative', flex: 'none', width: w, boxSizing: 'border-box', padding: 24, borderRadius: 24, background: T.cA,
      boxShadow: on ? `inset 0 0 0 2px ${T.ink}` : 'none', display: 'flex', flexDirection: 'column', gap: 20, color: T.ink, transition: 'box-shadow .2s ease' }}>
      <button type="button" className="bare s2-hit" aria-pressed={on} onClick={pick}
        aria-label={`${name}${c.under ? ', buy now' : ''}${all ? '' : `, ${f2(c.price)}, ${c.chg < 0 ? 'down' : 'up'} ${A(c.chg).toFixed(1)}%`}, ${cells.map((x) => `${x[0]} ${x[1]}`).join(', ')}`}
        style={{ position: 'absolute', inset: 0, zIndex: 1, borderRadius: 24, cursor: 'pointer', background: 'transparent', border: 0, padding: 0 }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, height: 28 }}>
        {!all && <Logo t={c.k} size={28} />}
        <span style={{ flex: '1 1 auto', minWidth: 0, ...t17, ...ell }}>{name}</span>
        {c.under && <span style={{ flex: 'none', height: 24, padding: '0 10px', boxSizing: 'border-box', borderRadius: 12, background: T.dng, color: '#FFFFFF', display: 'inline-flex', alignItems: 'center', fontSize: 13, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap' }}>Buy now</span>}
        {onCtl && (
          <button type="button" className="bare s2-cg" onClick={onCtl} aria-label={all ? 'Controls for every name' : `${name} controls`} title={all ? 'Controls for every name' : `${name} controls`}
            style={{ position: 'relative', zIndex: 2, flex: 'none', width: 40, height: 40, margin: '-6px -10px -6px -4px', borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: T.ink, background: 'transparent', border: 0, padding: 0 }}>
            <SliderIcon />
          </button>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, whiteSpace: 'nowrap' }}>
        <span style={hero}>{all ? `${c.names} names` : f2(c.price)}</span>
        {!all && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: T.mu }}>
            <svg width="11" height="11" viewBox="0 0 10 10" aria-hidden="true" style={{ flex: 'none', transform: c.chg < 0 ? 'rotate(180deg)' : 'none' }}><path d="M5 8.6V1.8M1.9 4.8L5 1.8l3.1 3" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>
            {A(c.chg).toFixed(1)}%
          </span>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 16 }}>
        {cells.map(([l, v, red]) => (
          <div key={l} style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <span style={{ ...t13, ...ell }}>{l}</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 17, lineHeight: '22px', fontWeight: 500, whiteSpace: 'nowrap', color: red ? T.red : T.ink }}>{red && <Dot c={T.red} s={7} />}{v}</span>
          </div>
        ))}
      </div>
      <span style={{ marginTop: 'auto', ...t13, ...ell }}>{foot}</span>
    </div>
  );
}
function NameRow({ cards, tk, setTk, narrow, mask, onCtl }: { cards: J[]; tk: string; setTk: (k: string) => void; narrow: boolean; mask: (s: string) => string; onCtl?: (k: string | null) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState<[boolean, boolean]>([true, true]);
  const w = narrow ? 280 : 320, step = w + 16;
  const measure = useCallback(() => {
    const el = row.current;
    if (!el) return;
    const s = el.scrollLeft, max = el.scrollWidth - el.clientWidth;
    setEnds((e) => { const n: [boolean, boolean] = [s <= 1, s >= max - 1]; return e[0] === n[0] && e[1] === n[1] ? e : n; });
  }, []);
  useEffect(() => {
    measure();
    const el = row.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, cards.length]);
  const go = (d: number) => {
    const el = row.current;
    if (!el) return;
    el.scrollTo({ left: Math.round((el.scrollLeft + d * step) / step) * step });
  };
  const fade = (a: boolean, b: boolean) => (!a && !b ? 'none'
    : `linear-gradient(to right, ${a ? 'transparent 0, #000 32px' : '#000 0'}, ${b ? '#000 calc(100% - 32px), transparent 100%' : '#000 100%'})`);
  const mk = fade(!ends[0], !ends[1]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
      <div ref={row} onScroll={measure} role="group" aria-label="Names" className="s2-row"
        style={{ display: 'flex', alignItems: 'stretch', gap: 16, overflowX: 'auto', margin: narrow ? '0 -20px' : 0, padding: narrow ? '0 20px' : 0, WebkitMaskImage: mk, maskImage: mk }}>
        {cards.map((c) => (
          <NameCard key={c.k} c={c} on={tk === c.k} w={w} mask={mask} pick={() => setTk(tk === c.k && c.k !== 'all' ? 'all' : c.k)}
            onCtl={onCtl ? () => onCtl(c.k === 'all' ? null : c.k) : undefined} />
        ))}
      </div>
      {!narrow && !(ends[0] && ends[1]) && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 4, margin: '8px -4px -12px 0' }}>
          {([[-1, 'Earlier names', ends[0], 'M8.5 3L4.5 7l4 4'], [1, 'More names', ends[1], 'M5.5 3l4 4-4 4']] as const).map(([d, al, off, p]) => (
            <button key={d} type="button" className="bare" onClick={() => go(d)} aria-label={al} disabled={off}
              style={{ cursor: off ? 'default' : 'pointer', width: 44, height: 44, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: T.ink, opacity: off ? 0.35 : 1, transition: 'opacity .2s ease', background: 'transparent', border: 0, padding: 0 }}>
              <span style={{ width: 36, height: 36, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: T.cA }}>
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d={p} style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── To buy (§2.4) ── */
function BuyBody({ c, day, mask }: { c: J; day: string; mask: (s: string) => string }) {
  const opts: { t: string; c: string; m: string }[] = [];
  if (c.shares) opts.push({ t: `${cm(c.shares.n)} shares`, c: mask(kC(c.shares.cost)), m: `at ${f2(c.shares.price)}` });
  if (c.calls) opts.push({ t: contract(c.calls.n, c.calls.K, 'call'), c: mask(kC(c.calls.cost)), m: `${mdy(c.calls.ex, day)} · ${(+c.calls.delta).toFixed(2)} delta · ${f2(c.calls.price)} each` });
  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <NameLine k={c.k} name={c.name} right={c.kind === 'more' ? `Since ${at12(c.since)}` : undefined} />
        {c.kind === 'more' && <span style={t17}>{c.title}</span>}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><span style={hero}>{cm(c.delta)}</span><span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500, color: T.ink2 }}>delta</span></span>
          <span style={t15p}>{c.line}</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {opts.map((o, i) => (
          <div key={o.t} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {i > 0 && <span style={{ marginBottom: 14, fontSize: 13, lineHeight: '16px', fontWeight: 500, color: T.mu }}>or</span>}
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}><span style={{ minWidth: 0, ...t17 }}>{o.t}</span><span style={{ flex: 'none', ...t17 }}>{o.c}</span></div>
            <span style={{ ...t15m, textWrap: 'pretty' } as CSSProperties}>{o.m}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
function BuyCard({ c, day, mask }: { c: J; day: string; mask: (s: string) => string }) {
  if (c.kind === 'now') {
    return (
      <div data-ib="0" style={{ boxSizing: 'border-box', borderRadius: 24, overflow: 'hidden', background: T.cB, boxShadow: `inset 0 0 0 1.5px ${T.dng}`, display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '12px 24px 13px', background: T.dng, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '2px 12px' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, lineHeight: '20px', fontWeight: 700, whiteSpace: 'nowrap' }}>
            <span style={{ position: 'relative', flex: 'none', width: 8, height: 8 }}>
              <span data-ib-pulse="1" style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: '#FFFFFF' }} />
              <span style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: '#FFFFFF' }} />
            </span>Buy now
          </span>
          <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, whiteSpace: 'nowrap' }}>Since {at12(c.since)}</span>
        </div>
        <BuyBody c={c} day={day} mask={mask} />
      </div>
    );
  }
  if (c.kind === 'more') return <div data-ib="0" style={{ boxSizing: 'border-box', borderRadius: 24, background: T.cB }}><BuyBody c={c} day={day} mask={mask} /></div>;
  return (
    <div data-ib="0" style={{ boxSizing: 'border-box', padding: 24, borderRadius: 24, background: T.cB, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <NameLine k={c.k} name={c.name} right={`Since ${at12(c.since)}`} />
      <span style={{ display: 'flex', alignItems: 'center', gap: 8, ...t17 }}><Dot c={T.grn} />{c.done ? 'Bought today' : 'Time to buy'}</span>
      <span style={t15p}>{c.line}</span>
      {c.sub && !c.done && <span style={{ ...t13, lineHeight: '17px' }}>{c.sub}</span>}
    </div>
  );
}

/* ── To sell (§2.5) ── */
interface Step { k: string; t: string; amt: string; m: string; mark: 'red' | 'do' | 'wait'; tc: string; bar?: { sold: number; left: number; waiting: boolean }; ex: string[] }
const lockIcon = (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="5.2" width="8" height="5.6" rx="1.4" style={{ fill: 'currentColor' }} /><path d="M3.9 5.2V3.9a2.1 2.1 0 0 1 4.2 0v1.3" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.4 }} /></svg>
);
const hatch = `repeating-linear-gradient(-45deg, ${T.wk} 0 2px, transparent 2px 5px)`;
function ToDo({ steps, num }: { steps: Step[]; num: boolean }) {
  const MK = { red: [T.red, '#FFFFFF', 'none'], do: [T.ink, T.cB, 'none'], wait: ['transparent', T.ink2, `1.5px dashed ${T.lock}`] } as const;
  return (
    <div style={{ borderRadius: 16, background: T.tint, display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 14px 0' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>To do</span>
        {num && <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, color: T.mu }}>In order</span>}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', padding: '12px 12px 16px' }}>
        {steps.map((s, i) => {
          const last = i === steps.length - 1, mk = MK[s.mark];
          return (
            <div key={s.k} style={{ display: 'grid', gridTemplateColumns: num ? '24px minmax(0,1fr)' : 'minmax(0,1fr)', columnGap: 12,
              borderTop: !num && i ? `1px solid ${T.hl}` : 'none', paddingTop: !num && i ? 14 : 0, marginTop: !num && i ? 14 : 0 }}>
              {num && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <span style={{ flex: 'none', boxSizing: 'border-box', width: 24, height: 24, marginTop: -1, borderRadius: '50%', background: mk[0], border: mk[2], color: mk[1], display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, lineHeight: '16px', fontWeight: 700 }}>
                    {s.mark === 'wait' ? lockIcon : i + 1}
                  </span>
                  {!last && <span style={{ flex: '1 1 auto', width: 2, margin: '4px 0', borderRadius: 1, background: T.trk }} />}
                </div>
              )}
              <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4, paddingBottom: num && !last ? 20 : 0 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ minWidth: 0, ...t17, color: s.tc, textWrap: 'pretty' } as CSSProperties}>{s.t}</span>
                  <span style={{ flex: 'none', whiteSpace: 'nowrap', ...t17, color: s.tc }}>{s.amt}</span>
                </div>
                {s.m && <span style={{ ...t15m, textWrap: 'pretty' } as CSSProperties}>{s.m}</span>}
                {s.bar && (
                  <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div role="progressbar" aria-label={`${s.bar.sold} of ${s.bar.sold + s.bar.left} sold`} aria-valuenow={s.bar.sold} aria-valuemin={0} aria-valuemax={s.bar.sold + s.bar.left}
                      style={{ display: 'grid', gridTemplateColumns: [s.bar.sold, s.bar.left].filter((x) => x > 0).map((x) => `minmax(8px,${x}fr)`).join(' '), gap: 3 }}>
                      {s.bar.sold > 0 && <span style={{ display: 'block', height: 8, borderRadius: 4, background: s.bar.waiting ? T.ink2 : T.ink }} />}
                      {s.bar.left > 0 && <span style={{ display: 'block', height: 8, borderRadius: 4, background: s.bar.waiting ? 'transparent' : T.wk, backgroundImage: s.bar.waiting ? hatch : 'none', boxShadow: s.bar.waiting ? `inset 0 0 0 1px ${T.wk}` : 'none' }} />}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, fontSize: 13, lineHeight: '16px', fontWeight: 400, color: T.mu }}>
                      <span><span style={{ fontWeight: 600, color: s.tc }}>{s.bar.sold}</span> sold</span>
                      <span><span style={{ fontWeight: 600, color: s.tc }}>{s.bar.left}</span> {s.bar.waiting ? 'waiting' : 'to sell'}</span>
                    </div>
                  </div>
                )}
                {s.ex.map((e) => <span key={e} style={{ marginTop: 2, fontSize: 13, lineHeight: '16px', fontWeight: 400, color: T.mu, textWrap: 'pretty' } as CSSProperties}>{e}</span>)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
/** One date's To do steps: a buy first when part of the sale waits on it (red disc), a buy-back first when the sale
    sells again after it, then the sales; numbered only when the order matters (227a). */
function stepsOf(d: J, buy: J | null, mask: (s: string) => string): { steps: Step[]; num: boolean } {
  const steps: Step[] = [];
  const short = Number(d.short ?? 0);
  if (buy && short > 0) {
    const alt = buy.calls ? `or ${contract(buy.calls.n, buy.calls.K, 'call')}` : '';
    steps.push({ k: 'buy', mark: 'red', tc: T.ink, t: buy.shares ? `Buy ${cm(buy.shares.n)} ${buy.name} shares` : `Buy ${contract(buy.calls.n, buy.calls.K, 'call')}`,
      amt: mask(kC(buy.shares ? buy.shares.cost : buy.calls.cost)), m: buy.shares ? alt : '', ex: [buy.line] });
  }
  for (const s of d.steps as J[]) {
    if (s.kind === 'buyback') { steps.push({ k: `b${s.K}`, mark: 'do', tc: T.ink, t: `Buy back ${contract(s.n, s.K, s.type)}`, amt: mask(mC(s.amount)), m: s.line, ex: [] }); continue; }
    const ex: string[] = [];
    if (s.sizeLine) ex.push(s.sizeLine);
    if (s.keep) ex.push(`Keeps ${s.keep} for later in the day`);
    if (d.rounds && d.after && s.type === 'call') ex.push(`Takes ${d.lab} to ${mask(kC(d.after.made))}`);
    steps.push({ k: `s${s.type}${s.K}`, mark: s.wait ? 'wait' : 'do', tc: s.wait ? T.ink2 : T.ink, t: `Sell ${contract(s.n, s.K, s.type)}`, amt: mask(`+${kC(s.credit)}`),
      m: s.wait ? `Opens after the buy-back · ${f2(s.mid)} each` : `${f2(s.mid)} each · ${s.how}`,
      bar: s.sold > 0 ? { sold: s.sold, left: s.n, waiting: !!s.wait } : undefined, ex });
  }
  if (short > 0 && d.plan?.K) {
    steps.push({ k: 'short', mark: buy ? 'wait' : 'do', tc: T.ink2, t: `Sell ${short} more $${kf(d.plan.K)} calls`, amt: mask(`+${kC(short * d.plan.mid * 100)}`),
      m: `Opens after the buy · ${f2(d.plan.mid)} each`, ex: [] });
  }
  const num = steps.length > 1 && (steps.some((s) => s.k === 'buy') || (d.steps as J[]).some((s) => s.kind === 'buyback'));
  return { steps, num };
}
function Rounds({ d, mask }: { d: J; mask: (s: string) => string }) {
  const rows: { k: string; t: string; m: string; v: string; l: string }[] = [];
  const bk = new Map<string, J>();
  for (const b of d.banked as J[]) { const k = `${b.type}${b.K}${b.day}`; const o = bk.get(k); if (o) { o.n += b.n; o.kept += b.kept; } else bk.set(k, { ...b }); }
  for (const [k, b] of bk) rows.push({ k: `h${k}`, t: contract(b.n, b.K, b.type), m: 'Sold, then bought back', v: mask(kC(b.kept)), l: b.kept < 0 ? 'lost' : 'kept' });
  for (const w of d.working as J[]) rows.push({ k: `w${w.type}${w.K}`, t: contract(w.n, w.K, w.type), m: `Sold · ${w.keptPct}% kept so far`, v: mask(kC(w.premium)), l: 'working' });
  const bbStep = (d.steps as J[]).some((s) => s.kind === 'buyback');
  for (const x of d.closing as J[]) rows.push({ k: `c${x.type}${x.K}`, t: contract(x.n, x.K, x.type), m: `Sold at ${f2(x.at)}${bbStep ? ' · buy back in step 1' : ` · ${x.keptPct}% kept · to close`}`, v: mask(kC(x.premium)), l: 'working' });
  for (const x of d.soldToday as J[]) rows.push({ k: `s${x.type}${x.K}${x.at}`, t: contract(x.n, x.K, x.type), m: `Sold today at ${f2(x.px)}`, v: mask(kC(x.credit)), l: 'working' });
  const a = d.after;
  const sub = [a.buyBack ? `−${kC(a.buyBack)} to buy back` : '', ...(d.steps as J[]).filter((s) => s.kind === 'sell').map((s) => `+${kC(s.credit)} from the ${contract(s.n, s.K, s.type)}`)].filter(Boolean).join(' · ');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}><span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{d.lab} so far</span><span style={{ flex: 'none', fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{mask(kC(d.made))}</span></div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {rows.map((r) => (
          <div key={r.k} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', columnGap: 12, alignItems: 'start' }}>
            <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, color: T.ink2 }}>{r.t}</span><span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{r.m}</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' }}>{r.v}</span><span style={{ ...t13, whiteSpace: 'nowrap' }}>{r.l}</span></div>
          </div>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', columnGap: 12, alignItems: 'start', paddingTop: 14, borderTop: `1px solid ${T.hl}` }}>
        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>After this sale</span><span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{mask(sub)}</span></div>
        <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' }}>{mask(kC(a.made))}</span>
      </div>
    </div>
  );
}
function DateInfo({ d, mask }: { d: J; mask: (s: string) => string }) {
  const groups: { h: string; rows: { a: string; b: string }[] }[] = [];
  const G = (h: string, rows: { a: string; b: string }[]) => { if (rows.length) groups.push({ h, rows }); };
  if (!(d.rounds && d.after)) {
    G('Working', (d.working as J[]).map((w) => ({ a: contract(w.n, w.K, w.type), b: `kept ${w.keptPct}%` })));
    G('Sold today', (d.soldToday as J[]).map((x) => ({ a: contract(x.n, x.K, x.type), b: `${f2(x.px)}${x.at ? ` · ${at12(x.at)}` : ''}` })));
    if (!(d.steps as J[]).some((s) => s.kind === 'buyback')) G('To close', (d.closing as J[]).map((x) => ({ a: contract(x.n, x.K, x.type), b: `day ${x.day} of 2 · kept ${x.keptPct}%` })));
    const bk = new Map<string, J>();
    for (const b of d.banked as J[]) { const k = `${b.type}${b.K}`; const o = bk.get(k); if (o) { o.n += b.n; o.kept += b.kept; } else bk.set(k, { ...b }); }
    G('On this date', [...bk.values()].map((b) => ({ a: `Bought back ${contract(b.n, b.K, b.type)}`, b: mask(`${b.kept < 0 ? 'lost' : 'kept'} ${kC(b.kept)}`) })));
  }
  const notes = d.notes as J[];
  if (!groups.length && !notes.length) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {groups.map((g) => (
        <div key={g.h} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, color: T.mu }}>{g.h}</span>
          {g.rows.map((r, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
              <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 400, color: T.ink2 }}>{r.a}</span>
              <span style={{ flex: 'none', ...t15m, whiteSpace: 'nowrap' }}>{r.b}</span>
            </div>
          ))}
        </div>
      ))}
      {notes.map((n) => (
        <div key={n.tag + n.text} style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
          <span style={{ flex: 'none', padding: '2px 8px', borderRadius: 6, background: T.tint, fontSize: 13, lineHeight: '16px', fontWeight: 600, color: T.ink }}>{n.tag}</span>
          <span style={{ minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 400, color: T.ink2, textWrap: 'pretty' } as CSSProperties}>{n.text}.</span>
        </div>
      ))}
    </div>
  );
}
/** If NVDA moves (227f): +30% to −30%, Safe to drawn where it falls, a Now row between +10% and −10%. */
function Ladder({ c, mask }: { c: J; mask: (s: string) => string }) {
  const lad = (c.ladder ?? []) as { m: number; v: number }[];
  if (!lad.length) return null;
  const mx = Math.max(1, ...lad.map((r) => A(r.v)));
  const sf = +c.safe.pct, line = +c.up, under = !!c.safe.under;
  type R = { k: string; kind: 'm' | 'now' | 's'; m?: number; v?: number };
  const rows: R[] = [];
  let inS = false;
  const safeRow: R = { k: 'safe', kind: 's' };
  for (const r of lad.filter((x) => x.m > 0).sort((a, b) => b.m - a.m)) { if (!inS && sf > r.m * 100) { rows.push(safeRow); inS = true; } rows.push({ k: `m${r.m}`, kind: 'm', m: r.m, v: r.v }); }
  if (!inS) rows.push(safeRow);
  rows.push({ k: 'now', kind: 'now' });
  for (const r of lad.filter((x) => x.m < 0).sort((a, b) => b.m - a.m)) rows.push({ k: `m${r.m}`, kind: 'm', m: r.m, v: r.v });
  const steps = (c.dates as J[]).flatMap((d) => (d.steps as J[]).filter((s) => s.kind === 'sell'));
  // Nothing left to sell (SpaceX on 8 Dec 2026: every date held its share, the card shown for today's sale): no
  // "Delta sold −0" or "This sale $0"; the ladder is the book as it stands (Nik: "Book now"). Both facts count calls
  // only, so they show only with a call to sell.
  const calls = steps.filter((s) => s.type === 'call');
  const facts: [string, string][] = calls.length ? [['Delta sold', `−${cm(Math.round(c.deltaSold / 10) * 10)}`], [`${calls.length > 1 ? 'These sales' : 'This sale'} at +${line}%`, mask(mC(c.saleAtUp))]] : [];
  const bookLab = steps.length ? 'Overall book after this sale' : 'Overall book now';
  const title = `If ${c.name} moves`;
  return (
    <div role="group" aria-label={title} style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingTop: 20, borderTop: `1px solid ${T.hl}` }}>
      <span style={t17}>{title}</span>
      {facts.length > 0 && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 12 }}>
        {facts.map(([l, v]) => (
          <div key={l} style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, color: T.mu }}>{l}</span><span style={{ ...t17, whiteSpace: 'nowrap' }}>{v}</span></div>
        ))}
      </div>}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, color: T.mu }}>{bookLab}</span>
        <div role="table" aria-label={`${bookLab}: ${lad.map((r) => `${r.m > 0 ? 'up' : 'down'} ${A(Math.round(r.m * 100))}%, ${mC(r.v)}`).join('; ')}`} style={{ display: 'flex', flexDirection: 'column' }}>
          {rows.map((r) => {
            if (r.kind === 'now') return (
              <div key={r.k} style={{ display: 'grid', gridTemplateColumns: '48px minmax(0,1fr) 76px', columnGap: 12, alignItems: 'center', height: 28 }}>
                <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, color: T.mu }}>Now</span>
                <span style={{ display: 'block', height: 1, background: T.trk }} />
                <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, color: T.mu, textAlign: 'right' }}>{f2(c.price)}</span>
              </div>
            );
            if (r.kind === 's') {
              const lc = under ? T.red : T.ink2;
              return (
                <div key={r.k} style={{ display: 'flex', alignItems: 'center', gap: 10, height: 28 }}>
                  <span style={{ flex: '1 1 auto', borderTop: `1.5px dashed ${lc}` }} />
                  <span style={{ flex: 'none', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap', color: lc }}>
                    {under && <Dot c={T.red} s={7} />}{c.safe.capped ? `Safe past +${sf}%` : `Safe to +${sf}% · ${f2(c.safe.price)}`}
                  </span>
                </div>
              );
            }
            const m = Math.round(r.m! * 100), v = r.v!, w = (A(v) / mx) * 50, isL = m === line;
            return (
              <div key={r.k} role="row" style={{ display: 'grid', gridTemplateColumns: '48px minmax(0,1fr) 76px', columnGap: 12, alignItems: 'center', height: 32 }}>
                <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: isL ? 600 : 400, color: isL ? T.ink : T.mu }}>{m > 0 ? '+' : '−'}{A(m)}%</span>
                <span style={{ position: 'relative', display: 'block', height: 32 }}>
                  <span style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, background: T.trk }} />
                  <span style={{ position: 'absolute', top: 12, left: `${(v >= 0 ? 50 : 50 - w).toFixed(2)}%`, width: `${Math.max(0.8, w).toFixed(2)}%`, height: 8, borderRadius: 2, background: v >= 0 ? T.ink : T.wk }} />
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: 6, fontSize: 15, lineHeight: '20px', fontWeight: 500, whiteSpace: 'nowrap' }}>
                  {isL && v < 0 && <Dot c={T.red} s={7} />}{mask(mC(v))}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
function SellCard({ c, buy, mask }: { c: J; buy: J | null; mask: (s: string) => string }) {
  const ds = c.dates as J[];
  const [pick, setPick] = useState<string | null>(null);
  const sel = ds.find((d) => d.ex === pick) ?? ds[c.open] ?? ds[0];
  const { steps, num } = sel ? stepsOf(sel, buy, mask) : { steps: [], num: false };
  const rounds = !!(sel?.rounds && sel?.after);
  const info = sel ? <DateInfo d={sel} mask={mask} /> : null;
  const hasInfo = !!sel && ((sel.notes as J[]).length > 0 || (!rounds && ((sel.working as J[]).length + (sel.soldToday as J[]).length + (sel.closing as J[]).length + (sel.banked as J[]).length > 0)));
  const showLadder = (c.ladder?.length ?? 0) > 0 && (c.hero > 0 || c.made > 0 || c.size?.acts);
  const erDate = ds.find((d) => d !== sel && (d.notes as J[]).some((n) => n.tag === 'Earnings') && (d.steps as J[]).some((s) => s.kind === 'sell'));
  const waitsBuy = c.caption === 'waits on the buy';
  const cols = ds.length === 4 ? 2 : Math.max(1, Math.min(3, ds.length));
  return (
    <div data-ib="0" style={{ boxSizing: 'border-box', padding: 24, borderRadius: 24, background: T.cB, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <NameLine k={c.k} name={c.name} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ ...hero, color: c.dim ? T.ink2 : T.ink }}>{mask(mC(c.hero))}</span>
          <span style={t15m}>{c.caption}</span>
        </div>
        {/* the mood (Nik, 8 Dec 2026): Careful, Normal or Lean in, the size, and when */}
        {c.mood && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{c.mood.key} · {c.mood.pct}%</span>
            <span style={t15p}>{c.mood.why}{c.mood.tide ? ` ${c.mood.tide}` : ''}</span>
          </div>
        )}
        {waitsBuy && <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, lineHeight: '20px', fontWeight: 500 }}><Dot c={T.red} />Calls wait on the buy</span>}
      </div>
      {ds.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, color: T.mu }}>Made so far</span><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{mask(kC(c.made))}</span></div>
          <div role="group" aria-label={`${c.name} dates`} style={{ display: 'grid', gridTemplateColumns: `repeat(${cols},minmax(0,1fr))`, gap: 8 }}>
            {ds.map((d) => {
              const on = d === sel, red = !!d.waits || Number(d.short ?? 0) > 0 || d.status === 'Waits';
              return (
                <button key={d.ex} type="button" className="bare s2-tap" onClick={() => setPick(d.ex)} aria-pressed={on}
                  aria-label={`${d.lab}, made ${kC(d.made)}, ${d.status}${d.need ? ', needs you' : ''}`}
                  style={{ cursor: 'pointer', minWidth: 0, boxSizing: 'border-box', padding: '12px 2px 13px', borderRadius: 16, border: 0, background: on ? T.on : T.tint, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', font: 'inherit', color: 'inherit' }}>
                  <span style={{ maxWidth: '100%', fontSize: 13, lineHeight: '16px', fontWeight: 500, letterSpacing: '-.01em', color: on ? T.onInk : T.mu, overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.lab}</span>
                  <span style={{ marginTop: 4, fontSize: 22, lineHeight: '28px', fontWeight: 700, letterSpacing: '-.02em', color: on ? T.onInk : d.made ? T.ink : T.mu }}>{mask(kC(d.made))}</span>
                  <span style={{ maxWidth: '100%', marginTop: 6, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 13, lineHeight: '16px', fontWeight: 500, color: on ? T.onInk : d.need ? T.ink : T.mu }}>
                    {(d.need || red) && <Dot c={red ? T.red : on ? T.onInk : T.ink} s={6} />}
                    <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{d.status}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {sel && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {steps.length > 0 && <ToDo steps={steps} num={num} />}
          {rounds && <Rounds d={sel} mask={mask} />}
          {info}
          {!steps.length && !rounds && !hasInfo && <span style={t15m}>Nothing on this date yet.</span>}
        </div>
      )}
      {showLadder && <Ladder c={c} mask={mask} />}
      {erDate && c.earnings && <span style={{ fontSize: 15, lineHeight: '22px', fontWeight: 500, textWrap: 'pretty' } as CSSProperties}>{c.earnings.label}, {c.earnings.when}. Before {erDate.lab}.</span>}
    </div>
  );
}
function DropCard({ d, day, mask }: { d: J; day: string; mask: (s: string) => string }) {
  return (
    <div data-ib="0" style={{ boxSizing: 'border-box', padding: 24, borderRadius: 24, background: T.cB, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <NameLine k={d.k} name={d.name} right={`Since ${at12(d.at)}`} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={hero}>{mask(mC(d.credit))}</span><span style={t15m}>puts after the drop · {d.line}</span></div>
      </div>
      <ToDo num={false} steps={[{ k: 'drop', mark: 'do', tc: T.ink, t: `Sell ${contract(d.n, d.K, 'put')}`, amt: mask(`+${kC(d.credit)}`), m: `${mdy(d.ex, day)} · ${f2(d.mid)} each`, ex: [] }]} />
    </div>
  );
}

/* ── To close (§2.6) ── */
function CloseCard({ c, mask }: { c: J; mask: (s: string) => string }) {
  const t = contract(c.n, c.K, c.type);
  const kind = c.kind === 'early' ? `Day ${c.day} of ${c.of}` : 'Expires today';
  const nx = c.resale ? { t: c.resale.text, m: mask(`${md(c.ex)} kept ${kC((c.at - c.now) * c.n * 100)}`) } : null;
  const Next = nx && (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingTop: c.due ? 20 : 16, borderTop: `1px solid ${T.hl}` }}>
      <span style={{ fontSize: 15, lineHeight: '22px', fontWeight: 600, textWrap: 'pretty' } as CSSProperties}>{nx.t}</span>
      <span style={t15p}>{nx.m}</span>
    </div>
  );
  if (c.due) {
    const m4 = `to buy back ${t} · ${c.kind === 'expiring' ? (c.itm ? 'in the money' : 'near the strike') : `kept ${c.keptPct}%`}`;
    return (
      <div data-ib="1" style={{ boxSizing: 'border-box', borderRadius: 24, overflow: 'hidden', background: T.cB, display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '12px 24px 13px', background: T.on, color: T.onInk, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '2px 12px' }}>
          <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 700, whiteSpace: 'nowrap' }}>{c.band}</span>
          <span style={{ fontSize: 13, lineHeight: '16px', fontWeight: 500, whiteSpace: 'nowrap' }}><Until mins={c.deadlineMins} /></span>
        </div>
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <NameLine k={c.k} name={c.name} right={kind} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={hero}>{mask(kC(c.buyBack ?? 0))}</span><span style={t15p}>{m4}</span></div>
          </div>
          {Next}
        </div>
      </div>
    );
  }
  const m4 = c.kind === 'early' ? `${md(c.ex)} · ${f2(c.at)} → ${f2(c.now)} · kept ${c.keptPct}%` : `${c.name} ${f2(c.price)} · ${c.itm ? 'in the money' : 'out of the money'}`;
  const act = c.kind === 'early' ? `Buy back ${kC(c.buyBack)}` : c.itm ? `Buy back ${kC(c.buyBack ?? 0)}` : `Keep ${kC(c.keep ?? 0)}`;
  const by = c.kind === 'early' ? c.by : c.itm ? 'Before 4:00 PM' : 'At 4:00 PM';
  return (
    <div data-ib="1" style={{ boxSizing: 'border-box', padding: '20px 24px 22px', borderRadius: 24, background: T.cB, display: 'flex', flexDirection: 'column', gap: 16 }}>
      <NameLine k={c.k} name={c.name} right={kind} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={t17}>{t}</span><span style={t15p}>{m4}</span></div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '4px 12px', flexWrap: 'wrap' }}><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{mask(act)}</span><span style={t15m}>{by}</span></div>
      {Next}
    </div>
  );
}

/* ── Working and Banked (§2.7) ── */
function Working({ w }: { w: J }) {
  const rows = w.rows as J[];
  if (!rows.length) return <Empty r={20}>None</Empty>;
  return (
    <div data-ib="2" style={{ boxSizing: 'border-box', padding: '0 20px', borderRadius: 20, background: T.cB, display: 'flex', flexDirection: 'column' }}>
      {rows.map((r, i) => (
        <div key={`${r.k}${r.ex}${r.K}${r.type}`} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '14px 0 15px', borderTop: `1px solid ${i ? T.hl : 'transparent'}` }}>
          <Logo t={r.k} size={20} />
          <span style={{ flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, color: T.ink2 }}>{contract(r.n, r.K, r.type)}</span>
            <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 400, color: T.mu, textWrap: 'pretty' } as CSSProperties}>
              {r.name} · {r.lab} · {r.itm
                ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Dot c={T.red} s={7} />In the money</span>
                : <span style={{ color: r.low ? T.red : T.mu }}>{r.sd} SD</span>}
            </span>
          </span>
          <span style={{ flex: 'none', fontSize: 15, lineHeight: '20px', fontWeight: 500, color: T.ink2 }}>{pct(r.keptPct)}</span>
        </div>
      ))}
    </div>
  );
}
function Banked({ b, mask }: { b: J; mask: (s: string) => string }) {
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const groups = b.groups as J[];
  if (!groups.length) return <Empty r={20}>None yet</Empty>;
  return (
    <div data-ib="3" style={{ boxSizing: 'border-box', padding: '0 20px', borderRadius: 20, background: T.cB, display: 'flex', flexDirection: 'column' }}>
      {groups.map((g, i) => {
        const o = !!open[g.k];
        return (
          <div key={g.k} style={{ display: 'flex', flexDirection: 'column', borderTop: `1px solid ${i ? T.hl : 'transparent'}` }}>
            <button type="button" className="bare s2-tap" onClick={() => setOpen((x) => ({ ...x, [g.k]: !o }))} aria-expanded={o} aria-label={`${g.name}, ${mC(g.total)} banked this week`}
              style={{ cursor: 'pointer', boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, padding: '6px 0', background: 'transparent', border: 0, font: 'inherit', color: 'inherit', textAlign: 'left' }}>
              <Logo t={g.k} size={20} />
              <span style={{ flex: '1 1 auto', minWidth: 0, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: T.ink2, ...ell }}>{g.name}</span>
              <span style={{ flex: 'none', fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' }}>{mask(mC(g.total))}</span>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{ flex: 'none', color: T.mu, transform: o ? 'rotate(180deg)' : 'none', transition: 'transform .2s ease' }}><path d="M2.5 4.5L6 8l3.5-3.5" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>
            </button>
            {o && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '0 0 16px 30px' }}>
                {(g.legs as J[]).map((l, j) => (
                  <div key={j} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '2px 8px', alignItems: 'baseline' }}>
                    <span style={{ minWidth: 0, fontSize: 13, lineHeight: '17px', fontWeight: 500, color: T.ink2 }}>{contract(l.qty, l.strike, l.type)}</span>
                    <span style={{ fontSize: 13, lineHeight: '17px', fontWeight: 500, color: T.ink2 }}>{mask(mC(l.kept))}</span>
                    <span style={{ gridColumn: '1 / -1', ...t13 }}>{md(l.expiry)} · {l.how}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ── the board ── */
function Who({ who, dayLab }: { who: string; dayLab: string }) {
  const n = useNY(15_000);
  return <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 400, color: T.mu }}>{who} · {dayLab} · {clock12(n)}</span>;
}
export const Board2 = memo(function Board2({ data, at, narrow, tk, setTk, mask, onCtl }: {
  data: J; at: number; narrow: boolean; tk: string; setTk: (k: string) => void; mask: (s: string) => string; onCtl?: (k: string | null) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const inc = (k: string) => tk === 'all' || tk === k;
  const names = (data.names ?? []) as J[];
  const cards = [{ k: 'all', ...data.all }, ...names];
  const buyAll = useStable(((data.toBuy?.cards ?? []) as J[]).filter((c) => inc(c.k)), (c) => `${c.k}:${c.kind}`);
  const buyNow = buyAll.filter((c) => c.kind !== 'time'), buyTime = buyAll.filter((c) => c.kind === 'time');
  const sell = useStable(((data.toSell?.cards ?? []) as J[]).filter((c) => inc(c.k)), (c) => c.k);
  const drops = ((data.toSell?.drops ?? []) as J[]).filter((d) => inc(d.k));
  const closeAll = useStable(((data.toClose?.cards ?? []) as J[]).filter((c) => inc(c.k)), (c) => `${c.k}${c.kind}${c.K}${c.type}${c.ex}`);
  const close = [...closeAll.filter((c) => c.due), ...closeAll.filter((c) => !c.due)];
  const work = { ...data.working, rows: ((data.working?.rows ?? []) as J[]).filter((r) => inc(r.k)) };
  const bank = { ...data.banked, groups: ((data.banked?.groups ?? []) as J[]).filter((g) => inc(g.k)) };
  useEntrance(root, `${tk}|${buyAll.length}|${sell.length}|${close.length}|${work.rows.length}|${bank.groups.length}`);
  const buyOf = (k: string) => buyNow.find((c) => c.k === k) ?? null;

  const buyNames = buyNow.map((c) => c.name);
  const buySum = buyNames.length > 2 ? `${buyNames.length} names` : buyNames.length ? buyNames.join(' · ') : buyTime.length ? `Time to buy · ${buyTime.map((c) => c.name).join(' · ')}` : 'None';
  const sellLeft = sell.reduce((a, c) => a + (c.dim ? 0 : c.hero), 0) + drops.reduce((a, d) => a + d.credit, 0);
  const sellSum = sellLeft > 0 ? mask(`${kC(sellLeft)} left to sell`) : sell.some((c) => c.caption === 'sold') ? 'All sold' : 'None today';
  const closeTot = close.reduce((a, c) => a + (c.kind === 'expires' && !c.itm ? 0 : c.buyBack ?? 0), 0);
  const closeSum = close.length ? (closeTot > 0 ? mask(`${kC(closeTot)} to buy back`) : `${close.length} expiring today`) : 'None today';
  const workTot = work.rows.reduce((a: number, r: J) => a + (r.toGo ?? 0), 0);
  const bankTot = bank.groups.reduce((a: number, g: J) => a + g.total, 0);
  const sides = 'max(48px, calc((100% - 1440px) / 2 + 48px))';

  return (
    <div ref={root} style={{ boxSizing: 'border-box', width: '100%', fontVariantNumeric: 'tabular-nums', display: 'flex', flexDirection: 'column', color: T.ink }}>
      <div style={{ boxSizing: 'border-box', background: T.bA, padding: narrow ? '92px 20px 32px' : `128px ${sides} 56px`, display: 'flex', flexDirection: 'column', gap: narrow ? 32 : 40, minWidth: 0 }}>
        <div style={{ display: 'flex', flexDirection: narrow ? 'column' : 'row', alignItems: narrow ? 'flex-start' : 'baseline', gap: narrow ? 2 : '4px 20px', flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: narrow ? 34 : 48, lineHeight: narrow ? '40px' : '52px', fontWeight: 700, letterSpacing: '-.03em' }}>Sundial</h1>
          <Who who={data.who} dayLab={data.dayLab} />
        </div>
        <NameRow cards={cards} tk={tk} setTk={setTk} narrow={narrow} mask={mask} onCtl={onCtl} />
      </div>
      <div style={{ boxSizing: 'border-box', background: T.bB, padding: narrow ? '36px 20px 64px' : '64px 0 96px', minWidth: 0 }}>
        <div className="s2-grid" style={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0,1fr)' : 'minmax(264px,1.1fr) minmax(300px,1.3fr) minmax(264px,1.1fr) minmax(224px,.9fr)',
          gap: narrow ? 40 : 24, alignItems: 'start', overflowX: narrow ? 'visible' : 'auto', padding: narrow ? 0 : '0 72px 8px' }}>
          <section aria-label="To buy" style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
            <ColHead title="To buy" sum={buySum} />
            {buyNow.map((c) => <BuyCard key={`${c.k}:${c.kind}`} c={c} day={data.day} mask={mask} />)}
            {buyTime.map((c) => <BuyCard key={`${c.k}:time`} c={c} day={data.day} mask={mask} />)}
            {!buyAll.length && <Empty>Nothing to buy</Empty>}
          </section>
          <section aria-label="To sell" style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
            <ColHead title="To sell" sum={sellSum} right={<UpTimer at={at} every={BOARD2_EVERY(!!data.open)} />} />
            {drops.map((d) => <DropCard key={`drop${d.k}`} d={d} day={data.day} mask={mask} />)}
            {sell.map((c) => <SellCard key={c.k} c={c} buy={buyOf(c.k)} mask={mask} />)}
            {!sell.length && !drops.length && <Empty>None today</Empty>}
          </section>
          <section aria-label="To close" style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
            <ColHead title="To close" sum={closeSum} right={<CloseTimer closeMins={data.closeMins} open={!!data.open} />} />
            {close.map((c) => <CloseCard key={`${c.k}${c.kind}${c.K}${c.type}${c.ex}`} c={c} mask={mask} />)}
            {!close.length && <Empty>None today</Empty>}
          </section>
          <section aria-label="Working and banked" style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
            <ColHead small title="Working" sum={work.rows.length ? mask(`${kC(workTot)} to go`) : 'None'} />
            <Working w={work} />
            <ColHead small top={24} title="Banked this week" sum={bank.groups.length ? mask(mC(bankTot)) : 'None'} />
            <Banked b={bank} mask={mask} />
          </section>
        </div>
      </div>
    </div>
  );
});
