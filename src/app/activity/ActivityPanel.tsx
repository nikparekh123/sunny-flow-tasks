// Activity: only trades picked up from IBKR. Each account with its count and its last sync, one group per time, newest
// first, one line per company. Older days are one line and open when pressed. Nothing can be done from here.
import { useState, type CSSProperties } from 'react';
import { usePage } from '../lib/data';
import { clock, isoOf, md, ny, wd, type Moment } from '../lib/days';
import { usd } from '../lib/fmt';
import { ACCT_NAME, useApp } from '../lib/state';
import { cx, st, useCss } from '../ui/style';
import { C } from '../ui/tokens';
import { isNew, markRead, useRead } from './read';

type Book = 'S' | 'N';
interface Line { n: string; v: number; l: string[] }
interface Group { t: string; b: Book; n: number; x: Line[] }
interface Day { d: string; n: number; c: number; g: Group[] }
export interface Note { k: 'ibkr' | 'hedge' | 'move' | 'calls'; tk: string | null; t: string; b: string; in?: Book[] }
export interface ActivityData { sync: { b: Book; at: string | null }[]; days: Day[]; last: string | null; notes: Note[] }

const CSS = `.ap button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.ap .ap-day{background:rgba(255,255,255,.06);transition:background .2s ease}.ap .ap-day:hover,.ap .ap-day[aria-expanded=true]{background:rgba(255,255,255,.09)}.ap .ap-day:active{scale:none}`;
const card: CSSProperties = { background: 'rgba(255,255,255,.06)', borderRadius: 22 }, s13: CSSProperties = { fontSize: 13, lineHeight: '18px' };
const trades = (n: number) => `${n} ${n === 1 ? 'trade' : 'trades'}`;
const at = (iso: string) => clock(ny(new Date(iso)));
const Dot = () => <span role="img" aria-label="New" style={{ flex: 'none', width: 7, height: 7, borderRadius: '50%', background: 'rgb(118,131,165)' }} />;

