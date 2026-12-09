// Sundial Controls, Dec 7 (handoff 2026-12-07 §3, SunnyControls.dc.html v1207): each ticker has its own Size
// (Mood · 35% · 50% · 75% · 100% since 8 Dec 2026, one row; Nik: "33 seems odd", the moods, then "just the percentage
// shown ... with showing the mood text at the bottom", so 0.75 SD is gone and under the chips Mood shows the mood now and
// why) and Expiries (2 · 3 · 4), nothing else. A tap saves at once on the server and the
// board moves with it (no Save, no wait). The web panel is 380 px from the right under the bar, over a scrim; the
// page no longer narrows beside it. Esc, ✕ and the scrim close it. Nicolay's login sees it view only (the server
// checks every save too). Everything it shows comes from the board2 reply's `controls`.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { settingsSave, type J } from '../lib/data';
import { clock12, ny } from '../lib/clock';
import { Disc } from '../income/ui';

const C = { ink: 'var(--ct-ink)', ink2: 'var(--ct-ink2)', mu: 'var(--ct-mu)', ln: 'var(--ct-ln)', btn: 'var(--ct-btn)' };
const t13: CSSProperties = { fontSize: 13, lineHeight: '16px', color: C.mu };
// the stored keys stay ('1/3' is 35%); Mood sizes each date by the market (the server's _shared/mood.ts)
const SIZES: { v: string; l: string }[] = [{ v: 'mood', l: 'Mood' }, { v: '1/3', l: '35%' }, { v: '1/2', l: '50%' }, { v: '3/4', l: '75%' }, { v: 'full', l: '100%' }];
const sizeWords = (v: string, k: string): string => ({
  mood: `At the money. Each date follows the market: Careful 10 or 25%, Normal 35%, Lean in 50 to ${k === 'SPY' ? '75' : '100'}%.`,
  '1/3': 'At the money. 35% of what the book can carry on each date, whatever the market.',
  '1/2': 'At the money. 50% of what the book can carry on each date, whatever the market.',
  '3/4': 'At the money. 75% of what the book can carry on each date, whatever the market.',
  full: 'At the money. All the book can carry on each date.',
  '0.75sd': '0.75 SD out of the money. 35% of what the book can carry on each date.',
} as Record<string, string>)[v] ?? '';
const andList = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

const X = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-label="Close" className="bare ct-row"
    style={{ flex: 'none', width: 44, height: 44, margin: '-8px -8px -8px 0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: 'transparent', border: 0, padding: 0 }}>
    <span style={{ width: 32, height: 32, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: C.btn, color: C.ink2 }}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 1.5l9 9M10.5 1.5l-9 9" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }} /></svg>
    </span>
  </button>
);
function Segs({ label, opts, value, cols, off, pick }: { label: string; opts: { v: string; l: string }[]; value: string; cols: string; off: boolean; pick: (v: string) => void }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: cols, gap: 6 }}>
      {opts.map((o) => {
        const on = o.v === value;
        return (
          <button key={o.v} type="button" role="radio" aria-checked={on} aria-label={`${label} ${o.l}`} aria-disabled={off || undefined} onClick={() => !off && pick(o.v)} className="bare ct-btn"
            style={{ cursor: off ? 'default' : 'pointer', boxSizing: 'border-box', height: 44, borderRadius: 12, border: 0, padding: 0, font: 'inherit',
              background: on ? 'var(--ink)' : 'var(--raised-2)', color: on ? 'var(--on-ink)' : C.ink, display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 15, lineHeight: '20px', fontWeight: on ? 600 : 500, whiteSpace: 'nowrap', opacity: off && !on ? 0.7 : 1 }}>{o.l}</button>
        );
      })}
    </div>
  );
}
function changedLine(at: string | null | undefined, day: string): string {
  if (!at) return 'A change acts on the board at once.';
  const n = ny(new Date(at));
  return n.date === day ? `Changed at ${clock12(n)}. The board has moved with it.` : 'A change acts on the board at once.';
}

