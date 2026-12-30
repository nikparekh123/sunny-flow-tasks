/**
 * How a message reaches him: on one device, never on two, and it leaves by itself (the design's rules, 30 Dec 2026).
 *   the Mac   when somebody used it in the last two minutes, it is not locked and Sunny for Mac runs
 *   the web   when its page was used in the last two minutes, and not for what comes without a sound
 *   the phone in every other case
 * A Mac or a browser gets the message by fetching it, and says so ("take"). When nobody took it within a minute the phone gets it, so none is lost.
 * What is no longer true is taken back. Nothing here decides what is worth a message, that is rules.ts.
 */
import type { Kind as How, Phone } from './apns.ts';

export type Note = { id: string; user_id: string; kind: string; ticker: string | null; title: string; body: string | null; opens: string | null; once_key: string; created_at: string; hold_until: string | null; sent_at: string | null; read_at: string | null; gone_at: string | null; device: string | null };
export type Dev = Phone & { user_id: string; last_seen_at: string };
export type Tools = {
  /** changes the rows that still fit the filter and gives them back, in one step: two that try at once never both get one */
  change: (filter: string, body: Record<string, unknown>) => Promise<Note[]>;
  add: (rows: Record<string, unknown>[]) => Promise<Note[]>;
  drop: (token: string) => Promise<void>;
  push: (d: Phone, k: How, body: unknown, o?: { collapse?: string; until?: number; prio?: 5 | 10 }) => Promise<'ok' | 'gone' | 'no'>;
};
export const MAC = 'com.sunnyfi.mac', WEB = 'web', PHONES = ['com.sunnyfi.next'], USED = 125e3, WAIT = 45e3, TRY = 12 * 6e4;
/** What comes without a sound. */
export const QUIET = new Set(['morning', 'evening', 'weekend']);
/** The switch of each kind: "Big moves" is two of them, "Calls sold" four, "IBKR stops updating" two. */
export const SWITCH: Record<string, string> = { step: 'step', move: 'move', all: 'move', hedge: 'hedge', near: 'calls', above: 'calls', ends: 'calls', gone: 'calls', ibkr: 'ibkr', feed: 'ibkr', morning: 'am', evening: 'pm', weekend: 'wk' };
export const switches = (n: Record<string, unknown> | null | undefined) => Object.fromEntries([...new Set(Object.values(SWITCH))].map((k) => [k, n?.[k] !== 0 && n?.[k] !== false]));

export function where(kind: string, devs: Dev[], now: number): 'mac' | 'web' | 'phone' {
  const used = (b: string) => devs.some((d) => d.bundle_id === b && now - Date.parse(d.last_seen_at) < USED && Date.parse(d.last_seen_at) - now < 6e4);
  return kind === 'web' || kind === 'weekend' ? 'phone' : used(MAC) ? 'mac' : used(WEB) && !QUIET.has(kind) ? 'web' : 'phone';
}
/** What Apple gets. The words are the row's own, so every device says the same. 'content-available' wakes the app for a moment, so its widgets take new numbers too. */
export const payload = (n: Pick<Note, 'id' | 'kind' | 'title' | 'body' | 'opens'>) => ({ aps: { alert: { title: n.title, ...(n.body ? { body: n.body } : {}) }, 'interruption-level': n.kind === 'web' ? 'time-sensitive' : QUIET.has(n.kind) ? 'passive' : 'active', ...(QUIET.has(n.kind) ? {} : { sound: 'default' }), 'content-available': 1 }, id: n.id, kind: n.kind, opens: n.opens ?? '/now' });

/** To his phones. True when Apple took it for at least one. */
async function ring(n: Note, devs: Dev[], t: Tools, until: number): Promise<boolean> {
  const L = devs.filter((d) => d.user_id === n.user_id && PHONES.includes(d.bundle_id)), A = await Promise.all(L.map((d) => t.push(d, 'alert', payload(n), { collapse: n.kind === 'web' ? 'web' : n.id, until })));
  await Promise.all(L.map((d, i) => (A[i] === 'gone' ? t.drop(d.token) : null)));
  return A.includes('ok');
}
const iso = (t: number) => new Date(t).toISOString();

/** One round: what is new goes out, what nobody took goes to the phone, reminders come back, and what is no longer true leaves. */
export async function carry(rows: Note[], devs: Dev[], now: number, s: { true: (n: Note) => boolean | null }, t: Tools): Promise<{ sent: number; moved: number; back: number; again: number }> {
  const r = { sent: 0, moved: 0, back: 0, again: 0 }, out: Note[] = [], over = new Set<string>();
  for (const n of rows) if (!n.gone_at && s.true(n) === false) {
    over.add(n.id); const [g] = await t.change(`id=eq.${n.id}&gone_at=is.null`, { gone_at: iso(now), hold_until: null }); if (!g) continue; r.back++;
    // on a phone it can only be taken away by the app itself, which Apple wakes for it when it can
    if (g.sent_at && g.device === 'phone' && !g.read_at) await Promise.all(devs.filter((d) => d.user_id === n.user_id && PHONES.includes(d.bundle_id)).map((d) => t.push(d, 'background', { aps: { 'content-available': 1 }, gone: [n.id] })));
  }
  // opened on one phone: it goes away on his others
  for (const n of rows) if (!over.has(n.id) && !n.gone_at && n.read_at && n.sent_at && n.device === 'phone') { over.add(n.id); const L = devs.filter((d) => d.user_id === n.user_id && PHONES.includes(d.bundle_id)); if (L.length > 1 && (await t.change(`id=eq.${n.id}&gone_at=is.null`, { gone_at: iso(now) })).length) await Promise.all(L.map((d) => t.push(d, 'background', { aps: { 'content-available': 1 }, gone: [n.id] }))); }
  for (const n of rows) if (!over.has(n.id) && n.hold_until && Date.parse(n.hold_until) <= now) {
    const [w] = await t.change(`id=eq.${n.id}&hold_until=not.is.null`, { hold_until: null }); if (!w) continue;
    const mine = devs.filter((d) => d.user_id === n.user_id), [a] = await t.add([{ user_id: n.user_id, book_id: 'T', kind: n.kind, ticker: n.ticker, title: n.title, body: n.body, opens: n.opens, once_key: `${n.once_key}|again`, device: where(n.kind, mine, now) }]);
    if (a) { r.again++; if (a.device === 'phone') out.push(a); }
  }
  for (const n of rows) if (!over.has(n.id) && !n.sent_at && !n.gone_at) {
    const age = now - Date.parse(n.created_at); if (age > TRY) continue;
    if (n.device === 'phone') out.push(n);
    else if (age > WAIT) { const [w] = await t.change(`id=eq.${n.id}&sent_at=is.null&device=neq.phone`, { device: 'phone' }); if (w) { r.moved++; out.push(w); } }
  }
  for (const n of out) if (await ring(n, devs, t, now + 6 * 36e5)) { await t.change(`id=eq.${n.id}`, { sent_at: iso(now) }); r.sent++; }
  return r;
}
