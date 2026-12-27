// The soft glow at the top of every page (the design's HomeWords.room), worked out point by point so dark tones never step.
import { useEffect, useRef } from 'react';
const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x), mix = (a: number, z: number, t: number) => a + (z - a) * t;
export function room(W: number, H: number, end: string): HTMLCanvasElement {
  const o = document.createElement('canvas'); o.width = W; o.height = H;
  const g = o.getContext('2d')!, I = g.createImageData(W, H), p = I.data, cx = W / 2, fl = H * 0.72, En = [1, 3, 5].map((i) => parseInt(end.slice(i, i + 2), 16));
  const ST = [[0, 16, 17, 19], [0.36, 20, 21, 23], [0.7, 25, 26, 29], [0.86, 18, 19, 21], [1, ...En]];
  let k = 0, sd = 7;
  for (let y = 0; y < H; y++) {
    const t = y / (H - 1); let a = 0; while (a < 3 && t > ST[a + 1][0]) a++;
    const A = ST[a], Z = ST[a + 1]; let f = cl((t - A[0]) / (Z[0] - A[0])); f = f * f * (3 - 2 * f); const fade = cl((H - y) / 90);
    for (let x = 0; x < W; x++) {
      const d1 = Math.hypot((x - cx) / 640, (y - fl + 80) / 190), d2 = Math.hypot((x - cx) / 460, (y - fl - 4) / 40);
      const lt = ((d1 < 1 ? 0.075 * Math.cos((d1 * Math.PI) / 2) ** 2 : 0) + (d2 < 1 ? 0.07 * Math.cos((d2 * Math.PI) / 2) ** 2 : 0)) * fade;
      for (let c = 0; c < 3; c++) { sd = (sd * 16807) % 2147483647; p[k++] = mix(mix(A[c + 1], Z[c + 1], f), [116, 118, 125][c], lt) + sd / 2147483647 - 0.5; }
      p[k++] = 255;
    }
  }
  g.putImageData(I, 0, 0);
  return o;
}
export function Room() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let w0 = 0, t = 0;
    const draw = () => { const c = ref.current, w = Math.round(c?.parentElement?.clientWidth ?? 0); if (!c || !w || Math.abs(w - w0) < 2) return; w0 = w; c.width = w; c.height = 560; c.getContext('2d')!.drawImage(room(w, 560, '#101113'), 0, 0); };
    draw();
    const on = () => { clearTimeout(t); t = window.setTimeout(draw, 120); };
    window.addEventListener('resize', on);
    return () => { window.removeEventListener('resize', on); clearTimeout(t); };
  }, []);
  return <div aria-hidden="true" style={{ position: 'absolute', zIndex: -1, top: 0, left: 0, right: 0, height: 560, overflow: 'hidden', pointerEvents: 'none' }}><canvas ref={ref} style={{ display: 'block', width: '100%', height: 560 }} /></div>;
}
