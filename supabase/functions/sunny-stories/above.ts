/**
 * The small word above a story: what it is about (Nik, 29 Dec 2026: the words of the Mac design).
 * The server writes it, so a new kind needs no new app. Every company in a story is his, so that is not said.
 * The design has no word for open contracts, jobs and homes, or the market itself: those keep Options, Economy and Markets.
 */
import type { Story } from './base.ts';

const KIND: Record<string, string> = { company: 'Big move', mark: 'Big move', earn: 'Earnings', group: 'Sectors', trade: 'Sectors', open: 'Options', homes: 'Economy', coming: 'Economy' };
/** Two things side by side: what they are decides the word. Anything not here is a sector. */
const SIDES: Record<string, string> = { Countries: 'Overseas', 'Raw materials': 'Oil and gold', Silver: 'Oil and gold', ...Object.fromEntries(['Bitcoin', 'Small companies', 'The average tech stock', 'The average stock', 'Risky company bonds'].map((g) => [g, 'Markets'])) };
/** One story of a kind that is about something with its own word. */
const ONE: Record<string, string> = { 'homes:cost': 'Prices', 'coming:inflation': 'Prices', 'coming:producer': 'Prices', 'coming:rates': 'Interest rates' };
export function above<T extends Story>(s: T): T {
  const a = ONE[s.id] ?? (s.k === 'sides' ? SIDES[s.g] ?? 'Sectors' : KIND[s.k]); return a ? { ...s, a } : s;
}
