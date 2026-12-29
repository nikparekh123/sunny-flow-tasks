// The web pages inside Sunny for Mac (`npm run mac:web`). It packs the web's own pages, without its top bar and without its server code, into
// mac/WebBuild. The web's files stay as they are: what the Mac wants differently is listed here, each point found exactly as often as it says,
// so a change on the web that touches one of them stops this build instead of quietly drawing it wrong.
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'path';

const at = (p: string) => path.resolve(__dirname, p), APP = at('src/app') + '/';
/** The six text sizes: 28, 20, 17, 15, 13 and 12 (sunny-mac/02-BUILD). */
export const six = (n: number): [number, number] => (n >= 36 ? [28, 36] : n >= 22 ? [20, 26] : n >= 17.5 ? [17, 24] : n >= 15 ? (n >= 16.5 ? [17, 24] : [15, 21]) : n >= 12.6 ? [13, 18] : [12, 16]);
/** Rules in the pages' own CSS. Sizes on an element itself are turned in src/mac/jsx/look.ts. */
const css = (s: string) => s.replace(/scrollbar-width:none;?/g, '').replace(/,?[.\w -]+::-webkit-scrollbar\{display:none\}/g, '').replace(/(?<=[\w\])>*~+-])\{[^{}`'"=<$]*\}/g, (b) => (!b.includes('font-size:') ? b : b
  .replace(/font-size:([\d.]+)px;line-height:([\d.]+)px/g, (_, n) => { const [a, l] = six(+n); return `font-size:${a}px;line-height:${l}px${+n >= 36 ? ';font-weight:500' : ''}`; }).replace(/font-size:([\d.]+)px(?!;line-height)/g, (_, n) => `font-size:${six(+n)[0]}px`)).replace(/font-weight:700/g, 'font-weight:600'));

type Swap = [from: string | RegExp, to: string, times?: number];
const WIDE: Swap = ['maxWidth: 1440, ', ''];
const SWAPS: Record<string, Swap[]> = {
  'home/Blend.tsx': [WIDE],
  'performance/Performance.tsx': [
    [WIDE[0], ''], ["padding: '78px 48px 60px'", "padding: 'calc(var(--first) + 3px) var(--side) var(--part)'"], ["height: 'clamp(380px, calc(100vh - 470px), 620px)'", "height: 'var(--chart)'"],
    ["touchAction: 'pan-y' }} />", "touchAction: 'pan-y' }} /><MacSpan feed={feed} box={box} />"], ["import { mountPerf", "import MacSpan from '@/mac/Span';\nimport { mountPerf"],
    // the sentence has one size and may take a second line: it is never made smaller to fit
    [/e\.style\.fontSize = `[^`]*`/, 'void w'],
  ],
  'performance/PerfChart.ts': [['c.font = `500 14px ${F}`', 'c.font = `500 13px ${F}`', 3]],
  'research/Research.tsx': [[WIDE[0], ''], ["padding: '78px 48px 112px'", "padding: 'calc(var(--first) + 3px) var(--side) var(--part)'"], ['className="rs-tile"', 'data-t={t.t} className="rs-tile"'], ['{(big || tall) && <span style', '{(big || tall) && <span className="rs-ft" style'], ['<div role="group" aria-label="Show" style', '<div role="group" aria-label="Show" className="mac-flt" style'], ['background: on ? INK : TINT, color: on ? CARD : INK', "background: on ? 'rgba(255,255,255,.11)' : 'transparent', color: on ? '#fff' : MU"]],
  'research/Company.tsx': [[WIDE[0], ''], ["padding: '78px 48px 184px'", "padding: 'calc(var(--first) - 9px) var(--side) var(--part)'"], ["height: 'clamp(360px,calc(100vh - 320px),820px)'", "height: 'clamp(340px,calc(100vh - 312px),760px)'"]],
  'research/banner.ts': [['B0 = 60, B1 = 44, TOP = 134', 'B0 = 28, B1 = 28, TOP = 104'], ['height:68px;line-height:68px;', 'height:40px;line-height:40px;'], ['height:42px;margin-left:4px', 'height:26px;margin-left:4px'], ['height:24px;line-height:24px;font-size:17px', 'height:22px;line-height:22px;font-size:15px'], ['400 14px', '400 13px', 3], ["'-.025em' : '-.035em'", "'-.02em' : '-.02em'"]],
  'sundial/CoverDraw.ts': [['H += `<span style="position:absolute;left:${y.toFixed(1)}%;top:7px;', 'H += `<span data-stp="${x.n}|${x.p}|${x.q}|${x.k}" style="position:absolute;left:${y.toFixed(1)}%;top:7px;'], ['<span aria-hidden="true" style="position:relative;display:block;height:24px">', '<span aria-hidden="true" data-trk style="position:relative;display:block;height:24px">'], ["background:${on ? INK : 'transparent'};color:${on ? '#161616' : I2}", "background:${on ? 'rgba(255,255,255,.11)' : 'transparent'};color:${on ? '#fff' : I2}"], ['border-radius:999px;background:#25262A">${TIMES', 'border-radius:999px;background:rgba(255,255,255,.04)">${TIMES']],
  // every dot of a timeline says which step it is: its number, price, shares and strike (src/mac/dots.ts)
  'sundial/StepsDraw.ts': [['H += `<span style="position:absolute;left:${y.toFixed(2)}%;top:${LY - 12}px;', 'H += `<span data-stp="${x.n}|${x.p}|${x.q}|${x.k}" style="position:absolute;left:${y.toFixed(2)}%;top:${LY - 12}px;'], ['return `<div style="display:grid;grid-template-columns:44px repeat(4', 'return `<div data-stp="${x.n}|${x.p}|${x.q}|${x.k}" style="display:grid;grid-template-columns:44px repeat(4']],
  'sundial/Forecast.tsx': [["maxWidth: 1440, margin: '0 auto', padding: '4px 48px 72px'", "padding: 'calc(var(--top) + 4px) var(--side) var(--part)'"]],
  'sundial/Coverage.tsx': [["maxWidth: 1440, margin: '0 auto', padding: '24px 48px 80px'", "padding: 'var(--top) var(--side) var(--part)'"], ['- 110, behavior', '- 60, behavior'],
    ["const h = useMemo(() => board(A, st, known)", "useEffect(() => { const f = (e: Event) => { const t = (e as CustomEvent).detail, o = now.current.find((x) => x.t === t); if (o) { go.current = keyOf(o); setSt((x) => ({ ...x, f: 'all', open: keyOf(o), cov: x.cov || !!o.state && !o.miss })); } }; window.addEventListener('mac-cover', f); return () => window.removeEventListener('mac-cover', f); }, []);\n  const h = useMemo(() => board(A, st, known)"]],
  'sundial/Planner.tsx': [["height: 'min(732px,calc(100vh - 88px))'", "height: 'min(732px,calc(100vh - 56px))'"], ["position: 'sticky', top: 64,", "position: 'sticky', top: 30, marginBottom: 'calc(26px - var(--part))',"],   // at the very end of a scroll the list still stands under the tabs
    // the thin line of the score stands under the tabs. What scrolls away does not look out between the two
    ["background: C.page, borderBottom: `1px solid ${HAIR}`, whiteSpace: 'nowrap'", "background: C.page, boxShadow: `0 -48px 0 ${C.page}`, borderBottom: `1px solid ${HAIR}`, whiteSpace: 'nowrap'"],
    // while nothing is picked the right side is Allocation, and the score stands in it (package of 29 December, part 7)
    ['{!n && now ? <PanelAllocation small data={now} /> : <>', '{!n && now ? <Allocation /> : <>'],
    ["import { price, strike, usd }", "import Allocation from '@/mac/Allocation';\nimport { price, strike, usd }"]],
  // a tab of its own: no way back, no title and nothing about the web's cards. The columns are in mac.css, and what he sets is told to the window
  'sundial/MyViews.tsx': [["from './ViewsStore';", "from '@/mac/views';"], ['else if (el && sc) sc', 'else if (h0 && el && sc) sc'], ['The cards follow.', 'The cards in Today follow.'],
    [/<button type="button" onClick=\{v\.back\}[\s\S]*?<\/h2>/, ''], [/<span style=\{\{[^}]*\}\}>Cards open with[\s\S]*?<\/span><\/span>/, ''],
    ['<div ref={v.setRef} style={{', '<div ref={v.setRef} style={{ padding: "var(--top) var(--side) var(--part)",'], ['fontSize: "14px", lineHeight: "36px"', 'fontSize: "15px", lineHeight: "36px"', 2], ['gridTemplateColumns: v.gt', 'gridTemplateColumns: "var(--views)"', 2], ['gap: "20px", alignItems: "center", height', 'gap: "var(--viewgap)", alignItems: "center", height', 2],
    ['<span style={{ whiteSpace: "nowrap" }}>Analysts, average</span>', '<span className="mv-an" style={{ whiteSpace: "nowrap" }}>Analysts, average</span>'], ["<span aria-label={`Analysts' average", "<span className=\"mv-an\" aria-label={`Analysts' average"]],
  // the check's clock is the app's: the button beside the tabs and the card here always show the same step
  'sundial/FcCheck.tsx': [["const tell = () => S.subs.forEach((f) => f());", "const tell = () => S.subs.forEach((f) => f());\nconst M = { id: '', k: -1 }; window.addEventListener('mac-check', (e) => { const [id, k] = (e as CustomEvent<[string, number]>).detail; M.id = id; M.k = k; if (S.c?.id === id && S.k !== k) { S.k = k; tell(); } });"],
    ["if (k >= A.rest || !S.subs.size) return;", "if (k < A.ans || k >= A.rest || !S.subs.size || (M.id === c.id && M.k === k)) return;"],
    ["S.k = !less() && r.some((x) => !old.includes(x)) ? 0 : at(c).rest;", "void k; void r; void old; void less; S.k = M.id === c.id ? M.k : at(c).rest;"]],
};
function mac(): Plugin {
  const done = new Set<string>();
  return {
    name: 'sunny-mac', enforce: 'pre',
    resolveId(id, from) {
      if (!from) return null; const to = id.startsWith('@/') ? at(`src/${id.slice(2)}`) : id.startsWith('.') ? path.resolve(path.dirname(from.split('?')[0]), id) : id;   // the alias may have been turned into a path already
      if (to === at('src/integrations/supabase/client')) return at('src/mac/client.ts');
      if (to === APP + 'lib/data') return at('src/mac/data.ts');
      if (to === APP + 'Shell') return at('src/mac/moment.ts');
      return null;
    },
    transform(code, id) {
      const f = id.split('?')[0]; if (/\/src\/(integrations\/supabase\/client\.ts|app\/lib\/data\.ts|app\/Shell\.tsx)$/.test(f)) this.error(`Mac: ${f} is the web's own and must not be packed.`); if (!f.startsWith(APP)) return null; const k = f.slice(APP.length); let s = code; done.add(k);
      for (const [from, to, n = 1] of SWAPS[k] ?? []) { const p = typeof from === 'string' ? s.split(from) : s.split(new RegExp(from.source, 'g')); if (p.length - 1 !== n) this.error(`Mac: "${from}" stands ${p.length - 1} times in src/app/${k}, not ${n}. Look at what changed on the web, then at vite.mac.config.ts.`); s = p.join(to); }
      s = css(s); return s === code ? null : { code: s, map: null };
    },
    buildEnd(e) { if (e) return; const left = Object.keys(SWAPS).filter((k) => !done.has(k)); if (left.length) this.error(`Mac: not found any more: ${left.join(', ')}`); },
  };
}
export default defineConfig({
  base: '/', publicDir: false, plugins: [mac(), react({ jsxImportSource: '@/mac/jsx' })], resolve: { alias: { '@': at('src') }, dedupe: ['react', 'react-dom'] },
  build: { outDir: 'mac/WebBuild', emptyOutDir: true, target: 'safari18', assetsInlineLimit: 0, rollupOptions: { input: at('mac.html'), output: { manualChunks: { react: ['react', 'react-dom', 'react-router-dom'], supabase: ['@supabase/supabase-js'] } } } },
});
