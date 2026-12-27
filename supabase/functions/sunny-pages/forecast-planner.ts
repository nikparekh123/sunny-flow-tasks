/**
 * What the Planner needs: the list of companies, a year of daily moves for each one that can be measured (packed, two
 * letters a day), and today's book. A company without prices here is asked for when he picks it (sundial, mode plan).
 */
import { booksOf, nameOf, r2, type Acct, type Src } from './src.ts';
import type { Hedge } from './forecast-sums.ts';

// 90 letters that need no escaping in JSON: a day's move in steps of 0.01%, up to 40% either way
const AB = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((x) => x !== '\\').join('').slice(0, 90), MID = 4050;
const pack = (a: (number | null)[]) => a.map((x) => { if (x == null || !Number.isFinite(x)) return '  '; const v = Math.max(0, Math.min(8099, Math.round(x * 1e4) + MID)); return AB[Math.floor(v / 90)] + AB[v % 90]; }).join('');
// which shelf a company sits on when he sorts by industry: its industry's sector, else its own
const SEC: Record<string, string> = { Software: 'Technology', Semiconductors: 'Technology', 'IT services': 'Technology', AI: 'Technology', Payments: 'Financials', Apparel: 'Consumer discretionary', Autos: 'Consumer discretionary', Uranium: 'Energy', Media: 'Communication', Internet: 'Communication', Space: 'Industrials', Mobility: 'Industrials' };
const MORE: Record<string, string> = { CI: 'Health care', MRNA: 'Health care', JD: 'China internet', PDD: 'China internet', AIG: 'Financials', FISV: 'Financials', JKHY: 'Financials', XYZ: 'Financials', DNN: 'Energy', NXE: 'Energy', GAP: 'Consumer discretionary', LEN: 'Consumer discretionary', HRB: 'Consumer discretionary', DASH: 'Consumer discretionary', LCID: 'Consumer discretionary', ADDYY: 'Consumer discretionary', KDP: 'Consumer staples', NOW: 'Technology', STX: 'Technology', CTSH: 'Technology', SPOT: 'Communication', LYFT: 'Industrials', RKLB: 'Industrials' };

export function planner(s: Src, a: Acct, h: Hedge) {
  const P = s.sd[a].forecast.plan; if (!P?.days) return null;
  const days = P.days as string[], ts = Object.keys(P.rets as object).sort(), mine = s.holdings.filter((x) => booksOf(a).includes(x.book_id) && x.leg !== 'hedge'), held = new Set(mine.map((x) => x.ticker));
  const of = (t: string) => { const L = s.closes[t]?.length >= (s.world[t]?.length ?? 0) ? s.closes[t] : s.world[t]; if (!L) return null; const m = new Map<string, number>(); for (let i = 1; i < L.length; i++) m.set(L[i][0], L[i][1] / L[i - 1][1] - 1); return { r: days.map((d) => m.get(d) ?? null), last: L[L.length - 1][1] }; };
  const r: Record<string, string> = {}, px: Record<string, number> = {}, put: Record<string, { K: number; ex: string; mid: number; delta: number }> = {};
  for (const t of ts) { r[t] = pack(P.rets[t]); const S = (s.sd[a].forecast.names as any[]).find((n) => n.t === t)?.S; if (S) px[t] = r2(S); }
  for (const t of Object.keys(s.companies)) { if (r[t]) continue; const x = of(t); if (!x || x.r.filter((v) => v != null).length < 60) continue; r[t] = pack(x.r); px[t] = r2(s.tape[t]?.px ?? x.last); }
  // a put he already holds has a real price: the one nearest today's price
  for (const t of ts) { const p = mine.filter((x) => x.ticker === t && x.kind === 'put' && x.qty > 0 && x.strike && x.price > 0).sort((x, y) => Math.abs(x.strike! - px[t]) - Math.abs(y.strike! - px[t]))[0]; if (p) put[t] = { K: p.strike!, ex: p.expiry!, mid: r2(p.price), delta: Math.round((p.delta_shares / p.qty / p.multiplier) * 1e3) / 1e3 }; }
  const L: number[] = []; for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) { const v = P.links[`${ts[i]}|${ts[j]}`] ?? P.links[`${ts[j]}|${ts[i]}`]; L.push(v == null ? 9999 : Math.round(v * 1e3)); }
  return {
    // the list he picks from: every company Sunny knows, plus what he holds
    list: [...new Set([...Object.keys(s.companies), ...held])].map((t) => { const c = s.companies[t]; return [t, nameOf(s, t), c?.kind === 'etf' ? 'Funds' : MORE[t] ?? SEC[c?.industry ?? ''] ?? c?.sector ?? c?.industry ?? 'Other']; }),
    days, r, px, put, ts, L, avg: P.linkAvg ?? 0, half: P.half ?? 63, rb: (P.rb as any[]).map((x) => [x.t, Math.round(x.w)]),
    from: days.indexOf(P.replay[0]), miss: (P.replay as string[]).length - (days.length - days.indexOf(P.replay[0])), P: (P.P as number[]).map(Math.round), q: pack(P.q), Q: P.Q ?? s.sd[a].forecast.hedge.Q, asked: h.state === 'none' ? 0 : h.asked,
  };
}
