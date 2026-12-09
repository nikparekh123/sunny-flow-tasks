// Sundial's moods (Nik, 8 Dec 2026). The share of each expiry's cap that NVDA, SpaceX and SPY sell follows the market,
// not a fixed third: "if the stock is running, let it run", and collect income when it is quiet. Three moods, each with
// the reason that set it (Nik: "I love the way you created the mood part ... write that when part also"):
//   Careful  10 or 25%   the stock is running, an event is coming, IV is low, a sharp drop, or the book is nearly full
//   Normal   35%         nothing unusual (or a slow slide below the 50-day)
//   Lean in  50 to 100%  a big up week (stretched), or IV high with nothing coming
// Steps are multiples of 5 (Nik: "33 seems odd"): 10, 25, 35, 50, 75, 100. The +test (no loss up to the name's line in
// a week) still caps every size, so no mood sells more than the book carries.
// Which row wins: earnings first (25% at the money, Nik: "25% at the money for earnings"; the Friday names 50%), then a big up week, otherwise
// the smallest size that applies. Then the tide: when the name's own sector rises with it this week, one step smaller
// (Nik: "a tide turns all boats ... The tide is one step nudge. Yes"). Earnings are never nudged.
// The week lines are each name's own size (Nik, 8 Dec 2026: "Yes to SpaceX lines"; SPY: "I would not go 100%"):
//   NVDA  down 10%, up 10 / 20 / 30%
//   SPCX  down 15%, up 15 / 30 / 45%   (SpaceX moves about 9% in a normal week, NVDA about 6%)
//   SPY   down 3%,  up 3 / 6%, 75% at most (SPY moves about 2% in a normal week)
// The Friday names since 8 Dec 2026 (Nik: "the same logic ... to all the other stocks"), one Friday at a time, earnings
// weeks 50% at the money (Nik: "50%"). Lines from each one's normal week (past year, 1 SD of a 5-session move): NKE 5.2%,
// NFLX 5.6%, BABA 6.1%, LULU 6.3% move like NVDA (6.0%), so NVDA's lines; UBER 4.0%, so two thirds of them.
//   NKE, NFLX, BABA, LULU  down 10%, up 10 / 20 / 30%
//   UBER                   down 7%,  up 7 / 14 / 21%
// TWO SIZES (Nik, 9 Dec 2026, on Sunny's Nike, Alibaba and Lululemon: "very aggressive ... either 50 or 75, nothing more,
// nothing less", the mood picks; "Ignore CPI, Fed and earnings. This cadence continues."): `two` = [low, high]. A careful
// read of the stock itself (up 2+ days crossing an average, down past its line, the room, IV low) sells the low size;
// anything else the high one, a big up week included. No events, no earnings, no tide. Netflix and Uber keep the ladder.
// No em dashes in any words here (Nik).

export const LADDER = [10, 25, 35, 50, 75, 100];
export type MoodKey = 'Careful' | 'Normal' | 'Lean in';
/** `earn`: the share on an earnings expiry, at the money (25% unless set). */
/** `two`: only these two sizes, careful and otherwise; events and earnings left out. */
export const MOOD_LINES: Record<string, { down: number; up: [number, number, number | null]; max: number; earn?: number; two?: [number, number] }> = {
  NVDA: { down: 0.10, up: [0.10, 0.20, 0.30], max: 100 },
  SPCX: { down: 0.15, up: [0.15, 0.30, 0.45], max: 100 },
  SPY: { down: 0.03, up: [0.03, 0.06, null], max: 75 },
  NKE: { down: 0.10, up: [0.10, 0.20, 0.30], max: 75, two: [50, 75] },
  NFLX: { down: 0.10, up: [0.10, 0.20, 0.30], max: 100, earn: 50 },
  BABA: { down: 0.10, up: [0.10, 0.20, 0.30], max: 75, two: [50, 75] },
  LULU: { down: 0.10, up: [0.10, 0.20, 0.30], max: 75, two: [50, 75] },
  UBER: { down: 0.07, up: [0.07, 0.14, 0.21], max: 100, earn: 50 },
};
export const hasMood = (t: string) => t in MOOD_LINES;

export interface MoodIn {
  t: string;
  /** Stored closes, sessions only, oldest first, up to the last session before today. */
  closes: number[];
  /** The price now. */
  S: number;
  /** Today counts as a session (from the open on a trading day). Before the open the last session is the latest. */
  live: boolean;
  /** IV rank over the past year, 0 to 100; null with under 60 days of IV saved. */
  rank: number | null;
  /** Options rich (Sundial's read: IV in the top of its year, or 30% over the real moves, and the stock not moving more). */
  rich: boolean;
  /** The tide rising with the name this week, and its words ("Chips", "The Nasdaq"); null when it is not. */
  tide: { words: string } | null;
  /** Set when the next expiries can take under 75% of their normal calls: the share they can take, in %. */
  room: number | null;
}
/** What falls inside one expiry: the name's own report, and the events (Fed, inflation, jobs, a chip peer's report). */
export interface DateIn { earnings: string | null; events: string[] }
export interface Row { pct: number; why: string; kind: string }
export interface Mood { key: MoodKey; pct: number; why: string; tide: string | null; also: string[]; kind: string }

const pctW = (x: number) => { const p = Math.abs(x) * 100; return `${p < 9.95 ? p.toFixed(1).replace(/\.0$/, '') : Math.round(p)}%`; };
export const moodKey = (pct: number): MoodKey => (pct <= 25 ? 'Careful' : pct < 50 ? 'Normal' : 'Lean in');

