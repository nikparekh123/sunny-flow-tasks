// The Mac's six text sizes, set where an element is made. The website writes its sizes on the elements themselves, so this turns each one into
// the nearest of the six before the page ever sees it. It used to be a list of rules in mac.css that looked into every element's style: Safari's
// engine went through all of them at each change of a page, and a press on Planner took a third of a second. Now there is nothing to look up.
type Css = Record<string, unknown>;
const INSVG = new Set(['text', 'tspan', 'g', 'path', 'circle', 'rect', 'line', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'pattern', 'use', 'polyline', 'polygon', 'ellipse', 'filter']), BOLD = new Set(['b', 'strong', 'h1', 'h2', 'h3']);
/** Size, line and, where the size asks for it, the weight. A size that is one of the six already keeps its own line. */
const turn = (n: number): [number, number, number?] | null => (n >= 36 ? [28, 36, 500] : n >= 22 ? [20, 26, 600] : n >= 17.5 ? [17, 24] : n === 16 ? [15, 21] : n > 13 && n < 15 ? [13, 18] : n < 12 ? [12, 16] : null);
const tight = (v: unknown) => typeof v === 'string' && /^-0?\.0/.test(v), size = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && /^[\d.]+px$/.test(v) ? parseFloat(v) : null);

/** No white buttons on the Mac: the picked one is a soft gray with light words (11% white, the same as C.soft in Theme.swift on a dark ground). And no list hides the scrollers of macOS. */
const LIGHT = /^(#E4E5E8|#F2F3F5|#FFF|#FFFFFF|rgb\(228, ?229, ?232\))$/i, SOFT = 'rgba(255,255,255,.11)';
/** An element of a page on its way to the screen. */
export function look(tag: string, p: Record<string, unknown>): Record<string, unknown> {
  // no little words under the mouse: the only pop-up of the Mac is on a dot of a timeline (dots.ts). A screen reader still hears them
  if (p.title != null && tag !== 'iframe') { const { title, ...rest } = p; p = tag === 'button' && !rest['aria-label'] ? { ...rest, 'aria-label': title } : rest; }
  const s = p.style as Css | undefined, h = p.dangerouslySetInnerHTML as { __html: string } | undefined; if (!s && !h) return p;
  const o = { ...p }; if (h) o.dangerouslySetInnerHTML = { __html: html(h.__html) }; if (!s) return o;
  const n = INSVG.has(tag) ? null : size(s.fontSize), t = n == null ? null : turn(n), c: Css = { ...s };
  if ((tag === 'button' || p.role === 'button') && LIGHT.test(String(s.background ?? s.backgroundColor)) && s.color) { c.background = SOFT; delete c.backgroundColor; c.color = '#fff'; }
  if (s.scrollbarWidth) delete c.scrollbarWidth;
  if (tight(s.letterSpacing)) c.letterSpacing = n != null && n >= 85 ? '-.02em' : '-.015em';
  if (+(s.fontWeight as number) === 700) c.fontWeight = 600;
  if (t) { c.fontSize = t[0]; c.lineHeight = `${t[1]}px`; if (t[2]) c.fontWeight = t[2]; }
  if (BOLD.has(tag) && t?.[2] === 500) o['data-w5'] = '';
  // the short title over a small card takes a second line in the small window (mac.css)
  if (tag === 'span' && s.gap === 6 && s.fontSize === 13 && s.fontWeight === 600 && s.whiteSpace === 'nowrap') o.className = `${(p.className as string) ?? ''} mw-two`.trim();
  o.style = c; return o;
}
/** The same for a part that comes as ready text. What is drawn in a picture keeps its size. */
export function html(x: string): string {
  return x.replace(/ title="[^"]*"/g, '').split(/(<svg[\s\S]*?<\/svg>)/).map((part, i) => (i % 2 ? part : part.replace(/style="([^"]*)"/g, (all, s: string) => {
    if (!/font-size|letter-spacing|font-weight:700/.test(s)) return all;
    const n = parseFloat(/font-size:\s*([\d.]+)px/.exec(s)?.[1] ?? ''), t = Number.isNaN(n) ? null : turn(n); let r = s.replace(/letter-spacing:\s*-0?\.0[^;"]*/g, 'letter-spacing:-.015em').replace(/font-weight:\s*700/g, 'font-weight:600');
    if (t) { r = r.replace(/font-size:[^;"]*;?|line-height:[^;"]*;?/g, ''); if (t[2]) r = r.replace(/font-weight:[^;"]*;?/g, ''); r = `${r}${r && !r.endsWith(';') ? ';' : ''}font-size:${t[0]}px;line-height:${t[1]}px${t[2] ? `;font-weight:${t[2]}` : ''}`; }
    return `style="${r}"`;
  }))).join('');
}
