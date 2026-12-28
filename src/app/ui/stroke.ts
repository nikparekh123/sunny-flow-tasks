// How a line is drawn on Sunny: Home's story, Performance. It comes out of nothing at the left, carries a soft light under
// it when it is the main one, and only its last part turns green or red. One drawing, so a line looks the same everywhere.
export const NEON = { g: '#00ECA0', r: '#FF3D52' } as const;
export const tint = (h: string, a: number) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`; };
export interface Frame { c: CanvasRenderingContext2D; /** a small canvas kept for the light under a line */ sheet: HTMLCanvasElement; W: number; H: number; /** where lines start and end */ x0: number; x1: number; /** the light goes from here down to there */ top: number; bot: number }

/** The light under a line whose end is at (xe): fading in from the left, out at the end, and down. */
export function under(f: Frame, p: Path2D, xe: number, color: string, al: number) {
  const { W, H, x0, x1, sheet } = f, sw = Math.ceil(W / 3), sh = Math.ceil(H / 3), o = sheet.getContext('2d')!, q = new Path2D(p);
  if (sheet.width !== sw || sheet.height !== sh) { sheet.width = sw; sheet.height = sh; }
  const fade = (a: number, b: number, ca: string, cz: string) => { const g = o.createLinearGradient(a, 0, b, 0); g.addColorStop(0, ca); g.addColorStop(1, cz); o.fillStyle = g; o.fillRect(0, 0, W, H); };
  o.setTransform(sw / W, 0, 0, sh / H, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, W, H); q.lineTo(xe, f.bot); q.lineTo(x0, f.bot); q.closePath();
  const g = o.createLinearGradient(0, f.top, 0, f.bot); g.addColorStop(0, tint(color, al)); g.addColorStop(1, tint(color, 0)); o.fillStyle = g; o.fill(q);
  o.globalCompositeOperation = 'destination-in'; fade(x0, x0 + (x1 - x0) * 0.5, 'rgba(0,0,0,0)', '#000'); fade(xe - 90, xe, '#000', 'rgba(0,0,0,0)'); f.c.drawImage(sheet, 0, 0, W, H);
}
/** The line itself: 6% at the left, 45% after a third, full at the right. `tail` (0 to 1) lights its last 28%. Dots for something to compare with. */
export function stroke(f: Frame, p: Path2D, o: { color: string; al: number; w: number; dots?: boolean; neon?: string; tail?: number }) {
  const { c, x0, x1 } = f, g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, tint(o.color, o.al * 0.06)); g.addColorStop(0.35, tint(o.color, o.al * 0.45)); g.addColorStop(1, tint(o.color, o.al));
  c.strokeStyle = o.dots ? tint(o.color, o.al) : g; c.lineWidth = o.w; c.lineJoin = c.lineCap = 'round'; if (o.dots) c.setLineDash([0.1, 6]); c.stroke(p); c.setLineDash([]);
  if (o.neon && (o.tail ?? 0) > 0.01) { const t = c.createLinearGradient(x0, 0, x1, 0); t.addColorStop(0.72, tint(o.neon, 0)); t.addColorStop(1, tint(o.neon, o.al * o.tail!)); c.strokeStyle = t; c.stroke(p); }
}
/** The dot at a line's end: a faint ring, or a 22 px glow in green or red when it is lit. */
export function dot(c: CanvasRenderingContext2D, x: number, y: number, o: { color: string; al: number; r: number; ring: number; neon?: string; lit?: number }) {
  const lit = o.neon ? o.lit ?? 0 : 0;
  c.fillStyle = tint(o.color, o.al * 0.14); c.beginPath(); c.arc(x, y, o.ring, 0, 7); c.fill();
  if (lit > 0.01) { const h = c.createRadialGradient(x, y, 0, x, y, 22); h.addColorStop(0, tint(o.neon!, 0.38 * lit * o.al)); h.addColorStop(1, tint(o.neon!, 0)); c.fillStyle = h; c.fillRect(x - 22, y - 22, 44, 44); }
  c.globalAlpha = Math.min(1, o.al * 3); c.fillStyle = '#141517'; c.beginPath(); c.arc(x, y, o.r, 0, 7); c.fill(); c.globalAlpha = 1;
  c.fillStyle = tint(o.color, Math.min(1, o.al)); c.beginPath(); c.arc(x, y, o.r, 0, 7); c.fill();
  if (lit > 0.01) { c.fillStyle = tint(o.neon!, lit * o.al); c.beginPath(); c.arc(x, y, o.r + 0.5, 0, 7); c.fill(); }
}
