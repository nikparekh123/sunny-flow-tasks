// Sundial Controls on the web (handoff 2026-12-01-controls-light §1.3, SunnyControls.dc.html wide): a 380 px panel on
// the right, under the top bar, in from the right over 0.45 s on (.32,.72,0,1). In windows 1280 px wide or more the
// Sundial page narrows beside it (pages/Sundial.tsx); narrower, it covers the board. Esc, ✕ and Cancel close it.
// The list: Nicolay's names, then Sunny's, a 64 px row each. A name: four steppers, If you save (the server's line for
// each change), Cancel | Save with the next sale under them, History (the last five changes).
// The panel does no maths: every step, word, limit, effect line and history line comes from the `sundial` function
// (controls, controls_preview, controls_save). Only Nik's logins save (Nik, 1 Dec 2026, C2); the cousin's login sees
// his names, view only. Colours are the --ct-* variables (web.css), dark now and light under data-theme="light".
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { controlsPreview, controlsSave, useControls, type CtValues, type J } from '../lib/data';
import { Disc } from '../income/ui';

const C = {
  sheet: 'var(--ct-sheet)', ink: 'var(--ct-ink)', ink2: 'var(--ct-ink2)', mu: 'var(--ct-mu)', ln: 'var(--ct-ln)', btn: 'var(--ct-btn)',
  ring: 'var(--ct-ring)', wb: 'var(--ct-wb)', wbt: 'var(--ct-wbt)', off: 'var(--ct-off)', offt: 'var(--ct-offt)', nbg: 'var(--ct-nbg)',
};
const t13: CSSProperties = { fontSize: 13, lineHeight: '16px', color: C.mu };
const t15: CSSProperties = { fontSize: 15, lineHeight: '20px' };
const t17: CSSProperties = { fontSize: 17, lineHeight: '22px', fontWeight: 500 };
const HAS_LOGO = new Set(['BABA', 'FIS', 'LULU', 'NFLX', 'NKE', 'NVDA', 'PEP', 'SPCX', 'TLT', 'TSLA', 'UBER']);

interface Opt { v: number | null; s: string; sub?: string }
interface Ctl { k: string; label: string; why: string; value: number | null; opts: Opt[]; limits: string }
interface Nm { t: string; name: string; full: string; account: string; setUp: boolean; line: string; controls: Ctl[]; next: string | null; history: { text: string; at: string }[] }
const savedIdx = (c: Ctl) => Math.max(0, c.opts.findIndex((o) => o.v === c.value));

