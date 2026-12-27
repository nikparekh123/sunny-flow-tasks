// A tab that stays open for days keeps running the version it was opened with. This looks whether a newer one is online, and
// takes it when he goes to another page or comes back to the tab, never while he is looking at something.
import { useEffect, useRef } from 'react';
const mine = () => document.querySelector<HTMLScriptElement>('script[type=module][src*="/assets/index-"]')?.src.split('/').pop();
export function useFresh(path: string) {
  const old = useRef(false), was = useRef(path), at = useRef(0), gone = useRef(0);
  useEffect(() => {
    const own = mine(); if (!own) return;   // the dev server has no built file
    const look = async () => {
      if (old.current || Date.now() - at.current < 60_000) return; at.current = Date.now();
      try { const r = await fetch('/', { cache: 'no-store' }), now = r.ok ? (await r.text()).match(/\/assets\/(index-[\w-]+\.js)/)?.[1] : null; if (now && now !== own) old.current = true; } catch { /* offline */ }
    };
    const typing = () => { const e = document.activeElement; return !!e && /^(INPUT|TEXTAREA)$/.test(e.tagName); };
    const see = async () => { if (document.hidden) { gone.current = Date.now(); return; } const away = Date.now() - gone.current; await look(); if (old.current && away > 20_000 && !typing() && !document.querySelector('[role=dialog]')) window.location.reload(); };
    const id = setInterval(() => { if (!document.hidden) void look(); }, 5 * 60_000);
    void look(); document.addEventListener('visibilitychange', see);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', see); };
  }, []);
  useEffect(() => { if (was.current === path) return; was.current = path; if (old.current) window.location.reload(); }, [path]);
}
