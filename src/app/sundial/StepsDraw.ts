// Steps to cover: the drawing, once, for the strip and the card under a position, the opened position, a row of the page
// Coverage and the yellow pill (from the design's cover-steps.js). The rules and the numbers come from the server's steps-rules.ts. A view he
// changed a second ago is worked out here with the same file. It only shows. Nothing here can place an order.
import { plan, type In, type Out, type Step } from '../../../supabase/functions/sunny-pages/steps-rules';
import { ACCT_NAME } from '../lib/state';
import { usd } from '../lib/fmt';
import type { Mine } from './ViewsStore';

/** `iv` = the usual move in a year from the option prices, in percent. */
/** `was` = the close before the last one, only while the last close is today's. */
export interface Row extends Out { b: 'S' | 'N'; in: In; iv: number; was?: number | null }
export type StepsData = Record<string, Row[]>;
export interface S1 extends Row { t: string; nm: string; /** his name for the account, when two accounts hold this company */ who: string; view: number | null; next: Step | null; hit: Step[] }
export const INK = '#E4E5E8', I2 = '#AEB1B8', MU = '#8B8E95', DIM = '#5E6168', Y = '#FFF000';
const R = '#FF3D52', BK = '#161616', NM = { done: 'Done', reached: 'Reached', next: 'Next', waiting: 'Waiting' };
const esc = (x: string) => x.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const cm = (v: number) => Math.round(v).toLocaleString('en-US');
const rnd = (p: number) => (p >= 100 ? Math.round(p) : Math.round(p * 10) / 10);
export const pr = (p: number) => '$' + (p >= 100 || p % 1 === 0 ? cm(p) : p.toFixed(2));
export const shs = (q: number) => cm(q) + (q === 1 ? ' share' : ' shares'), pts = (u: number) => (u ? u + (u === 1 ? ' put' : ' puts') : '');
/** How far a step is. In the day the price can be above it already: only a close counts, so it says just that. */
export const far = (a: number | null) => (a == null ? '' : a < 0 ? 'above it now' : a.toFixed(1) + '% away'), and = (z: { q: number; u: number }) => shs(z.q) + (z.u ? ', ' + pts(z.u) : '');

/** A price the stock closed above. On the day itself it says so, from the next day on it says where the stock is (Nik, 28 December 2026). */
export const over = (o: Pick<Row, 'in' | 'was'>, p: number) => (o.in.close <= p ? '' : o.was != null && o.was <= p ? 'closed above it today' : o.in.px > p ? 'above it now' : '');
const Cap = (s: string) => s && s[0].toUpperCase() + s.slice(1);
/** The steps of one company as they stand with his view of this moment, one for each account that holds it. */
export function stepsOf(d: StepsData | undefined, t: string, nm: string, m: Mine): S1[] {
  const L = d?.[t] ?? [];
  return L.map((r) => {
    const v = m.v as In['view'], same = v === r.in.view, o: Out = same ? r : plan({ ...r.in, view: v, base: Object.fromEntries(r.sets.map((s) => [String(s.k), r.in.close])) });
    return { ...o, b: r.b, in: r.in, iv: r.iv, was: r.was, t, nm: esc(nm), who: L.length > 1 ? ACCT_NAME[r.b] : '', view: v, next: o.steps.find((s) => s.st === 'next') ?? null, hit: o.steps.filter((s) => s.st === 'reached') };
  });
}
const sum = (L: Step[]) => ({ q: L.reduce((a, x) => a + x.q, 0), u: L.reduce((a, x) => a + x.u, 0) }), top = (o: S1) => (o.state === 'past' ? o.sets[0].k : o.hit[o.hit.length - 1].p);

