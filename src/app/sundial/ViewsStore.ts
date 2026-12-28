// What he set himself, held in one place so the cards, the list and My views always agree: his view and fair value for a
// company, how much delta each view keeps, his notes, and which number the cards open with. A change shows at once and is
// saved behind it. If the save fails the old value comes back and the page says so. With ?fx nothing leaves this tab.
import { useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { FX } from '../lib/data';
import { get as app, type Acct } from '../lib/state';

/** His view of a company, its lowest and highest fair value, and where those two come from: typed by him, its cash, or its report. */
export interface Mine { v: number | null; lo: number | null; hi: number | null; by?: 'nik' | 'cash' | 'report' | null }
export interface Note { id: string; b: string; t: string; x: string; d?: boolean }
export type Ranges = Record<string, [number, number]>;
interface St { set: Record<string, Mine>; rg: Ranges; first: 'fair' | 'delta'; notes: Note[]; un: { n: Note; w: 'done' | 'removed' } | null; bad: string; edit: boolean; own: string[] }
const VIEW: Record<string, number> = { extremely_bullish: 2, bullish: 1, neutral: 0, bearish: -1, extremely_bearish: -2 }, NAME: Record<string, string> = Object.fromEntries(Object.entries(VIEW).map(([k, v]) => [String(v), k]));
const NONE: Mine = { v: null, lo: null, hi: null };
let s: St = { set: {}, rg: {}, first: 'fair', notes: [], un: null, bad: '', edit: FX, own: FX ? ['S', 'N'] : [] };
const subs = new Set<() => void>(), got = { set: false, rg: false, notes: false }, seeded = new Set<string>();
const put = (p: Partial<St>) => { s = { ...s, ...p }; subs.forEach((f) => f()); };
export const views = () => s;
export const useViews = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, views, views);
export const mine = (set: Record<string, Mine>, t: string) => set[t] ?? NONE;

// ---- saving: one waiting save for each thing, one after the other, and the way back if it fails
interface Job { timer?: ReturnType<typeof setTimeout>; back: () => void; run: () => Promise<boolean> }
const wait = new Map<string, Job>(), jobs = new Map<string, Job[]>(), line = new Map<string, Promise<unknown>>();   // jobs: waiting or on their way, oldest first
let badT: ReturnType<typeof setTimeout>;
function fail(key: string) { put({ bad: key }); clearTimeout(badT); badT = setTimeout(() => put({ bad: '' }), 6000); }
function send(key: string) {
  const w = wait.get(key); if (!w) return; clearTimeout(w.timer); wait.delete(key);
  line.set(key, (line.get(key) ?? Promise.resolve()).then(() => w.run().catch(() => false)).then((ok) => {
    const a = jobs.get(key)!; a.shift(); if (!a.length) jobs.delete(key);
    if (ok) return;
    if (a.length) a[0].back = w.back; else w.back();   // he changed it again meanwhile: only the last one that fails goes back, to what was saved
    fail(key);
  }));
}
function save(key: string, ms: number, back: () => void, run: () => Promise<boolean>) {
  if (FX) return;
  let w = wait.get(key); if (w) { clearTimeout(w.timer); w.run = run; } else { w = { back, run }; wait.set(key, w); jobs.set(key, [...(jobs.get(key) ?? []), w]); }
  if (ms) w.timer = setTimeout(() => send(key), ms); else send(key);
}
const T = (t: string) => supabase.from(t as never) as any;
const done = (r: { data: unknown[] | null; error: unknown }) => !r.error && !!r.data?.length;

