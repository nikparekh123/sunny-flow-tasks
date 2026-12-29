/** The outside prices the finder reads: Yahoo Finance and FRED, the free sources the other pages use. Nothing about the accounts is ever sent. */
import { type Closes, plus, type Quote } from './base.ts';

const UA = { 'User-Agent': 'Mozilla/5.0' }, Y = 'https://query2.finance.yahoo.com';
export const chunk = <T>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const dot = (t: string) => t.replace('.', '-');
async function json(u: string, h: Record<string, string> = UA): Promise<any> { const r = await fetch(u, { headers: h, signal: AbortSignal.timeout(20_000) }); if (!r.ok) { await r.body?.cancel(); throw new Error(`${u.split('?')[0].split('/').slice(-2).join('/')} ${r.status}`); } return await r.json(); }
let pass: { cookie: string; crumb: string } | null = null;
async function key() {
  if (pass) return pass;
  const c = await fetch('https://fc.yahoo.com', { headers: UA, redirect: 'manual' }).catch(() => null), cookie = (c?.headers.get('set-cookie') ?? '').split(';')[0]; await c?.body?.cancel();
  const r = await fetch(`${Y}/v1/test/getcrumb`, { headers: { ...UA, Cookie: cookie } }), crumb = await r.text(); if (!r.ok || !crumb || crumb.length > 40) throw new Error(`crumb ${r.status}`);
  return (pass = { cookie, crumb });
}
/** A few at a time, so the other side is never asked for everything at once. */
async function each<T>(L: T[], n: number, f: (x: T) => Promise<void>) { const q = [...L]; await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { for (let x = q.shift(); x !== undefined; x = q.shift()) await f(x).catch(() => undefined); })); }
// the same few hundred moments come back for every company, and asking the clock for each of them is the slow part
const DAYS = new Map<number, string>(), nyDay = (t: number) => { let d = DAYS.get(t); if (!d) { d = new Date(t * 1000).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); DAYS.set(t, d); } return d; };