/** One stop: done has a check, reached is yellow, next has a white ring. From 20 px up it carries its number. */
function dot(st: Step['st'], s: number, n = 0, bg = '#1A1B1E') {
  const c = s / 2, t = (k: string) => (n && s >= 20 ? `<text x="${c}" y="${c + 4.3}" text-anchor="middle" style="font:600 12px Inter,system-ui,sans-serif;fill:${k}">${n}</text>` : '');
  return `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}" style="display:block;flex:none">${st === 'done' ? `<circle cx="${c}" cy="${c}" r="${c}" fill="${INK}"/><path d="M${c - s * 0.2} ${c + s * 0.02}l${s * 0.14} ${s * 0.14} ${s * 0.27} -${s * 0.29}" fill="none" stroke="#101113" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` : st === 'reached' ? `<circle cx="${c}" cy="${c}" r="${c}" fill="${Y}"/>${t(BK)}` : `<circle cx="${c}" cy="${c}" r="${c - 1}" fill="${bg}" stroke="${st === 'next' ? INK : DIM}" stroke-width="${n ? 1.5 : 2}"/>${t(st === 'next' ? INK : MU)}`}</svg>`;
}
/** A checkered flag on every strike. The last one is white, the ones on the way are gray and smaller. */
function flag(last: boolean) {
  const k = last ? 4 : 3, C = last ? INK : MU, w = k * 5, h = k * 3, H = last ? 28 : 21; let q = '';
  for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) if ((x + y) % 2 === 0) q += `<rect x="${x * k}" y="${1 + y * k}" width="${k}" height="${k}" fill="${C}"/>`;
  return `<svg aria-hidden="true" width="${w + 2}" height="${H}" viewBox="0 0 ${w + 2} ${H}" style="display:block;flex:none"><rect x=".5" y="1.5" width="${w - 1}" height="${h - 1}" fill="none" stroke="${C}" stroke-width="1"/>${q}<rect x="${w}" y="0" width="2" height="${H}" rx="1" fill="${C}"/></svg>`;
}
export const sp = (t: string, s: number, c: string, w = 400, x = '') => `<span style="font-size:${s}px;line-height:${Math.round(s * 1.4)}px;color:${c};font-weight:${w};white-space:nowrap;${x}">${t}</span>`;

const gl = (v: number) => (v < 0 ? '#D0868A' : '#8CB29B');
/** A race: today is where the runner is, a numbered stop for each step, a flag at each strike, the profit under the last flag. */
function line(o: S1) {
  const px = o.in.px, one = o.sets.length === 1, all = [...o.done, ...o.steps], g = o.goal, last = Math.max(...o.sets.map((s) => s.k), g ? g.p : 0), lo = Math.min(px, ...o.sets.map((s) => s.f), ...all.map((x) => x.p)), hi = Math.max(px, last), X = (p: number) => ((p - lo) / (hi - lo)) * 100, nx = X(px), LY = 74, taken: [number, number][] = [[nx, 4]];
  const at = (x: number, inner: string, top: number, z = 1, off = '') => `<span style="position:absolute;left:${x.toFixed(2)}%;top:${top}px;${off ? `margin-left:${off};` : ''}transform:translateX(-${x < 4 ? 0 : x > 96 ? 100 : 50}%);display:flex;flex-direction:column;align-items:${x < 4 ? 'flex-start' : x > 96 ? 'flex-end' : 'center'};z-index:${z}">${inner}</span>`;
  let H = `<span style="position:absolute;left:0;right:0;top:${LY - 1}px;height:2px;border-radius:1px;background:rgba(255,255,255,.14)"></span><span style="position:absolute;left:0;width:${nx.toFixed(2)}%;top:${LY - 1}px;height:2px;border-radius:1px;background:${INK}"></span>`, seen = -9;
  H += at(nx, sp('Today', 14, MU) + sp(pr(px), 16, INK, 600, 'margin-top:-1px'), o.sets.some((s) => Math.abs(X(s.k) - nx) < 7) ? 3 : 18, 3) + `<span style="position:absolute;left:${nx.toFixed(2)}%;top:${LY - 7}px;width:14px;height:14px;margin-left:${nx > 97 ? -14 : nx < 3 ? 0 : -7}px;border-radius:50%;background:${INK};box-shadow:0 0 0 4px var(--cs-bg,#1A1B1E);z-index:4"></span>`;
  const F = o.sets.map((s) => s.k); if (g && !F.includes(g.p)) F.push(g.p);
  // a strike name that would touch another one stays out. Its flag stays
  F.sort((a, b) => b - a).forEach((k) => { const x = X(k), L = k === last, ok = taken.every((t) => Math.abs(t[0] - x) > t[1] + 3); H += `<span style="position:absolute;left:${x.toFixed(2)}%;top:${LY - (L ? 28 : 21)}px;transform:translateX(-${L ? 100 : 93}%);z-index:1">${flag(L)}</span>`; if (ok) { taken.push([x, 4]); H += at(x, L ? `<span style="display:flex;align-items:baseline;gap:6px">${sp('Goal', 15, MU)}${sp(pr(k), 18, INK, 600)}</span>` : sp(pr(k), 15, I2, 600), L ? 14 : 24); } });
  // names under the line that would touch move apart by just what is missing, half each. `cqw` is a hundredth of the line's width
  const D = [...all].sort((p, q) => p.p - q.p), wide = (x: Step) => Math.max(pr(x.p).length * 9.4, shs(x.q).length * 6.9) / 2 + 5, push = (i: number) => (D[i - 1] && D[i] ? `max(0px,(${(wide(D[i - 1]) + wide(D[i])).toFixed(0)}px - ${(X(D[i].p) - X(D[i - 1].p)).toFixed(2)}cqw)/2)` : '0px');
  // the profit stands under the last flag. Where the last step's name would touch it, it stays out: the numbers below the line say it too
  const gw = g && D.length ? usd(g.all, true).length * 12.5 : 0, need = one && gw ? Math.round(((Math.max(gw, 76) + wide(D[D.length - 1]) + 8) * 100) / Math.max(1, 100 - X(D[D.length - 1].p))) : 0, room = need ? `max-width:clamp(0px,(100cqw - ${need}px)*999,240px);` : '';
  // two steps very close are one stop. The list below names both
  D.forEach((x, i) => { const y = X(x.p); if (!one && x.st === 'waiting' && y - seen < 2.2) return; seen = y; H += `<span style="position:absolute;left:${y.toFixed(2)}%;top:${LY - 12}px;transform:translateX(-50%);z-index:2;border-radius:50%;box-shadow:0 0 0 4px var(--cs-bg,#1A1B1E)">${dot(x.st, 24, x.n)}</span>`; if (one) H += at(y, sp(pr(x.p), 16, x.st === 'waiting' ? I2 : INK, 600) + sp(shs(x.q), 14, x.st === 'waiting' ? MU : I2) + sp(pts(x.u) || '&nbsp;', 14, MU), LY + 20, 1, `calc(${push(i)} - ${push(i + 1)})`); });
  if (g) H += at(100, `<span style="display:flex;flex-direction:column;align-items:flex-end;overflow:hidden;${room}">${sp(usd(g.all, true), 22, gl(g.all), 600, 'letter-spacing:-.02em') + sp('at the goal', 14, MU)}</span>`, LY + 18);
  return `<div style="container-type:inline-size;margin:0 8px"><div style="position:relative;height:${one ? LY + 82 : LY + 66}px">${H}</div></div>`;
}
/** Two sets or more: one list in price order, what is done at the end. */
const rows = (o: S1) => `<div style="display:flex;flex-direction:column;margin-top:18px">${[...o.steps, ...o.done].map((x) => { const on = x.st === 'reached' || x.st === 'next', c = on ? INK : x.st === 'done' ? MU : I2; return `<div style="display:grid;grid-template-columns:44px repeat(4,minmax(0,1fr)) 80px;align-items:center;min-height:44px;border-top:1px solid rgba(255,255,255,.07)">${dot(x.st, 24, x.n)}${sp(pr(x.p), 16, c, 600)}${sp(shs(x.q), 15, on ? INK : I2)}${sp(pts(x.u), 15, MU)}${sp(x.st === 'done' ? '' : x.st === 'reached' ? over(o, x.p) : far((x.p / o.in.px - 1) * 100), 15, MU)}${sp(NM[x.st], 15, x.st === 'reached' ? Y : on ? INK : MU, on ? 600 : 400, 'text-align:right')}</div>`; }).join('')}</div>`;
const big = (a: string, b: string) => `<span style="display:flex;flex-direction:column">${sp(a, 13, MU)}${sp(b, 18, INK, 600)}</span>`;

