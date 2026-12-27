// The sign-in behind the code screen, as on the old site and in the phone app (AuthStore.swift): the 10-digit code is
// the password of one of two logins and is tried on both. The answer never says which one, or why it was refused.
import { supabase } from '@/integrations/supabase/client';

const LOGINS = ['nik@sunnyfi.co', 'book-n@sunnyfi.co'];
export type Answer = 'ok' | 'wrong' | 'network' | 'many' | 'unknown';
export async function signInWithCode(code: string): Promise<Answer> {
  const c = code.replace(/\s+/g, '');
  if (!/^\d{10}$/.test(c)) return 'wrong';
  for (const email of LOGINS) {
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password: c });
      if (!error) return 'ok';
      const s = (error as { status?: number }).status;
      // only a wrong code moves on to the next login; anything else stops here
      if (s !== 400) return !s ? 'network' : s === 429 ? 'many' : 'unknown';
    } catch { return 'network'; }
  }
  return 'wrong';
}
