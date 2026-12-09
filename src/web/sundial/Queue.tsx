// Sundial as To do and the book (handoff 2026-12-09, SunnyQueue.dc.html). Replaces the Dec 7 board (Board2.tsx): under a
// head that says how fresh IBKR is, To do (one row a name's action, in order, each with Placed), Expiring today (only on
// a day something expires), The book (every name, and why) and Banked this week (one line). Every number and word is the
// server's (sundial board2 reply's `q`); this file lays it out, runs a row's life (to do, waiting, seen, gone) and works
// out the moment from the clock. Nik's answers, 9 Dec 2026: one Friday, sell what fits with a red Buy row first, each
// name's own Safe to line, puts on the call row, Expiring today built, in the money on its last day a red buy-back row.
import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { placedSave, type J } from '../lib/data';
import { clock12, ny, useNY } from '../lib/clock';
import { Disc } from '../income/ui';

const T = {
  page: 'var(--sq-page)', card: 'var(--sq-card)', ink: 'var(--sq-ink)', ink2: 'var(--sq-ink2)', mu: 'var(--sq-mu)', red: 'var(--sq-red)', ringR: 'var(--sq-ringr)',
  grn: 'var(--sq-grn)', hair: 'var(--sq-hair)', hair2: 'var(--sq-hair2)', trk: 'var(--sq-trk)', hi: 'var(--sq-hi)', ring: 'var(--sq-ring)', ringW: 'var(--sq-ringw)',
  hold: 'var(--sq-hold)', pop: 'var(--sq-pop)', popS: 'var(--sq-pops)', bd2: 'var(--sq-bd2)',
};
// the mood: the dot and the word (Lean in green, Normal grey, Careful amber; colour is the mood's only colour)
const MOOD: Record<string, { dot: string; word: string }> = {
  'Lean in': { dot: 'var(--sq-grn)', word: 'var(--sq-grn)' }, Normal: { dot: 'var(--sq-gry)', word: 'var(--sq-norm)' }, Careful: { dot: 'var(--sq-ambdot)', word: 'var(--sq-amb)' },
};
const EASE = 'cubic-bezier(.2,.7,.2,1)';
const SEEN_MS = 1700, GONE_MS = 520, FRESH_MS = 8000;

/* ── words and numbers ── */
const A = Math.abs;
const kC = (x: number) => (A(x) >= 1000 ? `$${(A(x) / 1000).toFixed(1)}K` : `$${Math.round(A(x)).toLocaleString('en-US')}`);
const sK = (x: number) => (x < -0.5 ? '−' : '+') + kC(x);
const now12 = () => clock12(ny());
const left = (m: number) => { const x = Math.max(0, Math.ceil(m)); return (Math.floor(x / 60) ? `${Math.floor(x / 60)} hr ` : '') + `${x % 60} min`; };
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const safeW = (pct: number, capped?: boolean) => `${pct < 0 ? '−' : '+'}${A(pct)}%${capped ? '+' : ''}`;

