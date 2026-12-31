/**
 * sunny-pages: builds the small ready package each page of the new Sunny opens with (table `pages`).
 * {"job":"build"} every five minutes in market hours, the one of 9:30 at 9:31:10 · {"job":"outside"} the outside world, a few times a day.
 * {"job":"look"} why to look at each company of Planner, once a day after the close. The job "outside" starts it.
 * Reads only. It never trades, never sends anything, and writes to nothing but `pages`, `pages_kept` and, once a day, `saved_days`.
 */
import { onePrice } from './blend-base.ts';
import { ACCTS, hedgeEnds, nyParts, SD, type Acct, type Src } from './src.ts';
import { PAGES } from './pages.ts';
import { targetNow } from './forecast-sums.ts';
import { early, trading } from './blend-cal.ts';
import { untilFirst } from './bell.ts';
import { evening, morning, type Saved } from './days.ts';
import { look } from './look.ts';
import { moves, score, type Scores } from './score.ts';
import { nightNow } from './rightnow.ts';
import { arrived, BRINGS } from './stories-now.ts';
import { auctions, type Auction, dayLines, earlyLine, facts, FRED, fred, WORLD, yearCloses } from './tape.ts';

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
/** Sundial's board, asked the way its own page asks. An answer that takes longer than `wait` is not waited for: the last good
 *  one is used now, and the late one is put on the shelf for the next time. */
const took: Record<string, number> = {};
async function sundial(id: string, body: unknown, wait: number): Promise<any> {
  const t = Date.now();
  const ask = (async () => {
    try {
      const r = await fetch(`${URL_}/functions/v1/sundial`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-cron-key': CRON }, body: JSON.stringify(body), signal: AbortSignal.timeout(60_000) });
      if (!r.ok) { await r.body?.cancel(); return null; }
      const d = await r.json(); took[id] = Date.now() - t;
      return d && !d.error && Object.keys(d).length ? d : null;
    } catch { return null; }
  })();
  const LATE = Symbol(), first = await Promise.race([ask, new Promise((ok) => setTimeout(() => ok(LATE), wait))]);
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

/** Planner's facts for the last day that has closed: about 1,770 companies. Nothing is done when that day is there already. */
async function why(force: boolean, t0: number) {
  const [now, clock] = new Date().toLocaleString('en-CA', { timeZone: 'America/New_York', hour12: false }).split(', '), d = new Date(`${now}T12:00:00Z`), iso = () => d.toISOString().slice(0, 10);
  if (clock < '16:10') d.setUTCDate(d.getUTCDate() - 1);
  while (!trading(iso())) d.setUTCDate(d.getUTCDate() - 1);
  const day = iso(), had = (await (await rest('pages?select=day:data->>day&page=eq.look&book_id=eq.T')).json())[0]?.day;
  if (had === day && !force) return { ok: true, job: 'look', day, waits: 'done already' };
  const T: string[] = [], kind = new Map<string, string>();
  for (let i = 0; ; i += 1000) { const L = await (await rest(`companies?select=ticker,sector&order=ticker&limit=1000&offset=${i}`)).json(); for (const x of L as { ticker: string; sector: string | null }[]) { T.push(x.ticker); if (x.sector) kind.set(x.ticker, x.sector); } if (L.length < 1000) break; }
  const { year, ...p } = await look(T, day), n = Object.keys(p.d).length;
  if (n < T.length * 0.9) return { ok: false, job: 'look', day, n, error: 'too few answered, the last good ones stay' };
  // what each of them would do to the score, for each account with the book it has now. Without a score the facts still go out
  const rows = await (await rest('pages?select=book_id,plan:data->plan&page=eq.forecast')).json(), plans = (Array.isArray(rows) ? rows : []).filter((x) => x.plan?.rb?.length), sc = new Map<string, Scores>(), at = new Date().toISOString(), body = [];
  if (plans.length) {
    const Ms = new Map<string, ReturnType<typeof moves>>(), of = (P: { days: string[]; half: number }) => { const k = `${P.days[0]}${P.days.at(-1)}${P.days.length}`; let M = Ms.get(k); if (!M) Ms.set(k, M = moves(year, P.days, P.half)); return M; }, px = (t: string) => p.d[t]?.[0] ?? null, was = (t: string) => { const L = p.d[t], v = L?.[0], w = L?.[3]; return v && w ? Math.round((v / w - 1) * 100) : null; };
    for (const { book_id, plan } of plans) { const own = new Map<string, string>(plan.list.map((x: string[]) => [x[0], x[2]])); sc.set(book_id, score(plan, of(plan), px, was, (t) => kind.get(t) ?? own.get(t) ?? 'Other')); }
  }
  for (const a of ACCTS) { const data = { ...p, ...sc.get(a) }; body.push({ book_id: a, page: 'look', data, stamp: await hash(JSON.stringify(data)), built_at: at }); }
  await rest('pages?on_conflict=book_id,page', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(body) });
  return { ok: true, job: 'look', day, n, ms: Date.now() - t0 };
}

/** The day that ended is written down, and the ones from before are set to IBKR's numbers and locked. Not asked while the market is open. */
async function saveDays(s: Src): Promise<number> {
  const { day, min } = nyParts(s.now); if (trading(day) && min >= 570 && min < (early(day) ? 780 : 960) + 20) return 0;
  const had = (await (await rest('saved_days?select=book_id,day,final&order=day.desc,book_id&limit=60')).json()) as { book_id: Acct; day: string; final: boolean }[], fresh: unknown[] = []; let n = 0;
  for (const a of ACCTS) { const d = evening(s, a); if (d && !had.some((h) => h.book_id === a && h.day === d.day)) fresh.push({ book_id: a, day: d.day, data: d }); }
  if (fresh.length) { await rest('saved_days?on_conflict=book_id,day', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(fresh) }); n += fresh.length; }
  for (const h of had.filter((h) => !h.final && s.legDays.some((l) => l[1] === h.day))) {
    const at = `saved_days?book_id=eq.${h.book_id}&day=eq.${h.day}&final=is.false`, was = (await (await rest(`${at}&select=data`)).json())[0]?.data as Saved | undefined, d = was && morning(was, s, h.book_id); if (!d) continue;
    await rest(at, { method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ data: d, final: true, saved_at: new Date().toISOString() }) }); n++;
  }
  return n;
}