function Logo({ t, size }: { t: string; size: number }) {
  if (HAS_LOGO.has(t)) return <Disc t={t} size={size} fs={size * 0.25} pct={62} />;
  return (
    <span aria-hidden="true" style={{ flex: 'none', width: size, height: size, borderRadius: '50%', background: C.nbg, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: size >= 44 ? 11 : 9, lineHeight: 1, fontWeight: 600, color: C.ink }}>{t}</span>
  );
}
const X = ({ onClick }: { onClick: () => void }) => (
  <button type="button" onClick={onClick} aria-label="Close" className="bare ct-row" style={{ flex: 'none', width: 44, height: 44, margin: '-8px -8px -8px 0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: 'none' }}>
    <span style={{ width: 32, height: 32, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: C.btn, color: C.ink2 }}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 1.5l9 9M10.5 1.5l-9 9" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }} /></svg>
    </span>
  </button>
);

/** The panel. `tk`: the name it opens on (null: the list); `nonce` resets it on each open. */
export function ControlsPanel({ open, tk: start, nonce, onClose }: { open: boolean; tk: string | null; nonce: number; onClose: () => void }) {
  const q = useControls(open);
  const qc = useQueryClient();
  const data: J = q.data;
  const editor = data?.editor === true;
  const [tk, setTk] = useState<string | null>(start);
  const [dir, setDir] = useState(0);
  const [edits, setEdits] = useState<Record<string, number>>({});
  const [stepDir, setStepDir] = useState<Record<string, number>>({});
  const [phase, setPhase] = useState<'edit' | 'saving' | 'saved'>('edit');
  const [lines, setLines] = useState<{ k: string; text: string }[]>([]);
  const [note, setNote] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const ask = useRef<ReturnType<typeof setTimeout>>();
  const seq = useRef(0);
  // closed, the panel takes no focus or clicks (it sits off screen)
  const panel = useRef<HTMLElement>(null);
  useEffect(() => { panel.current?.toggleAttribute('inert', !open); }, [open]);

  // each open starts fresh, on the name picked (or the list)
  useEffect(() => { setTk(start); setDir(0); setEdits({}); setLines([]); setPhase('edit'); setFailed(false); setStepDir({}); }, [nonce]); // eslint-disable-line react-hooks/exhaustive-deps
  // Esc closes
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [open, onClose]);

  const names: Nm[] = useMemo(() => (data?.groups ?? []).flatMap((g: J) => g.names), [data]);
  const n = tk ? names.find((x) => x.t === tk) ?? null : null;
  const idx = (c: Ctl) => edits[c.k] ?? savedIdx(c);
  const changed = n ? n.controls.filter((c) => idx(c) !== savedIdx(c)).map((c) => c.k) : [];
  const values = (m: Nm): CtValues => Object.fromEntries(m.controls.map((c) => [c.k, c.opts[Math.min(idx(c), c.opts.length - 1)].v]));

  const go = (t: string | null) => {
    if (phase === 'saving') return;
    setDir(t == null ? -1 : 1); setTk(t); setEdits({}); setLines([]); setPhase('edit'); setFailed(false); setStepDir({});
  };

  // the effect lines, asked for 300 ms after the last step
  useEffect(() => {
    clearTimeout(ask.current);
    if (!n || !n.setUp || !changed.length || phase === 'saving') { if (!changed.length) setLines([]); return; }
    const keys = new Set(changed), my = ++seq.current, v = values(n);
    setLines((ls) => ls.filter((l) => keys.has(l.k)));
    ask.current = setTimeout(async () => {
      const p = await controlsPreview(n.t, v).catch(() => null);
      if (!p || my !== seq.current) return;
      setLines((p.lines ?? []).filter((l: J) => keys.has(l.k)));
      setNote(p.note ?? null);
    }, 300);
    return () => clearTimeout(ask.current);
  }, [JSON.stringify(edits), tk]); // eslint-disable-line react-hooks/exhaustive-deps

  const step = (c: Ctl, d: number) => {
    if (phase === 'saving' || !editor) return;
    const i = idx(c), ni = Math.max(0, Math.min(c.opts.length - 1, i + d));
    if (ni === i) return;
    setStepDir((s) => ({ ...s, [c.k]: d }));
    setEdits((e) => { const x = { ...e }; if (ni === savedIdx(c)) delete x[c.k]; else x[c.k] = ni; return x; });
    setPhase('edit'); setFailed(false);
  };
  const cancel = () => {
    if (phase === 'saving') return;
    onClose();
    setTimeout(() => { setEdits({}); setLines([]); setPhase('edit'); }, 460);
  };
  const save = async () => {
    if (!n || phase === 'saving' || !changed.length || !editor) return;
    seq.current++; setPhase('saving'); setFailed(false);
    const r = await controlsSave(n.t, values(n)).catch(() => null);
    if (r?.name) {
      qc.setQueryData(['sw', 'controls'], (d: J) => d && ({ ...d, groups: d.groups.map((g: J) => ({ ...g, names: g.names.map((x: J) => (x.t === n.t ? r.name : x)) })) }));
      qc.invalidateQueries({ queryKey: ['sw', 'controls'] });
      qc.invalidateQueries({ queryKey: ['sw', 'board'] });
      setEdits({}); setLines([]); setPhase('saved');
    } else { setPhase('edit'); setFailed(true); }
  };

  const pageCls = dir > 0 ? 'ct-in-r' : dir < 0 ? 'ct-in-l' : undefined;
  const viewOnly = <span style={t13}>View only. Owners change controls.</span>;

  return (
    <aside ref={panel} className="ct-panel" data-open={open} role="dialog" aria-modal="false" aria-label="Sundial controls" aria-hidden={!open}>
      {!data ? (
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 700 }}>Controls</h2><X onClick={onClose} />
          </div>
          <span style={{ ...t15, color: C.mu }}>{q.isError ? 'Controls could not load just now. Close and try again.' : 'Loading'}</span>
        </div>
      ) : !n ? (
        <div key="list" className={`ct-scroll ${pageCls ?? ''}`} style={{ padding: '24px 24px 40px', display: 'flex', flexDirection: 'column', gap: 28 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 700 }}>Controls</h2><X onClick={onClose} />
            </div>
            {!editor && viewOnly}
          </div>
          {(data.groups as J[]).map((g) => (
            <div key={g.book} style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ ...t13, fontWeight: 500, paddingBottom: 4 }}>{g.account}</span>
              {(g.names as Nm[]).map((m, i, a) => (
                <button key={m.t} type="button" onClick={() => go(m.t)} aria-label={`${m.name}, ${m.line}`} className="bare ct-row"
                  style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, minHeight: 64, background: 'none', cursor: 'pointer', color: C.ink, textAlign: 'left', padding: 0 }}>
                  <Logo t={m.t} size={36} />
                  <span style={{ flex: 1, minWidth: 0, alignSelf: 'stretch', display: 'flex', alignItems: 'center', gap: 12, borderBottom: i < a.length - 1 ? `1px solid ${C.ln}` : 'none' }}>
                    <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2, padding: '12px 0' }}>
                      <span style={t17}>{m.name}</span>
                      <span style={{ ...t13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.line}</span>
                    </span>
                    <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true" style={{ flex: 'none', color: C.mu }}><path d="M1.5 1.5L6.5 7l-5 5.5" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>
                  </span>
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : (
        <div key={'name-' + n.t} className={pageCls} style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div className="ct-scroll" style={{ padding: '24px 24px 24px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, margin: '-10px 0 8px' }}>
              <button type="button" onClick={() => go(null)} className="bare ct-row" style={{ minHeight: 44, display: 'inline-flex', alignItems: 'center', gap: 6, marginLeft: -2, background: 'none', cursor: 'pointer', fontSize: 15, lineHeight: '20px', fontWeight: 500, color: C.ink2, padding: 0 }}>
                <svg width="8" height="14" viewBox="0 0 8 14" aria-hidden="true"><path d="M6.5 1.5L1.5 7l5 5.5" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>Controls
              </button>
              <X onClick={onClose} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 20 }}>
              <Logo t={n.t} size={44} />
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <h2 style={{ margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 700 }}>{n.name}</h2>
                <span style={t13}>{n.full !== n.name ? `${n.full} · ${n.account}` : n.account}</span>
                {!editor && viewOnly}
              </div>
            </div>
            {n.controls.map((c) => {
              const i = idx(c), o = c.opts[Math.min(i, c.opts.length - 1)], ch = i !== savedIdx(c), busy = phase === 'saving';
              const lo = i <= 0 || busy, hi = i >= c.opts.length - 1 || busy, sd = stepDir[c.k];
              const btn = (off: boolean): CSSProperties => ({ width: 48, height: 48, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: C.btn, color: C.ink, opacity: off ? 0.35 : 1, cursor: off ? 'default' : 'pointer', padding: 0 });
              return (
                <div key={c.k} style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '20px 0', borderTop: `1px solid ${C.ln}` }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={t17}>{c.label}</span>
                    <span style={{ ...t13, textWrap: 'pretty' } as CSSProperties}>{c.why}</span>
                  </div>
                  {editor ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div role="group" aria-label={c.label} style={{ display: 'grid', gridTemplateColumns: '48px minmax(0,1fr) 48px', alignItems: 'center', gap: 12 }}>
                        <button type="button" className="bare ct-btn" aria-label={`Lower ${c.label}`} aria-disabled={lo} onClick={() => step(c, -1)} style={btn(lo)}>
                          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 9h11" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }} /></svg>
                        </button>
                        <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, textAlign: 'center' }}>
                          <span key={o.s} className={sd ? (sd > 0 ? 'ct-rise' : 'ct-drop') : undefined} aria-live="polite" style={{ fontSize: 24, lineHeight: '28px', fontWeight: 700, letterSpacing: '-.01em' }}>{o.s}</span>
                          {o.sub && <span style={{ fontSize: 13, lineHeight: '16px', color: C.ink2 }}>{o.sub}</span>}
                        </div>
                        <button type="button" className="bare ct-btn" aria-label={`Raise ${c.label}`} aria-disabled={hi} onClick={() => step(c, 1)} style={btn(hi)}>
                          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 9h11M9 3.5v11" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }} /></svg>
                        </button>
                      </div>
                      <span style={{ ...t13, textAlign: 'center' }}>{(ch ? `Was ${c.opts[savedIdx(c)].s} · ` : '') + c.limits}</span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 24, lineHeight: '28px', fontWeight: 700, letterSpacing: '-.01em' }}>{o.s}</span>
                      {o.sub && <span style={{ fontSize: 13, lineHeight: '16px', color: C.ink2 }}>{o.sub}</span>}
                    </div>
                  )}
                </div>
              );
            })}
            {editor && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '20px 0', borderTop: `1px solid ${C.ln}` }}>
                <span style={t17}>If you save</span>
                {n.setUp && (note ?? data.note) && <span style={t13}>{note ?? data.note}</span>}
                {!n.setUp ? (
                  <>
                    <span style={t15}>Not set up yet.</span>
                    <span style={{ ...t15, color: C.mu }}>Sundial works out what a change does once it has {n.full}’s book and prices.</span>
                  </>
                ) : !changed.length ? <span style={{ ...t15, color: C.mu }}>No changes yet.</span>
                  : !lines.length ? <span style={{ ...t15, color: C.mu }}>Working it out</span>
                  : lines.map((l) => <span key={l.text} className="ct-fx" style={{ ...t15, textWrap: 'pretty' } as CSSProperties}>{l.text}</span>)}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '20px 0 8px', borderTop: `1px solid ${C.ln}` }}>
              <span style={t17}>History</span>
              {n.history.length
                ? n.history.map((h) => <span key={h.at + h.text} className="ct-fx" style={{ ...t15, color: C.mu, textWrap: 'pretty' } as CSSProperties}>{h.text}</span>)
                : <span style={{ ...t15, color: C.mu }}>No changes yet.</span>}
            </div>
          </div>
          {editor && (() => {
            const busy = phase === 'saving', can = changed.length > 0 && !busy, saved = phase === 'saved' && !changed.length;
            const next = n.next ?? 'the next sale';
            const when = failed ? 'Could not save just now. Try again.'
              : saved ? (n.setUp ? `Saved. The board updates on its next run, ${next}` : `Saved. Used from its first sale, once ${n.full} is set up`)
              : (n.setUp ? `From the next sale, ${next}` : `From its first sale, once ${n.full} is set up`);
            return (
              <div style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 10, padding: '16px 24px 24px', background: C.sheet, boxShadow: `0 -1px 0 ${C.ln}` }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 12 }}>
                  <button type="button" onClick={cancel} aria-disabled={busy} className="bare ct-btn ct-wide"
                    style={{ height: 50, borderRadius: 25, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `inset 0 0 0 1px ${C.ring}`, background: 'none', ...t17, color: C.ink, opacity: busy ? 0.35 : 1, cursor: busy ? 'default' : 'pointer' }}>
                    {saved ? 'Done' : 'Cancel'}
                  </button>
                  <button type="button" onClick={save} aria-disabled={!can} className="bare ct-btn ct-wide"
                    style={{ height: 50, borderRadius: 25, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: can || busy ? C.wb : C.off, color: can || busy ? C.wbt : saved ? C.ink2 : C.offt, fontSize: 17, lineHeight: '22px', fontWeight: 600, cursor: can ? 'pointer' : 'default', transition: 'background-color .2s ease, color .2s ease, transform .15s ease' }}>
                    {busy && <svg className="ct-spin" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7" style={{ fill: 'none', stroke: 'currentColor', strokeOpacity: 0.25, strokeWidth: 2 }} /><path d="M9 2a7 7 0 0 1 7 7" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' }} /></svg>}
                    {saved && <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg>}
                    <span>{busy ? 'Saving' : saved ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
                <span style={{ ...t13, textAlign: 'center', textWrap: 'pretty' } as CSSProperties}>{when}</span>
              </div>
            );
          })()}
        </div>
      )}
    </aside>
  );
}

/** The sliders button at the end of the Sundial chips (README §1.1): a 36 px ring in a 44 px hit area. */
export function ControlsButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="bare ct-row"
      style={{ flex: 'none', width: 44, height: 44, margin: '-4px -4px -4px 0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', background: 'none', color: 'var(--ct-ink)' }}>
      <span style={{ width: 36, height: 36, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.2)' }}>
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2.5 5.5h1.7M8.8 5.5h6.7M2.5 12.5h6.7M13.8 12.5h1.7" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' }} /><circle cx="6.5" cy="5.5" r="2.3" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 }} /><circle cx="11.5" cy="12.5" r="2.3" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 }} /></svg>
      </span>
    </button>
  );
}
