/**
 * sunny-login: signing in on the web by approving it on the phone (Nik, 26 December 2026).
 * The web sends the email and gets a two digit number. The phone, where he is signed in, shows three numbers and he taps the
 * one the web shows (Nik, 28 December: one number and a button is approved too easily). The phone is never told which one is
 * right. A wrong tap ends the request. "No, this isn't me", or two wrong taps, stops every web request for that login for
 * 15 minutes. A request lasts two minutes, works once, and a new one ends the one before.
 *
 *   web    {do:'ask', email, key}      -> {id, no, secs}          the same answer whether or not the email is a client's
 *   web    {do:'poll', id, key}        -> {st:'waiting'} or {st:'yes', token}
 *   phone  {do:'waiting'}              -> {ask: null | {id, pick: [a, b, c], from}}   with his own sign-in
 *   phone  {do:'answer', id, no, key}  -> {st: 'yes' | 'wrong' | 'no' | 'over'}   no = the number he tapped, null = this isn't me
 *
 * `key` is a secret the browser (or the phone) made for itself. Only its hash is kept. verify_jwt is off because the web has
 * no sign-in yet: every branch checks for itself. No email is sent from here and no account is ever made here.
 */
const URL_ = Deno.env.get('SUPABASE_URL')!, SVC = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const LASTS = 120, GRACE = 60, WINDOW = 15 * 60, PER_EMAIL = 5, PER_PLACE = 15, SLOW = 900;
const OK = /^https:\/\/((www|next)\.)?sunnyfi\.co$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
type Row = Record<string, any>;

