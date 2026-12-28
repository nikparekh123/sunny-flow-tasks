// Steps to cover: the drawing, once, for the strip and the card under a position, the opened position, the page Steps and the
// yellow pill (from the design's cover-steps.js). The rules and the numbers come from the server's steps-rules.ts. A view he
// changed a second ago is worked out here with the same file. It only shows. Nothing here can place an order.
import { plan, type In, type Out, type Step } from '../../../supabase/functions/sunny-pages/steps-rules';
import { ACCT_NAME } from '../lib/state';
import { price, usd } from '../lib/fmt';
import { VW } from './CardData';
import type { Mine } from './ViewsStore';

export interface Row extends Out { b: 'S' | 'N'; in: In }
export type StepsData = Record<string, Row[]>;
export interface S1 extends Row { t: string; nm: string; /** his name for the account, when two accounts hold this company */ who: string; view: number | null; next: Step | null; hit: Step[] }
const INK = '#E4E5E8', I2 = '#AEB1B8', MU = '#8B8E95', DIM = '#5E6168', Y = '#FFF000', R = '#FF3D52', G = '#00ECA0', BK = '#161616', NM = { done: 'Done', reached: 'Reached', next: 'Next', waiting: 'Waiting' };
const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const cm = (v: number) => Math.round(v).toLocaleString('en-US'), rnd = (p: number) => (p >= 100 ? Math.round(p) : Math.round(p * 10) / 10);
export const pr = (p: number) => '$' + (p >= 100 || p % 1 === 0 ? cm(p) : p.toFixed(2));
const shs = (q: number) => cm(q) + (q === 1 ? ' share' : ' shares'), pts = (u: number) => (u ? u + (u === 1 ? ' put' : ' puts') : ''), far = (a: number | null) => (a == null ? '' : Math.abs(a).toFixed(1) + '% away'), and = (z: { q: number; u: number }) => shs(z.q) + (z.u ? ', ' + pts(z.u) : '');

/** The steps of one company as they stand with his view of this moment, one for each account that holds it. */
export function stepsOf(d: StepsData | undefined, t: string, nm: string, m: Mine): S1[] {
  const L = d?.[t] ?? [];
  return L.map((r) => {
    const v = m.v as In['view'], same = v === r.in.view, o: Out = same ? r : plan({ ...r.in, view: v, base: Object.fromEntries(r.sets.map((s) => [String(s.k), r.in.close])) });
    return { ...o, b: r.b, in: r.in, t, nm: esc(nm), who: L.length > 1 ? ACCT_NAME[r.b] : '', view: v, next: o.steps.find((s) => s.st === 'next') ?? null, hit: o.steps.filter((s) => s.st === 'reached') };
  });
}
const sum = (L: Step[]) => ({ q: L.reduce((a, x) => a + x.q, 0), u: L.reduce((a, x) => a + x.u, 0) }), top = (o: S1) => (o.state === 'past' ? o.sets[0].k : o.hit[o.hit.length - 1].p);

function dot(st: Step['st'], s: number, bg = '#1A1B1E') { const c = s / 2; return `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" style="display:block;flex:none">${st === 'done' ? `<circle cx="${c}" cy="${c}" r="${c}" fill="${INK}"/><path d="M${c - s * 0.2} ${c + s * 0.02}l${s * 0.14} ${s * 0.14} ${s * 0.27} -${s * 0.29}" fill="none" stroke="#101113" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` : st === 'reached' ? `<circle cx="${c}" cy="${c}" r="${c}" fill="${Y}"/>` : `<circle cx="${c}" cy="${c}" r="${c - 1}" fill="${bg}" stroke="${st === 'next' ? INK : DIM}" stroke-width="2"/>`}</svg>`; }
const sp = (t: string, s: number, c: string, w = 400, x = '') => `<span style="font-size:${s}px;line-height:${Math.round(s * 1.4)}px;color:${c};font-weight:${w};white-space:nowrap;${x}">${t}</span>`;

