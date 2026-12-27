// How numbers are written, everywhere: a real minus sign, a plus on gains, one decimal from 1% up and two under 1%.
// `own` amounts (his money) turn into $••• while amounts are hidden; percentages, share prices and strikes stay.
import { hidden } from './state';
export const MINUS = '\u2212';
const sg = (v: number, plus: boolean) => (v < 0 ? MINUS : plus && v > 0 ? '+' : '');
const com = (n: number) => Math.round(n).toLocaleString('en-US');
const DOTS = '$\u2022\u2022\u2022';
const none = (v: unknown): v is null | undefined => v == null || !Number.isFinite(Number(v));
function short(a: number) {
  if (a < 999.5) return `$${com(a)}`;
  if (a < 99_950) return `$${(a / 1000).toFixed(1)}K`;
  if (a < 999_500) return `$${com(a / 1000)}K`;
  return `$${(a / 1e6).toFixed(2)}M`;
}
/** His money, short: $711, $40.9K, $239K, $1.32M. `plus` puts a sign on a gain. Hidden when amounts are hidden. */
export const usd = (v: number | null | undefined, plus = false) => (none(v) ? '' : hidden() ? `${sg(v, plus)}${DOTS}` : `${sg(Math.round(v), plus)}${short(Math.abs(v))}`);
/** His money in full: $1,192,610. */
export const full = (v: number | null | undefined, plus = false) => (none(v) ? '' : hidden() ? `${sg(v, plus)}${DOTS}` : `${sg(Math.round(v), plus)}$${com(Math.abs(v))}`);
/** A market amount (never hidden): $412B. */
export const market = (v: number) => (v >= 1e12 ? `$${(v / 1e12).toFixed(1)}T` : v >= 1e9 ? `$${Math.round(v / 1e9)}B` : `$${Math.round(v / 1e6)}M`);
/** A share price or a strike (never hidden): $88.40, $110. */
export const price = (v: number | null | undefined) => (none(v) ? '' : `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`);
export const strike = (v: number) => `$${v.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: v % 1 ? 2 : 0 })}`;
/** A percent in percent points (2.1 is 2.1%). */
export function pct(v: number | null | undefined, plus = true) {
  if (none(v)) return '';
  const a = Math.abs(v), t = a >= 0.995 ? a.toFixed(1) : a < 0.005 ? '0.0' : a.toFixed(2);
  return `${t === '0.0' ? '' : sg(v, plus)}${t}%`;
}
export const pct1 = (v: number | null | undefined, plus = true) => (none(v) ? '' : `${Math.abs(v) < 0.05 ? '' : sg(v, plus)}${Math.abs(v).toFixed(1)}%`);
export const num = (v: number | null | undefined, plus = false) => (none(v) ? '' : `${sg(Math.round(v), plus)}${com(Math.abs(v))}`);
/** Words from the server: his own amounts come as {$14.8K}; hidden, they become $•••. */
export const words = (s: string | null | undefined) => (s ?? '').replace(/\{([^}]*)\}/g, (_, a: string) => (hidden() ? a.replace(/\$[\d.,]+[KMB]?/g, DOTS) : a));
/** True when a sentence cannot be told without his money. */
export const needsMoney = (s: string) => /\{[^}]*\$/.test(s);
