/**
 * What the widgets of the iPhone and the Mac show (30 Dec 2026): the page Right now in a few numbers. Percents, times and names only: nothing here
 * says what he owns, made or lost in dollars, so a widget may stand on a locked screen.
 *   open   the market is open: the sentence, the line so far, what still comes today
 *   pre    from 8:00 AM until the open: no line yet
 *   done   a finished day, until 8:00 AM of the next market day
 */
type J = Record<string, unknown>;
export type Ev = { k: string; n: string; m: number; t: string; p?: number | null; g?: number; tc?: number };
export type NowPage = { when: string; day: string; len: number; now: number; pct: number | null; own: number | null; say: string; L: [number, number][]; E: Ev[]; soon: { m: number; t: string; n: string; c: string }[]; step: { k: string; n: string; q: number }[]; next: { w: string; t: string; s?: string }[]; made?: { by?: string; rows?: { k: string; n: string; p?: number | null }[] } | null };
export type SavedDay = Pick<NowPage, 'day' | 'len' | 'pct' | 'own' | 'say' | 'L' | 'E' | 'made'>;
export type Pack = { mode: 'open' | 'pre' | 'done'; at: string; day: string; when: string; say: string; pct: number | null; len: number; now: number; L: [number, number][]; E: [number, number][]; R: { m: number; c: string }[]; again: string; top: { n: string; p: number }[]; next: { w: string; t: string; s: string; at: string | null; today: boolean; to: string }[]; step: { n: string; q: number } | null };

