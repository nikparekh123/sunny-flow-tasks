// Which story comes next on Home's big chart. Three heaps: Home's own (his companies, the economy, the calls he sold), this
// session, and the week, month and year. A story he has seen does not come back until its words or its rounded number change;
// when he has seen them all, the one from longest ago comes first. What he saw is kept on this device only.
import { isoOf, ny } from '../lib/days';
import type { Story } from './BannerChart';

export interface Heaps { /** a holiday or an early close: always first */ odd: Story | null; home: Story[]; now: Story[]; all: Story[] }
export const NONE: Heaps = { odd: null, home: [], now: [], all: [] };
type Heap = 'home' | 'now' | 'all';
/** Out of every ten: two of Home's own, four of this session, four of the longer ones. */
const TURN: Heap[] = ['home', 'now', 'all', 'now', 'all', 'home', 'now', 'all', 'now', 'all'], KEY = 'sunny.told', MOST = 1500;
let seen: Record<string, [sign: string, at: number]> | null = null;
const read = () => { if (!seen) { try { seen = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* start again */ } seen ??= {}; } return seen; };
/** The finder's stories carry a rounded number, and count as new when it or the words change (14% after 13% is the same story). Home's own with a number change by the minute: only the number counts. */
export const sign = (s: Story) => { const t = s.k ? `${s.n == null ? s.w : s.w.replace(/\d/g, '')}|${s.n}|${s.day ?? ''}` : String(s.n ?? s.w); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
export function told(s: Story) {
  if (s.id === 'day') return; const m = read(); m[s.id] = [sign(s), Date.now()];
  const K = Object.keys(m); if (K.length > MOST) K.sort((a, b) => m[a][1] - m[b][1]).slice(0, K.length - MOST + 200).forEach((k) => delete m[k]);
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* the device is full: it only forgets */ }
}
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
/** The next one after `before`. Never the same subject twice in a row, nor the same company within eight. */
export function next(H: Heaps, before: (Story | undefined)[], hide: boolean): Story | null {
  const n = before.length; if (H.odd && n % 20 === 0) return H.odd;
  const today = isoOf(ny()), m = read(), z = before[n - 1], near = before.slice(-8), ids = new Set(before.slice(-60).map((s) => s?.id));
  const can = (s: Story) => (!hide || !s.usd) && (!s.till || Date.now() < Date.parse(s.till)) && (!s.day || Date.parse(today) - Date.parse(s.day) < 5 * 864e5), fits = (s: Story) => !(z?.g && s.g === z.g) && !(s.co && near.some((q) => q?.co === s.co));
  const fresh = (s: Story) => m[s.id]?.[0] !== sign(s), first = TURN[n % 10], order = [first, ...(['now', 'all', 'home'] as Heap[]).filter((k) => k !== first)];
  const dated = (s: Story): Story => (s.day && s.day !== today ? { ...s, o: `on ${WD[new Date(s.day).getUTCDay()]}` } : s);
  for (const f of [fits, () => true]) for (const k of order) { const s = H[k].find((q) => !ids.has(q.id) && fresh(q) && can(q) && f(q)); if (s) return dated(s); }
  const old = order.flatMap((k) => H[k]).filter(can).sort((a, b) => (m[a.id]?.[1] ?? 0) - (m[b.id]?.[1] ?? 0)), s = old.find((q) => !ids.has(q.id) && fits(q)) ?? old.find((q) => q.id !== z?.id) ?? old[0];
  return s ? dated(s) : null;
}
