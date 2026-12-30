// What this person has read in Activity, and which messages they switched off. Kept on the device so it is instant, and on
// their account (`user_settings`) so "Mark all read" counts on every device.
import { useEffect, useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { ny } from '../lib/days';
import { saveSettings } from '../lib/session';
import { get, useApp } from '../lib/state';

interface S { at: string | null; notify: Record<string, unknown> }
const key = (uid: string | null) => `sunny.read.${uid ?? 'fx'}`;
let who: string | null | undefined, s: S = { at: null, notify: {} };
const subs = new Set<() => void>();
const put = (n: S) => { s = n; subs.forEach((f) => f()); };
const keep = () => { try { localStorage.setItem(key(who ?? null), JSON.stringify(s)); } catch { /* private window */ } };
function pick(uid: string | null) {
  if (who === uid) return;
  who = uid;
  let k: Partial<S> = {}; try { k = JSON.parse(localStorage.getItem(key(uid)) ?? '{}'); } catch { /* start empty */ }
  put({ at: k.at ?? null, notify: k.notify ?? {} });
}
/** The account's own copy: the later of the two read times wins. */
let going: Promise<void> | null = null;   // the bell and the notice both ask at once: one answer serves both
const pull = (uid: string | null) => (going ??= ask(uid).finally(() => { going = null; }));
async function ask(uid: string | null) {
  if (!uid) return;
  const { data } = await supabase.from('user_settings' as never).select('activity_read_at,notify').eq('user_id', uid).maybeSingle();
  const d = data as { activity_read_at?: string | null; notify?: Record<string, unknown> | null } | null;
  if (!d || who !== uid) return;
  const at = d.activity_read_at && (!s.at || Date.parse(d.activity_read_at) > Date.parse(s.at)) ? d.activity_read_at : s.at, notify = d.notify ?? {};
  if (at === s.at && JSON.stringify(notify) === JSON.stringify(s.notify)) return;
  put({ at, notify }); keep();
}
export function useRead(): S {
  const { uid } = useApp();
  useEffect(() => {
    pick(uid); void pull(uid);
    const f = () => { if (!document.hidden) void pull(uid); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [uid]);
  return useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => s, () => s);
}
/** Everything up to this trade is read. */
export function markRead(at: string) { put({ ...s, at }); keep(); void saveSettings(get().uid, { activity_read_at: at }); }
/** Before anything was ever marked, only the trades of today are new. */
export function isNew(t: string | null | undefined, read: string | null) {
  if (!t) return false;
  if (read) return Date.parse(t) > Date.parse(read);
  const q = ny();
  return Date.parse(t) >= Date.now() - (q.getHours() * 60 + q.getMinutes()) * 60_000;
}
export const useUnread = (last: string | null | undefined) => { const { at } = useRead(); return isNew(last, at); };
/** A kind of message is on unless its switch is off. */
export const allowed = (n: S['notify'], k: string) => n[k] !== false && n[k] !== 0;
/** The day, live on his iPhone: 1 when something happens (how it starts), 2 all day, 0 off. */
export const liveOf = (n: S['notify']) => (n.live === 0 || n.live === false ? 0 : n.live === 2 ? 2 : 1);
export function pickLive(v: number) { const notify = { ...s.notify, live: v }; put({ ...s, notify }); keep(); void saveSettings(get().uid, { notify }); }
/** Turns one kind on or off, here and on the account. */
export function flip(k: string) { const notify = { ...s.notify, [k]: allowed(s.notify, k) ? 0 : 1 }; put({ ...s, notify }); keep(); void saveSettings(get().uid, { notify }); }
