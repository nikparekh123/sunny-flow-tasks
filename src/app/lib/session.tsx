// Who is signed in, and which accounts that login may see. The session cookie is shared across sunnyfi.co.
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { FX, dropKept } from './data';
import { dropSaved } from './saved';
import { set, setBooks } from './state';

export type Who = 'loading' | 'out' | 'in' | 'denied';
const books = new Map<string, string[]>();
/** A sign-in lasts two weeks from the moment the code was typed, used or not (Nik, 27 Dec 2026; the design had 30 minutes without use). */
const LASTS = 14 * 864e5;
/** When the code was typed: the token carries it, and a renewed token keeps it. */
function typedAt(s: Session): number {
  try {
    const p = JSON.parse(atob(s.access_token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { amr?: { timestamp?: number }[] };
    const t = Math.max(...(p.amr ?? []).map((x) => Number(x.timestamp)));
    if (t > 0) return t * 1000;
  } catch { /* the login's own date, below */ }
  return Date.parse(s.user.last_sign_in_at ?? '') || Date.now();
}
export function useSession(): Who {
  const [who, setWho] = useState<Who>(FX ? 'in' : 'loading');
  useEffect(() => {
    if (FX) { setBooks(['S', 'N'], null); return; }
    let live = true, again: ReturnType<typeof setTimeout> | undefined;
    const check = async (s: Session | null) => {
      if (!s?.user) { books.clear(); if (live) setWho('out'); return; }
      if (Date.now() - typedAt(s) > LASTS) { books.clear(); if (live) setWho('out'); await signOut(); return; }
      let b = books.get(s.user.id);
      if (!b) {
        const { data, error } = await supabase.from('book_members' as never).select('book_id').eq('user_id', s.user.id);
        // the network, not a refusal: keep what is on screen and ask again
        if (error) { if (live) again = setTimeout(() => { void check(s); }, 3_000); return; }
        b = ((data ?? []) as { book_id: string }[]).map((x) => x.book_id);
        books.set(s.user.id, b);
        const { data: us } = await supabase.from('user_settings' as never).select('hide_amounts').eq('user_id', s.user.id).maybeSingle();
        const h = (us as { hide_amounts?: boolean } | null)?.hide_amounts;
        if (typeof h === 'boolean') set({ hide: h });
      }
      if (!live) return;
      if (!b.length) { setWho('denied'); return; }
      setBooks(b, s.user.id);
      setWho('in');
    };
    // the callback must not wait on another auth call, so the check runs after it
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => { setTimeout(() => { void check(s); }, 0); });
    return () => { live = false; clearTimeout(again); sub.subscription.unsubscribe(); };
  }, []);
  return who;
}
export async function signOut() { dropKept(); dropSaved(); await supabase.auth.signOut({ scope: 'local' }); }   // this browser only: without it the phone is signed out too
export async function saveSettings(uid: string | null, p: Record<string, unknown>) {
  if (!uid) return;
  await supabase.from('user_settings' as never).upsert({ user_id: uid, ...p, updated_at: new Date().toISOString() } as never, { onConflict: 'user_id' });
}
