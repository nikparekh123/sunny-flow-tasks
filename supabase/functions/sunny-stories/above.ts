/**
 * The small word above a story: what kind it is, and why it matters to him (Nik, 28 Dec 2026). The server writes both, so a new
 * kind needs no new app. `y` only where one company is the subject: he owns it, or it is on his list of companies he may add.
 */
import type { Story } from './base.ts';

const MARKETS = new Set(['ARK', 'ARKK', 'Raw materials', 'Bitcoin', 'Silver', 'Small companies', 'The average tech stock', 'The average stock', 'Risky company bonds']);
const KIND: Record<string, string> = { company: 'Company', other: 'Company', mark: 'Company', might: 'Company', earn: 'Earnings', group: 'Sector', trade: 'Sector', open: 'Options', homes: 'Economy', coming: 'Economy' };
export function above<T extends Story>(s: T, held: Set<string>, list: Set<string>): T {
  const a = s.k === 'sides' ? (s.g === 'Countries' ? 'World' : MARKETS.has(s.g) ? 'Markets' : 'Sector') : KIND[s.k]; if (!a) return s;
  const y = !s.co || a === 'Sector' ? '' : held.has(s.co) ? 'you own it' : list.has(s.co) ? 'on your list' : '';
  return { ...s, a, ...(y ? { y } : {}) };
}
