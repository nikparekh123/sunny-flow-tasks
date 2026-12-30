// Which story comes next on Home's big chart. By the clock (lib/days.ts `phase`): each part of the day has its own stories, which
// come first, and says which others fit it. The others lie in three heaps: Home's own (his companies, the economy, the calls he
// sold), this session, and the week, month and year. A story he has seen does not come back until its words or its rounded number
// change; when he has seen them all, the one from longest ago comes first. What he saw is kept on this device only.
// Every story comes with up to four ways to tell it (a headline and a second sentence). The same story is not told the same way
// twice in a day, and two stories in a row are not built alike. What just came out goes first, every ten stories, four times at most.
import { isoOf, ny, phase, type Phase } from '../lib/days';
import type { Story } from './BannerChart';

export interface Heaps {
  /** a holiday or an early close: always first */ odd: Story | null; home: Story[]; now: Story[]; all: Story[];
  /** the stories of a part of the day, in their order, and his companies that moved more than 5% */ clock: Partial<Record<Phase | 'now' | 'yest', Story[]>>; big: Story[];
  /** when Home's package was made */ at?: string;
}
/** In the session what Home says about today is told only while its package is this fresh: an old one has old numbers. */
const FRESH = 10 * 60000;
export const NONE: Heaps = { odd: null, home: [], now: [], all: [], clock: {}, big: [] };
type Heap = 'home' | 'now' | 'all';
/** Out of every ten. In the session today's stories, and the longer ones only once he has seen those of today; in the evening mostly the longer ones. */
const DAY: Heap[] = ['now', 'home', 'now', 'now', 'now', 'home', 'now', 'now', 'now', 'home'], EVEN: Heap[] = ['all', 'home', 'all', 'now', 'all', 'all', 'home', 'all', 'now', 'all'];
const TURN: Partial<Record<Phase, Heap[]>> = { pre: ['home', 'all', 'all', 'now', 'all', 'home', 'all', 'all', 'now', 'all'], day: DAY, mid: DAY, open: DAY, late: DAY, soon: DAY, close: DAY }, NOT: Heap[] = ['now', 'home', 'all'], KEY = 'sunny.told', MOST = 1500;
let seen: Record<string, [sign: string, at: number, /** the day and the ways it was told that day: 2026-12-30TB */ how?: string]> | null = null;
const read = () => { if (!seen) { try { seen = JSON.parse(localStorage.getItem(KEY) ?? '{}'); } catch { /* start again */ } seen ??= {}; } return seen; };
/** The finder's stories carry a rounded number, and count as new when it or the words change (14% after 13% is the same story). Home's own with a number change by the minute: only the number counts. */
export const sign = (s: Story) => { const t = s.k ? `${s.n == null ? s.w : s.w.replace(/\d/g, '')}|${s.n}|${s.day ?? ''}` : String(s.n ?? s.w); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); };
/** The ways this one was told today, in their order. */
const ways = (id: string) => { const h = read()[id]?.[2] ?? ''; return h.startsWith(isoOf(ny())) ? h.slice(10) : ''; };
export function told(s: Story) {
  if (s.id === 'day') return; const m = read(); m[s.id] = [sign(s), Date.now(), isoOf(ny()) + ways(s.id) + (s.by ?? 'R')];
  const K = Object.keys(m); if (K.length > MOST) K.sort((a, b) => m[a][1] - m[b][1]).slice(0, K.length - MOST + 200).forEach((k) => delete m[k]);
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* the device is full: it only forgets */ }
}
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const start = (t?: string) => (t ?? '').split(' ', 1)[0];
/** One way to tell it: not one it was told by today, not built like the one before it, and else the one not used for longest. */
function tell(s: Story, before: (Story | undefined)[]): Story {
  if (s.nx && !s.xd) { const [l] = s.l, n = l.p.length - 1; s = { ...s, c: 'w', sp: 0.6, mk: 'now', xd: { en: s.nx, open: 1 }, l: [{ ...l, p: [...l.p, l.p[n]], x: [...l.p.map((_, i) => (l.x?.[i] ?? i / (n || 1)) * 0.6), 1] }] }; }
  if (!s.v?.length) return s; const z = before[before.length - 1], five = before.slice(-5).map((q) => q?.by), day = ways(s.id) + before.filter((q) => q?.id === s.id).map((q) => q!.by).join('');
  const cost = ([by, h, b]: NonNullable<Story['v']>[number]) => (day.includes(by) ? 100 + day.lastIndexOf(by) : 0) + (z?.by === by ? 20 : 0) + (b && start(b) === start(z?.s) ? 10 : 0) + (start(h) === start(z?.h) ? 5 : 0) + five.lastIndexOf(by) + 1;
  const [by, h, b] = s.v.reduce((a, w) => (cost(w) < cost(a) ? w : a)); return { ...s, by, h, s: b };
}
/** The next one after `before` (what he saw since he came). Never the same subject twice in a row, nor the same company within eight. Null = his account stays. */
export function next(H: Heaps, before: (Story | undefined)[], hide: boolean): Story | null { const s = pick(H, before, hide); return s && tell(s, before); }
function pick(H: Heaps, before: (Story | undefined)[], hide: boolean): Story | null {
  const n = before.length, P = phase(), live = P !== 'pre' && P !== 'rest', only = live && P !== 'day'; if (P === 'first') return null; if (H.odd && n % 20 === 0) return H.odd;
  const today = isoOf(ny()), m = read(), z = before[n - 1], near = before.slice(-8), ids = new Set(before.slice(-60).map((s) => s?.id)), was = new Set(before.map((s) => s?.id));
  // a company something just happened to: that story tells its day, the others about the same day wait
  const busy = new Set((H.clock.now ?? []).filter((s) => s.co && (!s.till || Date.now() < Date.parse(s.till))).map((s) => s.co));
  const can = (s: Story) => !!s.v?.length && !(s.co && !s.j && s.day === today && busy.has(s.co)) && (!hide || !s.usd) && (!s.till || Date.now() < Date.parse(s.till)) && (!s.day || Date.parse(today) - Date.parse(s.day) < 5 * 864e5), fits = (s: Story) => !(z?.g && s.g === z.g) && !(s.co && near.some((q) => q?.co === s.co));
  // what just came out goes before everything, and the morning after it is told once more
  const now = live ? (H.clock.now ?? []).find((s) => can(s) && ways(s.id).length < Math.min(4, s.v!.length) && !before.slice(-10).some((q) => q?.id === s.id)) : undefined, yest = (H.clock.yest ?? []).find((s) => can(s) && !ways(s.id) && !was.has(s.id)); if (now ?? yest) return (now ?? yest)!;
  const fresh = (s: Story) => m[s.id]?.[0] !== sign(s), ours = (s: Story) => s.day === today && can(s);
  const old = live && !!H.at && Date.now() - Date.parse(H.at) > FRESH;
  // this part of the day's own stories: his account first, then what moved a lot, then the others, each once a visit; and his account again after every ten
  const own = P === 'day' || old ? [] : (H.clock[P] ?? []).filter(ours), hot = live && !old ? H.big.find((s) => ours(s) && !was.has(s.id) && fresh(s)) : undefined, mine = own.find((s) => !was.has(s.id));
  if (own.length && (mine === own[0] || (live && P !== 'soon' && n % 10 === 0))) return own[0]; if (hot) return hot; if (mine) return mine;
  // in the session what is about today; the longer ones fill in when he has seen all of those, but never at the open, at half the day or at the close
  const wide: Record<Heap, Story[]> = { home: H.home, now: H.now, all: H.all }, L = live ? { home: old ? [] : [...(P === 'day' ? H.clock.day ?? [] : []), ...H.home].filter((s) => s.day === today), now: H.now.filter((s) => s.day === today), all: [] as Story[] } : wide;
  const by = (T: Heap[]) => [T[n % 10], ...NOT.filter((k) => k !== T[n % 10])], order = by(TURN[P] ?? EVEN), look = (W: Record<Heap, Story[]>, o: Heap[]) => { for (const f of [fits, () => true]) for (const k of o) { const s = W[k].find((q) => !ids.has(q.id) && fresh(q) && can(q) && f(q)); if (s) return s; } };
  const dated = (s: Story): Story => (s.day && s.day !== today ? { ...s, o: `on ${WD[new Date(s.day).getUTCDay()]}` } : s);
  const more = live && !only, one = look(L, order) ?? (more ? look(wide, by(EVEN)) : undefined); if (one) return dated(one);
  const back = [...(only ? own : []), ...(more ? NOT.flatMap((k) => wide[k]) : order.flatMap((k) => L[k]))].filter(can).sort((a, b) => (m[a.id]?.[1] ?? 0) - (m[b.id]?.[1] ?? 0)), s = back.find((q) => !ids.has(q.id) && fits(q)) ?? back.find((q) => q.id !== z?.id) ?? back[0];
  return s ? dated(s) : null;
}
