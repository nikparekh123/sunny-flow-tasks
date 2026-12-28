// The sentences of both letters. Each is a rule on facts from letters-facts.ts: a sentence whose number is missing, or
// that would not be true today, is left out. The owner reads "your book"; the client reads "your portfolio", "we" for
// what Sunny did, and never sees prices to buy, calls to sell or how close a sold call is.
import { add, count, date, dayName, early, holiday, monday, month, next, prev } from './letters-days.ts';
import { and, AS, cap, pct, SECTORS, size, word, type Co, type Facts } from './letters-facts.ts';
import type { Item, Letter, Num, Row } from './letters-mail.ts';
import { sum } from './src.ts';

const tone = (v: number) => (v >= 0.005 ? 'up' as const : v <= -0.005 ? 'down' as const : undefined);
const num = (label: string, v: number | null, color = true): Num[] => (v == null ? [] : [{ v: pct(v), label, tone: color ? tone(v) : undefined }]);
/** A group inside a sentence. */
const low = (g: string) => (['AI', 'SPY', 'SpaceX', 'Consumer'].includes(g) ? g : g === 'Media and internet' ? 'media and internet companies' : g.toLowerCase()), many = (g: string) => /s$/.test(low(g));
const fewNames = (a: string[], n = 3) => (a.length <= n + 1 ? and(a) : `${a.slice(0, n).join(', ')} and ${word(a.length - n)} more`);
/** How big a move is, on the scale of a day or a week. */
const big = (v: number, week: boolean) => { const a = Math.abs(v), [x, y] = week ? [0.3, 1] : [0.15, 0.5]; return a < x ? 0 : a < y ? 1 : a < 1.5 ? 2 : 3; };
const did = (v: number, week = false) => { const b = big(v, week); return b === 0 ? 'barely moved' : b === 1 ? (v > 0 ? 'rose a little' : 'slipped') : b === 2 ? (v > 0 ? 'rose' : 'fell') : v > 0 ? 'rose strongly' : 'fell hard'; };
const rose = (v: number) => `${v > 0 ? 'rose' : 'fell'} ${size(v)}`, gained = (v: number) => (Math.abs(v) < 0.05 ? 'did not move' : `${v > 0 ? 'gained' : 'lost'} ${size(v)}`);

/** Something worth watching. s = how much it matters; tease = its few words for the subject; news = its clause for the opening (no digits there). */
interface Idea extends Item { s: number; k: string; tease: string; news?: string; bad?: boolean; co?: string }

const fundText = (f: Facts, c: Co) => { const m = f.mv(c.fund); return m == null || !AS[c.fund] ? null : { m, s: `${AS[c.fund]} ${gained(m)}` }; };

