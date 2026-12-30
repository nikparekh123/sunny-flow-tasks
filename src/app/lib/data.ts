// Each page asks for one small ready package per account (table `pages`). The site then asks only for its stamp, and
// downloads again when the stamp changed. The last package is kept on this device, so a page opens at once.
import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { moment, ny } from './days';
import type { Acct } from './state';

/** DEV only: ?fx serves saved real packages from SUNNY_FX_DIR/pages/<account>/<page>.json, without signing in. */
export const FX = import.meta.env.DEV && typeof window !== 'undefined' && (new URLSearchParams(location.search).has('fx') || sessionStorage.getItem('fx') === '1');
if (FX) sessionStorage.setItem('fx', '1');

export interface Page<T = any> { data: T; stamp: string; at: string }
interface Slot { v: Page | null; err: boolean; subs: Set<() => void>; busy: Promise<void> | null; users: number; timer: ReturnType<typeof setTimeout> | null }
const slots = new Map<string, Slot>();
export const KEEP = 'sunny.pg.';
const slot = (k: string): Slot => {
  let s = slots.get(k);
  if (!s) {
    s = { v: null, err: false, subs: new Set(), busy: null, users: 0, timer: null };
    if (!FX) { try { const t = localStorage.getItem(KEEP + k); if (t) s.v = JSON.parse(t); } catch { /* start empty */ } }
    slots.set(k, s);
  }
  return s;
};
const tell = (s: Slot) => s.subs.forEach((f) => f());
export function dropKept() {
  slots.forEach((s) => { s.v = null; });
  try { Object.keys(localStorage).filter((k) => k.startsWith(KEEP)).forEach((k) => localStorage.removeItem(k)); } catch { /* nothing kept */ }
}
async function load(k: string, force = false): Promise<void> {
  const s = slot(k), [acct, page] = k.split('/');
  if (s.busy) return s.busy;
  s.busy = (async () => {
    try {
      if (FX) {
        if (s.v && !force) return;
        const r = await fetch(`/__fx/pages/${acct}/${page.replace(':', '_')}.json`);
        if (!r.ok) { s.err = true; tell(s); return; }
        const t = await r.text(); s.v = { data: JSON.parse(t), stamp: String(t.length), at: new Date().toISOString() }; s.err = false; tell(s); return;
      }
      const q = () => supabase.from('pages' as never) as any;
      if (s.v) {
        const { data, error } = await q().select('stamp').eq('book_id', acct).eq('page', page).maybeSingle();
        if (error) throw error;
        if (!data || data.stamp === s.v.stamp) return;
      }
      const { data, error } = await q().select('data,stamp,built_at').eq('book_id', acct).eq('page', page).maybeSingle();
      if (error) throw error;
      if (!data) { s.err = true; tell(s); return; }
      s.v = { data: data.data, stamp: data.stamp, at: data.built_at }; s.err = false;
      try { localStorage.setItem(KEEP + k, JSON.stringify(s.v)); } catch { /* the device is full: only the fast open is lost */ }
      tell(s);
    } catch { s.err = true; tell(s); } finally { s.busy = null; }
  })();
  return s.busy;
}
/** The market stories are made a few times a day, not every minute: asking once in five minutes is enough. */
const every = (k: string) => { if (k.includes('/market')) return 300_000; const m = moment(ny()); return m === 'open' ? 15_000 : m === 'weekend' ? 120_000 : 45_000; };
function watch(k: string) {
  const s = slot(k);
  if (++s.users === 1) {
    void load(k);
    const go = () => { s.timer = setTimeout(() => { if (!document.hidden) void load(k); go(); }, every(k)); };
    go();
  }
  return () => { if (--s.users === 0 && s.timer) { clearTimeout(s.timer); s.timer = null; } };
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) slots.forEach((s, k) => { if (s.users) void load(k); }); });

/** A page's package: `data` is null only the very first time on a device. `missing` when the server has none. */
export function usePage<T = any>(acct: Acct, page: string | null): { data: T | null; at: string | null; missing: boolean } {
  const k = page ? `${acct}/${page}` : '';
  const sub = (f: () => void) => { if (!k) return () => {}; const s = slot(k); s.subs.add(f); return () => { s.subs.delete(f); }; };
  const v = useSyncExternalStore(sub, () => (k ? slot(k).v : null), () => null), err = useSyncExternalStore(sub, () => !!k && slot(k).err, () => false);   // err apart: a page that never came has to draw again to say so
  useEffect(() => (k ? watch(k) : undefined), [k]);
  return { data: (v?.data as T) ?? null, at: v?.at ?? null, missing: !v && err };
}
/** When the numbers on the screen were last updated: the newest page now in use. */
export const updated = () => { let t = 0; slots.forEach((s) => { if (s.users && s.v) t = Math.max(t, Date.parse(s.v.at) || 0); }); return t; };
/** Ask for the next page before it is opened (pointing at a tab). */
export const warm = (acct: Acct, page: string) => { void load(`${acct}/${page}`); };
export const again = (acct: Acct, page: string) => load(`${acct}/${page}`, true);
