/**
 * What a bet is called. The companies that move together are worked out every day, so the name is too: by what most of the bet's
 * money is in. One word when it is nearly all one thing ("Everyday goods"), two when it is not ("AI and space"). Every bet
 * gets a name this way, and two bets of one account never get the same one (Nik, 28 December 2026: name all of them, or none).
 */
import { nameOf, type Acct, type Src } from './src.ts';

/** What a company is in, in one or two plain words. The ones he holds and the ones he is thinking of. */
const IN: Record<string, string> = Object.fromEntries(([
  ['AI', 'NVDA AVGO SNDK GOOGL AMZN MSFT ANT AMD TSM ORCL MU META STX SMH'], ['Space', 'SPCX RKLB'], ['Aerospace', 'BA LMT RTX GE ITA'], ['Software', 'INTU ADBE NOW CRM CRWD ACN SNOW PLTR CTSH IGV'], ['Tech', 'AAPL'],
  ['Payments', 'FIS PYPL V MA XYZ FISV JKHY IPAY'], ['Banks', 'JPM BAC GS MS WFC C'], ['Sportswear', 'LULU NKE ADDYY'], ['Everyday goods', 'COST PEP WMT PG KO TGT KDP'], ['Shopping', 'HD EBAY LOW GAP XRT'], ['Eating out', 'SBUX MCD CMG DASH'], ['China', 'BABA JD PDD BIDU KWEB'],
  ['Medicines', 'PFE MRNA JNJ ABBV LLY MRK'], ['Pharmacies', 'CVS'], ['Health care', 'UNH CI XLV'], ['Media', 'NFLX DIS SPOT'], ['Phone companies', 'T VZ TMUS'], ['Cars', 'F LCID TSLA GM RIVN'], ['Energy', 'XOM CVX OXY CCJ NXE DNN URA XLE'], ['Rides', 'UBER LYFT'], ['Property', 'O LEN'], ['Finance', 'AIG HRB'], ['Materials', 'XLB'],
  ['Long bonds', 'TLT IEF'], ['Gold', 'GLD'], ['Silver', 'SLV'],
] as [string, string][]).flatMap(([w, L]) => L.split(' ').map((t) => [t, w])));
/** Any other company, by the words it is filed under. */
const BY: [RegExp, string][] = [[/semicond|^ai$/i, 'AI'], [/^space/i, 'Space'], [/software|it services/i, 'Software'], [/payment/i, 'Payments'], [/apparel|footwear/i, 'Sportswear'], [/china/i, 'China'], [/auto/i, 'Cars'], [/uranium|energy|oil/i, 'Energy'], [/staples/i, 'Everyday goods'], [/discretionary|consumer/i, 'Consumer'], [/health|drug|biotech/i, 'Health care'], [/financ|bank/i, 'Finance'], [/media|internet|communic/i, 'Media'], [/tech/i, 'Tech'], [/industr|mobility/i, 'Industry'], [/material/i, 'Materials'], [/real estate/i, 'Property'], [/utilit/i, 'Power']];
/** Funds that hold a bit of everything say nothing about a bet, so they name one only when they are alone in it. */
const WIDE = new Set(['SPY', 'QQQ', 'IWM', 'VOO', 'VTI', 'DIA']);
/** The second word joins from this part of the money on. A bet of only two companies always names both. */
const SECOND = 0.15;
export const isIn = (s: Src, t: string) => { if (IN[t]) return IN[t]; const c = s.companies[t]; for (const w of [c?.industry, c?.sector]) { const f = w && BY.find((x) => x[0].test(w)); if (f) return f[1]; } return nameOf(s, t); };
/** Inside "AI and space" the second word is small, unless it is a name. */
const low = (s: Src, w: string, T: string[]) => (w === 'AI' || w === 'China' || T.some((t) => nameOf(s, t) === w) ? w : w[0].toLowerCase() + w.slice(1));

export interface Bet { id: string; tk: string[]; n: string; /** "are", not "is" */ many: boolean }
/** Every bet of an account with its name, the biggest first. */
export function betsOf(s: Src, acct: Acct): Bet[] {
  const c = s.sd[acct].collar, val = new Map((c.names as any[]).map((n) => [n.t as string, n.shares > 0 ? Math.max(0, Number(n.value) || 0) : 0])), v = (t: string) => val.get(t) ?? 0;
  const B = ((c.bets ?? []) as { id: string; names: string[] }[]).filter((b) => b.id !== 'own').map((b) => ({ id: b.id, tk: [...b.names].sort((p, q) => v(q) - v(p)) })).sort((p, q) => q.tk.reduce((a, t) => a + v(t), 0) - p.tk.reduce((a, t) => a + v(t), 0));
  const used = new Set<string>();
  return B.map((b) => {
    const T = b.tk.some((t) => !WIDE.has(t)) ? b.tk.filter((t) => !WIDE.has(t)) : [], by = new Map<string, number>(); for (const t of T) { const w = isIn(s, t); by.set(w, (by.get(w) ?? 0) + v(t)); }
    const L = [...by].sort((p, q) => q[1] - p[1]), all = L.reduce((a, x) => a + x[1], 0), two = (i: number) => `${L[0][0]} and ${low(s, L[i][0], T)}`;
    const first = !L.length ? 'The whole market' : L.length > 1 && (T.length === 2 || L[1][1] >= all * SECOND) ? two(1) : L[0][0];
    // a name that is taken: the same with a second word if it has one, else "More software"
    const n = [first, ...(L.length > 1 ? L.slice(1).map((_, i) => two(i + 1)) : []), ...(L.length ? [`More ${low(s, first, T)}`, `Other ${low(s, first, T)}`] : [])].find((x) => !used.has(x)) ?? `${first}, with ${nameOf(s, b.tk[0])}`;
    used.add(n); return { ...b, n, many: / and |s$/.test(n) };
  });
}
