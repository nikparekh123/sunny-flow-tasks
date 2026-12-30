/**
 * The day, live: one line on the lock screen of his iPhone (the design's part 16, 30 Dec 2026). He chooses in the settings:
 *   1  when something happens (how it starts)   it comes with a message about a step, a big move, a call, the hedge or a bad day, and only if that message
 *                                               was really sent. It leaves an hour after the last one, a step or the hedge when it is done or no longer
 *                                               true, and always at the close. Swiped away, it comes back only with the next message.
 *   2  all day                                  from the open to the close, and half an hour more. Swiped away, it does not come back that day.
 *   0  off
 * There is never more than one. New numbers every five minutes with low priority, at once with high priority when a message was sent. It never makes a sound.
 * Percents, prices, numbers of shares and names only, never an amount of his.
 * Apple's rules (read 30 Dec 2026): at most eight hours, a start needs the words of an alert, a message at most 4 KB, low priority does not count against the limit.
 */
import type { Kind, Phone } from './apns.ts';
import { clock, type Ev, line, marks, type NowPage, type Pack, whole } from './widget.ts';

export type Mode = 0 | 1 | 2;
export const modeOf = (n: Record<string, unknown> | null | undefined): Mode => (n?.live === 0 || n?.live === false ? 0 : n?.live === 2 ? 2 : 1);
/** The messages that bring the line. Not a login, not IBKR, not what comes without a sound, and not shares that were called away in the night. */
export const BRINGS = ['step', 'move', 'near', 'above', 'ends', 'hedge', 'all'];
export type Said = { kind: string; ticker: string | null; title: string; at: number };
/** `ready`: the steps that are ready at this minute, by their name (nothing: not known). `was`: did IBKR show the trade of this one? */
export type Look = { t: number; day: string; min: number; opens: number; closes: number; mode: Mode; page: NowPage; built: string; said: Said[]; ready: Record<string, { t: string; n: string }> | null; was: (id: string) => boolean; hedge: boolean | null; total: number | null };
export type Memory = { day: string; mode: Mode; steps: Record<string, { t: string; n: string }>; done?: { n: string; t: string; at: number }; dev: Record<string, number>; sent: number; key: string; built: string; over?: number };
export type State = { d: Omit<Pack, 'again'> & { again: string }; what?: string; to?: number };
const HOUR = 36e5, FIVE = 3e5, SOON = 15, r1 = (v: number) => Math.round(v * 10) / 10;

export const fresh = (day: string, mode: Mode): Memory => ({ day, mode, steps: {}, dev: {}, sent: 0, key: '', built: '' });
/** What this minute knows that the one before did not: which steps are ready, and whether one of them was done. */
export function learn(x: Look, m: Memory): Memory {
  const k: Memory = m.day === x.day ? { ...m, dev: { ...m.dev } } : fresh(x.day, x.mode);
  if (!x.ready) return k;   // the page did not come: nothing is known, so nothing changes
  for (const [id, s] of Object.entries(k.steps)) if (!x.ready[id] && x.was(id)) k.done = { n: s.n, t: s.t, at: x.t };
  k.steps = x.ready; return k;
}
/** Is there a line at this minute? */
export function wanted(x: Look, m: Memory): boolean {
  if (x.mode === 0 || x.min < x.opens) return false;
  if (x.mode === 2) return x.min < x.closes + 30;
  if (x.min >= x.closes) return false;
  const ready = new Set(Object.values(m.steps).map((s) => s.t)), told = (t: string) => x.said.some((s) => s.kind === 'step' && s.ticker === t);
  if (m.done && x.t - m.done.at < FIVE && told(m.done.t)) return true;
  return x.said.some((s) => (s.kind === 'step' ? !!s.ticker && ready.has(s.ticker) : s.kind === 'hedge' ? x.hedge !== false : x.t - s.at < HOUR));
}
/** What happened last, in the words of Right now. A message that is no moment there (a call, the hedge) speaks for itself. */
function happened(x: Look, window: number): string | null {
  const at = (m: number) => x.t - (x.min - x.opens - m) * 6e4, E = x.page.E.filter((e) => !e.tc && e.m >= 0 && x.min - x.opens - e.m <= window).sort((a, b) => b.m - a.m)[0] as Ev | undefined;
  const s = x.said.filter((o) => o.kind !== 'step' && (x.t - o.at <= window * 6e4 || (x.mode === 1 && o.kind === 'hedge' && x.hedge !== false))).sort((a, b) => b.at - a.at)[0];
  if (s && (!E || s.at > at(E.m) + (s.ticker === E.k ? 15 * 6e4 : 0))) return s.kind === 'all' ? null : `${s.title}.`;
  return E ? `${E.t}.` : null;
}
export function state(x: Look, m: Memory): State {
  const p = x.page, today = p.day === x.day && (p.when === 'open' || p.when === 'quiet' || p.when === 'post'), over = x.min >= x.closes, len = x.closes - x.opens, ended = over && today && p.when === 'post', now = !today ? 0 : ended ? len : Math.min(p.now, len);
  const q = p.step.find((s) => Object.values(m.steps).some((r) => r.t === s.k)), step = q && !over ? { n: q.n, q: Math.round(q.q) } : null;
  const soon = x.mode === 2 && !over ? p.soon.filter((s) => s.c === 'y' && s.m > x.min - x.opens && s.m - (x.min - x.opens) <= SOON).sort((a, b) => a.m - b.m)[0] : undefined, done = m.done && x.t - m.done.at < FIVE ? m.done : null;
  const pct = today ? p.pct : x.total == null ? null : r1(x.total), sum = whole({ pct, made: today ? p.made : null }, false) || 'The market is open.';
  const say = over ? 'The market is closed.' : done ? `The ${done.n} step is done.` : soon ? `${soon.n} in ${soon.m - (x.min - x.opens)} min.` : happened(x, x.mode === 1 ? 60 : 30) ?? (x.mode === 2 && x.min < x.opens + 15 ? 'The market is open.' : sum);
  const d: State['d'] = { mode: ended ? 'done' : 'open', at: x.built, day: x.day, when: clock(ended ? x.closes : x.opens + now), say, pct, len, now, L: today ? line(p.L, p.own, 70) : [], E: today ? marks(p.E) : [], R: over ? [] : p.soon.filter((s) => s.m > now && s.c !== 'i').map((s) => ({ m: s.m, c: s.c })), top: [], next: [], step, again: '' };
  return { d, ...(soon && !done ? { what: soon.n, to: Math.round((x.t - (x.t % 6e4)) / 1000) + (soon.m - (x.min - x.opens)) * 60 } : {}) };
}

