/* eslint-disable @typescript-eslint/no-explicit-any */
// Every number on the Sunny web comes from the same places the phone reads (README "Data the pages need": reuse,
// do not re-derive):
//   book_members        the logins' books (RLS: own rows)               HomeStore.bookID
//   home_snapshot       one Home per book, rebuilt every 15 to 30 s     HomeStore.source
//   home_todo           what to trade, owners only, laid back over it    HomeStore.layOver
//   home_brief_log      each moment's last brief, for the moment tabs   (web, 9 Nov 2026)
//   sunny-positions     one name's grid of P&L by price and date        PositionsLive
//   sunny-chart         one name's price history and layers             TickerChartLive
// Every reader filters by book: S is Nik's book, N his cousin's.
//
// DEV ONLY: `?fx` reads saved replies from /__fx/ (vite.config.ts serves SUNNY_FX_DIR there in dev, never in a
// build), so pages can be checked on real numbers without signing in, as the phone's -fixture does.
import { useCallback, useEffect, useRef } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { liveHours, regularHours } from './clock';

/** S Sunny, N Nicolay, T Together (every account added up, 24 Nov 2026). */
export type BookId = 'S' | 'N' | 'T';
export type J = any;
export interface HomeRow { payload: J; built_at: string; book_id: BookId }
export interface Member { book_id: BookId; role: 'owner' | 'viewer' | string }

/* ── Fixture mode (dev only) ─────────────────────────────────────────────── */
const fxFlag = () => {
  if (!import.meta.env.DEV || typeof window === 'undefined') return false;
  const q = new URLSearchParams(window.location.search);
  try {
    if (q.has('fx')) sessionStorage.setItem('sw-fx', '1');
    if (q.get('fxm')) sessionStorage.setItem('sw-fxm', q.get('fxm')!);
    return sessionStorage.getItem('sw-fx') === '1';
  } catch { return q.has('fx'); }
};
export const FX = import.meta.env.DEV ? fxFlag() : false;
const fxMoment = () => { try { return sessionStorage.getItem('sw-fxm') ?? ''; } catch { return ''; } };
const fx = async (path: string) => {
  const r = await fetch('/__fx/' + path);
  if (!r.ok) throw new Error(`fixture ${path} ${r.status}`);
  return r.json();
};

/* ── The owners' part laid back over the snapshot (sunny-home forOwners; HomeStore.layOver) ── */
const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
function lay(a: any, b: any): any {
  if (!isObj(a) || !isObj(b)) return b;
  const x: Record<string, any> = { ...a };
  for (const [k, v] of Object.entries(b)) x[k] = k in x ? lay(x[k], v) : v;
  return x;
}
export function layOver(row: HomeRow, todo: { book_id: string; payload: J }[] | null): HomeRow {
  const o = todo?.find((r) => r.book_id === row.book_id)?.payload;
  if (!o) return row;
  let p = row.payload;
  if (o.top) p = lay(p, o.top);
  if (o.names && p?.writes?.names) {
    p = { ...p, writes: { ...p.writes, names: p.writes.names.map((n: J) => (o.names[n.ticker] ? lay(n, o.names[n.ticker]) : n)) } };
  }
  return { ...row, payload: p };
}

/* ── Books ───────────────────────────────────────────────────────────────── */
/** The login's books, owners first then by id; S opens first when held (HomeStore.bookID). */
export function useBooks() {
  return useQuery({
    queryKey: ['sw', 'books'],
    staleTime: 180_000,
    refetchInterval: 180_000,
    queryFn: async (): Promise<Member[]> => {
      if (FX) return [{ book_id: 'S', role: 'owner' }, { book_id: 'N', role: 'owner' }, { book_id: 'T', role: 'owner' }];
      const { data, error } = await supabase.from('book_members' as never).select('book_id,role');
      if (error) throw error;
      const ms = (data ?? []) as unknown as Member[];
      return ms.sort((a, b) => (a.role === 'owner' ? 0 : 1) - (b.role === 'owner' ? 0 : 1) || a.book_id.localeCompare(b.book_id));
    },
  });
}

/* ── Home ────────────────────────────────────────────────────────────────── */
/** How often to read Home again: the server rebuilds every 15 s in the session, every 30 s from 4:00 to 20:00,
    and every 10 minutes otherwise. */
const homeEvery = () => (regularHours() ? 15_000 : liveHours() ? 30_000 : 300_000);