/** The price line: today, every step, the strikes. */
function line(o: S1) {
  const px = o.in.px, one = o.sets.length === 1, all = [...o.done, ...o.steps], lo = Math.min(px, ...o.sets.map((s) => s.f), ...all.map((x) => x.p)), hi = Math.max(px, ...o.sets.map((s) => s.k)), X = (p: number) => ((p - lo) / (hi - lo)) * 100, nx = X(px);
  const a = (p: number, inner: string, y: number, z = 1) => { const x = X(p); return `<span style="position:absolute;left:${x.toFixed(2)}%;top:${y}px;transform:translateX(-${x < 4 ? 0 : x > 96 ? 100 : 50}%);display:flex;flex-direction:column;align-items:${x < 4 ? 'flex-start' : x > 96 ? 'flex-end' : 'center'};z-index:${z}">${inner}</span>`; };
  let H = `<span style="position:absolute;left:0;right:0;top:53px;height:2px;border-radius:1px;background:rgba(255,255,255,.14)"></span><span style="position:absolute;left:0;width:${nx.toFixed(2)}%;top:53px;height:2px;border-radius:1px;background:${INK}"></span>`, last = -9;
  H += a(px, sp('Today', 13, MU) + sp(pr(px), 15, INK, 600, 'margin-top:-1px'), 0, 3) + `<span style="position:absolute;left:${nx.toFixed(2)}%;top:44px;width:2px;height:20px;margin-left:${nx > 96 ? -2 : nx < 4 ? 0 : -1}px;border-radius:1px;background:${INK}"></span>`;
  // two steps a dollar apart are one dot. The list below names both
  [...all].sort((p, q) => p.p - q.p).forEach((x) => { if (!one && x.st === 'waiting' && X(x.p) - last < 1.6) return; last = X(x.p); H += `<span style="position:absolute;left:${X(x.p).toFixed(2)}%;top:46px;transform:translateX(-50%);z-index:2;border-radius:50%;box-shadow:0 0 0 4px var(--cs-bg,#1A1B1E)">${dot(x.st, 16)}</span>`; if (one) H += a(x.p, sp(pr(x.p), 16, x.st === 'waiting' ? I2 : INK, 600) + sp(shs(x.q), 14, x.st === 'waiting' ? MU : I2) + sp(pts(x.u) || '&nbsp;', 14, MU), 72); });
  // a strike name that would touch the one before it stays out. The small line stays
  let lx = -99; o.sets.forEach((s) => { const x = X(s.k); if (!all.some((y) => Math.abs(X(y.p) - x) < 1)) H += `<span style="position:absolute;left:${x.toFixed(2)}%;top:44px;width:2px;height:20px;margin-left:${x > 96 ? -2 : -1}px;background:${MU}"></span>`; if (Math.abs(x - nx) > 9 && x - lx > 5) { lx = x; H += a(s.k, sp('Strike', 13, MU) + sp(pr(s.k), 15, I2, 600, 'margin-top:-1px'), 0); } });
  return `<div style="position:relative;height:${one ? 134 : 70}px;margin:0 8px">${H}</div>`;
}
/** Two sets or more: one list in price order, what is done at the end. */
const rows = (o: S1) => `<div style="display:flex;flex-direction:column;margin-top:18px">${[...o.steps, ...o.done].map((x) => { const on = x.st === 'reached' || x.st === 'next', c = on ? INK : x.st === 'done' ? MU : I2; return `<div style="display:grid;grid-template-columns:32px repeat(4,minmax(0,1fr)) 80px;align-items:center;min-height:44px;border-top:1px solid rgba(255,255,255,.07)">${dot(x.st, 14)}${sp(pr(x.p), 16, c, 600)}${sp(shs(x.q), 15, on ? INK : I2)}${sp(pts(x.u), 15, MU)}${sp(x.st === 'done' || x.st === 'reached' ? '' : far((x.p / o.in.px - 1) * 100), 15, MU)}${sp(NM[x.st], 15, x.st === 'reached' ? Y : on ? INK : MU, on ? 600 : 400, 'text-align:right')}</div>`; }).join('')}</div>`;
const big = (a: string, b: string) => `<span style="display:flex;flex-direction:column">${sp(a, 13, MU)}${sp(b, 18, INK, 600)}</span>`;