export type Line = Phone & { device_label: string | null };
export type Hands = { push: (d: Phone, k: Kind, body: unknown, o?: { until?: number; prio?: 5 | 10 }) => Promise<'ok' | 'gone' | 'no'>; drop: (token: string) => Promise<void>; keep: (m: Memory) => Promise<void> };
export const START = '.live-start', NOW = '.live';
const body = (event: 'start' | 'update' | 'end', s: State, t: number, more: Record<string, unknown> = {}) => ({ aps: { timestamp: Math.floor(t / 1000), event, 'content-state': s, ...more } });

/** One round. The memory is saved before a line is started: a run that breaks starts it once, never twice. */
export async function live(x: Look, was: Memory | null, lines: Line[], h: Hands): Promise<{ line: 'none' | 'start' | 'new' | 'same' | 'end'; m: Memory }> {
  const m = learn(x, was ?? fresh(x.day, x.mode)), on = wanted(x, m), here = [...new Set(lines.map((l) => l.device_label ?? ''))], find = (d: string, k: string) => lines.filter((l) => (l.device_label ?? '') === d && l.bundle_id.endsWith(k));
  if (m.mode !== x.mode) { m.mode = x.mode; for (const d of here) if (!find(d, NOW).length) delete m.dev[d]; }   // he changed the setting: it follows at once
  const over = x.min >= x.closes, s = state(x, m), last = Math.max(0, ...x.said.map((o) => o.at)), key = JSON.stringify([s.what ?? s.d.say, s.d.step, s.d.R.length, x.mode, s.d.mode]);
  const stale = Math.floor((Date.parse(x.built) + 30 * 6e4) / 1000), more = { 'stale-date': Math.max(stale, Math.floor(x.t / 1000) + 60) };
  let did: 'none' | 'start' | 'new' | 'same' | 'end' = 'none';
  // over for today: the last numbers go out once and Apple takes it away itself
  if (m.over) { await h.keep(m); return { line: 'none', m }; }
  const news = last > m.sent || (!!m.done && m.done.at > m.sent) || (over && !m.key.includes('market is closed')), due = news || key !== m.key || (x.built !== m.built && x.t - m.sent >= FIVE - 2e4), bye = over && (s.d.mode === 'done' || x.min >= x.closes + 8);
  let sent = false;
  for (const d of here) {
    const [now] = find(d, NOW), [begin] = find(d, START);
    if (!on || bye) {
      if (now) { const r = await h.push(now, 'liveactivity', body('end', s, x.t, { 'dismissal-date': bye && x.mode === 2 ? Math.floor((x.t + (x.closes + 30 - x.min) * 6e4) / 1000) : Math.floor(x.t / 1000) - 1 }), { prio: 10 }); if (r !== 'no') { await h.drop(now.token); delete m.dev[d]; did = 'end'; } }
      continue;
    }
    if (now) {
      if (!due) { did = 'same'; continue; }
      const r = await h.push(now, 'liveactivity', body('update', s, x.t, more), { prio: news ? 10 : 5, until: x.t + FIVE });
      if (r === 'gone') await h.drop(now.token); else if (r === 'ok') { sent = true; did = 'new'; }   // gone: he swiped it away
      continue;
    }
    // all day: once a day. When something happens: with each message, unless this message already brought one
    if (!begin || over || (x.mode === 2 ? !!m.dev[d] : (m.dev[d] ?? 0) >= Math.max(last, 1))) continue;
    m.dev[d] = x.t; await h.keep(m);
    const r = await h.push(begin, 'liveactivity', body('start', s, x.t, { ...more, 'attributes-type': 'LiveDay', attributes: { day: x.day }, 'input-push-token': 1, alert: { title: s.d.say, body: s.d.pct == null ? 'The day, live' : `You are ${Math.abs(s.d.pct) < 0.05 ? 'flat' : `${s.d.pct > 0 ? 'up' : 'down'} ${Math.abs(s.d.pct).toFixed(1)}%`} today.` } }), { prio: 10, until: x.t + FIVE });
    if (r === 'gone') await h.drop(begin.token); if (r === 'ok') { sent = true; did = 'start'; } else delete m.dev[d];
  }
  if (sent) { m.sent = x.t; m.key = key; m.built = x.built; }
  if (bye) m.over = x.t;
  await h.keep(m); return { line: did, m };
}
