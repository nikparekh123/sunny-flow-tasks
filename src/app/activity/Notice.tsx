// The message at the top right while Sunny is open: it slides in, stays 7 seconds (not while the pointer or the focus is on
// it) and leaves. Three a day at most, once a day for each company, only in market hours. A press opens what it is about.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePage } from '../lib/data';
import { isoOf, ny, type Moment } from '../lib/days';
import { set, useApp } from '../lib/state';
import { useCss } from '../ui/style';
import type { ActivityData, Note } from './ActivityPanel';
import { allowed, useRead } from './read';

const CSS = `.no button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.no button:focus-visible{outline:2px solid #E4E5E8;outline-offset:2px;border-radius:22px!important}.app .no button:active{scale:none}`;
const STAY = 7000, FIRST = 1500, APART = 60_000;   // the next one waits a minute, so two never follow each other at once
const KEY = 'sunny.notes';
const about = (n: Note) => n.tk ?? n.k;
/** What was shown today on this device. */
function shown(): string[] {
  try { const k = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { d: string; ids: string[] } | null; return k && k.d === isoOf(ny()) ? k.ids : []; } catch { return []; }
}
function remember(id: string) { try { localStorage.setItem(KEY, JSON.stringify({ d: isoOf(ny()), ids: [...shown(), id] })); } catch { /* private window */ } }

export default function Notice({ moment }: { moment: Moment }) {
  useCss('notice', CSS);
  const nav = useNavigate(), { accts, acct } = useApp(), { data } = usePage<ActivityData>(accts.includes('T') ? 'T' : acct, 'activity'), { notify } = useRead();
  const [n, setN] = useState<Note | null>(null), [on, setOn] = useState(false), t = useRef<ReturnType<typeof setTimeout>>(), left = useRef(0);
  const notes = data?.notes, hour = () => ny().getHours();
  const later = () => { clearTimeout(t.current); t.current = setTimeout(shut, STAY); };
  const shut = () => { clearTimeout(t.current); left.current = Date.now(); setOn(false); };
  useEffect(() => {
    if (moment !== 'open' || on || !notes?.length) return;
    const next = () => { const was = shown(); return was.length < 3 && hour() >= 7 && hour() < 21 ? notes.find((x) => allowed(notify, x.k) && !was.includes(about(x))) ?? null : null; };
    if (!next()) return;
    let id: ReturnType<typeof setTimeout>;
    const go = () => {
      if (document.hidden) { id = setTimeout(go, 4000); return; }
      const x = next(); if (!x) return;
      remember(about(x)); setN(x); setOn(true); later();
    };
    id = setTimeout(go, Math.max(FIRST, left.current ? left.current + APART - Date.now() : 0));
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moment, on, notes, notify]);
  useEffect(() => () => clearTimeout(t.current), []);
  const go = () => {
    if (!n) return; shut();
    if (n.k === 'ibkr') { set({ activity: true }); return; }
    if (n.k === 'hedge') { nav('/sundial'); set({ hedge: true }); return; }
    // Sundial opens the company over the account he picked; when that account does not hold it, its own page opens
    nav(n.k === 'calls' && (acct === 'T' || n.in?.includes(acct)) ? `/sundial?open=${n.tk}` : `/research/${n.tk}`);
  };
  return (
    <div className="no" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', color: '#E4E5E8' }}>
      <div role="status" aria-hidden={!on} onMouseEnter={() => clearTimeout(t.current)} onMouseLeave={() => { if (on) later(); }} onFocus={() => clearTimeout(t.current)} onBlur={() => { if (on) later(); }}
        style={{ position: 'absolute', right: 'max(48px,calc((100% - 1440px) / 2 + 48px))', top: 64, width: 372, maxWidth: 'calc(100% - 96px)', display: 'flex', alignItems: 'center', borderRadius: 22, background: 'rgba(56,57,62,.86)', WebkitBackdropFilter: 'blur(24px)', backdropFilter: 'blur(24px)', boxShadow: '0 18px 48px rgba(0,0,0,.5)', pointerEvents: on ? 'auto' : 'none', visibility: on ? 'visible' : 'hidden', opacity: on ? 1 : 0, transform: `translate(${on ? 0 : 40}px,0)`, transition: `transform .5s cubic-bezier(.2,.8,.2,1),opacity .35s ease,visibility 0s ${on ? '0s' : '.5s'}` }}>
        {n && <>
          <button type="button" onClick={go} aria-label={`${n.t}. ${n.b} Open`} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px' }}>
            <Mark size={40} />
            <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{n.t}</span><span style={{ display: 'block', marginTop: 1, fontSize: 15, lineHeight: '20px', color: '#C6C8CD' }}>{n.b}</span></span>
          </button>
          <button type="button" aria-label="Close" onClick={shut} style={{ flex: 'none', width: 44, height: 44, marginRight: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 14 14" style={{ display: 'block' }}><path d="M2 2l10 10M12 2L2 12" style={{ fill: 'none', stroke: '#AEB1B8', strokeWidth: 1.8, strokeLinecap: 'round' }} /></svg>
          </button>
        </>}
      </div>
    </div>
  );
}

/** Sunny's app icon, small. */
export const Mark = ({ size = 40 }: { size?: number }) => (
  <span aria-hidden="true" style={{ flex: 'none', width: size, height: size, borderRadius: size / 4, background: '#101113', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <svg width={size * 0.55} height={size * 0.325} viewBox="14 22 72 42" style={{ display: 'block' }}><path d="M28,62 A22,22 0 0 1 72,62 Z" fill="#E4E5E8" /><g style={{ stroke: '#E4E5E8', strokeWidth: 5, strokeLinecap: 'round' }}><path d="M50 33V25M35.500 36.890L31.500 29.960M64.500 36.890L68.500 29.960M24.890 47.500L17.960 43.500M75.110 47.500L82.040 43.500" /></g></svg>
  </span>
);
