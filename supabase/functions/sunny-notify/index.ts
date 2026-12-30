/**
 * sunny-notify: what would reach Nik as a message (30 Dec 2026). Every minute while the market is open it looks at the live numbers, asks the
 * rules in rules.ts and writes the answer down in `notices`: what would come, and what is held back and why.
 *
 * SILENT: it sends nothing, to nobody, and has no code that could. Every row it writes carries a reason in `why` ("silent" = it would have come),
 * so a sender built later must only ever take rows without one.
 * {} the minute run · {"look":true} the answer of this minute, nothing written.
 * Reads only, but for `notices` and its own memory (a page `notify:kept` no screen asks for). It never trades. No dollar amount of his is ever put in a message.
 */
import { type Day, evening, facts, type In, morning, ny, type Plan, type Quote, type Row, type Trade } from './facts.ts';
import { type Mem, next } from './rules.ts';

const URL_ = Deno.env.get('SUPABASE_URL')!, SK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, CRON = Deno.env.get('CRON_SECRET') ?? '';
const H = { apikey: SK, Authorization: `Bearer ${SK}`, 'Content-Type': 'application/json' };
const ok = (req: Request) => (!!CRON && req.headers.get('x-cron-key') === CRON) || req.headers.get('authorization') === `Bearer ${SK}`;
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
async function rest(path: string, init: RequestInit = {}) { const r = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(15_000) }); if (!r.ok) throw new Error(`${path.split('?')[0]} ${r.status} ${(await r.text()).slice(0, 200)}`); return r; }
const get = async <T>(path: string) => (await (await rest(path)).json()) as T;

