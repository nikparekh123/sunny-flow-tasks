// Forecast (handoff 2026-12-20-sundial-forecast-planner §3; reference/Calculator.dc.html is the spec): the hedge card,
// What if, Past periods. The hedge is the system's rule (QQQ closes down 3% or more: short QQQ for 20 sessions); the
// short is read from IBKR (Nik, 20 Dec: no "I've put it on" button). Nothing on this page places or sizes a trade.
import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import type { J } from '../lib/data';
import { Disc } from '../income/ui';
import { A, BC, HEDGE_C, K1, LIM, TFS, $k, colourOf, cm, dm, how, rgba, sP, scenario, tint, wdm } from './fcModel';
import { SVG_LOGOS } from './logos';

export const T = {
  page: 'var(--sc-page)', card: 'var(--sc-card)', ink: 'var(--sc-ink)', mu: 'var(--sc-mu)', trk: 'var(--sc-trk)', ring: 'var(--sc-ring)',
  redT: 'var(--sc-redT)', grnT: 'var(--sc-grnT)', amb: 'var(--sc-amb)', red: 'var(--sc-red)',
};
/** Dark or light, as the page is now (light while the market is open). */
export function useDark() {
  const read = () => document.documentElement.dataset.theme !== 'light';
  const [dk, setDk] = useState(read);
  useEffect(() => {
    const ob = new MutationObserver(() => setDk(read()));
    ob.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => ob.disconnect();
  }, []);
  return dk;
}
export const Logo = ({ t, size }: { t: string; size: number }) => (SVG_LOGOS.has(t)
  ? <Disc t={t} size={size} fs={Math.max(6, size * 0.25)} pct={100} src={`/logos/${t}.svg`} style={{ overflow: 'hidden' }} />
  : <Disc t={t} size={size} fs={Math.max(6, size * 0.25)} pct={62} />);