function ideas(f: Facts): Idea[] {
  const { day, last, kind, client, book } = f, week = kind === 'weekend', out: Idea[] = [], Your = `your ${book}`;
  const a = week ? next(last) : day, fri = add(monday(a), 4), share = (c: Co) => c.w ? `It is ${pct(c.w, false)} of ${Your}` : 'You hold it through options';
  // a company moving before the open
  for (const c of f.cos) {
    const p = f.pre(c.t); if (p == null || Math.abs(p) < 3) continue;
    const r = c.rivals.map((t) => f.pre(t)).filter((x): x is number => x != null), alone = r.length > 0 && r.every((x) => Math.abs(x) < 1 || Math.abs(x) < Math.abs(p) / 4);
    out.push({ s: 100 + Math.abs(p), k: 'pre', co: c.t, bad: p < 0, t: `${c.name} is ${p < 0 ? 'falling' : 'rising'}${alone ? ' on its own' : ' before the open'}.`, b: `It is ${p < 0 ? 'down' : 'up'} ${size(p)} before the open. ${alone ? (r.every((x) => Math.abs(x) < 0.5) ? 'Its rivals barely moved.' : 'Its rivals moved far less.') : `${share(c)}.`}`,
      tease: `${c.name} ${p < 0 ? 'fell' : 'rose'}${alone ? ' alone' : ' overnight'}`, news: `one of your companies is having a very ${p < 0 ? 'bad' : 'good'} day${alone ? ' all by itself' : ''}` });
  }
  // the next reports of companies held. A date the company has not confirmed is only "expected".
  const rep = f.reports(a, week ? fri : add(day, 7)).map((e) => ({ e, c: f.any(e.t) })).sort((x, y) => (x.e.d < y.e.d ? -1 : x.e.d > y.e.d ? 1 : y.c.w - x.c.w));
  const at = (w: string | null) => (w === 'amc' ? ', after the close' : w === 'bmo' ? ', before the open' : '');
  const last1 = (c: Co) => { const p = f.src.earnings.filter((e) => e.t === c.t && !e.est && e.d < last).at(-1); if (!p) return ''; const m = f.dayMove(c.t, p.when === 'bmo' ? p.d : next(p.d)); return m == null ? '' : ` After its last report it ${rose(m)} in a day.`; };
  for (const { e, c } of rep.slice(0, 2)) out.push({ s: 90 - 4 * count(a, e.d) + Math.min(6, c.w / 3), k: 'report', co: c.t, t: `${c.name} ${e.est ? 'is expected to report' : 'reports'} ${f.on(e.d)}${at(e.when)}.`, b: `${share(c)}.${last1(c)}`, tease: `${c.name} ${e.d === day || e.d === add(day, 1) ? `reports ${f.on(e.d)}` : 'is next'}`, news: `one of your companies reports ${/\d/.test(f.on(e.d)) ? 'soon' : f.on(e.d)}` });
  // the government's big dates
  const jobs = f.fred('PAYEMS'), un = f.fred('UNRATE').at(-1)?.[1], cpi = f.yearly('CPIAUCNS').at(-1), hi = f.fred('DFEDTARU').at(-1)?.[1], lo = f.fred('DFEDTARL').at(-1)?.[1];
  const clock = (t: string | null) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}`; };
  const MAC: Record<string, { n: string; short: string; v: string; b: string }> = {
    jobs: { n: 'The jobs report', short: 'the jobs report', v: 'comes out', b: jobs.length > 1 && un != null ? `Last time the US ${jobs.at(-1)![1] >= jobs.at(-2)![1] ? 'added' : 'lost'} ${Math.round(Math.abs(jobs.at(-1)![1] - jobs.at(-2)![1]) * 1000).toLocaleString('en-US')} jobs, and unemployment was ${un.toFixed(1)}%.` : '' },
    inflation: { n: 'The next inflation numbers', short: 'the inflation numbers', v: 'come out', b: cpi ? `Last time prices were ${pct(cpi[1], false)} higher than a year ago. The Fed wants 2%.` : '' },
    rates: { n: 'The Fed’s decision on interest rates', short: 'the Fed’s decision', v: 'comes', b: hi != null && lo != null ? `Its rate is between ${lo.toFixed(2)}% and ${hi.toFixed(2)}% now.` : '' } };
  const mac = f.events(a, add(day, 60)).filter((m) => m.imp >= 3 && MAC[m.cat]), soon = mac.filter((m) => m.d <= (week ? fri : add(day, 6)));
  for (const m of soon.slice(0, 2)) out.push({ s: 86 - 4 * count(a, m.d), k: m.cat, t: `${MAC[m.cat].n} ${MAC[m.cat].v} ${f.on(m.d)}${m.t ? `, at ${clock(m.t)}` : ''}.`, b: MAC[m.cat].b, tease: `${MAC[m.cat].short} ${MAC[m.cat].v} ${f.on(m.d)}`, news: `${MAC[m.cat].short} ${MAC[m.cat].v} ${f.on(m.d)}` });
  if (!soon.length && mac[0]) out.push({ s: 14, k: mac[0].cat, t: `The next big date is ${MAC[mac[0].cat].short}.`, b: `It ${MAC[mac[0].cat].v.replace('come ', 'comes ')} on ${dayName(mac[0].d)}, ${date(mac[0].d)}. ${MAC[mac[0].cat].b}`.replace('It come ', 'It comes ').trim(), tease: `${MAC[mac[0].cat].short} ${MAC[mac[0].cat].v} next` });
  // short days and holidays
  const quiet = 'Prices can jump more than usual on quiet days.', shut = [0, 1, 2, 3, 4].map((i) => add(monday(a), i)).filter((d) => d >= a && holiday(d)), half = [0, 1, 2, 3, 4].map((i) => add(monday(a), i)).filter((d) => d >= a && early(d));
  if (week && (shut.length || half.length)) out.push({ s: 74, k: 'short', t: 'A short week, with fewer people trading.', b: `Markets ${and([...half.map((d) => `close at 1:00 on ${dayName(d)}`), ...shut.map((d) => (half.length ? `stay closed on ${dayName(d)}` : `are closed on ${dayName(d)}, for ${holiday(d)}`))])}. ${quiet}`, tease: 'a short week is ahead' });
  else if (!week && early(day)) out.push({ s: 78, k: 'short', t: 'Markets close early today.', b: `The last trade is at 1:00${holiday(add(day, 1)) ? `, and tomorrow they stay closed for ${holiday(add(day, 1))}` : ''}. ${quiet}`, tease: 'markets close early', news: 'today is a short day' });
  else if (!week && shut[0]) { const n = count(monday(a), fri); out.push({ s: 66, k: 'short', t: `Markets are closed ${f.on(shut[0])}.`, b: `It is ${holiday(shut[0])}, so this week has ${word(n)} trading days. ${quiet}`, tease: `markets are closed ${f.on(shut[0])}`, news: 'it is a short week' }); }
  // a company that moved far more than the companies like it
  const need = week || f.first ? 7 : 3.5, bought = (t: string) => f.trades(f.from, last).some((x) => x.ticker === t && x.leg === 'shares' && x.opens && x.day > f.from);
  const own = f.cos.filter((c) => c.company && c.whole && c.w >= 1).map((c) => ({ c, m: f.mv(c.t), g: fundText(f, c) })).filter((x): x is { c: Co; m: number; g: { m: number; s: string } | null } => x.m != null && Math.abs(x.m) >= need);
  for (const { c, m, g } of own.sort((x, y) => Math.abs(y.m) * (1 + y.c.w / 20) - Math.abs(x.m) * (1 + x.c.w / 20)).slice(0, 3)) {
    const alone = !!g && (Math.sign(g.m) !== Math.sign(m) || Math.abs(m) > 2.5 * Math.abs(g.m)), before = week ? f.move(c.t, add(f.from, -7), f.from) : null, again = before != null && Math.sign(before) === Math.sign(m) && Math.abs(before) >= 3, fell = m < 0;
    out.push({ s: 50 + Math.min(16, Math.abs(m - (g?.m ?? 0))) + Math.min(8, c.w / 4), k: 'move', co: c.t, bad: fell, t: week ? (again ? `${c.name} is still ${fell ? 'falling' : 'climbing'}.` : `${c.name} had a ${fell ? 'hard' : 'strong'} week.`) : `${c.name} ${fell ? 'fell' : 'rose'}${alone ? ' on its own' : ' hard'.repeat(fell ? 1 : 0) || ' strongly'} ${f.when}.`,
      b: `It ${gained(m)}${week && again ? ` this week, after ${size(before!)} the week before` : g ? ` while ${g.s}` : ''}.${!client && week && bought(c.t) ? ' You already bought more this week.' : ` ${share(c)}.`}`, tease: week ? `${c.name} ${again ? `is still ${fell ? 'falling' : 'climbing'}` : `had a ${fell ? 'hard' : 'strong'} week`}` : `${c.name} ${fell ? 'fell' : 'rose'}${alone ? ' alone' : ''}`, news: `one of your companies ${fell ? 'fell hard' : 'had a very good day'} ${f.first ? 'last week' : f.when}` });
  }
  // interest rates
  if (f.rate != null && f.rateAgo != null) {
    const r = f.rate, was = f.rateAgo, chg = r - was, lvl = Math.floor(r), over = was < lvl && r >= lvl, under = Math.floor(was) > lvl, tlt = f.co('TLT');
    const up = `The 10-year rate is ${r.toFixed(2)}%, ${Math.abs(chg) < 0.03 ? 'about where it was a month ago' : `${chg > 0 ? 'up' : 'down'} from ${was.toFixed(2)}% a month ago`}.`, bonds = tlt && tlt.w >= 2 ? ` Your long bonds feel it most, and they are ${pct(tlt.w, false)} of ${Your}.` : '';
    if (over || under || Math.abs(chg) >= 0.12) out.push({ s: 52 + Math.min(20, Math.abs(chg) * 40), k: 'rate', bad: chg > 0, t: over ? `Interest rates are back above ${lvl}%.` : under ? `Interest rates are back under ${lvl + 1}%.` : `Interest rates are ${chg > 0 ? 'climbing' : 'coming down'}.`, b: up + bonds, tease: over ? `rates are back above ${lvl}%` : under ? `rates are back under ${lvl + 1}%` : `rates are ${chg > 0 ? 'climbing' : 'coming down'}`, news: `interest rates are ${chg > 0 ? 'climbing' : 'coming down'}` });
    else out.push({ s: 16, k: 'rate', t: `Interest rates are holding near ${r.toFixed(1)}%.`, b: up + bonds, tease: 'rates are steady' });
  }
  // calls sold: how close, and which end soon (the owner's letter only)
  if (!client) {
    const near = f.calls.filter((c) => c.away < 10)[0], end = f.calls.filter((c) => c.expiry <= fri);
    if (near) out.push({ s: 60 + (10 - Math.max(-5, near.away)), k: 'call', co: near.t, t: `${near.name} is ${near.away < 0 ? 'above' : 'close to'} a call you sold.`, b: `It is ${size(near.away)} ${near.away < 0 ? 'over' : 'under'} the strike, and the call ends ${near.expiry <= add(day, 7) ? f.on(near.expiry) : `on ${date(near.expiry)}${near.expiry.slice(0, 4) !== day.slice(0, 4) ? `, ${near.expiry.slice(0, 4)}` : ''}`}.`, tease: `${near.name} is ${near.away < 0 ? 'above' : 'close to'} your call`, news: `one of your companies is ${near.away < 0 ? 'above' : 'close to'} a call you sold` });
    if (end.length) { const n = sum(end, (c) => c.n), who = [...new Set(end.map((c) => c.name))]; out.push({ s: 58, k: 'ends', t: `${cap(word(n))} ${n === 1 ? 'call' : 'calls'} you sold ${n === 1 ? 'ends' : 'end'} ${end.every((c) => c.expiry === end[0].expiry) ? f.on(end[0].expiry) : week ? 'next week' : 'this week'}.`, b: `${n === 1 ? 'It is' : 'They are'} on ${fewNames(who)}. ${end[0].away < 0 ? 'The closest is already over its strike.' : `The closest is ${size(end[0].away)} under its strike.`}`, tease: `${word(n)} of your calls end ${week ? 'next week' : 'this week'}` }); }
  }
  // the hedge: what it did in a week the market moved, and its last days
  if (f.hedge) {
    const end = f.hedge.end, left = end ? count(a, end) : 99, y = week ? f.you(monday(last)) : null, h = y && y.own ? (y.hedge / y.own) * 100 : 0, q = f.mv('QQQ');
    if (end && left <= 5) out.push({ s: 64, k: 'hedge', t: `The hedge ends ${f.on(end)}.`, b: `It has been on since ${date(f.hedge.from)}. ${client ? 'It softens the fall when the whole market drops.' : `That leaves ${word(left)} trading ${left === 1 ? 'day' : 'days'}.`}`, tease: `the hedge ends ${f.on(end)}` });
    else if (Math.abs(h) >= 0.7 && q != null && Math.sign(q) !== Math.sign(h)) out.push({ s: 63, k: 'hedge', bad: h < 0, t: h < 0 ? 'The hedge cost you this week.' : 'The hedge helped you this week.', b: `It ${h < 0 ? `took ${size(h)} off ${Your}` : `added ${size(h)} to ${Your}`} while QQQ ${rose(q)}. ${h < 0 ? 'It pays when the market falls, and costs when it rises.' : 'That is what it is there for.'}`, tease: `the hedge ${h < 0 ? 'cost you' : 'helped you'}` });
  }
  // the whole market
  const spy = f.mv('SPY'), qqq = f.mv('QQQ'), vix = f.close('^VIX', last), vix0 = f.close('^VIX', f.from);
  if (spy != null && qqq != null && Math.abs(spy) >= (week || f.first ? 3 : 1.3)) out.push({ s: week || f.first ? 45 : 65, k: 'market', bad: spy < 0, t: `A ${spy < 0 ? 'hard' : 'strong'} ${week || f.first ? 'week' : 'day'} for the whole market.`, b: `SPY ${rose(spy)} and QQQ ${rose(qqq)} ${f.when}.`, tease: `the whole market ${spy < 0 ? 'fell' : 'rose'}`, news: `the whole market ${spy < 0 ? 'fell hard' : 'had a strong day'} ${f.when}` });
  if (vix && vix0 && vix[1] / vix0[1] >= 1.15 && vix[1] >= 16) out.push({ s: 47, k: 'vix', bad: true, t: 'The market is more nervous.', b: `The VIX, its usual fear gauge, is at ${vix[1].toFixed(1)}, up from ${vix0[1].toFixed(1)}.`, tease: 'the market is more nervous' });
  // the highest or lowest price of the past year
  for (const c of f.cos.filter((x) => x.w >= 1 && x.company)) {
    const l = f.line(c.t).filter(([d]) => d <= last).slice(-250).map(([, v]) => v), p = l.at(-1); if (l.length < 240 || p == null) continue;
    const top = Math.max(...l), bottom = Math.min(...l); if (p > bottom && p < top) continue;
    out.push({ s: 40 + Math.min(8, c.w / 3), k: 'year', co: c.t, bad: p <= bottom, t: `${c.name} is at its ${p <= bottom ? 'lowest' : 'highest'} price in a year.`, b: `${p <= bottom ? `It is ${size((p / top - 1) * 100)} under its high of the year.` : `It is ${size((p / bottom - 1) * 100)} above its low of the year.`} ${share(c)}.`, tease: `${c.name} is at a one-year ${p <= bottom ? 'low' : 'high'}`, news: `one of your companies is at a one-year ${p <= bottom ? 'low' : 'high'}` });
  }
  const s1 = f.line('SPY').filter(([d]) => d <= last).slice(-250).map(([, v]) => v), q0 = f.close('SPY', add(last, -91)), m3 = q0 && s1.length ? (s1.at(-1)! / q0[1] - 1) * 100 : null, far = f.reports(a, add(day, 60))[0];
  if (s1.length > 200 && s1.at(-1) === Math.max(...s1)) out.push({ s: 30, k: 'market', t: 'SPY is at its highest in a year.', b: `It ${gained(spy ?? 0)} ${f.when}${m3 != null ? `, and it is ${m3 > 0 ? 'up' : 'down'} ${size(m3)} in three months` : ''}.`, tease: 'SPY is at a one-year high' });
  if (!rep.length && far) { const c = f.any(far.t); out.push({ s: 12, k: 'report', co: c.t, t: `${c.name} is the next of your companies to report.`, b: `${far.est ? 'It is expected' : 'That is'} on ${dayName(far.d)}, ${date(far.d)}${at(far.when)}. ${share(c)}.`, tease: `${c.name} reports next` }); }
  const seen = new Set<string>(); let moves = 0;
  return out.sort((x, y) => y.s - x.s).filter((x) => { const id = x.k === 'move' || x.k === 'pre' || x.k === 'report' || x.k === 'year' ? `co:${x.co}` : x.k; if (seen.has(id) || (x.co && seen.has(`co:${x.co}`)) || (x.k === 'move' && ++moves > 2)) return false; seen.add(id); if (x.co) seen.add(`co:${x.co}`); return true; }).slice(0, 3);
}

// ---- the world
const LAND: [string, string][] = [['^HSI', 'Hong Kong'], ['^N225', 'Japan'], ['000001.SS', 'China'], ['^NSEI', 'India']], EURO: [string, string][] = [['^GDAXI', 'Germany'], ['^FTSE', 'the UK']];
type Move = { t: string; n: string; v: number };
const got = (a: [string, string][], v: (t: string) => number | null): Move[] => a.flatMap(([t, n]) => { const x = v(t); return x == null ? [] : [{ t, n, v: x }]; });
const label = (n: string) => n.replace('the ', '');
/** "Japan and Hong Kong rose", "Japan rose and Hong Kong fell" */
function pair(a: Move[], week: boolean) {
  if (a.length === 2 && Math.sign(a[0].v) === Math.sign(a[1].v) && a.every((m) => big(m.v, week) > 0) && a.some((m) => big(m.v, week) > 1)) return `${a[0].n} and ${a[1].n} both ${a[0].v > 0 ? 'rose' : 'fell'}`;
  const by = new Map<string, string[]>(); for (const m of a) by.set(did(m.v, week), [...(by.get(did(m.v, week)) ?? []), m.n]);
  return [...by].map(([v, n]) => `${and(n)} ${v}`).join(', and ').replace(/^(.*?), and /, by.size === 2 ? '$1 and ' : '$1, and ');
}
function world(f: Facts) {
  const { day, last } = f;
  if (f.kind === 'weekend') {
    // Friday to Friday, on each market's own days
    const fri = add(monday(last), 4), wk = (t: string) => f.move(t, add(fri, -7), fri), a = got([LAND[1], LAND[0]], wk), e = got(EURO, wk), p: string[] = [];
    // the big moves first, then the rest
    const all = [...a, ...e], say = (up: boolean) => { const n = all.filter((x) => big(x.v, true) === 3 && x.v > 0 === up).map((x) => x.n); if (n.length) p.push(`${cap(and(n))} had a ${up ? 'strong' : 'hard'} week.`); };
    say(true); say(false); const calm = all.filter((x) => big(x.v, true) < 3); if (calm.length) p.push(`${cap(pair(calm, true))}.`);
    const more: [number, string][] = [], x = (t: string, at: number, s: (v: number) => string) => { const v = wk(t); if (v != null && Math.abs(v) >= at) more.push([Math.abs(v) / at, s(v)]); };
    x('HG=F', 2, (v) => `copper ${rose(v)}, often a sign that factories are ${v > 0 ? 'busy' : 'slowing'}`); x('BTC-USD', 3, (v) => `Bitcoin ${rose(v)}`);
    x('CL=F', 3, (v) => `oil ${rose(v)}, which makes gas ${v > 0 ? 'dearer' : 'cheaper'}`); x('GC=F', 2, (v) => `gold ${rose(v)}`);
    const two = more.sort((m, n) => n[0] - m[0]).slice(0, 2).map(([, s]) => s).sort((m, n) => n.length - m.length);
    if (two.length) p.push(`${cap(two.length === 2 ? `${two[0]}${two[0].includes(',') ? ', and' : ' and'} ${two[1]}` : two[0])}.`);
    return { p: p.length ? [p.join(' ')] : [], nums: [...a, ...e].map((m) => num(label(m.n), m.v)[0]), means: undefined, asia: a, euro: e, oil: null };
  }
  let a = got(LAND.slice(0, 2), f.asia); if (a.length < 2) a = [...a, ...got(LAND.slice(2), f.asia)].slice(0, 2);
  const e = got(EURO, f.live), p: string[] = [], up = a.filter((x) => big(x.v, false) > 0 && x.v > 0).length, down = a.filter((x) => big(x.v, false) > 0 && x.v < 0).length, avg = a.length ? sum(a, (x) => x.v) / a.length : 0;
  const is = (v: number) => { const b = big(v, false); return b === 0 ? 'flat' : `${b === 1 ? 'a little ' : b === 3 ? 'much ' : ''}${v > 0 ? 'higher' : 'lower'}`; };
  if (a.length === 2) p.push(up === 2 ? avg >= 0.4 ? `Asia had a ${avg >= 1.5 ? 'strong' : 'good'} night.` : 'Asia had a quiet night.' : down === 2 ? `Asia had a ${avg <= -1.5 ? 'bad' : 'weak'} night.` : up && down ? 'Asia was mixed.' : 'Asia was quiet.');
  if (a.length) {
    const eu = e.length === 2 && is(e[0].v) === is(e[1].v) ? `Germany and the UK are ${is(e[0].v)}` : and(e.map((x) => `${x.n} is ${is(x.v)}`)), ev = e.length ? sum(e, (x) => x.v) / e.length : 0;
    p.push(`${cap(pair(a, false))}${a.length === 1 ? ' overnight' : ''}${eu ? `${Math.sign(ev) === Math.sign(avg) && Math.abs(ev) >= 0.15 ? ', and' : ', while'} ${eu} this morning` : ''}.`);
  }
  // oil and gold trade all night; without a price for this morning, yesterday's move is said as yesterday's
  const now = (t: string) => { const v = f.live(t); return v != null ? { v, y: false } : f.dayMove(t, last) != null ? { v: f.dayMove(t, last)!, y: true } : null; }, oil = now('CL=F'), gold = now('GC=F');
  if (oil && gold && oil.y === gold.y) {
    const then = f.when === 'last week' ? `on ${dayName(last)}` : f.when;
    p.push(oil.y ? (Math.sign(oil.v) === Math.sign(gold.v) && Math.min(Math.abs(oil.v), Math.abs(gold.v)) >= 0.15 ? `Oil and gold both ${oil.v > 0 ? 'rose' : 'fell'} ${then}.` : `Oil ${did(oil.v)} ${then} and gold ${did(gold.v)}.`) : Math.sign(oil.v) === Math.sign(gold.v) && Math.abs(oil.v) < 1 && Math.abs(gold.v) < 1 && Math.min(Math.abs(oil.v), Math.abs(gold.v)) >= 0.15 ? `Oil and gold are both ${oil.v > 0 ? 'up' : 'down'} a touch.` : `Oil is ${is(oil.v)} and gold is ${is(gold.v)}.`);
  }
  // nothing from overnight: the past week, said as such
  const wk = a.length ? null : got([LAND[0], LAND[1], ...EURO], (t) => f.move(t, add(last, -7), last));
  if (wk?.length) p.unshift(`Over the past week, ${wk.length > 2 && wk.every((x) => Math.abs(x.v) >= 0.3 && x.v > 0 === wk[0].v > 0) ? `${and(wk.map((x) => x.n))} all ${wk[0].v > 0 ? 'rose' : 'fell'}` : `${pair(wk.slice(0, 2), true)}${wk.length > 2 ? `, and ${pair(wk.slice(2), true)}` : ''}`}.`);
  const nums = (wk ?? [...a, ...e]).slice(0, oil ? 3 : 4).map((m) => num(label(m.n), m.v)[0]);
  if (oil && nums.length) nums.push(...num(oil.y ? `Oil, ${f.when === 'yesterday' ? 'yesterday' : dayName(last)}` : 'Oil', oil.v));

  // what it means: only links that really showed over the past year, daily
  const s: string[] = [], hk = a.find((x) => x.t === '^HSI') ?? null, china = f.cos.filter((c) => c.fund === 'KWEB' && (f.link(c.t, '^HSI') ?? 0) >= 0.25);
  if (hk && china.length && Math.abs(hk.v) >= 0.4) s.push(`A ${hk.v > 0 ? 'strong' : 'weak'} Hong Kong usually ${hk.v > 0 ? 'helps' : 'hurts'} ${fewNames(china.map((c) => c.name))}.`);
  if (oil && Math.abs(oil.v) >= 0.5) {
    const l = f.cos.filter((c) => c.company).map((c) => ({ c, r: f.link(c.t, 'CL=F') ?? 0 })), win = l.filter((x) => x.r >= 0.2 && x.c.group === 'Energy').map((x) => x.c), lose = l.filter((x) => x.r <= -0.2 && ['XRT', 'XLY', 'CARZ'].includes(x.c.fund)).map((x) => x.c), high = oil.v > 0;
    const o = `${high ? 'Dearer' : 'Cheaper'} oil`, shop = `leaves shoppers with ${high ? 'less' : 'more'} to spend at ${fewNames(lose.map((c) => c.name))}`;
    if (win.length) s.push(`${o} ${high ? 'helps' : 'hurts'} ${fewNames(win.map((c) => c.name))}${lose.length ? `, but it ${shop}` : ''}.`); else if (lose.length) s.push(`${o} ${shop}.`);
    const w = sum(win, (c) => c.w), z = sum(lose, (c) => c.w); if (win.length && lose.length && Math.max(w, z) > 2.5 * Math.min(w, z)) s.push(`The second matters more to you: ${w > z ? `${pct(w, false)} of your ${f.book} is in energy` : `${pct(z, false)} of your ${f.book} is in ${lose.length === 1 ? 'it' : 'them'}`}.`.replace('The second', w > z ? 'The first' : 'The second'));
  }
  return { p: p.length ? [p.join(' ')] : [], nums, means: s.length ? s.join(' ') : undefined, asia: a, euro: e, oil };
}

// ---- the US economy
/** What the government and the Fed said between two days, in a sentence each. */
function news(f: Facts, a: string, b: string): string[] {
  return f.events(a, b).flatMap((m) => {
    if (m.cat === 'rates') { const l = f.src.fred.DFEDTARU ?? [], was = l.filter(([d]) => d <= m.d).at(-1)?.[1], now = l.filter(([d]) => d > m.d && d <= add(f.day, 1)).at(-1)?.[1]; return was == null || now == null ? [] : [now === was ? 'The Fed left interest rates where they were.' : `The Fed ${now < was ? 'cut' : 'raised'} interest rates by ${word(Math.round(Math.abs(now - was) * 4))} quarter ${Math.abs(now - was) > 0.25 ? 'points' : 'point'}.`.replace('by one quarter point', 'by a quarter point')]; }
    if (m.cat === 'jobs') { const p = f.fred('PAYEMS'), u = f.fred('UNRATE'), x = p.at(-1), y = p.at(-2); return !x || !y || u.length < 2 || !m.name.includes(month(x[0])) ? [] : [`The US ${x[1] >= y[1] ? 'added' : 'lost'} ${Math.round(Math.abs(x[1] - y[1]) * 1000).toLocaleString('en-US')} jobs in ${month(x[0])}, and unemployment ${u.at(-1)![1] === u.at(-2)![1] ? 'stayed at' : u.at(-1)![1] < u.at(-2)![1] ? 'fell to' : 'rose to'} ${u.at(-1)![1].toFixed(1)}%.`]; }
    return [];
  });
}
function economy(f: Facts) {
  const { day, last, kind, book } = f, cpi = f.yearly('CPIAUCNS'), c = cpi.at(-1), c0 = (c && cpi.find(([d]) => d === `${add(c[0], -75).slice(0, 7)}-01`)) ?? cpi.at(-4), mood = f.fred('UMCSENT'), claims = f.fred('ICSA'), gas = f.fred('GASREGW'), sahm = f.fred('SAHMREALTIME').at(-1)?.[1];
  const p: string[] = [], rate: Num[] = f.rate != null ? [{ v: `${f.rate.toFixed(2)}%`, label: '10-year rate' }] : [], inflation: Num[] = c ? [{ v: pct(c[1], false), label: 'Inflation' }] : [];
  const jobsOk = claims.length > 13 && claims.at(-1)![1] < 1.1 * claims.at(-14)![1] && (sahm == null || sahm < 0.3);
  if (kind === 'morning') {
    const s = news(f, last, last).map((x) => (add(last, 1) === day ? x.replace(/^(The Fed (left|cut|raised) interest rates)/, 'Yesterday $1').replace('Yesterday The', 'Yesterday the') : x));
    if (c) {
      const [d, v] = c, w = c0?.[1], heat = v >= 3 ? 'Prices are still rising too fast.' : v >= 2.3 ? 'Prices are rising a little too fast.' : 'Prices are rising slowly.';
      const part = ([['CPIENGNS', 'energy'], ['CPIUFDNS', 'food'], ['CUUR0000SAH1', 'housing'], ['CPIMEDNS', 'medical care'], ['CUUR0000SETA02', 'used cars'], ['CPIAPPNS', 'clothing']] as const).flatMap(([id, n]) => { const x = f.yearly(id).at(-1); return x && x[0] === d ? [{ n, v: x[1] }] : []; }).sort((x, y) => y.v - x.v)[0];
      s.push(`${heat} They are ${pct(v, false)} higher than a year ago${w != null ? (Math.abs(v - w) < 0.05 ? `, the same as in ${month(c0![0])}` : `, ${v > w ? 'up' : 'down'} from ${pct(w, false)} in ${month(c0![0])}`) : ''}${part && part.v > v + 1 ? `, and ${part.n} rose the most` : ''}.`);
    }
    const g = gas.at(-1), g0 = gas.at(-14); if (g && g0) s.push(`Gas is $${g[1].toFixed(2)} a gallon, ${Math.abs(g[1] - g0[1]) < 0.02 ? 'the same as' : `${g[1] > g0[1] ? 'up' : 'down'} from $${g0[1].toFixed(2)}`} three months ago.`);
    p.push(s.join(' '));
    const m = f.run(mood), before = f.run(mood.slice(0, -1)), r = f.run(claims), q: string[] = [], bad = m < 0;
    if (m <= -2) q.push(`People feel it: consumer mood has fallen ${word(-m)} months in a row.`); else if (m === -1) q.push(`People feel it: consumer mood fell in ${month(mood.at(-1)![0])}.`);
    else if (m >= 2) q.push(`Consumer mood has risen ${word(m)} months in a row.`); else if (m === 1) q.push(`Consumer mood picked up in ${month(mood.at(-1)![0])}${before <= -2 ? `, after falling ${word(-before)} months in a row` : ''}.`);
    if (claims.length > 13) {
      const n = claims.at(-1)![1], n0 = claims.at(-14)![1], k = r <= -2 ? `have fallen ${word(-r)} weeks in a row` : r >= 2 ? `have risen ${word(r)} weeks in a row` : Math.abs(n / n0 - 1) < 0.03 ? 'are about the same as three months ago' : `are ${n < n0 ? 'lower' : 'higher'} than three months ago`;
      q.push(`${jobsOk ? (bad ? 'But jobs are holding up.' : 'Jobs are holding up too.') : `${bad ? 'And jobs' : 'But jobs'} are getting weaker.`} Claims for jobless pay ${k}${sahm != null ? `, and the usual recession signal is ${sahm <= 0.05 ? 'at zero' : sahm < 0.3 ? 'quiet' : sahm < 0.5 ? 'close to going off' : 'on'}` : ''}.`);
    }
    if (q.length) p.push(q.join(' '));
    // which companies moved against, and with, the 10-year rate over the past half year, by Home's own rule
    const l = f.cos.map((x) => ({ c: x, r: f.link(x.t, '^TNX') ?? 0 })), hurt = l.filter((x) => x.r <= -0.2).map((x) => x.c), help = l.filter((x) => x.r >= 0.2).map((x) => x.c), w = sum(hurt, (x) => x.w), nm = (a: Co[]) => { const n = a.filter((x) => x.t !== 'TLT').map((x) => x.name), b = a.some((x) => x.t === 'TLT'); return b ? (n.length > 4 ? `${n.slice(0, 3).join(', ')}, ${word(n.length - 3)} more and your long bonds` : and([...n, 'your long bonds'])) : fewNames(n); };
    const means = c && c[1] >= 2.5 && w >= 3 ? `${c[1] >= 3 ? 'Hot prices keep' : 'Rising prices keep'} interest rates high, and over the past half year higher rates weighed on about ${Math.round(w)}% of your ${book}: ${nm(hurt)}.${help.length ? ` Only about ${Math.round(sum(help, (x) => x.w))}% gained from them, mainly ${help[0].name}.`.replace('Only about', sum(help, (x) => x.w) < w / 2 ? 'Only about' : 'About') : ''}` : undefined;
    return { p, nums: [...inflation, ...rate, ...(mood.length ? [{ v: mood.at(-1)![1].toFixed(1), label: 'Consumer mood' }] : []), ...(claims.length ? [{ v: `${Math.round(claims.at(-1)![1] / 1000)}K`, label: 'Jobless claims' }] : [])], means };
  }
  // the week: the news, then the 11 sectors
  const s = news(f, monday(last), last), sec = Object.entries(SECTORS).flatMap(([t, n]) => { const v = f.mv(t); return v == null ? [] : [{ t, n, v }]; }).sort((x, y) => y.v - x.v), spy = f.mv('SPY'), top = sec[0], bot = sec.at(-1), up = sec.filter((x) => x.v > 0).length;
  if (spy != null && sec.length === 11) s.push(`Stocks ${big(spy, true) === 3 ? `had a ${spy > 0 ? 'strong' : 'hard'} week` : did(spy, true)}, and ${up === 11 ? 'all 11 sectors' : up === 0 ? 'none of the 11 sectors' : up === 1 ? 'only one of the 11 sectors' : `${up} of the 11 sectors`} ${up === 1 ? 'was' : 'were'} up. ${top.n} ${top.v > 0 ? `led with ${size(top.v)}` : `held up best, down ${size(top.v)}`} and ${bot!.n} came last, ${bot!.v < 0 ? `down ${size(bot!.v)}` : `up only ${size(bot!.v)}`}.`);
  if (s.length) p.push(s.join(' '));
  // underneath: four slow signs, better or worse than their last reading
  const signs: { good: boolean; s: (first: boolean) => string }[] = [], few = (good: boolean, what: string) => signs.push({ good, s: (first) => `${good ? 'fewer' : 'more'}${first ? ' people' : ''} are ${what}` });
  if (claims.length > 4) { const x = claims.at(-1)![1] / claims.at(-5)![1] - 1; if (Math.abs(x) >= 0.02) few(x < 0, 'losing their jobs'); }
  for (const [id, what] of [['card_delinquency', 'behind on their credit cards'], ['auto_delinquency', 'late on car and other loans']]) { const k = f.card(id)?.pts ?? []; if (k.length > 1 && k.at(-1) !== k.at(-2)) few(k.at(-1)! < k.at(-2)!, what); }
  const m0 = mood.at(-4), m1 = mood.at(-1); let feel: { good: boolean; s: string } | null = null; if (m0 && m1 && Math.abs(m1[1] - m0[1]) >= 0.5) feel = { good: m1[1] > m0[1], s: `shoppers feel ${m1[1] > m0[1] ? 'better' : 'worse'} than they did in ${month(m0[0])}` };
  const good = signs.filter((x) => x.good), worse = signs.filter((x) => !x.good), side = (a: typeof signs, first: boolean, fl: boolean) => { const l = a.map((x, i) => x.s(first && i === 0)); if (feel && feel.good === fl) l.push(feel.s); return l.length ? (l.length === 2 && feel && feel.good === fl ? `${l[0]}, and ${l[1]}` : and(l)) : ''; };
  const g1 = side(good, true, true), b1 = side(worse, !good.length, false), n = signs.length + (feel ? 1 : 0);
  if (n >= 2) p.push(g1 && b1 ? `Underneath, it is a mixed picture. ${cap(g1)}, but ${b1}.` : g1 ? `Underneath, it looks healthy. ${cap(g1)}.` : `Underneath, it is getting harder. ${cap(b1)}.`);
  // what it means: the sector that led and the shoppers, against the groups he owns
  const OF: Record<string, string[]> = { XLK: ['AI', 'Software'], XLC: ['Media and internet'], XLE: ['Energy'], XLF: ['Banks'], XLV: ['Health care'], XLY: ['Consumer'], XLI: ['Industry'] }, own = (t: string) => f.groups.filter((x) => (OF[t] ?? []).includes(x.name)), w = (t: string) => sum(own(t), (x) => x.w), z: string[] = [], first = f.groups[0];
  const lead = top && own(top.t).length ? own(top.t) : [], lw = top ? w(top.t) : 0;
  if (lead.length && top.v > 0 && lw >= 5) { const mv = sum(lead, (x) => x.w * (x.move ?? 0)) / lw; z.push(mv > 0.5 * top.v ? `${top.n} leading is good for you, since ${and(lead.map((x) => low(x.name)))} ${lead.length > 1 || many(lead[0].name) ? 'are' : 'is'} ${Math.round(lw)}% of your ${book}.` : `${top.n} led, but your ${and(lead.map((x) => low(x.name)))} did not keep up: ${lead.length > 1 ? 'they' : 'it'} ${rose(mv)}, and ${lead.length > 1 ? 'they are' : 'it is'} ${Math.round(lw)}% of your ${book}.`); }
  else if (top && top.v > 0) { const main = sec.filter((x) => w(x.t) >= 15).sort((x, y) => w(y.t) - w(x.t))[0]; if (main) { const g = own(main.t); z.push(`Little of your ${book} is in ${top.n}. ${main.n} ${/goods$/.test(main.n) || many(main.n) ? 'matter' : 'matters'} more to you, since ${and(g.map((x) => low(x.name)))} ${g.length > 1 || many(g[0].name) ? 'are' : 'is'} ${Math.round(w(main.t))}% of it, and that sector ${rose(main.v)}.`); } }
  if (feel && first?.name === 'Consumer') z.push(`${feel.good ? `Happier shoppers ${z.length ? 'help too' : 'help you'}` : `Tired shoppers ${z[0]?.includes('is good') ? 'are not' : 'do not help'}`}, because Consumer is your biggest group.`);
  return { p, nums: top && bot ? [...num(top.n, top.v), ...num(bot.n, bot.v), ...rate, ...inflation] : [...rate, ...inflation], means: z.length ? z.join(' ') : undefined };
}

// ---- the book
const against = (you: number, q: number) => (Math.abs(q - you) <= 0.3 ? 'close' : q > you ? 'better' : 'worse');
/** How a company moved next to the companies like it. */
function beside(f: Facts, c: Co, m: number, lead: string) {
  const g = fundText(f, c); if (!g) return lead;
  const far = Math.sign(g.m) !== Math.sign(m) && Math.abs(g.m) >= 0.1, times = Math.abs(m / g.m);
  if (far) return `Went its own way. It ${m > 0 ? 'rose' : 'fell'} while ${g.s}.`;
  if (times >= 2) return `${lead || (m > 0 ? 'Rose much more than the companies like it.' : 'Fell much harder than the companies like it.')} ${cap(g.s)}.`;
  return `${lead || (times >= 0.6 ? 'Moved with the companies like it.' : 'Moved less than the companies like it.')} ${cap(g.s)}.`;
}
/** Who made the money and who lost it, as shares of the account. A company whose price went one way and its money the
 *  other did it through its options, and that is said. */
function lift(f: Facts, y: NonNullable<ReturnType<Facts['you']>>) {
  const own = y.own!, by = new Map<string, number>(), one = y.names.map((n) => ({ t: n.t, name: f.called(n.t), v: ((n.sh + n.cb + n.cs + n.pb + n.ps) / own) * 100, opt: Math.abs(n.cb + n.cs + n.pb + n.ps) > Math.abs(n.sh) && Math.sign(n.cb + n.cs + n.pb + n.ps) !== Math.sign(f.mv(n.t) ?? 0), g: f.groupOf(n.t) })).sort((a, b) => b.v - a.v);
  for (const n of one) by.set(n.g, (by.get(n.g) ?? 0) + n.v);
  // a group is named when several companies made the difference, else the one company is
  const all = [...by].map(([g, v]) => { const l = one.filter((n) => n.g === g && Math.sign(n.v) === Math.sign(v)).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), alone = !l[1] || (Math.abs(l[0].v) >= 0.7 * Math.abs(v) && (l[0] === one[0] || l[0] === one.at(-1))), mv = f.groups.find((x) => x.name === g)?.move ?? null; return { v, name: alone ? l[0]?.name ?? g : low(g), opt: alone ? !!l[0]?.opt : mv != null && Math.sign(mv) !== Math.sign(v) }; }).sort((a, b) => b.v - a.v);
  return { one, best: all[0]?.v > 0.05 ? all[0] : null, worst: all.at(-1) && all.at(-1)!.v < -0.05 ? all.at(-1)! : null, hedge: (y.hedge / own) * 100 };
}
function yours(f: Facts) {
  const { last, done, kind, client, book, cos, groups } = f, week = kind === 'weekend', title = `Your ${book}`, p: string[] = [], nums: Num[] = [], rows: Row[] = [];
  const comp = cos.filter((c) => c.company && f.mv(c.t) != null).map((c) => ({ c, m: f.mv(c.t)! })).sort((a, b) => b.m - a.m), row = (c: Co, m: number, text: string): Row => ({ name: c.name, text, v: pct(m), tone: tone(m) });
  const rest = groups.filter((g) => g.w >= 3 && g.move != null), first = groups[0];
  if (!week) {
    // the month so far; on the month's first trading day, the month that just ended
    const now = month(last) === month(f.day), start = `${last.slice(0, 7)}-01`, y = f.you(start), q = f.move('QQQ', prev(start), done), s = f.move('SPY', prev(start), done), i = f.move('IWM', prev(start), done), span = now ? 'this month' : `in ${month(last)}`;
    if (y?.pct != null && q != null) {
      const v = y.pct, h = (y.hedge / y.own!) * 100, rel = against(v, q);
      p.push(`You ${now ? 'are' : 'were'} ${v >= 0 ? 'up' : 'down'} ${size(v)} ${span}, ${rel === 'close' ? 'almost the same as QQQ' : `while QQQ ${now ? 'is' : 'was'} ${q >= 0 ? 'up' : 'down'} ${size(q)}`}.${Math.abs(h) >= 0.3 ? ` Without the hedge you would ${now ? 'be' : 'have been'} ${v - h >= 0 ? 'up' : 'down'} ${size(v - h)}.` : ''}`);
      nums.push(...num(`You, ${span}`, v), ...num('QQQ', q, false), ...num('SPY', s, false), ...num('Small companies', i, false));
    }
    if (first) p[p.length ? 0 : p.length] = `${p[0] ? `${p[0]} ` : ''}${rest.length > 1 ? `${first.name} ${many(first.name) ? 'are' : 'is'} your biggest group at ${Math.round(first.w)}%${rest.slice(1, 3).map((g) => `, then ${low(g.name)} at ${Math.round(g.w)}%`).join('')}.` : `${first.name} is almost all of it, ${Math.round(first.w)}%: ${fewNames(first.cos.map((c) => c.name))}.`}`;
    // the fair values in My views, the owner's letter only: the dearest over its highest and the cheapest under its lowest
    const fair = client ? [] : cos.flatMap((c) => { const v = f.src.views?.[c.t], a = v?.fair_low ?? v?.fair_high, z = v?.fair_high ?? a, p0 = f.close(c.t, last)?.[1]; return a && z && p0 && Math.abs(f.pre(c.t) ?? 0) < 3 ? [{ c, gap: (p0 < Number(a) ? 1 - Number(a) / p0 : p0 > Number(z) ? p0 / Number(z) - 1 : 0) * 100 }] : []; }).sort((a, b) => b.gap - a.gap), every = fair.length >= cos.filter((c) => c.company).length;
    const over = fair[0]?.gap >= 1 ? fair[0] : null, under = fair.at(-1) && fair.at(-1)!.gap <= -1 ? fair.at(-1)! : null, value = (x: { c: Co; gap: number }, s: string): Row => ({ name: x.c.name, text: s, v: `${Math.round(Math.abs(x.gap))}% ${x.gap > 0 ? 'over' : 'to go'}` });
    // before the open first, then yesterday's (or last week's) best, worst and odd one out
    const used = new Set<string>(), room = () => 3 - Number(!!over) - Number(!!under), put = (c: Co, m: number, s: string) => { if (!used.has(c.t) && rows.length < room()) { used.add(c.t); rows.push(row(c, m, s)); } };
    const pre = cos.map((c) => ({ c, m: f.pre(c.t) })).filter((x): x is { c: Co; m: number } => x.m != null && Math.abs(x.m) >= 3).sort((a, b) => Math.abs(b.m) - Math.abs(a.m))[0];
    if (pre) {
      const r = pre.c.rivals.map((t) => ({ n: f.src.companies[t]?.name ?? t, v: f.pre(t) })).filter((x): x is { n: string; v: number } => x.v != null), alone = r.length > 0 && r.every((x) => Math.abs(x.v) < Math.abs(pre.m) / 3), mv = and(r.map((x) => `${x.n} ${gained(x.v)}`));
      put(pre.c, pre.m, r.length ? `${alone ? `${pre.m < 0 ? 'Down' : 'Up'} alone. ` : ''}${mv}, so this is the ${alone ? 'company, not' : 'whole sector, not just'} the ${alone ? 'whole sector' : 'company'}.` : `${pre.m < 0 ? 'Down' : 'Up'} before the open.`);
    }
    const w1 = comp.filter((x) => x.c.w >= 1), b = w1[0], z = w1.at(-1), then = f.when;
    if (b && b.m > 0) put(b.c, b.m, `Led your companies ${then}.${fundText(f, b.c) ? ` ${cap(fundText(f, b.c)!.s)}.` : ''}`);
    if (z && z.m <= -1) put(z.c, z.m, `${b && b.m > 0 ? 'Fell' : 'Lost'} the most ${then}.${fundText(f, z.c) ? ` ${cap(fundText(f, z.c)!.s)}.` : ''}`);
    w1.filter((x) => !used.has(x.c.t)).sort((a, c) => Math.abs(c.m) * Math.sqrt(c.c.w) - Math.abs(a.m) * Math.sqrt(a.c.w)).slice(0, 2).forEach((x, n) => put(x.c, x.m, beside(f, x.c, x.m, !n && x.m > 0 && b && b.m > 0 ? `Also up ${then}.` : '')));
    if (over) rows.push(value(over, `${every && fair.filter((x) => x.gap > 0).length === 1 ? 'The only company you own that costs more than its fair value' : 'Costs more than its fair value'}, by about ${Math.round(over.gap)}%.`));
    if (under) rows.push(value(under, `The cheapest against its fair value, with about ${Math.round(-under.gap)}% to go.`));
    const near = f.calls[0], safe = !client && near ? (near.away >= 10 ? 'No price is within 10% of a call you sold.' : `${near.name} is ${near.away < 0 ? 'above' : 'close to'} a call you sold.`) : '';
    if (f.hedge) { const n = f.hedge.end ? count(f.day, f.hedge.end) : 0; rows.push({ name: 'Your hedge', text: `${f.hedge.end ? `On, with ${n} trading ${n === 1 ? 'day' : 'days'} left.` : client ? 'On, with no end date.' : 'On until you end it.'} ${client ? 'It softens the fall when the whole market drops.' : safe}`.trim(), v: 'On' }); }
    else if (safe) rows.push({ name: 'Calls you sold', text: near.away >= 10 ? `${near.name} is the closest. ${safe}` : safe, v: near.away < 0 ? 'Over' : `${Math.round(near.away)}% away` });
    return { part: { title, p, nums, rowsTitle: 'What stands out', rows }, y, month: q != null && y?.pct != null && s != null ? { v: y.pct, hi: Math.max(q, s), lo: Math.min(q, s), now } : null };
  }
  // ---- the week
  const y = f.you(monday(last)), to = done, q = f.move('QQQ', f.from, to), s = f.move('SPY', f.from, to), i = f.move('IWM', f.from, to);
  // every company he owns by its price over the week, also those bought during it; left out when a price is missing
  const all = f.owned.map(f.mv), up = all.filter((m) => m != null && m > 0).length, down = all.filter((m) => m != null && m < 0).length, own = all.length;
  const l = y?.own ? lift(f, y) : null;
  if (y?.pct != null && q != null && s != null) {
    const a = against(y.pct, q), b = against(y.pct, s), w = { close: 'was close to you', better: 'did better', worse: 'did worse' };
    p.push(`You were ${y.pct >= 0 ? 'up' : 'down'} ${size(y.pct)}. ${a === b ? `QQQ and SPY ${a === 'close' ? 'were both close to you' : `both ${w[a]}`}, ${q < 0 && s < 0 ? `down ${size(q)} and ${size(s)}` : `with ${pct(q, q < 0)} and ${pct(s, s < 0)}`}` : q < 0 || s < 0 ? `QQQ ${w[a]}, ${q < 0 ? 'down' : 'up'} ${size(q)}, and SPY ${w[b]}, ${s < 0 ? 'down' : 'up'} ${size(s)}` : `QQQ ${w[a]} with ${size(q)} and SPY ${w[b]} with ${size(s)}`}.${own < 3 || up + down < own ? '' : !down ? ` All ${word(own)} of your companies rose this week.` : !up ? ` All ${word(own)} of your companies fell this week.` : ` Of your ${own} companies, ${up} rose this week and ${down} fell.`}`);
    nums.push(...num('You', y.pct), ...num('QQQ', q, false), ...num('SPY', s, false), ...num('Small companies', i, false));
  }
  if (l && y?.pct != null) {
    const t: string[] = [], { best, worst, hedge } = l, opt = (x: { opt: boolean }) => (x.opt ? ', through options more than shares' : ''), qUp = (q ?? 0) > 0;
    const h = Math.abs(hedge) >= 0.3 ? `The hedge ${hedge < 0 ? `took ${size(hedge)} off${qUp ? ', as it does when the market rises' : ''}` : `added ${size(hedge)}${qUp ? '' : ', which is its job when the market falls'}`}.` : '';
    if (h && hedge < 0 && (!worst || hedge < worst.v)) {
      t.push(h); if (worst && worst.v < -0.3) t.push(`${cap(worst.name)} cost the most after that${opt(worst)}.`); if (best && best.v > 0.2) t.push(`${cap(best.name)} helped the most.`);
    } else {
      const back = best && worst ? Math.abs(worst.v) / best.v : 0;
      if (y.pct >= 0 && best) t.push(`${cap(best.name)} did the lifting${opt(best)}${worst && back >= 0.15 ? `${best.opt ? ',' : ''} and ${worst.name} gave ${back >= 0.5 ? 'a lot' : 'a little'} of it back` : ''}.`);
      else if (worst) t.push(`${cap(worst.name)} took the most away${opt(worst)}${best && best.v >= 0.25 * Math.abs(worst.v) ? `${worst.opt ? ',' : ''} and ${best.name} softened it` : ''}.`);
      if (h) t.push(h);
    }
    const top = [...l.one].sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0], without = y.pct - (top?.v ?? 0);
    if (top && Math.abs(top.v) >= 1 && (Math.sign(without) !== Math.sign(y.pct) || Math.abs(without) < Math.abs(y.pct) / 2)) t.push(`Without ${top.name} it would have been a very different week.`);
    if (t.length) p.push(t.join(' '));
  }
  // the two best and the two worst, best first
  const pick = comp.filter((x) => x.c.w >= 1 && x.c.whole), ups = pick.filter((x) => x.m > 0), downs = pick.filter((x) => x.m < 0), nDown = Math.min(downs.length, ups.length >= 3 ? (downs.length > 1 ? 2 : 1) : 4 - ups.length), chosen = [...ups.slice(0, 4 - nDown), ...(nDown ? downs.slice(-nDown) : [])];
  const board = f.src.sd[f.acct].collar, sellable = (c: Co) => !client && board.sess === last && !!(board.names as any[]).find((n) => n.t === c.t)?.sell;
  chosen.forEach((x, n) => {
    const g = fundText(f, x.c), times = g ? x.m / g.m : 0, sector = AS[x.c.fund]?.replace(' as a whole', '');
    const text = n === 0 && x.m > 0 && g && g.m >= 2 && times >= 1.2 ? `Led a strong week for ${sector}. The whole group rose ${size(g.m)}${times >= 2.5 ? `, ${x.c.name} ${word(Math.round(times))} times that` : ''}.` : beside(f, x.c, x.m, '');
    const same = n > 0 && chosen[n - 1].c.fund === x.c.fund && text.startsWith('Went its own way') && rows[n - 1].text.startsWith('Went its own way');   // two in a row from one sector: the second is said shorter
    rows.push(row(x.c, x.m, `${same ? `Also went its own way, ${x.m > 0 ? 'up while' : 'down while'} the sector ${x.m > 0 ? 'fell' : 'rose'}.` : text}${sellable(x.c) ? ' It is up enough to sell calls.' : ''}`));
  });
  // what was traded in the week, in plain words
  const tr = f.trades(monday(last), last), uniq = (a: typeof tr) => [...new Set(a.map((x) => x.ticker))].map((t) => ({ n: f.called(t), v: sum(a.filter((x) => x.ticker === t), (x) => Math.abs(x.cash)) })).sort((a, b) => b.v - a.v).map((x) => x.n);
  const sold = tr.filter((x) => x.leg === 'calls_sold' && x.opens), buy = tr.filter((x) => x.leg === 'shares' && x.opens), out = tr.filter((x) => x.leg === 'shares' && !x.opens), bit: string[] = [], we = client ? 'we' : 'you', n = sum(sold, (x) => x.qty), who = uniq(sold), ends = [...new Set(sold.map((x) => x.expiry!))].sort()[0];
  const had = new Set(f.src.legDays.filter((x) => x[1] === f.from && x[3] === 'shares' && x[5] > 0 && (f.acct === 'T' || x[0] === f.acct)).map((x) => x[2])), more = buy.length > 0 && buy.every((x) => had.has(x.ticker));
  if (n) bit.push(client ? `sold call options this week on ${who.length > 3 ? `${word(who.length)} companies` : and(who)}, which bring in income` : `sold ${word(n)} ${n === 1 ? 'call' : 'calls'} this week on ${who.length > 3 ? `${word(who.length)} companies` : and(who)}${ends && ends >= add(last, 200) ? `, all for ${month(ends)} ${ends.slice(0, 4)} or later` : ''}`);
  if (buy.length) bit.push(`${!more ? 'bought shares of' : client ? 'added to' : 'bought more'} ${fewNames(uniq(buy))}`); if (out.length) bit.push(`sold some ${fewNames(uniq(out))}`);
  let didIt = bit.length ? `${cap(we)} ${bit.length > 2 ? `${bit[0]}, ${bit[1]}, and ${bit[2]}` : bit.length === 2 && / and |,/.test(bit.join()) ? bit.join(', and ') : and(bit)}${bit[0].includes('this week') ? '' : ' this week'}.` : '';
  const till = f.hedge?.end ? `until ${date(f.hedge.end)}` : client ? 'for now' : 'until you end it';
  if (f.hedge) didIt = `${didIt} ${f.hedge.from >= monday(last) ? `On ${dayName(f.hedge.from)} ${we} put on the hedge${client ? ', which softens a market fall' : ''}. It stays on ${till}.` : client ? `The hedge, which softens a market fall, stays on ${till}.` : `The hedge stays on ${till}.`}`.trim();
  const gr = [...rest].sort((a, b) => b.move! - a.move!).slice(0, 6), lead = gr.length > 1 ? gr.map((g, k) => ({ name: `${g.name}, ${Math.round(g.w)}%${k ? '' : ` of your ${book}`}`, v: pct(g.move!), tone: tone(g.move!) })) : [];
  return { part: { title, p, nums, rowsTitle: 'What stood out', rows, groupsTitle: 'Your groups', groups: lead, didTitle: client ? 'What we did' : 'What you did', did: didIt || undefined }, y, lift: l, q, s };
}

// ---- one number to remember: a different one from day to day, always with something to compare it with
function one(f: Facts, y: ReturnType<Facts['you']>) {
  const { kind, cos, groups, book, last, day } = f, n = f.owned.length, g = groups[0], list = (a: Co[]) => fewNames(a.map((c) => c.name)), wd = dayName(day);
  if (kind === 'weekend' && g) {
    const m = groups.filter((x) => x.w >= 3 && x.move != null).sort((a, b) => b.move! - a.move!), at = m.findIndex((x) => x.name === g.name), end = m.length < 3 ? '' : at === 0 && g.move! > 0 ? ' It was also the group that rose the most.' : at === m.length - 1 && g.move! < 0 ? ' It was also the group that fell the most.' : g.move != null && Math.abs(g.move) >= 0.05 ? ` The group ${rose(g.move)} this week.` : '';
    return { v: `${Math.round(g.w)}%`, text: `That is how much of your ${book} is in ${low(g.name)}${g.cos.length > 1 ? `: ${list(g.cos)}` : ''}.${end}` };
  }
  const start = `${last.slice(0, 7)}-01`, days = f.line('SPY').filter(([d]) => d >= start && d <= f.done).map(([d]) => d);
  if ((wd === 'Wednesday') && y && days.length >= 8) {
    const mine = days.filter((d) => (f.you(d, d)?.usd ?? 0) > 0).length, spy = days.filter((d) => (f.dayMove('SPY', d) ?? 0) > 0).length;
    return { v: String(mine), text: `You were up on ${mine} of the ${days.length} trading days so far in ${month(last)}. SPY was up on ${spy}.` };
  }
  if ((wd === 'Tuesday' || wd === 'Friday') && cos.length > 5) { const three = cos.filter((c) => c.company).slice(0, 3), w = sum(three, (c) => c.w); return { v: `${Math.round(w)}%`, text: `That is how much of your ${book} is in just three of your ${n} companies: ${and(three.map((c) => c.name))}.` }; }
  const a = f.bets.now(), b = a != null ? f.bets.ago() : null, r = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace('.0', '');
  if (a == null || n < 3) return g ? { v: `${Math.round(g.w)}%`, text: `That is how much of your ${book} is in ${low(g.name)}: ${list(g.cos)}.` } : null;
  // other companies then: say how many, and do not call it a change in how they move
  const same = b == null || r(a) === r(b.v);
  return { v: r(a), text: `Your ${n} companies move like only ${r(a)} separate bets.${b == null ? '' : same ? ' A month ago it was the same.' : b.n !== n ? ` A month ago you held ${b.n}, and it was ${r(b.v)}.` : ` A month ago it was ${r(b.v)}, so they are moving ${a < b.v ? `together ${b.v - a >= 0.5 ? 'more' : 'a little more'}` : `apart ${a - b.v >= 0.5 ? 'more' : 'a little more'}`}.`}` };
}

// ---- the days ahead: only days with something on them
function ahead(f: Facts): [string, string][] {
  const a = f.kind === 'weekend' ? monday(next(f.last)) : f.day, out: [string, string][] = [], NAME: Record<string, string> = { jobs: 'Jobs report', inflation: 'Inflation (CPI)', rates: 'Fed decision' };
  for (let d = a; d <= add(monday(a), 4); d = add(d, 1)) {
    const name = d === f.day ? 'Today' : dayName(d); if (holiday(d)) { out.push([name, 'Markets closed']); continue; }
    const s = f.events(d, d).map((m) => { const [h, x] = (m.t ?? '').split(':').map(Number); return `${NAME[m.cat] ?? m.name}${m.t ? `, ${((h + 11) % 12) + 1}:${String(x).padStart(2, '0')}` : ''}`; });
    // new claims for jobless pay come out every Thursday, a day earlier when Thursday is a holiday
    if ((dayName(d) === 'Thursday' || (dayName(d) === 'Wednesday' && holiday(add(d, 1)))) && s.length < 2) s.push('Jobless claims, 8:30');
    for (const e of f.reports(d, d).slice(0, 2)) s.push(`${f.any(e.t).name}${e.when === 'amc' ? ', after the close' : e.when === 'bmo' ? ', before the open' : ''}`);
    const pay = [...new Set((f.src.dividends as { t: string; pay: string }[]).filter((x) => x.pay === d && f.co(x.t)).map((x) => f.co(x.t)!.name))]; if (pay.length && s.length < 2) s.push(`${and(pay.slice(0, 2))} ${pay.length > 1 ? 'pay' : 'pays'} a dividend`);
    if (!f.client) { const c = [...new Set(f.calls.filter((x) => x.expiry === d).map((x) => x.name))]; if (c.length) s.push(c.length < 3 ? `Your ${and(c)} calls end` : `Your calls on ${word(c.length)} companies end`); }
    if (f.hedge?.end === d) s.push('The hedge ends'); if (early(d)) s.push('Markets close at 1:00');
    if (s.length) out.push([name, s.join('. ')]);
  }
  return out;
}

const listTease = (a: Idea[]) => (a.length > 2 ? `${a[0].tease}, ${a[1].tease}, and ${a[2].tease}` : a.map((x) => x.tease).join(', and '));
/** The Morning, for each trading day at 8:00 AM. */
export function morning(f: Facts): { letter: Letter; subject: string } {
  const seen = ideas(f), w = world(f), b = yours(f), o: string[] = ['Good morning.'], avg = (a: Move[]) => (a.length ? sum(a, (x) => x.v) / a.length : null), as = avg(w.asia), eu = avg(w.euro);
  const mixed = w.asia.length > 1 && w.asia.some((x) => x.v >= 0.3) && w.asia.some((x) => x.v <= -0.3);
  if (as != null) {
    const A = mixed ? 'was mixed' : as >= 1.5 ? 'jumped' : as >= 0.15 ? 'rose' : as > -0.15 ? 'was quiet' : as > -1.5 ? 'fell' : 'fell hard', E = eu == null ? '' : eu >= 0.15 ? 'is up' : eu > -0.15 ? 'is flat' : eu > -1 ? 'is soft' : 'is falling';
    o.push(`Asia ${A} overnight${E ? ` and Europe ${E}${(A === 'rose' || A === 'jumped') && E === 'is up' ? ' too' : ''}` : ''}.`);
  } else { const v = f.dayMove('SPY', f.last); if (v != null) o.push(`Stocks ${v >= 1 ? 'had a strong day' : v >= 0.1 ? 'rose' : v > -0.1 ? 'barely moved' : v > -1 ? 'slipped' : 'had a hard day'} ${add(f.last, 1) === f.day ? 'yesterday' : `on ${dayName(f.last)}`}.`); }
  const m = 'month' in b ? b.month : null, idea = seen.find((x) => x.news), good = m ? m.v >= m.lo - 0.4 : true;
  if (m) {
    const st = m.v > m.hi + 0.4 ? 'ahead of the market' : m.v < m.lo - 0.4 ? 'behind the market' : 'level with the market';
    o.push(`You ${m.now ? 'are' : 'finished'} ${st} ${m.now ? 'this month' : 'last month'}${idea ? `${idea.bad != null && idea.bad === good ? ', but' : ', and'} ${idea.news}` : ''}.`);
  } else if (idea) o.push(`${cap(idea.news!)}.`);
  const letter: Letter = { title: 'The Morning', date: `${dayName(f.day)}, ${date(f.day)}`, preview: cap(listTease(seen)) + (seen.length ? '.' : ''), opening: o.join(' '), watch: seen, parts: [{ title: 'The world', ...w }, { title: 'The US economy', ...economy(f) }, b.part].filter((x) => x.p.length || x.nums.length || ('rows' in x && x.rows.length)), one: one(f, b.y), weekTitle: 'This week', week: ahead(f) };
  return { letter, subject: seen.length ? `The Morning: ${seen.slice(0, 2).map((x) => x.tease).join(', and ')}` : `The Morning: ${dayName(f.day)}, ${date(f.day)}` };
}
/** The Weekend, for each finished week, Saturday at 9:00 AM. */
export function weekend(f: Facts): { letter: Letter; subject: string } {
  const seen = ideas(f), b = yours(f), a = monday(next(f.last)), fri = add(a, 4), o: string[] = [], y = b.y?.pct ?? null, l = 'lift' in b ? b.lift : null, q = 'q' in b ? b.q : null;
  if (y != null && q != null) o.push(`${y >= 3 ? 'A very good week' : y >= 0.3 ? 'A good week' : y > -0.3 ? 'A flat week' : y > -3 ? 'A weak week' : 'A hard week'}, ${y >= 0.3 ? (against(y, q) === 'better' ? 'though QQQ had a better one' : against(y, q) === 'close' ? 'close to what QQQ did' : 'and better than QQQ') : q > 0.3 ? 'while QQQ rose' : against(y, q) === 'worse' ? 'though QQQ had a worse one' : against(y, q) === 'close' ? 'and QQQ did the same' : q > -0.3 ? 'while QQQ barely moved' : 'and QQQ fell too, but less'}.`);
  // who carried it and who pulled it back, then what kind of week is ahead
  const pull = l && (l.hedge < 0 && (!l.worst || l.hedge < l.worst.v) ? { name: 'the hedge', v: l.hedge } : l.worst), up = l?.best && l.best.name.length > 14 && l.one[0].v > 0 ? l.one[0] : l?.best ?? null, tail: string[] = [], bits: string[] = [];
  if (up && up.v >= 0.2) bits.push(`${up.name} ${y != null && y < 0 ? 'helped' : 'carried'} you`); if (pull && pull.v <= -0.2 && (!up || Math.abs(pull.v) >= 0.15 * up.v)) bits.push(`${pull.name} pulled you back`);
  if (y != null && y < 0) bits.reverse();
  const days = count(a, fri), load = f.events(a, fri).filter((m) => m.imp >= 3).length + f.reports(a, fri).length;
  const kind = [days < 5 || early(fri) || [0, 1, 2, 3].some((i) => early(add(a, i))) ? 'short' : '', load === 0 ? 'quiet' : load >= 3 ? 'busy' : ''].filter(Boolean).join(', ');
  if (kind) tail.push(`a ${kind} week is ahead`);
  const all = [...bits, ...tail]; if (all.length) o.push(`${cap(all.length > 2 ? `${all[0]}, ${all[1]}, and ${all[2]}` : all.join(', and '))}.`);
  const ec = economy(f), p2 = bits.length ? `${cap(bits.join(', '))}.` : '';
  const letter: Letter = { title: 'The Weekend', date: `${dayName(f.day)}, ${date(f.day)}`, preview: y != null ? `You were ${y >= 0 ? 'up' : 'down'} ${size(y)}.${p2 ? ` ${p2}` : ''}` : cap(listTease(seen)) + '.', opening: o.join(' '), watch: seen, parts: [{ title: 'The world', ...world(f) }, { title: 'The US economy', ...ec }, b.part].filter((x) => x.p.length || x.nums.length || ('rows' in x && x.rows.length)), one: one(f, b.y), weekTitle: 'Next week', week: ahead(f) };
  return { letter, subject: `The Weekend: ${bits.length ? bits.join(', ') : seen.slice(0, 2).map((x) => x.tease).join(', and ')}` };
}
