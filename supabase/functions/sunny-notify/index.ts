/**
 * sunny-notify: what reaches Nik as a message (30 Dec 2026). Every minute while the market is open it looks at the live numbers, asks the rules in
 * rules.ts, writes the answer down in `notices` (what comes, and what is held back and why) and hands what comes to deliver.ts.
 *
 * SILENT until the secret NOTIFY_LIVE says "yes": then every row gets a reason in `why` ("silent" = it would have come) and nothing leaves. A row
 * without a reason is a message; phones, the Mac and the web only ever look at those.
 *   the clock   {}                     the minute run · {"look":true} the answer of this minute, nothing written
 *   the server  {do:'web', user, id}   somebody signs in on the web: his phone is asked, day and night
 *   his Mac or browser, with his own sign-in
 *               {do:'take', id, by}    -> {ok} true for the one that may show it
 *               {do:'later', id}       -> {ok, at} a step, once more 15 minutes before the close
 *   a widget    {do:'widget', key}     -> the day in percents, times and names (widget.ts)
 *   his phone   {do:'live', key, …}    where the day, live can be started and changed (live.ts), told with the widgets' key
 * Reads only, but for `notices`, a dead phone in `push_devices` and its own memory (a page `notify:kept` no screen asks for). It never trades.
 * No dollar amount of his is ever put in a message.
 */
import { before, boughtOf, type Day, evening, facts, futures, type In, morning, nextDay, ny, type Plan, type Quote, readyOf, type Row, shutOn, type Trade } from './facts.ts';
import { push, tryKey } from './apns.ts';
import { carry, type Dev, type Note, payload, PHONES, SWITCH, switches, type Tools, where } from './deliver.ts';
import { type Mem, next } from './rules.ts';
import { BRINGS, live as dayLive, type Line, type Look, type Memory, modeOf, NOW, START } from './live.ts';
import { type NowPage, pack, type SavedDay } from './widget.ts';

const URL_ = Deno.env.get('SUPABASE_URL')!, SK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, CRON = Deno.env.get('CRON_SECRET') ?? '';
const H = { apikey: SK, Authorization: `Bearer ${SK}`, 'Content-Type': 'application/json' };
const ok = (req: Request) => (!!CRON && req.headers.get('x-cron-key') === CRON) || req.headers.get('authorization') === `Bearer ${SK}`;
const LIVE = () => Deno.env.get('NOTIFY_LIVE') === 'yes';
const out = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json' } });
async function rest(path: string, init: RequestInit = {}) { const r = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers: { ...H, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(15_000) }); if (!r.ok) throw new Error(`${path.split('?')[0]} ${r.status} ${(await r.text()).slice(0, 200)}`); return r; }
const get = async <T>(path: string) => (await (await rest(path)).json()) as T;

