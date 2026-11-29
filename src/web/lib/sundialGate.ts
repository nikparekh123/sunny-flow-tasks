/**
 * Sundial is hidden from Nicolay's login (Nik, 29 Nov 2026: "Hide the Sundial link only for Nicolay"; he keeps the
 * Home card). The server enforces it (the sundial function and Sundial's tables refuse that login, through the
 * database's sundial_allowed()); this asks the same question so the Sundial tab, page and the card's "Every rung" link
 * stay out of his view. null while it asks; false for that login.
 */
import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { FX } from './data';

let cached: { uid: string; ok: boolean } | null = null;
type Rpc = { rpc: (fn: string) => PromiseLike<{ data: unknown; error: unknown }> };

export function useSundialAllowed(): boolean | null {
  // dev only: the saved-replies preview (`?fx`, never in a build) has no login, so it shows Sundial
  if (FX) return true;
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
