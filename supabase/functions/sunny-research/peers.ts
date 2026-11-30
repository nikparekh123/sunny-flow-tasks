/**
 * Peer multiples for "What the price assumes" (Nik, 30 Nov 2026: CoreWeave and Oracle for SI, T-Mobile, Verizon and
 * AT&T for Connectivity, Rocket Lab for launch). Each company's enterprise value against its last twelve months, from
 * its own SEC filings (data.sec.gov companyfacts) and its last close (Theta EOD):
 *   EV = close x shares + debt - cash;  EBITDA = operating income + depreciation and amortization;  sales = revenue.
 * Twelve months: the last annual figure, or the latest year-to-date plus the last annual less the year-to-date a year
 * before. A company may stop using a tag, so every figure takes the freshest tag that has it.
 * Checked by hand 30 Nov against the filings: telecoms 7.0x to 7.7x EBITDA, CoreWeave 8.8x, Oracle 12.3x, Rocket Lab
 * 31x sales.
 */
type Fact = { start?: string; end: string; val: number; form?: string; accn?: string; filed?: string };
type Facts = Record<string, Record<string, { units: Record<string, Fact[]> }>>;
const FORMS = new Set(['10-Q', '10-K', '10-Q/A', '10-K/A']);
const months = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000 / 30.44);
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
const shift = (d: string, n: number) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

const facts = (f: Facts, tag: string, unit = 'USD', ns = 'us-gaap'): Fact[] => (f[ns]?.[tag]?.units?.[unit] ?? []).filter((x) => FORMS.has(String(x.form)));

function ttmOne(xs: Fact[]): [number, string] | null {
  const d = xs.filter((x) => x.start);
  if (!d.length) return null;
  const E = d.reduce((a, x) => (x.end > a ? x.end : a), '');
  const best = d.filter((x) => x.end === E).sort((a, b) => months(b.start!, b.end) - months(a.start!, a.end))[0];
  const m = months(best.start!, best.end);
  if (m === 12) return [best.val, E];
  const fy = d.filter((x) => months(x.start!, x.end) === 12 && Math.abs(days(shift(best.start!, -1), x.end)) <= 4).at(-1);
  const py = d.filter((x) => months(x.start!, x.end) === m && Math.abs(days(shift(E, -364), x.end)) <= 8).at(-1);
  return fy && py ? [fy.val + best.val - py.val, E] : null;
}
function ttm(f: Facts, tags: string[]): [number, string] | null {
  let best: [number, string] | null = null;
  for (const t of tags) { const r = ttmOne(facts(f, t)); if (r && (!best || r[1] > best[1])) best = r; }
  return best;
}
function instOne(xs: Fact[]): [number, string] | null {
  const d = xs.filter((x) => !x.start);
  if (!d.length) return null;
  const E = d.reduce((a, x) => (x.end > a ? x.end : a), '');
  const at = d.filter((x) => x.end === E);
  const accn = at.sort((a, b) => String(b.filed).localeCompare(String(a.filed)))[0].accn;
  return [at.filter((x) => x.accn === accn).reduce((a, x) => a + x.val, 0), E];   // several share classes add up
}
function inst(f: Facts, tags: string[], unit = 'USD', ns = 'us-gaap'): [number, string] | null {
  let best: [number, string] | null = null;
  for (const t of tags) { const r = instOne(facts(f, t, unit, ns)); if (r && (!best || r[1] > best[1])) best = r; }
  return best;
}

export interface Peer { t: string; px: number; ev: number; ebitda: number; sales: number; evEbitda: number | null; evSales: number | null; asOf: string }

export async function peer(t: string, cik: number, px: number): Promise<Peer | null> {
  const r = await fetch(`https://data.sec.gov/api/xbrl/companyfacts/CIK${String(cik).padStart(10, '0')}.json`, { headers: { 'User-Agent': 'sunny-research script' }, signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!r || !r.ok) { await r?.body?.cancel(); return null; }
  const f = (await r.json())?.facts as Facts;
  if (!f) return null;
  const rev = ttm(f, ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax']);
  const op = ttm(f, ['OperatingIncomeLoss']);
  let da = ttm(f, ['DepreciationDepletionAndAmortization', 'DepreciationAmortizationAndAccretionNet', 'DepreciationAndAmortization', 'DepreciationAmortizationAndOther']);
  if (!da || (op && da[1] < op[1])) {
    const dep = ttm(f, ['Depreciation', 'DepreciationNonproduction']), am = ttm(f, ['AmortizationOfIntangibleAssets']);
    if (dep) da = [dep[0] + (am && am[1] === dep[1] ? am[0] : 0), dep[1]];
  }
  const cash = inst(f, ['CashAndCashEquivalentsAtCarryingValue', 'CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents']);
  const tot = inst(f, ['LongTermDebt', 'DebtLongtermAndShorttermCombinedAmount', 'LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities', 'DebtAndCapitalLeaseObligations']);
  const nc = inst(f, ['LongTermDebtNoncurrent', 'LongTermDebtAndCapitalLeaseObligations']), cu = inst(f, ['LongTermDebtCurrent', 'DebtCurrent', 'LongTermDebtAndCapitalLeaseObligationsCurrent']);
  const split: [number, string] | null = nc ? [nc[0] + (cu && cu[1] === nc[1] ? cu[0] : 0), nc[1]] : null;
  const debt = [tot, split].filter((x): x is [number, string] => !!x).sort((a, b) => b[1].localeCompare(a[1]))[0] ?? [0, ''];
  let sh = inst(f, ['EntityCommonStockSharesOutstanding'], 'shares', 'dei') ?? inst(f, ['CommonStockSharesOutstanding'], 'shares');
  const w = facts(f, 'WeightedAverageNumberOfDilutedSharesOutstanding', 'shares').filter((x) => x.start && months(x.start, x.end) === 3).sort((a, b) => b.end.localeCompare(a.end))[0];
  if (w && (!sh || w.end > sh[1])) sh = [w.val, w.end];
  if (!sh || !rev) return null;
  const ev = px * sh[0] + debt[0] - (cash?.[0] ?? 0);
  const ebitda = (op?.[0] ?? 0) + (da?.[0] ?? 0);
  return { t, px, ev, ebitda, sales: rev[0], evEbitda: ebitda > 0 ? ev / ebitda : null, evSales: rev[0] > 0 ? ev / rev[0] : null, asOf: rev[1] };
}
