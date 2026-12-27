// Sunny's logo: the sun rises and its rays come out, once, when the site opens.
import { less } from '../lib/motion';
const RAYS = [[2, 50, 33, 50, 25], [1, 35.5, 36.89, 31.5, 29.96], [3, 64.5, 36.89, 68.5, 29.96], [0, 24.89, 47.5, 17.96, 43.5], [4, 75.11, 47.5, 82.04, 43.5]];
export function Sun({ still = false }: { still?: boolean }) {
  const A = (v: string) => (still || less() ? 'none' : v);
  return (
    <svg aria-hidden="true" width={40} height={22} viewBox="14 22 72 40" style={{ flex: 'none', display: 'block' }}>
      <defs><clipPath id="sunTop"><rect x={0} y={0} width={100} height={62} /></clipPath></defs>
      <g clipPath="url(#sunTop)"><path d="M28,62 A22,22 0 0 1 72,62 Z" fill="currentColor" style={{ animation: A('s138rise 1.1s cubic-bezier(.22,1,.36,1) both') }} /></g>
      <g style={{ stroke: 'currentColor', strokeWidth: 4.5, strokeLinecap: 'round' }}>
        {RAYS.map(([o, x1, y1, x2, y2]) => <line key={o} x1={x1} y1={y1} x2={x2} y2={y2} style={{ strokeDasharray: 8.5, animation: A(`s138ray .45s cubic-bezier(.22,1,.36,1) ${0.7 + [2, 1, 0, 1, 2][o] * 0.09}s both`) }} />)}
      </g>
    </svg>
  );
}