/** The panel. `tk`: the ticker it opens on (null: the list); `nonce` resets it on each open. */
export function Controls2({ open, tk: start, nonce, board, account, onClose }: { open: boolean; tk: string | null; nonce: number; board: J | undefined; account: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [tk, setTk] = useState<string | null>(start);
  const [dir, setDir] = useState(0);
  const [pend, setPend] = useState<{ size?: string; expiries?: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { panel.current?.toggleAttribute('inert', !open); }, [open]);
  useEffect(() => { setTk(start); setDir(0); setPend(null); setFailed(false); }, [nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);

  const ctl = (board?.controls ?? []) as J[];
  const editor = board?.editor === true;
  const n = tk ? ctl.find((c) => c.k === tk) ?? null : null;
  const go = (t: string | null) => { setDir(t == null ? -1 : 1); setTk(t); setPend(null); setFailed(false); };

  const save = async (size: string, expiries: number) => {
    if (!n || !editor) return;
    const my = ++seq.current;
    setPend({ size, expiries }); setFailed(false);
    const r = await settingsSave(n.k, size, expiries, account).catch(() => null);
    if (my !== seq.current) return;
    if (r?.board) {
      qc.setQueryData(['sw', 'board2', account], r.board);
      qc.invalidateQueries({ queryKey: ['sw', 'board2'], refetchType: 'none' });
      setPend(null);
    } else { setPend(null); setFailed(true); }
  };

  const groups = ['Nicolay', 'Sunny'].map((a) => ({ t: a, rows: ctl.filter((c) => c.account === a) })).filter((g) => g.rows.length);
  const pageCls = dir > 0 ? 'ct-in-r' : dir < 0 ? 'ct-in-l' : undefined;
  const viewOnly = <span style={t13}>View only. Owners change controls.</span>;
  const size = pend?.size ?? n?.size ?? 'mood', exp = pend?.expiries ?? n?.expiries ?? 3;

  return (
    <>
      <div className="s2-scrim" data-open={open} onClick={onClose} aria-hidden="true" />
      <aside ref={panel} className="ct-panel s2-panel" data-open={open} role="dialog" aria-modal="true" aria-label="Sundial controls" aria-hidden={!open}>
        {!board ? (
          <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><h2 style={{ margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 700 }}>Controls</h2><X onClick={onClose} /></div>
            <span style={{ fontSize: 15, lineHeight: '20px', color: C.mu }}>Loading</span>
          </div>
        ) : !n ? (
          <div key="list" className={`ct-scroll ${pageCls ?? ''}`} style={{ padding: '24px 24px 40px', display: 'flex', flexDirection: 'column', gap: 28 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><h2 style={{ margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 700 }}>Controls</h2><X onClick={onClose} /></div>
              {!editor && viewOnly}
            </div>
            {groups.map((g) => (
              <div key={g.t} style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ paddingBottom: 4, fontSize: 13, lineHeight: '16px', fontWeight: 500, color: C.mu }}>{g.t}</span>
                {g.rows.map((r, i) => (
                  <button key={r.k} type="button" onClick={() => go(r.k)} aria-label={`${r.name}, ${r.line}`} className="bare ct-row"
                    style={{ cursor: 'pointer', boxSizing: 'border-box', width: '100%', display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, background: 'transparent', border: 0, padding: 0, font: 'inherit', color: 'inherit', textAlign: 'left' }}>
                    <Disc t={r.k} size={36} fs={9} pct={62} />
                    <span style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', display: 'flex', alignItems: 'center', gap: 12, borderBottom: i < g.rows.length - 1 ? `1px solid ${C.ln}` : 'none' }}>
                      <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, padding: '12px 0' }}>
                        <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>{r.name}</span>
                        <span style={t13}>{r.line}</span>
                      </span>
                      <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true" style={{ flex: 'none', color: C.mu }}><path d="M1.5 1.5L6.5 7l-5 5.5" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div key={n.k} className={`ct-scroll ${pageCls ?? ''}`} style={{ padding: '24px 24px 40px', display: 'flex', flexDirection: 'column', gap: 28 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: -10 }}>
                <button type="button" onClick={() => go(null)} className="bare ct-row"
                  style={{ cursor: 'pointer', boxSizing: 'border-box', minHeight: 44, display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: -2, fontSize: 15, lineHeight: '20px', fontWeight: 500, color: C.ink2, background: 'transparent', border: 0, padding: 0, font: 'inherit' }}>
                  <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true"><path d="M6.5 1.5L1.5 7l5 5.5" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>Controls
                </button>
                <X onClick={onClose} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Disc t={n.k} size={44} fs={11} pct={62} />
                <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <h2 style={{ margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 700 }}>{n.name}</h2>
                  <span style={t13}>{n.full} · {n.account}</span>
                  {!editor && viewOnly}
                </div>
              </div>
            </div>
            <div role="radiogroup" aria-label="Size" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>Size</span>
              <Segs label="Size" opts={SIZES} value={size} cols="repeat(5,minmax(0,1fr))" off={!editor} pick={(v) => save(v, exp)} />
              {size === 'mood' && n.mood && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{n.mood.key} · {n.mood.pct}%</span>
                  <span style={{ fontSize: 15, lineHeight: '20px', color: C.ink2, textWrap: 'pretty' } as CSSProperties}>{n.mood.why}{n.mood.tide ? ` ${n.mood.tide}` : ''}</span>
                </div>
              )}
              <span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{size === 'mood' && n.moodWords ? n.moodWords : sizeWords(size, n.k)}</span>
            </div>
            <div role="radiogroup" aria-label="Expiries" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>Expiries</span>
              <Segs label="Expiries" opts={[2, 3, 4].map((x) => ({ v: String(x), l: String(x) }))} value={String(exp)} cols="repeat(3,minmax(0,1fr))" off={!editor} pick={(v) => save(size, Number(v))} />
              <span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{andList(((n.dates ?? []) as string[]).slice(0, exp))}</span>
            </div>
            <div aria-live="polite" style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 20, borderTop: `1px solid ${C.ln}` }}>
              <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>On the board now</span>
              {n.note ? <span style={{ fontSize: 15, lineHeight: '20px', color: C.ink2, textWrap: 'pretty' } as CSSProperties}>{n.note}</span> : null}
              {n.now && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, opacity: pend ? 0.5 : 1, transition: 'opacity .2s ease' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 15, lineHeight: '20px', fontWeight: 600, textWrap: 'pretty' } as CSSProperties}>
                    {n.now.red && <span aria-hidden="true" style={{ flex: 'none', width: 8, height: 8, borderRadius: '50%', background: 'var(--red)' }} />}{n.now.text}
                  </span>
                  {n.now.sub && <span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{n.now.sub}</span>}
                </div>
              )}
              <span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{failed ? 'That change did not save. Try again.' : pend ? 'Saving' : changedLine(n.at, board.day)}</span>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
