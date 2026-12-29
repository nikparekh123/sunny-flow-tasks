/**
 * sunny-pages: builds the small ready package each page of the new Sunny opens with (table `pages`).
 * {"job":"build"} every minute in market hours · {"job":"outside"} the outside world, a few times a day.
 * Reads only. It never trades, never sends anything, and writes to nothing but `pages` and `pages_kept`.
 */
import { ACCTS, hedgeEnds, SD, type Acct, type Src } from './src.ts';
import { PAGES } from './pages.ts';
import { targetNow } from './forecast-sums.ts';
import { trading } from './blend-cal.ts';
import { dayLines, facts, FRED, fred, WORLD, yearCloses } from './tape.ts';

const URL_ = Deno.env.get('SUPABASE_URL')!, SK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, CRON = Deno.env.get('CRON_SECRET') ?? '';
const H = { apikey: SK, Authorization: `Bearer ${SK}`, 'Content-Type': 'application/json' };
const ok = (req: Request) => (!!CRON && req.headers.get('x-cron-key') === CRON) || req.headers.get('authorization') === `Bearer ${SK}`;
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) } });
  if (!r.ok) throw new Error(`${path.split('?')[0]} ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r;
}
const keep = (rows: { id: string; data: unknown }[]) => rest('pages_kept?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows.map((r) => ({ ...r, at: new Date().toISOString() }))) });
async function hash(t: string) { const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(t)); return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join(''); }
/** Sundial's board, asked the way its own page asks. An answer that takes longer than nine seconds is not waited for:
 *  the last good one is used now, and the late one is put on the shelf for the next minute. */
const took: Record<string, number> = {};
async function sundial(id: string, body: unknown): Promise<any> {
  const t = Date.now();
  const ask = (async () => {
    try {
      const r = await fetch(`${URL_}/functions/v1/sundial`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-cron-key': CRON }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
      if (!r.ok) { await r.body?.cancel(); return null; }
      const d = await r.json(); took[id] = Date.now() - t;
      return d && !d.error && Object.keys(d).length ? d : null;
    } catch { return null; }
  })();
  const LATE = Symbol(), first = await Promise.race([ask, new Promise((ok) => setTimeout(() => ok(LATE), 9_000))]);
  if (first !== LATE) return first;
  // deno-lint-ignore no-explicit-any
  (globalThis as any).EdgeRuntime?.waitUntil(ask.then((d) => (d ? keep([{ id, data: d }]) : null)).catch(() => null));
  return null;
}
const symbols = (s: any): { held: string[]; all: string[] } => {
  const held = [...new Set((s.holdings ?? []).map((h: any) => h.ticker))] as string[];
  const near = held.flatMap((t) => [...(s.companies?.[t]?.rivals ?? []), s.companies?.[t]?.etf].filter(Boolean)) as string[];
  return { held, all: [...new Set([...held, ...near, ...EXTRA, ...WORLD])] };
};
/** Rivals for companies whose row names none. */
const EXTRA = ['WMT', 'TGT', 'BAC', 'WFC', 'RIVN', 'MRK', 'LLY', 'VZ', 'TMUS', 'CVX', 'COP', 'RTX', 'GE', 'WDAY', 'BIIB', 'GM', 'TSLA', 'AMD', 'MU', 'UNH', 'CI', 'META', 'MSFT', 'KO', 'DIS', 'LYFT', 'DASH', 'RKLB', 'JD', 'PDD', 'V', 'CRM'];

Deno.serve(async (req) => {
  if (!ok(req)) return out({ ok: false, error: 'not allowed' }, 401);
  const t0 = Date.now(), body = await req.json().catch(() => ({}));
  const job = body.job ?? 'build';
  // the first minute after the bell: the options have no real prices yet, so the account would show a loss or a gain that is not there
  // (28 Dec: -22%, two readings later -2%). The pages stay as they were until 9:31
  if (job === 'build' && !body.force) { const [d, t] = new Date().toLocaleString('en-CA', { timeZone: 'America/New_York', hour12: false }).split(', '); if (t.startsWith('09:30') && trading(d)) return out({ ok: true, job, waits: 'the first minute' }); }
  const s = await (await rest('rpc/pages_src', { method: 'POST', body: '{}' })).json();
  const { held, all } = symbols(s);
  if (job === 'outside') {
    const from = `${new Date().getUTCFullYear() - 4}-01-01`;
    const [world, fr, fa] = await Promise.all([yearCloses(all), fred([...FRED.cpi, ...FRED.other], from), facts(held.filter((t) => s.companies?.[t]?.kind !== 'fund')).catch(() => ({}))]);
    // an empty answer never replaces a good one
    const old = (k: string) => s.kept?.[k]?.d ?? {};
    await keep([{ id: 'world', data: { ...old('world'), ...world } }, { id: 'fred', data: { ...old('fred'), ...fr } }, { id: 'facts', data: { ...old('facts'), ...fa } }]);
    return out({ ok: true, job, world: Object.keys(world).length, fred: Object.keys(fr).length, facts: Object.keys(fa).length, ms: Date.now() - t0 });
  }
  const kept = (k: string) => s.kept?.[k]?.d ?? null, age = (k: string) => (s.kept?.[k]?.at ? Date.now() - Date.parse(s.kept[k].at) : Infinity);
  const [tape, ...boards] = await Promise.all([
    age('tape') > 50_000 ? dayLines(all) : Promise.resolve({}),
    ...ACCTS.flatMap((a) => [sundial(`collar:${a}`, { mode: 'collar', account: SD[a] }), sundial(`forecast:${a}`, { mode: 'forecast', account: SD[a] })]),
  ]);
  const save: { id: string; data: unknown }[] = [];
  const last = (id: string, v: any) => { if (v && Object.keys(v).length) { if (age(id) > 240_000 || id === 'tape') save.push({ id, data: v }); return v; } return kept(id); };
  const sd = {} as Src['sd'];
  ACCTS.forEach((a, i) => { sd[a] = { collar: last(`collar:${a}`, boards[i * 2]), forecast: last(`forecast:${a}`, boards[i * 2 + 1]) }; });
  const src = { ...s, sd, tape: { ...(kept('tape') ?? {}), ...(last('tape', tape) ?? {}) }, world: kept('world') ?? {}, fred: kept('fred') ?? {}, facts: kept('facts') ?? {} } as Src;
  hedgeEnds(src);
  src.target = targetNow(src, kept('target'));
  if (src.target && JSON.stringify(src.target) !== JSON.stringify(kept('target'))) save.push({ id: 'target', data: src.target });
  const had = new Map<string, string>((await (await rest('pages?select=book_id,page,stamp')).json()).map((r: any) => [`${r.book_id}/${r.page}`, r.stamp]));
  const rows: any[] = [], errors: string[] = [], seen = new Set<string>();
  for (const [page, build] of Object.entries(PAGES)) for (const acct of ACCTS) {
    if (body.page && body.page !== page) continue;
    try {
      const made = build(src, acct), parts: [string, unknown][] = page.endsWith(':') ? Object.entries(made as Record<string, unknown>).map(([t, d]) => [page + t, d]) : [[page, made]];
      for (const [p, d] of parts) {
        const text = JSON.stringify(d), stamp = await hash(text);
        seen.add(`${acct}/${p}`);
        if (had.get(`${acct}/${p}`) !== stamp) rows.push({ book_id: acct as Acct, page: p, data: d, stamp, built_at: new Date().toISOString() });
      }
    } catch (e) { errors.push(`${acct}/${page}: ${(e as Error).message}`); }   // one page that fails never stops the others, and its last good package stays
  }
  await Promise.all([save.length ? keep(save) : null, ...Array.from({ length: Math.ceil(rows.length / 25) }, (_, i) => rest('pages?on_conflict=book_id,page', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(rows.slice(i * 25, i * 25 + 25)) }))]);
  if (errors.length) console.error(errors.join(' | '));
  return out({ ok: !errors.length, wrote: rows.length, pages: seen.size, errors, took, ms: Date.now() - t0 });
});
