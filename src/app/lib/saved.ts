// The days before, on Right now (Nik, 30 December 2026). The server writes each market day down once, after the close (table `saved_days`), as the
// finished page. A day that is final never changes again, so it is kept on this device. The list says which days there are; it never makes one up.
import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { FX, KEEP } from './data';
import type { Acct } from './state';
import type { Made, Moment1 } from '../now/NowChart';

/** A day as it was saved: the values at the close before and that evening, the line, the moments, what made it, against the market. */
export interface SavedDay { day: string; len: number; own: number; value: number; usd: number; pct: number | null; say: string; L: [number, number][]; E: Moment1[]; made: Made; vs: { t: string; s: string; b: [number, number] } | null; in: Record<string, string> }
interface Shelf { list: string[] | null; got: Map<string, SavedDay>; final: Set<string>; busy: Set<string>; asked: number; subs: Set<() => void>; n: number }
const shelves = new Map<Acct, Shelf>(), PART = 1000;
const shelf = (a: Acct) => { let s = shelves.get(a); if (!s) shelves.set(a, (s = { list: null, got: new Map(), final: new Set(), busy: new Set(), asked: 0, subs: new Set(), n: 0 })); return s; };
const tell = (s: Shelf) => { s.n++; s.subs.forEach((f) => f()); };
const at = (a: Acct, d: string) => `${KEEP}day.${a}/${d}`;
/** Somebody else signs in on this device: nothing of the one before stays. */
export const dropSaved = () => shelves.clear();

type Row = { day: string; final: boolean; data?: SavedDay };
let all: Promise<Record<string, Row[]>> | null = null;
const fx = (a: Acct) => (all ??= fetch('/__fx/saved_days.json').then((r) => (r.ok ? r.json() : {}))).then((j) => j[a] ?? []);
async function rows(a: Acct, days: string[] | null): Promise<Row[]> {
  if (FX) { const L = await fx(a); return days ? L.filter((r) => days.includes(r.day)) : L.map(({ day, final }) => ({ day, final })); }
  const out: Row[] = [];
  for (let from = 0; ; from += PART) {   // the database gives a thousand rows at a time
    let q = (supabase.from('saved_days' as never) as any).select(days ? 'day,final,data' : 'day,final').eq('book_id', a).order('day', { ascending: false }).range(from, from + PART - 1);
    if (days) q = q.in('day', days); const { data, error } = await q; if (error) throw error; out.push(...data); if (data.length < PART) return out;
  }
}
/** Which days there are. Asked when the page opens, and again after ten minutes. */
async function ask(a: Acct) {
  const s = shelf(a); if (Date.now() - s.asked < 600_000) return; s.asked = Date.now();
  try {
    const L = await rows(a, null); s.list = L.map((r) => r.day).sort(); s.final = new Set(L.filter((r) => r.final).map((r) => r.day));
    s.got.forEach((_, d) => { if (!s.final.has(d)) s.got.delete(d); });   // yesterday's numbers may have become the broker's own
    tell(s);
  } catch { s.asked = 0; tell(s); }
}
/** Bring these days, all in one question. What is final and already here is not asked for again. */
export async function bring(a: Acct, days: string[]) {
  const s = shelf(a), need: string[] = []; let here = false;
  for (const d of days) {
    if (s.got.has(d) || s.busy.has(d)) continue;
    if (!FX && s.final.has(d)) { try { const t = localStorage.getItem(at(a, d)); if (t) { s.got.set(d, JSON.parse(t)); here = true; continue; } } catch { /* ask for it */ } }
    need.push(d);
  }
  if (here) tell(s); if (!need.length) return; need.forEach((d) => s.busy.add(d));
  try {
    for (const r of await rows(a, need)) { if (!r.data) continue; s.got.set(r.day, r.data); if (r.final && !FX) try { localStorage.setItem(at(a, r.day), JSON.stringify(r.data)); } catch { /* the device is full */ } }
  } catch { /* the next press asks again */ } finally { need.forEach((d) => s.busy.delete(d)); tell(s); }
}
/** The saved days of an account: the list, oldest first (null until it is known), and one of them. */
export function useSaved(a: Acct) {
  const s = shelf(a); useSyncExternalStore((f) => { s.subs.add(f); return () => { s.subs.delete(f); }; }, () => s.n, () => 0);
  useEffect(() => { void ask(a); const id = setInterval(() => { if (!document.hidden) void ask(a); }, 60_000); return () => clearInterval(id); }, [a]);
  return { list: s.list, get: (d: string) => s.got.get(d) ?? null, busy: (d: string) => s.busy.has(d) };
}
