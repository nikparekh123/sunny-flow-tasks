// The message at the top right while Sunny is open in this browser: it slides in, stays 7 seconds (not while the pointer or the focus is on it) and
// leaves. The server decides what comes and on which device (sunny-notify): here only when this page was used in the last two minutes and no Mac with
// Sunny was. The page takes it, so it never stands on two devices. A press opens the page it is about. Nothing can be bought or sold from one.
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { FX } from '../lib/data';
import type { Moment } from '../lib/days';
import { every, set, useApp } from '../lib/state';
import { Tile } from '../ui/Logo';
import { useCss } from '../ui/style';

const CSS = `.no button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.no button:focus-visible{outline:2px solid #E4E5E8;outline-offset:2px;border-radius:22px!important}`;
const STAY = 7000, ASK = 15_000, TELL = 45_000, USED = 120_000;
interface Note { id: string; kind: string; title: string; body: string | null; opens: string | null }
/** This browser's name for the server: a number of its own, nothing about him. */
function me(): string { try { let k = localStorage.getItem('sunny.web'); if (!k) { k = `web-${crypto.randomUUID()}`; localStorage.setItem('sunny.web', k); } return k; } catch { return ''; } }
/** When a hand was last on this page. */
let touched = Date.now(); const touch = () => { touched = Date.now(); };

export default function Notice({ moment }: { moment: Moment }) {
  useCss('notice', CSS);
  const nav = useNavigate(), app = useApp(), { accts, uid } = app, all = every(app);
  const [n, setN] = useState<Note | null>(null), [on, setOn] = useState(false), t = useRef<ReturnType<typeof setTimeout>>(), wait = useRef<Note[]>([]), up = useRef(false);
  const shut = () => { clearTimeout(t.current); up.current = false; setOn(false); if (wait.current.length) setTimeout(show, 450); };
  const later = () => { clearTimeout(t.current); t.current = setTimeout(shut, STAY); };
  const show = () => { const x = wait.current[0]; if (!x || up.current) return; wait.current.shift(); up.current = true; setN(x); setOn(true); later(); };
  const mine = !!uid && accts.includes('S') && moment === 'open';
  useEffect(() => {
    if (!mine) return;
    let gone = false, told = 0, busy = false; const ev = ['pointermove', 'pointerdown', 'keydown', 'wheel'] as const, id = me(); touch();
    ev.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const look = async () => {
      if (busy || !id || document.hidden || Date.now() - touched > USED) return; busy = true;
      try {
        if (Date.now() - told > TELL) { const { error } = await supabase.from('push_devices' as never).upsert({ token: id, environment: 'production', bundle_id: 'web', device_label: 'Web', user_id: uid, last_seen_at: new Date().toISOString() } as never, { onConflict: 'token' }); if (!error) told = Date.now(); }
        const { data } = await supabase.from('notices' as never).select('id,kind,title,body,opens').eq('device', 'web').is('why', null).is('sent_at', null).is('gone_at', null).order('created_at').limit(5);
        for (const x of (data ?? []) as unknown as Note[]) { const r = await supabase.functions.invoke('sunny-notify', { body: { do: 'take', id: x.id, by: 'web' } }); if (!gone && r.data?.ok) { wait.current.push(x); show(); } }
      } catch { /* the next look tries again; the phone gets what nobody took */ } finally { busy = false; }
    };
    const k = setInterval(() => void look(), ASK); void look();
    return () => { gone = true; clearInterval(k); ev.forEach((e) => window.removeEventListener(e, touch)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, uid]);
  // a test hands one over without a server
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (!FX) return; const f = (e: Event) => { wait.current.push((e as CustomEvent<Note>).detail); show(); }; window.addEventListener('sunny-note', f); return () => window.removeEventListener('sunny-note', f); }, []);
  useEffect(() => () => clearTimeout(t.current), []);
  const go = () => {
    if (!n) return; shut(); const to = n.opens ?? '/now', tk = new URLSearchParams(to.split('?')[1] ?? '').get('open');
    if (!FX) void supabase.from('notices' as never).update({ read_at: new Date().toISOString() } as never).eq('id', n.id).is('read_at', null).then(() => undefined);
    // a step, the hedge or a call can stand in either account: the page must hold what the message says
    if (to !== '/now' && n.kind !== 'move') set({ acct: all });
    nav(tk && n.kind === 'move' ? `/research/${tk}` : to);
  };
  return (
    <div className="no" style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', color: '#E4E5E8' }}>
      <div role="status" aria-hidden={!on} onMouseEnter={() => clearTimeout(t.current)} onMouseLeave={() => { if (on) later(); }} onFocus={() => clearTimeout(t.current)} onBlur={() => { if (on) later(); }}
        style={{ position: 'absolute', right: 'max(48px,calc((100% - 1440px) / 2 + 48px))', top: 64, width: 372, maxWidth: 'calc(100% - 96px)', display: 'flex', alignItems: 'center', borderRadius: 22, background: 'rgba(56,57,62,.86)', WebkitBackdropFilter: 'blur(24px)', backdropFilter: 'blur(24px)', boxShadow: '0 18px 48px rgba(0,0,0,.5)', pointerEvents: on ? 'auto' : 'none', visibility: on ? 'visible' : 'hidden', opacity: on ? 1 : 0, transform: `translate(${on ? 0 : 40}px,0)`, transition: `transform .5s cubic-bezier(.2,.8,.2,1),opacity .35s ease,visibility 0s ${on ? '0s' : '.5s'}` }}>
        {n && <>
          <button type="button" onClick={go} aria-label={`${n.title}. ${n.body ? `${n.body} ` : ''}Open`} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px' }}>
            <Tile />
            <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontSize: 15, lineHeight: '20px', fontWeight: 600 }}>{n.title}</span>{n.body && <span style={{ display: 'block', marginTop: 1, fontSize: 15, lineHeight: '20px', color: '#C6C8CD' }}>{n.body}</span>}</span>
          </button>
          <button type="button" aria-label="Close" onClick={shut} style={{ flex: 'none', width: 44, height: 44, marginRight: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 14 14" style={{ display: 'block' }}><path d="M2 2l10 10M12 2L2 12" style={{ fill: 'none', stroke: '#AEB1B8', strokeWidth: 1.8, strokeLinecap: 'round' }} /></svg>
          </button>
        </>}
      </div>
    </div>
  );
}
