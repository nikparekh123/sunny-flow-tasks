// The first screen of Home: the big chart and the headline.
import { useEffect, useMemo, useRef } from 'react';
import { full, usd } from '../lib/fmt';
import { dayStory, isoOf, left, next, ny, phase, W, WL, type Moment } from '../lib/days';
import { ACCT_NAME, type Acct } from '../lib/state';
import { NONE, type Heaps } from './deck';
import { mountBanner, UP, type Banner as B, type Feed, type Line, type Story, type Turn } from './BannerChart';

const key = (m: Moment) => (m === 'pre' || m === 'weekend' ? m : 'day') as 'pre' | 'day' | 'weekend';
const LAB = { pre: 'this month', day: 'today', weekend: 'this week' };
/** On the first morning of a new month the last day is still in the old one: "in December", not "this month". */
const lab = (d: any, k: 'pre' | 'day' | 'weekend') => (k === 'pre' && d?.sess && d.sess.slice(0, 7) !== isoOf(ny()).slice(0, 7) ? `in ${new Date(`${d.sess}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' })}` : LAB[k]);
/** Which stretch the resting line is about. Until the day has two readings to draw, it is the month. The small line says today's number at once. */
const part = (d: any, m: Moment) => { const k = key(m); return d?.line?.[k] && d.rest?.[k]?.length > 1 ? k : 'pre'; };
type Part = ReturnType<typeof key>;
/** Under the big value: "Down $1.8K today", and with one person's turn "Sunny, up $1.6K today". */
const smallLine = (L: { v: number; p: number | null } | null | undefined, k: Part, d: any, name: string) => { if (!L) return ''; const s = `${Math.round(L.v) ? `${L.v < 0 ? 'down' : 'up'} ${usd(Math.abs(L.v))}` : 'flat'} ${lab(d, k)}`; return name && name !== ACCT_NAME.T ? `${name}, ${s}` : s[0].toUpperCase() + s.slice(1); };
/** Whose number it is: Together, Sunny, Nicolay, each with their own value, line under it and line in the chart. One account: that one, with no name. */
function turns(d: any, acct: Acct, k: Part, now: Part, hide: boolean): Turn[] {
  const one = (a: Acct, x: any, name: string): Turn => {
    const v = d?.accts?.[a] as number | undefined, p = x?.rest?.[k] as number[] | undefined;
    return { name, value: v == null ? '' : full(v), num: v == null || hide || v < 0 ? null : v, today: x?.line?.[now] ? smallLine(x.line[now], now, d, name) : smallLine(x?.line?.[k], k, d, name), you: p && p.length > 1 ? { n: 'You', p } : null, youName: `${name || 'You'}, ${lab(d, k)}` };
  };
  if (acct !== 'T') return [one(acct, d, '')];
  return [one('T', d, ACCT_NAME.T), ...(['S', 'N'] as const).map((a) => one(a, d?.who?.[a], ACCT_NAME[a])).filter((t) => t.value && t.you && t.today)];
}
/** The day is not normal: a holiday, an early close, or closed tomorrow. His own line stops at now and the rest stays empty. */
function odd(d: any, m: Moment): Story | null {
  const s = dayStory(m); if (!s) return null;
  const { k, di } = s, back = di.op ? `${WL[W.indexOf(di.op.slice(0, 3))]} at ${di.op.slice(4)}` : `${WL[next(ny()).getDay()]} at 9:30`, wk = d?.rest?.weekend ?? [0, 0], P: number[] = m === 'pre' ? [0, 0] : k === 'hol' ? wk : d?.rest?.day ?? wk, sp = m === 'pre' ? 0.04 : k === 'hol' ? 0.6 : k === 'early' ? 0.28 : m === 'post' ? 0.5 : 0.3;
  const l: Line = { n: 'You', p: [...P, P[P.length - 1]], x: [...P.map((_, i) => (i / (P.length - 1)) * sp), 1] }, op = di.op ?? '';
  if (k === 'early') return { id: 'day', a: 'Market hours', w: '', h: 'Markets close early today, at 1:00 PM', s: `They open again on ${back}.`, c: 'w', l: [l], sp, mk: 'now', xd: { en: ['1:00 PM', 'closes'], band: [0.54, ''], stop: 0.54 } };
  if (k === 'hol') return { id: 'day', a: 'Market hours', w: '', h: `Markets are closed today, ${di.n}`, s: `They open again on ${back}.`, c: 'w', l: [l], sp, mk: di.last, xd: { en: [op, 'opens again'], band: [0.6, 'Closed'] } };
  return { id: 'day', a: 'Market hours', w: '', h: `Markets are closed ${di.w}, ${di.n}`, s: `They open again on ${back}.`, c: 'w', l: [l], sp, mk: m === 'post' ? 'close' : 'now', xd: { en: [op, 'opens again'], band: [0.5, 'Closed'] } };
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
  useEffect(() => { const b = (mb.current = mountBanner(el.current!, () => feed.current!)); if (import.meta.env.DEV) (el.current as any).banner = b; /* a check can jump to any moment */ return () => { mb.current = null; b.stop(); }; }, []);
  useEffect(() => { mb.current?.redraw(); });
  // the last ten minutes count down by the second
  useEffect(() => { if (m !== 'open') return; const id = setInterval(() => { const t = left(); if (feed.current && feed.current.cd !== t) { feed.current.cd = t; mb.current?.redraw(); } }, 1000); return () => clearInterval(id); }, [m]);

  // it scrolls up with the page and goes under the line of the bar. Out of sight it rests (Nik, 29 December: no fade, no blur, nothing stands still)
  useEffect(() => {
    const h = el.current!.closest<HTMLElement>('[data-stage]'), sc = el.current!.closest<HTMLElement>('[data-scroll]'); if (!h || !sc) return; let held = false;
    const at = () => { const on = sc.scrollTop > (h.offsetHeight || 1) + 40; if (on !== held) { held = on; mb.current?.hold(on); } };
    sc.addEventListener('scroll', at, { passive: true }); at(); return () => sc.removeEventListener('scroll', at);
  }, []);

  const say = `${who.map((t) => `${t.name === ACCT_NAME.T ? 'Together, ' : ''}${hide ? 'amounts hidden' : t.value}, ${t.today}`).join('. ')}. ${[...(heaps.clock[phase()] ?? []).slice(0, 5), ...heaps.home.slice(0, 5), ...heaps.now.slice(0, 5)].filter((s) => !hide || !s.usd).map((s) => (s.v?.[0] ?? ['', s.w, '']).slice(1).join(' ').replace(/[{}]/g, '')).join(' ')}`;
  // nothing in a story can be pressed, only the dots under the chart (the design of 30 December)
  return <div ref={el} role="group" aria-label={say} style={{ position: 'relative', width: '100%', height: `calc(100% + ${UP}px)`, marginTop: -UP, fontFamily: "'Inter',system-ui,-apple-system,sans-serif", WebkitFontSmoothing: 'antialiased' }} />;
}
