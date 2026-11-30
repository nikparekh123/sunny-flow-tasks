/**
 * sunny-research: the Research tab's data (handoff 2026-11-29-research README §4). One document per idea, SpaceX first.
 *
 *   POST {mode:'build'}            cron, every 15 min: the function builds on weekdays 6 AM to 10 PM New York only
 *                                  (`force: true` builds any time). Reads SpaceX's press releases and events, SEC
 *                                  filings, the shareholder question portal, the launch record (hourly), the closes and
 *                                  the options; re-checks the breakers; pushes once when one changes state; keeps the
 *                                  document in research_docs.
 *   POST {ideas:true}              a signed-in member: the ideas list (one card per idea), tripped first.
 *   POST {idea:'spacex'}           a signed-in member: the whole document, with the live price laid over it, the
 *                                  holding lines of the caller's own books, and Links and notes.
 *
 * The page does no maths: every number goes out as a display string, with a raw value only where a mark needs one.
 *
 * ⚠ DEPLOY WITH verify_jwt = false: the scheduler sends x-cron-key (vault cron_secret), not a JWT; the function checks
 * the caller itself (cron key, or a signed-in member of a book).
 */
import * as X from './spacex.ts';
import { peer, type Peer } from './peers.ts';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const SK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const THETA_URL = Deno.env.get('THETA_URL') ?? '';
const THETA_KEY = Deno.env.get('THETA_PROXY_KEY') ?? '';
const BUILD = '2026-11-30.1';
const NIK = '85dd190f-9381-4acf-b123-7f1f6f778947';   // Research's pushes go to Nik's phones (as Sundial's)
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-key, x-admin-key' };
const json = (s: number, b: unknown) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
type Row = Record<string, any>;
const UA_WEB = { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15' };
const UA_SEC = { 'User-Agent': 'sunny-research script' };
const CIK = '0001181412';
const T = 'SPCX';

// ── the database ──
const db = async (path: string): Promise<Row[]> => {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: { apikey: SK, Authorization: `Bearer ${SK}` } });
  if (!r.ok) { await r.body?.cancel(); return []; }
  return await r.json();
};
const send = async (method: string, path: string, body: unknown, prefer = 'return=minimal') => {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { method, headers: { apikey: SK, Authorization: `Bearer ${SK}`, 'Content-Type': 'application/json', Prefer: prefer }, body: JSON.stringify(body) });
  const ok = r.ok; await r.body?.cancel(); return ok;
};
const getJ = async (url: string, headers: Record<string, string>, ms = 15_000): Promise<any> => {
  const r = await fetch(url, { headers, signal: AbortSignal.timeout(ms) }).catch(() => null);
  if (!r || !r.ok) { await r?.body?.cancel(); return null; }
  return await r.json().catch(() => null);
};

// ── words: New York dates and times, money ──
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function ny(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(d).map((x) => [x.type, x.value]));
  const day = `${p.year}-${p.month}-${p.day}`, h = Number(p.hour) % 24, m = Number(p.minute);
  return { day, mins: h * 60 + m, wd: new Date(day + 'T12:00:00Z').getUTCDay(), time: `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}` };
}
const md = (day: string) => `${MON[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;
const wmd = (day: string) => `${WD[new Date(day + 'T12:00:00Z').getUTCDay()]} ${md(day)}`;
const addDays = (d: string, n: number) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86_400_000);
const money = (x: number) => {
  const a = Math.abs(x), s = x < 0 ? '−' : '';
  if (a >= 1e12) return `${s}$${(a / 1e12).toFixed(2)}T`;
  if (a >= 1e9) return `${s}$${a >= 50e9 ? Math.round(a / 1e9) : String(+(a / 1e9).toFixed(1))}B`;
  if (a >= 1e6) return `${s}$${Math.round(a / 1e6)}M`;
  return `${s}$${Math.round(a).toLocaleString('en-US')}`;
};
/** "Nov 24 to 30", or "Nov 28 to Dec 4" across a month. */
const span = (a: string, b: string) => (a.slice(0, 7) === b.slice(0, 7) ? `${md(a)} to ${Number(b.slice(8, 10))}` : `${md(a)} to ${md(b)}`);
/** A one-line cut at a word, with an ellipsis. */
/** SEC's filer names read as people write them: "FOUNDERS FUND II LP" → "Founders Fund II LP", "Gracias Antonio J." → "Antonio J. Gracias". */
const filerName = (s: string) => {
  const t = s.replace(/\s+/g, ' ').trim();
  const corp = /\b(LP|L\.P\.|LLC|INC|CORP|LTD|FUND|CAPITAL|TRUST|MANAGEMENT|PARTNERS|GROUP|HOLDINGS|ADVISORS|BANK|CO)\b/i.test(t);
  const tc = (w: string) => (/^(LP|LLC|II|III|IV|L\.P\.)$/i.test(w) ? w.toUpperCase() : w.length <= 2 && w.endsWith('.') ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
  const words = t.split(' ').map((w) => (w === w.toUpperCase() ? tc(w) : w));
  return corp || words.length < 2 ? words.join(' ') : [...words.slice(1), words[0]].join(' ');
};
const pct1 = (x: number) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(1)}%`;
const mult = (x: number) => `${x >= 10 ? Math.round(x) : x.toFixed(1)}x`;
/** Trend lines (handoff 2026-11-30 §8, Sunny draws them): a least-squares line through the points at `idx` that exist;
    none under two points. */
function fit(n: (number | null)[], idx: number[]) {
  const P = idx.filter((i) => n[i] != null);
  if (P.length < 2) return null;
  const mx = P.reduce((a, i) => a + i, 0) / P.length, my = P.reduce((a, i) => a + n[i]!, 0) / P.length;
  let sxx = 0, sxy = 0;
  for (const i of P) { sxx += (i - mx) ** 2; sxy += (i - mx) * (n[i]! - my); }
  const b = sxx ? sxy / sxx : 0, a = my - b * mx;
  return { P, at: (i: number) => a + b * i };
}
/** A trend value written like the last real figure it follows ("$7.6B" with 7.56 behind it, at 11.4 → "$11.5B"). */
function like(ref: string, rn: number, v: number): string {
  const m = /^([^\d]*?)([\d,]*\.?\d+)(.*)$/.exec(ref);
  if (!m || !rn) return '';
  const pre = m[1].replace('−', ''), num = parseFloat(m[2].replaceAll(',', '')), dec = (m[2].split('.')[1] ?? '').length;
  const x = Math.abs(v) * num / Math.abs(rn);
  const t = /,/.test(m[2]) || x >= 10000 ? x.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : x.toFixed(dec);
  return (v < 0 ? '−' : '') + pre + t + m[3];
}
const nextQ = (l: string) => { const m = /Q(\d) (\d{4})/.exec(l); if (!m) return 'next quarter'; const q = +m[1] + 1; return q > 4 ? `Q1 ${+m[2] + 1}` : `Q${q} ${m[2]}`; };
const n0 = (x: number) => Math.round(x).toLocaleString('en-US');
const plain = (s: string) => {
  // a shouted headline in sentence case ("SPACEX SECURES $40 BILLION ..." → "SpaceX secures $40 billion ...")
  const t = s.replace(/\s+/g, ' ').trim();
  if (t !== t.toUpperCase()) return t;
  const low = t.toLowerCase().replace(/\bspacex\b/g, 'SpaceX').replace(/\bgpu\b/g, 'GPU').replace(/\bq([1-4])\b/g, 'Q$1');
  return low.charAt(0).toUpperCase() + low.slice(1);
};

