// Sundial, Today: the read, every position as a card, how he is spread, and the book in plain words. My views opens here
// in place of it. The order of the cards only changes when he picks another filter or account: the switch between fair value
// and delta changes the numbers and leaves every card where it is (Nik, 27 Dec).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { usePage, warm } from '../lib/data';
import { isoOf, moment, ny, WL } from '../lib/days';
import { set, type Acct } from '../lib/state';
import { Card } from './Card';
import { far, type Big, type Data, type Pos } from './CardData';
import { about, month, useFacts } from './facts';
import { Filter, inFilter, sorted, type Only, type Sort } from './Filter';
import { HedgeCard } from './HedgeCard';
import { kept, type Lead } from './keep';
import MyViews from './MyViews';
import { Notes } from './Notes';
import { PanelAllocation } from './PanelAllocation';
import { PanelMetrics } from './PanelMetrics';
import { PanelRead } from './PanelRead';
import { openPanel, type Panel } from './PopupPanel';
import { awake, opened, stepsOf, type S1 } from './StepsDraw';
import { mine, useViews, views, type Note } from './ViewsStore';

const NOTE: Note[] = [], NOSTEPS: S1[] = [], BOOKS: Record<Acct, string[]> = { S: ['S'], N: ['N'], T: ['S', 'N'] };
const asked = (q: string) => (new URLSearchParams(q).get('open') ?? '').toUpperCase();
export default function Today({ acct, data, views: open }: { acct: Acct; data: Data; views: boolean }) {
  const s = useViews(), nav = useNavigate(), loc = useLocation(), how = useNavigationType(), sec = useRef<HTMLElement>(null), row = useRef<HTMLDivElement>(null), [away, setAway] = useState(false), hot = (loc.state as { hot?: string } | null)?.hot ?? '';
  const only = (loc.state as { only?: Only } | null)?.only ?? null, [f, setF] = useState(only ? 'only' : 'all'), [ld, setLd] = useState<Lead | null>(kept.lead), [fl, setFl] = useState<Lead | null>(only?.d ? 'delta' : null), [sq, setSq] = useState(''), books = BOOKS[acct], N = data.names, q = sq.trim().toLowerCase();
  // his own choice stays. A filter about delta shows delta while it is on, until he presses the switch
  const lead = fl ?? ld ?? s.first, choose = (l: Lead) => { kept.lead = l; setLd(l); setFl(null); };
  // the ten with the richest volatility against their own usual, richest first
  const rich = useMemo(() => N.filter((n) => n.ivX != null).sort((a, b) => b.ivX! - a.ivX!).slice(0, 10).map((n) => n.t), [N]);
  const ids = N.map((n) => n.t).join(), pick = (f[0] === 'w' ? N.filter((n) => inFilter(f, n, s.set, rich)).map((n) => n.t).join() : '');
  // where shares are added on the way up, worked out with his views of this moment
  const steps = useMemo(() => new Map(N.map((n) => [n.t, stepsOf(data.steps, n.t, n.nm, mine(s.set, n.t))])), [data, s.set]); // eslint-disable-line react-hooks/exhaustive-deps
  // his own order stays until he picks another, and is made when he picks it: a new price never moves a card
  const [so, setSo] = useState<Sort>(kept.sort), sort = (x: Sort) => { kept.sort = x; setSo(x); }, vk = so.by === 'view' ? N.map((n) => mine(s.set, n.t).v ?? 'x').join() : '';
  const order = useMemo(() => {
    const L = N.filter((n) => (f === 'only' ? !!only?.t.includes(n.t) : inFilter(f, n, views().set, rich))), key = (n: Pos) => `${n.nm} ${n.t}`.toLowerCase(), first = (n: Pos) => (n.nm.toLowerCase().startsWith(q) || n.t.toLowerCase().startsWith(q) ? 0 : 1);
    if (f === 'iv') L.sort((a, b) => rich.indexOf(a.t) - rich.indexOf(b.t)); else if (q) L.sort((a, b) => a.rk - b.rk); else L.splice(0, L.length, ...sorted(L, so, (t) => mine(views().set, t).v, (t) => awake(steps.get(t) ?? NOSTEPS)));
    return { of: L.length, L: (q ? L.filter((n) => key(n).includes(q)).sort((a, b) => first(a) - first(b)) : L).map((n) => n.t) };
  }, [ids, acct, f, q, pick, so, vk]); // eslint-disable-line react-hooks/exhaustive-deps
  const all = f === 'all' && !q, at = useRef(all ? kept.left[acct] ?? 0 : 0), was = useRef(acct), fq = useRef(`${f} ${q} ${so.by}${so.up}`), full = useRef(all); full.current = all;
  useEffect(() => { if (was.current === acct) return; was.current = acct; setF('all'); setFl(null); setSq(''); at.current = kept.left[acct] ?? 0; row.current?.scrollTo({ left: at.current }); }, [acct]);
  // another filter, search or order starts at the first card. Without one, the row goes back to where it was
  useEffect(() => { const k = `${f} ${q} ${so.by}${so.up}`; if (fq.current === k) return; const turned = fq.current.split(' ').pop() !== k.split(' ').pop(); fq.current = k; if (turned) kept.left = {}; at.current = full.current ? kept.left[acct] ?? 0 : 0; row.current?.scrollTo({ left: at.current }); }, [f, q, so]); // eslint-disable-line react-hooks/exhaustive-deps
  // back from My views, the row is where he left it
  useLayoutEffect(() => { if (open) return; setLd(kept.lead); if (at.current) row.current?.scrollTo({ left: at.current }); }, [open]);
  const F3 = useMemo(() => far(N, s.set, s.rg), [N, s.set, s.rg]), sess = data.sess, when = sess === isoOf(ny()) ? 'today' : `on ${WL[new Date(`${sess}T12:00:00Z`).getUTCDay()]}`;

  const now = useRef(data); now.current = data;
  // the last month of every card, and the few words on top of one that is open
  const hc = data.hedge?.card ?? null, ht = data.hedge?.tk ?? '', facts = useFacts(useMemo(() => [...N.map((n) => n.t), ...(ht ? [ht] : [])], [ids, ht])), mo = useMemo(() => new Map(N.map((n) => [n.t, month(facts, n, sess)])), [facts, data]); // eslint-disable-line react-hooks/exhaustive-deps
  // the hedge is always the first card. A filter is about companies, so it stays out of one; the search finds it by its name
  const hmo = useMemo(() => (hc ? month(facts, { t: ht, px: hc.px, mv: hc.mv }, sess) : null), [facts, hc, ht, sess]), first = !!hc && f === 'all' && (!q || ht.toLowerCase().startsWith(q) || 'hedge'.startsWith(q)), openH = useCallback(() => set({ hedge: true }), []);
  const asked1 = useRef(new Set<string>());   // the words are asked for when the mouse comes to a card, so they are there when it opens
  const [up, setUp] = useState(''), co = usePage(acct, up ? `company:${up}` : null).data, avg = usePage(acct, up ? 'blend' : null).data, say = useRef<(t: string) => ReturnType<typeof about>>(() => null);
  say.current = (t) => { const n = now.current.names.find((x) => x.t === t); return n ? about(n, t === up || !up ? co : null, avg?.RC?.P?.find((x: { t: string }) => x.t === t), facts, now.current.sess === isoOf(ny()), moment(ny()) === 'open') : null; };

  // the pop-up: one at a time, and new prices reach it while it is open
  const panel = useRef<{ t: string; p: Panel } | null>(null);
  const onOpen = useCallback((t: string, shut?: () => void) => { const n = now.current.names.find((x) => x.t === t); if (!n) return; setUp(t); panel.current?.p.kill(); panel.current = { t, p: openPanel(n, { today: isoOf(ny()), mine: mine(views().set, t), rg: views().rg, steps: () => opened(stepsOf(now.current.steps, t, n.nm, mine(views().set, t))), about: () => say.current(t), onClose: () => { panel.current = null; setUp(''); shut?.(); } }) }; }, []);
  useEffect(() => () => { panel.current?.p.kill(); panel.current = null; }, [acct]);
  // /sundial?open=NVDA opens that company here too. Closing takes the query away without a step in the history, the browser's
  // Back closes the pop-up, and a company that is not in this account is passed over
  const want = open ? '' : asked(loc.search), here = useRef({ nav, loc }); here.current = { nav, loc };
  useEffect(() => {
    if (!want) return;
    const drop = () => { const { nav, loc } = here.current, p = new URLSearchParams(loc.search); if (asked(loc.search) !== want) return; p.delete('open'); nav({ pathname: loc.pathname, search: p.toString() }, { replace: true, state: loc.state }); };
    // a moment later, so a panel that closes at the same time has given its focus back first
    const x = setTimeout(() => {
      const n = now.current.names.find((y) => y.t === want); if (!n || n.legs.some((l) => l[5] == null)) return drop();
      onOpen(want, () => { drop(); row.current?.querySelector<HTMLElement>(`[data-t="${CSS.escape(want)}"] button[aria-label^="Open "]`)?.focus({ preventScroll: true }); });
    });
    return () => { clearTimeout(x); if (panel.current?.t === want) panel.current.p.close(); };
  }, [want, acct, onOpen]);
  useEffect(() => { const x = panel.current, n = x && data.names.find((y) => y.t === x.t); if (x && n) x.p.update(n); }, [data, co, avg, facts]);

  // My views and back: this page fades out (0.14 s), then the other comes
  const t1 = useRef<ReturnType<typeof setTimeout>>();
  const go = useCallback((t?: string) => { setAway(true); clearTimeout(t1.current); t1.current = setTimeout(() => nav('/sundial/views', { state: { hot: t ?? '' } }), 150); }, [nav]), toViews = useCallback((t: string) => go(t), [go]);
  const back = useCallback(() => { nav('/sundial', { state: { every: true } }); }, [nav]);
  useEffect(() => () => clearTimeout(t1.current), []);
  useEffect(() => {
    if (open) { setAway(true); return; }
    const x = setTimeout(() => {
      setAway(false); const e = sec.current, sc = e?.closest('[data-scroll]');
      if (how !== 'POP' && (loc.state as { every?: boolean } | null)?.every && e && sc) sc.scrollTop += e.getBoundingClientRect().top - Math.max(0, sc.getBoundingClientRect().top) - 130;
    }, 80);
    return () => clearTimeout(x);
  }, [open, loc.state]); // eslint-disable-line react-hooks/exhaustive-deps -- going back, the page returns to where it was by itself

  if (open) return <div style={{ boxSizing: 'border-box', maxWidth: 1440, margin: '0 auto', padding: '4px 48px 112px' }}><MyViews key={acct} data={data} hot={hot} onBack={back} /></div>;
  const big = (n: Pos): Big | null => (f === 'iv' && n.ivX != null ? { l: 'IV against its usual', dot: 'none', v: `${n.ivX.toFixed(1)}×`, c: '#E4E5E8', s: `IV ${Math.round(n.iv)}% now, usual ${Math.round(n.ivU!)}%`, l2: 'Delta', v2: `${n.d < 0 ? '\u2212' : ''}${Math.abs(n.d).toLocaleString('en-US')}`, c2: n.d < 0 ? '#FF3D52' : '#E4E5E8' } : null);
  return (
    <div style={{ boxSizing: 'border-box', maxWidth: 1440, margin: '0 auto', padding: '4px 48px 112px', display: 'flex', flexDirection: 'column', gap: 44, opacity: away ? 0 : 1, transition: `opacity ${away ? '.14s' : '.32s'} ease` }}>
      <PanelRead data={data} />
      <section ref={sec} aria-label="Every position" style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
        <Filter names={N} set={s.set} rich={rich} f={f} onF={(x) => { setF(x); setFl(x === 'neg' || /^w-?\d/.test(x) ? 'delta' : null); }} lead={lead} onLead={choose} q={sq} onQ={setSq} sort={so} onSort={sort} cnt={q ? `${order.L.length + +first} of ${order.of + +first}` : ''} onViews={go} only={only} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}><Notes names={N} books={books} steps={steps} onOpen={onOpen} /></div>
        {!!q && !order.L.length && !first && <p style={{ margin: '6px 0 0', fontSize: 15, lineHeight: '20px', color: '#8B8E95' }}>No position matches “{sq.trim()}”.</p>}
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start', minWidth: 0 }}>
          <div ref={row} onScroll={(e) => { at.current = e.currentTarget.scrollLeft; if (full.current && was.current === acct) kept.left[acct] = at.current; }} style={{ flex: '1 1 0', minWidth: 0, display: 'flex', gap: 12, overflowX: 'auto', scrollbarWidth: 'none', scrollSnapType: 'x proximity', scrollPaddingLeft: 3, padding: '5px 3px 8px', margin: '-4px -3px 0' }}>
            {first && <div key="hedge" style={{ flex: 'none', width: 380, scrollSnapAlign: 'start' }}><HedgeCard c={hc} tk={ht} day={when === 'today' ? when : when.slice(3)} lead={lead} mo={hmo} onOpen={openH} /></div>}
            {order.L.map((t) => { const n = N.find((x) => x.t === t); if (!n) return null; const L = s.notes.filter((x) => x.t === t && books.includes(x.b)), b = data.book[t] ?? acct;
              return <div key={t} data-t={t} onPointerEnter={() => { if (!asked1.current.has(t)) { asked1.current.add(t); warm(acct, `company:${t}`); } }} style={{ flex: 'none', width: 380, scrollSnapAlign: 'start' }}><Card mo={mo.get(t) ?? null} steps={steps.get(t) ?? NOSTEPS} acct={acct} n={n} m={mine(s.set, t)} rg={s.rg} hz={data.hedge?.z ?? null} lead={lead} big={big(n)} hot={F3.includes(t)} notes={L.length ? L : NOTE} book={b} can={s.own.includes(b)} edit={s.edit} when={when} onOpen={onOpen} onView={toViews} /></div>; })}
          </div>
        </div>
      </section>
      <PanelAllocation key={acct} data={data} />
      <PanelMetrics data={data} />
    </div>
  );
}
