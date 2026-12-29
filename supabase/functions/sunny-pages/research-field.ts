/** What each company is compared with: its sector's fund, two rivals, the words for its field and the public number for it. */
import { nameOf, type Src } from './src.ts';

/** Where the database has no fund or rivals for a company yet. */
const FILL: Record<string, [string | null, string[]]> = {
  AMZN: ['XRT', ['WMT', 'TGT']], BA: ['ITA', ['GE', 'RTX']], COST: ['XRT', ['WMT', 'TGT']], F: ['CARZ', ['GM', 'TSLA']], LCID: ['CARZ', ['RIVN', 'TSLA']], JPM: ['XLF', ['BAC', 'WFC']],
  MRNA: ['XBI', ['BIIB', 'PFE']], PFE: ['XLV', ['MRK', 'LLY']], NOW: ['IGV', ['CRM', 'WDAY']], T: ['IYZ', ['VZ', 'TMUS']], XOM: ['XLE', ['CVX', 'COP']], SPY: [null, ['QQQ', 'IWM']], TLT: [null, ['IEF', 'SPY']],
};
/** The fund's label beside the line, and what the sentence calls the field. */
const FUND: Record<string, [string, string]> = {
  SMH: ['SMH, chips', 'other chip stocks'], IGV: ['IGV, software', 'other software stocks'], XRT: ['XRT, retail', 'other retail stocks'], KWEB: ['KWEB, China', 'other China stocks'], ITA: ['ITA, defense', 'other defense stocks'],
  IPAY: ['IPAY, payments', 'other payment stocks'], XLV: ['XLV, health', 'other health stocks'], XLC: ['XLC, media', 'other media stocks'], XLP: ['XLP, staples', 'other everyday brands'], XLE: ['XLE, energy', 'other oil stocks'],
  URA: ['URA, uranium', 'other uranium stocks'], IYT: ['IYT, transport', 'other transport stocks'], CARZ: ['CARZ, cars', 'other car stocks'], IYZ: ['IYZ, telecom', 'other phone stocks'], XBI: ['XBI, biotech', 'other biotech stocks'],
  XLF: ['XLF, finance', 'other bank stocks'], XLY: ['XLY, consumer', 'other consumer stocks'], QQQ: ['QQQ', 'the Nasdaq'], IEF: ['IEF, 7 to 10 years', 'shorter bonds'], SPY: ['SPY', 'the S&P 500'], IWM: ['IWM', 'small companies'],
};
const LABEL: Record<string, string> = { GM: 'GM', TGT: 'Target', RIVN: 'Rivian', WDAY: 'Workday', BIIB: 'Biogen', KDP: 'Dr Pepper' };
export const label = (s: Src, t: string) => (t === 'TLT' ? 'TLT' : FUND[t]?.[0] ?? LABEL[t] ?? nameOf(s, t));

export interface Field { etf: string | null; rivals: string[]; words: string; one: boolean }
/** Its fund, rivals and field. A company he does not own is compared with the one of his it stands beside. */
export function fieldOf(s: Src, t: string): Field {
  const c = s.companies[t];
  let etf = c?.etf ?? FILL[t]?.[0] ?? null, rivals = c?.rivals?.length ? c.rivals : FILL[t]?.[1] ?? [];
  if (!etf && !rivals.length) {
    const next = [...Object.entries(s.companies).map(([k, x]) => [k, x.etf, x.rivals] as const), ...Object.entries(FILL).map(([k, x]) => [k, x[0], x[1]] as const)].find((x) => x[2]?.includes(t) && x[1]);
    if (next) { etf = next[1]; rivals = [next[0], ...next[2]!.filter((r) => r !== t)]; }
  }
  const words = t === 'SPCX' ? 'its rivals' : t === 'TLT' ? 'shorter bonds' : t === 'SPY' ? 'the other indexes' : etf ? FUND[etf]?.[1] ?? 'its rivals' : 'its rivals';
  return { etf, rivals: rivals.slice(0, 2), words, one: etf === 'QQQ' };
}

/** The public number for its field: the FRED series, its name beside the line, and the sentence about it (v = percent over a year). */
export interface FieldNumber { id: string; name: string; say: (v: string, up: boolean) => string }
const rose = (what: string, a = 'grew', b = 'fell') => (v: string, up: boolean) => `${what} ${up ? a : b} ${v}`;
const COMPUTERS: FieldNumber = { id: 'B935RC1Q027SBEA', name: 'Computer spending', say: (v, up) => `Companies spend ${v} ${up ? 'more' : 'less'} on computers` };
const SOFTWARE: FieldNumber = { id: 'B985RC1Q027SBEA', name: 'Software spending', say: rose('US software spending') };
const CLOTHES: FieldNumber = { id: 'RSCCAS', name: 'US clothing sales', say: rose('US clothing sales', 'rose') };
const ONLINE: FieldNumber = { id: 'ECOMSA', name: 'Online shopping', say: rose('Online shopping') };
const EATING: FieldNumber = { id: 'MRTSSM722USS', name: 'Eating out', say: rose('Eating out') };
const CARS: FieldNumber = { id: 'TOTALSA', name: 'US car sales', say: rose('US car sales', 'rose') };
const SHOPS: FieldNumber = { id: 'RSAFS', name: 'US shop sales', say: rose('US shop sales', 'rose') };
const LOANS: FieldNumber = { id: 'TOTBKCR', name: 'US bank lending', say: rose('US bank lending') };
export const FIELD: Record<string, FieldNumber> = {
  AVGO: COMPUTERS, NVDA: COMPUTERS, SNDK: COMPUTERS, ANT: COMPUTERS, AMD: COMPUTERS, MU: COMPUTERS, STX: COMPUTERS, ADBE: SOFTWARE, INTU: SOFTWARE, NOW: SOFTWARE, CRM: SOFTWARE, MSFT: SOFTWARE, WDAY: SOFTWARE,
  LULU: CLOTHES, NKE: CLOTHES, GAP: CLOTHES, PYPL: ONLINE, AMZN: ONLINE, UBER: EATING, DASH: EATING, SBUX: EATING, F: CARS, LCID: CARS, GM: CARS, TSLA: CARS, RIVN: CARS, COST: SHOPS, WMT: SHOPS, TGT: SHOPS, JPM: LOANS, BAC: LOANS, WFC: LOANS,
};
