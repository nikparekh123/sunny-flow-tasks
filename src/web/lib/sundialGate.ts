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

/** Today's stay-long buy for the one line on Home's Sundial card ("NVDA rally · buy 880 shares and 24 calls"), from
    the day's saved buy run (Sundial's tables answer only the logins sundial_allowed() lets in). Null when none. */
export function useBuyToday(allowed: boolean): string | null {
  const [line, setLine] = useState<string | null>(null);
  useEffect(() => {
    if (!allowed || FX) { setLine(null); return; }
    let live = true;
    const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    type Row = { ticker: string; buy: { kind: string; shares?: number; calls?: { n: number }[] } | null };
    void (supabase as unknown as { from: (t: string) => any }).from('sundial_runs').select('ticker,buy:payload->stay->buy').eq('kind', 'buy').eq('day', day)
      .then(({ data }: { data: Row[] | null }) => {
        if (!live) return;
        const r = (data ?? []).find((x) => x.buy);
        if (!r || !r.buy) { setLine(null); return; }
        const sh = r.buy.shares ?? 0, c = (r.buy.calls ?? []).reduce((a, x) => a + x.n, 0);
        const what = [sh > 0 ? `${sh.toLocaleString('en-US')} shares` : '', c > 0 ? `${c} ${c === 1 ? 'call' : 'calls'}` : ''].filter(Boolean).join(' and ');
        setLine(`${r.ticker} ${r.buy.kind === 'dip' ? 'dip' : 'rally'} · buy ${what}`);
      });
    return () => { live = false; };
  }, [allowed]);
  return line;
}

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