/** On the day it closed above, the next close is the one that can take it back. */
const note = (o: S1) => (o.hit.length && over(o, top(o)) === 'closed above it today' ? o.say.replace('. If it closes below today,', ' today. If the next close is below it,') : o.say);
/** Everything about one company's steps: in the opened position and in a row of Coverage. */
export function html(o: S1) {
  const t = o.hit[0] ?? o.next, past = o.state === 'past', head = (l: string, y: boolean, v: string, s: string) => `<span style="display:flex;flex-direction:column">${sp(l, 13, y ? Y : MU, y ? 600 : 400)}<span style="display:flex;align-items:baseline;gap:10px">${sp(v, 34, INK, 600, 'letter-spacing:-.02em;line-height:40px')}${sp(s, 15, I2)}</span></span>`;
  const hd = past ? head('Past the strike', true, pr(o.sets[0].k), [`${cm(o.miss)} shares still missing`, over(o, o.sets[0].k)].filter(Boolean).join(', ')) : !t || o.state === 'covered' || o.state === 'none' || o.state === 'noview' ? sp(o.say, 20, I2, 500, 'white-space:normal') : head(t.st === 'reached' ? 'Reached' : 'Next step', t.st === 'reached', pr(t.p), t.st === 'reached' ? [and(t), over(o, t.p)].filter(Boolean).join(', ') : far(o.away));
  let S = `<div style="font-family:Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;color:${INK};-webkit-font-smoothing:antialiased"><div style="display:flex;align-items:flex-end;justify-content:space-between;gap:24px">${hd}<span style="display:flex;gap:36px">${big('Calls sold', cm(o.cs))}${big('Shares held', cm(o.in.sh))}${o.in.cb ? big('Calls bought', cm(o.in.cb)) : ''}${big('Missing', cm(o.miss))}</span></div>`;
  if (o.steps.length) {
    const g = o.goal;
    if (o.say && !past) S += `<div style="margin-top:16px;display:flex;align-items:center;gap:8px"><span style="flex:none;width:7px;height:7px;border-radius:50%;background:${o.tone === 'r' ? R : o.tone === 'y' ? Y : MU}"></span>${sp(note(o), 15, o.tone ? INK : I2, o.tone ? 500 : 400, 'white-space:normal')}</div>`;
    S += `<div style="margin-top:26px">${line(o)}</div>${o.sets.length > 1 ? rows(o) : ''}<div style="display:flex;flex-wrap:wrap;gap:14px 40px;margin-top:18px;padding-top:16px;border-top:1px solid rgba(255,255,255,.08)">${big('Cost of the shares', usd(o.cost))}${g ? `${big('Shares you hold', usd(g.held, true))}${big('Shares added', usd(g.add, true))}${big('Left to earn on the calls', usd(g.left, true))}${big('Puts and interest', usd(g.fee, true))}<span style="display:flex;flex-direction:column;margin-left:auto;align-items:flex-end">${sp('Profit from today, at the goal', 13, MU)}${sp(usd(g.all, true), 18, gl(g.all), 600)}</span>` : ''}</div>`;
  }
  return S + '</div>';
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
  [...o.done, ...o.steps].sort((p, q) => p.p - q.p).forEach((x) => { const y = X(x.p); if (x.st === 'waiting' && y - last < 3.5) return; last = y; H += `<span style="position:absolute;left:${y.toFixed(1)}%;top:1px;transform:translateX(-50%)">${dot(x.st, 12, 0, '#222327')}</span>`; });
  const all = A.filter((x) => x.cs && x.miss), tot = (x: S1) => `${x.done.length} of ${x.done.length + x.steps.length}`;
  return `<div style="box-sizing:border-box;height:310px;border-radius:28px;overflow:hidden;display:flex;flex-direction:column;background:#222327"><div style="padding:22px 26px 20px;background:${Y}"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px">${sp(nm, 17, BK, 600, 'letter-spacing:-.01em')}${sp(Cap(over(o, top(o))) || 'Reached', 13, BK, 600)}</div><div style="margin-top:8px;font-size:44px;line-height:50px;font-weight:600;letter-spacing:-.035em;white-space:nowrap;color:${BK}">${pr(top(o))}</div>${up.map((x) => `<div>${sp(`${two ? `${x.who}: ` : ''}${b(x)}`, up.length > 1 ? 14 : 15, BK, 500)}</div>`).join('')}</div><div style="flex:1;display:flex;flex-direction:column;padding:22px 26px 20px"><div style="position:relative;height:14px">${H}</div><div style="margin-top:8px;display:flex;justify-content:space-between;gap:10px"><span>${sp('Today ', 13, MU, 400, 'margin-right:4px')}${sp(pr(rnd(px)), 13, INK, 600)}</span><span>${sp(K.length > 1 ? 'Goals ' : 'Goal ', 13, MU, 400, 'margin-right:4px')}${sp(pr(K[0]) + (K.length > 1 ? ` to ${pr(K[K.length - 1])}` : ''), 13, INK, 600)}</span></div><div style="margin-top:auto;display:flex;flex-direction:column;gap:3px">${row('Shares missing', all.map((x) => (two ? `${x.who} ` : '') + cm(x.miss)).join(', '))}${row('Steps done', all.map((x) => (two ? `${x.who} ` : '') + tot(x)).join(', '))}</div></div></div>`;
}
export const awake = (A: S1[]) => A.some((o) => o.awake);
export const under = (A: S1[]) => (awake(A) ? tile(A[0].nm, A) : nap(A[0].nm, A));
/** What a screen reader says, and what an open card is remembered by. */
export const tell = (A: S1[], nm: string) => `${nm}. ${(A.some((o) => o.cs) ? A.filter((o) => o.cs) : A.slice(0, 1)).map((o) => `${o.who ? `${o.who}: ` : ''}${o.awake ? (o.state === 'past' ? `${Cap(over(o, top(o))).replace(/ it\b/, ` the ${pr(top(o))} strike`) || `Closed above the ${pr(top(o))} strike`}, ${cm(o.miss)} shares missing` : `${Cap(over(o, top(o))).replace(/ it\b/, ` ${pr(top(o))}`) || `Closed above ${pr(top(o))}`}. ${o.hit.length > 1 ? `${o.hit.length} steps: ` : 'Step: '}${and(sum(o.hit))}`) : o.miss && o.next ? `Next step ${pr(o.next.p)}, ${shs(o.next.q)}, ${far(o.away)}` : said(o)}`).join('. ')}. Open it`;