/** The price, the day's change and the year's range of every company: about 8 questions for 1,600 of them. */
export async function quotes(T: string[]): Promise<{ q: Record<string, Quote>; day: string | null; names: Record<string, string> }> {
  const { cookie, crumb } = await key(), q: Record<string, Quote> = {}, names: Record<string, string> = {}; let day: string | null = null;
  const F = 'regularMarketPrice,regularMarketChangePercent,regularMarketTime,fiftyTwoWeekHigh,fiftyTwoWeekLow,fiftyTwoWeekChangePercent,marketCap,earningsTimestampStart,isEarningsDateEstimate,shortName';
  await each(chunk(T, 200), 4, async (part) => {
    const d = await json(`${Y}/v7/finance/quote?symbols=${encodeURIComponent(part.map(dot).join(','))}&fields=${F}&crumb=${encodeURIComponent(crumb)}`, { ...UA, Cookie: cookie }), was = new Map(part.map((t) => [dot(t), t]));
    for (const r of d?.quoteResponse?.result ?? []) {
      const t = was.get(r.symbol); if (!t || !(r.regularMarketPrice > 0)) continue; const on = nyDay(r.regularMarketTime); if (t === 'SPY') day = on;
      q[t] = { px: r.regularMarketPrice, d: r.regularMarketChangePercent ?? 0, hi: r.fiftyTwoWeekHigh ?? 0, lo: r.fiftyTwoWeekLow ?? 0, cap: r.marketCap ?? 0, y: r.fiftyTwoWeekChangePercent ?? null, ...(r.earningsTimestampStart ? { rep: nyDay(r.earningsTimestampStart), est: r.isEarningsDateEstimate !== false } : {}) }; names[t] = r.shortName ?? t;
    }
  });
  return { q, day, names };
}
/** A year of closes, twenty companies a question. */
export async function closes(T: string[], until: string): Promise<Closes> {
  const out: Closes = {};
  await each(chunk(T, 20), 5, async (part) => { const d = await json(`${Y}/v8/finance/spark?symbols=${encodeURIComponent(part.map(dot).join(','))}&range=1y&interval=1d`); for (const t of part) { const x = d[dot(t)], S: number[] = x?.timestamp ?? [], L: [string, number][] = []; S.forEach((s, i) => { const v = x.close?.[i], k = nyDay(s); if (v > 0 && k <= until) { if (L.length && L[L.length - 1][0] === k) L[L.length - 1][1] = v; else L.push([k, Math.round(v * 1e4) / 1e4]); } }); if (L.length > 1) out[t] = L; } });
  return out;
}
/** The way of one session, in percent from the close before it. Only when it is really that session. */
export async function days(T: string[], on: string): Promise<Record<string, number[]>> {
  const out: Record<string, number[]> = {};
  await each(chunk(T, 20), 5, async (part) => { const d = await json(`${Y}/v8/finance/spark?symbols=${encodeURIComponent(part.map(dot).join(','))}&range=1d&interval=5m`); for (const t of part) { const x = d[dot(t)], S: number[] = x?.timestamp ?? [], p = Number(x?.chartPreviousClose ?? x?.previousClose), c = (x?.close ?? []).filter((v: number | null) => v != null) as number[]; if (S.length && c.length > 1 && p > 0 && nyDay(S[S.length - 1]) === on) out[t] = [0, ...c.map((v) => (v / p - 1) * 100)]; } });
  return out;
}
export interface Facts { cur: string | null; hist: { d: string; act: number | null; est: number | null }[]; now: number | null; was: number | null; trend: (number | null)[]; next: string | null }
/** What each company earned against what was expected, and what is expected of it now and three months ago. */
export async function facts(T: string[]): Promise<Record<string, Facts>> {
  const { cookie, crumb } = await key(), out: Record<string, Facts> = {}, n = (v: any) => v?.raw ?? null;
  await each(T, 8, async (t) => {
    const r = (await json(`${Y}/v10/finance/quoteSummary/${encodeURIComponent(dot(t))}?modules=earningsTrend,earningsHistory,financialData&crumb=${encodeURIComponent(crumb)}`, { ...UA, Cookie: cookie }))?.quoteSummary?.result?.[0]; if (!r) return;
    const e = (r.earningsTrend?.trend ?? []).find((x: any) => x.period === '0y')?.epsTrend, z = ['90daysAgo', '60daysAgo', '30daysAgo', '7daysAgo', 'current'].map((k) => n(e?.[k]));
    out[t] = { cur: r.financialData?.financialCurrency ?? null, hist: (r.earningsHistory?.history ?? []).map((h: any) => ({ d: h.quarter?.fmt, act: n(h.epsActual), est: n(h.epsEstimate) })), now: z[4], was: z[0], trend: z, next: null };
  });
  return out;
}
/** What business each company is in, in Yahoo's words. */
export async function trades(T: string[]): Promise<Record<string, string>> {
  const { cookie, crumb } = await key(), out: Record<string, string> = {};
  await each(T, 8, async (t) => { const i = (await json(`${Y}/v10/finance/quoteSummary/${encodeURIComponent(dot(t))}?modules=summaryProfile&crumb=${encodeURIComponent(crumb)}`, { ...UA, Cookie: cookie }))?.quoteSummary?.result?.[0]?.summaryProfile?.industry; if (i) out[t] = i; });
  return out;
}
/** Government numbers, monthly or weekly, from FRED's public files. */
export async function fred(ids: string[], since: string): Promise<Closes> {
  const out: Closes = {};
  await each(ids, 3, async (id) => { const r = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${since}`, { signal: AbortSignal.timeout(20_000) }); if (!r.ok) { await r.body?.cancel(); return; } const L = (await r.text()).trim().split('\n').slice(1).map((l) => l.split(',')).filter(([, v]) => v && v !== '.').map(([d, v]) => [d, Number(v)] as [string, number]); if (L.length) out[id] = L; });
  return out;
}
/** How many calls and puts are open on one expiry, per company. */
export async function openNow(T: string[], x: string): Promise<Record<string, [number, number]>> {
  const { cookie, crumb } = await key(), out: Record<string, [number, number]> = {}, n = (L: any[]) => (L ?? []).reduce((a, k) => a + (k.openInterest || 0), 0);
  await each(T, 4, async (t) => { const o = (await json(`${Y}/v7/finance/options/${encodeURIComponent(dot(t))}?date=${Date.parse(x) / 1000}&crumb=${encodeURIComponent(crumb)}`, { ...UA, Cookie: cookie }))?.optionChain?.result?.[0]?.options?.[0]; if (o && new Date(o.expirationDate * 1000).toISOString().slice(0, 10) === x && o.calls?.length) out[t] = [n(o.calls), n(o.puts)]; });
  return out;
}
/** The days the big government numbers come out, from FRED's own release calendar. The name is checked, so a wrong number never puts a wrong day on the page. */
export const RELEASES: { id: number; is: RegExp; name: string; cat: string; t: string }[] = [
  { id: 10, is: /Consumer Price Index/i, name: 'Inflation', cat: 'inflation', t: '08:30:00' }, { id: 50, is: /Employment Situation/i, name: 'Jobs report', cat: 'jobs', t: '08:30:00' }, { id: 53, is: /Gross Domestic Product/i, name: 'Growth of the economy', cat: 'growth', t: '08:30:00' },
  { id: 54, is: /Personal Income/i, name: 'What people earn and spend', cat: 'spending', t: '08:30:00' }, { id: 46, is: /Producer Price/i, name: 'Producer prices', cat: 'producer', t: '08:30:00' }, { id: 9, is: /Retail/i, name: 'Store sales', cat: 'stores', t: '08:30:00' },
  { id: 27, is: /Residential Construction/i, name: 'Homes started', cat: 'started', t: '08:30:00' }, { id: 97, is: /Residential Sales/i, name: 'New home sales', cat: 'newhomes', t: '10:00:00' }, { id: 291, is: /Existing Home/i, name: 'Home sales', cat: 'oldhomes', t: '10:00:00' }];
/** `bad` says which list did not come and why, so an empty calendar never goes by unseen. */
export async function calendar(k: string, day: string, until: string, bad: string[] = []): Promise<{ d: string; t: string; name: string; cat: string }[]> {
  const out: { d: string; t: string; name: string; cat: string }[] = [], B = 'https://api.stlouisfed.org/fred', q = `api_key=${k}&file_type=json`;
  await each(RELEASES, 3, async (r) => { try { const n = (await json(`${B}/release?release_id=${r.id}&${q}`, {}))?.releases?.[0]?.name ?? ''; if (!r.is.test(n)) { bad.push(`${r.id} is "${n}"`); return; } const D: { date: string }[] = (await json(`${B}/release/dates?release_id=${r.id}&${q}&include_release_dates_with_no_data=true&realtime_start=${plus(day, -45)}&realtime_end=9999-12-31&sort_order=asc&limit=40`, {}))?.release_dates ?? [], next = D.filter((x) => x.date >= day && x.date <= until); if (!next.length) bad.push(`${r.id}: ${D.length} dates, last ${D[D.length - 1]?.date ?? 'none'}`); for (const x of next) out.push({ d: x.date, t: r.t, name: r.name, cat: r.cat }); } catch (e) { bad.push(`${r.id}: ${(e as Error).message}`); } });
  return out.sort((a, b) => (a.d + a.t < b.d + b.t ? -1 : 1));
}
