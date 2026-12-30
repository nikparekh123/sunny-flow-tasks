/**
 * The day by which three quarters of what the open calls still pay is his, if the stocks stay where they are.
 * Read from the same months as the bars, so the two never disagree. The same rule as SoldMost.swift on the Mac and the phone. No imports.
 */
export const PART = 0.75;
const FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** `at` = months from now, `v` = dollars, `by` = "late July". */
export interface Most { at: number; v: number; by: string }

export function mostOf(M: number[], last: number, today: Date): Most | null {
  const all = M.reduce((a, v) => a + v, 0); if (!(all >= 100) || !(last > 0)) return null;
  let left = all * PART, j = 0; while (j < M.length - 1 && left > M[j]) left -= M[j++];
  const at = Math.min(last, j + (left / Math.max(1, M[j])) * ((j === M.length - 1 ? last : j + 1) - j));   // the last bar goes to the last end
  const q = new Date(today.getFullYear(), today.getMonth(), today.getDate() + Math.round((at * 365) / 12)), d = q.getDate(), m = FULL[q.getMonth()];
  return { at, v: all * PART, by: `${d <= 10 ? 'early ' : d <= 20 ? 'mid-' : 'late '}${m}${at > 11 ? ` ${q.getFullYear()}` : ''}` };
}

/** Where its words fit. `up` = from the top of the chart down, else from the bottom up; `x` = the edge next to the line, `side` 0 to its right, 1 to its left.
 *  The first of these that touches neither the line of dots nor the edge of the chart; with none there are no words. `head` = the baseline of the
 *  words over the start of the line when the mark stands under them, else null: then it begins lower. */
export function wordsOf(b: Most, usd: string, x: number, L: number, R: number, top: number, bot: number, head: number | null, curve: (x: number) => number, width: (s: string, big: boolean) => number): { side: 0 | 1; x: number; T: { s: string; big: boolean; y: number }[] } | null {
  const one = `${usd} yours by ${b.by}`, of = 'three quarters of it', wide = [one, `${of}, if the stocks stay here`], two = [one, of], three = [`${usd} yours`, `by ${b.by}`, of];
  for (const [T, side, up] of [[wide, 0, 1], [two, 0, 1], [three, 0, 1], [two, 0, 0], [three, 0, 0], [two, 1, 0], [[one], 1, 0]] as [string[], 0 | 1, 0 | 1][]) {
    const w = Math.max(...T.map((s, i) => width(s, !i))), a = side ? x - 14 : x + 14; if (side ? a - w < L : a + w > R) continue;
    const step = (i: number) => (i ? 20 + (i - 1) * 18 : 0), first = up ? Math.max(top + 18, head === null ? 0 : head + 30) : bot - 12 - step(T.length - 1), end = first + step(T.length - 1);
    if (up ? curve(a) < end + 14 : curve(side ? a : a + w) > first - 21) continue;
    return { side, x: a, T: T.map((s, i) => ({ s, big: !i, y: first + step(i) })) };
  }
  return null;
}
