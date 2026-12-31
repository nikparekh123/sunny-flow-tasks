/** The first seconds after the bell the options have no real prices: 0 bid, or none (31 Dec 2026: 0 / 21.35 at 9:30:00, 14.40 / 15.20 at 9:30:30). The
    account would show a loss that is not there. So the round of 9:30 waits, and comes at 9:31:10. `clock` is New York's, HH:MM:SS; 0 = no need to wait. */
export function untilFirst(clock: string): number {
  const [h, m, s] = clock.split(':').map(Number);
  return h === 9 && m === 30 ? (70 - s) * 1000 : 0;
}