type Kept = { mem: Mem; held: In['held']; heldDay?: string; morning?: string; evening?: string };
const MEMORY = 'notify:kept', LINE = 'notify:live', LINES = PHONES.flatMap((p) => [p + START, p + NOW]);
const mins = (t: string | null | undefined, z: number) => { if (!t) return z; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const TOOLS: Tools = {
  change: async (f, body) => (await (await rest(`notices?${f}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify(body) })).json()) as Note[],
  add: async (rows) => (await (await rest('notices?on_conflict=user_id,once_key', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify(rows) })).json()) as Note[],
  drop: async (token) => { await rest(`push_devices?token=eq.${encodeURIComponent(token)}`, { method: 'DELETE', headers: { Prefer: 'return=minimal' } }); },
  push,
};
/** The messages that may still have something to do: not sent yet, a reminder set, or one that can stop being true. */
const pending = (now: number) => get<Note[]>(`notices?select=*&why=is.null&gone_at=is.null&created_at=gt.${new Date(now - 5 * 864e5).toISOString()}&or=(sent_at.is.null,hold_until.not.is.null,kind.in.(step,hedge,ibkr,feed),and(read_at.not.is.null,device.eq.phone))&order=created_at&limit=200`);
const devices = (users: string[]) => (users.length ? get<Dev[]>(`push_devices?select=token,environment,bundle_id,user_id,last_seen_at&user_id=in.(${users.join(',')})&bundle_id=in.(${[...PHONES, 'com.sunnyfi.mac', 'web'].join(',')})`) : Promise.resolve([] as Dev[]));
const round = (v: number | null | undefined, d = 2) => (v == null ? null : +v.toFixed(d));

/** Nik's logins: the owner of book S who has approved a phone. Nicolay owns only N, so nothing here can reach that login. */
async function whom(): Promise<string[]> {
  const [own, dev] = await Promise.all([get<{ user_id: string }[]>('book_members?select=user_id&book_id=eq.S&role=eq.owner'), get<{ user_id: string }[]>('devices?select=user_id&blocked_at=is.null')]), D = new Set(dev.map((d) => d.user_id));
  return own.map((o) => o.user_id).filter((u) => D.has(u));
}
async function dayOf(day: string, early: string | null, names: Record<string, string>, rows: Row[]): Promise<Day> {
  const mine = [...new Set(rows.filter((h) => h.leg !== 'hedge' && Number(h.qty)).map((h) => h.ticker))];
  const left = (e: string) => Math.round((Date.parse(e) - Date.parse(day)) / 864e5);
  const after = nextDay(day), [rep, ev, au, nx] = await Promise.all([
    get<{ ticker: string; report_time: string | null }[]>(`earnings_events?select=ticker,report_time&report_date=eq.${day}&ticker=in.(${mine.join(',')})`),
    get<{ event_time: string | null; name: string; category: string }[]>(`macro_events?select=event_time,name,category&event_date=eq.${day}&importance=gte.3&order=event_time`),
    get<{ data: { d: string; t: string; n: string }[] }[]>('pages_kept?select=data&id=eq.auctions'),
    get<{ kind: string }[]>(`market_calendar?select=kind&date=eq.${after}`),
  ]);
  // what he bought and is about to end: two weeks, one week and a day before. The calls that go with the hedge are among them
  const soon = [...new Map(rows.filter((h) => Number(h.qty) > 0 && h.expiry && [14, 7, 1].includes(left(h.expiry))).map((h) => [`${h.ticker}|${h.strike === null ? '' : h.leg}`, h])).values()].map((h) => ({ n: h.leg === 'hedge' ? h.ticker : names[h.ticker] ?? h.ticker, what: h.leg === 'puts_bought' ? 'puts' : h.leg === 'hedge' ? 'options' : 'calls', left: left(h.expiry!), on: new Date(`${h.expiry}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' }) })).sort((a, b) => a.left - b.left);
  return { early, shut: nx[0]?.kind === 'closed' ? shutOn(day, after) : null, soon, ends: [...new Set(rows.filter((h) => h.expiry === day && Number(h.qty)).map((h) => names[h.ticker] ?? h.ticker))], reports: rep.map((r) => ({ n: names[r.ticker] ?? r.ticker, t: r.report_time })), events: ev.filter((e) => e.event_time).map((e) => ({ t: e.event_time!, name: e.name, cat: e.category })), auctions: (au[0]?.data ?? []).filter((a) => a.d === day) };
}

const HERE = /^https:\/\/((www|next)\.)?sunnyfi\.co$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/, isId = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v);
/** Who holds this sign-in, asked from the sign-in service itself. */
async function me(req: Request): Promise<string | null> {
  const a = req.headers.get('authorization') ?? ''; if (!/^Bearer eyJ/.test(a)) return null;
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: SK, Authorization: a }, signal: AbortSignal.timeout(8000) }); if (!r.ok) { await r.body?.cancel(); return null; } return (await r.json()).id ?? null;
}
/** His Mac or his browser: it may only touch his own messages, and only these two things. */
async function his(req: Request, b: Record<string, unknown>): Promise<[number, unknown]> {
  const uid = await me(req); if (!uid) return [401, { ok: false, error: 'sign in' }]; if (!isId(b.id)) return [400, { ok: false, error: 'bad' }];
  const mine = `id=eq.${b.id}&user_id=eq.${uid}&why=is.null&gone_at=is.null`, now = Date.now();
  if (b.do === 'take') { if (b.by !== 'mac' && b.by !== 'web') return [400, { ok: false, error: 'bad' }]; return [200, { ok: (await TOOLS.change(`${mine}&device=eq.${b.by}&sent_at=is.null`, { sent_at: new Date(now).toISOString() })).length === 1 }]; }
  const { day, min } = ny(new Date(now)), [c] = await get<{ kind: string; closes: string | null }[]>(`market_calendar?select=kind,closes&date=eq.${day}`), left = c?.kind === 'closed' ? 0 : mins(c?.closes, 960) - min; if (left < 2) return [200, { ok: false }];
  const at = new Date(now + Math.max(1, left - 15) * 6e4 - (now % 6e4)).toISOString(); return [200, { ok: (await TOOLS.change(`${mine}&kind=eq.step`, { hold_until: at })).length === 1, at }];
}
/** Somebody typed his email on the web. Which number is right is never said here: on the phone three stand, and only the web shows the right one. */
async function door(b: Record<string, unknown>): Promise<unknown> {
  const user = String(b.user ?? ''); if (!isId(user) || !isId(b.id)) return { ok: false }; if (!LIVE() || !(await whom()).includes(user)) return { ok: true, silent: true };
  const [n] = await TOOLS.add([{ user_id: user, book_id: 'T', kind: 'web', title: 'Log in on the web?', body: 'Open Sunny and tap the number the web shows.', opens: '/', once_key: `web|${b.id}`, device: 'phone' }]); if (!n) return { ok: true };
  const L = (await devices([user])).filter((d) => PHONES.includes(d.bundle_id)), A = await Promise.all(L.map((d) => push(d, 'alert', payload(n), { collapse: 'web', until: Date.now() + 12e4 })));
  await Promise.all(L.map((d, i) => (A[i] === 'gone' ? TOOLS.drop(d.token) : null))); if (A.includes('ok')) await TOOLS.change(`id=eq.${n.id}`, { sent_at: new Date().toISOString() }); return { ok: A.includes('ok') };
}

