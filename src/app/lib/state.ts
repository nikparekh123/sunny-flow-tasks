// What the whole site shares: the account picked on Sundial, hidden amounts, and which panel is open.
import { useSyncExternalStore } from 'react';
export type Acct = 'S' | 'N' | 'T';
export const ACCT_NAME: Record<Acct, string> = { S: 'Sunny', N: 'Nicolay', T: 'Together' };
interface S { acct: Acct; accts: Acct[]; hide: boolean; uid: string | null; activity: boolean; tv: boolean; hedge: boolean }
const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } };
let s: S = { acct: (read('sunny.acct') as Acct) || 'T', accts: ['T'], hide: read('sunny.hide') === '1', uid: null, activity: false, tv: false, hedge: false };
const subs = new Set<() => void>();
export const get = () => s;
export function set(p: Partial<S>) {
  const n = { ...s, ...p };
  if ((Object.keys(p) as (keyof S)[]).every((k) => n[k] === s[k])) return;
  if (p.acct) keep('sunny.acct', p.acct);
  if (p.hide != null) keep('sunny.hide', p.hide ? '1' : '0');
  s = n;
  subs.forEach((f) => f());
}
export const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useApp = () => useSyncExternalStore(subscribe, get, get);
export const hidden = () => s.hide;
/** Home, the bell and what opens from them are about every account this login sees. The person picked on Sundial does not change them. */
export const every = (a: Pick<S, 'accts' | 'acct'>): Acct => (a.accts.includes('T') ? 'T' : a.acct);
/** The accounts a login may see: both owners see all three, one book sees only itself. */
export function setBooks(books: string[], uid: string | null) {
  const a: Acct[] = [...(books.includes('S') ? ['S' as const] : []), ...(books.includes('N') ? ['N' as const] : []), ...(books.includes('S') && books.includes('N') ? ['T' as const] : [])];
  set({ accts: a, uid, acct: a.includes(s.acct) ? s.acct : a[a.length - 1] ?? 'T' });
}