/** The name's own reads, the same for every date: this week's move, the run of up days, the averages crossed, IV, the
    room. Week = the price now against the close 5 sessions back. */
export function nameReads(x: MoodIn) {
  const L = MOOD_LINES[x.t];
  const pts = x.live ? [...x.closes, x.S] : x.closes.slice();
  const last = pts.at(-1)!, base5 = pts.at(-6) ?? pts[0], base20 = pts.at(-21) ?? pts[0];
  const wk = last / base5 - 1;
  let upDays = 0; for (let i = pts.length - 1; i > 0 && pts[i] > pts[i - 1]; i--) upDays++;
  const avg = (m: number) => (x.closes.length >= m ? x.closes.slice(-m).reduce((a, b) => a + b, 0) / m : null);
  const ma = { 20: avg(20), 50: avg(50), 100: avg(100), 200: avg(200) } as Record<number, number | null>;
  // crossed: the price before the run of up days was at or under the average, and now it is over
  const before = pts[pts.length - 1 - upDays];
  const crossed = upDays >= 2 ? [200, 100, 50, 20].find((m) => ma[m] != null && before <= ma[m]! && last > ma[m]!) ?? null : null;
  const rows: Row[] = [];
  if (L) {
    // a big up week: stretched, so lean in (the only rows that raise the size)
    const band = L.up[2] != null && wk >= L.up[2] ? 100 : wk >= L.up[1] ? 75 : wk >= L.up[0] ? 50 : 0;
    if (band) rows.push({ pct: Math.min(band, L.max), why: `Up ${pctW(wk)} this week. Stretched, so collecting.`, kind: 'week' });
    if (crossed) rows.push({ pct: crossed >= 100 ? 10 : 25, why: `Up ${upDays} days, crossed the ${crossed}-day. Letting it run.`, kind: 'run' });
    if (wk <= -L.down) rows.push({ pct: 25, why: `Down ${pctW(wk)} this week. A bounce would hit calls sold now.`, kind: 'drop' });
    if (x.room != null) rows.push({ pct: 25, why: `Room for only ${x.room}% of the usual calls.`, kind: 'room' });
    if (x.rank != null && x.rank <= 20) rows.push({ pct: 25, why: 'IV is low. Little premium for the risk.', kind: 'ivlow' });
    if (ma[50] != null && last < ma[50]! && last < base20 && wk > -L.down) rows.push({ pct: 35, why: 'Sliding slowly below the 50-day.', kind: 'slide' });
    if (x.rich) rows.push({ pct: 50, why: 'IV is high with nothing coming. Rich premium.', kind: 'ivhigh' });
  }
  return { wk, upDays, crossed, ma, rows };
}

/** One expiry's mood: its size (a step of the ladder), the mood, the reason that set it, the tide's nudge and the other
    rows that applied. */
export function moodOf(x: MoodIn, d: DateIn, rd = nameReads(x)): Mood {
  const L = MOOD_LINES[x.t];
  if (L?.two) {
    // two sizes: the stock's own careful reads sell the low one, anything else the high one (a big up week wins, as below)
    const [lo, hi] = L.two;
    const week = rd.rows.find((r) => r.kind === 'week');
    const order = ['run', 'drop', 'room', 'ivlow'];
    const careful = week ? [] : rd.rows.filter((r) => r.pct <= 25).sort((a, b) => a.pct - b.pct || order.indexOf(a.kind) - order.indexOf(b.kind));
    if (careful.length) return { key: 'Careful', pct: lo, why: careful[0].why, tide: null, also: careful.slice(1).map((r) => r.why), kind: careful[0].kind };
    const rich = rd.rows.find((r) => r.kind === 'ivhigh');
    const pick = week ?? (rich ? { why: 'IV is high. Rich premium.', kind: 'ivhigh' } : { why: 'Nothing unusual, so collecting.', kind: 'normal' });
    return { key: 'Lean in', pct: hi, why: pick.why, tide: null, also: [], kind: pick.kind };
  }
  if (d.earnings) {
    const ep = L?.earn ?? 25;
    return { key: moodKey(ep), pct: ep, why: `${d.earnings}. ${ep <= 25 ? 'A slice of the high premium' : 'Half size into the high premium'}.`, tide: null, also: [], kind: 'earnings' };
  }
  const week = rd.rows.find((r) => r.kind === 'week');
  let pick: Row;
  const also: string[] = [];
  if (week) pick = week;
  else {
    // the events are dated to this expiry; IV high only with nothing coming
    const rows = [...rd.rows.filter((r) => !(r.kind === 'ivhigh' && d.events.length)), ...d.events.map((e) => ({ pct: 25, why: e, kind: 'event' }))];
    if (!rows.length) pick = { pct: 35, why: 'Nothing unusual.', kind: 'normal' };
    else {
      // the smallest wins; between equals, the run first, then the drop, the events, the room, IV
      const order = ['run', 'drop', 'event', 'room', 'ivlow', 'slide', 'ivhigh'];
      const low = Math.min(...rows.map((r) => r.pct));
      const ties = rows.filter((r) => r.pct === low).sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
      pick = ties[0];
      also.push(...rows.filter((r) => r !== pick).map((r) => r.why));
    }
  }
  let pct = Math.min(pick.pct, L?.max ?? 100), tide: string | null = null;
  if (x.tide && pct > LADDER[0]) {
    const was = pct; pct = LADDER[Math.max(0, LADDER.indexOf(pct) - 1)];
    tide = `${x.tide.words} rising with it: one step less, ${was}% to ${pct}%.`;
  }
  return { key: moodKey(pct), pct, why: pick.why, tide, also, kind: pick.kind };
}
