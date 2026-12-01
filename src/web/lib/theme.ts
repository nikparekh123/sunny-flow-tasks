// ⚠ LIGHT WHILE THE MARKET IS OPEN, DARK ONCE IT CLOSES (Nik, 1 Dec 2026: "when markets are open light mode as soon as
// they close dark mode"; he picked regular hours with no switch, on the iPhone and the web). Light from 9:30 AM to the
// close (4:00 PM, or the early close on a half day) on a trading day, New York time; dark every other hour, weekends
// and market holidays. It sets <html data-theme>, which theme.css reads. The phone's ThemeClock is the same clock.
// The exchange calendar (closed days, early closes) comes with each Home build; until it lands the weekday rule stands in.
// DEV ONLY: `?theme=light|dark` pins it for checks (kept for the tab, as `?fx` is).
import { useEffect } from 'react';
import { ny, type NY } from './clock';

export type Theme = 'light' | 'dark';
interface Day { date?: string; kind?: string; closes?: string | null }

const pinned = (): Theme | null => {
  if (!import.meta.env.DEV || typeof window === 'undefined') return null;
  try {
    const q = new URLSearchParams(window.location.search).get('theme');
    if (q === 'light' || q === 'dark') sessionStorage.setItem('sw-theme', q);
    if (q === 'auto') sessionStorage.removeItem('sw-theme');
    const s = sessionStorage.getItem('sw-theme');
    return s === 'light' || s === 'dark' ? s : null;
  } catch { return null; }
};

/** Light in the regular session of a trading day, dark otherwise. */
export function themeAt(n: NY, calendar: Day[] = []): Theme {
  if (n.wd === 'Sat' || n.wd === 'Sun') return 'dark';
  const today = calendar.find((c) => String(c?.date) === n.date);
  if (today?.kind === 'closed') return 'dark';
  const close = today?.kind === 'early_close' && today.closes
    ? Number(String(today.closes).slice(0, 2)) * 60 + Number(String(today.closes).slice(3, 5)) : 16 * 60;
  return n.mins >= 9 * 60 + 30 && n.mins < close ? 'light' : 'dark';
}

let turning: ReturnType<typeof setTimeout> | undefined;
function apply(calendar: Day[]) {
  const t = pinned() ?? themeAt(ny(), calendar);
  const el = document.documentElement;
  if (el.dataset.theme === t) return;
  // at 9:30 and at the close the colours ease over 0.4 s (web.css html.sw-turning), never on the first paint
  if (el.dataset.theme && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    el.classList.add('sw-turning');
    clearTimeout(turning);
    turning = setTimeout(() => el.classList.remove('sw-turning'), 450);
  }
  el.dataset.theme = t;
}

// Set before the first paint, so a page opened in market hours never flashes dark.
if (typeof document !== 'undefined') apply([]);

/** Keeps the theme on the clock: every 20 s and when the tab comes back, so it turns within seconds of 9:30 and the close. */
export function useMarketTheme(calendar?: unknown) {
  const cal = (Array.isArray(calendar) ? calendar : []) as Day[];
  const key = JSON.stringify(cal.map((c) => [c.date, c.kind, c.closes]));
  useEffect(() => {
    apply(cal);
    const id = setInterval(() => apply(cal), 20_000);
    const vis = () => { if (document.visibilityState === 'visible') apply(cal); };
    document.addEventListener('visibilitychange', vis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