/** A widget asks with a key of its own, made on his phone or Mac when he signs in and taken away when he signs out. It opens nothing else than this
 *  small package, and it ends by itself when he did not open Sunny for two weeks, like the sign-in. */
async function widget(b: Record<string, unknown>): Promise<[number, unknown]> {
  const key = String(b.key ?? ''); if (!/^wk-[0-9a-f]{64}$/.test(key)) return [401, { ok: false }];
  const [d] = await get<{ user_id: string }[]>(`push_devices?select=user_id&token=eq.${key}&bundle_id=in.(com.sunnyfi.next.widgets,com.sunnyfi.mac.widgets)&last_seen_at=gt.${new Date(Date.now() - 14 * 864e5).toISOString()}`); if (!d || !(await whom()).includes(d.user_id)) return [401, { ok: false }];
  const now = new Date(), { day, min } = ny(now), [[p], [sd], names, shut] = await Promise.all([get<{ data: NowPage; built_at: string }[]>('pages?select=data,built_at&book_id=eq.T&page=eq.now'), get<{ data: SavedDay }[]>('saved_days?select=data&book_id=eq.T&order=day.desc&limit=1'), get<{ ticker: string; name: string }[]>('companies?select=ticker,name&order=ticker&limit=1000'), get<{ date: string }[]>(`market_calendar?select=date&kind=eq.closed&date=gte.${day}&order=date&limit=20`)]); if (!p) return [503, { ok: false }];
  const by = new Map(names.map((n) => [n.name, n.ticker])), utc = (d0: string, m: number) => { const g = Date.parse(`${d0}T00:00:00Z`) + (m + 300) * 6e4, q = ny(new Date(g)); return new Date(g + (m - q.min + (q.day === d0 ? 0 : q.day < d0 ? 1440 : -1440)) * 6e4).toISOString(); };
  return [200, { ok: true, ...pack(p.data, p.built_at, sd?.data ?? null, day, min, utc, (n) => by.get(n) ?? null, (x) => new Date(`${x}T12:00:00Z`).getUTCDay() % 6 !== 0 && !shut.some((c) => c.date === x), ny(new Date(p.built_at)).day) }];
}

