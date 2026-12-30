/** What the finder reads, and the small sums every kind of story uses. No sentence here is about an account. */
import { GROUPS, type Group } from './groups.ts';
import { NAMES } from './names.ts';

export interface Quote { px: number; /** change since the close before, percent */ d: number; hi: number; lo: number; cap: number; /** change over 52 weeks, percent */ y: number | null; rep?: string; est?: boolean }
export type Closes = Record<string, [string, number][]>;
/** `o`: the words beside the first line's end. `k` kind, `g` subject (two stories of one subject never follow each other), `n` its number rounded: when it changes the story counts as new. */
export interface Story { id: string; w: string; c: 'g' | 'r' | 'w'; l: { n: string; p: number[]; u?: '$' | 'n' | 1 | 2 }[]; o?: string; t?: 'g' | 'r'; k: string; g: string; n: number; till?: string; /** the session a one-day story is about */ day?: string; /** the company it is about */ co?: string; /** the small word above it, and why it matters to him */ a?: string; y?: string; /** the same story in two sentences, up to four ways (say.ts): the new screens tell only these */ v?: [lab: 'R' | 'T' | 'B' | 'Y' | 'S' | 'N', a: string, b: string][] }
/** Midnight in New York before the next Monday: "this week" is over then. */
export const weekEnd = (day: string) => `${plus(day, ((8 - new Date(day).getUTCDay()) % 7) || 7)}T05:00:00Z`;
export type Span = 'd' | 'w' | 'm' | 'q' | 'y';
/** A story before it is drawn: which symbols, since when. */
export interface Spec { id: string; w: string; c: 'g' | 'r' | 'w'; sp: Span; syms: string[]; k: string; g: string; s: number; n: number; co?: string; /** the other company its sentence names */ by?: string; /** drawn from this day on instead of the whole span */ on?: string }
/** Whose stories these are. `held`: the companies he has, `near`: the ones he plans to buy. */
export interface Mine { held: Set<string>; near: Set<string> }
export interface World { /** the session the numbers are of */ day: string; q: Record<string, Quote>; y: Closes; names: Record<string, string>; ind: Record<string, string> }

export const SAY: Record<Span, string> = { d: 'today', w: 'this week', m: 'in a month', q: 'in 3 months', y: 'in a year' };
/** From how much a move is worth a sentence, and under how much something "barely moved", per span, in percent. */
export const BIG: Record<Span, number> = { d: 2.5, w: 5, m: 8, q: 14, y: 25 }, STILL: Record<Span, number> = { d: 0.35, w: 0.8, m: 1.5, q: 2.5, y: 3.5 }, STEP: Record<Span, number> = { d: 2, w: 3, m: 5, q: 9, y: 15 };
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
export const plus = (d: string, n: number) => iso(Date.parse(d) + n * 864e5);
export const months = (d: string, n: number) => { const [y, m, z] = d.split('-').map(Number), l = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate(); return iso(Date.UTC(y, m - 1 + n, Math.min(z, l))); };
export const from = (day: string, sp: Span) => sp === 'y' ? months(day, -12) : sp === 'q' ? months(day, -3) : sp === 'm' ? months(day, -1) : plus(day, -((new Date(day).getUTCDay() + 6) % 7) - 3);
export const cap = (s: string) => s.replace(/^./, (c) => c.toUpperCase());
export const sum = (a: number[]) => a.reduce((p, v) => p + v, 0), mean = (a: number[]) => (a.length ? sum(a) / a.length : NaN), median = (a: number[]) => { const s = [...a].sort((p, q) => p - q), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : NaN; };
export const thin = (a: number[], n = 26) => (a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.round((i * (a.length - 1)) / (n - 1))])).map((v, i, z) => (i === z.length - 1 ? Math.round(v * 1e4) / 1e4 : Math.abs(v) >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100));   // the last one is read off the chart: it says what the sentence says
export const step = (v: number, sp: Span) => Math.round(v / STEP[sp]);
const LEGAL = /,? (Inc\.?|Incorporated|Corp\.?|Corporation|Company|Co\.?|Ltd\.?|Limited|PLC|plc|N\.V\.|S\.A\.|SA|AG|SE|Holdings?|Group|Trust|The|L\.P\.|LP|Technologies|International|Class [A-C]|Common Stock|ADR|& Co\.?)$/;
export const short = (s: string) => { let t = s.replace(/^The /, ''); for (let i = 0; i < 5; i++) t = t.replace(LEGAL, ''); return t.trim(); };
export const nameIn = (w: { names: Record<string, string> }) => (t: string) => NAMES[t] ?? (w.names[t] ? short(w.names[t]) : t);

/** Change over a span, in percent. Null when the price does not go back that far. */
export function change(w: World, t: string, sp: Span, on?: string): number | null {
  if (sp === 'd') return w.q[t]?.d ?? null;
  const L = w.y[t], a = on ?? from(w.day, sp); if (!L || L.length < 2) return null;
  let b: number | null = null; for (const [d, v] of L) { if (d <= a) b = v; else break; }
  if (b == null) { if (sp !== 'y' || L[0][0] > plus(a, 7)) return null; b = L[0][1]; }
  return (L[L.length - 1][1] / b - 1) * 100;
}
/** The same way as a line: every close since the start, in percent. */
export function path(w: World, t: string, sp: Span, on?: string): number[] | null {
  const L = w.y[t], a = on ?? from(w.day, sp); if (!L || L.length < 2) return null;
  let i = -1; while (i + 1 < L.length && L[i + 1][0] <= a) i++;
  if (i < 0) { if (sp !== 'y' || L[0][0] > plus(a, 7)) return null; i = 0; }
  const b = L[i][1], p = L.slice(i).map(([, v]) => (v / b - 1) * 100); return p.length > 1 ? p : null;
}
/** The rivals of a company: its group's, or the biggest of its own industry. `real` says whether "its rivals" may be said. */
export function rivals(w: World, t: string): { g: Group | null; co: string[] } {
  const G = GROUPS.filter((g) => g.co.includes(t)).sort((p, q) => Number(q.co[0] === t) - Number(p.co[0] === t)); if (G.length) return { g: G[0], co: G[0].co.filter((x) => x !== t && w.q[x]) };
  const i = w.ind[t]; if (!i) return { g: null, co: [] };
  const own = w.q[t]?.cap ?? 0; return { g: null, co: Object.keys(w.ind).filter((x) => x !== t && w.ind[x] === i && w.q[x]?.cap).sort((p, q) => Math.abs(Math.log(w.q[p].cap / own)) - Math.abs(Math.log(w.q[q].cap / own))).slice(0, 5) };
}
/** Every company of an industry, the biggest first. */
export const trade = (w: World, i: string) => Object.keys(w.ind).filter((x) => w.ind[x] === i && w.q[x]).sort((p, q) => w.q[q].cap - w.q[p].cap);
export const GROUPSOF = (t: string) => GROUPS.find((g) => g.co.includes(t))?.n;
