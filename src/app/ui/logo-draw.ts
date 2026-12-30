// Sunny's logo (Nik, 29 December 2026): one circle and one shadow. A little open is the moon, all open is the sun. The shapes, colors and
// times are the design's (sunny-logo.js), for the web, the Mac and the phone alike (UI/Logo.swift in both apps). Nothing else draws it.
export type Move = 'day' | 'night' | 'sunset' | 'sunrise';
type V = [number, number, number];
const { PI, sin, cos, asin, acos, cbrt, floor, min, max, round, hypot, sqrt } = Math;
export const MOON = 0.54, SUN = 1.96;
const P = [0, 0.32, 0.6, 0.84, 1], TURN = 1.14, SX = 0.786, SY = -0.618;
const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), ss = (a: number, b: number, x: number) => { x = cl((x - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10); };

// colors are mixed in OKLab, so nothing turns gray on the way from blue to gold
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), gam = (c: number) => { c = cl(c); return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055; };
function lab(h: string): V {
  const [r, g, b] = [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255));
  const l = cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function css([a, b, c]: V) {
  const l = (a + 0.3963377774 * b + 0.2158037573 * c) ** 3, m = (a - 0.1055613458 * b - 0.0638541728 * c) ** 3, s = (a - 0.0894841775 * b - 1.291485548 * c) ** 3;
  return `rgb(${[4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((q) => round(gam(q) * 255)).join(',')})`;
}
const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// night, dawn, day
const PAL = [['#FFFFFF', '#EEF2FF', '#CCD7FF', '#A9B9FF', '#93A6FA'], ['#FFF0D8', '#FFC2A0', '#F58BA0', '#B773D8', '#7C74E8'], ['#FFF27A', '#FFC421', '#FF7A1A', '#FF3A3F', '#F2247A']].map((a) => a.map(lab));
/** The colors along the light when the shadow has moved `d`: 0 covers all, MOON, SUN. On the logins it keeps one family: `night` white and blue, `day` gold. */
export type Only = 'night' | 'day';
export function stops(d: number, only?: Only): [number, string][] {
  const c = only ? (only === 'night' ? 0 : 2) : ss(0.62, 1.7, d) * 2, k = min(1, floor(c)), f = c >= 2 ? 1 : c % 1;
  return Array.from({ length: 21 }, (_, i) => { const t = i / 20; let j = 0; while (j < 3 && t > P[j + 1]) j++; const q = (t - P[j]) / (P[j + 1] - P[j]); return [t, css(mix(mix(PAL[k][j], PAL[k + 1][j], f), mix(PAL[k][j + 1], PAL[k + 1][j + 1], f), q))]; });
}
const cut = (d: number) => 1.03 - 0.144 * cl(d / MOON);
/** Draws it on a canvas of `size` points. `rot` is how far the light has turned. */
export function draw(cv: HTMLCanvasElement, size: number, d: number, rot: number, only?: Only) {
  const w = round(size * max(2, min(3, window.devicePixelRatio || 1))), x = cv.getContext('2d')!, r = w / 2, R = r - 0.5;
  if (cv.width !== w) cv.width = cv.height = w;
  x.clearRect(0, 0, w, w);
  const ux = cos(TURN + rot) * R, uy = sin(TURN + rot) * R, g = x.createLinearGradient(r - ux, r - uy, r + ux, r + uy);
  stops(d, only).forEach(([t, c]) => g.addColorStop(t, c)); x.fillStyle = g; x.beginPath(); x.arc(r, r, R, 0, 7); x.fill();
  if (d < SUN - 0.02) { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(r + d * SX * R, r + d * SY * R, cut(d) * R, 0, 7); x.fill(); x.globalCompositeOperation = 'source-over'; }
}
/** A step of the login: how long the shadow takes from one place to the next. */
export const glide = (way: number) => 0.5 + 0.9 * cl(Math.abs(way) / 1.2);
/** The moves: how long in seconds, then how far the shadow is and how far the light has turned at each moment. */
export const MOVE: Record<Move, [number, (t: number) => [number, number]]> = {
  day: [2.9, (t) => [MOON * ss(0, 1.2, t) + (SUN - MOON) * ss(0.85, 2.45, t), -2.3 * (1 - ss(0.4, 2.8, t))]],
  night: [1.9, (t) => [MOON * ss(0, 1.5, t), -1.2 * (1 - ss(0, 1.8, t))]],
  sunset: [2.6, (t) => { const q = ss(0, 2.5, t); return [SUN - (SUN - MOON) * q, -0.9 * sin(PI * q)]; }],
  sunrise: [2.6, (t) => { const q = ss(0, 2.5, t); return [MOON + (SUN - MOON) * q, -0.9 * sin(PI * q)]; }],
};
/** The app icon: the logo on its dark square, as an SVG. */
let n = 0;
export function tile(size: number, moon: boolean) {
  const id = `sl${++n}`, r = 326, x = 512 + (moon ? 18 : 0), y = 512, ux = cos(TURN) * r, uy = sin(TURN) * r, f = (v: number) => v.toFixed(1);
  const q = cut(MOON) * r, dx = SX * MOON * r, dy = SY * MOON * r, d = hypot(dx, dy), l = (d * d + r * r - q * q) / (2 * d), h = sqrt(r * r - l * l), px = x + (l * dx) / d, py = y + (l * dy) / d;
  const a = `${f(px - (h * dy) / d)} ${f(py + (h * dx) / d)}`, b = `${f(px + (h * dy) / d)} ${f(py - (h * dx) / d)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024" style="display:block"><defs><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="${f(x - ux)}" y1="${f(y - uy)}" x2="${f(x + ux)}" y2="${f(y + uy)}">${stops(moon ? MOON : SUN).map((s) => `<stop offset="${s[0]}" stop-color="${s[1]}"/>`).join('')}</linearGradient><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26272C"/><stop offset="1" stop-color="#0C0D0F"/></linearGradient></defs><rect width="1024" height="1024" rx="231" fill="url(#${id}b)"/><rect x="4" y="4" width="1016" height="1016" rx="227" fill="none" stroke="#fff" stroke-opacity=".1" stroke-width="8"/>${moon ? `<path d="M${a}A${r} ${r} 0 1 1 ${b}A${f(q)} ${f(q)} 0 ${l > d ? 1 : 0} 0 ${a}Z" fill="url(#${id}g)"/>` : `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id}g)"/>`}</svg>`;
}