/** His phone tells where a live line can be started and where the one that is there now takes new numbers, and which of those are over. */
async function lineOf(b: Record<string, unknown>): Promise<[number, unknown]> {
  const key = String(b.key ?? ''), hex = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{32,512}$/.test(v), phone = String(b.phone ?? ''); if (!/^wk-[0-9a-f]{64}$/.test(key)) return [401, { ok: false }]; if (!/^[0-9a-f]{8}$/.test(phone)) return [400, { ok: false }];
  const [d] = await get<{ user_id: string; bundle_id: string }[]>(`push_devices?select=user_id,bundle_id&token=eq.${key}&bundle_id=in.(${PHONES.map((p) => `${p}.widgets`).join(',')})&last_seen_at=gt.${new Date(Date.now() - 14 * 864e5).toISOString()}`); if (!d || !(await whom()).includes(d.user_id)) return [401, { ok: false }];
  const app = d.bundle_id.replace(/\.widgets$/, ''), environment = b.env === 'sandbox' ? 'sandbox' : 'production', mine = `user_id=eq.${d.user_id}&bundle_id=in.(${app}${START},${app}${NOW})`, none = { method: 'DELETE', headers: { Prefer: 'return=minimal' } };
  const gone = (Array.isArray(b.gone) ? b.gone : []).filter(hex).slice(0, 20); if (gone.length) await rest(`push_devices?${mine}&token=in.(${gone.join(',')})`, none);
  for (const [k, v] of [[START, b.start], [NOW, b.token]] as const) if (hex(v) && !gone.includes(v)) {
    await rest('push_devices?on_conflict=token', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ token: v, environment, bundle_id: app + k, device_label: phone, user_id: d.user_id, last_seen_at: new Date().toISOString() }]) });
    await rest(`push_devices?user_id=eq.${d.user_id}&bundle_id=eq.${app}${k}&device_label=eq.${phone}&token=neq.${v}`, none);   // one of each for a phone
  }
  return [200, { ok: true }];
}
/** The day, live, one round of it. After the close only for a line that was there today. */
async function liveLine(user: string, notify: Record<string, unknown> | null | undefined, x: Omit<Look, 'mode' | 'page' | 'built' | 'said'>): Promise<string> {
  const [[k], lines] = await Promise.all([get<{ data: Memory }[]>(`pages?select=data&book_id=eq.S&page=eq.${encodeURIComponent(LINE)}`), get<Line[]>(`push_devices?select=token,environment,bundle_id,device_label&user_id=eq.${user}&bundle_id=in.(${LINES.join(',')})&last_seen_at=gt.${new Date(x.t - 14 * 864e5).toISOString()}&order=last_seen_at.desc`)]), was = k?.data ?? null;
  if (!lines.length || (x.min >= x.closes && was?.day !== x.day)) return 'none';
  const [[p], said] = await Promise.all([get<{ data: NowPage; built_at: string }[]>('pages?select=data,built_at&book_id=eq.T&page=eq.now'), get<{ kind: string; ticker: string | null; title: string; sent_at: string }[]>(`notices?select=kind,ticker,title,sent_at&user_id=eq.${user}&why=is.null&kind=in.(${BRINGS.join(',')})&sent_at=gte.${new Date(x.t - (x.min - x.opens) * 6e4 - (x.t % 6e4)).toISOString()}&order=sent_at.desc&limit=30`)]); if (!p) return 'none';
  const r = await dayLive({ ...x, mode: modeOf(notify), page: p.data, built: p.built_at, said: said.map((s) => ({ kind: s.kind, ticker: s.ticker, title: s.title, at: Date.parse(s.sent_at) })) }, was, lines, { push, drop: TOOLS.drop, keep: async (m) => { await rest('pages?on_conflict=book_id,page', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ book_id: 'S', page: LINE, data: m, stamp: String(x.t), built_at: new Date(x.t).toISOString() }]) }); } });
  return r.line;
}

