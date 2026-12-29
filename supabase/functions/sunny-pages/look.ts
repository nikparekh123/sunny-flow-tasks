/**
 * Why look at a company: what Planner says about all of them, once a day after the close. The year's low and high, the price 3 months ago,
 * the 20, 50, 100 and 200-day averages of the closes, and analysts' average price. From the same free source as tape.ts, about 100 small
 * requests. Nothing here is about the accounts. The same package stands in all three rows of the page `look`.
 */
const UA = { 'User-Agent': 'Mozilla/5.0' }, Y = 'https://query2.finance.yahoo.com', GROUP = 20, MANY = 150;
/** Funds he can look at beside the companies of the list. The page names them. */
const FUNDS = ['GLD', 'SLV'];
type Look = (number | null)[];
const cut = <T>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const r = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? (n >= 100 ? Math.round(n * 100) / 100 : Math.round(n * 1e4) / 1e4) : null; };
/** `wide` at a time, each asked once more when it fails. */
async function each<T>(L: T[], wide: number, f: (x: T) => Promise<void>) {
  let i = 0;
  const run = async () => { while (i < L.length) { const x = L[i++]; try { await f(x); } catch { await f(x).catch(() => {}); } } };
  await Promise.all(Array.from({ length: wide }, run));
}
async function get(u: string, h: Record<string, string>) {
  const a = await fetch(u, { headers: h, signal: AbortSignal.timeout(15_000) });
  if (!a.ok) { await a.body?.cancel(); throw new Error(String(a.status)); }
  return await a.json();
}

export async function look(names: string[], day: string): Promise<{ day: string; d: Record<string, Look> }> {
  const T = [...new Set([...names, ...FUNDS])], Q = new Map<string, Record<string, unknown>>(), d: Record<string, Look> = {};
  const c = await fetch('https://fc.yahoo.com', { headers: UA, redirect: 'manual' }).catch(() => null), Cookie = (c?.headers.get('set-cookie') ?? '').split(';')[0];
  await c?.body?.cancel();
  const crumb = await (await fetch(`${Y}/v1/test/getcrumb`, { headers: { ...UA, Cookie } })).text();
  await each(cut(T, MANY), 3, async (p) => {
    const a = await get(`${Y}/v7/finance/quote?symbols=${encodeURIComponent(p.join(','))}&crumb=${encodeURIComponent(crumb)}&fields=regularMarketPrice,fiftyTwoWeekLow,fiftyTwoWeekHigh,targetPriceMean`, { ...UA, Cookie });
    for (const x of a.quoteResponse?.result ?? []) Q.set(x.symbol, x);
  });
  // the last close on or before the same day three months back
  const m = new Date(`${day}T22:00:00Z`), end = +m / 1000;
  m.setUTCMonth(m.getUTCMonth() - 3);
  const back = +m / 1000;
  await each(cut(T, GROUP), 6, async (p) => {
    const a = await get(`${Y}/v8/finance/spark?symbols=${encodeURIComponent(p.join(','))}&range=1y&interval=1d`, UA);
    for (const t of p) {
      const q = Q.get(t), x = a[t], S: number[] = x?.timestamp ?? [], v: number[] = [];
      if (!q) continue;
      let was: number | null = null;
      for (let i = 0; i < S.length; i++) { const k = x.close?.[i]; if (k == null || S[i] > end) continue; v.push(k); if (S[i] <= back) was = k; }
      const avg = (n: number) => { if (v.length < n) return null; let s = 0; for (let i = v.length - n; i < v.length; i++) s += v[i]; return r(s / n); };
      const px = r(v[v.length - 1] ?? q.regularMarketPrice);
      if (px) d[t] = [px, r(q.fiftyTwoWeekLow), r(q.fiftyTwoWeekHigh), r(was), avg(20), avg(50), avg(100), avg(200), r(q.targetPriceMean)];
    }
  });
  return { day, d };
}
