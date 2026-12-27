// Where he left the cards: fair value or Delta, and how far along the row he was in each account. It stays when he picks a
// filter, looks at another page or account, or loads the page again, and is gone when the tab is closed (Nik, 27 Dec).
import type { Acct } from '../lib/state';
export type Lead = 'fair' | 'delta';
const KEY = 'sn-cards';
export const kept: { lead: Lead | null; left: Partial<Record<Acct, number>> } = { lead: null, left: {} };
try { const k = JSON.parse(sessionStorage.getItem(KEY) ?? 'null'); if (k && (k.lead === 'fair' || k.lead === 'delta')) kept.lead = k.lead; if (k?.left) for (const a of ['S', 'N', 'T'] as const) if (k.left[a] > 0) kept.left[a] = Number(k.left[a]); } catch { /* nothing kept */ }
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { try { sessionStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* private window */ } });