/** Companies whose low or high he typed. Picking only a view must not turn the report's number into his. */
const typed = new Set<string>();
export function setView(t: string, p: Partial<Mine>) {
  const had = typed.has(t); if ('lo' in p || 'hi' in p) typed.add(t);
  const was = mine(s.set, t), now: Mine = { ...was, ...p, ...('lo' in p || 'hi' in p ? { by: 'nik' as const } : {}) };
  put({ set: { ...s.set, [t]: now }, bad: s.bad === `view:${t}` ? '' : s.bad });
  save(`view:${t}`, 'v' in p ? 0 : 700, () => { if (!had) typed.delete(t); put({ set: { ...s.set, [t]: was } }); }, async () => {
    const n = mine(s.set, t), wrong = n.lo != null && n.hi != null && n.lo > n.hi;   // low above high waits until he fixes it
    return done(await T('views').upsert({ ticker: t, view: n.v == null ? null : NAME[String(n.v)], ...(wrong || !typed.has(t) ? {} : { fair_low: n.lo, fair_high: n.hi, fair_from: n.lo == null && n.hi == null ? null : 'nik' }) }, { onConflict: 'ticker' }).select('ticker'));
  });
}
export function setRange(v: number, lo: number, hi: number) {
  const k = String(v), was = s.rg[k]; put({ rg: { ...s.rg, [k]: [lo, hi] } });
  save(`range:${k}`, 700, () => put({ rg: { ...s.rg, [k]: was } }), async () => done(await T('view_ranges').update({ keep_low: s.rg[k][0], keep_high: s.rg[k][1] }).eq('view', NAME[k]).select('view')));
}
export function setFirst(first: 'fair' | 'delta') {
  const was = s.first; if (was === first) return; put({ first });
  save('first', 0, () => put({ first: was }), async () => { const uid = app().uid; return !!uid && done(await T('user_settings').upsert({ user_id: uid, cards_show: s.first, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }).select('user_id')); });
}
export function addNote(b: string, t: string, x: string) {
  const id = crypto.randomUUID(), n: Note = { id, b, t, x }; put({ notes: [...s.notes, n] });
  save(`note:${id}`, 0, () => put({ notes: s.notes.filter((y) => y.id !== id) }), async () => done(await T('notes').insert({ id, book_id: b, ticker: t, text: s.notes.find((y) => y.id === id)?.x ?? x }).select('id')));
}
export function editNote(id: string, x: string) {
  const was = s.notes.find((y) => y.id === id); if (!was) return;
  const to = (v: string) => put({ notes: s.notes.map((y) => (y.id === id ? { ...y, x: v } : y)) }); to(x);
  save(`note:${id}`, 600, () => to(was.x), async () => done(await T('notes').update({ text: s.notes.find((y) => y.id === id)?.x ?? x }).eq('id', id).select('id')));
}
let unT: ReturnType<typeof setTimeout>;
/** Done: ticked for a moment, then it leaves. Done and removed can both be taken back for eight seconds. */
export function endNote(id: string, w: 'done' | 'removed') {
  const n = s.notes.find((y) => y.id === id); if (!n || n.d) return; const col = w === 'done' ? 'done_at' : 'removed_at';
  if (wait.has(`note:${id}`)) send(`note:${id}`);
  put({ notes: s.notes.map((y) => (y.id === id ? { ...y, d: w === 'done' } : y)) });
  const go = setTimeout(() => { put({ notes: s.notes.filter((y) => y.id !== id), un: { n, w } }); clearTimeout(unT); unT = setTimeout(() => put({ un: null }), 8000); }, w === 'done' ? 900 : 0);
  save(`note:${id}`, 0, () => { clearTimeout(go); put({ notes: s.notes.some((y) => y.id === id) ? s.notes.map((y) => (y.id === id ? n : y)) : [...s.notes, n], un: s.un?.n.id === id ? null : s.un }); }, async () => done(await T('notes').update({ [col]: new Date().toISOString() }).eq('id', id).select('id')));
}
export function undoNote() {
  const u = s.un; if (!u) return; put({ notes: [...s.notes, u.n], un: null });
  save(`note:${u.n.id}`, 0, () => put({ notes: s.notes.filter((y) => y.id !== u.n.id) }), async () => done(await T('notes').update({ done_at: null, removed_at: null }).eq('id', u.n.id).select('id')));
}

// ---- opening: the page's package first, then the tables themselves, so a change made a second ago on the phone is here
export function seed(acct: Acct, d: { views: Record<string, Mine>; rg: Ranges; notes: Note[] }) {
  if (FX && seeded.has(acct)) return; seeded.add(acct);
  const p: Partial<St> = {};
  if (!got.set) p.set = { ...d.views, ...s.set }; if (!got.rg) p.rg = { ...d.rg, ...s.rg };
  if (!got.notes) p.notes = [...s.notes, ...d.notes.filter((n) => !s.notes.some((y) => y.id === n.id))];
  if (Object.keys(p).length) put(p);
}
export async function pull() {
  const uid = app().uid; if (FX || !uid || jobs.size) return;
  try {
    const [v, r, n, u, m] = await Promise.all([T('views').select('ticker,view,fair_low,fair_high,fair_from'), T('view_ranges').select('view,keep_low,keep_high'), T('notes').select('id,book_id,ticker,text').is('done_at', null).is('removed_at', null).order('created_at').limit(500), T('user_settings').select('cards_show').eq('user_id', uid).maybeSingle(), T('book_members').select('book_id,role').eq('user_id', uid)]);
    if (jobs.size) return;   // he changed something while this was on its way
    const p: Partial<St> = {}, x = (q: unknown) => (q == null ? null : Number(q));
    if (v.data) { got.set = true; p.set = Object.fromEntries(v.data.map((y: any) => [y.ticker, { v: y.view == null ? null : VIEW[y.view], lo: x(y.fair_low), hi: x(y.fair_high), by: y.fair_from ?? null }])); }
    if (r.data?.length) { got.rg = true; p.rg = Object.fromEntries(r.data.map((y: any) => [String(VIEW[y.view]), [Number(y.keep_low), Number(y.keep_high)]])); }
    if (n.data) { got.notes = true; p.notes = n.data.map((y: any) => ({ id: y.id, b: y.book_id, t: y.ticker, x: y.text })); }
    if (u.data) p.first = u.data.cards_show === 'delta' ? 'delta' : 'fair';
    if (m.data) { p.own = m.data.filter((y: any) => y.role === 'owner').map((y: any) => y.book_id); p.edit = p.own!.includes('S'); }
    put(p);
  } catch { /* offline: what is on screen stays */ }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) [...wait.keys()].forEach(send); else if (seeded.size) void pull(); });
