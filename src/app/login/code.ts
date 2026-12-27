// The sign-in behind the login: the email, then the 6-digit code sent to it (design package of 27 Dec 2026, Phone Login).
// The page never says whether an email is a client's: an email nobody has gets the same answer as a real one.
import { supabase } from '@/integrations/supabase/client';

export type Answer = 'ok' | 'wrong' | 'network' | 'many' | 'unknown';
type Err = { status?: number; code?: string };
const why = (e: Err): Answer => (!e.status ? 'network' : e.status === 429 ? 'many' : 'unknown');

export async function sendCode(email: string): Promise<Answer> {
  try {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (!error) return 'ok';
    const e = error as Err;
    return e.code === 'otp_disabled' || e.code === 'user_not_found' ? 'ok' : why(e);
  } catch { return 'network'; }
}
export async function checkCode(email: string, code: string): Promise<Answer> {
  try {
    const { error } = await supabase.auth.verifyOtp({ email, token: code, type: 'email' });
    if (!error) return 'ok';
    const e = error as Err;
    return e.status === 403 || e.status === 400 || e.status === 422 ? 'wrong' : why(e);
  } catch { return 'network'; }
}
