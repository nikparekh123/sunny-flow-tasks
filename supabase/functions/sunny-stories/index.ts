/**
 * sunny-stories: finds the stories Home tells about the stock market (Nik, 28 Dec 2026). Goes through every company and group,
 * writes a sentence only where the numbers say something, and leaves them ready in the table `pages`.
 * {"job":"market"} after the close and early in the morning · {"job":"now"} every 15 minutes while the market is open ·
 * {"job":"week"} once a week · {"job":"keep","list":[…]} the companies he plans to buy: they only stand next to one he has.
 * It reads which companies are held and nothing else about the accounts, sends nothing about them outside, and never trades.
 */
import type { Coming } from './coming.ts';
import { type Db, type Kept, market, now, week } from './run.ts';

const URL_ = Deno.env.get('SUPABASE_URL')!, SK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, CRON = Deno.env.get('CRON_SECRET') ?? '';
const H = { apikey: SK, Authorization: `Bearer ${SK}`, 'Content-Type': 'application/json' };
const ok = (req: Request) => (!!CRON && req.headers.get('x-cron-key') === CRON) || req.headers.get('authorization') === `Bearer ${SK}`;
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
async function rest(path: string, init: RequestInit = {}) { const r = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } }); if (!r.ok) throw new Error(`${path.split('?')[0]} ${r.status} ${(await r.text()).slice(0, 200)}`); return r; }
/** Every row: the server never gives more than a thousand at a time. */
async function all<T>(path: string): Promise<T[]> { const A: T[] = []; for (let i = 0; ; i += 1000) { const p = await (await rest(path, { headers: { Range: `${i}-${i + 999}` } })).json() as T[]; A.push(...p); if (p.length < 1000) return A; } }
async function hash(t: string) { const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(t)); return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join(''); }
/** Its own memory is a page of his account that no screen asks for: only he could read it, and the minute job never carries it along. */
const MEMORY = 'stories:kept', NONE: Kept = { list: [], ind: {}, open: {}, cal: [] };
const write = async (rows: { id: string; data: unknown }[], page: string) => {
  const had = new Map(((await (await rest(`pages?select=book_id,stamp&page=eq.${encodeURIComponent(page)}`)).json()) as { book_id: string; stamp: string }[]).map((r) => [r.book_id, r.stamp])), at = new Date().toISOString(), R = [];
  for (const r of rows) { const stamp = await hash(JSON.stringify(r.data)); if (had.get(r.id) !== stamp) R.push({ book_id: r.id, page, data: r.data, stamp, built_at: at }); }
  if (R.length) await rest('pages?on_conflict=book_id,page', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(R) });
  return R.length;
};
/** The clock in New York: the day, and minutes since midnight. */
function ny() { const [d, t] = new Date().toLocaleString('en-CA', { timeZone: 'America/New_York', hour12: false }).split(', '), [h, m] = t.split(':').map(Number); return { day: d, min: (h % 24) * 60 + m }; }

Deno.serve(async (req) => {
  if (!ok(req)) return out({ ok: false, error: 'not allowed' }, 401);
  const t0 = Date.now(), body = await req.json().catch(() => ({})), job = body.job ?? 'market', n = ny();
  // the cron clock knows no summer time: outside the session there is nothing new to say
  // from 9:35: the first run after the bell is at 9:37 (it was 9:52 until 29 Dec 2026, so Home opened with the stories of the day before)
  if (job === 'now' && !body.force && (n.min < 575 || n.min > 975)) return out({ ok: true, job, closed: true });
  try {
    const kept = { ...NONE, ...((await (await rest(`pages?select=data&book_id=eq.S&page=eq.${encodeURIComponent(MEMORY)}`)).json())[0]?.data ?? {}) } as Kept, keep = async (k: Kept) => { await write([{ id: 'S', data: k }], MEMORY); };
    if (job === 'keep') { const k = { ...kept, ...(Array.isArray(body.list) ? { list: body.list } : {}), ...(body.ind ? { ind: { ...kept.ind, ...body.ind } } : {}), ...(body.open ? { open: { ...kept.open, ...body.open } } : {}) }; await keep(k); return out({ ok: true, job, list: k.list.length, ind: Object.keys(k.ind).length, open: Object.keys(k.open).length }); }
    const [holdings, companies, events] = await Promise.all([all<Db['holdings'][number]>('holdings_now?select=book_id,ticker,leg&order=book_id,ticker,leg,expiry,strike'), all<Db['companies'][number]>('companies?select=ticker,name,kind&order=ticker'), all<{ event_date: string; event_time: string | null; category: string }>(`macro_events?select=event_date,event_time,category&event_date=gte.${n.day}&category=in.(jobs,inflation,rates)&order=event_date`)]);
    const db: Db = { holdings, companies, events: events.filter((e) => e.event_time).map((e): Coming => ({ d: e.event_date, t: e.event_time!, cat: e.category })), kept, fredKey: Deno.env.get('FRED_API_KEY') ?? '', save: (page, rows) => write(rows, page), keep };
    if (!holdings.length) throw new Error('no holdings came');   // never a page that has forgotten what he owns
    const r = job === 'now' ? await now(db) : job === 'week' ? await week(db, n.day) : await market(db);
    return out({ ok: true, job, ...r, ms: Date.now() - t0 });
  } catch (e) { console.error((e as Error).message); return out({ ok: false, job, error: (e as Error).message, ms: Date.now() - t0 }, 500); }
});
