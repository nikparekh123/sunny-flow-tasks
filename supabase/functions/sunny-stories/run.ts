/** The three jobs. They ask the outside world, and hand their pages to `save`; where those go is index.ts' business. */
import { calendar, closes, days, facts, fred, openNow, quotes, trades } from './ask.ts';
import { months, plus, type Story, type World } from './base.ts';
import type { Coming } from './coming.ts';
import { FUNDS, marketPage, MEMBERS, nowPage, pickMarket, pickNow, SERIES, type View } from './make.ts';
import { add, nextBig, type Open } from './open.ts';

/** What it remembers from one day to the next: the companies he may add, what business each company is in, the open contracts and the coming numbers. */
export interface Kept { list: string[]; ind: Record<string, string>; open: Record<string, Open>; cal: Coming[] }
export interface Db {
  holdings: { book_id: string; ticker: string; leg: string; value: number | null }[]; companies: { ticker: string; name: string; kind: string | null }[]; events: Coming[]; kept: Kept;
  /** the FRED key, for the calendar only */ fredKey: string;
  save(page: string, rows: { id: View['id']; data: unknown }[]): Promise<number>; keep(k: Kept): Promise<void>;
}
export function views(db: Db): View[] {
  const H = db.holdings.filter((h) => h.leg !== 'hedge'), of = (B: string[]) => { const own: Record<string, number> = {}, held = new Set<string>(); for (const h of H) if (B.includes(h.book_id)) { held.add(h.ticker); if ((h.leg === 'shares' || h.leg === 'calls_bought') && Number(h.value) > 0) own[h.ticker] = (own[h.ticker] ?? 0) + Number(h.value); } return { held: [...held], own }; };
  const all = new Set(H.map((h) => h.ticker)), list = db.kept.list.filter((t) => !all.has(t)), S = of(['S']), N = of(['N']), T = of(['S', 'N']);
  // Nicolay's own login reads view N: nothing from the other account and nothing from the list may be in it
  return [{ id: 'S', ...S, list: db.kept.list.filter((t) => !S.held.includes(t)) }, { id: 'N', ...N, list: [] }, { id: 'T', ...T, list }];
}
async function world(db: Db, V: View[]): Promise<World> {
  const names = Object.fromEntries(db.companies.map((c) => [c.ticker, c.name])), T = [...new Set([...db.companies.filter((c) => c.kind !== 'private').map((c) => c.ticker), ...V.flatMap((v) => [...v.held, ...v.list]), ...MEMBERS, ...FUNDS])], Q = await quotes(T);
  if (!Q.day || Object.keys(Q.q).length < T.length * 0.8) throw new Error(`only ${Object.keys(Q.q).length} of ${T.length} prices came`);
  return { day: Q.day, q: Q.q, y: {}, names: { ...Q.names, ...names }, ind: db.kept.ind };
}
/** After the close, and once more in the early morning when the evening's reports are in. */
export async function market(db: Db) {
  const V = views(db), w = await world(db, V), near = [...new Set(V.flatMap((v) => [...v.held, ...v.list]))], T = [...new Set([...near, ...MEMBERS])], x = nextBig(w.day), held = [...new Set([...V.flatMap((v) => v.held), 'SPY', 'QQQ'])];
  const [y, F, fr, O] = await Promise.all([closes([...new Set([...T, ...FUNDS])], w.day), facts(T), fred(SERIES, months(w.day, -27)), openNow(held, x).catch(() => ({}))]); w.y = y;
  const open = add(db.kept.open, w.day, x, O), P = V.map((v) => pickMarket(w, v)), more = [...new Set(P.flat().flatMap((s) => s.syms))].filter((t) => !w.y[t]); Object.assign(w.y, await closes(more, w.day));
  const E = [...db.events, ...db.kept.cal.filter((c) => !db.events.some((e) => e.cat === c.cat))], R = V.map((v, i) => ({ id: v.id, data: { day: w.day, S: marketPage(w, v, P[i], F, open, E, fr) } }));
  await db.keep({ ...db.kept, open });
  return { day: w.day, wrote: await db.save('market', R), stories: R.map((r) => r.data.S.length), facts: Object.keys(F).length, fred: Object.keys(fr).length, open: Object.keys(O).length };
}
/** Every quarter of an hour while the market is open. */
export async function now(db: Db) {
  const V = views(db), w = await world(db, V), P = V.map((v) => pickNow(w, v)), D = await days([...new Set(P.flat().flatMap((s) => s.syms))], w.day), R = V.map((v, i) => ({ id: v.id, data: { day: w.day, S: nowPage(w, v, P[i], D) as Story[] } }));
  return { day: w.day, wrote: await db.save('marketnow', R), stories: R.map((r) => r.data.S.length) };
}
/** Once a week: what business the new companies are in, and the coming numbers of the next two months. */
export async function week(db: Db, day: string) {
  const bad: string[] = [];
  const T = db.companies.filter((c) => c.kind === 'stock' && !db.kept.ind[c.ticker]).map((c) => c.ticker).slice(0, 400), [I, cal] = await Promise.all([trades(T), db.fredKey ? calendar(db.fredKey, day, plus(day, 60), bad) : Promise.resolve([])]);
  await db.keep({ ...db.kept, ind: { ...db.kept.ind, ...I }, cal: cal.length ? cal.map(({ d, t, cat }) => ({ d, t, cat })) : db.kept.cal });
  return { asked: T.length, found: Object.keys(I).length, cal: cal.length, ...(bad.length ? { bad } : {}) };
}