// ── who may call ──
async function caller(req: Request): Promise<{ cron: boolean; books: string[] } | null> {
  const cron = Deno.env.get('CRON_SECRET');
  if (cron && (req.headers.get('x-cron-key') === cron || req.headers.get('x-admin-key') === cron)) return { cron: true, books: ['S', 'N'] };
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) return null;
  const u = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: ANON, Authorization: auth } });
  if (!u.ok) { await u.body?.cancel(); return null; }
  const uid = String((await u.json())?.id ?? '');
  if (!uid) return null;
  const m = await db(`book_members?user_id=eq.${uid}&select=book_id`);
  const books = [...new Set(m.map((r) => String(r.book_id)))];
  return books.length ? { cron: false, books } : null;
}

// ── the feeds ──
interface Feed { src: string; key: string; at: string; line: string; tone: string; tag: string; big: boolean; source: string; url: string | null }
/** SpaceX's press releases (Q4 IR JSON): every release, tagged Fact. Results, financings and big money are big. */
async function pressReleases(): Promise<Feed[]> {
  const j = await getJ('https://ir.spacex.com/feed/PressRelease.svc/GetPressReleaseList?LanguageId=1&bodyType=0&pressReleaseDateFilter=3&pageSize=20&pageNumber=0&includeTags=true&year=-1', UA_WEB);
  const L: Row[] = j?.GetPressReleaseListResult ?? [];
  return L.map((x) => {
    const m = String(x.PressReleaseDate ?? '').match(/(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/);
    const at = m ? nyToUtc(`${m[3]}-${m[1]}-${m[2]}`, Number(m[4]), Number(m[5])) : new Date().toISOString();
    const h = plain(String(x.Headline ?? ''));
    const link = String(x.LinkToDetailPage ?? '');
    return { src: 'pr', key: String(x.PressReleaseId ?? x.WorkflowId ?? h), at, line: h, tone: 'neutral', tag: 'Fact',
      big: /results|billion|financing|bond|acquir|merger/i.test(h), source: 'SpaceX press release', url: link ? (link.startsWith('http') ? link : `https://ir.spacex.com${link}`) : null };
  }).filter((f) => f.line);
}
/** New York wall time to UTC (EST/EDT by the date). */
function nyToUtc(day: string, h: number, m: number): string {
  for (const off of [5, 4]) {
    const d = new Date(`${day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`); d.setUTCHours(d.getUTCHours() + off);
    const n = ny(d); if (n.day === day && n.mins === h * 60 + m) return d.toISOString();
  }
  return new Date(`${day}T12:00:00Z`).toISOString();
}
/** SpaceX's events (earnings dates, conferences): one Fact line when an event first appears, dated when seen. */
async function events(nowIso: string, today: string): Promise<Feed[]> {
  const j = await getJ('https://ir.spacex.com/feed/Event.svc/GetEventList?LanguageId=1&eventSelection=3&eventDateFilter=3&includeTags=true&pageSize=20&pageNumber=0&year=-1', UA_WEB);
  const L: Row[] = j?.GetEventListResult ?? [];
  return L.map((x) => {
    const m = String(x.StartDate ?? '').match(/(\d\d)\/(\d\d)\/(\d{4}) (\d\d):(\d\d)/);
    const day = m ? `${m[3]}-${m[1]}-${m[2]}` : '';
    const time = m && (Number(m[4]) || Number(m[5])) ? ` at ${((Number(m[4]) + 11) % 12) + 1}:${m[5]} ${Number(m[4]) < 12 ? 'AM' : 'PM'}` : '';
    const link = String(x.LinkToDetailPage ?? '');
    return { day, f: { src: 'event', key: String(x.EventId ?? x.WorkflowId ?? x.Title), at: nowIso, line: `SpaceX sets ${plain(String(x.Title ?? 'an event'))} for ${wmd(day)}${time}`,
      tone: 'neutral', tag: 'Fact', big: /earnings|results/i.test(String(x.Title)), source: 'SpaceX events', url: link ? `https://ir.spacex.com${link}` : null } };
  }).filter((e) => e.day && e.day >= today).map((e) => e.f);
}
/** SEC filings (data.sec.gov submissions; the archive itself needs a contact header, asked in QUESTIONS R10). */
async function secFilings(): Promise<{ feed: Feed[]; form4: Row[]; g13: Row[]; tenQ: Row | null }> {
  const j = await getJ(`https://data.sec.gov/submissions/CIK${CIK}.json`, UA_SEC);
  const r = j?.filings?.recent; if (!r) return { feed: [], form4: [], g13: [], tenQ: null };
  const rows: Row[] = r.form.map((f: string, i: number) => ({ form: f, date: r.filingDate[i], acc: r.accessionNumber[i], doc: r.primaryDocument[i], items: r.items?.[i] ?? '', accepted: r.acceptanceDateTime?.[i] ?? '' }));
  const url = (x: Row) => `https://www.sec.gov/Archives/edgar/data/${Number(CIK)}/${String(x.acc).replaceAll('-', '')}/${String(x.doc).replace(/^xsl[^/]+\//, '')}`;
  const item8k = (it: string) => /2\.02/.test(it) ? 'quarterly results' : /5\.02/.test(it) ? 'a change of directors or officers' : /1\.01|2\.03/.test(it) ? 'a new agreement or financing'
    : /5\.07/.test(it) ? 'a shareholder vote' : /1\.02/.test(it) ? 'an agreement ended' : 'other news';
  const line = (x: Row): [string, boolean] | null => {
    const f = String(x.form);
    if (f === '8-K') return [`SpaceX files an 8-K: ${item8k(String(x.items))}`, /2\.02|1\.01|2\.03|1\.02/.test(String(x.items))];
    if (f === '10-Q') return ['SpaceX files its quarterly report (10-Q)', true];
    if (f === '10-K') return ['SpaceX files its annual report (10-K)', true];
    if (f === '4' || f === '4/A') return ['An insider reports a trade (Form 4)', false];
    if (f === '144') return ['An insider files a plan to sell (Form 144)', false];
    if (f === '3') return ['A new insider files Form 3', false];
    if (/^SCHEDULE 13[DG]/.test(f) || /^SC 13[DG]/.test(f)) return [`A large holder files a ${f.replace('SCHEDULE ', '').replace('SC ', '')}`, false];
    if (f === 'S-8') return ['SpaceX registers shares for staff plans (S-8)', false];
    if (/^424B/.test(f) || f === 'S-1' || f === 'S-3') return ['SpaceX files an offering document', true];
    return null;
  };
  const feed: Feed[] = [];
  for (const x of rows.slice(0, 60)) {
    const l = line(x); if (!l) continue;
    const m = String(x.accepted).match(/^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)/);
    feed.push({ src: 'sec', key: String(x.acc), at: m ? new Date(x.accepted).toISOString() : `${x.date}T21:00:00.000Z`, line: l[0], tone: 'neutral', tag: 'Fact', big: l[1],
      source: `SEC ${String(x.form).replace('SCHEDULE ', '')}`, url: url(x) });
  }
  return { feed, form4: rows.filter((x) => x.form === '4' || x.form === '4/A' || x.form === '144').slice(0, 12).map((x) => ({ ...x, url: url(x) })),
    g13: rows.filter((x) => /13G|13D/.test(String(x.form))).slice(0, 12).map((x) => ({ ...x, url: url(x) })), tenQ: rows.find((x) => x.form === '10-Q') ?? null };
}
/** Who filed each 13G (SEC full-text search names the filer; the submissions list does not). */
async function filers(accs: string[]): Promise<Map<string, string>> {
  const j = await getJ(`https://efts.sec.gov/LATEST/search-index?ciks=${CIK}&forms=SCHEDULE%2013G,SCHEDULE%2013G/A,SC%2013G,SC%2013G/A,4,4/A`, UA_SEC);
  const m = new Map<string, string>();
  for (const h of j?.hits?.hits ?? []) {
    const acc = String(h._id ?? '').split(':')[0];
    const who = (h._source?.display_names ?? []).map((s: string) => s.replace(/\s*\(CIK.*$/, '').trim()).find((s: string) => !/SPACE EXPLORATION/i.test(s));
    if (acc && who) m.set(acc, who);
  }
  return accs.length ? m : m;
}
/** The shareholder question portal: the latest call's questions by votes (plain text, never answers). */
async function portal(): Promise<Row | null> {
  const evs: Row[] = (await getJ('https://questiontime.ir.spacex.com/api/events', UA_WEB)) ?? [];
  const ev = evs.filter((e) => e.slug).sort((a, b) => String(b.callDate).localeCompare(String(a.callDate)))[0];
  if (!ev) return null;
  const j = await getJ(`https://questiontime.ir.spacex.com/api/events/${ev.slug}/questions`, UA_WEB);
  if (!j?.event) return null;
  const qs: Row[] = (j.questions ?? []).filter((q: Row) => q.body && q.status !== 'hidden');
  return { event: { slug: ev.slug, title: j.event.title, callDate: j.event.callDate, closeAt: j.event.questionsCloseAt, status: j.event.status, accepting: !!j.event.acceptingQuestions, stats: j.event.stats },
    top: qs.sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0)).slice(0, 10).map((q) => ({ t: String(q.body).replace(/\s+/g, ' ').trim().slice(0, 400), votes: Number(q.votes) || 0, took: !!q.selectedForWebcastAt })) };
}
/** Launches this quarter and last (The Space Devs' record; 15 calls an hour free, so the build asks at most hourly). */
async function launches(today: string): Promise<Row | null> {
  const q0 = `${today.slice(0, 4)}-${String(Math.floor((Number(today.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;
  const count = async (a: string, b: string) => (await getJ(`https://ll.thespacedevs.com/2.2.0/launch/previous/?lsp__name=SpaceX&net__gte=${a}&net__lt=${b}&limit=1&mode=list`, UA_WEB))?.count ?? null;
  const qn = Number(today.slice(5, 7)), y = Number(today.slice(0, 4));
  const pq = qn <= 3 ? `${y - 1}-10-01` : `${y}-${String(Math.floor((qn - 1) / 3) * 3 - 2).padStart(2, '0')}-01`;
  const [now, last] = await Promise.all([count(q0, addDays(today, 1)), count(pq, q0)]);
  // both counts or neither: a rate-limited call must never move a breaker (30 Nov: a missing count flipped Launches to clear)
  if (now == null || last == null) return null;
  const qEnd = addDays(qn >= 10 ? `${y + 1}-01-01` : `${y}-${String(Math.floor((qn - 1) / 3) * 3 + 4).padStart(2, '0')}-01`, 0);
  const span = daysBetween(q0, qEnd), gone = daysBetween(q0, today) + 1;
  return { q0, now, last, pace: Math.round(now * span / Math.max(1, gone)), at: new Date().toISOString() };
}
/** The options' expected move for the week (the straddle a week out, at the mid) and the last 8 real weekly moves. */
async function weekly(today: string): Promise<Row> {
  const closes = await db(`daily_closes?ticker=eq.${T}&date=gte.${addDays(today, -90)}&select=date,close_price&order=date.asc`);
  // Friday (or the week's last) close of each week, then the moves between them
  const byWeek = new Map<string, { d: string; c: number }>();
  for (const r of closes) {
    const d = String(r.date), w = new Date(d + 'T12:00:00Z'); if (w.getUTCDay() === 0 || w.getUTCDay() === 6) continue;
    const mon = addDays(d, -((w.getUTCDay() + 6) % 7));
    byWeek.set(mon, { d, c: Number(r.close_price) });
  }
  const wk = [...byWeek.values()].filter((x) => x.d < today || ny(new Date()).mins >= 16 * 60);
  const moves = wk.slice(1).map((x, i) => ({ wk: md(x.d), v: Math.round(Math.abs(x.c / wk[i].c - 1) * 1000) / 10 })).slice(-8);
  let exp: number | null = null;
  if (THETA_URL) {
    const th = async (p: string) => { const r = await fetch(`${THETA_URL}${p}&format=json`, { headers: { 'x-proxy-key': THETA_KEY }, signal: AbortSignal.timeout(15_000) }).catch(() => null); if (!r || !r.ok) { await r?.body?.cancel(); return []; } return ((await r.json())?.response ?? []) as Row[]; };
    const exps = [...new Set((await th(`/v3/option/list/expirations?symbol=${T}`)).map((x) => String(x.expiration ?? x.date ?? '')).map((e) => (e.includes('-') ? e : `${e.slice(0, 4)}-${e.slice(4, 6)}-${e.slice(6, 8)}`)))].sort();
    const ex = exps.find((e) => e >= addDays(today, 5) && new Date(e + 'T12:00:00Z').getUTCDay() === 5) ?? exps.find((e) => e >= addDays(today, 5));
    const S = Number((await db(`ticker_quotes?ticker=eq.${T}&select=spot&order=captured_at.desc&limit=1`))[0]?.spot) || 0;
    if (ex && S) {
      const q = (await th(`/v3/option/snapshot/quote?symbol=${T}&expiration=${ex.replaceAll('-', '')}`)).filter((r) => r.data?.[0])
        .map((r) => ({ K: Number(r.contract.strike), put: String(r.contract.right).toLowerCase() !== 'call', mid: Number(r.data[0].bid) > 0 && Number(r.data[0].ask) > 0 ? (Number(r.data[0].bid) + Number(r.data[0].ask)) / 2 : null }));
      const K = [...new Set(q.map((x) => x.K))].sort((a, b) => Math.abs(a - S) - Math.abs(b - S))[0];
      const c = q.find((x) => x.K === K && !x.put)?.mid, p = q.find((x) => x.K === K && x.put)?.mid;
      if (c && p) {
        // the straddle covers the days to that expiry; scaled to five sessions
        const td = Math.max(1, Math.round(daysBetween(today, ex) * 5 / 7));
        exp = Math.round((c + p) / S * Math.sqrt(5 / td) * 1000) / 10;
      }
    }
  }
  return { moves, exp, at: new Date().toISOString() };
}
/** Each book's holding in the idea: shares, and bought calls more than 150 days out (the long legs, not the weeklies). */
/** The peers' multiples, once a week (their filings change quarterly; the close moves the EV): last close from Theta,
    the rest from their SEC filings. A peer that does not answer keeps last week's figures. */