const FRESH = 30, r2 = (v: number) => Math.round(v * 100) / 100, WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const wday = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay(), plus = (d: string, k: number) => new Date(Date.parse(`${d}T12:00:00Z`) + k * 864e5).toISOString().slice(0, 10);
export const clock = (k: number) => { const h = Math.floor(k / 60); return `${((h + 11) % 12) + 1}:${String(k % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
/** "Friday" or "Jan 8" back to its day, seen from today. */
export function dayOf(w: string, today: string): string | null {
  if (w === 'Today') return today; if (w === 'Tomorrow') return plus(today, 1);
  const i = WD.indexOf(w); if (i >= 0) return plus(today, ((i - wday(today) + 7) % 7) || 7);
  const m = /^([A-Z][a-z]{2}) (\d{1,2})$/.exec(w), k = m ? MO.indexOf(m[1]) : -1; if (!m || k < 0) return null;
  const y = +today.slice(0, 4), d = (z: number) => `${z}-${String(k + 1).padStart(2, '0')}-${m[2].padStart(2, '0')}`; return d(y) < today ? d(y + 1) : d(y);
}
export const whole = (d: { pct: number | null; made?: { by?: string } | null }, ended: boolean) => { const p = d.pct; if (p == null) return ''; const f = Math.abs(p) < 0.05; return `${ended ? 'You ended' : 'You are'} ${f ? 'flat' : `${p > 0 ? 'up' : 'down'} ${Math.abs(p).toFixed(1)}%`}${!f && d.made?.by ? `, mostly ${d.made.by}` : ''}.`; };
/** The line in percent of what the account was worth the day before, with fewer points than the screen has. */
export function line(L: [number, number][], own: number | null, keep = 90): [number, number][] {
  if (!own || L.length < 2) return []; const s = Math.max(1, Math.ceil(L.length / keep)); return L.filter((_, i) => i % s === 0 || i === L.length - 1).map(([m, v]) => [r2(m), r2((v / own) * 100)]);
}
export const marks = (E: Ev[]): [number, number][] => E.filter((e) => !e.tc && e.m >= 0).map((e) => [e.m, e.g ? 1 : 0]);
/** While the market is open what happened last stands first, then what moved the account most. On a finished day the other way round. */
function rows(E: Ev[], made: NowPage['made'], ended = false): Pack['top'] {
  const out: Pack['top'] = [], seen = new Set<string>(), add = (k: string, n: string, p?: number | null) => { if (p == null || seen.has(k) || out.length > 2) return; seen.add(k); out.push({ n, p: Math.round(p * 10) / 10 }); };
  const last = () => [...E].filter((e) => !e.tc).sort((a, b) => b.m - a.m).forEach((e) => add(e.k, e.n, e.p)), most = () => (made?.rows ?? []).forEach((r) => add(r.k, r.n, r.p)); if (ended) { most(); last(); } else { last(); most(); } return out;
}

export function pack(p: NowPage, built: string, saved: SavedDay | null, today: string, min: number, utc: (day: string, min: number) => string, ticker: (name: string) => string | null, trades: (day: string) => boolean = (d) => wday(d) % 6 !== 0, seen = today): Pack {
  const live = p.when === 'open' || p.when === 'quiet', pre = p.when === 'pre' && min >= 480 && p.soon.length > 0, close = (len: number) => clock(570 + len);
  // what still comes: today by its minute, then the next days
  const next: Pack['next'] = [];
  if (live || pre) for (const s of p.soon) if (s.c === 'y') next.push({ w: s.t, t: s.n, s: '', at: utc(today, 570 + s.m), today: true, to: '/now' });
  for (const n of p.next) { const d = dayOf(n.w, seen); if (d && d < today) continue; const m = /^At (\d{1,2}):(\d\d) ([AP])M$/.exec(n.s ?? ''), who = / reports$/.test(n.t) ? ticker(n.t.replace(/ reports$/, '')) : null; next.push({ w: n.w, t: n.t, s: n.s ?? '', at: d ? utc(d, m ? (+m[1] % 12) * 60 + +m[2] + (m[3] === 'P' ? 720 : 0) : 0) : null, today: false, to: who ? `/research/${who}` : /puts? end/i.test(n.t) ? '/sundial' : '/now' }); }
  // when to ask again: every 15 minutes while the market is open, then once after the close, and not before 8:00 AM of the next market day
  const at = (d: string, m: number) => utc(d, m), day8 = () => { let d = min < 480 ? today : plus(today, 1); for (let i = 0; i < 12 && !trades(d); i++) d = plus(d, 1); return at(d, 481); }, end = 570 + p.len, again = live ? at(today, Math.min(min + 15, Math.max(min + 2, end + 6))) : pre ? at(today, 576) : p.when === 'post' && min >= end && min < end + 25 ? at(today, end + 26) : day8();
  const step = p.step[0] ? { n: p.step[0].n, q: Math.round(p.step[0].q) } : null, base = { next: next.slice(0, 3), step, again };
  if (live) {
    const e = p.E.filter((x) => !x.tc && x.m >= 0).sort((a, b) => b.m - a.m)[0], say = e && p.now - e.m <= FRESH ? `${e.t}.` : p.when === 'quiet' ? p.say : whole(p, false) || 'Today so far.';
    return { mode: 'open', at: built, day: p.day, when: clock(570 + Math.min(p.now, p.len)), say, pct: p.pct, len: p.len, now: p.now, L: line(p.L, p.own), E: marks(p.E), R: p.soon.map((s) => ({ m: s.m, c: s.c })), top: rows(p.E, p.made), ...base };
  }
  if (pre) return { mode: 'pre', at: built, day: today, when: clock(min - (min % 5)), say: 'The market opens at 9:30 AM.', pct: null, len: p.soon[p.soon.length - 1].m || 390, now: 0, L: [], E: [], R: p.soon.filter((s) => s.m > 0).map((s) => ({ m: s.m, c: s.c })), top: [], ...base };
  // finished: the page itself right after the close, the saved day later
  const f: SavedDay | null = p.when === 'post' && p.L.length > 1 && (!saved || saved.day <= p.day) ? { ...p, say: whole(p, true) || p.say } : saved;
  return { mode: 'done', at: built, day: f?.day ?? p.day, when: (f?.day ?? p.day) === today ? close(f?.len ?? p.len) : WD[wday(f?.day ?? p.day)], say: f?.say ?? p.say, pct: f?.pct ?? null, len: f?.len ?? 390, now: f?.len ?? 390, L: f ? line(f.L, f.own) : [], E: f ? marks(f.E) : [], R: [], top: f ? rows(f.E, f.made, true) : [], ...base };
}
export type { J };
