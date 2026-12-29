// The same client the web uses, but every question goes through the app, which holds the sign-in.
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { ask } from './bridge';
export const supabase = createClient<Database>('https://sunny.invalid', 'mac', { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: ask } });