/** + and −, drawn (README §5: never typed). */
export const Pm = ({ up, s = 14 }: { up: boolean; s?: number }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" aria-hidden="true" style={{ display: 'block', flex: 'none' }}>
    <path d={up ? 'M6 12h12M12 6v12' : 'M6 12h12'} />
  </svg>
);
const bare: CSSProperties = { all: 'unset', cursor: 'pointer', boxSizing: 'border-box' };
const h2: CSSProperties = { margin: 0, fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.01em' };
const CSS = `
.cq-b{transition:height .42s cubic-bezier(.22,.9,.24,1)}
.cq-p{transition:height .42s cubic-bezier(.22,.9,.24,1)}
.cq-c{transition:background-color .45s ease,box-shadow .3s ease,color .3s ease}
.cq-row{scrollbar-width:none}.cq-row::-webkit-scrollbar{display:none}
.cq-sl{-webkit-appearance:none;appearance:none;display:block;width:100%;height:30px;margin:0;padding:0;background:transparent;cursor:pointer}
.cq-sl:focus{outline:none}
.cq-sl::-webkit-slider-runnable-track{height:6px;border-radius:3px;background:linear-gradient(to right,var(--cq-fill) 0,var(--cq-fill) var(--cq-pct),var(--cq-trk) var(--cq-pct),var(--cq-trk) 100%)}
.cq-sl::-moz-range-track{height:6px;border-radius:3px;background:linear-gradient(to right,var(--cq-fill) 0,var(--cq-fill) var(--cq-pct),var(--cq-trk) var(--cq-pct),var(--cq-trk) 100%)}
.cq-sl::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:24px;height:24px;margin-top:-9px;border-radius:50%;border:none;background:var(--cq-th);box-shadow:0 1px 6px rgba(0,0,0,.35);transition:transform .15s ease}
.cq-sl::-moz-range-thumb{width:24px;height:24px;border-radius:50%;border:none;background:var(--cq-th);box-shadow:0 1px 6px rgba(0,0,0,.35)}
.cq-sl:active::-webkit-slider-thumb{transform:scale(1.12)}
.cq-sl:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 4px rgba(127,127,127,.4)}
@media (prefers-reduced-motion:reduce){.cq-b,.cq-p,.cq-c{transition:none}.cq-sl::-webkit-slider-thumb{transition:none}}
`;

/* ════════════════ the hedge card (§3a) ════════════════ */
/** The options held with the hedge (server: forecast.ts heldOf; Nik, 21 Dec 2026): "12 calls", "3 puts", "15 options". */
export const heldWord = (hd: J) => { const ls = hd.legs as J[], n = A(hd.n as number), w = ls.every((l) => !l.put) ? 'call' : ls.every((l) => l.put) ? 'put' : 'option';
  return `${cm(n)} ${w}${n === 1 ? '' : 's'}`; };
export function hedgeWords(h: J) {
  const sh = h.short?.shares ?? h.size;
  const hd = (h.held?.legs?.length ? h.held : null) as J | null;
  const c = (hd ? null : h.calls) as J | null, hw = hd ? ` · ${heldWord(hd)}` : '';
  switch (h.state) {
    case 'start': return { st: 'Start the hedge / pre-calculated by the system', t: `Short ${cm(h.size)} QQQ`,
      s: c ? `and buy ${c.n} calls · $${cm(c.K)} · ${wdm(c.ex)} · about $${cm(c.cost)}` : '', cnt: `${h.gone} of 20 sessions gone · ${h.left} left`, pill: 'Start the hedge', note: `short ${cm(h.size)} QQQ` };
    case 'run': return { st: `Hedge on / ${h.left} sessions left`, t: `Hold ${cm(sh)} QQQ short`,
      s: `Close it on ${dm(h.end)}, unless a new −3% day starts the 20 again.${sh !== h.sizeRule ? ` The rule now says ${cm(h.sizeRule)}.` : ''}`, cnt: `${h.gone} of 20 sessions · ${h.left} left`, pill: 'Hedge on', note: `short ${cm(sh)} QQQ${hw} · ${h.left} left` };
    case 'close': return { st: 'Close the hedge', t: `Buy back ${cm(sh)} QQQ`, s: hd ? `20 sessions done and no new −3% day. Your ${heldWord(hd)} run to ${dm((hd.legs as J[])[0].ex)}.` : '20 sessions done and no new −3% day. Let this week’s calls run out.', cnt: '20 of 20 sessions', pill: 'Close the hedge', note: `buy back ${cm(sh)} QQQ` };
    default: return { st: 'No hedge needed', t: 'Nothing to do', s: `No −3% day in the last ${h.quiet} sessions.`, cnt: h.trig ? 'the last 20 sessions ran out' : '', pill: 'No hedge needed', note: '' };
  }
}

function HedgeCard({ fc, dk, narrow }: { fc: J; dk: boolean; narrow: boolean }) {
  const h = fc.hedge, hs = h.state as string, hcol = HEDGE_C[hs] ?? HEDGE_C.none, hc = tint(hcol, dk), w = hedgeWords(h);
  const bars = h.bars as J[], SLOTS = bars.length, xOf = (i: number) => `${(((i + 0.5) / SLOTS) * 100).toFixed(3)}%`;
  const on = hs === 'run' || hs === 'close', TR = h.trI as number, today = h.todayI as number, endI = h.endI as number;
  const hatch = `repeating-linear-gradient(135deg, ${hcol} 0 2px, transparent 2px 5px)`, faint = dk ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.1)';
  const ax = dk ? 'rgba(255,255,255,.28)' : 'rgba(0,0,0,.25)', dash = dk ? 'rgba(255,255,255,.34)' : 'rgba(0,0,0,.3)';
  const days = (h.days ?? []) as J[], byD = new Map(days.map((x) => [x.d, x]));
  const Q = bars.map((b, i) => {
    const v = b.q as number | null, k = TR >= 0 ? i - TR : -99, inSpan = k >= 1 && k <= 20, used = inSpan && i <= today, nd = on && b.d ? byD.get(b.d)?.net ?? null : null;
    const up = v != null && v >= 0, px = v == null ? 0 : Math.max(2, Math.round(A(v) * 14));
    return {
      t: v == null ? 29 : up ? 30 - Math.min(30, px) : 30, h: v == null ? 0 : up ? Math.min(30, px) : Math.min(54, px), bg: i === TR ? T.ink : hc.mu,
      sb: !inSpan ? 'transparent' : hs === 'none' ? faint : used ? (on ? hcol : hatch) : faint, sr: !inSpan ? '0' : k === 1 ? '3px 0 0 3px' : k === 20 ? '0 3px 3px 0' : '0',
      nt: nd == null ? 17 : nd >= 0 ? 17 - Math.min(17, Math.max(2, Math.round(A(nd) / 1000 * 4))) : 17, nh: nd == null ? 0 : Math.min(17, Math.max(2, Math.round(A(nd) / 1000 * 4))), nb: nd == null ? 'transparent' : nd < 0 ? T.redT : T.grnT,
    };
  });
  const LB: { l: string; x: string; w: number; c: string }[] = [];
  if (TR >= 0) LB.push({ l: dm(h.trig.d), x: xOf(TR), w: 600, c: T.ink });
  const todayD = bars[today]?.d as string | undefined;
  if (hs === 'none') LB.push({ l: TR >= 0 ? `today, ${h.quiet} sessions on` : `today, ${todayD ? dm(todayD) : ''}`, x: xOf(today), w: 400, c: hc.mu });
  else if (hs === 'close') LB.push({ l: `today, ${todayD ? dm(todayD) : ''}`, x: xOf(today), w: 600, c: T.ink });
  else { LB.push({ l: `today, ${todayD ? dm(todayD) : ''}`, x: xOf(today), w: 600, c: T.ink }); if (endI >= 0 && h.end) LB.push({ l: `ends ${dm(h.end)}`, x: xOf(Math.min(endI, SLOTS - 1)), w: 400, c: hc.mu }); }
  const sum = days.reduce((a, x) => ({ book: a.book + (x.book ?? 0), hedge: a.hedge + x.hedge, net: a.net + (x.net ?? 0) }), { book: 0, hedge: 0, net: 0 });
  const sumT = days.length ? `${hs === 'close' ? 'Over the 20 sessions' : `Since ${dm(days[0].d)}`}: book ${K1(sum.book)}, hedge ${K1(sum.hedge)}, net` : 'Since it was put on: no full session yet';

  return (
    <section aria-label="The hedge" style={{ display: 'flex', flexDirection: narrow ? 'column' : 'row', borderRadius: 28, overflow: 'hidden', background: hc.cbg, boxShadow: T.ring }}>
      <div style={{ flex: 'none', boxSizing: 'border-box', width: narrow ? '100%' : 400, display: 'flex', flexDirection: 'column', gap: 8, padding: '24px 26px' }}>
        <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, color: hs === 'none' ? hc.mu : T.ink }}>{w.st}</span>
        <span style={{ fontSize: 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em', whiteSpace: 'nowrap' }}>{w.t}</span>
        {w.s && <span style={{ fontSize: 13, lineHeight: '18px', color: hc.mu, textWrap: 'pretty' }}>{w.s}</span>}
        {h.held?.legs?.length > 0 && (() => {
          // the options held with the hedge (21 Dec 2026): one line a contract, what they cost and are worth, and the short
          // and the options together in shares
          const hd = h.held as J, ls = hd.legs as J[], kind = ls.every((l) => !l.put) ? 'Calls' : ls.every((l) => l.put) ? 'Puts' : 'Options';
          const tog = h.short ? `Short and ${kind.toLowerCase()} together` : `The ${kind.toLowerCase()}`;
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 10, paddingTop: 14, borderTop: `1px solid ${hc.hl}` }}>
              <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>{kind} held with it</span>
              {ls.map((l) => (
                <span key={`${l.put}${l.K}${l.ex}`} style={{ fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-.01em' }}>
                  {cm(A(l.n))} {l.n < 0 ? 'sold ' : ''}{l.put ? 'puts' : 'calls'} · ${cm(l.K)} · {wdm(l.ex)}
                </span>
              ))}
              <span style={{ fontSize: 13, lineHeight: '18px', color: hc.mu }}>
                Paid {$k(hd.paid)}{hd.now != null ? `, worth ${$k(hd.now)} now` : ''}. {tog} move like {cm(A(hd.net))} shares {hd.net < 0 ? 'short' : 'long'}.
              </span>
            </div>
          );
        })()}
      </div>
      <div style={{ flex: 1, minWidth: 0, boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 6, padding: '22px 28px 20px', background: hc.pbg }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, fontSize: 12, lineHeight: '16px', color: hc.mu }}>
          <span>QQQ, day by day</span><span style={{ fontWeight: 600, color: T.ink }}>{w.cnt}</span>
        </div>
        <div style={{ position: 'relative', height: 84 }}>
          <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 30, height: 1, background: ax }} />
          <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 72, borderTop: `1px dashed ${dash}` }} />
          <span style={{ position: 'absolute', left: 0, top: 56, fontSize: 11, lineHeight: '14px', color: hc.mu }}>−3%</span>
          <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: xOf(today), width: 1, background: dash }} />
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex' }}>
            {Q.map((q, i) => <span key={i} style={{ flex: '1 1 0', position: 'relative' }}><span style={{ position: 'absolute', left: '50%', width: 6, marginLeft: -3, top: q.t, height: q.h, borderRadius: 3, background: q.bg }} /></span>)}
          </div>
          {TR >= 0 && <span style={{ position: 'absolute', left: `calc(${xOf(TR)} + 9px)`, top: 50, fontSize: 12, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap' }}>{dm(h.trig.d)} {sP(h.trig.q)}</span>}
        </div>
        <div aria-hidden="true" style={{ display: 'flex', height: 6 }}>{Q.map((q, i) => <span key={i} style={{ flex: '1 1 0', height: 6, background: q.sb, borderRadius: q.sr }} />)}</div>
        <div style={{ position: 'relative', height: 16, fontSize: 11, lineHeight: '16px', color: hc.mu }}>
          {LB.map((l) => <span key={l.l} style={{ position: 'absolute', top: 0, left: l.x, transform: 'translateX(-50%)', whiteSpace: 'nowrap', fontWeight: l.w, color: l.c }}>{l.l}</span>)}
        </div>
        {on && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6, paddingTop: 12, borderTop: `1px solid ${hc.hl}` }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, fontSize: 12, lineHeight: '16px', color: hc.mu }}>
              <span>Your result per day, book and hedge together</span>
              <span>{sumT} {days.length > 0 && <span style={{ fontWeight: 600, fontSize: 14, color: sum.net < 0 ? T.redT : T.grnT }}>{K1(sum.net)}</span>}</span>
            </div>
            <div style={{ position: 'relative', height: 34 }}>
              <span aria-hidden="true" style={{ position: 'absolute', left: 0, right: 0, top: 17, height: 1, background: ax }} />
              <div aria-hidden="true" style={{ position: 'absolute', inset: 0, display: 'flex' }}>
                {Q.map((q, i) => <span key={i} style={{ flex: '1 1 0', position: 'relative' }}><span style={{ position: 'absolute', left: '50%', width: 6, marginLeft: -3, top: q.nt, height: q.nh, borderRadius: 3, background: q.nb }} /></span>)}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/* ════════════════ What if (§3b) ════════════════ */
const IC: Record<string, string> = {
  idx: 'M3 17l5-5 4 3 8-9M15 6h5v5',
  usd: 'M12 3v18M16.5 7.5c0-1.7-2-3-4.5-3s-4.5 1.3-4.5 3.2c0 4.3 9 2.3 9 6.6 0 1.9-2 3.2-4.5 3.2s-4.5-1.3-4.5-3',
  y10: 'M6 18L18 6M7.5 10a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4zM16.5 18.4a2.2 2.2 0 100-4.4 2.2 2.2 0 000 4.4z',
  gld: 'M9 6h6l2 5H7l2-5zM4 13h6l2 5H2l2-5zM14 13h6l2 5H12l2-5z',
  slv: 'M12 4c4 0 7 1.3 7 3s-3 3-7 3-7-1.3-7-3 3-3 7-3zM5 7v5c0 1.7 3 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3 3 7 3s7-1.3 7-3v-5',
  oil: 'M12 3c3.5 4.5 6 7.8 6 11a6 6 0 01-12 0c0-3.2 2.5-6.5 6-11z',
};
const Icon = ({ d }: { d: string }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
);
type Half = { D: boolean; H: number; mh: number; Bg: string; In: string; Fill: string; V: string; S: string };
const OFF: Half = { D: true, H: 0, mh: 0, Bg: 'transparent', In: '0%', Fill: 'transparent', V: '', S: '' };

function WhatIf({ fc, dk, narrow }: { fc: J; dk: boolean; narrow: boolean }) {
  const drivers = fc.drivers as J[], bets = drivers.filter((d) => d.kind === 'bet');
  const [dr, setDr] = useState<string>(() => bets[0]?.id ?? 'all');
  const [hg, setHg] = useState(true);
  const [tf, setTf] = useState('d');
  const [am, setAm] = useState<Record<string, number>>({});
  // Nik, 21 Dec: the amount stays put when another card is picked. One % amount for every card that moves in %; a card
  // with a smaller limit (the factors, 20%) shows it cut to its limit and leaves the shared amount alone until slid.
  // Rates move in points, a different unit, so each keeps its own.
  const [pct, setPct] = useState<number>(() => (drivers.find((x) => x.id === dr) ?? drivers[0])?.at ?? -10);
  const D = drivers.find((x) => x.id === dr) ?? drivers[0];
  // Nik, 21 Dec: bets, the whole book and the indexes go to 50% each way (the server still sends 20); the factors (the
  // dollar, gold, oil, rates) keep their own limit, a 50% move in the dollar means nothing
  const mx = D.kind === 'factor' ? (D.mx ?? 20) : Math.max(D.mx ?? 20, 50), stp = D.step ?? 1, amt = D.pts ? am[D.id] ?? D.at : Math.max(-mx, Math.min(mx, pct));
  const T0 = TFS.find((x) => x[0] === tf) ?? TFS[0], days = T0[2];
  const s = useMemo(() => scenario(fc, D, amt, days), [fc, D, amt, days]);
  const pts = !!D.pts, aT = (v: number) => (v < 0 ? '−' : v > 0 ? '+' : '') + (pts ? A(v).toFixed(2) : A(v)) + (pts ? ' pt' : '%');
  const clampA = (v: number) => Math.max(-mx, Math.min(mx, Math.round(v * 100) / 100));
  const setAmt = (v: number) => (D.pts ? setAm((o) => ({ ...o, [D.id]: clampA(v) })) : setPct(clampA(v)));
  const colOf = (d: J) => colourOf(d, bets);
  const wcol = colOf(D), wc = tint(wcol, dk), hgc = tint(BC.hedge, dk);
  const bookV = fc.book?.value ?? 0, H = fc.hedge.size ?? 0, calls = fc.hedge.calls as J | null;

  // the words: a bet of two or more names is plural
  const plural = D.kind === 'bet' && (D.own || (D.tk as string[]).length > 1);
  const lbl = D.kind === 'bet' && D.own ? 'Names on their own' : D.l;
  const verb = amt < 0 ? (plural ? 'fall ' : 'falls ') : amt > 0 ? (plural ? 'rise ' : 'rises ') : (plural ? 'do not move' : 'does not move');
  const sentence = `${lbl} ${verb}${amt ? aT(A(amt)).replace('+', '') + ' ' + T0[3] : ''}`;
  const sub = D.kind === 'factor' ? `How the book has usually moved when ${D.l.toLowerCase()} moved, over six months.` : D.kind === 'index' ? `${D.l} moves and each name follows by its own link.` : D.nm;
  const shown = hg ? s.net : s.book;
  const status = days !== 1 ? '' : hg ? (s.net < -LIM ? 'Past $25K even hedged' : s.book < -LIM ? 'Past $25K unhedged' : 'Inside $25K') : (s.book < -LIM ? 'Past $25K without the hedge' : 'Inside $25K');
  const past = status.startsWith('Past');
  const rows: { l: string; v: string }[] = hg ? [{ l: 'No hedge', v: K1(s.book) }, { l: 'The hedge adds', v: K1(s.hedge) }] : [{ l: 'With the hedge', v: K1(s.net) }, { l: 'The hedge would add', v: K1(s.hedge) }];
  if (s.weeks) rows.push({ l: `${s.weeks} ${s.weeks > 1 ? 'weeks' : 'week'} of hedge calls`, v: K1(-s.callCost) });
  const rel = D.kind === 'factor' && D.link != null ? A(D.link) : null, relW = rel == null ? null : rel < 0.1 ? 'None' : rel < 0.3 ? 'Weak' : rel < 0.6 ? 'Medium' : 'Strong';
  if (relW) rows.push({ l: 'Link to the book', v: `${relW} (${D.link.toFixed(2)})` });

  // the columns: each bet in dollars, the hedge and the portfolio, the indexes in percent
  const betVals = bets.map((b) => s.byBet.get(b.id) ?? 0);
  const vals = [...betVals, s.book, s.hedge, s.net], IX = [s.ix.QQQ, s.ix.SPY, s.ix.IWM];
  const ngM = Math.max(0, ...vals.map((v) => -v)), psM = Math.max(0, ...vals), ixM = Math.max(0.01, ...IX.map(A)), ngI = Math.max(0, ...IX.map((v) => -v)), psI = Math.max(0, ...IX);
  const ease = Math.min(1, A(amt) / (mx * 0.25)), Zt = Math.max(0.22, Math.min(0.78, Math.max(ngM / ((ngM + psM) || 1), ngI > 0 && psI === 0 ? 0.22 : 0))), Z = 0.5 + (Zt - 0.5) * ease, CH = 330;
  const hatch = `repeating-linear-gradient(135deg, ${dk ? 'rgba(255,255,255,.4)' : 'rgba(0,0,0,.38)'} 0 1.5px, ${dk ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.04)'} 1.5px 7px)`;
  const sideOf = (v: number) => (v <= -0.05 ? 'n' : 'p') as 'n' | 'p';
  const col = (l: string, sNote: string, v: number, c: string, o: { pct?: boolean; big?: boolean; ghost?: number; off?: boolean } = {}) => {
    const pc = !!o.pct, big = !!o.big, w = big ? 58 : 40;
    const fr = (x: number) => (pc ? A(x) / ixM : x < 0 ? (ngM ? -x / ngM : 0) : (psM ? x / psM : 0));
    const txt = (x: number) => (pc ? sP(x) : K1(x));
    const grad = (k: string) => `linear-gradient(${k === 'n' ? 'to bottom' : 'to top'}, ${rgba(c, dk ? 0.38 : 0.5)}, ${c})`;
    const mk = (val: number, ghosted: boolean, In: string, V: string, S: string): Half => {
      const k = sideOf(val), pane = (k === 'n' ? Z : 1 - Z) * CH;
      return { D: true, mh: A(val) > 0 ? 4 : 0, H: Math.round(Math.max(0, pane - (big ? 62 : 30)) * Math.min(1, fr(val)) * ease), Bg: ghosted ? hatch : grad(k), In, Fill: c, V, S };
    };
    const r = { l, s: sNote, dot: c, n: OFF, p: OFF, w, vf: big ? 26 : 16, vc: big ? (v <= -50 ? T.redT : v >= 50 ? T.grnT : T.ink) : T.ink };
    const g = o.ghost != null && A(o.ghost) >= 50 ? o.ghost : null;
    if (o.off) { r[sideOf(v)] = mk(v, true, '0%', '', `would add ${txt(v)}`); return r; }
    if (g == null) { r[sideOf(v)] = mk(v, false, '0%', txt(v), ''); return r; }
    const gS = `no hedge ${K1(g)}`;
    if (sideOf(v) !== sideOf(g)) { r[sideOf(v)] = mk(v, false, '0%', txt(v), ''); r[sideOf(g)] = mk(g, true, '0%', '', gS); }
    else if (A(g) > A(v)) r[sideOf(v)] = mk(g, true, `${((A(v) / A(g)) * 100).toFixed(2)}%`, txt(v), gS);
    else r[sideOf(v)] = mk(v, false, '0%', txt(v), gS);
    return r;
  };
  const W = (fc.names as J[]).reduce((m, n) => m.set(n.t, n.w), new Map<string, number>());
  const nameOf = new Map((fc.names as J[]).map((n) => [n.t, n.name as string]));
  const betNote = (b: J) => {
    if (b.id === D.id) return b.own ? 'you moved them' : 'you moved it';
    if (D.kind === 'all') return `${Math.round(b.money ?? 0)}% of the book`;
    if (D.kind === 'factor') {
      const ts = (fc.names as J[]).filter((n) => (n.bet ?? 'own') === b.id).map((n) => n.t);
      const top = ts.sort((x, y) => A(s.byName.get(y) ?? 0) - A(s.byName.get(x) ?? 0))[0];
      return top ? `mostly ${nameOf.get(top) ?? top}` : '';
    }
    const ts = (fc.names as J[]).filter((n) => (n.bet ?? 'own') === b.id), w = ts.reduce((x, n) => x + (W.get(n.t) ?? 0), 0);
    const bb = w > 0 ? ts.reduce((x, n) => x + (n.b?.[D.id] ?? 0) * (W.get(n.t) ?? 0), 0) / w : 0;
    return bb >= 0.6 ? 'follows closely' : bb >= 0.3 ? 'follows' : bb >= 0.1 ? 'follows a little' : bb <= -0.1 ? 'the other way' : 'barely moves';
  };
  const G = [
    { t: 'Your bets, in dollars', fx: `${Math.max(2, bets.length)} 1 0`, bl: 'transparent', B: bets.map((b) => col(b.own ? 'On their own' : b.l, betNote(b), s.byBet.get(b.id) ?? 0, colOf(b))) },
    { t: 'Whole portfolio', fx: '2.5 1 0', bl: dk ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.1)', B: hg
      ? [col('The hedge', `short ${cm(H)} QQQ`, s.hedge, BC.hedge), col('Portfolio', 'hatched is no hedge', s.net, dk ? '#F2F2F2' : '#212121', { big: true, ghost: s.book })]
      : [col('The hedge', 'off', s.hedge, BC.hedge, { off: true }), col('Portfolio', 'no hedge', s.book, dk ? '#F2F2F2' : '#212121', { big: true })] },
    { t: 'The indexes, in percent', fx: '3 1 0', bl: dk ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.1)', B: [col('QQQ', 'Nasdaq 100', IX[0], BC.qqq, { pct: true }), col('SPY', 'S&P 500', IX[1], BC.spy, { pct: true }), col('IWM', 'Russell 2000', IX[2], BC.iwm, { pct: true })] },
  ];
  const relLine = relW == null ? '' : relW === 'Strong' ? 'Strong link.' : relW === 'Medium' ? 'Medium link.' : relW === 'Weak' ? 'Weak link. Not reliable.' : 'No link. Not reliable.';
  let relS = relW == null
    ? (D.kind === 'index' ? 'The other two indexes show their usual move beside the one you moved.' : 'How the other bets and the indexes follow is their usual link to what you moved.')
    : rel! < 0.3 ? `The book and ${D.l.toLowerCase()} have barely moved together over six months, so do not act on these numbers.`
      : (D.mkt ?? 0) >= 0.5 ? `Most of this is the market moving with ${D.l.toLowerCase()}, not ${D.l.toLowerCase()} itself.` : `Much of this is ${D.l.toLowerCase()} itself, not the market moving with it.`;
  if (days > 1) relS += ' Over a longer stretch the shares move the same; the options are priced with less time left' + (hg ? ', and the hedge counts for the whole stretch.' : '.');

  // the picker cards
  const logos = (d: J) => {
    const tk: string[] = d.kind === 'all' ? (d.tk as string[]).slice(0, 5) : (d.tk as string[]).slice(0, 7);
    const more = (d.tk as string[]).length - tk.length;
    return { tk, more };
  };
  const ftOf = (d: J) => (d.kind === 'all' ? `about ${$k(bookV)}` : d.kind === 'bet' ? (d.own ? `${Math.round(d.money ?? 0)}% of the book` : `Bet ${d.n} · ${Math.round(d.money ?? 0)}% of the book`) : '');
  const Pick = ({ d, w }: { d: J; w: number }) => {
    const on = d.id === D.id, c = tint(colOf(d), dk), isLogo = d.kind === 'bet' || d.kind === 'all', lg = isLogo ? logos(d) : null, ft = ftOf(d);
    return (
      <button className="cq-c" type="button" aria-pressed={on} aria-label={`${d.kind === 'bet' && d.own ? 'On their own' : d.l}: ${d.nm}`} onClick={() => setDr(d.id)}
        style={{ ...bare, flex: 'none', width: w, minHeight: 164, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10, padding: '14px 12px 13px', borderRadius: 20,
          background: on ? c.pbg : c.cbg, boxShadow: on ? '0 0 0 2px var(--sc-ink)' : T.ring, transform: on ? 'translateY(-2px)' : 'none',
          transition: 'box-shadow .22s ease, transform .22s cubic-bezier(.2,.7,.2,1)', scrollSnapAlign: 'start' }}>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 9, minWidth: 0 }}>
          {isLogo
            ? <span style={{ display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start', gap: 4, minHeight: 30 }}>
                {lg!.tk.map((t) => <Logo key={t} t={t} size={21} />)}
                {lg!.more > 0 && <span style={{ width: 21, height: 21, borderRadius: '50%', background: '#E9E9E9', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 7, fontWeight: 700, color: '#1A1A1A' }}>+{lg!.more}</span>}
              </span>
            : <span style={{ display: 'flex', width: 30, height: 30, borderRadius: '50%', alignItems: 'center', justifyContent: 'center', background: rgba(colOf(d), dk ? 0.22 : 0.16), color: colOf(d) }}><Icon d={IC[d.kind === 'index' ? 'idx' : d.id] ?? IC.idx} /></span>}
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
            <span style={{ fontSize: 15, lineHeight: '19px', fontWeight: 600, letterSpacing: '-.01em', color: T.ink }}>{d.kind === 'bet' && d.own ? 'On their own' : d.l}</span>
            {ft && <span style={{ fontSize: 11, lineHeight: '14px', fontWeight: 600, color: c.mu }}>{ft}</span>}
          </span>
        </span>
        <span style={{ fontSize: 11, lineHeight: '14px', color: c.mu, textWrap: 'pretty' }}>{d.nm}</span>
      </button>
    );
  };
  const groups = [
    { t: 'Your bets', C: [...bets, ...drivers.filter((x) => x.kind === 'all')], w: 204 },
    { t: 'The market', C: drivers.filter((x) => x.kind === 'index'), w: 132 },
    { t: 'Factors', C: drivers.filter((x) => x.kind === 'factor'), w: 132 },
  ];
  const tks = pts ? [-1, -0.5, 0, 0.5, 1] : [-mx, -mx / 2, 0, mx / 2, mx];
  const roundBtn: CSSProperties = { ...bare, flex: 'none', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: T.trk, color: T.ink };

  return (
    <section aria-label="What if" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px 14px', flexWrap: 'wrap' }}>
        <h2 style={h2}>What if</h2>
        <span style={{ flex: 1, minWidth: 200, fontSize: 15, lineHeight: '20px', color: T.mu }}>Choose with or without the hedge, pick what moves, slide how much.</span>
      </div>
      <div className="cq-row" style={{ display: 'flex', gap: 20, alignItems: 'stretch', overflowX: 'auto', scrollSnapType: 'x proximity', padding: '6px 4px 8px', margin: '-4px -4px 0' }}>
        <div role="group" aria-label="Hedge" style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 8, scrollSnapAlign: 'start' }}>
          <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu }}>Hedge</span>
          <div style={{ boxSizing: 'border-box', flex: 1, width: 204, minHeight: 164, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 10, padding: '14px 12px 12px', borderRadius: 20, background: hg ? hgc.pbg : hgc.cbg, boxShadow: T.ring }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <span style={{ display: 'flex', width: 30, height: 30, borderRadius: '50%', alignItems: 'center', justifyContent: 'center', background: rgba(BC.hedge, hg ? 0.3 : 0.16), color: hg ? '#6BA4FF' : hgc.mu }}>
                <Icon d="M12 3l7 3v5c0 4.5-3 8.3-7 10-4-1.7-7-5.5-7-10V6l7-3z" />
              </span>
              <span style={{ fontSize: 15, lineHeight: '19px', fontWeight: 600, letterSpacing: '-.01em' }}>{hg ? 'With the hedge' : 'Without the hedge'}</span>
              <span style={{ fontSize: 11, lineHeight: '14px', color: hgc.mu, textWrap: 'pretty' }}>
                {H > 0 ? (fc.hedge.held?.legs?.length ? `Short ${cm(H)} QQQ and your ${heldWord(fc.hedge.held)}${(fc.hedge.held.legs as J[]).length === 1 ? ` at $${cm(fc.hedge.held.legs[0].K)}` : ''}.` : `Short ${cm(H)} QQQ${calls ? ` and ${calls.n} weekly calls` : ''}. Pre-calculated by the system.`) : 'The rule finds no short needed for this book.'}
              </span>
            </span>
            <span role="group" aria-label="Show the scenario with or without the hedge" style={{ display: 'flex', padding: 3, borderRadius: 999, background: dk ? 'rgba(255,255,255,.1)' : 'rgba(0,0,0,.08)' }}>
              {([[true, 'With'], [false, 'Without']] as [boolean, string][]).map(([v, l]) => (
                <button key={l} type="button" aria-pressed={hg === v} onClick={() => setHg(v)}
                  style={{ ...bare, flex: 1, textAlign: 'center', padding: '6px 4px', borderRadius: 999, fontSize: 12, lineHeight: '16px', fontWeight: 600, whiteSpace: 'nowrap', background: hg === v ? T.ink : 'transparent', color: hg === v ? T.card : T.ink }}>{l}</button>
              ))}
            </span>
          </div>
        </div>
        {groups.map((g) => (
          <div key={g.t} role="group" aria-label={g.t} style={{ flex: 'none', display: 'flex', flexDirection: 'column', gap: 8, scrollSnapAlign: 'start' }}>
            <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu }}>{g.t}</span>
            <div style={{ flex: 1, display: 'flex', gap: 20, alignItems: 'stretch' }}>{g.C.map((d) => <Pick key={d.id} d={d} w={g.w} />)}</div>
          </div>
        ))}
      </div>

      {/* the slider: the amount 150 wide, then −, the track, + (level with the track); ticks where the thumb stops */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '14px 22px 12px 24px', borderRadius: 22, background: T.card, boxShadow: T.ring }}>
        <span style={{ flex: '0 0 150px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu, whiteSpace: 'nowrap' }}>{lbl}{amt < 0 ? (plural ? ' fall' : ' falls') : amt > 0 ? (plural ? ' rise' : ' rises') : ''}</span>
          <span style={{ fontSize: 34, lineHeight: '38px', fontWeight: 600, letterSpacing: '-.03em', whiteSpace: 'nowrap' }}>{aT(amt)}</span>
        </span>
        <span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button type="button" aria-label="Less" onClick={() => setAmt(amt - stp)} style={roundBtn}><Pm up={false} /></button>
            <span style={{ flex: 1, minWidth: 0, display: 'flex' }}>
              <input className="cq-sl" type="range" aria-label="How much it moves" min={-mx} max={mx} step={stp} value={amt}
                onChange={(e) => { const v = parseFloat(e.target.value); if (!Number.isNaN(v)) setAmt(v); }}
                style={{ ['--cq-fill' as string]: wcol, ['--cq-trk' as string]: 'var(--sc-trk)', ['--cq-th' as string]: 'var(--sc-ink)', ['--cq-pct' as string]: `${(((amt + mx) / (2 * mx)) * 100).toFixed(1)}%` } as CSSProperties} />
            </span>
            <button type="button" aria-label="More" onClick={() => setAmt(amt + stp)} style={roundBtn}><Pm up /></button>
          </span>
          <span aria-hidden="true" style={{ position: 'relative', height: 14, margin: '0 48px', fontSize: 11, lineHeight: '14px', color: T.mu }}>
            {tks.map((v, i) => <span key={v} style={{ position: 'absolute', top: 0, left: `calc(12px + (100% - 24px) * ${i / (tks.length - 1)})`, transform: 'translateX(-50%)', whiteSpace: 'nowrap' }}>{v === 0 ? '0' : aT(v)}</span>)}
          </span>
        </span>
      </div>

      {/* over how long: "Over" lines up with the amount, the first card with the − button */}
      <div role="group" aria-label="Over how long" className="cq-row" style={{ display: 'flex', alignItems: 'stretch', gap: 12, overflowX: narrow ? 'auto' : 'visible', padding: '4px 4px 4px 0', margin: '-4px -4px -4px 0' }}>
        <span style={{ flex: 'none', width: 188, boxSizing: 'border-box', paddingLeft: 24, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 2 }}>
          <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu }}>Over</span>
          <span style={{ fontSize: 20, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.02em', whiteSpace: 'nowrap' }}>{T0[1]}</span>
        </span>
        {TFS.map((x) => {
          const on = x[0] === T0[0];
          return (
            <button key={x[0]} className="cq-c" type="button" aria-pressed={on} onClick={() => setTf(x[0])}
              style={{ ...bare, flex: narrow ? 'none' : '1 1 0', minWidth: narrow ? 110 : 0, display: 'flex', flexDirection: 'column', gap: 2, padding: '12px 16px', borderRadius: 18, background: on ? wc.pbg : T.card, boxShadow: on ? '0 0 0 2px var(--sc-ink)' : T.ring,
                transform: on ? 'translateY(-2px)' : 'none', transition: 'box-shadow .22s ease, transform .22s cubic-bezier(.2,.7,.2,1)' }}>
              <span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap' }}>{x[1]}</span>
              <span style={{ fontSize: 12, lineHeight: '16px', color: on ? wc.mu : T.mu, whiteSpace: 'nowrap' }}>{how(amt, D, x[2]) || ' '}</span>
            </button>
          );
        })}
      </div>

      {/* the chart card */}
      <div className="cq-c" style={{ display: 'flex', flexDirection: narrow ? 'column' : 'row', borderRadius: 28, overflow: 'hidden', background: wc.cbg, boxShadow: T.ring }}>
        <div className="cq-c" style={{ boxSizing: 'border-box', flex: 'none', width: narrow ? '100%' : 310, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 28, padding: '28px 28px 26px', background: wc.pbg }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {status && <span style={{ fontSize: 13, lineHeight: '18px', fontWeight: 600, color: past ? T.ink : wc.mu }}>{status}</span>}
            <span style={{ fontSize: 28, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em', textWrap: 'balance' }}>{sentence}</span>
            <span style={{ fontSize: 13, lineHeight: '18px', color: wc.mu, textWrap: 'pretty' }}>{sub}</span>
          </span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span style={{ fontSize: 13, lineHeight: '18px', color: wc.mu }}>{hg ? 'With the hedge on' : 'Without the hedge'}</span>
            <span style={{ fontSize: 60, lineHeight: '62px', fontWeight: 600, letterSpacing: '-.04em', whiteSpace: 'nowrap' }}>{K1(shown)}</span>
            <span style={{ fontSize: 13, lineHeight: '18px', color: wc.mu }}>{bookV > 0 ? `${sP((shown / bookV) * 100)} of the book` : ''}</span>
            <span style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 3, fontSize: 14, lineHeight: '20px', color: wc.mu, whiteSpace: 'nowrap' }}>
              {rows.map((w) => <span key={w.l} style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><span>{w.l}</span><span style={{ fontWeight: 600, color: T.ink }}>{w.v}</span></span>)}
            </span>
          </span>
        </div>
        <div className="cq-row" style={{ boxSizing: 'border-box', flex: 1, minWidth: 0, padding: '24px 26px 24px 8px', display: 'flex', alignItems: 'stretch', overflowX: narrow ? 'auto' : 'visible' }}>
          {G.map((g) => (
            <div key={g.t} style={{ boxSizing: 'border-box', flex: g.fx, minWidth: narrow ? g.B.length * 88 : 0, display: 'flex', flexDirection: 'column', gap: 16, padding: '0 4px 0 18px', borderLeft: `1px solid ${g.bl}` }}>
              <span style={{ fontSize: 12, lineHeight: '16px', color: wc.mu, whiteSpace: 'nowrap' }}>{g.t}</span>
              <div style={{ display: 'flex' }}>
                {g.B.map((r) => (
                  <div key={r.l} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <span style={{ position: 'relative', width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <span aria-hidden="true" style={{ position: 'absolute', top: 0, bottom: 0, left: '50%', width: r.w, marginLeft: -r.w / 2, borderRadius: 999, background: dk ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.04)' }} />
                      {(['p', 'n'] as const).map((k) => {
                        const x = r[k], top = k === 'p';
                        const label = (
                          <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
                            {top && x.S && <span style={{ fontSize: 11, lineHeight: '14px', color: wc.mu, whiteSpace: 'nowrap' }}>{x.S}</span>}
                            {x.V && <span style={{ fontSize: r.vf, lineHeight: 1, fontWeight: 600, letterSpacing: '-.02em', whiteSpace: 'nowrap', color: r.vc }}>{x.V}</span>}
                            {!top && x.S && <span style={{ fontSize: 11, lineHeight: '14px', color: wc.mu, whiteSpace: 'nowrap' }}>{x.S}</span>}
                          </span>
                        );
                        return (
                          <span key={k} className="cq-p" style={{ position: 'relative', boxSizing: 'border-box', width: '100%', height: Math.round((top ? 1 - Z : Z) * CH), display: 'flex', flexDirection: top ? 'column-reverse' : 'column', alignItems: 'center', gap: 8, borderBottom: top ? `1px solid ${dk ? 'rgba(255,255,255,.3)' : 'rgba(0,0,0,.28)'}` : undefined }}>
                            <span className="cq-b" style={{ display: 'flex', flexDirection: 'column', justifyContent: top ? 'flex-end' : 'flex-start', flex: 'none', width: r.w, height: x.H, minHeight: x.mh, borderRadius: top ? '999px 999px 0 0' : '0 0 999px 999px', overflow: 'hidden', background: x.Bg }}>
                              <span className="cq-b" style={{ height: x.In, borderRadius: top ? '999px 999px 0 0' : '0 0 999px 999px', background: x.Fill }} />
                            </span>
                            {label}
                          </span>
                        );
                      })}
                    </span>
                    <span style={{ boxSizing: 'border-box', width: '100%', padding: '12px 2px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
                      {/* a bet is named by its two biggest names, so a label may take two lines */}
                      <span style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 6, maxWidth: '100%', fontSize: 13, lineHeight: '18px', fontWeight: 600 }}>
                        <span aria-hidden="true" style={{ flex: 'none', width: 8, height: 8, marginTop: 5, borderRadius: '50%', background: r.dot }} />
                        <span style={{ minWidth: 0, textWrap: 'balance', overflowWrap: 'break-word' }}>{r.l}</span>
                      </span>
                      <span style={{ maxWidth: '100%', fontSize: 11, lineHeight: '14px', color: wc.mu, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.s}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <p style={{ margin: 0, fontSize: 14, lineHeight: '20px', color: relW && rel! < 0.3 ? T.amb : T.mu, textWrap: 'pretty' }}>
        {relLine && <span style={{ fontWeight: 600 }}>{relLine} </span>}{relS}
      </p>
    </section>
  );
}

/* ════════════════ Past periods (§3c) ════════════════ */
function Past({ fc, narrow }: { fc: J; narrow: boolean }) {
  const ps = (fc.past ?? []) as J[];
  if (!ps.length) return null;
  const span = (a: string, b: string) => (a.slice(0, 4) === b.slice(0, 4) ? `${dm(a)} to ${dm(b, true)}` : `${dm(a, true)} to ${dm(b, true)}`);
  return (
    <section aria-label="Past periods" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px 14px', flexWrap: 'wrap' }}>
        <h2 style={h2}>Past periods</h2>
        <span style={{ flex: 1, minWidth: 200, fontSize: 15, lineHeight: '20px', color: T.mu }}>Nice to know: today’s book replayed through five real stretches</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${narrow ? 2 : 5}, minmax(0, 1fr))`, gap: 12 }}>
        {ps.map((p) => (
          <div key={p.t} style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '20px 22px', borderRadius: 22, background: T.card, boxShadow: T.ring }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 600 }}>{p.t}</span>
              <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu }}>{span(p.from, p.to)}</span>
            </span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 3, fontSize: 14, lineHeight: '20px', color: T.mu, whiteSpace: 'nowrap' }}>
              <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span>QQQ</span><span style={{ fontWeight: 600, color: p.q < 0 ? T.redT : p.q > 0 ? T.grnT : T.ink }}>{sP(p.q, A(p.q) >= 10 ? 0 : 1)}</span></span>
              <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span>No hedge</span><span style={{ fontWeight: 600, color: T.ink }}>{K1(p.a)}</span></span>
              <span style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}><span>With the hedge</span><span style={{ fontWeight: 600, color: T.ink }}>{K1(p.b)}</span></span>
            </span>
            {p.missing?.length > 0 && <span style={{ fontSize: 12, lineHeight: '16px', color: T.mu }}>{p.missing.length === 1 ? '1 name uses its' : `${p.missing.length} names use their`} bet’s average</span>}
          </div>
        ))}
      </div>
      <p style={{ margin: 0, fontSize: 13, lineHeight: '20px', color: T.mu }}>
        Each name takes its own move over the stretch; a name that did not trade yet uses its bet’s average. The hedge follows the rule day by day, in today’s QQQ dollars, without the weekly calls. This page never places orders: you trade in IBKR.
      </p>
    </section>
  );
}

/* ════════════════ the view ════════════════ */
export function Forecast({ fc, narrow }: { fc: J; narrow: boolean }) {
  const dk = useDark();
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 44 }}>
      <style>{CSS}</style>
      <HedgeCard fc={fc} dk={dk} narrow={narrow} />
      <WhatIf fc={fc} dk={dk} narrow={narrow} />
      <Past fc={fc} narrow={narrow} />
    </div>
  );
}