type Kept = { mem: Mem; held: In['held']; heldDay?: string; morning?: string; evening?: string };
const MEMORY = 'notify:kept';
const mins = (t: string | null | undefined, z: number) => { if (!t) return z; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const round = (v: number | null | undefined, d = 2) => (v == null ? null : +v.toFixed(d));

/** Nik's logins: the owner of book S who has approved a phone. Nicolay owns only N, so nothing here can reach that login. */
async function whom(): Promise<string[]> {
  const [own, dev] = await Promise.all([get<{ user_id: string }[]>('book_members?select=user_id&book_id=eq.S&role=eq.owner'), get<{ user_id: string }[]>('devices?select=user_id&blocked_at=is.null')]), D = new Set(dev.map((d) => d.user_id));
  return own.map((o) => o.user_id).filter((u) => D.has(u));
}
async function dayOf(day: string, early: string | null, names: Record<string, string>, rows: Row[]): Promise<Day> {
  const mine = [...new Set(rows.filter((h) => h.leg !== 'hedge' && Number(h.qty)).map((h) => h.ticker))];
  const left = (e: string) => Math.round((Date.parse(e) - Date.parse(day)) / 864e5);
  const [rep, ev, au] = await Promise.all([
    get<{ ticker: string; report_time: string | null }[]>(`earnings_events?select=ticker,report_time&report_date=eq.${day}&ticker=in.(${mine.join(',')})`),
    get<{ event_time: string | null; name: string; category: string }[]>(`macro_events?select=event_time,name,category&event_date=eq.${day}&importance=gte.3&order=event_time`),
    get<{ data: { d: string; t: string; n: string }[] }[]>('pages_kept?select=data&id=eq.auctions'),
  ]);
  // what he bought and is about to end: two weeks, one week and a day before. The calls that go with the hedge are among them
  const soon = [...new Map(rows.filter((h) => Number(h.qty) > 0 && h.expiry && [14, 7, 1].includes(left(h.expiry))).map((h) => [`${h.ticker}|${h.strike === null ? '' : h.leg}`, h])).values()].map((h) => ({ n: h.leg === 'hedge' ? h.ticker : names[h.ticker] ?? h.ticker, what: h.leg === 'puts_bought' ? 'puts' : h.leg === 'hedge' ? 'options' : 'calls', left: left(h.expiry!), on: new Date(`${h.expiry}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }) })).sort((a, b) => a.left - b.left);
  return { early, soon, ends: [...new Set(rows.filter((h) => h.expiry === day && Number(h.qty)).map((h) => names[h.ticker] ?? h.ticker))], reports: rep.map((r) => ({ n: names[r.ticker] ?? r.ticker, t: r.report_time })), events: ev.filter((e) => e.event_time).map((e) => ({ t: e.event_time!, name: e.name, cat: e.category })), auctions: (au[0]?.data ?? []).filter((a) => a.d === day) };
}

Deno.serve(async (req) => {
  if (!ok(req)) return out({ ok: false, error: 'not allowed' }, 401);
  const t0 = Date.now(), body = await req.json().catch(() => ({})), look = body.look === true, at = new Date(), { day, min, week } = ny(at);
  try {
    if (!look && (week === 'Sat' || week === 'Sun' || min < 480 || min > 1005)) return out({ ok: true, idle: true });
    const [cal, page] = await Promise.all([get<{ kind: string; opens: string | null; closes: string | null }[]>(`market_calendar?select=kind,opens,closes&date=eq.${day}`), get<{ data: Kept }[]>(`pages?select=data&book_id=eq.S&page=eq.${encodeURIComponent(MEMORY)}`)]);
    const c = cal[0], shut = week === 'Sat' || week === 'Sun' || c?.kind === 'closed', opens = mins(c?.opens, 570), closes = mins(c?.closes, 960), open = !shut && min >= opens && min < closes;
    const kept: Kept = page[0]?.data ?? { mem: {}, held: {} }, am = !shut && min >= 480 && min < 500 && kept.morning !== day, pm = !shut && min >= closes + 5 && min < closes + 30 && kept.evening !== day;
    if (!look && !open && !am && !pm) return out({ ok: true, idle: true });

    const [holdings, quotes, trades, days, sync, companies, sun, page2, gone, users] = await Promise.all([
      get<Row[]>('holdings_now?select=book_id,ticker,leg,strike,expiry,qty,value,made&order=book_id,ticker,leg,strike,expiry&limit=1000'),
      get<Quote[]>('ticker_quotes_live?select=ticker,spot,day_change_pct,captured_at&limit=1000'),
      get<Trade[]>('market_live?select=symbol,regular_price,regular_change_pct,regular_time&limit=1000'),
      get<{ book_id: string; value: number }[]>(`account_days?select=book_id,value&day=lt.${day}&order=day.desc&limit=12`),
      Promise.all(['S', 'N'].map((b) => get<{ finished_at: string }[]>(`ibkr_sync_runs?select=finished_at&book_id=eq.${b}&status=eq.success&order=finished_at.desc.nullslast&limit=1`).then((r) => [b, r[0]?.finished_at ?? null] as const))),
      get<{ ticker: string; name: string; rivals: string[] | null }[]>('companies?select=ticker,name,rivals&in_planner=is.false&limit=1000'),
      get<{ steps: Record<string, Plan[]> | null; z: string | null }[]>('pages?select=steps:data->steps,z:data->hedge->>z&book_id=eq.T&page=eq.sundial'),
      get<{ built_at: string }[]>('pages?select=built_at&book_id=eq.T&page=eq.now'),
      get<NonNullable<In['gone']>>(`trades?select=book_id,day,ticker,strike,expiry,qty&closed_via=eq.assigned&kind=eq.call&day=gte.${new Date(at.getTime() - 5 * 864e5).toISOString().slice(0, 10)}`),
      whom(),
    ]);
    if (!holdings.length) throw new Error('no holdings came');   // never a minute that has forgotten what he owns
    if (holdings.length >= 1000) throw new Error('more than a thousand rows: read them in parts');
    const own: Record<string, number> = {}; for (const d of days) own[d.book_id] ??= Number(d.value);
    const names = Object.fromEntries(companies.map((x) => [x.ticker, x.name])), pals = new Map(companies.map((x) => [x.ticker, x.rivals ?? []]));
    // only names he holds are looked up by name, the ones outside the short list one by one
    const lost = [...new Set(holdings.map((h) => h.ticker))].filter((t) => !names[t]); if (lost.length) for (const x of await get<{ ticker: string; name: string; rivals: string[] | null }[]>(`companies?select=ticker,name,rivals&ticker=in.(${lost.join(',')})`)) { names[x.ticker] = x.name; pals.set(x.ticker, x.rivals ?? []); }
    const base: In = { at, opens, closes, market: open ? 'open' : 'closed', holdings, quotes, trades, own, synced: Object.fromEntries(sync), names, steps: sun[0]?.steps ?? null, hedge: sun[0]?.z ?? null, built: page2[0]?.built_at ?? null, gone, held: kept.heldDay === day ? kept.held : {} };
    let f = facts(base);
    // the rivals' prices are a big page: asked for only when a company stands past 5%
    if (open && Object.keys(f.held).length) {
      const need = [...new Set(Object.keys(f.held).flatMap((t) => pals.get(t) ?? []))].filter((t) => /^[A-Z.]{1,6}$/.test(t));
      if (need.length) {
        const row = (await get<Record<string, { pct: number | null; at: number } | null>[]>(`pages_kept?select=${need.map((t, i) => `r${i}:data->${t}`).join(',')}&id=eq.tape`))[0] ?? {}, since = at.getTime() / 1000 - (min - opens + 1) * 60;
        const pct = new Map(need.map((t, i) => { const r = row[`r${i}`]; return [t, r && r.pct != null && r.at >= since ? Number(r.pct) : null] as const; }));
        f = facts({ ...base, rivals: (t) => { const L = (pals.get(t) ?? []).map((r) => pct.get(r) ?? null).filter((v): v is number => v != null); return L.length ? L.reduce((a, b) => a + b, 0) / L.length : null; } });
      }
    }
    const now = f.now, r = next(now, kept.mem), co = new Map(now.companies.map((x) => [x.k, x]));
    const nums = (key: string, id?: string) => { const x = co.get(key), q = x?.calls.find((k) => k.id === id); return { min: now.min, total: round(now.total), qqq: round(now.qqq), age: round(now.age, 0), ...(x ? { pct: round(x.chg), share: round(x.share) } : {}), ...(q ? { px: round(q.px), strike: q.strike, under: round((q.strike / q.px - 1) * 100) } : {}), ...(x?.step && id === x.step.id ? { step: x.step.price } : {}) }; };
    const held = new Set(Object.keys(names)), opensAt = (kind: string, key: string) => (kind === 'ibkr' || kind === 'feed' || kind === 'all' || kind === 'morning' || kind === 'evening' ? '/now' : kind === 'hedge' ? '/sundial/forecast' : kind === 'step' ? '/sundial/coverage' : kind === 'ends' ? '/sundial' : held.has(key) ? `/sundial?open=${key}` : '/sundial');
    const L: { kind: string; ticker: string | null; title: string; body: string | null; opens: string; once_key: string; why: string; nums: unknown }[] = [];
    for (const m of r.send) L.push({ kind: m.kind, ticker: co.has(m.key) ? m.key : null, title: m.t, body: m.b || null, opens: opensAt(m.kind, m.key), once_key: `${day}|came|${m.kind}|${m.id ?? m.key}|${m.kind === 'all' ? r.mem.all : now.min}`, why: 'silent', nums: nums(m.key, m.id) });
    for (const m of r.skip) L.push({ kind: m.kind, ticker: co.has(m.key) ? m.key : null, title: m.t, body: m.b || null, opens: opensAt(m.kind, m.key), once_key: `${day}|held|${m.kind}|${m.key}|${m.why}`, why: m.why, nums: nums(m.key) });
    const quiet = (kind: string, x: { t: string; b: string } | null) => { if (x) L.push({ kind, ticker: null, title: x.t, body: x.b || null, opens: opensAt(kind, ''), once_key: `${day}|came|${kind}`, why: 'silent', nums: { min: now.min, total: kind === 'evening' ? round(now.total) : null, qqq: kind === 'evening' ? round(now.qqq) : null } }); return !!x; };
    const nq = trades.find((x) => x.symbol === 'NQ=F'), fresh = nq?.regular_time && at.getTime() - Date.parse(nq.regular_time) < 20 * 6e4 ? Number(nq.regular_change_pct) : null;
    const said = { am: am || look ? quiet('morning', morning(fresh, await dayOf(day, c?.kind === 'early_close' ? c.closes : null, names, holdings))) : false, pm: pm || look ? quiet('evening', evening(now.total, now.qqq)) : false };
    if (look) return out({ ok: true, look: true, open, now, rows: L, users: users.length, ms: Date.now() - t0 });

    if (L.length && users.length) await rest('notices?on_conflict=user_id,once_key', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(users.flatMap((user_id) => L.map((x) => ({ user_id, book_id: 'T', ...x })))) });
    const k: Kept = { mem: open ? r.mem : kept.mem, held: open ? f.held : {}, heldDay: day, morning: said.am ? day : kept.morning, evening: said.pm ? day : kept.evening }, text = JSON.stringify(k);
    if (text !== JSON.stringify(kept)) await rest('pages?on_conflict=book_id,page', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ book_id: 'S', page: MEMORY, data: k, stamp: String(at.getTime()), built_at: at.toISOString() }]) });
    return out({ ok: true, came: r.send.length, held: r.skip.length, users: users.length, ms: Date.now() - t0 });
  } catch (e) { console.error((e as Error).message); return out({ ok: false, error: (e as Error).message, ms: Date.now() - t0 }, 500); }
});