async function peers(today: string, prev: Row | null): Promise<Row> {
  if (prev && Date.now() - Date.parse(prev.at) < 7 * 86_400_000 && Object.keys(prev.list ?? {}).length === Object.keys(X.PEERS).length) return prev;
  const ymd = (d: string) => d.replaceAll('-', '');
  const close = async (t: string) => {
    if (!THETA_URL) return null;
    const r = await fetch(`${THETA_URL}/v3/stock/history/eod?symbol=${t}&start_date=${ymd(addDays(today, -14))}&end_date=${ymd(today)}&format=json`, { headers: { 'x-proxy-key': THETA_KEY }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
    if (!r || !r.ok) { await r?.body?.cancel(); return null; }
    const rows: Row[] = (await r.json())?.response ?? [];
    const c = Number(rows.at(-1)?.close);
    return c > 0 ? c : null;
  };
  const list: Record<string, Peer> = { ...(prev?.list ?? {}) };
  for (const [t, p] of Object.entries(X.PEERS)) {
    const px = await close(t);
    const x = px ? await peer(t, p.cik, px).catch(() => null) : null;
    if (x) list[t] = x;
  }
  return { at: new Date().toISOString(), list };
}

async function holdings(today: string): Promise<Record<string, { d: string; priv: string }>> {
  const out: Record<string, { d: string; priv: string }> = {};
  const who: Record<string, string> = { S: 'Sunny', N: 'Nicolay' };
  for (const b of ['S', 'N']) {
    const pos = await db(`positions?book_id=eq.${b}&ticker=eq.${T}&status=eq.open&select=quantity`);
    const sh = pos.reduce((a, r) => a + Number(r.quantity || 0), 0);
    const snap = await db(`home_snapshot?book_id=eq.${b}&select=legs:payload->legs`);
    const legs: Row[] = (snap[0]?.legs ?? []).filter((l: Row) => l.ticker === T && l.side === 'bought' && l.type === 'call' && daysBetween(today, String(l.expiry)) > 150);
    const byEx = new Map<string, number>();
    for (const l of legs) byEx.set(String(l.expiry), (byEx.get(String(l.expiry)) ?? 0) + Number(l.n));
    const calls = [...byEx.entries()].sort().map(([e, n]) => `${n} ${MON[Number(e.slice(5, 7)) - 1]} ${e.slice(0, 4)} ${n === 1 ? 'call' : 'calls'}`);
    if (!sh && !calls.length) continue;
    out[b] = { d: [who[b], sh ? `${n0(sh)} shares` : '', ...calls].filter(Boolean).join(' · '), priv: [who[b], sh ? '••• shares' : '', calls.length ? '••• calls' : ''].filter(Boolean).join(' · ') };
  }
  return out;
}

// ── the breakers: this quarter's reads, the auto ones re-checked here ──
function breakers(l: Row | null, checkedAt: string, prev: Map<string, Row>): (X.Breaker & { meta: string })[] {
  const nowT = ny(new Date(checkedAt));
  return X.BREAKERS.map((b) => {
    const o = { ...b };
    // no complete count: the last state and its line stand (never let a missing feed move a breaker)
    if (b.k === 'cad' && (!l || l.last == null) && prev.get('cad')) { o.state = prev.get('cad')!.state; o.check = prev.get('cad')!.line ?? b.check; }
    if (b.k === 'cad' && l && l.last != null) {
      // Launches: watching while this quarter's pace runs under last quarter's count; tripped only when a closed quarter
      // falls (the quarterly report says so; this is the early read). The checked line says what was counted.
      const below = l.last != null && l.pace < l.last;
      o.check = `${l.now} so far this quarter, a pace of about ${l.pace} against ${l.last ?? 'last quarter'} · 44, 40, 38, 35 before`;
      o.state = below ? 'watch' : 'clear';
      o.short = below ? `Launches on pace for about ${l.pace} this quarter, under ${l.last}` : b.short;
    }
    return { ...o, meta: o.auto ? `Auto · checked ${nowT.time}` : `Checked by hand · last ${md(b.checked)}` };
  });
}
const ORD = ['trip', 'watch', 'clear'];

// ── the build ──
async function build(force: boolean) {
  const now = new Date(), n = ny(now);
  if (!force && (n.wd === 0 || n.wd === 6 || n.mins < 6 * 60 || n.mins > 22 * 60)) return { skipped: 'outside 6 AM to 10 PM on weekdays' };
  const nowIso = now.toISOString(), today = n.day;
  const prev = (await db(`research_docs?idea=eq.spacex&select=doc`))[0]?.doc ?? null;
  const [pr, ev, sec, qa, wk, hold] = await Promise.all([pressReleases(), events(nowIso, today), secFilings(), portal(), weekly(today), holdings(today)]);
  // launches: hourly at most (the record allows 15 calls an hour)
  let ln: Row | null = prev?.raw?.launches ?? null;
  if (!ln || ln.last == null || Date.now() - Date.parse(ln.at) > 55 * 60_000) ln = (await launches(today)) ?? ln;
  const g13 = await filers(sec.g13.map((x) => String(x.acc)));
  const pe = await peers(today, prev?.raw?.peers ?? null);
  const qpx: Record<string, number> = {};
  for (const x of X.QEND) {
    const r = (await db(`daily_closes?ticker=eq.${T}&date=lte.${x.end}&date=gte.2026-06-12&select=date,close_price&order=date.desc&limit=1`))[0];
    if (r && Number(r.close_price) > 0) qpx[x.end] = Number(r.close_price);
  }

  // feed rows, kept once (the first sighting's time stays)
  const feed = [...pr, ...ev, ...sec.feed];
  if (feed.length) await send('POST', 'research_feed?on_conflict=idea,src,key', feed.map((f) => ({ idea: 'spacex', ...f })), 'resolution=ignore-duplicates,return=minimal');

  // breakers: compare with the last state; one push when one changes
  const was = new Map((await db(`research_breakers?idea=eq.spacex&select=k,state,since,line`)).map((r) => [String(r.k), r]));
  const br = breakers(ln, nowIso, was);
  const pushes: Promise<unknown>[] = [];
  for (const b of br) {
    const w = was.get(b.k);
    if (!w || w.state !== b.state) {
      // the first sighting of a state the quarter's report set dates from that report; any change after it from now
      const seeded = X.BREAKERS.find((x) => x.k === b.k)!;
      const since = !w && b.state === seeded.state ? `${seeded.checked}T20:00:00.000Z` : nowIso;
      await send('POST', 'research_breakers?on_conflict=idea,k', [{ idea: 'spacex', k: b.k, state: b.state, since, checked_at: nowIso, line: b.check }], 'resolution=merge-duplicates,return=minimal');
      // no push on the very first sighting (the states seeded from the Q3 report are not news), nor for a clear
      if (w && b.state !== 'clear') {
        const title = b.state === 'trip' ? 'SpaceX breaker tripped' : 'SpaceX breaker watching';
        pushes.push(send('POST', 'alert_dispatch?on_conflict=dedup_key', [{ category: 'research', dedup_key: `research:spacex:${b.k}:${b.state}:${today}`, ticker: T, title, body: b.state === 'trip' ? b.check : b.short,
          deep_link: 'sunny://research/spacex', book_id: 'S', meta: { user_id: NIK, src: 'research' } }], 'resolution=ignore-duplicates,return=minimal'));
      }
    } else await send('PATCH', `research_breakers?idea=eq.spacex&k=eq.${b.k}`, { checked_at: nowIso, line: b.check });
  }
  await Promise.all(pushes);
  const since = new Map((await db(`research_breakers?idea=eq.spacex&select=k,since`)).map((r) => [String(r.k), String(r.since)]));

  const raw = { qpx, peers: pe, launches: ln, weekly: wk, portal: qa, form4: sec.form4, g13: sec.g13.map((x) => ({ ...x, who: g13.get(String(x.acc)) ?? null })), hold, breakers: br.map((b) => ({ ...b, since: since.get(b.k) ?? nowIso })), built: nowIso };
  const doc = { raw, build: BUILD };
  await send('POST', 'research_docs?on_conflict=idea', [{ idea: 'spacex', doc, built_at: nowIso, build: BUILD }], 'resolution=merge-duplicates,return=minimal');
  return { built: nowIso, feed: feed.length, launches: ln, breakers: br.map((b) => `${b.k}:${b.state}`) };
}

// ── the page: the document with the live price, the caller's holdings, Links and notes, every string worked out ──
const TONES: Record<string, string> = { helps: 'Helps', hurts: 'Hurts', neutral: 'Neutral', watch: 'Watching' };
async function page(books: string[]) {
  const d = (await db(`research_docs?idea=eq.spacex&select=doc,built_at`))[0];
  if (!d) return null;
  const raw = d.doc.raw as Row, n = ny(new Date()), today = n.day;
  const q = (await db(`ticker_quotes?ticker=eq.${T}&select=spot,day_change_pct,captured_at&order=captured_at.desc&limit=1`))[0];
  const S = Number(q?.spot) || 0, chg = Number(q?.day_change_pct) || 0, V = S * X.SHARES;
  const builtT = ny(new Date(d.built_at));

  // breakers
  const br: Row[] = [...raw.breakers].sort((a, b) => ORD.indexOf(a.state) - ORD.indexOf(b.state));
  const nt = br.filter((b) => b.state === 'trip').length, nw = br.filter((b) => b.state === 'watch').length, nc = br.length - nt - nw;
  const st = nt ? 'trip' : nw ? 'watch' : 'clear';
  const lead = br[0];
  const tripB = br.find((b) => b.state === 'trip');
  const stAt = lead && lead.state !== 'clear' ? ny(new Date(lead.since)) : null;

  // this week: the last 7 days, newest first, grouped by day
  const from = addDays(today, -6);
  const items = await db(`research_feed?idea=eq.spacex&at=gte.${from}T00:00:00Z&select=src,key,at,line,tone,tag,big,source,url,was&order=at.desc&limit=60`);
  const days = new Map<string, Row[]>();
  for (const it of items) { const t = ny(new Date(it.at)); const k = t.day; if (!days.has(k)) days.set(k, []); days.get(k)!.push({ k: `${it.src}:${it.key}`, line: it.line, tone: it.tone, tw: TONES[it.tone] ?? 'Neutral', tag: it.tag, big: !!it.big, src: it.source, at: it.src === 'event' ? 'Seen ' + t.time : t.time, url: it.url, was: it.was ?? null }); }
  const lastAny = items.length ? null : (await db(`research_feed?idea=eq.spacex&select=at&order=at.desc&limit=1`))[0];
  const nBig = items.filter((x) => x.big).length;
  const week = { range: span(from, today), n: items.length, big: nBig, quiet: !items.length,
    sum: items.length ? `${items.length} ${items.length === 1 ? 'change' : 'changes'} · ${nBig} big · ${span(from, today)}` : `Nothing changed · ${span(from, today)}`,
    last: lastAny ? `The last change was ${md(ny(new Date(lastAny.at)).day)}` : '', top: (items.find((x) => x.big) ?? items[0])?.line ?? '',
    days: [...days.entries()].map(([k, its]) => ({ d: wmd(k), items: its })) };

  // valuation: the price against sales on each basis (the bars' widths from the yearly sales)
  const y = { q3: X.SALES.q3 * 4, rr: X.SALES.runRate, lo: X.SALES.q1Lo * 4, hi: X.SALES.q1Hi * 4 };
  const val = {
    mult: `${mult(V / y.q3)} Q3 sales`, sub: `${money(V)} company value`,
    rows: [
      { l: 'Q3 pace, at a year', d: `${money(y.q3)} a year · ${money(X.SALES.q3)} in Q3`, lo: y.q3 / 1e9, hi: y.q3 / 1e9, m: mult(V / y.q3), cur: true },
      { l: 'December run-rate target', d: `${money(y.rr)} a year`, lo: y.rr / 1e9, hi: y.rr / 1e9, m: mult(V / y.rr), cur: false },
      { l: 'Q1 2027 guidance, at a year', d: `${money(X.SALES.q1Lo)} to ${money(X.SALES.q1Hi)} a quarter`, lo: y.lo / 1e9, hi: y.hi / 1e9, m: `${mult(V / y.hi).replace('x', '')}x to ${mult(V / y.lo)}`, cur: false },
    ],
    // What the price assumes waits on Nik's method (QUESTIONS R2): no pieces until then
    ...pieces(V, raw.peers),
    qs: quarters(V / y.q3, raw.qpx ?? {}),
    exp: raw.weekly?.exp != null ? { v: raw.weekly.exp, d: `${raw.weekly.exp.toFixed(1)}%` } : null,
    weeks: raw.weekly?.moves ?? [],
    read: '',
  };
  if (val.exp && val.weeks.length) {
    const over = val.weeks.filter((w: Row) => w.v > val.exp!.v).length;
    val.read = `Real moves ran ${over * 2 >= val.weeks.length ? 'bigger' : 'smaller'} than this ${over * 2 >= val.weeks.length ? over : val.weeks.length - over} of the last ${val.weeks.length} weeks`;
  }

  // scorecard
  const ln = raw.launches;
  const stateOf = (k: string) => br.find((b) => b.k === k)?.state ?? 'clear';
  const numCard = (k: string) => {
    const c = X.NUMS[k];
    const o: Row = { k, kind: 'num', t: c.t, d: c.d, tr: c.tr, per: X.Q.label, upd: X.UPD, cols: X.Q.cols.map((x, i) => ({ x, v: c.v[i], n: c.n[i] })),
      miss: X.Q.cols.filter((_, i) => c.n[i] == null).join(' and '), ln: c.ln ? { v: c.ln[0], t: c.ln[1] } : null, read: c.read ?? '', tone: c.tone ?? 'neutral', tw: TONES[c.tone ?? 'neutral'] };
    if (o.miss) o.miss += ' not reported on its own';
    // the line fits the last three quarters (the year-ago bar stays for comparison, out of the fit); under two, none
    const f = fit(c.n, [1, 2, 3]);
    if (f) {
      const ri = f.P.at(-1)!, nq = nextQ(X.Q.label), pj = f.at(4), d = like(c.v[ri] ?? '', c.n[ri]!, pj);
      const said = (ri === 3 && like(c.d, c.n[3]!, pj)) || d;   // spoken with the card's unit ("2.0 GW")
      o.trend = { i0: f.P[0], a0: f.at(f.P[0]), i1: 4, v: pj, d, x: `${nq.split(' ')[0]} trend`, a: ` Trend: about ${said} in ${nq}.` };
    } else o.trend = null;
    if (k === 'custb') { o.tone = stateOf('custb') === 'trip' ? 'hurts' : stateOf('custb') === 'watch' ? 'watch' : 'neutral'; o.tw = TONES[o.tone]; }
    if (k === 'launches' && ln) { o.upd = `${ln.now} so far in Q4 · checked ${ny(new Date(ln.at)).time} · hourly`; }
    return o;
  };
  const stageCard = () => ({ k: 'ship', kind: 'stage', t: X.SHIP.t, upd: 'Updated Oct 20 · by hand', read: X.SHIP.read, tone: X.SHIP.tone, tw: TONES[X.SHIP.tone],
    stages: X.SHIP.stages.map(([l, s, dd]) => ({ l, s, d: dd })), next: X.SHIP.stages.find((s) => s[1] === 'next')?.[0] ?? 'All done', nextD: X.SHIP.stages.find((s) => s[1] === 'next')?.[2] ?? '' });
  const near = br.filter((b) => ['custb', 'comp', 'arpu'].includes(b.k) && b.state !== 'clear');
  const sc = { sum: near.length ? `${near.length} of 15 ${near.some((b) => b.state === 'trip') ? 'past its line' : 'near its line'}` : 'None of 15 near a line', upd: X.UPD,
    groups: X.GROUPS.map(([g, core, ctx, fx]) => ({ g, core: core.map((k) => (k === 'ship' ? stageCard() : numCard(k))), ctx: ctx.map(numCard),
      fx: fx.map((k) => ({ k, t: X.FACTS[k].t, per: X.FACTS[k].per, rows: X.FACTS[k].rows.map(([l, v, s]) => ({ l, v, s: s ?? '' })) })) })) };

  // rules
  const ru = { sum: X.RULES.sum, upd: X.RULES.upd, items: X.RULES.items.map(([who, where, t, read, tone, trk, si, stage, nd, nw2, src, url]) => ({ k: who + t, who, where, t, read, tone, tw: TONES[tone], steps: trk, at: si, stage, nd, nw: nw2, src, url })) };

  // promises: open ones turn Late on their due date
  // a promise with an outcome (kept, in part) stays in the list with what happened, until the quarter's update moves it
  const open = X.OPEN.map(([due, dueS, what, who, done]) => {
    const late = !done && due < today, dd = daysBetween(today, due);
    return { k: what, due: dueS, dueS: done ? `${done[0] === 'kept' ? 'Kept' : 'In part'} ${done[1]}` : late ? `${-dd} ${-dd === 1 ? 'day' : 'days'} late` : dd <= 31 ? `In ${dd} ${dd === 1 ? 'day' : 'days'}` : dd < 330 ? `About ${Math.round(dd / 30.4)} months` : `About ${Math.round(dd / 365)} ${Math.round(dd / 365) === 1 ? 'year' : 'years'}`,
      what, said: `Said ${X.WEBCAST.said} · ${X.WEBCAST.src} (${who})`, st: done ? done[0] : late ? 'late' : 'open', note: done?.[2] ?? '', src: X.WEBCAST.src, url: X.WEBCAST.url, iso: due };
  }).sort((a, b) => { const r = (x: string) => ['late', 'open', 'part', 'kept'].indexOf(x); return r(a.st) - r(b.st) || a.iso.localeCompare(b.iso); });
  const past = X.PAST;
  const nLate = open.filter((o) => o.st === 'late').length;
  const pr = { upd: 'Updated Oct 20 · from each quarter’s call', open, past: past?.rows ?? [], score: past?.score ?? null, sub: past?.sub ?? '', dots: past?.dots ?? [],
    nOpen: open.length, nLate, due31: open.filter((o) => o.st === 'open' && o.iso <= `${today.slice(0, 4)}-12-31`).length };

  // questions
  const P = raw.portal;
  const qa = P ? { sum: `${P.event.stats?.questions ?? P.top.length} questions from ${n0(P.event.stats?.shareholders ?? 0)} shareholders before the ${P.event.title.replace(/^SpaceX /, '').replace(/ Earnings Q&A$/, '')} call${P.top.some((x: Row) => x.took) ? ` · ${P.top.filter((x: Row) => x.took).length} taken on the webcast` : ''}`,
    upd: P.event.accepting ? `Open until ${md(ny(new Date(P.event.closeAt)).day)}` : `Closed ${md(ny(new Date(P.event.closeAt)).day)} · next before the Q4 call`,
    items: P.top.slice(0, 8).map((x: Row, i: number) => ({ k: `q${i}`, n: String(i + 1), t: x.t, v: `${x.votes} ${x.votes === 1 ? 'vote' : 'votes'}`, took: x.took })) } : null;

  // owners
  const f4 = (raw.form4 ?? []) as Row[];
  const ow = { upd: `Filings checked every 15 min · ${builtT.time}`,
    ins: f4.slice(0, 6).map((x) => ({ k: x.acc, d: md(String(x.date)), w: x.form === '144' ? 'Plan to sell (Form 144)' : `Form ${x.form}`, url: x.url })),
    holders: ((raw.g13 ?? []) as Row[]).slice(0, 8).map((x) => ({ k: x.acc, n: x.who ? filerName(x.who) : 'A large holder', c: x.form.replace('SCHEDULE ', ''), d: md(String(x.date)), url: x.url })),
    board: X.BOARD.map(([nm, r]) => ({ n: nm, r })), bn: `${X.BOARD.length} members`,
    line: f4.filter((x) => daysBetween(String(x.date), today) <= 30).length ? `${f4.filter((x) => daysBetween(String(x.date), today) <= 30).length} insider filings in 30 days` : 'No insider filings in 30 days',
    last: f4[0] ? `Last insider filing ${md(String(f4[0].date))}` : '' };

  // links and notes
  const [links, notes] = await Promise.all([db(`research_page_links?idea=eq.spacex&select=id,url,site,title,status,created_at&order=created_at.desc&limit=50`), db(`research_page_notes?idea=eq.spacex&select=id,author,section,body,created_at&order=created_at.desc&limit=100`)]);
  const lk = { links: links.map((l) => ({ id: l.id, url: l.url, site: l.site ?? new URL(l.url).hostname.replace(/^www\./, ''), title: l.title ?? l.url.replace(/^https?:\/\/(www\.)?/, ''), status: l.status, meta: `Shared ${md(ny(new Date(l.created_at)).day)}` })),
    notes: notes.map((x) => ({ id: x.id, by: `${md(ny(new Date(x.created_at)).day)} · ${x.author}`, sec: x.section ?? '', t: x.body })) };

  // size of the prize
  const prize = X.PRIZE;

  // holdings: the caller's own books
  const hold: Row = {};
  for (const b of books) if (raw.hold?.[b]) hold[b] = raw.hold[b];

  // details: one row per section, a mark only when it needs Nik
  const det = [
    { k: 'sc', t: 'Scorecard', big: near.length ? `${near.length} near its line` : 'None near a line', line: near[0]?.short ?? 'Compute, Customer B and revenue per user all clear', mk: near.length ? (near.some((b) => b.state === 'trip') ? 'Tripped' : 'Watching') : '', mdc: near.some((b) => b.state === 'trip') ? 'trip' : 'watch',
      groups: X.GROUPS.map(([g, , , , sub, keys]) => { const s = keys.map(stateOf); const w = s.includes('trip') ? 'trip' : s.includes('watch') ? 'watch' : 'ok'; return { g, w, s: sub }; }) },
    { k: 'ru', t: 'Rules and regulators', big: X.RULES.big, line: X.RULES.line, sub: X.RULES.sub, mk: '', mdc: '' },
    { k: 'rv', t: 'Rivals and partners', big: X.RIVALS.big, line: X.RIVALS.line, sub: X.RIVALS.sub, mk: '', mdc: '' },
    { k: 'pr', t: 'Musk promise ledger', big: pr.score, line: pr.sub, sub: `${open.filter((o) => o.st === 'open' || o.st === 'late').length} open · ${pr.due31} more due by Dec 31`,
      mk: nLate ? `${nLate} late · ${open.find((o) => o.st === 'late')!.what}` : '', mdc: 'watch' },
    { k: 'qa', t: 'What shareholders are asking', big: qa ? `${P.event.stats?.questions ?? P.top.length} questions` : 'Not loaded', line: qa ? `Top: ${P.top[0]?.t ?? ''}` : '', sub: qa?.upd ?? '', mk: '', mdc: '' },
    { k: 'ow', t: 'Owners and insiders', big: ow.line, line: ow.last || 'From SEC filings', sub: `${ow.bn} · ${ow.holders.length} large-holder filings`, mk: '', mdc: '' },
    { k: 'lk', t: 'Links and notes', big: `${lk.links.length} ${lk.links.length === 1 ? 'link' : 'links'} · ${lk.notes.length} ${lk.notes.length === 1 ? 'note' : 'notes'}`, line: lk.links[0] ? `Last shared ${lk.links[0].meta.replace('Shared ', '')}` : 'Nothing shared yet', sub: '', mk: '', mdc: '' },
    { k: 'tm', t: 'Size of the prize', big: prize.big, line: prize.line, sub: prize.sub, mk: '', mdc: '' },
  ];

  return {
    idea: 'spacex', name: 'SpaceX', ticker: T, logo: 'SPACEX',
    price: { v: S, d: `$${S.toFixed(2)}`, mv: `${pct1(chg)} today`, mvV: chg, at: q?.captured_at ?? null },
    value: { v: V, d: `${money(V)} company value` },
    hold, updated: `Updated ${wmd(builtT.day)} · ${builtT.time}`,
    st, stLine: st === 'clear' ? `${br.length} checked` : lead.short, stAt: stAt ? `${md(stAt.day)} · ${stAt.time}` : '',
    tripped: tripB ? { at: `${wmd(ny(new Date(tripB.since)).day)} · ${ny(new Date(tripB.since)).time}`, t: tripB.short, s: tripB.check, src: 'Scorecard', url: null } : null,
    alerts: { st, t: st === 'clear' ? `All clear · ${br.length} checked` : nt ? `${nt} tripped · ${nc + nw} clear` : `${nw} watching · ${nc} clear`, n: br.length,
      // every breaker on watching, in full (README §2.2 shows one; with two watching both show)
      w: br.find((b) => b.state === 'watch') ? (({ text, check, meta }) => ({ text, check, meta }))(br.find((b) => b.state === 'watch')!) : null,
      ws: br.filter((b) => b.state === 'watch').map(({ k, text, check, meta }) => ({ k, text, check, meta })),
      rows: br.map((b) => ({ k: b.k, text: b.text, check: b.check, meta: b.meta, st: b.state })) },
    week, val, sc, ru, rv: { sum: X.RIVALS.sum, upd: X.RIVALS.upd, pairs: X.RIVALS.pairs.map((p) => ({ ...p, rows: p.rows.map(([nm, dd, v, ours]) => ({ n: nm, d: dd, v, ours })) })), partners: X.RIVALS.partners.map(([c, w, what]) => ({ c, w: `with ${w}`, what })) },
    pr, qa, ow, lk, tm: prize, det,
    built: d.built_at, build: d.doc.build,
  };
}
/** The multiple, quarter by quarter: the price against sales at each listed quarter end, then today. The trend line
    waits for three quarter ends (Nik, 30 Nov): a straight line through two lands below zero. */
function quarters(today: number, qpx: Record<string, number>) {
  const qe = X.QEND.filter((x) => qpx[x.end]).map((x) => ({ q: x.q, v: qpx[x.end] * X.SHARES / (x.sales * 4) }));
  const cols: Row[] = qe.map((c) => ({ x: c.q.replace(' 20', ' ’'), d: mult(c.v), v: c.v, cur: false }));
  cols.push({ x: 'Today', d: mult(today), v: today, cur: true });
  let trend: Row | null = null;
  const f = qe.length >= 3 ? fit(qe.map((c) => c.v), qe.map((_, i) => i)) : null;
  if (f) {
    const nq = nextQ(qe.at(-1)!.q), pj = f.at(qe.length);
    trend = { i0: 0, a0: f.at(0), i1: cols.length, v: pj, d: mult(Math.max(0, pj)), x: `${nq.split(' ')[0]} trend`, a: ` Trend: about ${mult(Math.max(0, pj))} in ${nq}.` };
  }
  return { cols, trend, a: `The price against sales at each quarter end: ${cols.map((c) => `${c.x.replace('’', '20')} ${c.d}`).join(', ')}.` + (trend?.a ?? '') };
}

/** What the price assumes (Nik, 30 Nov): each business at its peers' average multiple, net cash, and the rest, the bet.
    Greys for today's businesses, white for the bet; the bar's widths from the raw values. */
function pieces(V: number, pe: Row | null): { pieces: Row[] | null; bet: string | null; piecesUpd: string } {
  const list: Record<string, Row> = pe?.list ?? {};
  const rows: Row[] = [];
  const shades = ['#8C8C8C', '#6A6A6A', '#4A4A4A', '#3A3A3A'];
  for (const [i, x] of X.PIECES.entries()) {
    const ms = x.peers.map((t) => list[t]?.[x.basis === 'ebitda' ? 'evEbitda' : 'evSales']).filter((m): m is number => typeof m === 'number' && m > 0);
    if (!ms.length) return { pieces: null, bet: null, piecesUpd: '' };
    const m = ms.reduce((a, b) => a + b, 0) / ms.length, v = x.base * m;
    const names = x.peers.map((t) => X.PEERS[t].name);
    rows.push({ k: x.k, l: x.l, v, bg: shades[i], how: `${mult(m)} ${x.basis === 'ebitda' ? 'Q3 EBITDA' : 'Q3 sales'} at a year, like ${names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0]}` });
  }
  rows.push({ k: 'cash', l: 'Net cash', v: X.NET_CASH, bg: shades[3], how: 'Cash and securities less debt, Sep 30' });
  const today = rows.reduce((a, r) => a + r.v, 0), bet = Math.max(0, V - today);
  rows.push({ k: 'bet', l: X.BET, v: bet, bg: '#F2F2F2', how: '' });
  const pct = (x: number) => `${(x / V * 100).toFixed(1)}%`;
  return {
    pieces: rows.map((r) => ({ k: r.k, l: r.l, d: money(r.v), f: Math.round(r.v / 1e9), bg: r.bg,
      s: r.k === 'bet' ? `${pct(r.v)} of the price` : `${pct(r.v)} · ${r.how}` })),
    bet: bet > 0 ? `${pct(bet)} of the price is the bet` : "Today's businesses alone are worth the price",
    piecesUpd: pe?.at ? `Peers' multiples from their filings and closes, ${md(ny(new Date(pe.at)).day)} · weekly` : '',
  };
}

/** The ideas list: one card per idea, tripped first, then watching, then all clear. */
function card(p: Row) {
  return { k: p.idea, name: p.name, ticker: p.ticker, logo: p.logo, price: p.price, value: p.value, st: p.st, stLine: p.stLine, stAt: p.stAt, hold: p.hold,
    wk: p.week.quiet ? 'Quiet week' : `This week · ${p.week.n} ${p.week.n === 1 ? 'change' : 'changes'} · ${p.week.big} big`, wkLine: p.week.quiet ? p.week.last : p.week.top };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const who = await caller(req);
  if (!who) return json(401, { error: 'sign in' });
  const url = new URL(req.url);
  const body: Row = req.method === 'POST' ? await req.json().catch(() => ({})) : Object.fromEntries(url.searchParams);
  try {
    if (body.mode === 'build') {
      if (!who.cron) return json(403, { error: 'cron only' });
      return json(200, await build(!!body.force));
    }
    const p = await page(who.books);
    if (!p) return json(503, { error: 'not built yet' });
    if (body.ideas !== undefined && body.idea === undefined) return json(200, { ideas: [card(p)].sort((a, b) => ORD.indexOf(a.st) - ORD.indexOf(b.st)), build: BUILD });
    if ((body.idea ?? 'spacex') !== 'spacex') return json(404, { error: 'no such idea' });
    return json(200, p);
  } catch (e) {
    return json(500, { error: String((e as Error)?.message ?? e) });
  }
});
