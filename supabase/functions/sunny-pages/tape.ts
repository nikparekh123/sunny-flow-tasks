/**
 * The outside world for the new Sunny (next.sunnyfi.co): day lines and a year of closes for the funds, rivals and world
 * markets the Home stories compare with, the government numbers (FRED), and what analysts expect of each company.
 * Same free sources today's app already uses (Yahoo Finance, FRED). Nothing here is about the accounts.
 */
const UA = { 'User-Agent': 'Mozilla/5.0' };
const Y = 'https://query2.finance.yahoo.com';
export interface Line { px: number | null; prev: number | null; pct: number | null; day: number[]; dayT?: [number, number]; at?: number; closes?: [string, number][] }
export type Tape = Record<string, Line>;
const chunk = <T>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
async function json(u: string, h: Record<string, string> = UA): Promise<any> {
  const r = await fetch(u, { headers: h, signal: AbortSignal.timeout(15_000) });
  if (!r.ok) { await r.body?.cancel(); throw new Error(`${u.split('?')[0].split('/').slice(-2).join('/')} ${r.status}`); }
  return await r.json();
}
const r4 = (x: number) => Math.round(x * 1e4) / 1e4;
/** The last session's 5-minute line for each symbol, its last price and the close before it. */
export async function dayLines(syms: string[]): Promise<Tape> {
  const out: Tape = {};
  await Promise.all(chunk(syms, 20).map(async (part) => {
    const d = await json(`${Y}/v8/finance/spark?symbols=${encodeURIComponent(part.join(','))}&range=1d&interval=5m`).catch(() => ({}));
    for (const s of part) {
      const x = d[s]; if (!x) continue;
      const c: number[] = (x.close ?? []).filter((v: number | null) => v != null).map(r4), prev = Number(x.chartPreviousClose ?? x.previousClose) || null, px = c.length ? c[c.length - 1] : Number(x.fulldayPrice) || null;
      const T: number[] = x.timestamp ?? [];
      out[s] = { px, prev, pct: px && prev ? r4((px / prev - 1) * 100) : null, day: c, dayT: T.length ? [T[0], T[T.length - 1]] : undefined, at: T.length ? T[T.length - 1] : undefined };
    }
  }));
  return out;
}
/** Daily closes, a year back, oldest first. */
export async function yearCloses(syms: string[]): Promise<Record<string, [string, number][]>> {
  const out: Record<string, [string, number][]> = {};
  await Promise.all(chunk(syms, 20).map(async (part) => {
    const d = await json(`${Y}/v8/finance/spark?symbols=${encodeURIComponent(part.join(','))}&range=1y&interval=1d`).catch(() => ({}));
    for (const s of part) {
      const x = d[s]; if (!x?.timestamp) continue;
      const m = new Map<string, number>();
      x.timestamp.forEach((t: number, i: number) => {
        // the day's stamp is the moment that market opens, so its UTC date is its own trading day (New York's date is one early for Asia)
        const v = x.close?.[i], at = new Date(t * 1000), wd = at.getUTCDay();
        if (v != null && (s === 'BTC-USD' || (wd > 0 && wd < 6))) m.set(at.toISOString().slice(0, 10), r4(v));
      });
      out[s] = [...m];
    }
  }));
  return out;
}
/** Government and Fed series, from FRED's public download: [date, value], oldest first. */
export async function fred(ids: string[], from: string): Promise<Record<string, [string, number][]>> {
  const out: Record<string, [string, number][]> = {};
  await Promise.all(ids.map(async (id) => {
    const r = await fetch(`https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}&cosd=${from}`, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (!r?.ok) return;
    out[id] = (await r.text()).trim().split('\n').slice(1).map((l) => l.split(',')).filter((p) => p[1] && p[1] !== '.').map((p) => [p[0], Number(p[1])] as [string, number]);
  }));
  return out;
}
/** What analysts expect: this year and next year's earnings, how many raised or cut in 30 and 90 days, and the basics. */
export async function facts(syms: string[]): Promise<Record<string, any>> {
  const c = await fetch('https://fc.yahoo.com', { headers: UA, redirect: 'manual' }).catch(() => null);
  const cookie = (c?.headers.get('set-cookie') ?? '').split(';')[0]; await c?.body?.cancel();
  const crumb = await (await fetch(`${Y}/v1/test/getcrumb`, { headers: { ...UA, Cookie: cookie } })).text();
  const out: Record<string, any> = {}, n = (v: any) => (v?.raw ?? null);
  for (const part of chunk(syms, 8)) await Promise.all(part.map(async (s) => {
    const d = await json(`${Y}/v10/finance/quoteSummary/${encodeURIComponent(s)}?modules=earningsTrend,defaultKeyStatistics,financialData,summaryDetail,calendarEvents,earningsHistory,summaryProfile,incomeStatementHistory,earnings&crumb=${encodeURIComponent(crumb)}`, { ...UA, Cookie: cookie }).catch(() => null);
    const q = d?.quoteSummary?.result?.[0]; if (!q) return;
    const tr = (p: string) => (q.earningsTrend?.trend ?? []).find((x: any) => x.period === p);
    const y0 = tr('0y'), y1 = tr('+1y'), q0 = tr('0q');
    out[s] = {
      pe: n(q.summaryDetail?.trailingPE), fpe: n(q.summaryDetail?.forwardPE), cap: n(q.summaryDetail?.marketCap), yield: n(q.summaryDetail?.dividendYield), beta: n(q.summaryDetail?.beta),
      hi: n(q.summaryDetail?.fiftyTwoWeekHigh), lo: n(q.summaryDetail?.fiftyTwoWeekLow),
      eps0: n(y0?.earningsEstimate?.avg), eps1: n(y1?.earningsEstimate?.avg), epsQ: n(q0?.earningsEstimate?.avg), epsQAgo: n(q0?.earningsEstimate?.yearAgoEps), growth0: n(y0?.growth), growth1: n(y1?.growth),
      rev0: n(y0?.revenueEstimate?.avg), rev1: n(y1?.revenueEstimate?.avg), revQ: n(q0?.revenueEstimate?.avg), revG: n(q0?.revenueEstimate?.growth),
      up30: n(y0?.epsRevisions?.upLast30days), down30: n(y0?.epsRevisions?.downLast30days), eps90: n(y0?.epsTrend?.['90daysAgo']), eps60: n(y0?.epsTrend?.['60daysAgo']), eps30: n(y0?.epsTrend?.['30daysAgo']), eps7: n(y0?.epsTrend?.['7daysAgo']), epsNow: n(y0?.epsTrend?.current),
      analysts: n(y0?.earningsEstimate?.numberOfAnalysts), target: n(q.financialData?.targetMeanPrice), tLow: n(q.financialData?.targetLowPrice), tHigh: n(q.financialData?.targetHighPrice),
      revGrowth: n(q.financialData?.revenueGrowth), margin: n(q.financialData?.profitMargins), gross: n(q.financialData?.grossMargins), op: n(q.financialData?.operatingMargins), fcf: n(q.financialData?.freeCashflow), cash: n(q.financialData?.totalCash), debt: n(q.financialData?.totalDebt), rev: n(q.financialData?.totalRevenue),
      next: n(q.calendarEvents?.earnings?.earningsDate?.[0]), hist: (q.earningsHistory?.history ?? []).map((h: any) => ({ d: h.quarter?.fmt, act: n(h.epsActual), est: n(h.epsEstimate), sur: n(h.surprisePercent) })),
      ind: q.summaryProfile?.industry ?? null, sec: q.summaryProfile?.sector ?? null,
      // the last quarters' sales and profit, in the money the company reports in, and the days it really reported
      cur: q.financialData?.financialCurrency ?? null, q: (q.earnings?.financialsChart?.quarterly ?? []).map((x: any) => ({ d: x.date, rev: n(x.revenue), net: n(x.earnings) })), said: (q.earnings?.earningsChart?.quarterly ?? []).map((x: any) => x.reportedDate?.fmt).filter(Boolean),
    };
  }));
  return out;
}
export const FRED = {
  cpi: ['CPIAUCNS', 'CPILFENS', 'CPIAUCSL', 'CPIENGNS', 'CUUR0000SETB01', 'CUUR0000SAS4', 'CPIAPPNS', 'CUUR0000SAH1', 'CPIUFDNS', 'CPIMEDNS', 'CUUR0000SETA02'],
  other: ['GASREGW', 'DGS10', 'DGS2', 'UNRATE', 'PAYEMS', 'A191RL1Q225SBEA', 'RSAFS', 'DFEDTARU', 'DFEDTARL', 'MORTGAGE30US', 'UMCSENT', 'PCEPI', 'PCEPILFE', 'ICSA', 'HOUST', 'INDPRO', 'BAMLH0A0HYM2', 'T10Y3M', 'STLFSI4', 'SAHMREALTIME', 'DRCCLACBS', 'TOTBKCR',
    'B935RC1Q027SBEA', 'B985RC1Q027SBEA', 'RSCCAS', 'ECOMSA', 'MRTSSM722USS', 'TOTALSA'],   // what each company's field spends: computers, software, clothing, online, eating out, cars
};
/** Every symbol the pages compare with, beside his own companies. */
export const WORLD = ['ES=F', 'NQ=F', 'RTY=F', 'YM=F', '^VIX', '^TNX', '2YY=F', 'DX-Y.NYB', 'EURUSD=X', 'CL=F', 'GC=F', 'SI=F', 'HG=F', 'BTC-USD', '^N225', '^HSI', '^GDAXI', '^FTSE', '000001.SS', '^NSEI', 'QQQ', 'SPY', 'IWM', 'QQQE', 'RSP',
  'XLK', 'XLC', 'XLY', 'XLP', 'XLE', 'XLF', 'XLV', 'XLI', 'XLB', 'XLRE', 'XLU', 'SMH', 'IGV', 'XRT', 'KWEB', 'ITA', 'IPAY', 'URA', 'IYT', 'CARZ', 'XBI', 'KRE', 'IEF', 'TLT', 'IYZ', 'USO', 'GLD', 'SLV', 'UUP'];
