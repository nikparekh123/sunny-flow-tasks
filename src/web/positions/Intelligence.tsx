// Intelligence (handoff 2026-11-13-positions §3.9): a glass capsule that opens into the full window.
//   Header, the expiry chips (D1: it opens on this Friday's expiry), the SD calculator (D8: the engine's own rule,
//   sd-engine calc() on the server, with its signals under Why; the tiles are the engine's ladder), Today's alerts,
//   the read (D4: only the sale being picked), then the lanes on one price scale.
// Data: the name's sunny-sd reply (useSd), the book's legs for Net Δ and Try in What if (Pricer, the What if store).
// Escape closes it. No em dashes in any words here.
// The focus look (handoff 2026-11-25-focus §2): no coloured words (ink at 15 px and up, grey under), the cash carries
// its +, bold only at 20 px and up; the touched-today yellow stays on its pill's tint, ring and dot.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { sdColour, stepOf } from '../../../supabase/functions/_shared/positions-engine.ts';
import { useSdEx, type BookId } from '../lib/data';
import { count, money, price } from '../lib/format';
import { intelModel, ivAtStrike, ladder, rowAt, sdl, useIntelScroll, usePick, type IntelModel, type SdReply } from './intel';
import { Lanes } from './Lanes';
import type { ChainW, PLeg, Pricer, Trade } from './model';
import { Fold, FoldAway, GLASS, K, MT, MU, SOFT, Segmented, kicker, sg, tnum, useReducedMotion, wd } from './ui';

export interface IntelProps {
  book: string; t: string; d: SdReply | undefined; busy: boolean; failed: boolean; friday: string; chains: ChainW[];
  pr: Pricer | null; base: PLeg[]; off: Set<string>; trades: Trade[];
  setSd: (us: Omit<Trade, 'id' | 'on'>[] | null) => void;
  open: boolean; setOpen: (v: boolean) => void; mask: (s: string) => string;
}

