// The packages of the pages, as src/app/lib/data.ts gives them to the web. Here the app loads and keeps them, and says when a newer one came,
// so the web pages and the native parts always show the same numbers.
import { useEffect, useSyncExternalStore } from 'react';
import type { Acct } from '@/app/lib/state';
import { post } from './bridge';

export const FX = false;
export interface Page<T = any> { data: T; stamp: string; at: string }
interface Slot { v: Page | null; err: boolean; subs: Set<() => void>; busy: Promise<void> | null; users: number }
const slots = new Map<string, Slot>(), slot = (k: string): Slot => { let s = slots.get(k); if (!s) { s = { v: null, err: false, subs: new Set(), busy: null, users: 0 }; slots.set(k, s); } return s; };
const tell = (s: Slot) => s.subs.forEach((f) => f());
async function load(k: string): Promise<void> {
  const s = slot(k); if (s.busy) return s.busy; const i = k.indexOf('/');
  s.busy = (async () => {
    try {
      const r = await fetch(`/__pg/${k.slice(0, i)}/${encodeURIComponent(k.slice(i + 1))}`); if (!r.ok) { if (!s.v) { s.err = true; tell(s); } return; }
      const d = ((await r.json()) as { data: any; stamp: string; built_at: string }[])[0]; if (!d?.data) { if (!s.v) { s.err = true; tell(s); } return; }
      if (s.v?.stamp === d.stamp && s.v.at === d.built_at) return; s.v = { data: d.data, stamp: d.stamp, at: d.built_at }; s.err = false; tell(s);
    } catch { if (!s.v) { s.err = true; tell(s); } } finally { s.busy = null; }
  })();
  return s.busy;
}
/** The app has a newer package. A page nobody looks at takes it when it is opened. */
export function came(k: string) { const s = slots.get(k); if (s && (s.users || s.v)) void (s.busy ? s.busy.then(() => load(k)) : load(k)); }
export function dropKept() { slots.forEach((s) => { s.v = null; }); }
export function usePage<T = any>(acct: Acct, page: string | null): { data: T | null; at: string | null; missing: boolean } {
  const k = page ? `${acct}/${page}` : '';
  const sub = (f: () => void) => { if (!k) return () => {}; const s = slot(k); s.subs.add(f); return () => { s.subs.delete(f); }; };
  const v = useSyncExternalStore(sub, () => (k ? slot(k).v : null), () => null), err = useSyncExternalStore(sub, () => !!k && slot(k).err, () => false);
  useEffect(() => {
    if (!k) return; const s = slot(k); s.users++; post({ do: 'use', a: acct, p: page }); void load(k);
    return () => { s.users--; post({ do: 'done', a: acct, p: page }); };
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  return { data: (v?.data as T) ?? null, at: v?.at ?? null, missing: !v && err };
}
export const updated = () => { let t = 0; slots.forEach((s) => { if (s.users && s.v) t = Math.max(t, Date.parse(s.v.at) || 0); }); return t; };
/** Loaded here as well as in the app, so what he points at is ready to draw. */
export const warm = (acct: Acct, page: string) => { void load(`${acct}/${page}`); };
export const again = (acct: Acct, page: string) => load(`${acct}/${page}`);
