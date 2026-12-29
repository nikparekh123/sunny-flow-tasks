// The first screen of Home: the big chart and the headline, standing still while the page slides over it and it fades.
import { useEffect, useMemo, useRef } from 'react';
import { MINUS, full, usd } from '../lib/fmt';
import { dayStory, isoOf, left, ny, phase, type Moment } from '../lib/days';
import { ACCT_NAME, type Acct } from '../lib/state';
import { NONE, type Heaps } from './deck';
import { mountBanner, UP, type Banner as B, type Feed, type Line, type Story, type Turn } from './BannerChart';

const key = (m: Moment) => (m === 'pre' || m === 'weekend' ? m : 'day') as 'pre' | 'day' | 'weekend';
const LAB = { pre: 'this month', day: 'today', weekend: 'this week' };
/** On the first morning of a new month the last day is still in the old one: "in December", not "this month". */
const lab = (d: any, k: 'pre' | 'day' | 'weekend') => (k === 'pre' && d?.sess && d.sess.slice(0, 7) !== isoOf(ny()).slice(0, 7) ? `in ${new Date(`${d.sess}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' })}` : LAB[k]);
/** Which stretch the resting line is about. Until the day has two readings to draw, it is the month. The small line says today's number at once. */
const part = (d: any, m: Moment) => { const k = key(m); return d?.line?.[k] && d.rest?.[k]?.length > 1 ? k : 'pre'; };
const tri = (v: number) => (Math.round(v) ? `${v < 0 ? '▼' : '▲'} ` : ''), amt = (v: number) => tri(v) + usd(Math.abs(v));
type Part = ReturnType<typeof key>;
const smallLine = (L: { v: number; p: number | null } | null | undefined, k: Part, d: any) => (L ? `${amt(L.v)}${k === 'pre' && L.p != null ? ` · ${Math.abs(L.p).toFixed(1)}%` : ''} ${lab(d, k)}` : '');
/** Whose number it is: Together, Sunny, Nicolay, each with their own value, small line and line in the chart. One account: that one, with no name. */
function turns(d: any, acct: Acct, k: Part, now: Part, hide: boolean): Turn[] {
  const one = (a: Acct, x: any, name: string): Turn => {
    const v = d?.accts?.[a] as number | undefined, p = x?.rest?.[k] as number[] | undefined;
    return { name, value: v == null ? '' : full(v), num: v == null || hide || v < 0 ? null : v, today: x?.line?.[now] ? smallLine(x.line[now], now, d) : smallLine(x?.line?.[k], k, d), you: p && p.length > 1 ? { n: 'You', p } : null, youName: `${name || 'You'}, ${lab(d, k)}` };
  };
  if (acct !== 'T') return [one(acct, d, '')];
  return [one('T', d, ACCT_NAME.T), ...(['S', 'N'] as const).map((a) => one(a, d?.who?.[a], ACCT_NAME[a])).filter((t) => t.value && t.you && t.today)];
}
/** The day is not normal: a holiday, an early close, or closed tomorrow. His own line stops at now and the rest stays empty. */
function odd(d: any, m: Moment): Story | null {
  const s = dayStory(m); if (!s) return null;
  const { k, di } = s, wk = d?.rest?.weekend ?? [0, 0], P: number[] = m === 'pre' ? [0, 0] : k === 'hol' ? wk : d?.rest?.day ?? wk, sp = m === 'pre' ? 0.04 : k === 'hol' ? 0.6 : k === 'early' ? 0.28 : m === 'post' ? 0.5 : 0.3;
  const l: Line = { n: 'You', p: [...P, P[P.length - 1]], x: [...P.map((_, i) => (i / (P.length - 1)) * sp), 1] }, op = di.op ?? '';
  if (k === 'early') return { id: 'day', a: 'Market hours', w: 'Markets close early today, at 1:00 PM', c: 'w', l: [l], sp, mk: 'now', xd: { en: ['1:00 PM', 'closes'], band: [0.54, ''], stop: 0.54 } };
  if (k === 'hol') return { id: 'day', a: 'Market hours', w: `Markets are closed today, ${di.n}`, c: 'w', l: [l], sp, mk: di.last, xd: { en: [op, 'opens again'], band: [0.6, 'Closed'] } };
  return { id: 'day', a: 'Market hours', w: `Markets are closed ${di.w}, ${di.n}`, c: 'w', l: [l], sp, mk: m === 'post' ? 'close' : 'now', xd: { en: [op, 'opens again'], band: [0.5, 'Closed'] } };
}

type Pack = { S?: Story[] } | null;
/** `now` this session's stories, `all` the longer ones, both from the finder (sunny-stories). */
export default function Banner({ d, now, all, acct, m, at, hide }: { d: any; now: Pack; all: Pack; acct: Acct; m: Moment; at: string; hide: boolean }) {
  const el = useRef<HTMLDivElement>(null), feed = useRef<Feed | null>(null), mb = useRef<B | null>(null);
  // `at` is here so a holiday, an early close or the last ten minutes are looked up again as the clock runs
  const day = useMemo(() => odd(d, m), [d, m, at]);   // eslint-disable-line react-hooks/exhaustive-deps
  const who = turns(d, acct, part(d, m), key(m), hide), heaps: Heaps = d ? { odd: day, home: ((d.rounds?.[m] as Story[]) ?? []).filter((s) => !s.old), now: now?.S ?? [], all: all?.S ?? [], clock: d.clock ?? {}, big: (d.big as Story[]) ?? [], at: d.at } : NONE;
  // a new part of the day starts with his account again
  feed.current = { key: `${m}${phase()}${acct}${hide ? 'h' : ''}${d ? '' : '-'}`, moment: m, turns: who, cd: m === 'open' ? left() : '', heaps };
  useEffect(() => { const b = (mb.current = mountBanner(el.current!, () => feed.current!)); return () => { mb.current = null; b.stop(); }; }, []);
  useEffect(() => { mb.current?.redraw(); });
  // the last ten minutes count down by the second
  useEffect(() => { if (m !== 'open') return; const id = setInterval(() => { const t = left(); if (feed.current && feed.current.cd !== t) { feed.current.cd = t; mb.current?.redraw(); } }, 1000); return () => clearInterval(id); }, [m]);

  // the chart stays where it is and fades while the page slides over it
  useEffect(() => {
    const bx = el.current!, h = bx.closest<HTMLElement>('[data-stage]'), sc = bx.closest<HTMLElement>('[data-scroll]'); if (!h || !sc) return;
    let held = false, y0 = 0; const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
    const top = () => { h.style.position = 'relative'; h.style.top = '0'; y0 = h.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop; h.style.position = 'sticky'; h.style.top = `${y0}px`; };
    const paint = () => {
      const y = Math.max(0, sc.scrollTop), H = h.offsetHeight || 1, t = cl(y / (H * 0.86)), e = t * t * (3 - 2 * t), sh = y * 0.1, ed = H + 26 + UP - y + sh, bl = Math.round(e * 10) / 2, s = bx.style;
      s.opacity = (1 - e).toFixed(3); s.filter = bl ? `blur(${bl}px)` : 'none'; s.transform = `translateY(${(-sh).toFixed(1)}px)`;
      const g = y > 1 ? `linear-gradient(#000 ${(ed - 150).toFixed(0)}px,transparent ${(ed - 8).toFixed(0)}px)` : 'none'; s.webkitMaskImage = s.maskImage = g; s.pointerEvents = e > 0.7 ? 'none' : 'auto';
      const on = e > 0.97; if (on !== held) { held = on; mb.current?.hold(on); }
    };
    const rs = () => { top(); paint(); }; sc.addEventListener('scroll', paint, { passive: true }); window.addEventListener('resize', rs); rs();
    return () => { sc.removeEventListener('scroll', paint); window.removeEventListener('resize', rs); };
  }, []);

  const say = `${who.map((t) => `${[t.name, hide ? 'amounts hidden' : t.value].filter(Boolean).join(' ')}, ${t.today.replace(/▲ /g, 'up ').replace(/▼ /g, 'down ').replace(new RegExp(MINUS, 'g'), 'minus ')}`).join('. ')}. ${[...(heaps.clock[phase()] ?? []).slice(0, 5), ...heaps.home.slice(0, 5), ...heaps.now.slice(0, 5)].filter((s) => !hide || !s.usd).map((s) => s.w.replace(/[{}]/g, '')).join('. ')}`;
  // a click anywhere brings the next story; the dots under the chart are buttons of their own, so this is a group, not a button
  return <div ref={el} role="group" aria-label={say} title="Click for the next one" onClick={() => mb.current?.next()} style={{ position: 'relative', width: '100%', height: `calc(100% + ${UP}px)`, marginTop: -UP, cursor: 'pointer', fontFamily: "'Inter',system-ui,-apple-system,sans-serif", WebkitFontSmoothing: 'antialiased' }} />;
}
