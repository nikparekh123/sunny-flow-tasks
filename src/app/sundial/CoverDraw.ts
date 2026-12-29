// Coverage: one sentence, four filters with counts and dollars, then one row a company, what needs him first (from the
// design's cover-board.js). Who belongs where and the sums come from coverage-rules.ts. It only shows. Nothing here can place an order.
import { cost, filters, hits, sorted, TIMES, type Line } from '../../../supabase/functions/sunny-pages/coverage-rules';
import { price, usd } from '../lib/fmt';
import { cm, DIM, far, html, I2, INK, MU, over, pr, pts, sp, Y, type S1 } from './StepsDraw';

export type Show = 'all' | 'now' | 'close' | 'weeks';
/** What he picked: the filter, how far ahead, the open row, and whether the covered ones show one by one. */
export interface Pick { f: Show; days: number; open: string; cov: boolean }
type Z = Line<S1>;
export const keyOf = (o: S1) => `${o.t}:${o.b}`;
/** The price and distance each row was sorted by. They stay while he reads, so a row never moves by itself. */
export type Still = Record<string, { px: number; away: number | null; iv: number }>;
export const still = (A: S1[]): Still => Object.fromEntries(A.map((o) => [keyOf(o), { px: o.in.px, away: o.away, iv: o.iv }]));

/** Two rows of one company, one for each account, are one company in a sentence and in a count. */
const once = (L: Z[]) => { const M = new Map<string, { t: string; nm: string; k: string; amt: number }>(); for (const z of L) { const x = M.get(z.o.t); if (x) x.amt += z.amt; else M.set(z.o.t, { t: z.o.t, nm: z.o.nm, k: keyOf(z.o), amt: z.amt }); } return [...M.values()]; };
const names = (L: string[]) => (L.length < 2 ? L.join('') : L.length > 3 ? `${L[0]}, ${L[1]} and ${L.length - 2} more` : `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}`);

