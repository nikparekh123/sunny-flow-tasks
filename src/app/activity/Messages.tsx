// Notifications: how each message looks on the phone and the web, the switches, and what gets sent. The phones are pictures:
// they show his own account and the last time each message was true, with its day. Only the switches can be pressed.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePage } from '../lib/data';
import { clock, isoOf, md, moment, ny, wd, type Moment } from '../lib/days';
import { full, pct1, usd } from '../lib/fmt';
import { ACCT_NAME, every, useApp } from '../lib/state';
import { useCss } from '../ui/style';
import { Logo, Tile, shine, useDark } from '../ui/Logo';
import { allowed, flip, liveOf, pickLive, useRead } from './read';

const CSS = `.nt *{box-sizing:border-box}.app .nt-t{all:unset;box-sizing:border-box;cursor:pointer;flex:none;position:relative;width:46px;height:28px;border-radius:14px;transition:background .2s}.app .nt-t:focus-visible{border-radius:14px}.nt-t span{position:absolute;top:4px;width:20px;height:20px;border-radius:50%;transition:left .2s}.nt-f{position:relative;width:402px;height:874px;border-radius:52px;overflow:hidden;background:#101113;box-shadow:0 0 0 1px rgba(255,255,255,.12)}.nt-r{position:relative;display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:56px;border-bottom:1px solid rgba(255,255,255,.07);font-size:16px;line-height:22px}.nt-r:last-child{border-bottom:0}.nt-r small{display:block;font-size:13px;line-height:18px;color:#8B8E95}.app .nt-p{all:unset;box-sizing:border-box;position:absolute;inset:0 -18px;display:flex;align-items:center;justify-content:flex-end;padding:0 18px;cursor:pointer}.nt-p:focus-visible{outline:2px solid #AEB1B8;outline-offset:-4px;border-radius:18px}.nt-l{padding:12px 0;border-bottom:1px solid rgba(255,255,255,.07);font-size:15px;line-height:21px;color:#C6C8CD}.nt-h{margin-bottom:24px;font-size:20px;line-height:26px;font-weight:600;letter-spacing:-.015em}`;
interface Msg { t: string; b: string; d: string }
interface Seen { move: Msg | null; hedge: Msg | null; book: string | null }

/** When it was: today is "now", this week by its day, older by its date. */
const when = (d: string) => { const t = isoOf(ny()); return d === t ? 'now' : Date.parse(t) - Date.parse(d) < 6 * 864e5 ? wd(d) : md(d); };
const Bubble = ({ t, b, w }: { t: string; b: string; w: string }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderRadius: 22, background: 'rgba(56,57,62,.78)', WebkitBackdropFilter: 'blur(24px)', backdropFilter: 'blur(24px)' }}>
    <Tile />
    <span style={{ flex: 1, minWidth: 0 }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 15, lineHeight: '20px' }}><span style={{ fontWeight: 600 }}>{t}</span><span style={{ flex: 'none', fontSize: 13, color: '#AEB1B8' }}>{w}</span></span>
      <span style={{ display: 'block', marginTop: 1, fontSize: 15, lineHeight: '20px', color: '#C6C8CD' }}>{b}</span>
    </span>
  </div>
);
const Frame = ({ say, foot, children }: { say?: string; foot: string; children: ReactNode }) => (
  <div style={{ flex: 'none', width: 402 }}><div className="nt-f" {...(say ? { role: 'img', 'aria-label': say } : {})}>{children}</div><div style={{ marginTop: 20, fontSize: 16, lineHeight: '22px', fontWeight: 500 }}>{foot}</div></div>
);
/** This browser, in the words of the login request. */
function browser() { const u = navigator.userAgent, b = /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : 'Safari'; return `${b} on ${/iPhone/.test(u) ? 'an iPhone' : /Mac/.test(u) ? 'a Mac' : /Windows/.test(u) ? 'Windows' : /Android/.test(u) ? 'Android' : 'a computer'}`; }
/** The time in New York, moving on by the minute. */
function useClock() { const [q, set] = useState(() => ny()); useEffect(() => { const id = setInterval(() => set((o) => { const n = ny(); return n.getMinutes() === o.getMinutes() ? o : n; }), 5000); return () => clearInterval(id); }, []); return q; }

