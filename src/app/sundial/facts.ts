// What Sundial's cards and the pop-up need beside their own package (the Mac's Facts.swift): the last month of daily closes and the next
// report. Every one is a real number that is on the server already. Both change once a day. What is not known stays out.
import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { FX } from '../lib/data';
import { isoOf, MO, ny } from '../lib/days';
import type { Pos } from './CardData';

interface Got { c: Map<string, number[]>; /** the day of the last close */ last: Map<string, string>; next: Map<string, { d: string; sure: boolean }> }
let got: Got | null = null, busy = false, key = ''; const subs = new Set<() => void>();
const shift = (d: string, n: number) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
async function all(table: string, cols: string, T: string[], col: string, from: string, by: string): Promise<any[]> {
  if (FX) return ((await fetch(`/__fx/${table}.json`).then((r) => (r.ok ? r.json() : []))) as any[]).filter((x) => T.includes(x.ticker) && x[col] >= from).sort((a, b) => (a[col] < b[col] ? -1 : 1));
  const out: any[] = [];   // the server gives a thousand rows at a time
  for (let i = 0; ; i += 1000) { const { data, error } = await (supabase.from(table as never) as any).select(cols).in('ticker', T).gte(col, from).order(col).order(by).range(i, i + 999); if (error) throw error; out.push(...data); if (data.length < 1000) return out; }
}
async function pull(T: string[]) {
  const today = isoOf(ny()), k = `${today}|${T.join()}`; if (busy || k === key || !T.length) return; busy = true;
  try {
    const [P, R] = await Promise.all([all('prices_daily', 'ticker,day,close', T, 'day', shift(today, -36), 'ticker'), all('earnings_events', 'ticker,report_date,date_estimated', T, 'report_date', today, 'ticker')]);
    const g: Got = { c: new Map(), last: new Map(), next: new Map() };
    for (const r of P) { const v = Number(r.close); if (!(v > 0)) continue; const L = g.c.get(r.ticker) ?? []; L.push(v); g.c.set(r.ticker, L); g.last.set(r.ticker, r.day); }
    for (const r of R) if (!g.next.has(r.ticker)) g.next.set(r.ticker, { d: r.report_date, sure: !r.date_estimated });
    got = g; key = k; subs.forEach((f) => f());
  } catch { /* the line and the report stay out until the next time */ } finally { busy = false; }
}
/** The closes of every company he holds, asked once a day while Sundial is open. */
export function useFacts(T: string[]): Got | null {
  const g = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => got, () => null), k = T.slice().sort().join();
  useEffect(() => { const go = () => { if (!document.hidden) void pull(k.split(',').filter(Boolean)); }; go(); const id = setInterval(go, 600_000); return () => clearInterval(id); }, [k]);
  return g;
}
/** The last 21 trading days. Where the newest close is older than the day of the price, the price itself is the last point. Nothing while there is less than most of a month. */
export function month(g: Got | null, n: Pick<Pos, 't' | 'px' | 'mv'>, sess: string): { d: string; y: number; up: boolean; pct: number } | null {
  const c = g?.c.get(n.t); if (!c) return null;
  const L = (g!.last.get(n.t)! < sess && n.px > 0 ? [...c, n.px] : c).slice(-21); if (L.length < 16) return null;
  const lo = Math.min(...L), hi = Math.max(...L), y = (v: number) => +(3 + ((hi - v) / (hi - lo || 1)) * 16).toFixed(1);
  return { d: L.map((v, i) => `${i ? 'L' : 'M'}${((i / (L.length - 1)) * 57).toFixed(1)} ${y(v)}`).join(''), y: y(L[L.length - 1]), up: n.mv >= 0, pct: (L[L.length - 1] / L[0] - 1) * 100 };
}
interface Say { st?: { k: string; w: string }[]; when?: string }
/** One sentence on why it moved, only while it still agrees with the price of this moment, and then its field, its averages, how much it moves and its next report. */
export function about(n: Pos, co: Say | null, avg: { a: (number | null)[]; y: (number | null)[] } | undefined, g: Got | null, day: boolean, open: boolean): { h: string; t: string } | null {
  // while the market is open only a sentence of today counts, and one that the price has left behind waits for the next
  const w = (k: string) => co?.st?.find((x) => x.k === k)?.w, s0 = w('today'), s = s0?.startsWith(n.nm) ? s0.slice(n.nm.length) : s0, stale = (open && co?.when !== 'today') || !!s && ((s.startsWith(' rose') && n.mv <= 0) || (s.startsWith(' fell') && n.mv >= 0) || (s.startsWith(' was flat') && Math.abs(n.mv) > 0.5));
  const dot = (x: string) => (x.endsWith('.') ? x : `${x}.`), A: string[] = [], f = w('field'), o = (v: number) => (Math.abs(v) < 0.5 ? 'right at' : `${Math.round(Math.abs(v))}% ${v < 0 ? 'below' : 'above'}`);
  if (f && !n.el) A.push(dot(f));   // a company with its own line on the panel says it there
  const x = avg?.a[1], z = avg?.a[3], y = avg?.y?.[1];
  if (x != null) {
    const turn = !day || y == null ? '' : x < 0 && y >= 0 && n.mv < 0 ? 'It fell under its 50-day average today' : x >= 0 && y < 0 && n.mv > 0 ? 'It rose over its 50-day average today' : '';
    A.push(turn ? `${turn}${z == null ? '.' : `, and is ${o(z)} its 200-day average.`}` : z == null ? `The price is ${o(x)} its 50-day average.` : o(x) === o(z) ? `The price is ${o(x)} both its 50-day and its 200-day average.` : `The price is ${o(x)} its 50-day average and ${o(z)} its 200-day average.`);
  }
  if (n.iv > 0) A.push(`Volatility is ${Math.round(n.iv)}%${n.ivU ? (n.iv > n.ivU * 1.2 ? ', high for it' : n.iv < n.ivU * 0.9 ? ', low for it' : ', usual for it') : ''}.`);
  const r = g?.next.get(n.t); if (r) { const d = Math.round((Date.parse(r.d) - Date.parse(isoOf(ny()))) / 864e5), [, m, q] = r.d.split('-').map(Number); A.push(d === 0 ? 'It reports today.' : d === 1 ? 'It reports tomorrow.' : `It reports next ${r.sure ? 'on' : 'around'} ${MO[m - 1]} ${q}.`); }
  const h = s0 && !stale ? dot(s0) : ''; return h || A.length ? { h, t: A.join(' ').replace(/(\d)-day/g, '$1\u2011day') } : null;
}
