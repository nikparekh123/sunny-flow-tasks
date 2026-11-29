/**
 * Sundial is Nik's alone (Nik, 29 Nov 2026: "hide Sundial from Nicolays view only I shuold be able to see it").
 * The server enforces it (the sundial function and Sundial's tables answer only his login, through the database's
 * sundial_allowed()); this asks the same question so the Sundial tab, page and Home card stay out of every other
 * login's view. null while it asks; false for any other login.
 */
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

let cached: { uid: string; ok: boolean } | null = null;
type Rpc = { rpc: (fn: string) => PromiseLike<{ data: unknown; error: unknown }> };

export function useSundialAllowed(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(cached?.ok ?? null);
  useEffect(() => {
    let live = true;
    const check = async () => {
      const { data: s } = await supabase.auth.getSession();
      const uid = s.session?.user.id ?? '';
      if (!uid) { cached = null; if (live) setOk(false); return; }
      if (cached?.uid === uid) { if (live) setOk(cached.ok); return; }
      const { data, error } = await (supabase as unknown as Rpc).rpc('sundial_allowed');
      cached = { uid, ok: !error && data === true };
      if (live) setOk(cached.ok);
    };
    void check();
    const { data: sub } = supabase.auth.onAuthStateChange(() => { cached = null; void check(); });
    return () => { live = false; sub.subscription.unsubscribe(); };
  }, []);
  return ok;
}