Deno.serve(async (req) => {
  if (!ok(req)) return out({ ok: false, error: 'not allowed' }, 401);
  const t0 = Date.now(), body = await req.json().catch(() => ({}));
  const job = body.job ?? 'build';
  // the first minute after the bell: the options have no real prices yet, so the account would show a loss or a gain that is not there
  // (28 Dec: -22%, two readings later -2%). This round comes at 9:31:10 instead. It used to give up, and with a round every five minutes
  // the pages then stood still from 9:25 to 9:35 (30 and 31 Dec)
  if (job === 'build' && !body.force) {
    const [d, t] = new Date().toLocaleString('en-CA', { timeZone: 'America/New_York', hour12: false }).split(', '), ms = trading(d) ? untilFirst(t) : 0;
    // deno-lint-ignore no-explicit-any
    if (ms) { (globalThis as any).EdgeRuntime?.waitUntil(new Promise((r) => setTimeout(r, ms)).then(() => fetch(`${URL_}/functions/v1/sunny-pages`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-cron-key': CRON }, body: '{"job":"build"}' })).then((r) => r.body?.cancel()).catch(() => null)); return out({ ok: true, job, waits: 'the first minute', ms }); }
  }
  if (job === 'look') return out(await why(!!body.force, t0));
  const s = await (await rest('rpc/pages_src', { method: 'POST', body: '{}' })).json();
  const { held, all } = symbols(s);
  if (job === 'outside') {
    const from = `${new Date().getUTCFullYear() - 4}-01-01`;
    const [world, fr, fa, au] = await Promise.all([yearCloses(all), fred([...FRED.cpi, ...FRED.other], from), facts(held.filter((t) => s.companies?.[t]?.kind !== 'fund')).catch(() => ({})), auctions().catch(() => [])]);
    // an empty answer never replaces a good one
    const old = (k: string) => s.kept?.[k]?.d ?? {};
    await keep([{ id: 'world', data: { ...old('world'), ...world } }, { id: 'fred', data: { ...old('fred'), ...fr } }, { id: 'facts', data: { ...old('facts'), ...fa } }, ...(au.length ? [{ id: 'auctions', data: au }] : [])]);
    // deno-lint-ignore no-explicit-any
    (globalThis as any).EdgeRuntime?.waitUntil(fetch(`${URL_}/functions/v1/sunny-pages`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-cron-key': CRON }, body: '{"job":"look"}' }).then((r) => r.body?.cancel()).catch(() => null));
    return out({ ok: true, job, world: Object.keys(world).length, fred: Object.keys(fr).length, facts: Object.keys(fa).length, ms: Date.now() - t0 });
  }
  const kept = (k: string) => s.kept?.[k]?.d ?? null, age = (k: string) => (s.kept?.[k]?.at ? Date.now() - Date.parse(s.kept[k].at) : Infinity);
  // Nine seconds, when the last good one is fresh. One of another day, or older than ten minutes, never stands for today: then there are forty
  // (29 Dec: the first build after a pause showed Moderna's fall of the day before, because Together's board came a second late)
  const [day, clock] = new Date().toLocaleString('en-CA', { timeZone: 'America/New_York', hour12: false }).split(', ');
  const wait = (k: string) => (age(k) > 600_000 || (trading(day) && clock >= '09:31' && String(kept(k)?.sess ?? kept(k)?.day ?? '') < day) ? 40_000 : 9_000);
  // Treasury says the rate a few minutes after an auction: asked again only until it is there
  const au = (kept('auctions') ?? []) as Auction[], open = au.some((a) => a.d === day && a.y == null && a.t.slice(0, 5) < clock.slice(0, 5)) && age('auctions') > 240_000;
  // The day's planned number, inflation or jobs: asked for every four minutes from its minute on, for two hours, only until it is there
  const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)), late = age('fred') > 240_000 ? (s.macro ?? []).filter((m: any) => m.d === day && m.t && BRINGS[m.cat] && mins(clock) >= mins(m.t) && mins(clock) < mins(m.t) + 120 && !arrived({ fred: kept('fred') ?? {} } as Src, m)).flatMap((m: any) => BRINGS[m.cat]) as string[] : [];
  const asked = late.length ? Promise.race([fred(late, `${new Date().getUTCFullYear() - 4}-01-01`), new Promise<Record<string, [string, number][]>>((r) => setTimeout(() => r({}), 9_000))]).catch(() => ({})) : null;
  // China before the bell: FXI trades from 4:00 in New York, and the common request starts at 9:30
  const [h, mi] = clock.split(':').map(Number), dawn = trading(day) && h * 60 + mi >= 245 && h * 60 + mi < 585 && age('tape') > 50_000 ? Math.floor(Date.now() / 60_000) * 60 - (h * 60 + mi - 240) * 60 : 0;
  const [lines, sold, china, ...boards] = await Promise.all([
    age('tape') > 50_000 ? dayLines(all) : Promise.resolve({}), open ? auctions().catch(() => []) : Promise.resolve([] as Auction[]), dawn ? earlyLine('FXI', dawn) : Promise.resolve(null),
    ...ACCTS.flatMap((a) => [sundial(`collar:${a}`, { mode: 'collar', account: SD[a] }, wait(`collar:${a}`)), sundial(`forecast:${a}`, { mode: 'forecast', account: SD[a] }, wait(`forecast:${a}`))]),
  ]);
  const tape = china && Object.keys(lines).length ? { ...lines, FXI: china } : lines, save: { id: string; data: unknown }[] = [];
  const last = (id: string, v: any) => { if (v && Object.keys(v).length) { if (age(id) > 240_000 || id === 'tape') save.push({ id, data: v }); return v; } return kept(id); };
  const sd = {} as Src['sd'];
  ACCTS.forEach((a, i) => { sd[a] = { collar: last(`collar:${a}`, boards[i * 2]), forecast: last(`forecast:${a}`, boards[i * 2 + 1]) }; });
  const src = { ...s, sd, tape: { ...(kept('tape') ?? {}), ...(last('tape', tape) ?? {}) }, world: kept('world') ?? {}, fred: kept('fred') ?? {}, facts: kept('facts') ?? {} } as Src;
  if (asked) { const fr = Object.fromEntries(Object.entries(await asked as Src['fred']).filter(([k, L]) => (L as unknown[]).length >= ((src.fred as any)[k]?.length ?? 1))); src.fred = { ...src.fred, ...fr }; save.push({ id: 'fred', data: src.fred }); }
  onePrice(src); hedgeEnds(src);
  src.auctions = sold.length ? sold : au; if (open) save.push({ id: 'auctions', data: src.auctions }); src.factsAt = s.kept?.facts?.at ?? null;
  src.night = nightNow(src, kept('night')); if (src.night && JSON.stringify(src.night) !== JSON.stringify(kept('night'))) save.push({ id: 'night', data: src.night });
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
  const days = body.page ? 0 : await saveDays(src).catch((e) => { errors.push(`days: ${(e as Error).message}`); return 0; });
  if (errors.length) console.error(errors.join(' | '));
  return out({ ok: !errors.length, wrote: rows.length, days, pages: seen.size, errors, took, ms: Date.now() - t0 });
});
