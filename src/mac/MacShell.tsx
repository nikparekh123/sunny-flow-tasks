// The frame of a packed page inside Sunny for Mac. The window around it has the tabs, the sentence of the day, Activity and Find, so nothing of
// the web's frame is here: only the page itself, on the window's own background. Each part of the window is its own page and stays alive.
import { Suspense, lazy, memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Route, Router, Routes, createPath, type Navigator, type To } from 'react-router-dom';
import { useMotion } from '@/app/lib/motion';
import { warm } from '@/app/lib/data';
import { set, useApp, type Acct } from '@/app/lib/state';
import { came } from './data';
import { listen, post, word, type Word } from './bridge';
import { seen, useRise } from './motion';
import { useMoment } from './moment';

const Blend = lazy(() => import('@/app/home/Blend')), Performance = lazy(() => import('@/app/performance/Performance')), Research = lazy(() => import('@/app/research/Research')), Company = lazy(() => import('@/app/research/Company')), Sundial = lazy(() => import('./Tabs'));
const take = (w: Word) => { set({ accts: w.accts as Acct[], acct: w.acct, hide: w.hide, uid: w.uid || null }); document.documentElement.dataset.less = w.less ? '1' : ''; };
take(word);

/** Going somewhere is the window's work: a company, or a part of Sundial, opens there. */
const nav: Navigator = {
  createHref: (to: To) => (typeof to === 'string' ? to : createPath(to)), go: () => {}, replace: () => {},
  push: (to: To) => {
    const p = (typeof to === 'string' ? to : createPath(to)).split('?')[0], [, a, b] = p.split('/');
    if (a === 'research' && b) post({ do: 'company', t: decodeURIComponent(b) });
    else if (a === 'sundial') post({ do: 'sundial', v: b === 'forecast' || b === 'planner' || b === 'coverage' ? b : 'today' });
  },
};
/** Everything he can point at that belongs to a company says so, for the menu of the right mouse button. */
const near = (e: Element | null): string | null => { const x = e?.closest('[data-t],[data-tk],[data-open],[data-k],[data-row]') as HTMLElement | null; const d = x?.dataset, t = d?.t ?? d?.tk ?? d?.row ?? d?.k ?? d?.open ?? null; return t && /^[A-Z][A-Z.]{0,6}(\b|$)/.test(t) ? t.split(/[|:/ ]/)[0] : null; };
/** The words and numbers he sees, one line for each row, for Cmd C. */
const words = () => {
  const el = document.querySelector<HTMLElement>('[data-tab]:not([hidden])') ?? document.getElementById('root')!, w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), L: string[] = []; let y = -1e9, h = 0;
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const s = n.textContent!.trim(), p = n.parentElement!; if (!s || p.closest('[aria-hidden=true],.sr,style')) continue; const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (!b.width) continue;
    const mid = b.top + b.height / 2; if (L.length && Math.abs(mid - y) < Math.max(4, h / 3)) L[L.length - 1] += `\t${s}`; else L.push(s); y = mid; h = b.height;
  }
  return L.join('\n');
};

/** A page that waits behind another stands still: what moves without end (the light on the hedge, the turning words of Research) stops there
    and goes on where it was when he comes back. Everything that ends by itself is left alone. */
let still = false; const held = new Set<Animation>();
const endless = () => document.getAnimations().filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity);
const hold = () => endless().forEach((a) => { a.pause(); held.add(a); });
const rest = (b: boolean) => { still = b; if (b) hold(); else { held.forEach((a) => a.play()); held.clear(); } };
document.addEventListener('animationstart', () => { if (still) hold(); }, true);

const none = { current: null };
export default function MacShell() {
  const page = word.page, [path, setPath] = useState(location.pathname), sc = useRef<HTMLDivElement>(null), tops = useRef<Record<string, number>>({}), was = useRef(path), home = page === 'home';
  useMotion(home ? none : sc, page); useRise(sc, home);
  useEffect(() => {
    listen({
      state: take, came, seen,
      go: (p: string) => { tops.current[was.current] = sc.current?.scrollTop ?? 0; was.current = p; flushSync(() => setPath(p)); },
      top: () => { if (sc.current) sc.current.scrollTop = 0; },
      on: (b: boolean) => { document.documentElement.dataset.on = b ? '1' : ''; rest(!b); if (b) window.dispatchEvent(new Event('mac-on')); },
      copy: () => post({ do: 'copy', t: words() }),
      cover: (t: string) => window.dispatchEvent(new CustomEvent('mac-cover', { detail: t })),
    });
    post({ do: 'ready' });
    // what the mouse is over when he presses the right button
    const menu = (e: MouseEvent) => { const el = e.target as Element, a = el.closest('a[href*="/research/"]')?.getAttribute('href')?.split('/research/')[1]; post({ do: 'under', t: a ?? near(el) ?? (page === 'company' ? decodeURIComponent(was.current.split('/')[2] ?? '') : null) }); };
    document.addEventListener('contextmenu', menu, true); return () => document.removeEventListener('contextmenu', menu, true);
  }, [page]);
  // another company opens at its top; back in the same one, he is where he was
  useLayoutEffect(() => { if (sc.current && page === 'company') sc.current.scrollTop = 0; }, [path, page]);
  useLayoutEffect(() => { if (!home) return; const e = sc.current!.firstElementChild!, o = new ResizeObserver(() => post({ do: 'tall', h: Math.ceil(e.getBoundingClientRect().height) })); o.observe(e); return () => o.disconnect(); }, [home]);
  const loc = useMemo(() => ({ pathname: path, search: '', hash: '', state: null, key: path }), [path]);
  return (
    <Router location={loc} navigator={nav}>
      <div ref={sc} data-scroll className={`app mw ${home ? 'mw-tall' : 'mw-page'}`} data-page={page}>
        {home ? <div style={{ padding: '40px 40px 60px' }}><Suspense fallback={<div style={{ height: 500 }} />}><Home /></Suspense></div> : <Suspense fallback={null}>
          {page === 'sundial' ? <Sundial path={path} box={sc} /> : page === 'performance' ? <Performance /> : page === 'research' ? <Research /> : path === '/research/_' ? null
            : <Routes><Route path="/research/:t" element={<Company key={path} />} /></Routes>}
        </Suspense>}
      </div>
    </Router>
  );
}
const Home = memo(function Home() { const app = useApp(), { m } = useMoment(), a = app.acct; useEffect(() => { app.accts.forEach((x) => warm(x, 'blend')); }, [app.accts]); return <Blend acct={a} moment={m} key={a} />; });
export type Kids = ReactNode;