export function Intelligence(props: IntelProps) {
  const { book, t, d: d0, busy, failed, friday, chains, open, setOpen } = props;
  const { p, set } = usePick(book, t);
  const ok = !!d0?.ok && d0.t === t;
  // Every listed expiry (Nik, 6 Dec 2026): a chip past the six the reply works out is read on its own (useSdEx) and
  // put in with them; until it comes the chip stays picked and the calculator says it is reading.
  const want = ok && p.ex && !d0!.exps.some((x) => x.ex === p.ex) && (d0!.all ?? []).some((x) => x.ex === p.ex) ? p.ex : null;
  const xq = useSdEx(book as BookId, t, want);
  const xe = want && (xq.data as SdReply | undefined)?.ok ? (xq.data as SdReply).exps.find((x) => x.ex === want) : undefined;
  const d = useMemo(() => (ok && xe ? { ...d0!, exps: [...d0!.exps, xe].sort((a, b) => a.ex.localeCompare(b.ex)) } : d0), [ok, d0, xe]);
  const pending = want && !xe ? { ex: want, failed: xq.isError || (!!xq.data && !xe) } : null;
  const M = useMemo(() => (ok ? intelModel(d!, p, friday, chains) : null), [ok, d, p, friday, chains]);
  useEffect(() => {
    if (!open) return;
    const f = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [open, setOpen]);
  // A Sold in SD row tap: once the window has opened (the capsule folds away above it), bring it into view.
  const seq = useIntelScroll(), done = useRef(seq), box = useRef<HTMLDivElement>(null), rm = useReducedMotion();
  useEffect(() => {
    if (seq === done.current || !open) return;
    done.current = seq;
    const tm = setTimeout(() => {
      const el = box.current;
      if (el) window.scrollBy({ top: el.getBoundingClientRect().top - 90, behavior: rm ? 'auto' : 'smooth' });
    }, rm ? 60 : 480);
    return () => clearTimeout(tm);
  }, [seq, open, rm]);
  const alS = M?.alerts.length ? (M.alerts.length === 1 ? M.alerts[0].text.replace(/^[↑↓] /, '') : `${M.alerts.length} levels hit today`) : null;
  return (
    <div ref={box} style={{ display: 'flex', flexDirection: 'column', scrollMarginTop: 90 }}>
      <FoldAway open={open}>
        <button type="button" className="bare" onClick={() => setOpen(true)} aria-expanded={false}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '14px 20px', borderRadius: 20, ...GLASS }}>
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 10, minWidth: 0, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 17, fontWeight: 500 }}>Intelligence</span>
            <span style={{ fontSize: 13, color: MU }}>The SD calculator, the read and the lanes on one price scale{M ? `, for ${M.e.label}` : ''}</span>
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 'none' }}>
            {alS && <span style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: 'rgba(var(--yellow-rgb), .12)', boxShadow: 'inset 0 0 0 1px rgba(var(--yellow-rgb), .55)',
              color: wd(13), fontSize: 13, lineHeight: '18px', fontWeight: 400, whiteSpace: 'nowrap' }}><span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--yellow)' }} />{alS}</span>}
            <span style={{ fontSize: 14, fontWeight: 500 }}>Open</span>
          </span>
        </button>
      </FoldAway>
      <Fold open={open}>
        <div role="region" aria-label="Intelligence" style={{ padding: '22px 24px', borderRadius: 24, ...SOFT, display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-.02em' }}>Intelligence</span>
              <span style={{ fontSize: 14, color: MU }}>{t} · one expiry, three layers</span>
            </span>
            <button type="button" className="bare" onClick={() => setOpen(false)} aria-label="Close Intelligence"
              style={{ width: 32, height: 32, borderRadius: '50%', background: 'rgba(128,128,128,.24)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, color: MT, flex: 'none' }}>✕</button>
          </div>
          {M && d ? <Body {...props} d={d} M={M} pick={p} setPick={set} pending={pending} /> : (
            <span style={{ fontSize: 14, color: MU, padding: '12px 0' }} aria-busy={busy}>
              {failed ? `Could not read ${t}’s option chain just now.` : `Reading ${t}’s option chain…`}
            </span>
          )}
        </div>
      </Fold>
    </div>
  );
}

function Body({ t, d, M, pick, setPick, pr, base, off, trades, setSd, mask, pending }: IntelProps & { d: SdReply; M: IntelModel; pick: ReturnType<typeof usePick>['p']; setPick: ReturnType<typeof usePick>['set']; pending: { ex: string; failed: boolean } | null }) {
  const { e } = M, S = M.S;
  const exItems = (d.all?.length ? d.all : d.exps).map((x) => [x.ex, x.label] as [string, string]);
  const pa = pending ? d.all?.find((x) => x.ex === pending.ex) : undefined;
  const put = M.side === 'p';
  const k = put ? M.kp : M.kc, rule = put ? M.ruleP : M.ruleC, sel = put ? pick.selP : pick.selC;
  const n = put ? M.nP : M.nC;
  const setN = (v: number) => setPick(put ? { nP: Math.max(0, Math.min(999, v)) } : { nC: Math.max(0, Math.min(999, v)) });
  // The trade line: both sides at their counts, the cash in, the net delta after (the book's, switches and What if
  // trades on, less the calculator's own earlier try), Try in What if.
  const legs = M.nw;
  const cash = legs.reduce((a, l) => a + l.n * 100 * l.p, 0);
  const net = useMemo(() => {
    if (!pr) return null;
    const keep = pr.trades.filter((l) => { const u = trades.find((x) => x.id === l.trade); return u?.on && u.src !== 'sd'; });
    const wi = [...base.filter((l) => !off.has(l.k)), ...keep];
    let dd = pr.delta(wi, pr.m.S0, pr.m.today);
    for (const l of legs) dd += pr.quote({ side: 's', ty: l.put ? 'p' : 'c', K: l.K, ex: e.ex, n: l.n, iv: ivAtStrike(e, l.K) }).delta;
    return dd;
  }, [pr, trades, base, off, legs, e]);
  const sdNow = trades.filter((u) => u.src === 'sd');
  const tried = legs.length > 0 && sdNow.length === legs.length && legs.every((l) => sdNow.some((u) => u.ty === (l.put ? 'p' : 'c') && Math.abs(u.K - l.K) < 1e-9 && u.n === l.n && u.ex === e.ex));
  const tryIt = () => setSd(tried ? null : legs.map((l) => ({ side: 's' as const, ty: l.put ? 'p' as const : 'c' as const, K: l.K, ex: e.ex, n: l.n, pr: l.p, iv: ivAtStrike(e, l.K), src: 'sd' as const })));
  const desc = legs.map((l) => `${l.n} × ${+l.K.toFixed(2)} ${l.put ? 'puts' : 'calls'}`).join(' and ');
  const cv = M.cov;
  const tiles = ladder(d, e, put);
  const days = (cd: number) => (cd <= 0 ? 'ends today' : cd === 1 ? '1 day' : `${cd} days`);
  const chips = (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
      <ExpiryChips items={exItems} value={pending?.ex ?? e.ex} onPick={(x) => setPick({ ex: x, selC: null, selP: null })} />
      <span style={{ fontSize: 13, color: MU, flex: 'none' }}>{pa ? `${pa.long} · ${days(pa.cd)}` : `${e.long} · ${days(e.cd)} · ${M.kind}`}</span>
    </div>
  );
  if (pending) return <>
    {chips}
    <span role="status" style={{ fontSize: 14, color: MU, padding: '12px 0' }} aria-busy={!pending.failed}>
      {pending.failed ? `Could not read ${t}’s ${pa?.label ?? pending.ex} chain just now.` : `Reading ${t}’s ${pa?.label ?? pending.ex} chain…`}
    </span>
  </>;
  return <>
    {chips}
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, padding: '16px 18px', borderRadius: 18, background: 'rgba(var(--l), .04)', boxShadow: 'inset 0 0 0 1px var(--ring)', ...tnum }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontSize: 17, fontWeight: 500 }}>SD calculator</span>
          <span style={{ fontSize: 13, color: MU }}>{e.long} · ±{(M.m * 100).toFixed(1)}% priced</span>
        </span>
        <button type="button" className="bare" onClick={() => setPick({ why: !pick.why })} aria-expanded={pick.why} style={{ fontSize: 13, lineHeight: '18px', color: MT }}>
          Rule for {e.label}: calls {sdl(M.ruleC)}, puts {sdl(M.ruleP)} · <span style={{ fontWeight: 400, color: K }}>{pick.why ? 'Hide' : 'Why'}</span>
        </button>
      </div>
      {pick.why && (
        <div role="list" aria-label="Why the rule picks these strikes" style={{ display: 'flex', flexDirection: 'column', borderTop: '1px solid var(--rule)' }}>
          {e.sig.map((g, i) => (
            <div key={g.key} role="listitem" style={{ display: 'grid', gridTemplateColumns: '24px 130px 170px minmax(0,1fr)', gap: 12, alignItems: 'baseline', padding: '8px 0', borderBottom: '1px solid var(--rule)' }}>
              <span style={{ fontSize: 12, lineHeight: '16px', fontWeight: 400, color: MU }}>{i + 1}</span>
              <span style={{ fontSize: 14, lineHeight: '18px', fontWeight: 500 }}>{g.k}</span>
              <span style={{ fontSize: 14, lineHeight: '18px', color: g.vTone === 'ink' ? MT : wd(14) }}>
                {g.v}{g.tag ? <span style={{ color: MU }}> · {g.tag}</span> : null}
              </span>
              <span style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 14, lineHeight: '18px', color: MT }}>
                {g.s && <span>{g.s}</span>}
                {g.fx.map(([kk, tx], j) => <span key={j} style={{ fontWeight: 500, color: kk === 'n' ? MT : kk === 'x' ? wd(14) : K }}>{tx}</span>)}
              </span>
            </div>
          ))}
          <div style={{ display: 'grid', gridTemplateColumns: '24px 130px minmax(0,1fr)', gap: 12, alignItems: 'baseline', padding: '8px 0' }}>
            <span style={{ fontSize: 12, fontWeight: 400, color: MU }}>{e.sig.length + 1}</span>
            <span style={{ fontSize: 14, fontWeight: 500 }}>The rule</span>
            <span style={{ fontSize: 14, fontWeight: 500, color: wd(14) }}>Call {sdl(M.ruleC)}, put {sdl(M.ruleP)}: {fmtK(e.sug.C.K)} and {fmtK(e.sug.P.K)}</span>
          </div>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(160px,220px) minmax(0,1fr) 150px', gap: 16, alignItems: 'end' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 12, lineHeight: '16px', color: MU }}>Sell</span>
          <Segmented label="Sell a call or a put" items={[['c', 'Call'], ['p', 'Put']]} value={M.side} onPick={(v) => setPick({ side: v })} width="100%" />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
          <span style={{ fontSize: 12, lineHeight: '16px', color: MU }}>How far out · the strike</span>
          {/* Bigger and calmer (handoff 2026-11-24 §4, Nik: too condensed): 124 px at least, 10 apart, 14 by 16, radius 16;
              the SD, the strike and its % from today, then a hairline, the win rate (the chance it ends out of the money,
              from the expiry's IV: 1 less the row's in-the-money odds), the open interest and the level it meets. */}
          <div className="swp-scroll" style={{ display: 'flex', gap: 10, overflowX: 'auto', margin: -2, padding: 2 }}>
            {tiles.map((kk) => {
              const r = rowAt(e, kk, put)!, on = sel != null && Math.abs(sel - kk) < 1e-9, isRule = Math.abs(kk - rule) < 1e-9, pk = r.K / S - 1;
              const fc = on ? 'var(--on-ink)' : K, sc = on ? 'var(--raised-3)' : MT, wr = Math.round((1 - r.itm) * 100), lv = levelAt(M, r.K, put), oi = oiText(r.oi);
              return (
                <button key={kk} type="button" className="bare" aria-pressed={on} onClick={() => setPick(put ? { selP: on ? null : kk } : { selC: on ? null : kk })}
                  aria-label={`${sdl(kk)}, strike ${fmtK(r.K)}, ${(Math.abs(pk) * 100).toFixed(1)}% ${pk >= 0 ? 'above' : 'below'} today, ${wr}% chance it finishes out of the money${oi ? ', open interest ' + oi.replace('OI ', '') : ''}${lv ? ', ' + lv : ''}${isRule ? ', the rule' : ''}`}
                  style={{ flex: '1 0 124px', display: 'flex', flexDirection: 'column', gap: 6, padding: '14px 16px', borderRadius: 16, background: on ? K : 'rgba(128,128,128,.24)', transition: 'background .2s',
                    boxShadow: !on && sel == null && isRule ? 'inset 0 0 0 1.5px rgba(var(--ink-rgb), .45)' : 'none' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: '18px', fontWeight: 500, color: sc, whiteSpace: 'nowrap' }}>
                    <span style={{ flex: 'none', width: 8, height: 8, borderRadius: '50%', background: sdColour(Math.max(0.25, Math.abs(kk))) }} />{sdl(kk)}{isRule ? ' · rule' : ''}
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span style={{ fontSize: 22, lineHeight: '26px', fontWeight: 700, letterSpacing: '-.01em', color: fc, whiteSpace: 'nowrap' }}>{fmtK(r.K)}</span>
                    <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 500, color: sc, whiteSpace: 'nowrap' }}>{pk >= 0 ? '↑' : '↓'}{(Math.abs(pk) * 100).toFixed(1)}%</span>
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingTop: 8, borderTop: `1px solid ${on ? 'rgba(0, 0, 0, calc(.12 * var(--sh)))' : 'var(--rule)'}` }}>
                    <span title="Chance it finishes out of the money, from this expiry’s IV" style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500, color: fc, whiteSpace: 'nowrap' }}>{wr}% win</span>
                    {oi && <span title="Open interest, contracts" style={{ fontSize: 13, lineHeight: '18px', fontWeight: 500, color: sc, whiteSpace: 'nowrap' }}>{oi}</span>}
                    {lv && <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 400, color: fc, textWrap: 'balance' } as CSSProperties}>{lv}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ fontSize: 12, lineHeight: '16px', color: MU }}>Contracts · {put ? 'puts' : 'calls'}</span>
          <div style={{ display: 'grid', gridTemplateColumns: '40px minmax(0,1fr) 40px', alignItems: 'center', height: 48, borderRadius: 14, background: 'rgba(128,128,128,.24)' }}>
            <button type="button" className="bare" onClick={() => setN(n - 1)} aria-label="One fewer" style={{ textAlign: 'center', fontSize: 20, lineHeight: '48px', fontWeight: 500 }}>−</button>
            <input type="text" inputMode="numeric" aria-label={`Contracts, ${put ? 'puts' : 'calls'}`} value={String(n)}
              onChange={(ev) => { const v = ev.target.value.replace(/\D/g, '').slice(0, 3); setN(+v || 0); }}
              style={{ width: '100%', minWidth: 0, border: 'none', background: 'transparent', color: K, textAlign: 'center', fontSize: 17, fontWeight: 500, outline: 'none' }} />
            <button type="button" className="bare" onClick={() => setN(n + 1)} aria-label="One more" style={{ textAlign: 'center', fontSize: 20, lineHeight: '48px', fontWeight: 500 }}>+</button>
          </div>
        </div>
      </div>
      {cv && (cv.sold > 0 || cv.capShares + cv.capOtm > 0) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: '4px 10px', fontSize: 14, lineHeight: '20px' }}>
          <span style={{ fontSize: 12, color: MU }}>Cover</span>
          <span style={{ fontWeight: 500, color: wd(14) }}>{cv.uncovered > 0 ? `${cv.uncovered} uncovered` : 'Covered'}</span>
          <span style={{ color: MT }}>
            {cv.sold} calls sold{cv.open && cv.sale ? ` (${cv.open} open, ${cv.sale} new)` : ''}, {cv.byShares + cv.byOtm} covered · {cv.byShares} from shares + {cv.byOtm} calls bought
          </span>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 110px 140px auto', gap: 20, alignItems: 'center', paddingTop: 12, borderTop: '1px solid var(--rule)' }}>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 500 }}>{legs.length ? `Sell ${desc} · ${e.label}` : 'Nothing to sell yet: set a count'}</span>
          <span style={{ fontSize: 13, lineHeight: '18px', color: MU }}>
            Editing the {put ? 'put' : 'call'} side{legs.length ? ' · ' + legs.map((l) => `${price(l.p)} a ${l.put ? 'put' : 'call'}`).join(', ') : ''}
          </span>
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <span style={{ fontSize: 12, color: MU }}>Cash today</span>
          <span style={{ fontSize: 17, fontWeight: 500, color: K }}>{sg(cash, mask(money(cash)))}</span>
        </span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <span style={{ fontSize: 12, color: MU }}>Net Δ after</span>
          <span style={{ fontSize: 17, fontWeight: 500, color: K, whiteSpace: 'nowrap' }}>{net == null ? '-' : `${net < 0 ? 'Short' : 'Long'} ${count(net)}`}</span>
        </span>
        <button type="button" className="bare" onClick={tryIt} disabled={!legs.length && !tried}
          style={{ padding: '10px 22px', borderRadius: 999, fontSize: 14, lineHeight: '18px', fontWeight: 500, whiteSpace: 'nowrap', transition: 'background .2s',
            background: tried ? 'rgba(var(--green-rgb), .18)' : 'rgba(128,128,128,.24)', color: tried ? wd(14) : K, opacity: legs.length || tried ? 1 : 0.4 }}>{tried ? 'In What if · Undo' : 'Try in What if'}</button>
      </div>
    </div>
    {M.alerts.length > 0 && (
      <div role="status" aria-label="Alerts" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <span style={kicker}>Today</span>
        {M.alerts.map((a) => {
          const closed = a.s !== 'touch';
          return (
            <span key={a.k} style={{ display: 'flex', alignItems: 'center', gap: 6, height: 28, padding: '0 12px', borderRadius: 999, fontSize: 13, fontWeight: 400, whiteSpace: 'nowrap',
              background: closed ? K : 'rgba(var(--yellow-rgb), .12)', boxShadow: closed ? 'none' : 'inset 0 0 0 1px rgba(var(--yellow-rgb), .55)', color: closed ? 'var(--page)' : wd(13) }}>
              {!closed && <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--yellow)' }} />}{a.text}
            </span>
          );
        })}
      </div>
    )}
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: 27 * 2 + 24, maxWidth: 980 }}>
      <span style={kicker}>The read · {e.long}{M.picked ? '' : ' · the rule’s strikes'}</span>
      <p key={M.read.lead + M.read.rest} className="swp-fade" style={{ margin: 0, fontSize: 19, lineHeight: '27px', letterSpacing: '-.01em', textWrap: 'pretty' }}>
        <span style={{ fontWeight: 500, color: K }}>{M.read.lead}</span> <span style={{ fontWeight: 400, color: 'rgba(var(--ink-rgb), .72)' }}>{M.read.rest}</span>
      </p>
    </div>
    <Lanes d={d} M={M} t={t} mask={mask} />
  </>;
}
/** The expiry chips (Nik, 6 Dec 2026: every listed expiry, out to the last LEAP): the segmented look at 100 px a chip,
    the row scrolling sideways, the picked chip kept in view and the edges fading where there are more. */