export function useHome(book: BookId | null | undefined) {
  return useQuery({
    queryKey: ['sw', 'home', book],
    enabled: !!book,
    staleTime: 10_000,
    refetchInterval: homeEvery,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<HomeRow> => {
      if (FX) {
        const row: HomeRow = await fx(`home-${book}.json`);
        let out = row;
        if (book === 'S') { try { out = layOver(row, [{ book_id: 'S', ...(await fx('todo-S.json')) }]); } catch { /* none */ } }
        const m = fxMoment();
        if (m) {
          try {
            const pin = await fx(`pinned/${book}-${m}.json`);
            out = { ...out, payload: { ...out.payload, brief: pin.brief ?? out.payload.brief, overview: pin.overview ?? out.payload.overview } };
          } catch { /* keep the saved moment */ }
        }
        return out;
      }
      const [snap, todo] = await Promise.all([
        supabase.from('home_snapshot' as never).select('payload,built_at,book_id').eq('book_id', book).single(),
        supabase.from('home_todo' as never).select('book_id,payload').eq('book_id', book),
      ]);
      if (snap.error) throw snap.error;
      return layOver(snap.data as unknown as HomeRow, (todo.data ?? null) as any);
    },
  });
}

/* ── The moment tabs' briefs ─────────────────────────────────────────────── */
export type Tab = 'pre' | 'open' | 'post' | 'weekend';
export const TAB_OF: Record<string, Tab> = { futures: 'pre', pre: 'pre', bell: 'open', open: 'open', last20: 'open', last5: 'open', post: 'post', weekend: 'weekend' };
export interface BriefLogRow { tab: Tab; audience: 'all' | 'owners'; moment: string; built_for: string; doc: J; built_at: string }

/** The last brief of each tab for this book: the owners' copy when this login owns the book, else the open one. */
export function useBriefLog(book: BookId | null | undefined) {
  return useQuery({
    queryKey: ['sw', 'brieflog', book],
    enabled: !!book,
    staleTime: 60_000,
    refetchInterval: 300_000,
    queryFn: async (): Promise<Partial<Record<Tab, BriefLogRow>>> => {
      let rows: BriefLogRow[] = [];
      if (FX) {
        const tabs: [Tab, string][] = [['pre', 'pre'], ['open', 'open'], ['post', 'post'], ['weekend', 'weekend']];
        for (const [tab, m] of tabs) {
          try { const pin = await fx(`pinned/${book}-${m}.json`); rows.push({ tab, audience: 'owners', moment: m, built_for: pin.brief?.doc?.built_for, doc: pin.brief?.doc, built_at: pin.built_at }); } catch { /* missing */ }
        }
      } else {
        const { data, error } = await supabase.from('home_brief_log' as never).select('tab,audience,moment,built_for,doc,built_at').eq('book_id', book);
        if (error) throw error;
        rows = (data ?? []) as unknown as BriefLogRow[];
      }
      const out: Partial<Record<Tab, BriefLogRow>> = {};
      for (const r of rows) if (r.doc && (!out[r.tab] || r.audience === 'owners')) out[r.tab] = r;
      return out;
    },
  });
}

