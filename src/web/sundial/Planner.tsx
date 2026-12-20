// The Planner (handoff 2026-12-20-sundial-forecast-planner §4; the flow in reference/Calculator Planner Flow.dc.html):
// try a new position before you buy it. Each planned name gets a tinted card: does it help Real bets, which bet it joins,
// what it costs, the most it can lose, the worst replayed day and the hedge size with it. Nothing planned is saved to
// the book (the list is kept for this browser tab only) and nothing here places an order.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { planFind, planOne, type J } from '../lib/data';
import { BR } from './Collar';
import { BETC, BC, K1, $k, cm, monYr, planBook, tint, type Planned } from './fcModel';
import { Logo, Pm, T, useDark } from './Forecast';

const KEEP = 'sunny.planner';
const bare: CSSProperties = { all: 'unset', cursor: 'pointer', boxSizing: 'border-box' };
const h2: CSSProperties = { margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.01em' };
const and = (xs: string[]) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

export function Planner({ fc }: { fc: J }) {
  const dk = useDark();
  const [rows, setRows] = useState<Planned[]>(() => { try { return JSON.parse(sessionStorage.getItem(KEEP) ?? '[]'); } catch { return []; } });
  useEffect(() => { try { sessionStorage.setItem(KEEP, JSON.stringify(rows)); } catch { /* full or private */ } }, [rows]);
  const [q, setQ] = useState('');
  const [matches, setMatches] = useState<J[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ t: string; s: string; c: string } | null>(null);
  const seq = useRef(0);

  const bets = useMemo(() => (fc.drivers as J[]).filter((d) => d.kind === 'bet'), [fc]);
  const heldBy = useMemo(() => new Map((fc.names as J[]).map((n) => [n.t, n])), [fc]);
  const betL = (id: string | null | undefined) => { const b = bets.find((x) => x.id === (id ?? 'own')); return !b ? '' : b.own ? 'On their own' : b.l; };
  const colOfBet = (id: string) => { const real = bets.filter((b) => !b.own), i = real.findIndex((b) => b.id === id); return i < 0 ? BC.own : BETC[i % BETC.length]; };

  // matches as you type: the last price, and whether you hold it
  useEffect(() => {
    const s = q.trim();
    if (!s) { setMatches([]); return; }
    const my = ++seq.current;
    const tm = setTimeout(async () => {
      try { const r = await planFind(s); if (my === seq.current) { setMatches(r.matches ?? []); setOpen(true); } } catch { if (my === seq.current) setMatches([]); }
    }, 250);
    return () => clearTimeout(tm);
  }, [q]);

  const add = async (t0: string, name?: string | null) => {
    const t = t0.trim().toUpperCase();
    if (!t || busy) return;
    setOpen(false);
    if (rows.some((r) => r.t === t)) { setMsg({ t: `${name ?? t} is already planned.`, s: 'Change its size on its card.', c: T.ink }); return; }
    setBusy(true);
    try {
      const r = await planOne(t, name);
      if (r.err) { setMsg({ t: 'Not found.', s: 'No US stock or ETF has that ticker.', c: T.red }); return; }
      const row: Planned = { t: r.t, name: heldBy.get(r.t)?.name ?? r.name ?? t, S: r.S, put: r.put ?? null, note: r.note ?? null, rets: r.rets ?? {}, sh: 100, pu: r.put ? 1 : 0 };
      setRows((x) => [...x, row]);
      setQ(''); setMatches([]);
      const h = heldBy.get(r.t);
      if (h) setMsg({ t: `You already hold ${h.name}.`, s: `Adding it plans a bigger position: 100 more shares on top of what is in ${betL(h.bet) || 'the book'}.`, c: T.ink });
      else if (r.note === 'furthest' && r.put) setMsg({ t: 'No Dec 2027 puts listed.', s: `The furthest listed, ${monYr(r.put.ex)}, is used and the card says so.`, c: T.amb });
      else if (!r.put) setMsg({ t: 'No puts listed.', s: 'The card plans shares only.', c: T.amb });
      else setMsg(null);
    } catch {
      setMsg({ t: 'Sundial is not answering.', s: 'Try again in a moment.', c: T.red });
    } finally { setBusy(false); }
  };
  const addTyped = () => { const s = q.trim(); if (!s) return; const m = matches.find((x) => x.t === s.toUpperCase()) ?? matches[0]; void add(m?.t ?? s, m?.name ?? null); };
  const upd = (i: number, k: 'sh' | 'pu', d: number) => setRows((x) => x.map((r, j) => (j === i ? { ...r, [k]: k === 'pu' ? Math.max(0, r.pu + d) : r.sh + d } : r)));

  const pb = useMemo(() => planBook(fc, rows, bets), [fc, rows, bets]);
  const field: CSSProperties = { display: 'flex', alignItems: 'baseline', gap: 8, padding: '10px 16px', borderRadius: 14, background: dk ? 'rgba(255,255,255,.06)' : 'rgba(33,33,33,.05)', fontSize: 15, lineHeight: '20px' };
  const fmtD = (d: number) => `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}`;

  return (
    <section aria-label="Planner" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px 14px', flexWrap: 'wrap' }}>
        <h2 style={h2}>Planner</h2>
        <span style={{ flex: 1, minWidth: 200, fontSize: 15, lineHeight: '20px', color: T.mu }}>Try a new position before you buy it</span>
        {rows.length > 0 && <button type="button" onClick={() => { setRows([]); setMsg(null); }} style={{ ...bare, fontSize: 13, lineHeight: '18px', fontWeight: 600, padding: '6px 14px', borderRadius: 999, background: T.trk }}>Clear all</button>}
      </div>

      {/* the add bar: "Shares 100" and "Puts 1" share one baseline */}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '12px 14px', borderRadius: 20, background: T.card, boxShadow: T.ring }}>
        <label style={{ ...field, alignItems: 'center', gap: 10, flex: 1, minWidth: 220, color: T.mu, position: 'relative' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true" style={{ display: 'block', flex: 'none' }}><path d="M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4" /></svg>
          <input value={q} onChange={(e) => { setQ(e.target.value); setMsg(null); }} onFocus={() => matches.length && setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTyped(); } if (e.key === 'Escape') setOpen(false); }}
            placeholder="Ticker, any US stock or ETF" aria-label="Ticker, any US stock or ETF" autoComplete="off" spellCheck={false}
            style={{ all: 'unset', flex: 1, minWidth: 0, fontSize: 15, lineHeight: '20px', color: T.ink }} />
          {open && matches.length > 0 && (
            <span role="listbox" style={{ position: 'absolute', zIndex: 5, top: 'calc(100% + 8px)', left: 0, right: 0, display: 'flex', flexDirection: 'column', padding: 6, borderRadius: 16, background: T.card, boxShadow: `${T.ring}, 0 12px 32px rgba(0,0,0,.35)` }}>
              {matches.map((m) => {
                const h = heldBy.get(m.t);
                return (
                  <button key={m.t} type="button" role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => void add(m.t, m.name)}
                    style={{ ...bare, display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 10, color: T.ink }} className="s2-hit">
                    <Logo t={m.t} size={24} />
                    <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600, minWidth: 52 }}>{m.t}</span>
                    <span style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: '18px', color: T.mu, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}{h ? ' · you hold it' : ''}</span>
                    <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>${m.price >= 1000 ? cm(m.price) : m.price.toFixed(2)}</span>
                  </button>
                );
              })}
            </span>
          )}
        </label>
        <span style={field}><span style={{ color: T.mu }}>Shares</span><span style={{ fontWeight: 600 }}>100</span></span>
        <span style={field}><span style={{ color: T.mu }}>Puts</span><span style={{ fontWeight: 600 }}>1</span><span style={{ fontSize: 12, color: T.mu }}>at the money · Dec 2027</span></span>
        <button type="button" onClick={addTyped} disabled={busy} style={{ ...bare, padding: '10px 20px', borderRadius: 999, fontSize: 14, lineHeight: '20px', fontWeight: 600, background: T.ink, color: T.card, opacity: busy ? 0.6 : 1 }}>{busy ? 'Adding' : 'Add'}</button>
      </div>
      {msg && <p role="status" style={{ margin: 0, fontSize: 14, lineHeight: '20px', color: T.mu }}><span style={{ fontWeight: 600, color: msg.c }}>{msg.t}</span> {msg.s}</p>}

      {rows.length === 0
        ? <p style={{ margin: '4px 0 0', fontSize: 14, lineHeight: '20px', color: T.mu }}>Add a ticker to see what it does to Real bets, the worst day and the hedge. Each new name starts at 100 shares and one put at the money, Dec 2027.</p>
        : (
          <div className="cq-row" style={{ display: 'flex', gap: 12, overflowX: 'auto', scrollSnapType: 'x proximity', padding: '1px 1px 6px', margin: '0 -1px', scrollbarWidth: 'none' }}>
            {pb.cards.map((cd, i) => {
              const r = cd.r, d = cd.rb - pb.now, held = heldBy.get(r.t);
              const verdict = d >= 0.02 ? 'Helps' : d <= -0.02 ? 'Hurts' : 'No change';
              const joins = cd.j ? `Joins ${cd.j.b.l}` : held ? `Adds to ${held.name}` : 'On its own';
              const c = tint(cd.j ? colOfBet(cd.j.b.id) : BR[r.t] ?? '#8A8A8A', dk);
              const cover = r.sh > 0 ? Math.min(1, (r.pu * 100) / r.sh) : 1, thin = r.sh > 0 && cover < 1;
              const nameOf = (t: string) => heldBy.get(t)?.name ?? t;
              const why = held ? `You already hold it, so this plans a bigger position${cd.j ? ` in ${cd.j.b.l}` : ''}.`
                : cd.j ? `It moves with ${and(cd.j.top.map(nameOf))} (a link of ${cd.j.v.toFixed(2)} to that bet), so it adds to the bet behind the bad days.`
                  : d >= 0.02 ? 'It moves with nothing you hold, so it spreads the book.' : d <= -0.02 ? 'It is big next to the rest, so the book leans on it more.' : 'It moves on its own, but the position is small.';
              const putL = r.put && !r.put.ex.startsWith('2027-12') ? `Puts · ${monYr(r.put.ex)}` : 'Puts';
              const IN = [
                { l: 'Shares', v: (r.sh > 0 ? '+' : r.sh < 0 ? '−' : '') + cm(Math.abs(r.sh)), dn: () => upd(i, 'sh', -100), up: () => upd(i, 'sh', 100), dnL: 'Fewer shares', upL: 'More shares' },
                { l: putL, v: String(r.pu), dn: () => upd(i, 'pu', -1), up: () => upd(i, 'pu', 1), dnL: 'Fewer puts', upL: 'More puts', off: !r.put },
              ];
              const F = [
                { l: 'Cost', v: $k(r.sh * r.S + cd.pcost), s: `${$k(cd.pcost)} of it puts` },
                { l: 'Most it can lose', v: $k(cd.most), s: thin ? `only ${Math.round(cover * 100)}% has a put` : `no put: ${$k(Math.max(0, r.sh) * r.S)}`, amb: thin },
                { l: 'Worst day', v: K1(cd.worst), s: `now ${K1(pb.worst0)}` },
                { l: 'Hedge size', v: `${cm(cd.hedge)} QQQ`, s: cd.hedge === pb.H0 ? 'no change' : `now ${cm(pb.H0)}` },
              ];
              return (
                <div key={r.t} style={{ boxSizing: 'border-box', flex: 'none', width: 300, scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', borderRadius: 28, overflow: 'hidden', background: c.cbg, boxShadow: T.ring }}>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '26px 26px 22px' }}>
                    <span style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 13, lineHeight: '18px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                        <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}><span style={{ color: T.ink }}>{verdict}</span><span style={{ fontWeight: 400, color: c.mu }}> / </span><span style={{ color: c.mu }}>{joins}</span></span>
                        <button type="button" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} aria-label={`Remove ${r.name}`} style={{ ...bare, fontWeight: 400, color: c.mu }}>Remove</button>
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        {/* a long company name steps down in size and may take two lines; it is never cut */}
                        <span title={r.name} style={{ minWidth: 0, fontSize: r.name.length <= 13 ? 26 : r.name.length <= 18 ? 22 : 18, lineHeight: r.name.length <= 13 ? '32px' : r.name.length <= 18 ? '28px' : '22px', fontWeight: 600, letterSpacing: '-.02em', textWrap: 'balance' }}>{r.name}</span>
                        <Logo t={r.t} size={32} />
                      </span>
                    </span>
                    <span style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
                      {IN.map((x) => (
                        <span key={x.l} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '10px 12px', borderRadius: 14, background: c.veil, opacity: x.off ? 0.5 : 1 }}>
                          <span style={{ fontSize: 12, lineHeight: '16px', whiteSpace: 'nowrap', color: c.mu }}>{x.l}</span>
                          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                            <button type="button" aria-label={x.dnL} disabled={x.off} onClick={x.dn} style={{ ...bare, width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: c.veil, color: T.ink }}><Pm up={false} /></button>
                            <span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em' }}>{x.v}</span>
                            <button type="button" aria-label={x.upL} disabled={x.off} onClick={x.up} style={{ ...bare, width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: c.veil, color: T.ink }}><Pm up /></button>
                          </span>
                        </span>
                      ))}
                    </span>
                    <span style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px 14px' }}>
                      {F.map((f) => (
                        <span key={f.l} style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                          <span style={{ fontSize: 12, lineHeight: '16px', whiteSpace: 'nowrap', color: c.mu }}>{f.l}</span>
                          <span style={{ marginTop: 2, fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em', color: f.amb ? T.amb : T.ink, whiteSpace: 'nowrap' }}>{f.v}</span>
                          <span style={{ fontSize: 12, lineHeight: '16px', color: f.amb ? T.amb : c.mu, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.s}</span>
                        </span>
                      ))}
                    </span>
                  </span>
                  <span style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', padding: '22px 26px 24px', background: c.pbg }}>
                    <span style={{ fontSize: 13, lineHeight: '18px', color: c.mu }}>Real bets after</span>
                    <span style={{ fontSize: 52, lineHeight: '56px', fontWeight: 600, letterSpacing: '-.04em', whiteSpace: 'nowrap' }}>{cd.rb.toFixed(2)}</span>
                    <span style={{ marginTop: 4, fontSize: 13, lineHeight: '18px', color: c.mu }}>now {pb.now.toFixed(2)} · {fmtD(d)}</span>
                    <span style={{ marginTop: 10, minHeight: 54, fontSize: 13, lineHeight: '18px', color: c.mu, textWrap: 'pretty' }}>{why}</span>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      {pb.all && rows.length > 1 && (
        <p style={{ margin: 0, fontSize: 14, lineHeight: '20px', color: T.mu, textWrap: 'pretty' }}>
          <span style={{ fontWeight: 600, color: T.ink }}>All {rows.length} together:</span>{' '}
          Real bets {pb.all.rb.toFixed(2)} ({fmtD(pb.all.rb - pb.now)}), cost {$k(pb.all.cost)}, the most they can lose {$k(pb.all.most)}, {pb.all.hedge === pb.H0 ? `hedge size unchanged at ${cm(pb.H0)} QQQ` : `hedge size from ${cm(pb.H0)} to ${cm(pb.all.hedge)} QQQ`}. Puts set the most a name can lose; they do not change Real bets.
        </p>
      )}
      <p style={{ margin: 0, fontSize: 13, lineHeight: '20px', color: T.mu }}>Nothing here is saved to the book. The Planner never places orders: you trade in IBKR.</p>
    </section>
  );
}