/** Everything about one company's steps: in the opened position and on the page Steps. */
export function html(o: S1) {
  const t = o.hit[0] ?? o.next, hd = !t || o.state === 'covered' || o.state === 'none' || o.state === 'noview' ? sp(o.say, 20, I2, 500, 'white-space:normal') : `<span style="display:flex;flex-direction:column">${sp(t.st === 'reached' ? 'Reached' : 'Next step', 13, t.st === 'reached' ? Y : MU, t.st === 'reached' ? 600 : 400)}<span style="display:flex;align-items:baseline;gap:10px">${sp(pr(t.p), 34, INK, 600, 'letter-spacing:-.02em;line-height:40px')}${sp(t.st === 'reached' ? and(t) : far(o.away), 15, I2)}</span></span>`;
  let S = `<div style="font-family:Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;color:${INK};-webkit-font-smoothing:antialiased"><div style="display:flex;align-items:flex-end;justify-content:space-between;gap:24px">${hd}<span style="display:flex;gap:36px">${big('Calls sold', cm(o.cs))}${big('Shares held', cm(o.in.sh))}${o.in.cb ? big('Calls bought', cm(o.in.cb)) : ''}${big('Missing', cm(o.miss))}</span></div>`;
  if (o.steps.length) {
    if (o.say) S += `<div style="margin-top:16px;display:flex;align-items:center;gap:8px"><span style="flex:none;width:7px;height:7px;border-radius:50%;background:${o.tone === 'r' ? R : o.tone === 'y' ? Y : MU}"></span>${sp(o.say, 15, o.tone ? INK : I2, o.tone ? 500 : 400, 'white-space:normal')}</div>`;
    S += `<div style="margin-top:26px">${line(o)}</div>${o.sets.length > 1 ? rows(o) : ''}<div style="display:flex;gap:44px;margin-top:18px;padding-top:16px;border-top:1px solid rgba(255,255,255,.08)">${big('Cost of the shares', usd(o.cost))}</div>`;
  }
  return S + '</div>';
}
function view(v: number | null) {
  const w = VW.find((x) => x[0] === v), up = v != null && v > 0, a = v == null ? '' : v ? `<span aria-hidden="true" style="color:${up ? G : R};font-size:12px;letter-spacing:.06em">${(up ? '\u25B2' : '\u25BC').repeat(Math.abs(v))}</span>` : `<span aria-hidden="true" style="display:inline-block;width:10px;height:2px;border-radius:1px;background:${MU}"></span>`;
  return `<span style="display:inline-flex;align-items:center;gap:7px">${a}${sp(w ? w[1] : 'No view yet', 14, INK, 500)}</span>`;
}
const card = (o: S1) => `<section aria-label="${o.nm}${o.who ? `, ${o.who}` : ''}" style="box-sizing:border-box;padding:26px 28px;border-radius:28px;background:#1A1B1E"><div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:20px"><span style="display:flex;align-items:baseline;gap:10px">${sp(o.nm, 24, INK, 600, 'letter-spacing:-.02em')}${o.who ? sp(o.who, 15, INK, 500) : ''}${sp(price(o.in.px), 15, I2)}</span>${view(o.view)}</div>${html(o)}</section>`;
/** The page Steps: every company with shares missing, reached first, then the closest. After them the ones that are covered. */
export function list(A: S1[]) {
  const d = (o: S1) => (o.hit.length ? -1 : o.away ?? 1e6), go = A.filter((o) => o.cs && o.miss).sort((a, b) => d(a) - d(b)), rest = A.filter((o) => o.cs && !o.miss);
  let H = `<div style="display:flex;flex-direction:column;gap:16px">${go.map(card).join('')}`;
  if (rest.length) H += `<section aria-label="Nothing to add" style="box-sizing:border-box;margin-top:${go.length ? 20 : 0}px"><div style="display:flex;align-items:baseline;gap:10px;margin-bottom:6px">${sp('All calls covered', 20, INK, 600, 'letter-spacing:-.01em')}${sp('nothing to add', 15, MU)}</div><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));column-gap:56px">${rest.map((o) => `<div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:13px 0;border-top:1px solid rgba(255,255,255,.08)"><span style="display:flex;align-items:baseline;gap:10px">${sp(o.nm, 16, INK, 500)}${o.who ? sp(o.who, 15, MU) : ''}</span>${sp(`${cm(o.cs)}${o.cs === 1 ? ' call, ' : ' calls, '}${o.in.sh ? shs(o.in.sh) : `${cm(o.in.cb)} ${o.in.cb === 1 ? 'call' : 'calls'} bought`}`, 15, MU)}</div>`).join('')}</div></section>`;
  else if (!go.length) H += `<p style="margin:0;font-size:16px;line-height:24px;color:${MU}">No calls sold in this account.</p>`;
  return H + '</div>';
}
/** The opened position begins with its steps. Only for companies with shares missing. */
export const opened = (A: S1[]) => A.filter((o) => o.miss && o.steps.length).map((o) => `<section class="pp-st"><h4>Steps to cover${o.who ? `<span style="font-weight:400;color:${MU}"> ${o.who}</span>` : ''}</h4>${html(o)}</section>`).join('');