const I = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const SOLD = 'M6 2.5h12v2.2h-1.2v2.1c0 2-1 3.6-3 5.2 2 1.6 3 3.2 3 5.2v2.1H18v2.2H6v-2.2h1.2v-2.1c0-2 1-3.6 3-5.2-2-1.6-3-3.2-3-5.2V4.7H6zM9.4 4.7v2.1c0 .7.2 1.4.6 2h4c.4-.6.6-1.3.6-2V4.7z', BOOK = 'M12 2.5 21.5 7.3 12 12.1 2.5 7.3zM4.6 10.6 12 14.3l7.4-3.7 2.1 1.1L12 16.5l-9.5-4.8zM4.6 15 12 18.7l7.4-3.7 2.1 1.1L12 20.9l-9.5-4.8z';
const Two = ({ a, b }: { a: string; b: string }) => <><span style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}><span style={{ fontSize: 17, lineHeight: '22px', fontWeight: 500 }}>{a}</span><span style={{ fontSize: 14, lineHeight: '18px', color: '#8B8E95', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{b}</span></span><svg width="16" height="16" viewBox="0 0 24 24" stroke="#5E6167" strokeWidth="2.4" style={{ flex: 'none', ...I }}><path d="M9 5l7 7-7 7" /></svg></>;

/** Home on the phone, standing still: his value, the line it rests on, and the first rows. */
function PhoneHome({ m, seen }: { m: Moment; seen?: Seen }) {
  const app = useApp(), acct = every(app), d = usePage(acct, 'home').data, k0 = m === 'pre' || m === 'weekend' ? m : 'day', k = d?.line?.[k0] && d.rest?.[k0]?.length > 1 ? k0 : 'pre';
  const L = d?.line?.[k] as { v: number } | undefined, P = d?.rest?.[k] as number[] | undefined, lab = k === 'pre' ? 'this month' : k === 'day' ? 'today' : 'this week';
  // the design's own frame: the chart is 264 wide and its names stand to the right of it
  const g = useMemo(() => {
    if (!P || P.length < 2) return null;
    const a = Math.min(0, ...P), b = Math.max(0, ...P), s = b - a || 1, h = 372 * Math.max(0.7, Math.min(1, 0.66 + s * 0.06)), t = 124 + (372 - h) * 0.55, Y = (v: number) => t + h - ((v - a) / s) * h;
    return { p: P.map((v, i) => `${i ? 'L' : 'M'}${((i / (P.length - 1)) * 264).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), z: Math.round(Y(0)) + 0.5, y: Y(P[P.length - 1]), v: P[P.length - 1] };
  }, [P]);
  const rows = [d?.stats?.tv && ['Calls sold', `Time value ${usd(d.stats.tv.v)}`, SOLD], seen?.book && ['Your book', seen.book, BOOK]].filter(Boolean) as string[][], big = seen?.move;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', fontVariantNumeric: 'tabular-nums' }}>
      <div style={{ position: 'absolute', left: 20, right: 10, top: 60, height: 44, display: 'flex', alignItems: 'center' }}>
        <Logo size={26} /><span style={{ flex: 1 }} /><span style={{ width: 44, display: 'flex', justifyContent: 'center' }}><svg width="20" height="20" viewBox="0 0 24 24" style={{ flex: 'none', fill: '#C6C8CD' }}><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg></span>
        <span style={{ width: 44, display: 'flex', justifyContent: 'center', opacity: 0.8 }}><svg width="20" height="20" viewBox="0 0 24 24" stroke="#8B8E95" strokeWidth="1.8" style={I}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></svg></span>
        <span style={{ width: 44, display: 'flex', justifyContent: 'center' }}><svg width="20" height="20" viewBox="0 0 24 24" stroke="#C6C8CD" strokeWidth="1.8" style={I}><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" /></svg></span>
      </div>
      {d && <div style={{ position: 'absolute', left: 20, top: 122, width: 362, height: 530 }}>
        <div style={{ fontSize: 50, lineHeight: '60px', fontWeight: 500, letterSpacing: '-1.5px' }}>{full(d.accts?.[acct])}</div>
        {L && <div style={{ fontSize: 16, lineHeight: '24px', color: '#8B8E95', whiteSpace: 'pre' }}><span style={{ marginRight: 8, color: '#C6C8CD' }}>{ACCT_NAME[acct]}</span>{Math.round(L.v) !== 0 && <span style={{ color: L.v < 0 ? '#FF3D52' : '#00ECA0' }}>{L.v < 0 ? '▼' : '▲'} </span>}{usd(Math.abs(L.v))} {lab}</div>}
        {g && <svg width="362" height="530" style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
          <defs><linearGradient id="nt-g" gradientUnits="userSpaceOnUse" x1="0" x2="264" y1="0" y2="0"><stop offset="0" stopColor="#E4E5E8" stopOpacity=".06" /><stop offset=".35" stopColor="#E4E5E8" stopOpacity=".45" /><stop offset="1" stopColor="#E4E5E8" /></linearGradient></defs>
          <path d={`M0 ${g.z}H264`} stroke="rgba(139,142,149,.2)" /><path d={g.p} fill="none" stroke="url(#nt-g)" strokeWidth="2.75" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx="264" cy={g.y} r="10" fill="rgba(228,229,232,.14)" /><circle cx="264" cy={g.y} r="4.5" fill="#E4E5E8" />
          <text x="278" y={g.y + 1} fill="#E4E5E8" fontSize="18" fontWeight="500">{pct1(g.v)}</text><text x="278" y={g.y + 18} fill="#8B8E95" fontSize="13">Your book</text><text x="278" y={g.y + 34} fill="#8B8E95" fontSize="13">{lab}</text>
        </svg>}
      </div>}
      <div style={{ position: 'absolute', left: 16, right: 16, top: 668 }}>
        {big && <div style={{ display: 'flex', alignItems: 'center', gap: 14, height: 72, marginBottom: 10, padding: '12px 14px 12px 16px', background: '#1A1B1E', borderRadius: 18 }}><span style={{ flex: 'none', width: 22, display: 'flex', justifyContent: 'center' }}><span style={{ width: 9, height: 9, borderRadius: '50%', background: / up /.test(big.t) ? '#00ECA0' : '#FF3D52' }} /></span><Two a={big.t} b={big.b} /></div>}
        {rows.map((r) => <div key={r[0]} style={{ display: 'flex', alignItems: 'center', gap: 14, height: 66, padding: '0 14px 0 16px' }}><svg width="22" height="22" viewBox="0 0 24 24" style={{ flex: 'none', fill: '#8B8E95' }}><path d={r[2]} /></svg><Two a={r[0]} b={r[1]} /></div>)}
      </div>
    </div>
  );
}

function Row({ k, l, s, n }: { k: string; l: string; s?: string; n: Record<string, unknown> }) {
  const on = allowed(n, k);
  return <div className="nt-r"><span>{l}{s && <small>{s}</small>}</span><button type="button" role="switch" className="nt-t" aria-checked={on} aria-label={l} onClick={() => flip(k)} style={{ background: on ? '#8CB29B' : '#3A3C42' }}><span style={{ left: on ? 22 : 4, background: on ? '#101113' : '#AEB1B8' }} /></button></div>;
}
/** One of three, with a check. The whole row is the button. */
function Pick({ v, l, s, n }: { v: number; l: string; s?: string; n: Record<string, unknown> }) {
  const on = liveOf(n) === v;
  return <div className="nt-r"><span>{l}{s && <small>{s}</small>}</span><button type="button" role="radio" className="nt-p" aria-checked={on} aria-label={s ? `${l}. ${s}` : l} onClick={() => pickLive(v)}><svg aria-hidden width="20" height="20" viewBox="0 0 20 20" style={{ display: 'block', opacity: on ? 1 : 0, transition: 'opacity .2s' }}><path d="M4 10.5l4 4 8-9" fill="none" stroke="#E4E5E8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg></button></div>;
}
const SENT: [string, string[]][] = [
  ['With a sound', ['Someone is logging in on the web', 'A step is ready', 'A company moves 5%, or everything is down 3%', 'A price is within 10% of a call you sold, or above it', 'A call ends today above its strike, or your shares were called away', 'The hedge needs a look', 'IBKR has stopped updating for 30 minutes']],
  ['Without a sound', ['Before the open, 8:00 AM', 'After the close, 4:05 PM', 'The Weekend is ready, Saturday 9:00 AM']],
  ['Limits', ['3 a day at most, 5 when a price goes above a call', 'Once a day for the same company', 'Nothing from 9 PM to 7 AM, except logins', 'No dollar amounts of yours', 'On one device only, the one you use', 'Every one opens the page it is about']],
];
const LIST = { marginTop: 10, padding: '0 18px', borderRadius: 20, background: '#1A1B1E' }, HEAD = { marginTop: 20, fontSize: 14, lineHeight: '18px', fontWeight: 500, color: '#8B8E95' };

export default function Messages() {
  useCss('messages', CSS);
  useEffect(() => { const t = document.title; document.title = 'Notifications · Sunny'; return () => { document.title = t; }; }, []);
  const app = useApp(), acct = every(app), seen = usePage<{ seen?: Seen }>(acct, 'activity').data?.seen, { notify: n } = useRead(), q = useClock(), m = moment(q);
  const glow = shine(useDark());
  const mv = seen?.move, hd = seen?.hedge, top = mv ?? hd, L = [mv, hd].filter((x): x is Msg => !!x).sort((a, b) => b.d.localeCompare(a.d)), say = (x?: Msg | null) => (x ? `${x.t}. ${x.b}` : '');
  return (
    <div className="app nt" style={{ height: '100vh', overflow: 'auto', background: '#0C0D0E', color: '#E4E5E8' }}>
      <main style={{ minHeight: '100%', width: 'max-content', padding: '40px 48px 96px', background: '#0C0D0E' }}>
        <h1 style={{ margin: 0, fontSize: 24, lineHeight: '30px', fontWeight: 600, letterSpacing: '-.02em' }}>Notifications</h1>
        <div style={{ display: 'flex', gap: 40, marginTop: 32 }}>
          <Frame foot="On the lock screen" say={`A phone's lock screen. Log in on the web? Open Sunny and tap the number the web shows. ${L.map(say).join(' ')}`}>
            <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(90% 60% at 50% 78%,#33353B 0,#1A1B1E 55%,#101113 100%)' }} />
            <div style={{ position: 'relative', padding: '84px 14px 0', textAlign: 'center' }}><div style={{ fontSize: 20, lineHeight: '26px', fontWeight: 500, color: '#C6C8CD' }}>{q.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</div><div style={{ fontSize: 92, lineHeight: '100px', fontWeight: 600, letterSpacing: '-.04em', fontVariantNumeric: 'tabular-nums' }}>{clock(q).slice(0, -3)}</div></div>
            <div style={{ position: 'absolute', left: 14, right: 14, bottom: 96, display: 'flex', flexDirection: 'column', gap: 8 }}><Bubble t="Log in on the web?" b="Open Sunny and tap the number the web shows." w="now" />{L.map((x) => <Bubble key={x.t} t={x.t} b={x.b} w={when(x.d)} />)}</div>
          </Frame>
          <Frame foot="A web login, waiting when Sunny opens" say="A web login request on the phone. Tap the number the web shows. Three numbers, and a button: No, this isn’t me.">
            <PhoneHome m={m} seen={seen} />
            <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.62)' }} />
            <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: '12px 24px 40px', borderRadius: '28px 28px 0 0', background: '#1A1B1E', textAlign: 'center' }}>
              <span style={{ display: 'block', width: 36, height: 5, margin: '0 auto 28px', borderRadius: 3, background: 'rgba(255,255,255,.18)' }} />
              <div style={{ fontSize: 22, lineHeight: '28px', fontWeight: 600, letterSpacing: '-.02em' }}>Logging in on the web?</div><div style={{ marginTop: 8, fontSize: 15, lineHeight: '21px', color: '#AEB1B8' }}>Tap the number the web shows.</div>
              <div style={{ marginTop: 24, display: 'flex', gap: 10 }}>{[18, 47, 63].map((k) => <div key={k} style={{ flex: 1, height: 120, borderRadius: 18, background: '#25262A', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, lineHeight: '38px', fontWeight: 600, letterSpacing: '-.02em', fontVariantNumeric: 'tabular-nums' }}><span style={{ background: glow, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>{k}</span></div>)}</div>
              <div style={{ marginTop: 16, fontSize: 14, lineHeight: '20px', color: '#8B8E95' }}>{browser()} · just now</div>
              <div style={{ marginTop: 20, height: 54, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, fontWeight: 600, color: '#D0868A' }}>No, this isn’t me</div>
            </div>
          </Frame>
          <Frame foot="While Sunny is open" say={`Home on the phone${top ? ` with a message over it. ${say(top)}` : ''}`}>
            <PhoneHome m={m} seen={seen} />
            {top && <div style={{ position: 'absolute', left: 12, right: 12, top: 52, boxShadow: '0 16px 40px rgba(0,0,0,.5)', borderRadius: 22 }}><Bubble t={top.t} b={top.b} w={when(top.d)} /></div>}
          </Frame>
          <Frame foot="Settings">
            <div style={{ height: '100%', overflowY: 'auto', scrollbarWidth: 'none', padding: '52px 20px 28px' }}>
              <div style={{ fontSize: 28, lineHeight: '34px', fontWeight: 600, letterSpacing: '-.025em' }}>Notifications</div>
              <div style={HEAD}>On this phone</div>
              <div style={LIST}><div className="nt-r"><span>Web login requests</span><span style={{ fontSize: 15, color: '#8B8E95' }}>Always on</span></div><Row k="step" l="A step is ready" n={n} /><Row k="move" l="Big moves" s="One company 5%, or everything down 3%" n={n} /><Row k="hedge" l="The hedge" s="When it needs a look" n={n} /><Row k="calls" l="Calls sold" s="Close to a strike, or above it" n={n} /><Row k="ibkr" l="IBKR stops updating" s="For 30 minutes" n={n} /></div>
              <div style={HEAD}>Without a sound</div>
              <div style={LIST}><Row k="am" l="Before the open" s="8:00 AM" n={n} /><Row k="pm" l="After the close" s="4:05 PM" n={n} /><Row k="wk" l="The Weekend is ready" s="Saturday, 9:00 AM" n={n} /></div>
              <div style={HEAD}>The day, live</div>
              <div role="radiogroup" aria-label="The day, live" style={LIST}><Pick v={1} l="When something happens" n={n} /><Pick v={2} l="All day" s="9:30 AM to the close" n={n} /><Pick v={0} l="Off" n={n} /></div>
              <div style={HEAD}>By email</div>
              <div style={LIST}><Row k="morning" l="The Morning" s="8:00 AM, days the market is open" n={n} /><Row k="weekend" l="The Weekend" s="Saturday, 9:00 AM" n={n} /></div>
            </div>
          </Frame>
        </div>
        <div style={{ marginTop: 72 }}>
          <div className="nt-h">On the web, while it is open</div>
          <div role="img" aria-label={`The top of the web${top ? ` with a message at the right. ${say(top)}` : ''}`} style={{ position: 'relative', height: 240, borderRadius: 20, overflow: 'hidden', background: 'radial-gradient(80% 90% at 50% 90%,#232428 0,#15161A 50%,#101113 100%)', boxShadow: '0 0 0 1px rgba(255,255,255,.1)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 36, height: 52, borderBottom: '1px solid rgba(255,255,255,.07)', fontSize: 14, color: '#8B8E95' }}><span style={{ color: '#E4E5E8', fontWeight: 500 }}>Home</span><span>Sundial</span><span>Performance</span><span>Research</span></div>
            {top && <div style={{ position: 'absolute', right: 24, top: 72, width: 360, boxShadow: '0 18px 48px rgba(0,0,0,.5)', borderRadius: 22 }}><Bubble t={top.t} b={top.b} w={when(top.d)} /></div>}
          </div>
        </div>
        <div style={{ marginTop: 72 }}>
          <div className="nt-h">What gets sent</div>
          <div style={{ display: 'flex', gap: 56 }}>{SENT.map(([t, l]) => <div key={t} style={{ flex: 1 }}><div style={{ fontSize: 18, lineHeight: '24px', fontWeight: 600 }}>{t}</div>{l.map((x) => <div key={x} className="nt-l">{x}</div>)}</div>)}</div>
        </div>
      </main>
    </div>
  );
}
