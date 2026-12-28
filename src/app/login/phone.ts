// Asking his phone: the email goes to sunny-login, which answers with a two digit number for any email at all. The phone
// where he is signed in shows three numbers. Once he taps the right one there, a pass that works once signs this browser in.
import { supabase } from '@/integrations/supabase/client';
import type { Answer } from './code';

const URL_ = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/sunny-login`, KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;
let made = '';
/** This browser's own secret, made here. The server keeps only a hash of it. */
function mine(): string {
  const make = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  try { const k = localStorage.getItem('sunny.computer') ?? make(); localStorage.setItem('sunny.computer', k); return k; } catch { return (made ||= make()); }
}
const post = (b: object) => fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: KEY }, body: JSON.stringify({ ...b, key: mine() }) });

export interface Asked { id: string; no: string; /** when it ends */ until: number }
export async function askPhone(email: string): Promise<Asked | Answer> {
  try {
    const r = await post({ do: 'ask', email }); if (r.status === 429) return 'many'; if (!r.ok) return 'unknown';
    const j = (await r.json()) as { id: string; no: number; secs: number }; return { id: j.id, no: String(j.no), until: Date.now() + j.secs * 1000 };
  } catch { return 'network'; }
}
/** 'ok' = approved on the phone and signed in here. 'wrong' = not yet. */
export async function phoneSaid(id: string): Promise<Answer> {
  try {
    const r = await post({ do: 'poll', id }); if (!r.ok) return 'wrong'; const j = (await r.json()) as { st: string; token?: string }; if (j.st !== 'yes' || !j.token) return 'wrong';
    const { error } = await supabase.auth.verifyOtp({ token_hash: j.token, type: 'email' }); return error ? 'unknown' : 'ok';
  } catch { return 'wrong'; }
}