// ---- day and night: from sunset to sunrise where he is ----
/** Where he is, as far as the time zone of his device tells it, so nothing has to be asked. Any other place: New York. */
const NY = [40.71, -74.01];
const PLACE: Record<string, number[]> = {
  'America/New_York': NY, 'America/Detroit': [42.33, -83.05], 'America/Toronto': [43.65, -79.38], 'America/Chicago': [41.88, -87.63], 'America/Denver': [39.74, -104.99], 'America/Phoenix': [33.45, -112.07], 'America/Los_Angeles': [34.05, -118.24], 'America/Vancouver': [49.28, -123.12], 'America/Anchorage': [61.22, -149.9], 'Pacific/Honolulu': [21.31, -157.86], 'America/Puerto_Rico': [18.47, -66.11], 'America/Mexico_City': [19.43, -99.13], 'America/Cancun': [21.16, -86.85], 'America/Bogota': [4.71, -74.07], 'America/Lima': [-12.05, -77.04], 'America/Sao_Paulo': [-23.55, -46.63], 'America/Argentina/Buenos_Aires': [-34.6, -58.38],
  'Europe/London': [51.51, -0.13], 'Europe/Dublin': [53.35, -6.26], 'Europe/Lisbon': [38.72, -9.14], 'Europe/Madrid': [40.42, -3.7], 'Europe/Paris': [48.86, 2.35], 'Europe/Brussels': [50.85, 4.35], 'Europe/Amsterdam': [52.37, 4.9], 'Europe/Zurich': [47.38, 8.54], 'Europe/Berlin': [52.52, 13.4], 'Europe/Rome': [41.9, 12.5], 'Europe/Vienna': [48.21, 16.37], 'Europe/Copenhagen': [55.68, 12.57], 'Europe/Stockholm': [59.33, 18.07], 'Europe/Athens': [37.98, 23.73], 'Europe/Istanbul': [41.01, 28.98],
  'Asia/Dubai': [25.2, 55.27], 'Asia/Karachi': [24.86, 67.01], 'Asia/Kolkata': [19.08, 72.88], 'Asia/Calcutta': [19.08, 72.88], 'Asia/Bangkok': [13.76, 100.5], 'Asia/Singapore': [1.35, 103.82], 'Asia/Hong_Kong': [22.32, 114.17], 'Asia/Shanghai': [31.23, 121.47], 'Asia/Taipei': [25.03, 121.57], 'Asia/Seoul': [37.57, 126.98], 'Asia/Tokyo': [35.68, 139.69], 'Australia/Sydney': [-33.87, 151.21], 'Australia/Melbourne': [-37.81, 144.96], 'Pacific/Auckland': [-36.85, 174.76], 'Africa/Johannesburg': [-26.2, 28.05], 'Africa/Nairobi': [-1.29, 36.82], 'Africa/Cairo': [30.04, 31.24],
};
const here = () => PLACE[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? NY;
/** Is it between sunset and sunrise? Good to about a minute (the sunrise equation, with the light bending at the edge of the sky). */
export function isNight(at = Date.now(), [lat, lon] = here()) {
  const D = PI / 180, J = at / 864e5 + 2440587.5 - 2451545, w = 0.0009 - lon / 360, j = round(J - w) + w, M = (357.5291 + 0.98560028 * j) * D, L = M + (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M) + 282.9372) * D;
  const noon = j + 0.0053 * sin(M) - 0.0069 * sin(2 * L), dec = asin(sin(L) * sin(23.4397 * D)), c = (sin(-0.833 * D) - sin(lat * D) * sin(dec)) / (cos(lat * D) * cos(dec));
  return Math.abs(J - noon) * 2 * PI > acos(max(-1, min(1, c)));
}