const enc = new TextEncoder(), hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
/** A hash nobody can turn back without the server's own key: for the browser's secret, the email and the place it came from. */
let mac: Promise<CryptoKey> | null = null;
const hash = async (kind: string, v: string) => hex(await crypto.subtle.sign('HMAC', await (mac ??= crypto.subtle.importKey('raw', enc.encode(SVC), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])), enc.encode(`sunny-login:${kind}:${v}`)));
const iso = (s = 0) => new Date(Date.now() + s * 1000).toISOString();
const head = { apikey: SVC, Authorization: `Bearer ${SVC}`, 'Content-Type': 'application/json' };
async function db(path: string, method = 'GET', body?: unknown, prefer = 'return=representation'): Promise<Row[]> {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { method, headers: { ...head, ...(method === 'GET' ? {} : { Prefer: prefer }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  if (!r.ok) throw new Error(`db ${method} ${path.split('?')[0]} ${r.status}`);
  const t = await r.text(); return t ? JSON.parse(t) : [];
}
const num = () => { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= 4294967280); return 10 + (a[0] % 90); };
const isKey = (k: unknown): k is string => typeof k === 'string' && /^[A-Za-z0-9_-]{32,128}$/.test(k), isId = (k: unknown): k is string => typeof k === 'string' && /^[0-9a-f-]{36}$/.test(k);
const log = (what: string, user_id: string | null, device_id: string | null, detail: Row) => db('login_log', 'POST', { what, user_id, device_id, detail }, 'return=minimal');

/** The person behind an email, only when that login has an account. Never makes one. Asks for the few members one by one: the
 *  whole list of logins fails on the real system, because one old login is blocked until "infinity", which that list cannot read. */
async function person(email: string): Promise<{ id: string; email: string } | null> {
  const ids = [...new Set((await db('book_members?select=user_id&limit=500')).map((x) => String(x.user_id)))];
  const L = await Promise.all(ids.map(async (id) => { const r = await fetch(`${URL_}/auth/v1/admin/users/${id}`, { headers: head }); if (!r.ok) { await r.body?.cancel(); console.error('member', r.status); return null; } return (await r.json()) as Row; }));
  const u = L.find((x) => x && String(x.email ?? '').toLowerCase() === email); if (!u) return null;
  return u.banned_until && !(Date.parse(u.banned_until) <= Date.now()) ? null : { id: u.id, email: u.email };
}
/** "Chrome on a Mac": what the browser says it is. The place is left out, we do not know it. */
function label(ua: string): string {
  const b = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\/|FxiOS/.test(ua) ? 'Firefox' : /Chrome\/|CriOS/.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'A browser';
  const o = /iPhone/.test(ua) ? 'an iPhone' : /iPad/.test(ua) ? 'an iPad' : /Android/.test(ua) ? 'an Android phone' : /Mac OS X|Macintosh/.test(ua) ? 'a Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'a Chromebook' : /Linux/.test(ua) ? 'Linux' : '';
  return o ? `${b} on ${o}` : b;
}

/** His phone is told at once, also when Sunny is closed there (sunny-notify, silent until its switch is on). In the background: the web's answer
 *  must not take longer for an email that has an account. The number is not in it. */
function tell(user: string, id: string) {
  const p = fetch(`${URL_}/functions/v1/sunny-notify`, { method: 'POST', headers: head, body: JSON.stringify({ do: 'web', user, id }), signal: AbortSignal.timeout(10_000) }).then((r) => r.body?.cancel()).catch((e) => console.error('tell', String(e)));
  // deno-lint-ignore no-explicit-any
  (globalThis as any).EdgeRuntime?.waitUntil?.(p);
}

async function ask(q: Row, req: Request): Promise<[number, Row]> {
  const email = String(q.email ?? '').trim().toLowerCase(); if (!/^\S+@\S+\.\S{2,}$/.test(email) || email.length > 200 || !isKey(q.key)) return [400, { error: 'bad' }];
  const from = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'none', [e, place] = await Promise.all([hash('email', email), hash('place', from)]), since = encodeURIComponent(iso(-WINDOW));
  const [a, b] = await Promise.all([db(`login_log?what=eq.web_ask&at=gt.${since}&detail->>e=eq.${e}&select=id&limit=${PER_EMAIL}`), db(`login_log?what=eq.web_ask&at=gt.${since}&detail->>p=eq.${place}&select=id&limit=${PER_PLACE}`)]);
  if (a.length >= PER_EMAIL || b.length >= PER_PLACE) return [429, { error: 'many' }];
  const [who] = await Promise.all([person(email), log('web_ask', null, null, { e, p: place })]);
  const no = num(), made: Row = { id: crypto.randomUUID(), no, secs: LASTS }; if (!who) return [200, made];
  const kh = await hash('computer', `${q.key}:${who.id}`), name = label(req.headers.get('user-agent') ?? '');
  const [dev] = await db('devices?on_conflict=key_hash', 'POST', { user_id: who.id, kind: 'computer', key_hash: kh, label: name, last_seen_at: iso() }, 'resolution=merge-duplicates,return=representation');
  // he said "this isn't me", or tapped a wrong number twice, a moment ago: for 15 minutes a request gets a number that leads nowhere
  const bad = await db(`login_log?user_id=eq.${who.id}&what=in.(web_no,web_wrong)&at=gt.${since}&select=what&limit=20`); if (bad.some((x) => x.what === 'web_no') || bad.length >= 2) return [200, made];
  await db(`login_requests?user_id=eq.${who.id}&answered_at=is.null&ends_at=gt.${encodeURIComponent(iso())}`, 'PATCH', { ends_at: iso() }, 'return=minimal');
  const [r] = await db('login_requests', 'POST', { user_id: who.id, device_id: dev.id, number: no, ends_at: iso(LASTS) });
  tell(who.id, r.id);
  return [200, { id: r.id, no, secs: LASTS }];
}

async function poll(q: Row): Promise<[number, Row]> {
  if (!isId(q.id) || !isKey(q.key)) return [400, { error: 'bad' }]; const wait: [number, Row] = [200, { st: 'waiting' }];
  const [r] = await db(`login_requests?id=eq.${q.id}&select=id,user_id,device_id,answer,answered_at,used_at`); if (!r?.device_id || r.answer !== 'yes' || r.used_at) return wait;
  const [d] = await db(`devices?id=eq.${r.device_id}&select=key_hash,blocked_at`); if (!d || d.key_hash !== (await hash('computer', `${q.key}:${r.user_id}`))) return wait;
  if (Date.parse(r.answered_at) < Date.now() - (LASTS + GRACE) * 1000) return wait;
  // once: whoever marks it used gets in, a second one finds it used
  const used = await db(`login_requests?id=eq.${r.id}&answer=eq.yes&used_at=is.null`, 'PATCH', { used_at: iso() }); if (used.length !== 1) return wait;
  const u = await fetch(`${URL_}/auth/v1/admin/users/${r.user_id}`, { headers: head }); if (!u.ok) throw new Error(`user ${u.status}`); const email = (await u.json()).email as string; if (!email) throw new Error('no email');
  const g = await fetch(`${URL_}/auth/v1/admin/generate_link`, { method: 'POST', headers: head, body: JSON.stringify({ type: 'magiclink', email }) }); if (!g.ok) throw new Error(`link ${g.status}`);
  const token = (await g.json()).hashed_token; if (!token) throw new Error('no token');
  await log('web_in', r.user_id, r.device_id, {});
  return [200, { st: 'yes', token }];
}

/** Who holds this sign-in. Asked from the sign-in service itself, so one that was ended does not count. */
async function me(req: Request): Promise<string | null> {
  const a = req.headers.get('authorization') ?? ''; if (!/^Bearer eyJ/.test(a)) return null;
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: SVC, Authorization: a } }); if (!r.ok) { await r.body?.cancel(); return null; }
  return (await r.json()).id ?? null;
}
/** The right number and two others, always the same three in the same order for one request. No two begin or end alike. */
async function three(id: string, no: number): Promise<number[]> {
  const h = await hash('pick', id), L = [no]; for (let i = 0; L.length < 3 && i < 5000; i++) { const x = 10 + ((parseInt(h.slice(0, 8), 16) + i * 37) % 90); if (L.every((y) => y % 10 !== x % 10 && Math.floor(y / 10) !== Math.floor(x / 10))) L.push(x); }
  const at = parseInt(h.slice(8, 16), 16) % 3, two = L.slice(1); two.splice(at, 0, no); return two;
}
const open = (uid: string) => `login_requests?user_id=eq.${uid}&answered_at=is.null&ends_at=gt.${encodeURIComponent(iso())}`;
async function waiting(uid: string): Promise<[number, Row]> {
  const [r] = await db(`${open(uid)}&select=id,number,device_id,asked_at&order=asked_at.desc&limit=1`); if (!r) return [200, { ask: null }];
  const [d] = r.device_id ? await db(`devices?id=eq.${r.device_id}&select=label`) : [];
  return [200, { ask: { id: r.id, pick: await three(r.id, r.number), from: d?.label ?? 'A browser' } }];
}
async function answer(uid: string, q: Row): Promise<[number, Row]> {
  if (!isId(q.id) || !(q.no === null || Number.isInteger(q.no)) || !isKey(q.key)) return [400, { error: 'bad' }];
  const kh = await hash('phone', `${q.key}:${uid}`), [ph] = await db('devices?on_conflict=key_hash', 'POST', { user_id: uid, kind: 'phone', key_hash: kh, label: String(q.label ?? 'iPhone').slice(0, 60), last_seen_at: iso() }, 'resolution=merge-duplicates,return=representation');
  // one tap, one answer: the right number says yes and only then, anything else closes the request for good
  const by = { answered_at: iso(), answered_from: ph.id }, at = `${open(uid)}&id=eq.${q.id}`;
  const [y] = q.no === null ? [] : await db(`${at}&number=eq.${q.no}`, 'PATCH', { ...by, answer: 'yes' }), [r] = y ? [y] : await db(at, 'PATCH', { ...by, answer: 'no' }); if (!r) return [200, { st: 'over' }];
  const st = y ? 'yes' : q.no === null ? 'no' : 'wrong';
  if (r.device_id && st !== 'wrong') await db(`devices?id=eq.${r.device_id}`, 'PATCH', y ? { approved_at: iso(), approved_from: ph.id, blocked_at: null } : { blocked_at: iso() }, 'return=minimal');
  await log(`web_${st}`, uid, r.device_id, { from: ph.id });
  return [200, { st }];
}

Deno.serve(async (req) => {
  const o = req.headers.get('origin') ?? '', cors: Record<string, string> = OK.test(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } : { Vary: 'Origin' };
  const say = ([status, b]: [number, Row]) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors }); if (req.method !== 'POST') return say([405, { error: 'post' }]);
  const t0 = Date.now(), q = (await req.json().catch(() => null)) as Row | null; if (!q) return say([400, { error: 'bad' }]);
  try {
    if (q.do === 'ask') {
      // an email nobody has takes as long as a real one
      const a = await ask(q, req).catch((e) => { console.error('ask', String(e)); return [500, { error: 'server' }] as [number, Row]; }); await new Promise((r) => setTimeout(r, Math.max(0, SLOW - (Date.now() - t0)))); return say(a);
    }
    if (q.do === 'poll') return say(await poll(q));
    if (q.do === 'waiting' || q.do === 'answer') { const uid = await me(req); if (!uid) return say([401, { error: 'sign in' }]); return say(q.do === 'waiting' ? await waiting(uid) : await answer(uid, q)); }
    return say([400, { error: 'bad' }]);
  } catch (e) { console.error(String(q.do), String(e)); return say([500, { error: 'server' }]); }
});