/* ── type ── */
const t13: CSSProperties = { fontSize: 13, lineHeight: '18px', fontWeight: 400, color: T.mu };
const t13l: CSSProperties = { fontSize: 13, lineHeight: '16px', fontWeight: 500, color: T.mu };
const t15: CSSProperties = { fontSize: 15, lineHeight: '20px' };
const h2: CSSProperties = { margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.01em' };
const bare: CSSProperties = { cursor: 'pointer', background: 'transparent', border: 0, padding: 0, color: 'inherit', font: 'inherit', textAlign: 'left' };

const Chev = ({ open, size = 14 }: { open: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" style={{ flex: 'none', transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s ease' }}>
    <path d="M3 5l4 4 4-4" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }} />
  </svg>
);
const Dot = ({ c, s = 8 }: { c: string; s?: number }) => <span aria-hidden="true" style={{ flex: 'none', width: s, height: s, borderRadius: '50%', background: c }} />;
/** A dot that flows with its words (a long line wraps under the dot, not below it). */
const IDot = ({ c }: { c: string }) => <span aria-hidden="true" style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: c, margin: '0 8px 1px 0', verticalAlign: 'middle' }} />;
const Logo = ({ t, size }: { t: string; size: number }) => <Disc t={t} size={size} fs={Math.max(6, size * 0.27)} pct={62} />;
/** Opens and closes by its row height (§9): 0fr to 1fr over 320 ms (a row leaving: 1fr to 0fr over 500 ms). */
function Fold({ open, ms = 320, fade = 240, children }: { open: boolean; ms?: number; fade?: number; children: ReactNode }) {
  return (
    <div aria-hidden={!open} className="sq-fold" style={{ display: 'grid', gridTemplateRows: open ? '1fr' : '0fr', opacity: open ? 1 : 0, transition: `grid-template-rows ${ms}ms ${EASE}, opacity ${fade}ms ease` }}>
      <div style={{ minHeight: 0, overflow: 'hidden' }}>{children}</div>
    </div>
  );
}
const Spinner = () => (
  <svg className="sq-spin" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" style={{ flex: 'none' }}>
    <circle cx="6" cy="6" r="4.5" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeDasharray: '18 28' }} />
  </svg>
);
const Pill = ({ children }: { children: ReactNode }) => (
  <span style={{ height: 22, padding: '0 8px', borderRadius: 11, background: T.ink, color: T.page, display: 'inline-flex', alignItems: 'center', fontSize: 13, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap' }}>{children}</span>
);
const btnInk: CSSProperties = { ...bare, boxSizing: 'border-box', height: 40, padding: '0 20px', borderRadius: 20, background: T.ink, color: T.page, display: 'inline-flex', alignItems: 'center', fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' };
const btnLine: CSSProperties = { ...bare, boxSizing: 'border-box', height: 40, padding: '0 20px', borderRadius: 20, boxShadow: `inset 0 0 0 1px ${T.bd2}`, display: 'inline-flex', alignItems: 'center', fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' };

/* ── the ladder: the whole book a week out at +5% to +30%, a dashed Safe to line where it falls ── */
function Ladder({ ladder, safe, capped, line, mask }: { ladder: J[]; safe: number; capped?: boolean; line: number; mask: (s: string) => string }) {
  const big = Math.max(1, ...ladder.map((x) => A(x.v)));
  const items: ReactNode[] = [];
  let put = false;
  const lc = safe < line ? T.red : T.ink2;
  const Line = () => (
    <div key="line" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, lineHeight: '16px', fontWeight: 600, color: lc }}>
      <span style={{ flex: 1, borderTop: `1.5px dashed ${lc}` }} />Safe to {safeW(safe, capped)}<span style={{ flex: 1, borderTop: `1.5px dashed ${lc}` }} />
    </div>
  );
  for (const x of ladder) {
    const lv = Math.round(x.m * 100);
    if (!put && lv > safe) { items.push(<Line key="line" />); put = true; }
    const c = x.v < -0.5 ? T.red : T.ink;
    items.push(
      <div key={lv} style={{ display: 'grid', gridTemplateColumns: '44px minmax(0,1fr) 64px', gap: 10, alignItems: 'center', fontSize: 13, lineHeight: '18px', fontWeight: 500 }}>
        <span style={{ color: T.ink2 }}>+{lv}%</span>
        <span aria-hidden="true" style={{ height: 6, borderRadius: 3, background: T.trk }}><span style={{ display: 'block', width: `${Math.max(4, (A(x.v) / big) * 100).toFixed(0)}%`, height: '100%', borderRadius: 3, background: c }} /></span>
        <span style={{ textAlign: 'right', color: c }}>{mask(sK(x.v))}</span>
      </div>,
    );
  }
  if (!put) items.push(<Line key="line" />);
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{items}</div>;
}

/* ── the moment (§7) and the stamp (§2), from the server's times and the clock ── */
type Moment = 'open' | 'behind' | 'offline' | 'pre' | 'closed';
function momentOf(q: J, mins: number): { m: Moment; ago: number } {
  const mk = q.market ?? {}, ck = q.sync?.checked ? Date.parse(q.sync.checked) : 0;
  const ago = ck ? Math.floor((Date.now() - ck) / 60_000) : 999;
  if (!mk.open || mins >= mk.closeMins) return { m: 'closed', ago };
  if (mins < mk.openMins) return { m: 'pre', ago };
  if (q.sync?.offline) return { m: 'offline', ago };
  if (ago > (q.behindMin ?? 11)) return { m: 'behind', ago };
  return { m: 'open', ago };
}

/* ── a row's life (§3.5): the server's rows, the ones leaving kept in their place while they go. A row leaves when IBKR
   shows a trade it did not count (or the placed one): the tick, then it folds away; the next suggestion, if any, is
   already a new row. One that leaves for another reason (the price moved) just folds away, with no tick. ── */
type Item = { id: string; row: J; phase: 'live' | 'seen' | 'gone'; seenLab?: string; drop?: boolean };
const idOf = (r: J) => `${r.key}@${r.basis?.seenAt ?? ''}`;
function useLife(rows: J[], done: J[], book: J[], resetKey: string) {
  const prev = useRef<Item[]>([]);
  const last = useRef(resetKey);
  const timers = useRef<number[]>([]);
  const [ver, bump] = useState(0);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return useMemo(() => {
    if (last.current !== resetKey) { last.current = resetKey; prev.current = []; }
    const set = (id: string, x: Partial<Item>) => { prev.current = prev.current.map((p) => (p.id === id ? { ...p, ...x } : p)); bump((n) => n + 1); };
    const later = (ms: number, f: () => void) => { timers.current.push(window.setTimeout(f, ms)); };
    const first = prev.current.length === 0;
    const next: Item[] = rows.map((r) => ({ id: idOf(r), row: r, phase: 'live' as const }));
    if (!first) {
      const ids = new Set(next.map((x) => x.id));
      prev.current.forEach((p, i) => {
        if (ids.has(p.id) || p.drop) return;
        let lv = p;
        if (p.phase === 'live') {
          const d = done.find((x) => x.key === p.row.key);
          const b = book.find((x) => x.k === p.row.t);
          const newer = !!b?.seenAt && (!p.row.basis?.seenAt || Date.parse(b.seenAt) > Date.parse(p.row.basis.seenAt));
          if (d || newer || p.row.state === 'wait' || p.row.state === 'late') {
            lv = { ...p, phase: 'seen', seenLab: d?.seenAt ?? (newer ? b.seen : null) ?? now12() };
            later(SEEN_MS, () => set(p.id, { phase: 'gone' }));
            later(SEEN_MS + GONE_MS + 80, () => set(p.id, { drop: true }));
          } else {
            lv = { ...p, phase: 'gone' };
            later(GONE_MS + 80, () => set(p.id, { drop: true }));
          }
        }
        next.splice(Math.min(i, next.length), 0, lv);
      });
    }
    prev.current = next;
    return next.filter((x) => !x.drop);
  }, [rows, done, book, resetKey, ver]);
}

/* ── one To do row (§3.2) ── */
type Act = (key: string, act: 'place' | 'undo' | 'keep' | 'notplaced', row: J) => void;
const RowCard = memo(function RowCard({ it, narrow, open, onTog, hold, act, ladOpen, onLad, mask }: {
  it: Item; narrow: boolean; open: boolean; onTog: (k: string) => void; hold: string; act: Act; ladOpen: boolean; onLad: (k: string) => void; mask: (s: string) => string;
}) {
  const r = it.row, st = it.seenLab ? 'seen' : String(r.state ?? 'todo');
  const gone = it.phase === 'gone';
  const mood = r.mood ? MOOD[r.mood.key] ?? MOOD.Normal : null;
  const l3 = st === 'late' ? `Placed ${r.placedAt}. Not in IBKR after 10 min. Check the order.`
    : st === 'wait' ? `Placed ${r.placedAt}. ${r.again ? 'Still waiting for IBKR.' : 'Waiting for IBKR, about 5 min.'}`
    : st === 'seen' ? `IBKR shows it, ${it.seenLab}. Done.`
    : `${r.basis?.text ?? ''}${r.basis?.seen ? ` · seen ${r.basis.seen}` : ''}`;
  const l3c = st === 'seen' ? T.grn : st === 'late' ? T.red : T.mu;
  const ring = st === 'wait' ? T.ringW : st === 'late' || (r.red && st === 'todo') ? `inset 0 0 0 1.5px ${T.ringR}` : T.ring;
  const amt = r.amt == null ? '' : r.pctAmt ? `${r.amt}%` : mask(kC(r.amt));
  const circles = (r.circles ?? []) as J[];
  const cols = narrow ? '36px minmax(0,1fr) auto 40px' : '36px minmax(0,1fr) auto auto auto 40px';
  const area = (wide: string, nar: string) => (narrow ? nar : wide);
  return (
    <div style={{ display: 'grid', gridTemplateRows: gone ? '0fr' : '1fr', opacity: gone ? 0 : 1, transition: `grid-template-rows 500ms ${EASE}, opacity 350ms ease` }} className="sq-fold" aria-hidden={gone}>
      <div style={{ minHeight: 0, overflow: 'hidden' }}><div style={{ padding: '1px 1px 11px' }}>
        <article style={{ borderRadius: 20, background: st === 'wait' ? 'transparent' : T.card, boxShadow: ring, transition: 'background-color .3s ease, box-shadow .3s ease' }}>
          <div style={{ display: 'grid', gridTemplateColumns: cols, gap: '10px 14px', alignItems: 'center', padding: narrow ? '16px 6px 14px 14px' : '20px 10px 20px 18px', opacity: st === 'wait' ? 0.72 : 1, transition: 'opacity .3s ease' }}>
            <span style={{ gridArea: '1 / 1 / 2 / 2', alignSelf: 'start' }}><Logo t={r.t} size={36} /></span>
            <div style={{ gridArea: area('1 / 2 / 2 / 3', '1 / 2 / 2 / 5'), display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <h3 style={{ margin: 0, fontSize: 19, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em' }}>{r.title}</h3>
                {st === 'todo' && r.newAt && <Pill>New {r.newAt}</Pill>}
              </div>
              {(mood || r.word || r.reason) && (
                <div style={{ ...t15, color: T.mu, textWrap: 'pretty' } as CSSProperties}>
                  {mood && <IDot c={mood.dot} />}
                  {mood && <span style={{ fontWeight: 600, color: mood.word }}>{r.mood.key} </span>}
                  {r.word && <span style={{ fontWeight: 600, color: T.red }}>{r.word} </span>}
                  {r.reason}
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px 10px', flexWrap: 'wrap', fontSize: 13, lineHeight: '18px', fontWeight: 400, color: l3c }}>
                {st === 'wait' && <Spinner />}
                {st === 'todo' && r.when && <span style={{ fontWeight: 600, color: T.ink2 }}>{r.when}</span>}
                <span>{l3}</span>
              </div>
            </div>
            {circles.length > 0 && (
              <div role="img" aria-label={'Dates: ' + circles.map((c) => `${c.wd} ${c.dn}, ${c.n ? `sell ${c.n}` : c.sold ? 'sold' : 'nothing'}`).join('; ')}
                style={{ gridArea: area('1 / 3 / 2 / 4', '2 / 2 / 3 / 5'), display: 'flex', alignItems: 'flex-start', gap: narrow ? 10 : 8, justifySelf: narrow ? 'start' : 'end' }}>
                {circles.map((c) => (
                  <span key={c.ex} aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: 32 }}>
                    <span style={{ fontSize: 12, lineHeight: '14px', fontWeight: 500, color: T.mu }}>{c.wd}</span>
                    <span style={{ boxSizing: 'border-box', width: 30, height: 30, borderRadius: '50%', background: c.n ? T.ink : 'transparent', boxShadow: c.n ? 'none' : `inset 0 0 0 1px ${T.hair2}`, color: c.n ? T.page : T.mu, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, lineHeight: '16px', fontWeight: 600 }}>{c.dn}</span>
                    <span style={{ height: 16, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, lineHeight: '16px', fontWeight: 700, color: T.ink }}>
                      {c.n ? c.n : c.sold ? <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--sq-gry)' }} /> : null}
                    </span>
                  </span>
                ))}
              </div>
            )}
            <div style={{ gridArea: area('1 / 4 / 2 / 5', '3 / 2 / 4 / 3'), display: 'flex', flexDirection: narrow ? 'row' : 'column', alignItems: narrow ? 'baseline' : 'flex-end', gap: narrow ? 6 : 0, minWidth: 64 }}>
              <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>{amt}</span>
              <span style={{ ...t13 }}>{r.amtL}</span>
            </div>
            <div style={{ gridArea: area('1 / 5 / 2 / 6', '3 / 3 / 4 / 4'), display: 'flex', justifyContent: 'flex-end', minWidth: 96 }}>
              {st === 'todo' && !hold && <button type="button" className="sq-btn" onClick={() => act(r.key, 'place', r)} style={btnInk}>Placed</button>}
              {st === 'todo' && hold && <span style={{ height: 40, display: 'inline-flex', alignItems: 'center', fontSize: 13, lineHeight: '16px', fontWeight: 600, color: T.mu, whiteSpace: 'nowrap' }}>{hold}</span>}
              {st === 'wait' && <button type="button" className="sq-btn" onClick={() => act(r.key, 'undo', r)} style={btnLine}>Undo</button>}
              {st === 'late' && (
                <span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <button type="button" className="sq-btn" onClick={() => act(r.key, 'keep', r)} style={{ ...btnInk, padding: '0 16px' }}>Keep waiting</button>
                  <button type="button" className="sq-btn" onClick={() => act(r.key, 'notplaced', r)} style={{ ...btnLine, padding: '0 16px' }}>Not placed</button>
                </span>
              )}
              {st === 'seen' && (
                <span role="img" aria-label="Done" style={{ width: 40, height: 40, borderRadius: '50%', background: T.grn, color: T.page, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>
                </span>
              )}
            </div>
            <button type="button" className="sq-hit" onClick={() => onTog(r.key)} aria-expanded={open} aria-label={`More on ${r.title}`}
              style={{ ...bare, gridArea: area('1 / 6 / 2 / 7', '3 / 4 / 4 / 5'), width: 40, height: 40, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: T.mu }}>
              <Chev open={open} />
            </button>
          </div>
          <Fold open={open}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: '20px 24px', margin: '0 18px', padding: narrow ? '14px 0 16px' : '16px 0 18px 50px', borderTop: `1px solid ${T.hair}` }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, gridColumn: narrow ? 'auto' : 'span 2' }}>
                <span style={t13l}>{r.legsL}</span>
                {(r.legs as J[]).map((g, i) => (
                  <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr) auto', gap: 12, ...t15, fontWeight: 500 }}>
                    <span>{g.q}</span><span style={{ color: T.ink2 }}>{g.d}</span><span style={{ color: T.mu }}>{g.p}</span>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={t13l}>{r.safeL}</span>
                <span style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.01em', color: r.safe < r.line ? T.red : T.ink }}>{safeW(r.safe, r.safeCap)}</span>
                <div aria-hidden="true" style={{ position: 'relative', height: 6, borderRadius: 3, background: T.trk, marginTop: 2 }}>
                  <div style={{ width: `${Math.max(0, Math.min(100, (r.safe / 30) * 100)).toFixed(1)}%`, height: '100%', borderRadius: 3, background: T.ink }} />
                  <span style={{ position: 'absolute', left: `${Math.min(100, (r.line / 30) * 100).toFixed(2)}%`, top: -5, bottom: -5, width: 2, borderRadius: 1, background: T.red }} />
                </div>
                <span style={{ fontSize: 13, lineHeight: '16px', color: T.mu }}>The line is +{r.line}%</span>
                <button type="button" className="sq-hit" onClick={() => onLad(r.key)} aria-expanded={ladOpen} tabIndex={open ? 0 : -1}
                  style={{ ...bare, alignSelf: 'flex-start', height: 32, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '16px', fontWeight: 600, color: T.ink }}>
                  Every level<Chev open={ladOpen} size={12} />
                </button>
                {ladOpen && <div style={{ maxWidth: 300 }}><Ladder ladder={r.ladder ?? []} safe={r.safe} capped={r.safeCap} line={r.line} mask={mask} /></div>}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={t13l}>Based on</span>
                <span style={{ ...t15, fontWeight: 600 }}>{r.basis?.did}</span>
                <span style={t13}>{r.basis?.seen ? `Seen ${r.basis.seen}` : ''}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={t13l}>Made so far this week</span>
                <span style={{ ...t15, fontWeight: 600 }}>{mask(kC(r.made ?? 0))}</span>
                <span style={t13}>{r.name}</span>
              </div>
              {r.size && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={t13l}>Size</span>
                  <span style={{ ...t15, fontWeight: 600 }}>{r.size.v}</span>
                  <span style={t13}>{r.size.s}</span>
                </div>
              )}
            </div>
          </Fold>
        </article>
      </div></div>
    </div>
  );
});

/* ── The book: one row a name (§4) ── */
const BookRow = memo(function BookRow({ b, i, n, narrow, open, onTog, lad, setLad, fresh, onCtl, mask }: {
  b: J; i: number; n: number; narrow: boolean; open: boolean; onTog: (k: string) => void; lad: { k: string | null; pin: boolean }; setLad: (x: { k: string | null; pin: boolean }) => void; fresh: boolean; onCtl: (k: string) => void; mask: (s: string) => string;
}) {
  const lo = lad.k === b.k;
  const cols = narrow ? 'minmax(0,1fr) auto' : 'minmax(104px,1.1fr) minmax(84px,.6fr) minmax(0,2.2fr) minmax(60px,.5fr) minmax(70px,.7fr)';
  const area = (wide: string, nar: string) => (narrow ? nar : wide);
  const lab = (s: string) => (narrow ? <span style={{ fontSize: 13, fontWeight: 400, color: T.mu, marginRight: 6 }}>{s}</span> : null);
  const up = i >= Math.max(3, n - 4);
  return (
    <div style={{ position: 'relative', zIndex: lo ? 3 : 'auto', borderTop: `1px solid ${T.hair}`, background: fresh ? T.hi : 'transparent', transition: 'background-color .6s ease' }}>
      <div style={{ display: 'grid', gridTemplateColumns: cols, gap: narrow ? '2px 12px' : 12, alignItems: 'center', minHeight: 52, padding: narrow ? '10px 16px 12px' : '6px 24px' }}>
        <button type="button" className="sq-hit" onClick={() => onTog(b.k)} aria-expanded={open}
          style={{ ...bare, gridArea: '1 / 1 / 2 / 2', display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, height: 40 }}>
          <Logo t={b.k} size={24} /><span style={{ ...t15, fontWeight: 600 }}>{b.name}</span><span style={{ display: 'inline-flex', color: T.mu }}><Chev open={open} size={12} /></span>
        </button>
        <span onMouseLeave={() => { if (!lad.pin && lo) setLad({ k: null, pin: false }); }} style={{ gridArea: area('1 / 2 / 2 / 3', '1 / 2 / 2 / 3'), position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
          {narrow && <span style={{ ...t13, marginRight: 6 }}>Safe to</span>}
          <span style={{ ...t15, fontWeight: 600, color: b.red ? T.red : T.ink }}>{safeW(b.safe, b.capped)}</span>
          <button type="button" className="sq-hit" aria-label={`What happens if ${b.name} rises`} aria-expanded={lo}
            onClick={() => setLad(lad.pin && lo ? { k: null, pin: false } : { k: b.k, pin: true })}
            onMouseEnter={() => { if (!lad.pin) setLad({ k: b.k, pin: false }); }}
            style={{ ...bare, width: 32, height: 32, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: T.mu }}>
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="6" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.4 }} /><path d="M7 6.3v3.6" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' }} /><circle cx="7" cy="4.2" r=".9" style={{ fill: 'currentColor' }} /></svg>
          </button>
          {lo && (
            <div role="tooltip" style={{ position: 'absolute', left: narrow ? 'auto' : -12, right: narrow ? -8 : 'auto', top: up ? 'auto' : 40, bottom: up ? 40 : 'auto', zIndex: 6, boxSizing: 'border-box', width: 320, maxWidth: 'calc(100vw - 40px)', borderRadius: 18, background: T.pop, boxShadow: T.popS, padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span style={{ ...t15, fontWeight: 600 }}>If {b.name} rises</span>
                <span style={t13}>The whole book, a week from now</span>
              </div>
              <Ladder ladder={b.ladder ?? []} safe={b.ladderSafe ?? b.safe} capped={b.capped} line={b.line} mask={mask} />
            </div>
          )}
        </span>
        <span style={{ gridArea: area('1 / 3 / 2 / 4', '2 / 1 / 3 / 3'), display: 'flex', flexDirection: 'column', minWidth: 0, padding: narrow ? '2px 0' : '6px 0' }}>
          <span style={{ ...t15, fontWeight: b.dot ? 500 : 400, color: b.dot ? T.ink : T.mu, textWrap: 'pretty' } as CSSProperties}>
            {b.dot && <IDot c={b.dot === 'red' ? T.red : T.grn} />}{b.text}
            {fresh && <span style={{ marginLeft: 8, height: 20, padding: '0 7px', borderRadius: 10, background: T.ink, color: T.page, display: 'inline-flex', alignItems: 'center', verticalAlign: 'middle', fontSize: 12, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap' }}>just now</span>}
          </span>
          {b.exp && <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 500, color: b.expRed ? T.red : T.ink2 }}>{b.exp}</span>}
        </span>
        <span style={{ gridArea: area('1 / 4 / 2 / 5', '3 / 1 / 4 / 2'), ...t15, fontWeight: 500 }}>{lab('Working')}{b.working}</span>
        <span style={{ gridArea: area('1 / 5 / 2 / 6', '3 / 2 / 4 / 3'), fontSize: 13, lineHeight: '18px', fontWeight: b.seenRed || fresh ? 600 : 400, color: b.seenRed ? T.red : fresh ? T.ink : T.mu, textAlign: 'right' }}>
          {lab('Seen')}{b.seenRed ?? b.seen}
        </span>
      </div>
      <Fold open={open}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: narrow ? '4px 16px 18px' : '6px 24px 22px 24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(120px,1fr))', gap: 16 }}>
            {(b.facts as J[]).map((f) => (
              <div key={f.l} style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <span style={t13l}>{f.l}</span><span style={{ ...t15, fontWeight: 600 }}>{f.l === 'Collected' ? mask(f.v) : f.v}</span><span style={{ fontSize: 13, lineHeight: '16px', color: T.mu }}>{f.s}</span>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <span style={t13l}>{(b.workingRows as J[]).length ? 'Working' : 'Nothing working'}</span>
            {(b.workingRows as J[]).map((w, j) => (
              <div key={j} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr)', gap: 12, maxWidth: 520, ...t15, fontWeight: 500 }}>
                <span>{w.q}</span><span style={{ color: T.ink2 }}>{w.d}</span><span style={{ color: w.itm ? T.red : T.mu }}>{w.p}</span>
              </div>
            ))}
          </div>
          <button type="button" className="sq-btn" onClick={() => onCtl(b.k)} tabIndex={open ? 0 : -1}
            style={{ ...btnLine, alignSelf: 'flex-start', padding: '0 18px 0 14px', gap: 8 }}>
            <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true"><path d="M2.5 5.5h1.7M8.8 5.5h6.7M2.5 12.5h6.7M13.8 12.5h1.7" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }} /><circle cx="6.5" cy="5.5" r="2.3" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 }} /><circle cx="11.5" cy="12.5" r="2.3" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 }} /></svg>
            {b.name} settings
          </button>
        </div>
      </Fold>
    </div>
  );
});

/* ── the page ── */
export function Queue({ data, narrow, who, account, onCtl, mask }: { data: J; narrow: boolean; who: string; account: string; onCtl: (k: string | null) => void; mask: (s: string) => string }) {
  const q = (data.q ?? {}) as J;
  const qc = useQueryClient();
  const n = useNY(15_000);
  const { m, ago } = momentOf(q, n.mins);
  const [open, setOpen] = useState<string | null>(null);
  const [ladQ, setLadQ] = useState<string | null>(null);
  const [nm, setNm] = useState<string | null>(null);
  const [lad, setLad] = useState<{ k: string | null; pin: boolean }>({ k: null, pin: false });
  const [bk, setBk] = useState(false);
  // a tap shows at once (waiting), the server's reply then carries it on every device
  const [over, setOver] = useState<Record<string, J>>({});
  const act: Act = useCallback((key, a, row) => {
    const snap = { key: row.key, kind: row.kind, t: row.t, name: row.name, title: row.title, mood: row.mood ?? null, word: row.word ?? null, reason: row.reason ?? null, when: row.when ?? null,
      circles: row.circles ?? null, amt: row.amt, amtL: row.amtL, pctAmt: !!row.pctAmt, legsL: row.legsL, legs: row.legs, safeL: row.safeL, safe: row.safe, line: row.line, ladder: row.ladder,
      basis: row.basis, made: row.made, size: row.size ?? null, red: !!row.red, order: row.order, book: row.book };
    setOver((o) => ({ ...o, [key]: a === 'place' ? { state: 'wait', placedAt: now12(), again: false } : a === 'keep' ? { state: 'wait', placedAt: row.placedAt, again: true } : { state: 'todo' } }));
    if (a === 'place' && open === key) setOpen(null);
    placedSave(key, a, account, snap)
      .then((r) => { if (r?.board) qc.setQueryData(['sw', 'board2', account], r.board); })
      .catch(() => undefined)
      .finally(() => setOver((o) => { const x = { ...o }; delete x[key]; return x; }));
  }, [account, qc, open]);

  const closed = m === 'closed';
  const rowsIn = useMemo(() => (closed ? [] : ((q.rows ?? []) as J[]).map((r) => (over[r.key] ? { ...r, ...over[r.key] } : r))), [q.rows, over, closed]);
  const items = useLife(rowsIn, (q.done ?? []) as J[], (q.book ?? []) as J[], account);
  const hold = m === 'pre' ? 'At the open' : m === 'offline' ? 'Reconnect first' : '';
  const live = rowsIn;
  const nTodo = live.filter((r) => (r.state ?? 'todo') === 'todo').length, nWait = live.filter((r) => r.state === 'wait').length, nLate = live.filter((r) => r.state === 'late').length;

  // the stamp (§2): a missing trade, one on its way, then the moment, then all good
  const lateR = live.filter((r) => r.state === 'late'), waitR = live.filter((r) => r.state === 'wait');
  const sy = q.sync ?? {}, mk = q.market ?? {};
  const red = { bg: T.hold, ring: `inset 0 0 0 1px ${T.red}`, dot: T.red, c: T.red };
  const ST = lateR.length ? { ...red, t: plural(lateR.length, 'trade not showing', 'trades not showing'), s: `Placed ${lateR[0].placedAt} · check IBKR` }
    : waitR.length ? { ...red, t: waitR.length === 1 ? '1 trade on its way in' : `${waitR.length} trades on their way in`, s: `Placed ${waitR[waitR.length - 1].placedAt} · IBKR in about 5 min` }
    : m === 'offline' ? { ...red, t: 'IBKR not connected', s: `Last checked ${sy.checkedLab ?? ''}` }
    : m === 'behind' ? { ...red, t: `IBKR last checked ${sy.checkedLab ?? ''}`, s: `${ago} min ago` }
    : m === 'pre' ? { bg: T.card, ring: T.ring, dot: 'var(--sq-gry)', c: T.ink, t: 'Opens 9:30 AM', s: `In ${left(mk.openMins - n.mins)} · IBKR checked ${sy.checkedLab ?? ''}` }
    : m === 'closed' ? { bg: T.card, ring: T.ring, dot: 'var(--sq-gry)', c: T.ink, t: 'Market closed', s: `Opens ${mk.next ?? ''}` }
    : { bg: T.card, ring: T.ring, dot: T.grn, c: T.ink, t: `Knows your trades up to ${sy.knownLab ?? ''}`, s: `IBKR checked ${sy.checkedLab ?? ''}` };
  const names = (mk.nextNames ?? []) as string[];
  const andL = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const NT = m === 'behind' ? { red: true, t: `IBKR is ${ago} minutes behind`, s: `A trade you made since ${sy.checkedLab ?? ''} is not counted in these rows yet. Check before you sell more.` }
    : m === 'offline' ? { red: true, t: 'Sundial cannot see your trades', s: `IBKR is not connected. These rows are as of ${sy.checkedLab ?? ''} and may be wrong.` }
    : m === 'pre' ? { red: false, t: 'The plan for the open', s: 'Nothing can be placed until 9:30 AM. Sizes can change with the opening prices.' }
    : m === 'closed' ? { red: false, t: 'Done for today', s: `Nothing to sell until the open.${names.length ? ` ${String(mk.next ?? '').split(' ')[0]} ${andL(names)} sell again.` : ''}` }
    : null;

  // the book row "just now" for 8 s after a trade on that name is seen (§3.5)
  const seenPrev = useRef<{ acct: string; m: Map<string, string> }>({ acct: '', m: new Map() });
  const [freshK, setFreshK] = useState<Record<string, number>>({});
  useEffect(() => {
    const p = seenPrev.current, mm = new Map<string, string>();
    const hit: string[] = [];
    for (const b of (q.book ?? []) as J[]) { mm.set(b.k, b.seenAt ?? ''); if (p.acct === account && p.m.has(b.k) && p.m.get(b.k) !== (b.seenAt ?? '') && b.seenAt) hit.push(b.k); }
    seenPrev.current = { acct: account, m: mm };
    if (hit.length) {
      const at = Date.now();
      setFreshK((f) => ({ ...f, ...Object.fromEntries(hit.map((k) => [k, at])) }));
      const id = window.setTimeout(() => setFreshK((f) => Object.fromEntries(Object.entries(f).filter(([, t]) => Date.now() - t < FRESH_MS))), FRESH_MS + 50);
      return () => clearTimeout(id);
    }
  }, [q.book, account]);
  // the pinned ladder closes on a click anywhere else
  useEffect(() => {
    if (!lad.pin) return;
    const off = (e: MouseEvent) => { if (!(e.target as HTMLElement)?.closest?.('[role="tooltip"],[aria-label^="What happens if"]')) setLad({ k: null, pin: false }); };
    document.addEventListener('mousedown', off);
    return () => document.removeEventListener('mousedown', off);
  }, [lad.pin]);
  useEffect(() => { setOpen(null); setNm(null); setLad({ k: null, pin: false }); setBk(false); }, [account]);

  const onTog = useCallback((k: string) => { setOpen((o) => (o === k ? null : k)); setLadQ(null); }, []);
  const onLad = useCallback((k: string) => setLadQ((o) => (o === k ? null : k)), []);
  const onNm = useCallback((k: string) => setNm((o) => (o === k ? null : k)), []);
  const onSet = useCallback((k: string) => onCtl(k), [onCtl]);

  const X = narrow ? '20px' : 'max(48px, calc((100% - 1440px) / 2 + 48px))';
  const book = (q.book ?? []) as J[];
  const exp = (q.expiring ?? []) as J[];
  const showExp = exp.length > 0 && !closed && m !== 'pre';
  const bn = q.banked ?? { total: 0, trades: 0, names: [] };
  const timeLab = clock12(n);
  return (
    <div style={{ background: T.page, color: T.ink, minHeight: '100vh', paddingTop: 64, fontVariantNumeric: 'tabular-nums' }}>
      <header style={{ position: 'sticky', top: 64, zIndex: 4, background: T.page, borderBottom: `1px solid ${T.hair}` }}>
        <div style={{ boxSizing: 'border-box', padding: narrow ? '16px 20px 14px' : `24px ${X} 18px`, display: 'flex', flexDirection: narrow ? 'column' : 'row', alignItems: narrow ? 'flex-start' : 'center', gap: narrow ? 8 : 16, flexWrap: 'wrap' }}>
          <h1 style={{ margin: 0, fontSize: 34, lineHeight: '40px', fontWeight: 700, letterSpacing: '-.03em' }}>Sundial</h1>
          <span style={{ ...t15, color: T.mu }}>{data.dayLab} · {timeLab} · {who}</span>
          <span style={{ flex: 1 }} />
          <div role="status" style={{ boxSizing: 'border-box', minHeight: 44, padding: '8px 18px 8px 14px', borderRadius: 22, background: ST.bg, boxShadow: ST.ring, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', transition: 'background-color .3s ease' }}>
            <Dot c={ST.dot} s={10} />
            <span style={{ ...t15, fontWeight: 600, color: ST.c }}>{ST.t}</span>
            <span style={{ ...t15, color: T.mu }}>{ST.s}</span>
          </div>
        </div>
      </header>
      <div style={{ boxSizing: 'border-box', padding: narrow ? '24px 20px 96px' : `32px ${X} 112px`, display: 'flex', flexDirection: 'column', gap: narrow ? 32 : 40 }}>
        <section aria-label="To do" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h2 style={h2}>To do</h2>
            <span style={{ minWidth: 28, height: 28, boxSizing: 'border-box', padding: '0 8px', borderRadius: 14, background: T.ink, color: T.page, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', ...t15, fontWeight: 600 }}>{closed ? 0 : nTodo}</span>
            <span style={{ ...t15, color: T.mu }}>{[nWait ? `+ ${nWait} on ${nWait === 1 ? 'its' : 'their'} way` : '', nLate ? `+ ${nLate} not showing` : ''].filter(Boolean).join(' ')}</span>
          </div>
          {NT && (
            <div role="status" style={{ borderRadius: 20, boxShadow: NT.red ? `inset 0 0 0 1.5px ${T.ringR}` : T.ring, background: T.card, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600, color: NT.red ? T.red : T.ink }}>{NT.t}</span>
              <span style={{ ...t15, color: T.mu, textWrap: 'pretty' } as CSSProperties}>{NT.s}</span>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {items.map((it) => (
              <RowCard key={it.id} it={it} narrow={narrow} open={open === it.row.key && it.phase === 'live'} onTog={onTog} hold={hold} act={act} ladOpen={ladQ === it.row.key} onLad={onLad} mask={mask} />
            ))}
            {!closed && items.length === 0 && (
              <div style={{ borderRadius: 20, boxShadow: `inset 0 0 0 1px ${T.hair2}`, padding: '28px 24px', display: 'flex', flexDirection: 'column', gap: 4 }}>
                <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>Nothing to do</span>
                <span style={{ ...t15, color: T.mu }}>Every name is sold or waiting. A new row shows here when Sundial has one.</span>
              </div>
            )}
          </div>
        </section>

        {showExp && (
          <section aria-label="Expiring today" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={h2}>Expiring today</h2>
              <span style={{ ...t15, color: T.mu }}>{left(mk.closeMins - n.mins)} to the close</span>
              <span style={{ flex: 1 }} />
              <span style={{ ...t15, fontWeight: 600 }}>Keep {mask(kC(exp.reduce((a, x) => a + x.keep, 0)))}</span>
            </div>
            <div style={{ borderRadius: 20, background: T.card, boxShadow: T.ring, padding: '6px 0' }}>
              {exp.map((x, i) => (
                <div key={`${x.t}${x.K}${x.type}`} style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, padding: narrow ? '8px 16px' : '6px 24px', borderTop: i ? `1px solid ${T.hair}` : 'none' }}>
                  <Logo t={x.t} size={24} />
                  <span style={{ flex: 1, minWidth: 0, ...t15 }}><span style={{ fontWeight: 600 }}>{x.name}</span><span style={{ color: T.mu }}> · </span>{x.text}<span style={{ color: x.itm ? T.red : T.mu }}> · {x.how}</span></span>
                  <span style={{ ...t15, fontWeight: 500, whiteSpace: 'nowrap' }}>Keep {mask(kC(x.keep))}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section aria-label="The book" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}><h2 style={h2}>The book</h2><span style={{ ...t15, color: T.mu }}>Every name, and why</span></div>
          <div style={{ borderRadius: 20, background: T.card, boxShadow: T.ring, padding: '6px 0' }}>
            {!narrow && (
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(104px,1.1fr) minmax(84px,.6fr) minmax(0,2.2fr) minmax(60px,.5fr) minmax(70px,.7fr)', gap: 12, padding: '10px 24px 8px', ...t13l }}>
                <span>Name</span><span>Safe to</span><span>Selling</span><span>Working</span><span style={{ textAlign: 'right' }}>Seen</span>
              </div>
            )}
            {book.map((b, i) => (
              <BookRow key={b.k} b={b} i={i} n={book.length} narrow={narrow} open={nm === b.k} onTog={onNm} lad={lad} setLad={setLad} fresh={!!freshK[b.k]} onCtl={onSet} mask={mask} />
            ))}
          </div>
          <div style={{ borderRadius: 20, background: T.card, boxShadow: T.ring }}>
            <button type="button" className="sq-hit" onClick={() => setBk((x) => !x)} aria-expanded={bk}
              style={{ ...bare, boxSizing: 'border-box', width: '100%', minHeight: 56, padding: narrow ? '10px 16px' : '8px 24px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
              <span style={{ ...t15, fontWeight: 600 }}>Banked this week</span>
              <span style={{ ...t15, fontWeight: 600, color: bn.total < 0 ? T.red : T.grn }}>{mask(sK(bn.total))}</span>
              <span style={{ ...t15, color: T.mu }}>{plural(bn.trades, 'closed trade', 'closed trades')} on {plural((bn.names ?? []).length, 'name', 'names')}</span>
              <span style={{ flex: 1 }} />
              <span style={{ display: 'inline-flex', color: T.mu }}><Chev open={bk} size={12} /></span>
            </button>
            <Fold open={bk}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 32px', padding: narrow ? '4px 16px 18px' : '4px 24px 20px' }}>
                {((bn.names ?? []) as J[]).map((x) => (
                  <span key={x.t} style={{ display: 'inline-flex', alignItems: 'baseline', gap: 8, ...t15 }}>
                    <span style={{ fontWeight: 600 }}>{x.name}</span><span style={{ fontWeight: 500 }}>{mask(sK(x.total))}</span><span style={{ fontSize: 13, color: T.mu }}>{plural(x.n, 'trade', 'trades')}</span>
                  </span>
                ))}
              </div>
            </Fold>
          </div>
          <span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>Seen is the last trade IBKR has shown for that name. Working is calls sold and still open.</span>
        </section>
      </div>
    </div>
  );
}
