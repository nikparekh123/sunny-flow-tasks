/** What Margin, Interest and Fees say on the big chart when he presses them on Home (the Mac). Two real lines each, from IBKR's own record of the account's days. They are never told by themselves. */
import { booksOf, money, spanOf, sum, type Acct, type Src } from './src.ts';
import type { Ctx } from './blend-base.ts';
import { md, plus } from './blend-cal.ts';
import { thin, type Line, type Story } from './stories.ts';

export function moneyStories(s: Src, a: Acct, x: Ctx): Record<'margin' | 'interest' | 'fees', Story | null> {
  const sess = x.sess, books = booksOf(a) as string[], acc = s.accountDays.filter((d) => books.includes(d.book_id)), days = [...new Set(acc.map((d) => d.day))].sort(), none = { margin: null, interest: null, fees: null };
  if (days.length < 10) return none;
  const start = days[0], since = md(start), of = (f: (d: (typeof acc)[0]) => number) => { let t = 0; return [0, ...days.map((d) => (t += sum(acc.filter((z) => z.day === d), f)) / 1000)]; }, end = (p: number[], e: number) => thin([...p.slice(0, -1), e / 1000]);
  const IN = -sum(acc, (d) => d.interest), FE = -sum(acc, (d) => d.fees), inL: Line = { n: 'Interest', p: end(of((d) => -d.interest), IN), u: 'K' };
  // the number he pressed is this month's
  const mo = (f: (d: (typeof acc)[0]) => number) => sum(acc.filter((d) => d.day.slice(0, 7) === sess.slice(0, 7)), f);
  // what the account made since its first day, the same sum as Performance
  const MA = spanOf(s, a, start, sess).usd, made = new Map<string, number>(); for (const l of s.legDays) if (books.includes(l[0])) made.set(l[1], (made.get(l[1]) ?? 0) + (Number(l[8]) || 0));
  let t = 0; const up = MA >= 0, maP = [0, ...[...new Set([...days, sess])].sort().map((d) => (t += made.get(d) ?? 0) / 1000)];
  const interest: Story | null = IN >= 1 ? { id: 'my:interest', a: 'Interest', w: `You paid ${money(mo((d) => -d.interest))} in interest this month, ${money(IN)} since ${since}`, c: 'w', o: `since ${since}`, usd: 1, l: [inL, { n: up ? 'You made' : 'You are down', p: end(maP, MA), u: 'K' }] } : null;
  const fees: Story | null = FE >= 1 && IN >= 1 ? { id: 'my:fees', a: 'Fees', w: `You paid ${money(mo((d) => -d.fees))} in fees this month, ${money(FE)} since ${since}`, c: 'w', o: `since ${since}`, usd: 1, l: [{ n: 'Fees', p: end(of((d) => -d.fees), FE), u: 'K' }, inL] } : null;
  // margin is the number he pressed: the cash below zero, as IBKR writes it down every evening. What it costs is IBKR's own interest of the last seven days
  const last = (b: string) => acc.filter((d) => d.book_id === b).pop(), BO = sum(books, (b) => Math.max(0, -(last(b)?.cash ?? 0))), SH = sum(s.holdings.filter((h) => h.leg === 'shares' && books.includes(h.book_id)), (h) => h.value), dy = -sum(acc.filter((d) => d.day > plus(days[days.length - 1], -7)), (d) => d.interest) / 7;
  const at = (d: string, f: (z: any) => number) => sum(books, (b) => { const h = s.history.filter((z) => z.book_id === b && z.day <= d).pop(); return h ? f(h) : 0; }), H = [...new Set(s.history.filter((h) => books.includes(h.book_id)).map((h) => h.day as string))].sort();
  const margin: Story | null = BO > 0 && SH > 0 && H.length > 10 && dy >= 1 ? { id: 'my:margin', a: 'Margin', w: `Your margin is ${money(BO)} against ${money(SH)} of shares, it costs about ${money(dy)} a day`, c: 'w', o: 'now', usd: 1, l: [{ n: 'Your shares', p: end(H.map((d) => at(d, (h) => Number(h.shares_value)) / 1000), SH), u: 'K' }, { n: 'Margin', p: end(H.map((d) => at(d, (h) => Math.max(0, -Number(h.cash))) / 1000), BO), u: 'K' }] } : null;
  return { margin, interest, fees };
}