/* ── Edge functions (the user's token; RLS and each function check the book) ── */
async function callFn(name: string, body: Record<string, unknown>): Promise<J> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('signed out');
  const r = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${name} ${r.status}`);
  return r.json();
}

/** The board's account: S is Sunny (a), N Nicolay (b), T Together (ab). */
export const boardAccount = (book: BookId | null | undefined) => (book === 'S' ? 'a' : book === 'N' ? 'b' : 'ab');
/** The Dec 7 board (handoff 2026-12-07 §2, sundial mode 'board2'): one reply per account with the name cards, To buy,
    To sell (every date of the window), To close, Working, Banked and each ticker's controls. Every 10 s while the
    market is open and the page is on screen (react-query stops in a hidden tab), every minute otherwise (§2.8). */
export const BOARD2_EVERY = (open: boolean) => (open ? 10_000 : 60_000);
export function useBoard2(book: BookId | null | undefined) {
  const account = boardAccount(book);
  return useQuery({
    queryKey: ['sw', 'board2', account],
    enabled: !!book,
    staleTime: 5_000,
    gcTime: 30 * 60_000,
    refetchInterval: (q) => BOARD2_EVERY(!!(q.state.data as J)?.open),
    placeholderData: (prev) => prev,
    queryFn: () => (FX ? fx(`board/board2-${account}.json`) : callFn('sundial', { mode: 'board2', account })),
  });
}
/** Sundial as the collar page (handoff 2026-12-16, sundial mode 'collar'): the book, its four numbers against yesterday,
    Today's moves, Allocation and the book metrics, for one account. Every 15 s while the market is open and the page is
    on screen, every minute otherwise. Info only: nothing on it places or sizes a trade. */
// 18 Dec (Nik: "the Sundial page is very very slow"): the server takes about a second, so the page opens on the last reply
// kept in this browser (per book and account, so another login never sees it; cleared on sign-out) and refreshes at once.
// 21 Dec (Nik: "Sundial is very slow ... takes too long to load"): the book is part of the query's key. Before the login's
// books came in, the query for 'ab' was made with no book and so with no kept reply, and Together (the default) then waited
// for the server on every open. Forecast keeps its last reply the same way.
const savedKey = (kind: string, book: string, account: string) => `sunny.${kind}.${book}.${account}`;
function savedReply(kind: string, book: BookId | null | undefined, account: string): { at: number; body: J } | undefined {
  if (FX || !book) return undefined;
  try { const s = localStorage.getItem(savedKey(kind, book, account)); return s ? JSON.parse(s) : undefined; } catch { return undefined; }
}
function keepReply(kind: string, book: BookId | null | undefined, account: string, body: J) {
  if (FX || !book || !body || (body as J).error) return;
  try { localStorage.setItem(savedKey(kind, book, account), JSON.stringify({ at: Date.now(), body })); } catch { /* full or private */ }
}
export function clearCollarSaved() {
  try { for (const k of Object.keys(localStorage)) if (k.startsWith('sunny.collar.') || k.startsWith('sunny.forecast.')) localStorage.removeItem(k); } catch { /* private mode */ }
}

export function useCollar(book: BookId | null | undefined) {
  const account = boardAccount(book);
  return useQuery({
    initialData: () => savedReply('collar', book, account)?.body,
    initialDataUpdatedAt: () => savedReply('collar', book, account)?.at,
    queryKey: ['sw', 'collar', account, book ?? null],
    enabled: !!book,
    staleTime: 5_000,
    gcTime: 30 * 60_000,
    refetchInterval: (q) => ((q.state.data as J)?.state === 'open' ? 15_000 : 60_000),
    // Nik, 18 Dec: "it should update automatically". The app-wide default stops polling while the tab is hidden (Chrome on
    // a Mac counts a fully covered window as hidden) and skips the fetch on coming back, so the page sat on old numbers
    // until a reload. Keep polling in the background (Chrome slows it to about once a minute there) and fetch on return.
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
    placeholderData: (prev) => prev,
    queryFn: async () => {
      if (FX) return fx(`collar/collar-${account}.json`);
      const body = await callFn('sundial', { mode: 'collar', account });
      keepReply('collar', book, account, body);
      return body;
    },
  });
}
/** Forecast (handoff 2026-12-20, sundial mode 'forecast'): the hedge rule and the short from IBKR, the book as What if
    needs it, Past periods and the Planner's inputs. The What if sums run on the page (sundial/forecastModel.ts). Every
    minute while the market is open, every 5 minutes otherwise. Info only. Opens on the last reply kept (see useCollar). */
export function useForecast(book: BookId | null | undefined) {
  const account = boardAccount(book);
  return useQuery({
    initialData: () => savedReply('forecast', book, account)?.body,
    initialDataUpdatedAt: () => savedReply('forecast', book, account)?.at,
    queryKey: ['sw', 'forecast', account, book ?? null],
    enabled: !!book,
    staleTime: 30_000,
    gcTime: 30 * 60_000,
    refetchInterval: (q) => ((q.state.data as J)?.state === 'open' ? 60_000 : 5 * 60_000),
    placeholderData: (prev) => prev,
    queryFn: async () => {
      if (FX) return fx(`forecast/forecast-${account}.json`);
      const body = await callFn('sundial', { mode: 'forecast', account });
      keepReply('forecast', book, account, body);
      return body;
    },
  });
}
/** The Planner: matches for what is typed (US stocks and ETFs, with the last close), and one name's year of returns,
    price and Dec 2027 put. Nothing planned is saved. */
export async function planFind(q: string): Promise<J> {
  if (FX) { try { return await fx(`forecast/find-${q.trim().toLowerCase()}.json`); } catch { return { q, matches: [] }; } }
  return callFn('sundial', { mode: 'plan_find', q });
}
export async function planOne(t: string, name?: string | null): Promise<J> {
  if (FX) { try { return await fx(`forecast/plan-${t.toUpperCase()}.json`); } catch { return { t, err: 'not found' }; } }
  return callFn('sundial', { mode: 'plan', t, name: name ?? null });
}
/** A name's lean (Nik, 21 Dec 2026): less, normal or more bullish, the top of its delta range. Nik's logins only (the
    server checks). The page reads the collar again after it, so the range moves at once. */
export async function leanSave(t: string, lean: 'less' | 'normal' | 'more'): Promise<J> {
  if (FX) { await new Promise((r) => setTimeout(r, 300)); return { t, lean, saved: 1 }; }
  return callFn('sundial', { mode: 'lean_save', t, lean });
}
/** A ticker's Size and Expiries (handoff 2026-12-07 §3): saved on the server at once (Nik's logins only, the server
    checks), which answers with the board already re-sized for this account. */
export async function settingsSave(t: string, size: string, expiries: number, account: string): Promise<J> {
  if (!FX) return callFn('sundial', { mode: 'settings_save', t, size, expiries, account });
  await new Promise((r) => setTimeout(r, 600));
  const board = await fx(`board/board2-${account}.json`);
  return { saved: 1, board: { ...board, controls: board.controls.map((c: J) => (c.k === t ? { ...c, size, expiries, at: new Date().toISOString() } : c)) } };
}

/** Placed, Undo, Keep waiting, Not placed on a To do row (handoff 2026-12-09 §3.5): saved on the server so the phone
    and the web agree; the reply carries the board already rebuilt for this account. */
export async function placedSave(key: string, act: 'place' | 'undo' | 'keep' | 'notplaced', account: string, snap?: J): Promise<J> {
  if (!FX) return callFn('sundial', { mode: 'placed', key, act, account, snap });
  await new Promise((r) => setTimeout(r, 400));
  return { board: await fx(`board/board2-${account}.json`) };
}

/** Research (handoff 2026-11-29-research §4): one idea's document from sunny-research, every figure the server's
    display string. The document is rebuilt every 15 minutes; the price on it is live, so it is read again every 15 s
    while the market is open and every 5 minutes otherwise. SpaceX is the only idea for now (Nik, 30 Nov). */
export function useResearch(idea = 'spacex') {
  return useQuery({
    queryKey: ['sw', 'research', idea],
    staleTime: 10_000,
    gcTime: 30 * 60_000,
    refetchInterval: () => (regularHours() ? 15_000 : 5 * 60_000),
    placeholderData: (prev) => prev,
    queryFn: () => (FX ? fx(`research/${idea}.json`) : callFn('sunny-research', { idea })),
  });
}

/** The ideas list (Research opens on it, handoff 2026-11-29-research §1): one card per idea, tripped first. Also feeds
    the ideas strip on every Research page. */
export function useResearchIdeas() {
  return useQuery({
    queryKey: ['sw', 'research', 'ideas'],
    staleTime: 10_000,
    gcTime: 30 * 60_000,
    refetchInterval: () => (regularHours() ? 15_000 : 5 * 60_000),
    placeholderData: (prev) => prev,
    queryFn: () => (FX ? fx('research/ideas.json') : callFn('sunny-research', { ideas: true })),
  });
}

/** One name's Positions grid: P&L and delta by price and date (wide: out to ±50% for the zoom). */
const positionsKey = (book: BookId | null | undefined, t: string | null | undefined) => ['sw', 'positions', book, t];
const fetchPositions = (book: BookId, t: string) => (FX ? fx(`grids/${book}-${t}.json`) : callFn('sunny-positions', { book, t, wide: true }));

/** The name on screen. A name already read (or read ahead, below) shows at once from what is kept and refreshes
    behind it. ⚠ SPEED 3 (18 Nov 2026): the grid (about 190 KB) is no longer asked again on every Home build (15 s):
    only when the name's legs change (a trade picked up, a leg ended), its price has moved 0.25% from the grid's, or a
    minute has passed. `basis` is Home's build, the name's price now and its legs. As PositionsLive on the phone. */
export const GRID_MOVE = 0.0025, GRID_EVERY = 60_000;
export function usePositions(book: BookId | null | undefined, t: string | null | undefined, basis?: { built?: string; S?: number; legs?: string }) {
  const q = useQuery({
    queryKey: positionsKey(book, t),
    enabled: !!book && !!t,
    staleTime: 15_000,
    gcTime: 30 * 60_000,
    queryFn: () => fetchPositions(book!, t!),
  });
  const built = basis?.built, seen = useRef<string | undefined>(built);
  useEffect(() => {
    if (!built || seen.current === built) return;
    seen.current = built;
    if (!book || !t || q.isFetching) return;
    const g = q.data as { S0?: number; legs?: { k: string; q: number }[] } | undefined;
    const gLegs = (g?.legs ?? []).map((l) => `${l.k}:${l.q}`).sort().join(',');
    const S = basis?.S ?? 0, S0 = Number(g?.S0 ?? 0);
    const moved = !(S0 > 0 && S > 0) || Math.abs(S / S0 - 1) >= GRID_MOVE;
    const legsChanged = basis?.legs != null && basis.legs !== gLegs;
    const old = Date.now() - q.dataUpdatedAt >= GRID_EVERY;
    if (!g || moved || legsChanged || old) void q.refetch();
  }, [built]); // eslint-disable-line react-hooks/exhaustive-deps
  return q;
}

/* ── Reading ahead (Nik, 9 Nov 2026: switching must be smooth, "do a lazy load") ── */
interface Ahead { key: unknown[]; fn: () => Promise<J>; stale: number }
const idle = (f: () => void) => {
  const w = window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(f, { timeout: 1500 }); else setTimeout(f, 300);
};

/** Reads `jobs` ahead one at a time, each when the page is idle, starting `delay` ms after the page is up, so a click
    shows the next page at once from what is kept. Anything already kept is skipped; nothing is read while the tab is
    hidden. `id` names the list, so a new list starts again and the old one stops. */
function useReadAhead(id: string, jobs: Ahead[], start: boolean, delay: number) {
  const qc = useQueryClient();
  const list = useRef(jobs);
  list.current = jobs;
  useEffect(() => {
    if (!start || !id) return;
    let live = true;
    const next = (i: number) => {
      const js = list.current;
      if (!live || i >= js.length) return;
      const j = js[i];
      if (document.hidden || qc.getQueryData(j.key)) { idle(() => next(i + 1)); return; }
      qc.prefetchQuery({ queryKey: j.key, queryFn: j.fn, staleTime: j.stale, gcTime: 30 * 60_000 }).finally(() => idle(() => next(i + 1)));
    };
    const tm = setTimeout(() => idle(() => next(0)), delay);
    return () => { live = false; clearTimeout(tm); };
  }, [id, start, delay]); // eslint-disable-line react-hooks/exhaustive-deps
}

const gridJob = (book: BookId, t: string): Ahead => ({ key: positionsKey(book, t), fn: () => fetchPositions(book, t), stale: 15_000 });

/** Positions: every other name's grid, nearest in the strip first, so a click on the strip shows the next name at once. */
export function usePrefetchPositions(book: BookId | null | undefined, names: string[], start: boolean) {
  const jobs = book ? names.map((t) => gridJob(book, t)) : [];
  useReadAhead(book ? book + ':' + names.join(',') : '', jobs, start, 600);
}

/** Home: what its clicks open, read once Home has drawn. The rail's names on Positions (the grid of each, in the
    rail's order), then the ticker page of each name held. */
export function usePrefetchFromHome(book: BookId | null | undefined, names: string[], start: boolean) {
  const jobs = book ? [...names.map((t) => gridJob(book, t)), ...names.map((t) => tickerJob(t, book))] : [];
  useReadAhead(book ? book + ':' + names.join(',') : '', jobs, start, 1500);
}

/** One ticker page read ahead on a hover or a keyboard focus (the watchlist and sector maps, too many to read all). */
export function usePrefetchTicker(book: BookId | null | undefined) {
  const qc = useQueryClient();
  return (t: string) => {
    if (!t || !book) return;
    const j = tickerJob(t, book);
    if (!qc.getQueryData(j.key)) void qc.prefetchQuery({ queryKey: j.key, queryFn: j.fn, staleTime: j.stale });
  };
}

/** One name's SD calculator (sunny-sd, handoff 2026-11-11): the expiries, the rows at 0 to 2 SD, the suggestion and
    the signals. Asked for only while the SD layer is on (`t` null otherwise); read again every 60 s while the market
    is open (the reply's `open`). The last name's reply stays on screen while the next one comes. */
const sdKey = (book: BookId | null | undefined, t: string | null | undefined) => ['sw', 'sd', book, t];
const fetchSd = (book: BookId, t: string) => (FX ? fx(`sd/${book}-${t}.json`) : callFn('sunny-sd', { book, t }));
export function useSd(book: BookId | null | undefined, t: string | null | undefined) {
  return useQuery({
    queryKey: sdKey(book, t),
    enabled: !!book && !!t,
    staleTime: 60_000,
    gcTime: 30 * 60_000,
    refetchInterval: (q) => ((q.state.data as J)?.open ? 60_000 : false),
    placeholderData: (prev) => prev,
    queryFn: () => fetchSd(book!, t!),
  });
}

/** One more expiry worked out (sunny-sd { ex }, 6 Dec 2026: Nik wants every listed expiry, not only the first six).
    Asked for only when a chip past the six is picked (`ex` null otherwise); read again every 60 s while the market is
    open, like useSd. Its exps holds that one expiry; the rest of the reply matches useSd's. */
export function useSdEx(book: BookId | null | undefined, t: string | null | undefined, ex: string | null | undefined) {
  return useQuery({
    queryKey: ['sw', 'sdx', book, t, ex],
    enabled: !!book && !!t && !!ex,
    staleTime: 60_000,
    gcTime: 30 * 60_000,
    retry: 1,
    refetchInterval: (q) => ((q.state.data as J)?.open ? 60_000 : false),
    queryFn: () => (FX ? fx(`sd/${book}-${t}-${ex}.json`) : callFn('sunny-sd', { book, t, ex })),
  });
}

/** One expiry's listed strikes (sunny-sd { ks }, 20 Nov 2026), for an expiry the name's sunny-sd reply does not carry
    (a LEAP, the monthly): Try a trade offers only strikes the chain lists. */
export function useStrikes(book: BookId | null | undefined, t: string | null | undefined, ex: string | null | undefined, on: boolean) {
  return useQuery({
    queryKey: ['sw', 'ks', t, ex],
    enabled: on && !!book && !!t && !!ex && !FX,
    staleTime: 6 * 3600_000,
    gcTime: 6 * 3600_000,
    retry: 1,
    queryFn: () => callFn('sunny-sd', { book, t, ks: ex }) as Promise<{ ok: boolean; ks: number[] }>,
  });
}

/** Several names' sunny-sd replies at once (Positions' Sold in SD reads each sold leg's SD when sold from them), only
    while `on`; the same cache as useSd, so the name on screen is never asked twice. No refresh on a timer. */
export function useSdMany(book: BookId | null | undefined, ts: string[], on: boolean): Map<string, J> {
  const key = ts.join(',');
  // A stable combine: react-query reruns it only when a reply changes, so the page's sums only rerun then.
  const combine = useCallback((rs: { data?: J }[]) => {
    const out = new Map<string, J>();
    key.split(',').forEach((t, i) => { if (t && rs[i]?.data) out.set(t, rs[i].data); });
    return out;
  }, [key]);
  return useQueries({
    queries: ts.map((t) => ({ queryKey: sdKey(book, t), enabled: on && !!book, staleTime: 5 * 60_000, gcTime: 30 * 60_000, retry: 0, queryFn: () => fetchSd(book!, t) })),
    combine,
  });
}

/** One name's price history with its layers (positions, walls, technicals, targets). */
const tickerKey = (t: string | null | undefined, book?: BookId | null) => ['sw', 'ticker', t, book ?? ''];
const fetchTicker = (t: string, book?: BookId | null) => (FX ? fx(`charts/${book ?? 'S'}-${t}.json`) : callFn('sunny-chart', book ? { t, book } : { t }));
const tickerJob = (t: string, book: BookId): Ahead => ({ key: tickerKey(t, book), fn: () => fetchTicker(t, book), stale: 60_000 });

export function useTicker(t: string | null | undefined, book?: BookId | null) {
  return useQuery({
    queryKey: tickerKey(t, book),
    enabled: !!t,
    staleTime: 60_000,
    gcTime: 30 * 60_000,
    queryFn: () => fetchTicker(t!, book),
  });
}