function ExpiryChips({ items, value, onPick }: { items: [string, string][]; value: string; onPick: (v: string) => void }) {
  const box = useRef<HTMLDivElement>(null), rm = useReducedMotion();
  const [edge, setEdge] = useState({ l: false, r: false });
  const look = () => { const b = box.current; if (b) setEdge({ l: b.scrollLeft > 2, r: b.scrollLeft + b.clientWidth < b.scrollWidth - 2 }); };
  useEffect(() => {
    const b = box.current, el = b?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (b && el) {
      const l = el.offsetLeft, r = l + el.offsetWidth;
      if (l < b.scrollLeft + 24 || r > b.scrollLeft + b.clientWidth - 24) b.scrollTo({ left: Math.max(0, l - (b.clientWidth - el.offsetWidth) / 2), behavior: rm ? 'auto' : 'smooth' });
    }
    look();
  }, [value, items.length, rm]);
  useEffect(() => { window.addEventListener('resize', look); return () => window.removeEventListener('resize', look); }, []);
  const fade = `linear-gradient(to right, ${edge.l ? 'transparent, #000 40px' : '#000'}, ${edge.r ? '#000 calc(100% - 40px), transparent' : '#000'})`;
  return (
    <div ref={box} className="swp-scroll" onScroll={look}
      style={{ flex: '1 1 0', minWidth: 0, maxWidth: items.length * 100 + 4, overflowX: 'auto', WebkitMaskImage: fade, maskImage: fade }}>
      <Segmented label="Expiry" items={items} value={value} onPick={onPick} wrapStyle={{ width: items.length * 100 + 4 }} />
    </div>
  );
}
const fmtK = (K: number) => String(+K.toFixed(2));
/** "OI 5.5K", "OI 840"; nothing when the chain sends none. */
const oiText = (oi: number | null | undefined) => (oi == null || !Number.isFinite(+oi) ? '' : 'OI ' + (+oi >= 999.5 ? String(+(+oi / 1e3).toFixed(1)) + 'K' : String(Math.round(+oi))));
/** The level a strike meets (Current Web calc, SunnyStrikes): "At 20-day" when one sits on the strike (within half a
    strike step or 0.4%), else "Hits ceiling first" for the first one between today and the strike; nothing when the
    way is clear. Levels: the gamma ceiling, floor and flip, the nearest resistance and support, the four averages. */
function levelAt(M: IntelModel, K: number, put: boolean): string {
  const lv = M.lv, S = M.S, tol = Math.max(stepOf(S) * 0.5, S * 0.004);
  const L = ([['ceiling', lv.ceiling], ['floor', lv.floor], ['flip', lv.flip], ['resistance', lv.resistance], ['support', lv.support],
    ['20-day', lv.sma20], ['50-day', lv.sma50], ['100-day', lv.sma100], ['200-day', lv.sma200]] as [string, number | null | undefined][])
    .filter((z): z is [string, number] => z[1] != null && Number.isFinite(z[1]) && z[1] > 0);
  const at = L.find((z) => Math.abs(z[1] - K) <= tol);
  if (at) return 'At ' + at[0];
  const way = L.filter((z) => (put ? z[1] < S && z[1] > K : z[1] > S && z[1] < K)).sort((a, b) => Math.abs(a[1] - S) - Math.abs(b[1] - S))[0];
  return way ? `Hits ${way[0]} first` : '';
}