function Card({ g, read }: { g: Group; read: string | null }) {
  return (
    <div style={{ ...card, padding: '14px 18px 6px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, ...s13, color: C.mute }}>
        <span style={{ fontWeight: 600, color: C.ink }}>{at(g.t)}</span><span>{trades(g.n)} · {ACCT_NAME[g.b]}</span><span style={{ flex: 1 }} />{isNew(g.t, read) && <Dot />}
      </div>
      {g.x.map((x, i) => (
        <div key={x.n} style={{ display: 'flex', flexDirection: 'column', gap: 2, padding: '12px 0', borderTop: i ? '1px solid rgba(255,255,255,.09)' : undefined }}>
          <span style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
            <span style={{ fontSize: 16, lineHeight: '22px', fontWeight: 600 }}>{x.n}</span><span style={{ fontSize: 15, lineHeight: '22px', fontWeight: 600, color: x.v > 0 ? 'rgb(140,178,155)' : C.ink }}>{usd(x.v, true)}</span>
          </span>
          {x.l.map((l, k) => <span key={k} style={{ display: 'flex', gap: 8, fontSize: 14, lineHeight: '20px', color: C.ink2 }}><span aria-hidden="true" style={{ flex: 'none', width: 4, height: 4, marginTop: 8, borderRadius: '50%', background: C.mute }} />{l}</span>)}
        </div>
      ))}
    </div>
  );
}

export default function ActivityPanel({ moment, onClose }: { moment: Moment; onClose: () => void }) {
  useCss('activity', CSS);
  const { accts, acct } = useApp(), both = accts.includes('T'), { data } = usePage<ActivityData>(both ? 'T' : acct, 'activity'), { at: read } = useRead();
  const [w, setW] = useState<'T' | Book>('T'), [open, setOpen] = useState<string | null>(null);
  // the day belongs to the last session until 4:00 AM
  const q = ny(); if (moment === 'post' && q.getHours() < 4) q.setDate(q.getDate() - 1);
  const day = isoOf(q), mine = (d: Day): Day => { if (w === 'T') return d; const g = d.g.filter((x) => x.b === w); return { d: d.d, g, n: g.reduce((x, y) => x + y.n, 0), c: new Set(g.flatMap((x) => x.x.map((y) => y.n))).size }; };
  const days = (data?.days ?? []).map(mine).filter((d) => d.n), now = days.find((d) => d.d === day), old = days.filter((d) => d.d < day).slice(0, 5), all = data?.days.find((d) => d.d === day)?.g ?? [];
  const synced = (iso: string | null) => { if (!iso) return 'not synced yet'; const t = ny(new Date(iso)); return `synced ${isoOf(t) === isoOf(ny()) ? '' : `${wd(isoOf(t))} `}${clock(t)}`; };
  const late = (iso: string | null) => moment === 'open' && (!iso || Date.now() - Date.parse(iso) > 30 * 60_000);
  const none = { weekend: 'Markets are closed.', open: 'Nothing yet today.', pre: 'The market opens at 9:30.', post: 'No trades today.' }[moment];
  return (
    <div className="ap" style={{ boxSizing: 'border-box', position: 'relative', width: '100%', height: '100%', overflowY: 'auto', overscrollBehavior: 'contain', scrollbarWidth: 'none', padding: '28px 24px 40px', color: C.ink, fontVariantNumeric: 'tabular-nums' }}>
      <button type="button" onClick={onClose} aria-label="Close" className={cx(st('hover', 'background:rgba(255,255,255,.16)'))} style={{ position: 'absolute', right: 20, top: 24, width: 36, height: 36, borderRadius: '50%', background: 'rgba(255,255,255,.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" style={{ display: 'block' }}><path d="M2 2l10 10M12 2L2 12" fill="none" stroke={C.ink} strokeWidth="1.8" strokeLinecap="round" /></svg>
      </button>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span role="heading" aria-level={2} style={{ fontSize: 32, lineHeight: '38px', fontWeight: 700, letterSpacing: '-.01em' }}>Activity</span>
          <span style={{ fontSize: 15, lineHeight: '20px', color: C.mute }}>Trades picked up from IBKR · {wd(day)} {md(day)}</span>
        </div>
        {data && <div style={{ display: 'flex', flexDirection: 'column', gap: 6, ...s13, color: C.mute }}>
          {data.sync.map((x) => { const n = all.filter((g) => g.b === x.b).reduce((a, g) => a + g.n, 0); return (
            <span key={x.b} style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
              <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: '50%', background: late(x.at) ? C.yellow : 'rgb(123,163,134)' }} /><span style={{ fontWeight: 600, color: C.ink }}>{ACCT_NAME[x.b]}</span><span>{n ? trades(n) : 'No trades'} today · {synced(x.at)}</span>
            </span>); })}
        </div>}
        {both && <div role="group" aria-label="Whose trades" style={{ display: 'flex', padding: 3, borderRadius: 999, background: 'rgba(255,255,255,.06)' }}>
          {([['T', 'All'], ['S', ACCT_NAME.S], ['N', ACCT_NAME.N]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={w === k} onClick={() => setW(k)} style={{ flex: 1, textAlign: 'center', padding: '7px 14px', borderRadius: 999, ...s13, fontWeight: 600, background: w === k ? 'rgb(66,68,74)' : 'transparent', color: w === k ? C.ink : C.mute }}>{l}</button>)}
        </div>}
        {data && <>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 20, lineHeight: '26px', fontWeight: 700 }}>Today <span style={{ fontWeight: 400, color: C.mute, fontSize: 15 }}>{now ? trades(now.n) : 'none'}</span></span>
            {data.last && isNew(data.last, read) && <button type="button" onClick={() => markRead(data.last!)} style={{ fontSize: 14, lineHeight: '20px', color: C.ink2 }}>Mark all read</button>}
          </div>
          {!now && <span style={{ fontSize: 15, lineHeight: '22px', color: C.mute }}>{none}</span>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{now?.g.map((g) => <Card key={g.t + g.b} g={g} read={read} />)}</div>
          {old.length > 0 && <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {old.map((d) => <div key={d.d} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button type="button" className="ap-day" aria-expanded={open === d.d} onClick={() => setOpen(open === d.d ? null : d.d)} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: '14px 18px', borderRadius: 22, fontSize: 15, lineHeight: '20px' }}>
                <span style={{ fontWeight: 600 }}>{wd(d.d)} {md(d.d)}</span><span style={{ display: 'flex', alignItems: 'center', gap: 8, color: C.mute }}>{trades(d.n)} · {d.c} {d.c === 1 ? 'company' : 'companies'}{isNew(d.g[0].t, read) && <Dot />}</span>
              </button>
              {open === d.d && d.g.map((g) => <Card key={g.t + g.b} g={g} read={read} />)}
            </div>)}
          </div>}
        </>}
      </div>
    </div>
  );
}