// ---- under a position: asleep, warm or awake. Only a close wakes it
const said = (o: S1) => (o.warm && o.next ? `Close to ${pr(o.next.p)}, ${far(o.away)}` : o.miss && o.next ? `Next ${pr(o.next.p)}, ${far(o.away)}` : o.state === 'noview' ? 'Set your view' : o.cs ? 'Covered' : 'No calls sold');
function nap(nm: string, A: S1[]) {
  const L = A.some((o) => o.cs) ? A.filter((o) => o.cs) : A.slice(0, 1), soon = L.some((o) => o.warm), on = L.some((o) => o.miss > 0), two = L.length > 1, c = soon ? Y : on ? I2 : DIM;
  return `<div style="box-sizing:border-box;height:56px;border-radius:28px;padding:0 22px 0 18px;display:flex;align-items:center;gap:12px;background:${soon ? 'linear-gradient(90deg,rgba(255,240,0,.26),rgba(255,240,0,.05) 70%),' : ''}#141517;box-shadow:inset 0 0 0 1px ${soon ? 'rgba(255,240,0,.45)' : 'rgba(255,255,255,.09)'}"><span aria-hidden="true" style="position:relative;flex:none;width:18px;height:18px;color:${c}"><span${on ? ' class="cs-t"' : ''} style="position:absolute;inset:0"><svg width="18" height="18" viewBox="0 0 20 20" style="display:block"><circle cx="10" cy="10" r="8.5" style="fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-dasharray:.1 4.35"/></svg></span><span${on ? ' class="cs-d"' : ''} style="position:absolute;left:7.2px;top:7.2px;width:3.6px;height:3.6px;border-radius:50%;background:currentColor"></span></span><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;line-height:20px;font-weight:500;color:${soon ? INK : on ? I2 : MU}">${nm}</span>${two ? `<span style="display:grid;grid-template-columns:auto auto;column-gap:8px">${L.map((o) => { const k = o.warm ? INK : o.miss ? I2 : MU; return sp(o.who, 13, MU, 400, 'line-height:17px') + sp(said(o), 13, k, 400, 'line-height:17px;text-align:right'); }).join('')}</span>` : sp(said(L[0]), 14, soon ? INK : on ? I2 : MU)}</div>`;
}
/** The full card: the same two tones as a position card, yellow on top. */
function tile(nm: string, A: S1[]) {
  const up = A.filter((o) => o.awake), o = up[0], two = A.filter((x) => x.miss).length > 1, px = o.in.px, S = o.in.sold.map((q) => q[0]), lo = Math.min(px, ...o.in.sold.map((q) => q[2])), hi = Math.max(px, ...S), X = (p: number) => (hi > lo ? ((p - lo) / (hi - lo)) * 100 : 0), nx = X(px), K = o.sets.map((z) => z.k);
  const b = (x: S1) => `${x.state === 'past' ? `${cm(x.miss)} shares missing` : `${x.hit.length > 1 ? `${x.hit.length} steps: ` : ''}${and(sum(x.hit))}`}`, row = (l: string, v: string) => `<div style="display:flex;justify-content:space-between;gap:10px">${sp(l, 14, MU)}${sp(v, 14, INK, 600)}</div>`;
  let H = `<span style="position:absolute;left:0;right:0;top:6px;height:2px;border-radius:1px;background:rgba(255,255,255,.16)"></span><span style="position:absolute;left:0;top:6px;height:2px;border-radius:1px;width:${nx.toFixed(1)}%;background:${INK}"></span><span style="position:absolute;left:${nx.toFixed(1)}%;top:1px;width:2px;height:12px;margin-left:-1px;border-radius:1px;background:${INK}"></span>`, last = -9;
  [...o.done, ...o.steps].sort((p, q) => p.p - q.p).forEach((x) => { const y = X(x.p); if (x.st === 'waiting' && y - last < 3.5) return; last = y; H += `<span style="position:absolute;left:${y.toFixed(1)}%;top:1px;transform:translateX(-50%)">${dot(x.st, 12, '#222327')}</span>`; });
  const all = A.filter((x) => x.cs && x.miss), tot = (x: S1) => `${x.done.length} of ${x.done.length + x.steps.length}`;
  return `<div style="box-sizing:border-box;height:310px;border-radius:28px;overflow:hidden;display:flex;flex-direction:column;background:#222327"><div style="padding:22px 26px 20px;background:${Y}"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px">${sp(nm, 17, BK, 600, 'letter-spacing:-.01em')}${sp('Reached', 13, BK, 600)}</div><div style="margin-top:8px;font-size:44px;line-height:50px;font-weight:600;letter-spacing:-.035em;white-space:nowrap;color:${BK}">${pr(top(o))}</div>${up.map((x) => `<div>${sp(`${two ? `${x.who}: ` : ''}${b(x)}`, up.length > 1 ? 14 : 15, BK, 500)}</div>`).join('')}</div><div style="flex:1;display:flex;flex-direction:column;padding:22px 26px 20px"><div style="position:relative;height:14px">${H}</div><div style="margin-top:8px;display:flex;justify-content:space-between;gap:10px"><span>${sp('Today ', 13, MU, 400, 'margin-right:4px')}${sp(pr(rnd(px)), 13, INK, 600)}</span><span>${sp(K.length > 1 ? 'Strikes ' : 'Strike ', 13, MU, 400, 'margin-right:4px')}${sp(pr(K[0]) + (K.length > 1 ? ` to ${pr(K[K.length - 1])}` : ''), 13, INK, 600)}</span></div><div style="margin-top:auto;display:flex;flex-direction:column;gap:3px">${row('Shares missing', all.map((x) => (two ? `${x.who} ` : '') + cm(x.miss)).join(', '))}${row('Steps done', all.map((x) => (two ? `${x.who} ` : '') + tot(x)).join(', '))}</div></div></div>`;
}
export const awake = (A: S1[]) => A.some((o) => o.awake);
export const under = (A: S1[]) => (awake(A) ? tile(A[0].nm, A) : nap(A[0].nm, A));
/** What a screen reader says, and what an open card is remembered by. */
export const tell = (A: S1[], nm: string) => `${nm}. ${(A.some((o) => o.cs) ? A.filter((o) => o.cs) : A.slice(0, 1)).map((o) => `${o.who ? `${o.who}: ` : ''}${o.awake ? (o.state === 'past' ? `Closed above the ${pr(o.sets[0].k)} strike, ${cm(o.miss)} shares missing` : `Closed above ${pr(top(o))}. ${o.hit.length > 1 ? `${o.hit.length} steps: ` : 'Step: '}${and(sum(o.hit))}`) : o.miss && o.next ? `Next step ${pr(o.next.p)}, ${shs(o.next.q)}, ${far(o.away)}` : said(o)}`).join('. ')}. Open it`;
