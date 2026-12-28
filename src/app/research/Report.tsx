// The parts a report fills: the last report, the business, its health, the price, for and against, news. A part without
// its numbers is left out, and the others fill the row.
import { useState } from 'react';
import { Mark } from './Mark';
import { G, INK, MU, Q, R, along, spark, type Rep } from './parts';

const line = { position: 'absolute', height: 2, borderRadius: 1 } as const, bar = { display: 'flex', alignItems: 'flex-end', gap: 3, height: 56 } as const;
const cols = (n: number) => ({ display: 'grid', gridTemplateColumns: `repeat(${n},minmax(0,1fr))`, gap: 12 });
const NAME = { pe: 'Earnings', ps: 'Sales', pfcf: 'Cash' } as const, KEYS = ['pe', 'ps', 'pfcf'] as const;
/** A share price: cents only when it is small, so $9.43 is not shown as $9. */
const usd = (v: number) => (v < 20 ? v.toFixed(2).replace(/\.00$/, '') : Math.round(v).toLocaleString('en-US'));
const dl = (v: number) => `$${v < 10 ? v.toFixed(1) : Math.round(v)}`;

export function ReportParts({ r, cash, px, put, many, id }: { r: Rep; cash: [number, number] | null; px: number; put: number | null; many: boolean; id: string }) {
  const biz = r.biz.length + (r.dollar ? 1 : 0) + (r.mix ? 1 : 0), keys = KEYS.filter((k) => r.ratio?.[k]);
  return (
    <>
      {r.last.length > 0 && <section aria-label="Last report" className="co-s">
        <Head t="Last report" s={`${r.lastS ? `${r.lastS}, for the quarter` : `from ${r.atS}`}${r.old ? `. The file is from ${r.atS}, ${r.old} days old` : ''}`} />
        <div style={cols(r.last.length)}>{r.last.map((q) => <Last key={q.l} q={q} />)}</div>
      </section>}
      {biz > 0 && <section aria-label="The business" className="co-s">
        <h2 className="co-h">The business</h2>
        <div style={cols(biz)}>
          {r.biz.map((b) => { const s = spark(b.y.map((v) => v[1])), g = `co${id}${b.l}`; return (
            <div className="co-c" key={b.l}>
              <span className="co-l">{b.l}</span><span className="co-n">{b.v}</span>
              <span role="img" aria-label={`${b.l} by year: ${b.y.map((v) => `${v[0]} ${(v[1] / 1e9).toFixed(1)} billion dollars`).join(', ')}`} style={{ position: 'relative', display: 'block', height: 56, marginRight: 5 }}>
                <svg viewBox="0 0 240 56" preserveAspectRatio="none" aria-hidden="true" style={{ display: 'block', width: '100%', height: 56, overflow: 'visible' }}>
                  <defs><linearGradient id={g} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="240" y2="0"><stop offset="0" style={{ stopColor: INK, stopOpacity: 0.15 }} /><stop offset="1" style={{ stopColor: INK }} /></linearGradient></defs>
                  <path d={s.d} style={{ fill: 'none', stroke: `url(#${g})`, strokeWidth: 2, strokeLinejoin: 'round', strokeLinecap: 'round' }} vectorEffect="non-scaling-stroke" />
                </svg>
                <span aria-hidden="true" style={{ position: 'absolute', left: '100%', top: s.y, width: 7, height: 7, margin: '-3.5px 0 0 -3.5px', borderRadius: '50%', background: INK }} />
              </span>
              <span className="co-m">{b.s}</span>
            </div>); })}
          {r.dollar && <div className="co-c">
            <span className="co-l">Each $1 of sales</span><span className="co-n">{Math.abs(r.dollar.kept)}¢ {r.dollar.kept < 0 ? 'lost' : 'kept'}</span>
            <div role="img" aria-label={`Of each dollar ${r.dollar.p[0]} cents makes the product, ${r.dollar.p[1]} cents runs the company, ${r.dollar.p[2]} cents is tax and other, ${Math.abs(r.dollar.kept)} cents is ${r.dollar.kept < 0 ? 'lost' : 'kept'}`} style={bar}>{[...r.dollar.p, r.dollar.kept].map((f, i) => <span key={i} style={{ flex: Math.max(0, f), height: 14, borderRadius: 4, background: i === 3 ? G : Q }} />)}</div>
            <span className="co-m">{r.dollar.p[0]}¢ to make it, {r.dollar.p[1]}¢ to run it</span>
          </div>}
          {r.mix && <div className="co-c">
            <span className="co-l">Where sales come from</span><span className="co-n" style={{ overflow: 'hidden', textOverflow: 'ellipsis', ...(r.mix[0].l.length > 7 ? { fontSize: 28 } : null) }}>{r.mix[0].v}% {r.mix[0].l}</span>
            <div role="img" aria-label={`Of its sales ${r.mix.map((x) => `${x.v}% is ${x.l}`).join(', ')}`} style={bar}>{r.mix.map((x, i) => <span key={x.l} style={{ flex: x.v, height: 14, borderRadius: 4, background: ['#AEB1B8', '#5C5E65', Q, '#35373C'][i] }} />)}</div>
            <span className="co-m">{r.mix.slice(1).map((x) => `${x.v}% ${x.l}`).join(', ')}</span>
          </div>}
        </div>
      </section>}
      {r.score && <section aria-label="Financial health" className="co-s">
        <Head t="Financial health" s="out of 10, against its sector" />
        <div style={{ display: 'grid', borderRadius: 28, background: '#1A1B1E', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', padding: '22px 0' }}>
          {r.score.map((h, i) => { const x = `${h.v * 10}%`; return (
            <span key={h.l} style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0, padding: '0 24px 0 23px', borderLeft: `1px solid ${i ? 'rgba(255,255,255,.07)' : 'transparent'}` }}>
              <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}><span className="co-l">{h.l}</span><span style={{ fontSize: 24, lineHeight: '28px', fontWeight: 700, letterSpacing: '-.025em' }}>{h.v.toFixed(1)}</span></span>
              <span aria-hidden="true" style={{ position: 'relative', display: 'block', height: 10, marginRight: 5 }}>
                <span style={{ ...line, left: 0, right: -5, top: 4, background: 'rgba(255,255,255,.1)' }} /><span style={{ ...line, left: 0, width: x, top: 4, background: 'linear-gradient(90deg,rgba(228,229,232,.15),#E4E5E8)' }} />
                <span style={{ position: 'absolute', left: x, top: 1, width: 8, height: 8, marginLeft: -4, borderRadius: '50%', background: INK }} />
              </span>
            </span>); })}
        </div>
      </section>}
      <section aria-label="The price" className="co-s">
        <h2 className="co-h">The price</h2>
        <div style={cols((keys.length ? 2 : 0) + (cash || r.fair ? 1 : 0) + (r.analysts ? 1 : 0) || 1)}>
          {keys.length > 0 && <Ratio r={r} keys={keys} />}
          {cash ? <Range lo={cash[0]} hi={cash[1]} px={px} rep={r.fair} /> : r.fair != null && <Worth fair={r.fair} high={r.high} px={px} put={put} many={many} />}
          {r.analysts && (() => { const a = r.analysts, n = a.buy + a.hold + a.sell; return (
            <div className="co-c">
              <span className="co-l">Analysts</span><span className="co-n">{Math.round((a.buy / n) * 100)}% buy</span>
              <div role="img" aria-label={`${a.buy} of ${n} say buy, ${a.hold} say hold, ${a.sell} say sell`} style={bar}>{([[a.buy, G], [a.hold, Q], [a.sell, R]] as const).map(([f, c]) => (f ? <span key={c} style={{ flex: f, height: 14, borderRadius: 4, background: c }} /> : null))}</div>
              {a.up != null && a.cut != null && <span className="co-m">{a.up} raised, {a.cut} cut</span>}
            </div>); })()}
        </div>
      </section>
      {(r.pro.length > 0 || r.con.length > 0) && <section aria-label="For and against" className="co-s">
        <h2 className="co-h">For and against</h2>
        <div style={cols(r.pro.length && r.con.length ? 2 : 1)}>
          {([['For', G, r.pro], ['Against', R, r.con]] as const).map(([t, c, L]) => (L.length ? (
            <div className="co-c" key={t} style={{ gap: 4 }}>
              <span className="co-l" style={{ paddingBottom: 4 }}>{t}</span>
              <div className="co-rows">{L.map((x) => <span className="co-r" key={x}><span aria-hidden="true" style={{ flex: 'none', width: 7, height: 7, borderRadius: '50%', background: c }} />{x}</span>)}</div>
            </div>) : null))}
        </div>
      </section>}
      {r.news.length > 0 && <section aria-label="News" className="co-s">
        <h2 className="co-h">News</h2>
        <div className="co-c co-rows" style={{ gap: 0, paddingTop: 8, paddingBottom: 8 }}>
          {r.news.map((n) => (
            <span className="co-r" key={n.d + n.h}>
              <span style={{ flex: 'none', width: 54, fontSize: 13, lineHeight: '20px', color: MU }}>{n.d}</span><span style={{ flex: 1, minWidth: 0 }}>{n.h}</span>
              <span role="img" aria-label={n.c === 2 ? 'coming' : n.c > 0 ? 'good' : n.c < 0 ? 'bad' : 'neither'} style={{ flex: 'none', alignSelf: 'center', width: 7, height: 7, borderRadius: '50%', background: n.c === 1 ? G : n.c === -1 ? R : Q }} />
            </span>))}
        </div>
      </section>}
    </>
  );
}
function Head({ t, s }: { t: string; s: string }) {
  return <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}><h2 className="co-h">{t}</h2><span style={{ fontSize: 15, lineHeight: '20px', color: MU }}>{s}</span></div>;
}
/** The tick is what was expected, or what it was before. The dot is what came in. A longer line is a bigger change. */
function Last({ q }: { q: Rep['last'][number] }) {
  const len = 8 + 9 * Math.log(1 + Math.abs(q.x)), up = q.x >= 0, t = up ? 28 : 72, x = up ? Math.min(98, t + len) : Math.max(2, t - len), c = q.good ? G : R;
  return (
    <div className="co-c" style={{ padding: '18px 20px', borderRadius: 22, gap: 14 }}>
      <span className="co-m">{q.l}</span>
      <span role="img" aria-label={`${q.l} ${q.v}, ${q.s}`} style={{ position: 'relative', display: 'block', height: 12 }}>
        <span style={{ ...line, left: 0, right: 0, top: 5, background: 'rgba(255,255,255,.1)' }} /><span style={{ position: 'absolute', left: `${Math.min(t, x)}%`, width: `${Math.abs(x - t)}%`, top: 5, height: 2, background: c }} />
        <span style={{ position: 'absolute', left: `${t}%`, top: 1, width: 2, height: 10, marginLeft: -1, borderRadius: 1, background: MU }} /><span style={{ position: 'absolute', left: `${x}%`, top: 2, width: 8, height: 8, marginLeft: -4, borderRadius: '50%', background: c }} />
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 24, lineHeight: '28px', fontWeight: 700, letterSpacing: '-.025em' }}>{q.v}</span><span className="co-m">{q.s}</span></span>
    </div>
  );
}
/** What $1 of earnings, sales or cash costs over five years: solid until this year, dotted for the forecast. */
function Ratio({ r, keys }: { r: Rep; keys: ('pe' | 'ps' | 'pfcf')[] }) {
  const [k, setK] = useState(keys[0]), key = keys.includes(k) ? k : keys[0], D = r.ratio![key]!, years = [...new Set(keys.flatMap((x) => r.ratio![x]!.map((y) => y[0])))].sort().slice(-5), n = years.length - 1, mx = Math.max(...D.map((v) => v[1]));
  const pt = D.map((v) => [(years.indexOf(v[0]) / n) * 400, 92 - (v[1] / mx) * 64]), now = Math.max(0, D.findIndex((v) => v[0] === r.now)) || D.length - 1;
  const cv = (a: number, b: number) => { let d = `M${pt[a].map((v) => v.toFixed(1)).join(' ')}`; for (let i = a; i < b; i++) { const h = (pt[i + 1][0] - pt[i][0]) / 2; d += `C${[pt[i][0] + h, pt[i][1], pt[i + 1][0] - h, pt[i + 1][1], pt[i + 1][0], pt[i + 1][1]].map((v) => v.toFixed(1)).join(' ')}`; } return d; };
  const p = { fill: 'none', strokeWidth: 2, strokeLinecap: 'round' } as const, gone = years.findIndex((y) => y > (D[D.length - 1]?.[0] ?? ''));
  return (
    <div className="co-c co-2">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, height: 20 }}>
        <span className="co-l">Price for $1 of {NAME[key].toLowerCase()}</span>
        <span role="group" aria-label="Compare the price with" style={{ display: 'flex', gap: 2, marginRight: -10 }}>
          {keys.map((x) => <button key={x} type="button" aria-pressed={x === key} onClick={() => setK(x)} style={{ padding: '6px 11px', borderRadius: 999, fontSize: 13, lineHeight: '18px', fontWeight: 500, background: x === key ? '#25262A' : 'transparent', color: x === key ? INK : MU }}>{NAME[x]}</button>)}
        </span>
      </div>
      <div role="img" aria-label={`Price for a dollar of ${NAME[key].toLowerCase()}: ${D.map((v) => `${dl(v[1])} in ${v[0]}`).join(', ')}`} style={{ position: 'relative', height: 130, margin: '8px 18px 0' }}>
        <svg viewBox="0 0 400 130" preserveAspectRatio="none" aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: 130, overflow: 'visible' }}>
          <path d={cv(0, now)} style={{ ...p, stroke: '#AEB1B8', strokeLinejoin: 'round' }} vectorEffect="non-scaling-stroke" />
          {now < pt.length - 1 && <path d={cv(now, pt.length - 1)} style={{ ...p, stroke: MU, strokeDasharray: '.1 6' }} vectorEffect="non-scaling-stroke" />}
        </svg>
        {years.map((y, i) => { const j = D.findIndex((v) => v[0] === y), on = j >= 0, x = `${(i / n) * 100}%`; return (
          <span key={y}>
            {on && <span style={{ position: 'absolute', left: x, top: pt[j][1], width: 8, height: 8, margin: '-4px 0 0 -4px', borderRadius: '50%', background: j === now ? INK : MU }} />}
            <span style={{ position: 'absolute', left: x, top: on ? pt[j][1] - 28 : 72, transform: 'translateX(-50%)', fontSize: 15, lineHeight: '20px', fontWeight: 600, whiteSpace: 'nowrap', color: j === now ? INK : on ? '#AEB1B8' : MU }}>{on ? dl(D[j][1]) : i === gone ? 'No forecast' : ''}</span>
            <span className="co-m" style={{ position: 'absolute', left: x, bottom: 0, transform: 'translateX(-50%)' }}>{y}</span>
          </span>); })}
      </div>
    </div>
  );
}
/** Its fair value from the cash it makes: the stretch from low to high in green, now and the report's number as dots. */
function Range({ lo, hi, px, rep }: { lo: number; hi: number; px: number; rep: number | null }) {
  const D = ([['Low', lo, G], ['High', hi, G], ['Now', px, INK], rep != null && ['The report', rep, MU]].filter(Boolean) as [string, number, string][]).sort((a, b) => a[1] - b[1]), L = along(D, (p, q) => (p === 'The report' || q === 'The report' ? 37 : 30), 27), a = L.find((x) => x.l === 'Low')!.at, z = L.find((x) => x.l === 'High')!.at;
  return (
    <div className="co-c">
      <span className="co-l">Worth, from its cash</span><span className="co-n co-rg">${usd(lo)} to ${usd(hi)}</span>
      <div role="img" aria-label={D.map((q) => `${q[0]} $${Math.round(q[1])}`).join(', ')} style={{ position: 'relative', height: 66, margin: '10px 6px 0' }}>
        <span style={{ ...line, left: 0, right: 0, top: 6, background: 'rgba(255,255,255,.12)' }} /><span style={{ position: 'absolute', left: `${a}%`, width: `${z - a}%`, top: 6, height: 2, background: G }} />
        {L.map((r) => <Mark key={r.l} r={r} whole />)}
      </div>
    </div>
  );
}
/** The report's own fair value: from his put to the highest target, with now and the report as dots. */
function Worth({ fair, high, px, put, many }: { fair: number; high: number | null; px: number; put: number | null; many: boolean }) {
  const D = ([put != null && [many ? 'Your puts' : 'Your put', put, MU], ['Now', px, INK], ['The report', fair, G], high != null && ['Highest', high, MU]].filter(Boolean) as [string, number, string][]).sort((a, b) => a[1] - b[1]), L = along(D, (p, q) => (p === 'The report' || q === 'The report' ? 37 : 30), 27), a = L.find((x) => x.l === 'Now')!.at, z = L.find((x) => x.l === 'The report')!.at;
  return (
    <div className="co-c">
      <span className="co-l">The report says</span><span className="co-n">${usd(fair)}</span>
      <div role="img" aria-label={D.map((q) => `${q[0]} $${Math.round(q[1])}`).join(', ')} style={{ position: 'relative', height: 66, margin: '10px 6px 0' }}>
        <span style={{ ...line, left: 0, right: 0, top: 6, background: 'rgba(255,255,255,.12)' }} /><span style={{ position: 'absolute', left: `${Math.min(a, z)}%`, width: `${Math.abs(z - a)}%`, top: 6, height: 2, background: fair >= px ? G : R }} />
        {L.map((r) => <Mark key={r.l} r={r} whole />)}
      </div>
    </div>
  );
}