/** The race, small, for a row. */
function track(o: S1) {
  const px = o.in.px, S = o.in.sold, hi = Math.max(px, ...S.map((q) => q[0])), lo = Math.min(px, ...S.map((q) => q[2])), X = (p: number) => (hi > lo ? ((p - lo) / (hi - lo)) * 100 : 0), nx = X(px); let last = -9, F = '';
  let H = `<span style="position:absolute;left:0;right:0;top:11px;height:2px;border-radius:1px;background:rgba(255,255,255,.13)"></span><span style="position:absolute;left:0;top:11px;height:2px;border-radius:1px;width:${nx.toFixed(1)}%;background:${I2}"></span>`;
  [...o.done, ...o.steps].sort((a, b) => a.p - b.p).forEach((x) => { const y = X(x.p); if (x.st === 'waiting' && y - last < 4.5) return; last = y; H += `<span style="position:absolute;left:${y.toFixed(1)}%;top:7px;width:10px;height:10px;margin-left:-5px;box-sizing:border-box;border-radius:50%;${x.st === 'reached' ? `background:${Y}` : x.st === 'done' ? `background:${I2}` : `background:#1A1B1E;border:1.5px solid ${x.st === 'next' ? INK : DIM}`}"></span>`; });
  H += `<span style="position:absolute;left:${nx.toFixed(1)}%;top:8px;width:8px;height:8px;margin-left:-4px;border-radius:50%;background:${INK};box-shadow:0 0 0 2px #1A1B1E"></span>`;
  for (let i = 0; i < 8; i++) if (((i % 4) + Math.floor(i / 4)) % 2 === 0) F += `<rect x="${(i % 4) * 3}" y="${Math.floor(i / 4) * 3}" width="3" height="3" fill="${I2}"/>`;
  return `<span aria-hidden="true" style="position:relative;display:block;height:24px">${H}<svg width="14" height="13" viewBox="0 0 14 13" style="position:absolute;right:-1px;top:0" shape-rendering="crispEdges">${F}<rect x="12" y="0" width="1" height="13" fill="${I2}"/></svg></span>`;
}
/** What a row says: the headline, the line under it, its color. */
function what(z: Z): [string, string, string] {
  const o = z.o, H = o.hit, n = o.next, two = (q: number, u: number) => `${cm(q)} shares${u ? `, ${pts(u)}` : ''}`;
  if (o.state === 'past') return [`Past the ${pr(o.sets[0].k)} strike`, `${cm(o.miss)} shares missing`, Y];
  if (o.state === 'noview') return ['Set your view', `${cm(o.miss)} shares missing`, Y];
  if (H.length) return [`Reached ${pr(H[H.length - 1].p)}`, two(H.reduce((a, x) => a + x.q, 0), H.reduce((a, x) => a + x.u, 0)), Y];
  return n ? [`Step at ${pr(n.p)}`, two(n.q, n.u), z.g === 'close' ? Y : INK] : ['', '', INK];
}
const FOC = 'all:unset;box-sizing:border-box;';
function row(z: Z, st: Pick, i: number) {
  const o = z.o, id = keyOf(o), on = st.open === id, weeks = st.f === 'weeks' && z.amt > 0, can = o.miss > 0, hot = z.g === 'now', soon = z.g === 'close', w = can ? what(z) : (['Covered', '', MU] as const);
  // the time filter adds up every step inside it, so the rows add up to the sentence
  const amt = weeks ? usd(z.amt) : can && o.steps.length ? usd(cost(o.hit.length ? o.hit : o.next ? [o.next] : [])) : '', under = weeks && z.soon.length > 1 ? `${cm(z.sh)} shares, ${z.soon.length} steps` : w[1], off = !can || o.state === 'noview' ? '' : o.state === 'past' ? over(o, o.sets[0].k) : o.hit.length ? over(o, o.hit[o.hit.length - 1].p) : far(o.away);
  const held = `${cm(o.cs)}${o.cs === 1 ? ' call, ' : ' calls, '}${o.in.sh ? `${cm(o.in.sh)} shares` : `${cm(o.in.cb)} ${o.in.cb === 1 ? 'call' : 'calls'} bought`}`;
  const chev = `<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${MU}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex:none;display:block;visibility:${can ? 'visible' : 'hidden'};transform:rotate(${on ? 180 : 0}deg)"><path d="M5 9l7 7 7-7"></path></svg>`;
  const mark = `<span aria-hidden="true" style="flex:none;width:9px;height:9px;border-radius:50%;box-sizing:border-box;${hot ? `background:${Y}` : soon ? `border:2px solid ${Y}` : can ? `border:1.5px solid ${MU}` : `background:${DIM}`}"></span>`;
  const head = `<${can ? `button type="button" data-open="${id}" aria-expanded="${on}"` : 'div'} style="${FOC}cursor:${can ? 'pointer' : 'default'};width:100%;display:grid;grid-template-columns:9px minmax(0,1.1fr) minmax(0,1.5fr) minmax(0,1.25fr) minmax(0,.7fr) minmax(0,.6fr) 16px;gap:0 24px;align-items:center;min-height:${can ? 64 : 48}px">${mark}<span style="display:flex;flex-direction:column;min-width:0"><span style="display:flex;align-items:baseline;gap:9px;min-width:0">${sp(o.nm, 17, can ? INK : I2, 600, 'overflow:hidden;text-overflow:ellipsis')}${sp(o.in.px % 1 ? price(o.in.px) : pr(o.in.px), 14, MU)}</span>${o.who ? sp(o.who, 14, MU) : ''}</span>${can ? track(o) : `<span>${sp(held, 14, MU)}</span>`}<span style="display:flex;flex-direction:column">${sp(w[0], can ? 15 : 14, hot || soon ? Y : can ? INK : MU, can ? 600 : 400)}${under ? sp(under, 14, MU) : ''}</span>${sp(off, 15, soon ? INK : MU)}${sp(amt, 16, INK, 600, 'text-align:right')}${chev}</${can ? 'button' : 'div'}>`;
  return `<div data-k="${id}" style="scroll-margin-top:110px;border-top:${i ? '1px solid rgba(255,255,255,.08)' : '0'}">${head}${on ? `<div style="padding:10px 33px 30px">${html(o)}</div>` : ''}</div>`;
}

/** The whole page. `at` = the prices the rows were sorted by. */
export function board(A: S1[], st: Pick, at: Still) {
  const live = new Map(A.map((o) => [keyOf(o), o])), t = TIMES.find((x) => x[0] === st.days) ?? TIMES[1];
  // sorted by the prices of when he came, drawn with the prices of now
  const L: Z[] = sorted(A.map((o) => ({ ...o, px: o.in.px, ...at[keyOf(o)] })), t[0]).map((z) => ({ ...z, o: live.get(keyOf(z.o))! }));
  if (!L.length) return `<p style="margin:0;font-size:17px;line-height:24px;color:${MU}">No calls sold in this account.</p>`;
  const F = filters(L), g = (k: string) => L.filter((z) => z.g === k), tot = F.amt.weeks, need = once(F.now.filter((z) => z.o.state === 'past' || hits(z.o).length)), blind = once(F.now.filter((z) => z.o.state === 'noview')), all = L.some((z) => z.o.miss);
  // the sentence. Each name opens its row
  const nm = (x: { nm: string; k: string }, m = '') => `<span style="white-space:nowrap"><button type="button" data-go="${x.k}" style="all:unset;cursor:pointer;color:${INK};border-bottom:1.5px solid ${DIM}">${x.nm}</button>${m ? ` ${m}` : ''}</span>`;
  const join = (a: string[], mx: number) => { const B = a.slice(0, mx), r = a.length - B.length; return r ? `${B.join(', ')} and ${r} more` : B.length < 2 ? B.join('') : `${B.slice(0, -1).join(', ')} and ${B[B.length - 1]}`; };
  const most = once(F.weeks).sort((a, b) => b.amt - a.amt), only = need.length === 1 && most.length === 1 && most[0].t === need[0].t;
  const say = (need.length ? `${join(need.map((x) => nm(x)), 4)}${need.length === 1 ? ' needs' : ' need'} you now. ` : blind.length ? '' : 'Nothing needs you now. ') + (blind.length ? `${join(blind.map((x) => nm(x)), 3)}${blind.length === 1 ? ' needs' : ' need'} your view. ` : '')
    + `<span style="color:${I2};font-weight:500">${tot ? `Up to <span style="color:${INK};font-weight:600">${usd(tot)}</span> of shares might need to be added ${t[2]}${most.length > 1 ? `: ${join(most.map((x) => nm(x, usd(x.amt))), 5)}` : only ? '' : `, for ${nm(most[0])}`}.` : all ? `No step is near enough to be reached ${t[2]}.` : 'Every call you sold is covered.'}</span>`;
  const tile = (f: Show, l: string, n: number, amt: number) => { const on = st.f === f; return `<button type="button" data-f="${f}" aria-pressed="${on}"${n ? '' : ' disabled'} style="${FOC}cursor:${n ? 'pointer' : 'default'};min-width:0;padding:16px 20px;border-radius:20px;background:${on ? '#2C2D31' : '#1A1B1E'};box-shadow:inset 0 0 0 ${on ? `1.5px ${INK}` : '1px rgba(255,255,255,.05)'};display:flex;flex-direction:column;opacity:${n ? 1 : 0.5}"><span style="display:flex;align-items:center;gap:8px">${f === 'now' && n ? `<span aria-hidden="true" style="width:8px;height:8px;border-radius:50%;background:${Y}"></span>` : ''}${sp(l, 15, on ? INK : I2, 500)}</span><span style="display:flex;align-items:baseline;gap:8px;margin-top:2px">${sp(String(n), 28, INK, 600, 'letter-spacing:-.03em')}${amt ? sp(usd(amt), 15, MU) : ''}</span></button>`; };
  let H = `<div style="font-family:Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;color:${INK};-webkit-font-smoothing:antialiased">`;
  const seg = `<span role="group" aria-label="How far ahead" style="flex:none;display:inline-flex;padding:3px;border-radius:999px;background:#25262A">${TIMES.map((x) => { const on = x[0] === t[0]; return `<button type="button" data-d="${x[0]}" aria-pressed="${on}" style="${FOC}cursor:pointer;height:34px;padding:0 14px;border-radius:999px;font-size:15px;line-height:34px;font-weight:500;white-space:nowrap;background:${on ? INK : 'transparent'};color:${on ? '#161616' : I2}">${x[1]}</button>`; }).join('')}</span>`;
  H += `<div style="display:flex;align-items:flex-end;justify-content:space-between;gap:32px"><p style="margin:0;max-width:900px;font-size:24px;line-height:36px;font-weight:600;letter-spacing:-.02em;text-wrap:pretty">${say}</p>${seg}</div>`;
  H += `<div role="group" aria-label="Show" style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:24px">${tile('now', 'Needs you now', once(F.now).length, F.amt.now)}${tile('close', 'Within 2%', once(F.close).length, F.amt.close)}${tile('weeks', t[3], most.length, tot)}${tile('all', 'Everything', once(L).length, 0)}</div>`;
  const G: [string, string, Z[]][] = st.f === 'weeks' ? [['weeks', t[3], F.weeks]] : ([['now', 'Needs you now', F.now], ['close', 'Within 2%', F.close], ['weeks', t[4], g('weeks')], ['later', 'Later', g('later')], ['covered', 'All calls covered', g('covered')]] as [string, string, Z[]][]).filter((x) => x[2].length && (st.f === 'all' || st.f === x[0]));
  return H + G.map(([k, l, R]) => { const N = once(R), fold = k === 'covered' && !st.cov && R.length > 3; return `<section aria-label="${l}" style="margin-top:34px"><div style="display:flex;align-items:baseline;gap:9px;margin-bottom:10px">${sp(l, 19, INK, 600, 'letter-spacing:-.01em')}${sp(String(N.length), 16, MU)}</div><div style="border-radius:24px;background:#1A1B1E;padding:4px 24px">${fold ? `<button type="button" data-cov="1" style="${FOC}cursor:pointer;width:100%;display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:56px"><span style="min-width:0;font-size:16px;line-height:22px;color:${I2}">${names(N.map((x) => x.nm))}</span>${sp('Show', 15, MU)}</button>` : R.map((z, j) => row(z, st, j)).join('')}</div></section>`; }).join('') + '</div>';
}
