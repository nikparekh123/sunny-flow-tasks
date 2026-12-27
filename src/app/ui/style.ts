// Small helpers the pages share: a style string turned into a React style, class names, and hover/active/focus rules.
import type { CSSProperties } from 'react';

const cam = (s: string) => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const kept = new Map<string, CSSProperties>();
/** 'top:8px;color:red' as a React style object (kept, so the same string is parsed once). */
export function css(s: unknown): CSSProperties {
  if (s && typeof s === 'object') return s as CSSProperties;
  const k = String(s ?? '');
  const was = kept.get(k);
  if (was) return was;
  const o: Record<string, string> = {};
  for (const p of k.split(/;(?![^(]*\))/)) {
    const i = p.indexOf(':');
    if (i < 0) continue;
    const n = p.slice(0, i).trim(), v = p.slice(i + 1).trim();
    if (n && v) o[n.startsWith('--') ? n : n.startsWith('-') ? cam(n).replace(/^./, (c) => c.toUpperCase()) : cam(n)] = v;
  }
  if (kept.size > 4000) kept.clear();
  kept.set(k, o as CSSProperties);
  return o as CSSProperties;
}
export const cx = (...a: unknown[]) => a.filter(Boolean).join(' ') || undefined;

const rules = new Map<string, string>();
let sheet: CSSStyleSheet | null = null;
/** A class that carries one hover, active or focus rule (inline styles cannot). */
export function st(kind: 'hover' | 'active' | 'focus', decl: string): string {
  const k = `${kind}|${decl}`, was = rules.get(k);
  if (was) return was;
  const c = `s${kind[0]}${rules.size.toString(36)}`;
  rules.set(k, c);
  if (typeof document !== 'undefined') {
    if (!sheet) { const e = document.createElement('style'); document.head.appendChild(e); sheet = e.sheet; }
    const body = decl.split(';').filter((x) => x.trim()).map((x) => `${x}!important`).join(';');
    sheet?.insertRule(`.${c}:${kind === 'focus' ? 'focus-visible' : kind}{${body}}`, sheet.cssRules.length);
  }
  return c;
}
/** Adds a page's own CSS once. */
const added = new Set<string>();
export function useCss(id: string, text: string) {
  if (typeof document === 'undefined' || added.has(id)) return;
  added.add(id);
  const e = document.createElement('style');
  e.dataset.for = id;
  e.textContent = text;
  document.head.appendChild(e);
}
