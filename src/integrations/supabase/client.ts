// Supabase client. Uses cookie-based session storage scoped to the parent
// domain (.sunnyfi.co) so logging in once on sunnyfi.co auto-signs the user
// in across todos.sunnyfi.co / any other subdomain that uses the same key.
import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { cookieStorage } from './cookieStorage';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    // its own sign-in: signing out here (or after 30 quiet minutes) must never sign today's site out
    storageKey: 'sunny-next',
    storage: cookieStorage,
    persistSession: true,
    autoRefreshToken: true,
    // the code is typed in, never a link, so nothing is read from the address and nothing extra is kept
    detectSessionInUrl: false,
    flowType: 'implicit',
  },
});
