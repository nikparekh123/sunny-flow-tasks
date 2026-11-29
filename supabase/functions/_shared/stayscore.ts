/**
 * The score for a stay-long buy (Nik, 29 Nov 2026: "yes keep flat, show score as context"): 8 pieces, context only,
 * never a size. Worked out once a day, when the buy is saved: daily prices from Yahoo (the name, SPY, QQQ, SMH, VIX)
 * and sales and shares from SEC filings. Requests carry a generic client name only.
 * No em dashes in any words written here (Nik).
 */
import { addDays } from './sundial.ts';
import { fundamentals, salesQuarters, score, sharesOut } from './staylong.ts';

const CIK: Record<string, string> = { NVDA: '0001045810' };
const BROWSER = { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15' };

async function yahooDaily(sym: string, range: string, before: string) {
  const r = await fetch(`https://query2.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=1d&events=split`, { headers: BROWSER, signal: AbortSignal.timeout(15_000) }).catch(() => null);
  if (!r || !r.ok) { await r?.body?.cancel(); return { px: [] as { d: string; c: number }[], splits: [] as { d: string; r: number }[] }; }
  const j = (await r.json())?.chart?.result?.[0], ts: number[] = j?.timestamp ?? [], cl: (number | null)[] = j?.indicators?.quote?.[0]?.close ?? [];
  const off = Number(j?.meta?.gmtoffset ?? -18000), iso = (s: number) => new Date((s + off) * 1000).toISOString().slice(0, 10);
  const px = ts.map((s, i) => ({ d: iso(s), c: Number(cl[i]) })).filter((p) => p.c > 0 && p.d < before);
  // deno-lint-ignore no-explicit-any
  const splits = Object.values(j?.events?.splits ?? {}).map((s: any) => ({ d: iso(Number(s.date)), r: Number(s.numerator) / Number(s.denominator) }));
  return { px, splits };
}

async function filings(t: string) {
  if (!CIK[t]) return null;
  const r = await fetch(`https://data.sec.gov/api/xbrl/companyfacts/CIK${CIK[t]}.json`, { headers: { 'User-Agent': 'sunny-research script' }, signal: AbortSignal.timeout(20_000) }).catch(() => null);
  if (!r || !r.ok) { await r?.body?.cancel(); return null; }
  return (await r.json())?.facts ?? null;
}

/** The 8-piece score for `t` as of the close before `day`, or null when the prices cannot be read. */
export async function scoreNow(t: string, day: string) {
  const [me, spy, qqq, smh, vix, facts] = await Promise.all([
    yahooDaily(t, '5y', day), yahooDaily('SPY', '2y', day), yahooDaily('QQQ', '2y', day), yahooDaily('SMH', '2y', day), yahooDaily('^VIX', '1mo', addDays(day, 1)), filings(t),
  ]);
  if (me.px.length < 260) return null;
  const f = facts ? fundamentals(day, salesQuarters(facts['us-gaap']), sharesOut(facts.dei, me.splits), me.px) : { growth: null, ps: null };
  const mk = ([k, m]: [string, { px: { c: number }[] }]) => ({ t: k, closes: m.px.map((p) => p.c) });
  return score({
    closes: me.px.map((p) => p.c),
    market: ([['SPY', spy], ['QQQ', qqq], ['SMH', smh]] as [string, { px: { c: number }[] }][]).filter(([, m]) => m.px.length >= 200).map(mk),
    vix: vix.px.at(-1)?.c ?? null, growth: f.growth, ps: f.ps, analysts: null,
  });
}
