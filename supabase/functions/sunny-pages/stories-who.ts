/**
 * The stories that name a person (Nik, 28 December). Home is always both accounts, so a story about one of them says whose
 * it is. Percent only: they show while amounts are hidden. Fixed sentences, and each is told only when it is true.
 * Only the package of both accounts asks for them: a login that sees one account never gets the other's numbers.
 */
import { dayOf, monthOf, sum, weekOf, type Acct, type Src } from './src.ts';
import type { Ctx } from './blend-base.ts';
import { monday, nextDay, type Mo } from './blend-cal.ts';
import { bookPts, bookWeek, dayPath, LIMIT, thin, type Line, type Q } from './stories.ts';

/** One account's own three lines, in percent: this month, the day, the week. The one the value rests on, and the ones the stories draw. */
export function paths(s: Src, a: Acct, x: Ctx): { pre: number[]; day: number[] | null; weekend: number[] } {
  const D = dayOf(s, a), P = x.today ? dayPath(s, a) : null;
  return { pre: bookPts(s, a, `${x.sess.slice(0, 7)}-01`, x.sess), day: P && D.own ? thin(P.all.map((v) => (v / D.own!) * 100)) : null, weekend: bookWeek(s, a, monday(x.sess), x.sess) };
}
const NAME: Record<Acct, string> = { S: 'Sunny', N: 'Nicolay', T: 'Together' };
const abs1 = (v: number) => Math.abs(v).toFixed(1), flat = (v: number) => abs1(v) === '0.0', end = (l: Line) => l.p[l.p.length - 1], hue = (v: number) => (flat(v) ? 'w' : v > 0 ? 'g' : 'r');
interface Ask { /** a company's own line and its move, over the week or the day */ of: (t: string, wk: boolean) => Line | null; move: (t: string, wk: boolean) => number | null; name: (t: string) => string; /** companies the round tells of already */ seen: Set<string> }

export function whose(s: Src, x: Ctx, k: Mo, ask: Ask): Q[] {
  const next = nextDay(x.sess), wk = k === 'weekend', now = k === x.mo;
  // the day: only while it is the day. The month and the week also hold for the part of the day that comes next
  if ((k === 'open' && !(now && x.live)) || (k === 'post' && !(now && x.today)) || (k === 'pre' && x.mo === 'open') || (wk && !now && !(x.mo === 'post' && monday(next) !== monday(x.sess)))) return [];
  if (k === 'pre' && (x.mo === 'pre' ? x.day : next).slice(0, 7) !== x.sess.slice(0, 7)) return [];   // a new month has no days yet
  // the first half hour of the day has no line yet: Home rests on the month then, and so does this
  const mth = k === 'pre' || (k === 'open' && !paths(s, 'T', x).day), part = mth ? 'pre' : wk ? 'weekend' : 'day', o = mth ? 'this month' : wk ? 'this week' : 'today';
  const own = (a: Acct): Line | null => { const p = paths(s, a, x)[part]; return p && p.length > 1 ? { n: NAME[a], p } : null; };
  const S = own('S'), N = own('N'), T = own('T'); if (!S || !N || !T) return [];
  const [A, B] = end(N) > end(S) ? [N, S] : [S, N], a = end(A), b = end(B), out: Q[] = [];

  // the two side by side, the better one first
  if (!flat(a) || !flat(b)) {
    const say = (v: number) => (k === 'post' ? (flat(v) ? 'ended flat' : `ended ${v > 0 ? 'up' : 'down'} ${abs1(v)}%`) : flat(v) ? 'is flat' : `is ${v > 0 ? 'up' : 'down'} ${abs1(v)}%`), way = (v: number) => (v > 0 ? 'up' : 'down');
    const w = !wk ? `${A.n} ${say(a)}${k === 'post' ? '' : ` ${o}`}, ${B.n} ${say(b)}`
      : a.toFixed(1) === b.toFixed(1) ? `Sunny and Nicolay were both ${way(a)} ${abs1(a)}% this week`
      : flat(a) ? `${A.n} had the better week, ${B.n} fell ${abs1(b)}%`
      : `${A.n} had the better week, ${way(a)} ${abs1(a)}%${flat(b) ? `, ${B.n} was flat` : Math.sign(a) === Math.sign(b) ? ` to ${B.n}’s ${abs1(b)}%` : `, ${B.n} fell ${abs1(b)}%`}`;
    out.push({ id: 'who', w, c: hue(a), o, l: [A, B, T] });
  }
  if (mth) return out;

  // what made it: one company is over half of all that was lost, or gained, the hedge counted too. The one who moved most first
  for (const L of [S, N].sort((p, q) => Math.abs(end(q)) - Math.abs(end(p)))) {
    const c = L === S ? 'S' : 'N', P = wk ? weekOf(s, c) : dayOf(s, c), v = end(L), up = v > 0; if (!P.own || Math.abs(v) < 0.2) continue;
    const M = P.names.map((n) => ({ t: n.t, v: n.sh + n.cb + n.cs + n.pb + n.ps, m: ask.move(n.t, wk) })).sort((p, q) => Math.abs(q.v) - Math.abs(p.v));
    const with_ = M.filter((n) => (up ? n.v > 0 : n.v < 0)), all = sum(with_, (n) => n.v) + ((up ? P.hedge > 0 : P.hedge < 0) ? P.hedge : 0), top = with_[0], drag = M.find((n) => n.v < 0);
    const goes = (n?: { v: number; m: number | null }) => !!n && n.m != null && Math.sign(n.m) === Math.sign(n.v) && !flat(n.m); if (!top || ask.seen.has(top.t) || !goes(top)) continue;
    let w = '', first = [top];
    if (wk && up && drag && goes(drag) && -drag.v >= P.own * 0.001) { w = `${ask.name(top.t)} led ${L.n}’s week, ${ask.name(drag.t)} held it back`; first = [top, drag]; }
    else if (top.v / all > LIMIT.most) w = `${L.n} ${k === 'open' ? `is ${up ? 'up' : 'down'} ${abs1(v)}% today` : `ended ${wk ? 'the week ' : ''}${up ? 'up' : 'down'} ${abs1(v)}%`}, ${ask.name(top.t)} ${k === 'open' ? 'is' : 'was'} most of it`;
    if (!w) continue;
    // next to it: the companies that did it, then the ones that mattered most after them
    const l = [...first, ...M.filter((n) => !first.includes(n))].map((n) => ask.of(n.t, wk)).filter((q): q is Line => !!q).slice(0, 3); if (l.length < 2 || l[0].n !== ask.name(top.t)) continue;
    out.push({ id: 'cause', co: top.t, w, c: hue(v), o, l: [L, ...l] }); break;
  }
  return out;
}
/** Where they stand in a round: one third, so it is in the first five, the other about eighth (the design's places). */
export const weave = <X,>(R: X[], P: X[]): X[] => (P.length ? [...R.slice(0, 2), P[0], ...R.slice(2, 6), ...P.slice(1), ...R.slice(6)] : R);

