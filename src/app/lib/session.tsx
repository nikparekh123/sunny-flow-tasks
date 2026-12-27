// Who is signed in, and which accounts that login may see. The session cookie is shared across sunnyfi.co.
import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { FX, dropKept } from './data';
import { set, setBooks } from './state';

export type Who = 'loading' | 'out' | 'in' | 'denied';
const books = new Map<string, string[]>();
export function useSession(): Who {
  const [who, setWho] = useState<Who>(FX ? 'in' : 'loading');
  useEffect(() => {
    if (FX) { setBooks(['S', 'N'], null); return; }
    let live = true, again: ReturnType<typeof setTimeout> | undefined;
    const check = async (s: Session | null) => {
      if (!s?.user) { books.clear(); if (live) setWho('out'); return; }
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
export async function signOut() { dropKept(); await supabase.auth.signOut(); }
export async function saveSettings(uid: string | null, p: Record<string, unknown>) {
  if (!uid) return;
  await supabase.from('user_settings' as never).upsert({ user_id: uid, ...p, updated_at: new Date().toISOString() } as never, { onConflict: 'user_id' });
}
/** Signed out after 30 minutes without use (file 08). */
export function useIdleOut(on: boolean, out: () => void, minutes = 30) {
  useEffect(() => {
    if (!on || FX) return;
    let at = Date.now();
    const touch = () => { at = Date.now(); };
    const ev = ['pointerdown', 'keydown', 'wheel', 'pointermove', 'touchstart'] as const;
    ev.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const id = setInterval(() => { if (Date.now() - at > minutes * 60_000) out(); }, 30_000);
    return () => { ev.forEach((e) => window.removeEventListener(e, touch)); clearInterval(id); };
  }, [on, out, minutes]);
}