Deno.serve(async (req) => {
  const o = req.headers.get('origin') ?? '', cors: Record<string, string> = HERE.test(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : { Vary: 'Origin' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const t0 = Date.now(), body = await req.json().catch(() => ({}));
  if (body.do === 'take' || body.do === 'later') { const [s, b] = await his(req, body).catch((e) => { console.error(String(body.do), (e as Error).message); return [500, { ok: false }] as [number, unknown]; }); return new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }); }
  if (body.do === 'widget') { const [s, b] = await widget(body).catch((e) => { console.error('widget', (e as Error).message); return [500, { ok: false }] as [number, unknown]; }); return out(b, s); }
  if (body.do === 'live') { const [s, b] = await lineOf(body).catch((e) => { console.error('line', (e as Error).message); return [500, { ok: false }] as [number, unknown]; }); return out(b, s); }
  if (!ok(req)) return out({ ok: false, error: 'not allowed' }, 401);
  if (body.do === 'key') return out(await tryKey().catch((e) => ({ error: (e as Error).message })));
  if (body.do === 'web') return out(await door(body).catch((e) => { console.error('web', (e as Error).message); return { ok: false }; }));
  const look = body.look === true, at = new Date(), { day, min, week } = ny(at);
  try {
    if (!look && (week === 'Sat' || week === 'Sun' || min < 480 || min > 1005)) return out({ ok: true, idle: true });
    const [cal, page] = await Promise.all([get<{ kind: string; opens: string | null; closes: string | null }[]>(`market_calendar?select=kind,opens,closes&date=eq.${day}`), get<{ data: Kept }[]>(`pages?select=data&book_id=eq.S&page=eq.${encodeURIComponent(MEMORY)}`)]);
    const c = cal[0], shut = week === 'Sat' || week === 'Sun' || c?.kind === 'closed', opens = mins(c?.opens, 570), closes = mins(c?.closes, 960), open = !shut && min >= opens && min < closes;
    const kept: Kept = page[0]?.data ?? { mem: {}, held: {} }, am = !shut && min >= 480 && min < 500 && kept.morning !== day, pm = !shut && min >= closes + 5 && min < closes + 30 && kept.evening !== day;
    // nothing new to look at, but a message the Mac did not take still has to reach the phone
    const after = async () => { const [U, S] = await Promise.all([whom(), get<{ user_id: string; notify: Record<string, unknown> | null }[]>('user_settings?select=user_id,notify&limit=1000')]); if (U.length !== 1) return 'none'; return liveLine(U[0], S.find((s) => s.user_id === U[0])?.notify, { t: at.getTime(), day, min, opens, closes, ready: null, was: () => false, hedge: null, total: null }); }, closing = LIVE() && !look && !shut && min >= closes && min < closes + 30;
    const line = closing ? await after().catch((e) => { console.error('live', (e as Error).message); return 'none'; }) : 'none';
    if (!look && !open && !am && !pm) { if (!LIVE()) return out({ ok: true, idle: true }); const L = (await pending(at.getTime())).filter((x) => (!x.sent_at && at.getTime() - Date.parse(x.created_at) < 15 * 6e4) || (x.read_at && x.device === 'phone')); return out({ ok: true, idle: true, ...(line !== 'none' ? { line } : {}), ...(L.length ? await carry(L, await devices([...new Set(L.map((x) => x.user_id))]), at.getTime(), { true: () => null }, TOOLS) : {}) }); }

    const [holdings, quotes, trades, days, sync, companies, sun, page2, gone, users, set] = await Promise.all([
      get<Row[]>('holdings_now?select=book_id,ticker,leg,strike,expiry,qty,value,made&order=book_id,ticker,leg,strike,expiry&limit=1000'),
      get<Quote[]>('ticker_quotes_live?select=ticker,spot,day_change_pct,captured_at&limit=1000'),
      get<Trade[]>('market_live?select=symbol,regular_price,regular_change_pct,regular_time,pre_change_pct,ext_time&limit=1000'),
      get<{ book_id: string; value: number }[]>(`account_days?select=book_id,value&day=lt.${day}&order=day.desc&limit=12`),
      Promise.all(['S', 'N'].map((b) => get<{ finished_at: string }[]>(`ibkr_sync_runs?select=finished_at&book_id=eq.${b}&status=eq.success&order=finished_at.desc.nullslast&limit=1`).then((r) => [b, r[0]?.finished_at ?? null] as const))),
      get<{ ticker: string; name: string; rivals: string[] | null }[]>('companies?select=ticker,name,rivals&in_planner=is.false&limit=1000'),
      get<{ steps: Record<string, Plan[]> | null; z: string | null }[]>('pages?select=steps:data->steps,z:data->hedge->>z&book_id=eq.T&page=eq.sundial'),
      get<{ built_at: string }[]>('pages?select=built_at&book_id=eq.T&page=eq.now'),
      get<NonNullable<In['gone']>>(`trades?select=book_id,day,ticker,strike,expiry,qty&closed_via=eq.assigned&kind=eq.call&day=gte.${new Date(at.getTime() - 5 * 864e5).toISOString().slice(0, 10)}`),
      whom(),
      get<{ user_id: string; notify: Record<string, unknown> | null }[]>('user_settings?select=user_id,notify&limit=1000'),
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
    // one login has messages today, so its switches are the switches; with more than one each needs a memory of its own
    if (users.length > 1) throw new Error('more than one login: the rules keep one memory');
    const sw = switches(set.find((x) => x.user_id === users[0])?.notify), now = { ...f.now, on: sw }, r = next(now, kept.mem), co = new Map(now.companies.map((x) => [x.k, x]));
    const nums = (key: string, id?: string) => { const x = co.get(key), q = x?.calls.find((k) => k.id === id); return { min: now.min, total: round(now.total), qqq: round(now.qqq), age: round(now.age, 0), ...(x ? { pct: round(x.chg), share: round(x.share) } : {}), ...(q ? { px: round(q.px), strike: q.strike, under: round((q.strike / q.px - 1) * 100) } : {}), ...(x?.step && id === x.step.id ? { step: x.step.price } : {}) }; };
    const held = new Set(Object.keys(names)), opensAt = (kind: string, key: string) => (kind === 'ibkr' || kind === 'feed' || kind === 'all' || kind === 'morning' || kind === 'evening' ? '/now' : kind === 'hedge' ? '/sundial/forecast' : kind === 'step' ? '/sundial/coverage' : kind === 'ends' ? '/sundial' : held.has(key) ? `/sundial?open=${key}` : '/sundial');
    const L: { kind: string; ticker: string | null; title: string; body: string | null; opens: string; once_key: string; why: string | null; nums: unknown }[] = [];
    for (const m of r.send) L.push({ kind: m.kind, ticker: co.has(m.key) ? m.key : null, title: m.t, body: m.b || null, opens: opensAt(m.kind, m.key), once_key: `${day}|came|${m.kind}|${m.kind === 'near' || m.kind === 'above' ? m.key : m.id ?? m.key}|${m.kind === 'all' ? r.mem.all : m.kind === 'hedge' || m.kind === 'ibkr' || m.kind === 'feed' ? now.min : ''}`, why: null, nums: nums(m.key, m.id) });
    for (const m of r.skip) L.push({ kind: m.kind, ticker: co.has(m.key) ? m.key : null, title: m.t, body: m.b || null, opens: opensAt(m.kind, m.key), once_key: `${day}|held|${m.kind}|${m.key}|${m.why}`, why: m.why, nums: nums(m.key) });
    const quiet = (kind: string, x: { t: string; b: string } | null) => { if (x) L.push({ kind, ticker: null, title: x.t, body: x.b || null, opens: opensAt(kind, ''), once_key: `${day}|came|${kind}`, why: sw[SWITCH[kind]] ? null : 'switched off', nums: { min: now.min, total: kind === 'evening' ? round(now.total) : null, qqq: kind === 'evening' ? round(now.qqq) : null } }); return !!x; };
    const fresh = futures(trades.find((x) => x.symbol === 'NQ=F'), at.getTime()), early = before(trades.find((x) => x.symbol === 'QQQ'), at.getTime());
    const said = { am: am || look ? quiet('morning', morning(fresh, await dayOf(day, c?.kind === 'early_close' ? c.closes : null, names, holdings), early)) : false, pm: pm || look ? quiet('evening', evening(now.total, now.qqq)) : false };
    if (look) return out({ ok: true, look: true, open, now, rows: L, users: users.length, ms: Date.now() - t0 });

    const live = LIVE(), t = at.getTime(), D = live ? await devices(users) : [];
    if (L.length) await rest('notices?on_conflict=user_id,once_key', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' }, body: JSON.stringify(users.flatMap((user_id) => L.map((x) => ({ user_id, book_id: 'T', ...x, why: x.why ?? (live ? null : 'silent'), device: live && !x.why ? where(x.kind, D, t) : null })))) });
    const k: Kept = { mem: open ? r.mem : kept.mem, held: open ? f.held : {}, heldDay: day, morning: said.am ? day : kept.morning, evening: said.pm ? day : kept.evening }, text = JSON.stringify(k);
    if (text !== JSON.stringify(kept)) await rest('pages?on_conflict=book_id,page', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ book_id: 'S', page: MEMORY, data: k, stamp: String(at.getTime()), built_at: at.toISOString() }]) });
    // the memory is saved before anything leaves: a run that breaks here says a thing once, never twice. What did not leave goes with the next minute
    const S = sun[0]?.steps ?? null, ready = readyOf(S, names), steps = ready && new Set(Object.values(ready).map((x) => x.t)), hedge = !now.hedge.state ? null : now.hedge.state !== 'on' && now.hedge.state !== 'not needed', still = (n: Note) => (!open ? null : n.kind === 'step' ? (steps ? !!n.ticker && steps.has(n.ticker) : null) : n.kind === 'hedge' ? hedge : n.kind === 'ibkr' ? now.age >= 15 : n.kind === 'feed' ? (now.pageAge ?? 0) >= 5 || (now.built ?? 0) >= 12 : null);
    const c2 = live ? await carry(await pending(t), D, t, { true: still }, TOOLS) : {};
    // the line on the lock screen comes last, so it only follows what was really sent
    const l2 = live && open ? await liveLine(users[0], set.find((x) => x.user_id === users[0])?.notify, { t, day, min, opens, closes, ready, was: boughtOf(S), hedge, total: now.total }).catch((e) => { console.error('live', (e as Error).message); return 'none'; }) : line;
    return out({ ok: true, ...c2, ...(l2 !== 'none' ? { line: l2 } : {}), came: r.send.length, held: r.skip.length, users: users.length, ms: Date.now() - t0 });
  } catch (e) { console.error((e as Error).message); return out({ ok: false, error: (e as Error).message, ms: Date.now() - t0 }, 500); }
});
