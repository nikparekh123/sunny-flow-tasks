// The Planner: what does adding a company do to the book? Looking only: nothing picked here is saved to the account,
// and nothing places an order. The sums run on the page (CalcModel, planBook) from a year of daily moves.
import { memo, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { FX, usePage } from '../lib/data';
import { mdy } from '../lib/days';
import { price, strike, usd } from '../lib/fmt';
import { useApp, type Acct } from '../lib/state';
import { st, useCss } from '../ui/style';
import { C } from '../ui/tokens';
import { and, cm, LOT, planBook, unpack, type Pack, type Pick, type Plan, type Put } from './CalcModel';
import { FOOT, HAIR, RING } from './FcHedge';
import { Head, Pm } from './FcWhatIf';
import { CSS, Shape, inner, wrap } from './Forecast';
import type { Data } from './CardData';
import { PanelAllocation } from './PanelAllocation';
import { at, beside, dollars, facts, GROUPS, said as whySaid, short, upper, why as whyOf, type LookPack, type Score, type Why } from './PlanWhy';

const TRK = 'rgba(255,255,255,.1)', HI = 'rgba(255,255,255,.06)', VEIL = 'rgba(255,255,255,.08)', bare: CSSProperties = { all: 'unset', cursor: 'pointer', boxSizing: 'border-box' };
const col = (n: number): CSSProperties => ({ display: 'flex', flexDirection: 'column', gap: n }), t13 = { fontSize: 13, lineHeight: '18px' } as const, t12 = { fontSize: 12, lineHeight: '16px' } as const;
const BIG: CSSProperties = { fontSize: 18, lineHeight: '24px', fontWeight: 600, letterSpacing: '-.015em' };
interface Row { t: string; n: string; sh: number; pu: number }
interface Item { t: string; n: string; ind: string; px?: number; y?: Why | null; /** what it does to the score, in hundredths */ d?: number }
/** Two funds he looks at beside the companies: they are not on the list in the database. */
const FUNDS: [string, string, string][] = [['GLD', 'gold', 'Funds'], ['SLV', 'silver', 'Funds']];
/* the wide card: the company on top, what buying it does in the strip below. Under 880 wide the strip takes two rows */
const WIDE = `.cq-hz{container-type:inline-size}
.cq-ht{display:grid;grid-template-columns:minmax(0,1fr) 316px;column-gap:64px;margin-top:10px}
.cq-hs{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;column-gap:32px;row-gap:22px;padding:20px 30px 22px}
.cq-hi{display:grid;grid-template-columns:124px 124px;gap:8px}
.cq-hf{display:grid;grid-template-columns:repeat(4,auto);justify-content:space-between;gap:16px}
.cq-sh{transition:opacity .3s ease,box-shadow .2s ease}.cq-sh:hover{box-shadow:inset 0 0 0 1px rgba(255,255,255,.12)}.cq-sh:focus-within{box-shadow:inset 0 0 0 1px rgba(255,255,255,.4)}.cq-sh input:focus-visible{outline:none!important}
@container (max-width:880px){.cq-ht{grid-template-columns:minmax(0,1fr) 250px;column-gap:40px}.cq-hs{grid-template-columns:auto auto;justify-content:space-between}.cq-hf{grid-row:2;grid-column:1/-1}}`;
/** What the market data answered for a ticker: its price, a put, and a year of moves by date. */
interface Live { s: 'busy' | 'ok' | 'gone' | 'down'; S?: number; put?: Put | null; note?: string | null; r?: Record<string, number> }

// ---- what stays while the site is open ----
const KEEP = 'sunny.planner.100', MINE = 'sunny.planner.added', live = new Map<string, Live>(), subs = new Set<() => void>();
const load = <T,>(k: string, s: Storage): T[] => { try { return JSON.parse(s.getItem(k) ?? '[]'); } catch { return []; } }, save = (k: string, v: unknown, s: Storage) => { try { s.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };
const put = (t: string, v: Live) => { live.set(t, v); subs.forEach((f) => f()); };
const call = async (body: Record<string, unknown>) => { const { data, error } = await supabase.functions.invoke('sundial', { body }); if (error) throw error; return data as any; };
// the big list: every company in the S&P 1500 and the Nasdaq 100, and the best known ones from outside them. Read once,
// 1,000 at a time (the database gives no more in one answer). A year of prices is asked for only when he picks one.
let big: Promise<[string, string, string][]> | null = null, all: [string, string, string][] | null = null;
const everyone = () => (big ??= (async () => {
  const out: [string, string, string][] = [];
  if (FX) out.push(...(await fetch('/__fx/companies.json').then((r) => r.json()) as [string, string, string][]));
  else for (let i = 0; ; i += 1000) {
    const { data, error } = await (supabase.from('companies' as never) as any).select('ticker,name,sector').eq('in_planner', true).order('ticker').range(i, i + 999); if (error) throw error;
    out.push(...(data as any[]).map((x) => [x.ticker, x.name, x.sector ?? 'Other'] as [string, string, string])); if (data.length < 1000) break;
  }
  return (all = out);
})().catch(() => { big = null; return []; }));
/** One company from the market data: today's price, a put near it, and a year of moves. */
async function ask(t: string, n: string) {
  const was = live.get(t); if (was && was.s !== 'down') return;
  put(t, { s: 'busy' });
  try {
    // with saved pages there is one saved answer, and nothing is asked outside
    const d = FX ? await fetch('/__fx/plan.json').then((r) => r.json()).then((x) => (x.t === t ? x : { err: 'not found' })) : await call({ mode: 'plan', t: t.replace('-', '.'), name: n });
    put(t, d?.err || !d?.S ? { s: 'gone' } : { s: 'ok', S: d.S, put: d.put ? { K: d.put.K, ex: d.put.ex, mid: d.put.mid, delta: d.put.delta } : null, note: d.note, r: d.rets });
  } catch { put(t, { s: 'down' }); }
}

/** A fund reads "XLK, technology"; a company is only its name. */
const said = (t: string, n: string, ind: string) => (ind !== 'Funds' || n === t ? n : `${t}, ${/^(S&P|Nasdaq|China|Treas)/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1)}`);
const plain = (s: string) => ` ${s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9&]+/g, ' ')}`;

export default function Planner({ acct }: { acct: Acct }) {
  const { data: p } = usePage<Pack>(acct, 'forecast'), { data: look } = usePage<LookPack>(acct, 'look'), { data: now } = usePage<Data>(acct, 'sundial'), [wide, setWide] = useState(all);
  useCss('forecast', CSS); useCss('planner', WIDE); useApp();
  useEffect(() => { let on = true; if (!wide) void everyone().then((L) => { if (on) setWide(L); }); return () => { on = false; }; }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return <div style={wrap} aria-busy={!p || !wide}><div style={inner}><section aria-label="Planner" style={col(12)}>
    <Head t="Planner" s="Pick the companies you’re looking at and see what they do to your score." />
    {p?.plan && wide ? <Body p={p} plan={p.plan} extra={wide} look={look} now={now} /> : <div style={{ display: 'flex', gap: 40 }}><div style={{ flex: 'none', width: 320 }}><Shape h={732} /></div><div style={{ flex: 1 }} /></div>}
  </section></div></div>;
}

function Body({ p, plan, extra, look, now }: { p: Pack; plan: Plan; extra: [string, string, string][]; look: LookPack | null; /** what he holds now, shown while nothing is picked */ now: Data | null }) {
  const [rows, setRows] = useState<Row[]>(() => load<Row>(KEEP, sessionStorage)), [mine, setMine] = useState<[string, string][]>(() => load(MINE, localStorage)), [stuck, setStuck] = useState(false), [, again] = useState(0), [added, say] = useState('');
  const hero = useRef<HTMLDivElement>(null);
  useEffect(() => { save(KEEP, rows, sessionStorage); }, [rows]);
  useEffect(() => { const f = () => again((n) => n + 1); subs.add(f); return () => { subs.delete(f); }; }, []);
  // the thin line with the score shows only once the big number has gone under the top bar
  useEffect(() => { const e = hero.current; if (!e || !window.IntersectionObserver) return; const o = new IntersectionObserver((x) => { const r = x[x.length - 1]; setStuck(!r.isIntersecting && r.boundingClientRect.top < 110); }, { rootMargin: '-108px 0px 0px 0px' }); o.observe(e); return () => o.disconnect(); }, [rows.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps -- the score is there only with a pick
  const items = useMemo(() => { const L = plan.list.map(([t, n, ind]) => ({ t, n: said(t, n, ind), ind })), has = new Set(L.map((x) => x.t)); for (const [t, n, ind] of [...extra, ...(look ? FUNDS.map(([t, n, i]) => [t, said(t, n, i), i]) : [])]) if (!has.has(t)) { has.add(t); L.push({ t, n, ind }); } return [...L, ...mine.filter((x) => !has.has(x[0])).map(([t, n]) => ({ t, n, ind: 'Added by you' }))].sort((a, b) => (a.n.toLowerCase() < b.n.toLowerCase() ? -1 : 1)); }, [plan, mine, extra, look]);
  // why to look at each: worked out once for the day's facts and kept while he looks, so a new price never moves a row
  const kept = useRef<{ k: LookPack | null; m: Map<string, Why | null> }>({ k: null, m: new Map() }); if (kept.current.k?.day !== look?.day || kept.current.k == null) kept.current = { k: look, m: new Map() };
  const list = useMemo(() => (look ? items.map((x): Item => { const m = kept.current.m, L = look.d[x.t]; if (!m.has(x.t)) m.set(x.t, whyOf(facts(L, plan.px[x.t]))); return { ...x, px: plan.px[x.t] ?? L?.[0], y: m.get(x.t), d: look.s1?.d[x.t] }; }) : items), [items, look, plan]);
  // a pick asks for a live price and a put; the score itself is ready at once when its year of prices is here
  const need = rows.map((r) => r.t).join(' ');
  useEffect(() => { for (const r of rows) if (!FX || !plan.r[r.t] || !plan.put[r.t]) void ask(r.t, r.n); }, [need, plan]);   // eslint-disable-line react-hooks/exhaustive-deps
  const pick = useRef((x: Item, fresh?: boolean) => {
    setRows((R) => (R.some((r) => r.t === x.t) ? R.filter((r) => r.t !== x.t) : [{ t: x.t, n: x.n, sh: LOT, pu: 1 }, ...R]));
    if (fresh) { setMine((M) => { const N: [string, string][] = M.some((m) => m[0] === x.t) ? M : [...M, [x.t, x.n]]; save(MINE, N, localStorage); return N; }); say(x.t); }
  }).current;

  const held = useMemo(() => new Map(p.cs.map((c) => [c.t, c])), [p]);
  const ready = rows.map((r): { r: Row; k: Pick | null; w: Live | undefined; days: number } => {
    const w = live.get(r.t), x = plan.r[r.t] ? unpack(plan.r[r.t]) : w?.r ? plan.days.map((d) => w.r![d] ?? null) : null, S = w?.S ?? plan.px[r.t], P = w?.s === 'ok' ? w.put ?? null : plan.put[r.t] ?? null;
    const n = x ? x.filter((v) => v != null).length : 0;
    return { r, w, days: n, k: x && S ? { t: r.t, n: r.n, S, r: x, put: P, none: w?.s === 'ok' && !w.put, sh: r.sh, pu: P ? r.pu : 0 } : null };
  });
  const good = ready.filter((x) => x.k).map((x) => x.k!), B = useMemo(() => planBook(p, good), [p, JSON.stringify(good.map((g) => [g.t, g.S, g.sh, g.pu, g.put]))]);   // eslint-disable-line react-hooks/exhaustive-deps
  const n = rows.length, d = B.all ? B.all.rb - B.now : 0, dT = good.length ? (Math.abs(d) < 0.005 ? 'no change' : sg(d)) : '', dC = d >= 0.02 ? C.gain : d <= -0.02 ? C.loss : C.mute, big = (B.all?.rb ?? B.now).toFixed(2), was = B.now.toFixed(2);
  const who = good.length > 3 ? `${good.slice(0, 2).map((x) => x.n).join(', ')} and ${good.length - 2} more` : and(good.map((x) => x.n)), more = 'Higher is better: more bets that don’t move together.', one = good.length < 2;
  const words = !good.length ? `${n ? 'Working it out. ' : 'Nothing picked yet. '}${more}` : d >= 0.02 ? `${one ? 'It helps' : 'Together they help'}. It was ${was}. ${more}` : d <= -0.02 ? `${one ? 'It hurts' : 'Together they hurt'}. It was ${was}. ${more}` : `Barely moves it. It was ${was}.`;
  const size = (m: number) => ({ v: B.asked + m > 0 ? `${cm(B.asked + m)} delta` : 'None', s: B.asked + m > 0 ? (m ? `of QQQ, now ${B.asked ? cm(B.asked) : 'none'}` : 'of QQQ, no change') : 'needed, no change' });
  const upd = (t: string, by: number) => setRows((R) => R.map((r) => (r.t === t ? { ...r, pu: Math.max(0, r.pu + by) } : r))), type = (t: string, sh: number) => setRows((R) => R.map((r) => (r.t === t ? { ...r, sh } : r)));
  const top = Math.max(...p.drivers.filter((x) => x.k === 'bet' && !x.own).map((x) => x.w ?? 0)), nm = (t: string) => held.get(t)?.n ?? t;

  const card = ({ r, k, w, days }: (typeof ready)[number]) => {
    const c = k && B.cards.find((x) => x.r.t === r.t), H = held.get(r.t), dd = c ? c.rb - B.now : 0, bet = c?.j ? c.j.b.n ?? c.j.b.tk.slice(0, 2).map(nm).join(', ') : '';
    const verdict = c ? (dd >= 0.02 ? 'Helps' : dd <= -0.02 ? 'Hurts' : 'No change') : w?.s === 'gone' ? 'Not found' : w?.s === 'down' ? 'Not in yet' : 'Working it out', joins = !c ? '' : H ? `Adds to ${H.n}` : c.j ? `Joins ${bet}` : 'On its own';
    const months = Math.max(1, Math.round(days / 21)), why = !c ? (w?.s === 'gone' ? `We couldn’t find ${r.t}. Check the spelling.` : w?.s === 'down' ? 'Can’t look it up right now. Try again.' : 'Working it out.')
      : [H ? `You already hold it, so this makes ${H.n} bigger${c.j ? `. It moves with ${and(c.j.top.map(nm))}` : ''}.` : c.j ? `It moves with ${and(c.j.top.map(nm))}, so it ${dd >= 0.02 ? 'spreads the book less than it looks' : (c.j.b.w ?? 0) >= top ? 'adds to your biggest bet' : 'adds to a bet you already hold'}.` : dd >= 0.02 ? 'It moves with nothing you hold, so it spreads the book.' : dd <= -0.02 ? 'It is big next to the rest, so the book leans on it more.' : 'It moves on its own, but the position is small.',
        days < 230 ? `Listed ${months} month${months === 1 ? '' : 's'} ago, so this is a rough guide.` : '', k!.none ? 'No options, so no floor.' : ''].filter(Boolean).join(' ');
    const P = k?.put ?? null, wait = !P && !k?.none, cov = c && r.sh > 0 && P ? Math.min(1, (r.pu * 100) / r.sh) : 0, bareUsd = k ? Math.max(0, r.sh) * k.S : 0, z = c ? size(c.more) : null;
    const F = !c ? [] : [
      { l: 'Cost', v: usd(c.cost), s: P ? `${usd(c.puts)} of it puts` : k!.none ? 'no put listed' : w?.s === 'busy' ? 'looking up the put' : 'put price not in yet' },
      { l: 'Most it can lose', v: usd(c.most), s: P && r.pu > 0 && cov < 1 && r.sh > 0 ? `${Math.round(cov * 100)}% has a put` : P && r.pu > 0 ? `no put: ${usd(bareUsd)}` : 'with no put' },
      { l: 'Worst day', v: usd(c.worst, true), s: `now ${usd(B.worst0, true)}` }, { l: 'Hedge size', v: z!.v, s: z!.s }];
    const box = (l: string, off: boolean, x: ReactNode, tip?: string) => <span title={tip} style={{ ...col(4), minWidth: 0, padding: 10, borderRadius: 14, background: VEIL, opacity: off ? 0.5 : 1, transition: 'opacity .3s ease' }}><span style={{ ...t12, whiteSpace: 'nowrap', color: C.mute }}>{l}</span>{x}</span>;
    const puts = wait && k ? '0' : String(k ? k.pu : r.pu), putBox = box('Puts', !P, <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      {[-1, 1].map((s) => { const b = <button key={s} type="button" disabled={!P} aria-label={`${s < 0 ? 'Fewer' : 'More'} puts of ${r.n}`} onClick={() => upd(r.t, s)} style={{ ...bare, flex: 'none', width: 24, height: 24, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: VEIL, cursor: P ? 'pointer' : 'default' }}><Pm up={s > 0} /></button>; return s < 0 ? [b, <span key="v" aria-live="polite" style={BIG}>{puts}</span>] : b; })}
    </span>, P ? `${strike(P.K)} put, ${mdy(P.ex)}, ${price(P.mid)} a share` : undefined);
    // the company itself: its year, its last 3 months, analysts and averages, at the price on this card
    const y = whyOf(facts(look?.d[r.t], k?.S)), f = y?.f, year = f && f.lo != null && f.hi != null ? f : null, px = k?.S ?? f?.px;
    const W: [string, string, string, string?][] = !f ? [] : [...(f.m3 == null ? [] : [['Last 3 months', pct0(f.m3), tone0(f.m3)] as [string, string, string]]), ...(f.an == null ? [] : [['Analysts, on average', `${f.an >= 100 ? `$${cm(Math.round(f.an))}` : `$${f.an.toFixed(f.an < 20 ? 2 : 0)}`}, ${pct0(f.up!)}`, tone0(f.up!), C.gain] as [string, string, string, string]]), ...[20, 50, 100, 200].flatMap((d, i) => (f.a[i] == null ? [] : [[`${d}-day average`, upper(beside(f.a[i]!)), C.ink, d === 200 ? C.mute : undefined] as [string, string, string, string?]]))];
    const small = (l: string, v: string, s: string) => <span key={l} style={{ ...col(0), minWidth: 0, whiteSpace: 'nowrap' }}><span style={{ ...t12, color: C.mute }}>{l}</span><span style={{ marginTop: 2, fontSize: 18, lineHeight: '24px', minHeight: 24, fontWeight: 600, letterSpacing: '-.015em' }}>{v}</span><span style={{ ...t12, minHeight: 16, color: C.mute }}>{s}</span></span>;
    return <div key={r.t} role="group" aria-label={r.n} style={{ boxSizing: 'border-box', borderRadius: 28, overflow: 'hidden', background: C.card, boxShadow: RING }}>
      <div style={{ padding: '26px 30px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
          <span style={{ ...t13, fontWeight: 600 }}>{verdict}{joins && <><span style={{ fontWeight: 400, color: C.mute }}> / </span><span style={{ color: C.mute }}>{joins}</span></>}</span>
          <button type="button" aria-label={`Take ${r.n} off`} onClick={() => setRows((R) => R.filter((x) => x.t !== r.t))} style={{ ...bare, flex: 'none', width: 24, height: 24, margin: '-3px -4px -3px 0', borderRadius: '50%', background: VEIL, color: C.mute, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={9} w={1.7} /></button>
        </div>
        <div className="cq-ht">
          <div style={{ ...col(0), minWidth: 0 }}>
            <span title={r.t} style={{ display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '0 12px' }}><span style={{ fontSize: r.n.length > 15 ? 22 : 26, lineHeight: '32px', fontWeight: 600, letterSpacing: '-.02em' }}>{r.n}</span>{px != null && <span style={{ fontSize: 15, lineHeight: '20px', color: C.mute }}>{dollars(px)}</span>}</span>
            {y && <span style={{ marginTop: 10, fontSize: 15, lineHeight: '22px', textWrap: 'pretty' }}>{whySaid(y)}</span>}
            <span style={{ margin: `6px 0 ${year ? 28 : 0}px`, ...t13, color: C.mute, textWrap: 'pretty' }}>{why}{w?.s === 'down' && !c && <> <button type="button" onClick={() => void ask(r.t, r.n)} style={{ ...bare, color: C.ink, fontWeight: 600 }}>Try again</button></>}</span>
            {year && <span role="img" aria-label={`The year: low ${dollars(year.lo!)}, high ${dollars(year.hi!)}, now ${dollars(year.px)}${year.an == null ? '' : `, analysts ${dollars(year.an)}`}`} style={{ position: 'relative', display: 'block', height: 42, margin: 'auto 14px 0 4px' }}>
              <span style={{ position: 'absolute', left: 0, right: 0, top: 8, height: 2, borderRadius: 1, background: C.mute, opacity: 0.45 }} />
              {year.avg[3] != null && <span style={tick(at(year, year.avg[3]!), C.mute)} />}{year.an != null && <span style={tick(at(year, year.an), C.gain)} />}
              <span style={{ position: 'absolute', left: at(year, year.px), top: 4, width: 10, height: 10, marginLeft: -5, borderRadius: '50%', background: C.ink }} />
              <span style={{ position: 'absolute', left: -4, top: 26, ...t12, whiteSpace: 'nowrap', color: C.mute }}>Year low {dollars(year.lo!)}</span><span style={{ position: 'absolute', right: -14, top: 26, ...t12, whiteSpace: 'nowrap', color: C.mute }}>High {dollars(year.hi!)}</span>
            </span>}
          </div>
          {W.length > 0 && <div style={{ ...col(11), justifyContent: W.length === 6 ? 'space-between' : 'flex-start', minWidth: 0, paddingTop: 6 }}>{W.map(([l, v, c, m]) => <span key={l} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, ...t13, whiteSpace: 'nowrap' }}><span style={{ display: 'flex', alignItems: 'center', gap: 8, color: C.mute }}>{l}{m && <span aria-hidden="true" style={{ width: 2, height: 12, borderRadius: 1, background: m }} />}</span><span style={{ fontWeight: 500, color: c }}>{v}</span></span>)}</div>}
        </div>
      </div>
      <div className="cq-hs" style={{ background: FOOT }}>
        <span className="cq-hi"><Shares n={r.n} sh={r.sh} off={!k} low={-Math.round(H?.sh ?? 0)} set={(v) => type(r.t, v)} />{putBox}</span>
        <span className="cq-hf">{F.map((x) => small(x.l, x.v, x.s))}</span>
        {small('Real bets after', c ? c.rb.toFixed(2) : '', `now ${was}${c ? ` · ${dd < 0 ? '−' : '+'}${Math.abs(dd).toFixed(2)}` : ''}`)}
      </div>
    </div>;
  };

  const S = B.all ? size(B.all.more) : null;
  return <div style={{ display: 'flex', gap: 40, alignItems: 'stretch' }}>
    <List items={list} look={!!look} sc={look?.s1} now={B.now} held={held} on={need} pick={pick} note={added} />
    <div style={{ flex: 1, minWidth: 0, ...col(24), paddingTop: 12 }}>
      <div aria-hidden="true" style={{ display: n ? 'block' : 'none', opacity: stuck ? 1 : 0, visibility: stuck ? 'visible' : 'hidden', transition: 'opacity .22s ease', position: 'sticky', top: 48, zIndex: 2, height: 0, marginBottom: -24 }}>
        <div style={{ boxSizing: 'border-box', height: 60, display: 'flex', alignItems: 'center', gap: 10, padding: '0 4px 0 0', background: C.page, borderBottom: `1px solid ${HAIR}`, whiteSpace: 'nowrap' }}>
          <span style={{ fontSize: 24, lineHeight: '30px', fontWeight: 600, letterSpacing: '-.03em' }}>{big}</span><span style={{ fontSize: 15, lineHeight: '20px', fontWeight: 600, color: dC }}>{dT}</span><span style={{ fontSize: 14, lineHeight: '20px', color: C.mute }}>with {n} picked</span><span style={{ marginLeft: 'auto', fontSize: 14, lineHeight: '20px', color: C.mute }}>was {was}</span>
        </div>
      </div>
      {!n && now ? <PanelAllocation small data={now} /> : <>
      <div ref={hero} aria-live="polite" style={{ position: 'relative', zIndex: 1, ...col(2) }}>
        <span style={{ ...t13, color: C.mute }}>{good.length ? `Real bets, your score, with ${who}` : 'Real bets, your score today'}</span>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap' }}><span style={{ fontSize: 52, lineHeight: '56px', fontWeight: 600, letterSpacing: '-.04em' }}>{big}</span><span style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600, color: dC }}>{dT}</span></span>
        <span style={{ fontSize: 15, lineHeight: '20px', color: C.mute, textWrap: 'pretty' }}>{words}</span>
      </div>
      {!n ? <div style={{ display: 'flex', flex: 1, boxSizing: 'border-box', borderRadius: 28, border: `1.5px dashed ${TRK}`, alignItems: 'center', justifyContent: 'center', fontSize: 15, lineHeight: '20px', color: C.mute }}>Pick a company on the left and its card shows here</div>
        : <div className="cq-hz" style={col(20)}>{ready.map(card)}</div>}
      </>}
      {good.length > 1 && <p style={{ margin: '-8px 0 0', fontSize: 14, lineHeight: '20px', color: C.mute, textWrap: 'pretty' }}><span style={{ fontWeight: 600, color: C.ink }}>{good.length === 2 ? 'Both together:' : `All ${good.length} together:`}</span> cost {usd(B.all!.cost)}, the most they can lose {usd(B.all!.most)}, {B.asked + B.all!.more <= 0 ? 'still no hedge needed' : B.all!.more ? `hedge ${S!.v} of QQQ, now ${B.asked ? cm(B.asked) : 'none'}` : `hedge unchanged at ${S!.v} of QQQ`}. Puts set the most a company can lose. They do not change Real bets.</p>}
    </div>
  </div>;
}
const pct0 = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${cm(Math.abs(v))}%`, tone0 = (v: number) => (v > 0 ? C.gain : v < 0 ? C.loss : C.ink);
const tick = (left: string, color: string): CSSProperties => ({ position: 'absolute', left, top: 2, width: 2, height: 14, marginLeft: -1, borderRadius: 1, background: color });
const sg = (v: number) => `${v >= 0.005 ? '+' : v <= -0.005 ? '−' : ''}${Math.abs(v).toFixed(2)}`;
const X = ({ size, w }: { size: number; w: number }) => <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true" style={{ display: 'block' }}><path d="M1 1l8 8M9 1L1 9" style={{ fill: 'none', stroke: 'currentColor', strokeWidth: w, strokeLinecap: 'round' }} /></svg>;

/** The list: find by name, ticker or industry. What it does not hold is looked up in the market by itself. */
/** How many shares: he types it. The score follows while he types; Return or leaving the field ends it, and an empty field goes back to 100. Less than none only for a company he holds. */
function Shares({ n, sh, off, low, set }: { n: string; sh: number; off: boolean; low: number; set: (v: number) => void }) {
  const [x, setX] = useState<string | null>(null), read = (s: string) => Math.min(999_999, Math.max(low, Math.round(Number(s)) || 0));
  return <label className="cq-sh" style={{ ...col(4), minWidth: 0, padding: 10, borderRadius: 14, background: VEIL, opacity: off ? 0.5 : 1, cursor: off ? 'default' : 'text' }}>
    <span style={{ ...t12, whiteSpace: 'nowrap', color: C.mute }}>Shares</span>
    <input type="text" inputMode={low < 0 ? 'text' : 'numeric'} autoComplete="off" disabled={off} aria-label={`Shares of ${n}`} value={x ?? `${sh < 0 ? '−' : ''}${cm(Math.abs(sh))}`} style={{ all: 'unset', ...BIG, display: 'block', width: '100%', minWidth: 0, boxSizing: 'border-box' }}
      onFocus={(e) => { setX(String(sh)); const el = e.currentTarget; requestAnimationFrame(() => el.select()); }}
      onChange={(e) => { const s = e.target.value.replace('−', '-').replace(low < 0 ? /(?!^-)[^0-9]/g : /[^0-9]/g, '').slice(0, 7); setX(s); if (/\d/.test(s)) set(read(s)); }}
      onBlur={() => { if (!/\d/.test(x ?? '')) set(LOT); setX(null); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
  </label>;
}
const List = memo(function List({ items, look, sc, now, held, on, pick, note }: { items: Item[]; look: boolean; sc?: Score; now: number; held: Map<string, unknown>; on: string; pick: (x: Item, fresh?: boolean) => void; note: string }) {
  const [q, setQ] = useState(''), [own, setBy] = useState<Order | null>(null), by: Order = own ?? (look ? 'why' : 'az'), [far, setFar] = useState<{ q: string; s: 'busy' | 'ok' | 'down'; L: Item[] } | null>(null), box = useRef<HTMLDivElement>(null), [drop, setDrop] = useState(false);
  const k = plain(q).trim(), set = new Set(on ? on.split(' ') : []), H = useMemo(() => items.map((x) => plain(`${x.n} ${x.t} ${x.ind}`)), [items]);
  const near = k ? items.filter((_, i) => H[i].includes(` ${k}`)) : items, hits = near.length || !k ? near : items.filter((_, i) => H[i].includes(k)), none = !hits.length, n = set.size;
  // nothing on the list: ask the market after a short pause in typing
  useEffect(() => {
    if (!none || FX) { setFar(null); return; }
    const w = q.trim(); setFar({ q: w, s: 'busy', L: [] }); let off = false;
    const t = setTimeout(async () => { try { const r = await call({ mode: 'plan_find', q: w }); if (!off) setFar({ q: w, s: 'ok', L: ((r?.matches ?? []) as any[]).slice(0, 6).map((m) => ({ t: m.t, n: m.name, ind: String(m.kind).toLowerCase() === 'etf' ? 'Funds' : '' })) }); } catch { if (!off) setFar({ q: w, s: 'down', L: [] }); } }, 350);
    return () => { off = true; clearTimeout(t); };
  }, [none, q]);
  const W = q.trim().toUpperCase(), full = W && hits.find((x) => x.t === W);   // a ticker typed in full comes first: F is Ford
  const G = new Map<string, Item[]>(); for (const x of hits) { if (x === full) continue; const h = by === 'why' ? GROUPS[x.y?.i ?? GROUPS.length - 1] : by === 'ind' ? x.ind : /^[a-z]/i.test(x.n) ? x.n.charAt(0).toUpperCase() : '#', L = G.get(h); if (L) L.push(x); else G.set(h, [x]); }
  const groups = [...(full ? [[`Ticker ${W}`, [full]] as [string, Item[]]] : []), ...(by === 'why' ? GROUPS.filter((h) => G.has(h)).map((h): [string, Item[]] => [h, G.get(h)!.sort((a, b) => (a.y?.o ?? 0) - (b.y?.o ?? 0))]) : [...G].sort((a, b) => (a[0] < b[0] ? -1 : 1)))];
  // the companies that help the score most stand on top of everything. One he bought since the last close leaves the list
  const help = useMemo(() => { if (!sc?.top.length) return null; const m = new Map(items.map((x) => [x.t, x])), f = (L: string[]) => L.map((t) => m.get(t)).filter((x): x is Item => !!x && !held.has(x.t)); return [f(sc.top), f(sc.drop)]; }, [sc, items, held]), H20 = !k && by === 'why' ? help?.[drop ? 1 : 0] ?? null : null, gain = sc?.all[drop ? 1 : 0] ?? 0;
  const move = (e: KeyboardEvent<HTMLElement>, first?: boolean) => { const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0; if (!d) return; const B = [...(box.current?.querySelectorAll<HTMLButtonElement>('button[data-co]') ?? [])], i = first ? -1 : B.indexOf(document.activeElement as HTMLButtonElement); if (first && d < 0) return; e.preventDefault(); if (i + d < 0) box.current?.parentElement?.querySelector('input')?.focus(); else B[i + d]?.focus(); };
  const line = (x: Item, fresh?: boolean, alone = true, down = false) => { const o = set.has(x.t), s = !x.y ? '' : down && x.y.f.m3 != null ? `Down ${-x.y.f.m3}% in 3 months` : short(x.y, alone); return <button key={x.t} data-co type="button" aria-pressed={o} aria-label={look ? [x.n, x.px ? dollars(x.px) : '', s, x.d != null ? `score ${sg(x.d / 100) || '0.00'}` : ''].filter(Boolean).join(', ') : undefined} onClick={() => pick(x, fresh)} className={st('hover', `background:${HI}`)} style={{ ...bare, width: 'calc(100% - 2px)', margin: '0 1px', minHeight: look ? ROW : 42, display: 'flex', alignItems: 'center', gap: 12, padding: look ? '9px 23px' : '0 23px', fontSize: 15, lineHeight: '20px', fontWeight: o ? 600 : 400, color: C.ink, background: o ? HI : 'transparent' }}>
    <span style={{ flex: 1, minWidth: 0, ...col(1) }}><span>{x.n}</span>{s && <span style={{ ...t13, fontWeight: 400, whiteSpace: 'nowrap', color: C.mute, fontVariantNumeric: 'normal' }}>{s}</span>}</span>
    {look && x.px != null && <span style={{ flex: 'none', ...col(1), textAlign: 'right', fontSize: 14, fontWeight: 400, color: C.mute }}><span>{dollars(x.px)}</span>{x.d != null && <span style={{ ...t13, color: x.d >= 2 ? C.gain : x.d <= -2 ? C.loss : C.mute }}>{Math.abs(x.d) < 1 ? '0.00' : sg(x.d / 100)}</span>}</span>}
    <span aria-hidden="true" style={{ display: o ? 'flex' : 'none', flex: 'none', width: 20, height: 20, borderRadius: '50%', background: C.ink, alignItems: 'center', justifyContent: 'center' }}><svg width="12" height="12" viewBox="0 0 12 12" style={{ display: 'block' }}><path d="M2.5 6.2L5 8.7L9.5 3.7" style={{ fill: 'none', stroke: C.card, strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }} /></svg></span>
  </button>; };
  const quiet = (t: string) => <span role="status" style={{ display: 'block', padding: '18px 24px', fontSize: 14, lineHeight: '20px', color: C.mute }}>{t}</span>, head = (t: string, n?: number) => <div style={{ position: 'sticky', top: 0, zIndex: 1, boxSizing: 'border-box', margin: '0 1px', padding: look ? '20px 23px 8px' : '14px 23px 6px', background: C.card, ...(look ? { ...t13, fontWeight: 500 } : { ...t12, fontWeight: 600 }), color: C.mute, fontVariantNumeric: 'normal' }}>{t}{n != null && <span style={{ fontWeight: 400, opacity: 0.7 }}> {n.toLocaleString('en-US')}</span>}</div>;
  return <div style={{ flex: 'none', boxSizing: 'border-box', width: 320, height: 'min(732px,calc(100vh - 88px))', minHeight: 480, alignSelf: 'flex-start', position: 'sticky', top: 64, borderRadius: 28, overflow: 'hidden', background: C.card, boxShadow: RING, display: 'flex', flexDirection: 'column' }}>
    <div style={{ flex: 'none', ...col(14), padding: '20px 20px 14px', borderBottom: `1px solid ${HAIR}` }}>
      <label className="find" style={{ boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 9, height: 42, padding: '0 8px 0 15px', borderRadius: 999, background: TRK, color: C.mute }}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" style={{ flex: 'none', display: 'block' }}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.8-3.8" /></svg>
        <input type="text" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && q) { e.stopPropagation(); setQ(''); } else if (e.key === 'Enter' && k) { const x = groups[0]?.[1][0] ?? far?.L[0]; if (x) pick(x, !hits.length); } else move(e, true); }} placeholder="Find a company" aria-label="Find a company by name, ticker or industry" autoComplete="off" spellCheck={false} style={{ all: 'unset', flex: 1, minWidth: 0, font: 'inherit', fontSize: 15, lineHeight: '20px', color: C.ink }} />
        {q && <button type="button" aria-label="Clear what you typed" onClick={() => setQ('')} style={{ ...bare, flex: 'none', width: 26, height: 26, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={10} w={1.6} /></button>}
      </label>
      <div role="group" aria-label="Order of the list" style={{ display: 'grid', gridTemplateColumns: `repeat(${look ? 3 : 2},1fr)`, padding: 3, borderRadius: 999, background: HI }}>
        {([...(look ? [['why', 'Why look']] : []), ['az', 'A to Z'], ['ind', look ? 'Industry' : 'By industry']] as [Order, string][]).map(([o, l]) => <button key={o} type="button" aria-pressed={by === o} onClick={() => { setBy(o); if (box.current) box.current.scrollTop = 0; }} style={{ ...bare, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, ...t13, fontWeight: by === o ? 600 : 400, background: by === o ? TRK : 'transparent', color: by === o ? C.ink : C.mute }}>{l}</button>)}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 4px', ...t13, color: C.mute }}><span>{k ? `${hits.length.toLocaleString('en-US')} of ${items.length.toLocaleString('en-US')} companies` : `${items.length.toLocaleString('en-US')} companies`}</span><span style={{ color: C.ink, fontWeight: 600 }}>{n ? `${n} picked` : ''}</span></div>
    </div>
    <div ref={box} onKeyDown={(e) => move(e)} style={{ flex: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'none', paddingBottom: 28, WebkitMaskImage: 'linear-gradient(#000 calc(100% - 44px),transparent)', maskImage: 'linear-gradient(#000 calc(100% - 44px),transparent)' }}>
      {H20 && <div role="group" aria-label="Helps your score">{head('Helps your score', H20.length)}
        <div style={{ ...col(12), padding: '0 24px 10px', ...t13, color: C.mute }}>
          <span style={{ textWrap: 'pretty' }}>What {LOT} shares of each adds to your {now.toFixed(2)}.{H20.length > 1 ? ` All ${H20.length} together: ${(now + gain / 100).toFixed(2)}.` : ''}</span>
          {!!help?.[1].length && <button type="button" aria-pressed={drop} onClick={() => setDrop(!drop)} style={{ ...bare, alignSelf: 'flex-start', height: 30, display: 'flex', alignItems: 'center', padding: '0 14px', borderRadius: 999, background: drop ? C.ink : VEIL, color: drop ? C.page : C.ink, transition: 'background .2s ease,color .2s ease' }}>Dropped 20% or more</button>}
        </div>{H20.map((x) => line(x, false, true, drop))}</div>}
      {groups.map(([h, L], g) => <div key={`${by}${h}`} role="group" aria-label={h}>{head(h, by === 'why' ? L.length : undefined)}{Array.from({ length: Math.ceil(L.length / FEW) }, (_, i) => <Some key={L[i * FEW].t} high={Math.min(FEW, L.length - i * FEW) * (look ? ROW : 42)} first={g + i < 2} box={box}>{() => L.slice(i * FEW, i * FEW + FEW).map((x) => line(x, false, !(by === 'why' && h === GROUPS[3])))}</Some>)}</div>)}
      {none && (FX || !far ? quiet('Nothing on your list matches that.') : far.s === 'busy' ? quiet(`Looking for ${W}...`) : far.s === 'down' ? quiet('Can’t look it up right now. Try again.') : far.L.length ? <div role="group" aria-label="Not on your list yet">{head('Not on your list yet')}{far.L.map((x) => line(x, true))}</div> : quiet(`We couldn’t find ${W}. Check the spelling.`))}
      {note && k && hits.some((x) => x.t === note) && quiet('Added to your list.')}
    </div>
  </div>;
});
type Order = 'why' | 'az' | 'ind';
const ROW = 62, FEW = 25;
/** Twenty-five rows. They are drawn only while they are near, so 1,771 companies open as fast as 70. */
function Some({ high, first, box, children }: { high: number; first: boolean; box: RefObject<HTMLDivElement>; children: () => ReactNode }) {
  const me = useRef<HTMLDivElement>(null), [near, setNear] = useState(first), was = useRef(high);
  useEffect(() => { const e = me.current; if (!e || !window.IntersectionObserver) { setNear(true); return; } const o = new IntersectionObserver((x) => { const on = x[x.length - 1].isIntersecting; if (!on && e.offsetHeight) was.current = e.offsetHeight; setNear(on); }, { root: box.current, rootMargin: '1200px 0px' }); o.observe(e); return () => o.disconnect(); }, [box]);
  return <div ref={me} style={near ? undefined : { height: was.current }}>{near && children()}</div>;
}
