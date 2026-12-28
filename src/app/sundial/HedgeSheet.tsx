// The hedge sheet (design: Hedge Sheet): what a fall in QQQ costs with and without the hedge, and four facts. It never
// places an order. The dollars are the ones Forecast works out. The message at the top comes only when it needs him.
import { Fragment, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { usd, words } from '../lib/fmt';
import { less } from '../lib/motion';
import { useApp } from '../lib/state';
import { Sheet } from '../ui/Sheet';
import { useCss } from '../ui/style';
import type { HedgeD } from './CardData';
import { HI, HT } from './HedgePill';

const Y = '#FFF000', GR = '#00ECA0', A = [0, 2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20];
const at = (L: number[], a: number) => { const k = Math.min(7, Math.floor(a / 2.5)), t = a / 2.5 - k; return L[k] + (L[k + 1] - L[k]) * t; };

/** Drops in at the top when it drifted, has to go on or has to close. Later puts it away until the next trading day. */
export function HedgeNote({ h, day, open, onOpen }: { h: HedgeD; day: string; open: boolean; onOpen: () => void }) {
  useCss('sundial-hi', HI); useApp();
  const id = `${h.z}|${day}`, [gone, setGone] = useState(() => { try { return localStorage.getItem('sunny.hedge.later'); } catch { return null; } });
  if (h.z === 'on' || gone === id || open) return null;
  const v = { X: { t: HT[h.z], f: words(h.f) }, sheet: onOpen, later: () => { setGone(id); try { localStorage.setItem('sunny.hedge.later', id); } catch { /* private window */ } } };
  return (
    <div className="hi" style={{ fontFamily: "'Inter',system-ui,-apple-system,sans-serif", fontVariantNumeric: 'tabular-nums' }}>
            <div role="alert" style={{ pointerEvents: "auto", position: "absolute", left: "50%", top: "68px", zIndex: "14", transform: "translateX(-50%)", display: "flex", alignItems: "center", gap: "18px", padding: "12px 12px 12px 22px", borderRadius: "26px", background: "#25262A", boxShadow: "0 18px 48px rgba(0,0,0,.6)" }} className="hi-dr">
              <span aria-hidden="true" style={{ flex: "none", width: "9px", height: "9px", borderRadius: "50%", background: "#FFF000" }} />
              <span style={{ display: "flex", flexDirection: "column", paddingRight: "14px", whiteSpace: "nowrap" }}>
                <span style={{ fontSize: "18px", lineHeight: "24px", fontWeight: "600", letterSpacing: "-.01em" }}>{v.X.t}</span>
                <span style={{ fontSize: "14px", lineHeight: "20px", color: "#AEB1B8" }}>{v.X.f}</span>
              </span>
              <button type="button" onClick={v.later} style={{ height: "44px", padding: "0 16px", display: "flex", alignItems: "center", fontSize: "15px", lineHeight: "20px", color: "#AEB1B8" }}>Later</button>
              <button type="button" onClick={v.sheet} style={{ height: "44px", padding: "0 20px", display: "flex", alignItems: "center", borderRadius: "16px", background: "#E4E5E8", color: "#101113", fontSize: "15px", lineHeight: "20px", fontWeight: "600" }}>See how</button>
            </div>
    </div>
  );
}

export function HedgeSheet({ h, open, onClose }: { h: HedgeD; open: boolean; onClose: () => void }) {
  return <Sheet open={open} onClose={onClose} label="Hedge" height="max(75%,560px)"><Inside h={h} onClose={onClose} /></Sheet>;
}
function Inside({ h, onClose }: { h: HedgeD; onClose: () => void }) {
  useCss('sundial-hi', HI); useApp();
  const [a, setA] = useState(10), ch = useRef<HTMLDivElement>(null), z = h.z, start = z === 'start', c = z === 'on' ? GR : Y;
  // the picture draws from left to right once, as the design's lines do
  useEffect(() => { const e = ch.current?.querySelector('svg'); if (e && !less()) e.animate([{ clipPath: 'inset(-12px 100% -12px -12px)' }, { clipPath: 'inset(-12px -12px -12px -12px)' }], { duration: 1300, delay: 160, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'backwards' }); }, []);
  // losses are drawn downwards from today's zero; when the hedge makes more than the book loses, its line rises above it
  const N0 = h.book.map((x) => -x), N1 = h.book.map((x, i) => -(x + h.made[i])), top = Math.min(0, ...N1, ...N0), low = Math.max(1, ...N0, ...N1), yy = (x: number) => 6 + ((x - top) / (low - top)) * 198, P = (L: number[]) => A.map((q, k) => (k ? 'L' : 'M') + q * 50 + ' ' + yy(L[k]).toFixed(1)).join('');
  const v0 = at(N0, a), v1 = at(N1, a), y0 = yy(v0), y1 = yy(v1), up = Math.min(y0, y1), dn = Math.max(y0, y1);
  const move = (e: PointerEvent) => { const r = ch.current?.getBoundingClientRect(); if (r) setA(Math.round(Math.max(1, Math.min(20, ((e.clientX - r.left) / r.width) * 20)) * 2) / 2); };
  const v = {
    X: { t: HT[z], long: words(h.long), k: h.k, kc: z === 'on' ? '#8B8E95' : Y, go: start ? 0.14 : 0.3, da: start ? '1 7' : '0', R: h.R.map((q) => ({ l: q[0], v: words(q[1]), s: words(q[2]) })) }, shut: onClose, tk: h.tk,
    C: { a: `${a}%`, av: a, n: usd(-(start ? v0 : v1), true), o: usd(-(start ? v1 : v0), true), ol: start ? 'with the hedge on' : 'without the hedge', g: usd(v0 - v1, true), gc: 'rgba(0,236,160,.6)', d0: P(N0), d1: P(N1), ar: `${P(N1)}${A.slice().reverse().map((q, k) => `L${q * 50} ${yy(N0[8 - k]).toFixed(1)}`).join('')}Z`, x: `${a * 5}%`, y1: `${(y1 / 2.1).toFixed(2)}%`, y0: `${(y0 / 2.1).toFixed(2)}%`, yt: `${(up / 2.1).toFixed(2)}%`, gh: `${((dn - up) / 2.1).toFixed(2)}%`, gm: `${((y0 + y1) / 4.2).toFixed(2)}%`, gt: a > 17 ? 'translate(calc(-100% - 14px),-50%)' : 'translate(14px,-50%)' },
    SG: h.stay ? null : Array.from({ length: 20 }, (_, k) => (start || (z !== 'close' && k < h.gone) ? 'rgba(255,255,255,.12)' : z === 'close' ? 'rgba(255,255,255,.3)' : c)),
    TX: [0, 5, 10, 15, 20].map((q) => ({ l: q ? `\u2212${q}%` : `${h.tk} now`, x: `${q * 5}%`, tf: q === 0 ? 'none' : q === 20 ? 'translateX(-100%)' : 'translateX(-50%)' })),
    chRef: ch, pd: (e: PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }, pm: (e: PointerEvent) => { if (e.pointerType === 'mouse' || e.buttons) move(e); },
    kd: (e: KeyboardEvent) => { const d = { ArrowLeft: -0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowUp: 0.5 }[e.key]; if (d) { e.preventDefault(); setA((q) => Math.max(1, Math.min(20, q + d))); } },
  };
  return (
    <div className="hi" data-no-motion="" style={{ height: '100%', fontVariantNumeric: 'tabular-nums', WebkitFontSmoothing: 'antialiased' }}>
            <span aria-hidden="true" style={{ position: "absolute", left: "50%", top: "10px", width: "40px", height: "4px", marginLeft: "-20px", borderRadius: "2px", background: "rgba(255,255,255,.18)" }} />
            <div style={{ display: "flex", flexDirection: "column", height: "100%", paddingTop: "36px", paddingBottom: "40px" }} className="hi-w">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: "24px", lineHeight: "32px", fontWeight: "600", letterSpacing: "-.02em" }}>{v.X.t}</span>
                <button type="button" onClick={v.shut} aria-label="Close" style={{ width: "36px", height: "36px", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", background: "#25262A" }}>
                  <svg width="14" height="14" viewBox="0 0 14 14" style={{ display: "block" }}>
                    <path d="M2 2l10 10M12 2L2 12" stroke="#E4E5E8" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              <p style={{ margin: "6px 0 32px", fontSize: "18px", lineHeight: "26px", color: "#AEB1B8" }}>{v.X.long}</p>
              <div aria-label="With and without the hedge" style={{ display: "grid", gridTemplateColumns: "320px minmax(0,1fr)", gap: "40px", flex: "1", minHeight: "0", margin: "0" }}>
                <div style={{ display: "flex", flexDirection: "column", minWidth: "0" }}>
                  <span style={{ fontSize: "15px", lineHeight: "20px" }} className="hi-m">{`If ${v.tk} falls `}{v.C.a}{" in a day"}</span>
                  <span style={{ fontSize: "52px", lineHeight: "58px", fontWeight: "600", letterSpacing: "-.04em" }}>{v.C.n}</span>
                  <span style={{ fontSize: "15px", lineHeight: "22px" }} className="hi-m">{v.C.o}{" "}{v.C.ol}</span>
                  <span style={{ marginTop: "auto", paddingTop: "20px", fontSize: "15px", lineHeight: "20px", color: v.X.kc }}>{v.X.k}</span>
                  {v.SG && <span style={{ marginTop: "12px" }} className="hi-seg">
                    {v.SG.map((g: any, _i: number) => <Fragment key={_i}>
                      <span style={{ background: g }} />
                    </Fragment>)}
                  </span>}
                </div>
                <div ref={v.chRef} role="slider" tabIndex={0} aria-label={`How far ${v.tk} falls`} aria-valuetext={`${v.C.a}, ${v.C.n}`} aria-valuenow={v.C.av} aria-valuemin={0} aria-valuemax={20} onPointerDown={v.pd} onPointerMove={v.pm} onKeyDown={v.kd} style={{ position: "relative", height: "100%", minHeight: "200px" }} className="hi-ch">
                  <div style={{ position: "absolute", left: "0", right: "0", top: "0", bottom: "34px" }}>
                    <svg viewBox="0 0 1000 210" preserveAspectRatio="none" aria-hidden="true" style={{ position: "absolute", left: "0", top: "0", width: "100%", height: "100%", overflow: "visible" }}>
                      <defs>
                        <linearGradient id="hiG" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0" stopColor="#00ECA0" stopOpacity=".02" />
                          <stop offset="1" stopColor="#00ECA0" stopOpacity={v.X.go} />
                        </linearGradient>
                      </defs>
                      <path d={v.C.ar} fill="url(#hiG)" />
                      <path d={v.C.d0} style={{ fill: "none", stroke: "#8B8E95", strokeWidth: "2" }} vectorEffect="non-scaling-stroke" />
                      <path d={v.C.d1} style={{ fill: "none", stroke: "#E4E5E8", strokeWidth: "2.6", strokeLinecap: "round", strokeDasharray: v.X.da }} vectorEffect="non-scaling-stroke" />
                    </svg>
                    <span aria-hidden="true" style={{ position: "absolute", left: v.C.x, top: v.C.yt, width: "2px", height: v.C.gh, marginLeft: "-1px", background: v.C.gc }} />
                    <span aria-hidden="true" style={{ position: "absolute", left: v.C.x, top: v.C.y1, width: "14px", height: "14px", margin: "-7px 0 0 -7px", borderRadius: "50%", background: "#E4E5E8", boxShadow: "0 0 0 5px rgba(228,229,232,.14)" }} />
                    <span aria-hidden="true" style={{ position: "absolute", left: v.C.x, top: v.C.y0, width: "8px", height: "8px", margin: "-4px 0 0 -4px", borderRadius: "50%", background: "#8B8E95" }} />
                    <span style={{ position: "absolute", left: v.C.x, top: v.C.gm, transform: v.C.gt, fontSize: "15px", lineHeight: "20px", fontWeight: "600", whiteSpace: "nowrap", color: "#00ECA0" }}>{v.C.g}</span>
                  </div>
                  {(v.TX || []).map((t: any, _i: number) => <Fragment key={_i}>
                    <span style={{ position: "absolute", left: t.x, bottom: "0", transform: t.tf, fontSize: "13px", lineHeight: "18px" }} className="hi-m">{t.l}</span>
                  </Fragment>)}
                </div>
              </div>
              <div style={{ flex: "none", marginTop: "32px", display: "grid", gridTemplateColumns: "repeat(4,minmax(0,1fr))", gap: "24px", paddingTop: "24px", borderTop: "1px solid rgba(255,255,255,.08)" }}>
                {(v.X.R || []).map((r: any, _i: number) => <Fragment key={_i}>
                  <span style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <span style={{ fontSize: "13px", lineHeight: "18px" }} className="hi-m">{r.l}</span>
                    <span style={{ fontSize: "24px", lineHeight: "30px", fontWeight: "600", letterSpacing: "-.02em" }}>{r.v}</span>
                    <span style={{ fontSize: "13px", lineHeight: "18px" }} className="hi-m">{r.s}</span>
                  </span>
                </Fragment>)}
              </div>
            </div>
    </div>
  );
}
