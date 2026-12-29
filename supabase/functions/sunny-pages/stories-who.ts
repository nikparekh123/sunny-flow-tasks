import { dayOf, type Acct, type Src } from './src.ts';
import type { Ctx } from './blend-base.ts';
import { monday } from './blend-cal.ts';
import { bookPts, bookWeek, dayPath, thin } from './stories.ts';

/** One account's own three lines, in percent: this month, the day, the week. The one the value rests on, and the ones the stories draw. */
export function paths(s: Src, a: Acct, x: Ctx): { pre: number[]; day: number[] | null; weekend: number[] } {
  const D = dayOf(s, a), P = x.today ? dayPath(s, a) : null;
  return { pre: bookPts(s, a, `${x.sess.slice(0, 7)}-01`, x.sess), day: P && D.own ? thin(P.all.map((v) => (v / D.own!) * 100)) : null, weekend: bookWeek(s, a, monday(x.sess), x.sess) };
}
