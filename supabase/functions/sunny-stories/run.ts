/** The three jobs. They ask the outside world, and hand their pages to `save`; where those go is index.ts' business. */
import { calendar, closes, days, facts, fred, openNow, quotes, trades } from './ask.ts';
import { months, plus, type Story, type World } from './base.ts';
import type { Coming } from './coming.ts';
import { FUNDS, marketPage, MEMBERS, nowPage, pickMarket, pickNow, SERIES, type View } from './make.ts';
import { MORE } from './numbers.ts';
import { add, nextBig, type Open } from './open.ts';
import { NOTHING, type Own, type Past, priced, type Shelf, shelve, tell, withToday } from './voice.ts';

/** What it remembers from one day to the next: the companies he plans to buy, what business each company is in, the open contracts and the coming numbers. */
export interface Kept { list: string[]; ind: Record<string, string>; open: Record<string, Open>; cal: Coming[] }
export interface Db {
  holdings: Own[]; /** for the words: what was sold and made, and the companies' own records */ past?: Past; companies: { ticker: string; name: string; kind: string | null }[]; events: Coming[]; kept: Kept;
  /** the FRED key, for the calendar only */ fredKey: string;
  save(page: string, rows: { id: View['id']; data: unknown }[]): Promise<number>; keep(k: Kept): Promise<void>;
  /** the year of closes the minute job reads its habits and streaks from */ shelf?: { get(): Promise<Shelf | null>; put(s: Shelf): Promise<unknown> };
}
/** No sentence is worth a page: when the words fail, the stories go out as they were, and the log says why. */
function worded<T>(f: () => T, plain: T): T { try { return f(); } catch (e) { console.error('words', (e as Error).message); return plain; } }
export function views(db: Db): View[] {
  const H = db.holdings.filter((h) => h.leg !== 'hedge'), of = (id: View['id'], B: string[]): View => { const held = [...new Set(H.filter((h) => B.includes(h.book_id)).map((h) => h.ticker))]; return { id, held, list: id === 'N' ? [] : db.kept.list.filter((t) => !held.includes(t)) }; };
  // Nicolay's own login reads view N: nothing from the other account and nothing from the list may be in it
  return [of('S', ['S']), of('N', ['N']), of('T', ['S', 'N'])];
}
async function world(db: Db, V: View[]): Promise<World> {
  const names = Object.fromEntries(db.companies.map((c) => [c.ticker, c.name])), T = [...new Set([...db.companies.filter((c) => c.kind !== 'private').map((c) => c.ticker), ...V.flatMap((v) => [...v.held, ...v.list]), ...MEMBERS, ...FUNDS])], Q = await quotes(T);
  if (!Q.day || Object.keys(Q.q).length < T.length * 0.8) throw new Error(`only ${Object.keys(Q.q).length} of ${T.length} prices came`);
  return { day: Q.day, q: Q.q, y: {}, names: { ...Q.names, ...names }, ind: db.kept.ind };
}
/** The symbols of each story, in the order of its lines. */
const symsOf = (P: { id: string; syms: string[] }[]) => Object.fromEntries(P.map((s) => [s.id, s.syms]));
/** After the close, and once more in the early morning when the evening's reports are in. */
export async function market(db: Db) {
  const V = views(db), w = await world(db, V), near = [...new Set(V.flatMap((v) => [...v.held, ...v.list]))], T = [...new Set([...near, ...MEMBERS])], x = nextBig(w.day), held = [...new Set([...V.flatMap((v) => v.held), 'SPY', 'QQQ'])];
  const [y, F, fr, O] = await Promise.all([closes([...new Set([...T, ...FUNDS])], w.day), facts([...new Set(V.flatMap((v) => v.held))]), fred([...new Set([...SERIES, ...MORE])], months(w.day, -27)), openNow(held, x).catch(() => ({}))]); w.y = y;
  const open = add(db.kept.open, w.day, x, O), P = V.map((v) => pickMarket(w, v)), more = [...new Set(P.flat().flatMap((s) => s.syms))].filter((t) => !w.y[t]); Object.assign(w.y, await closes(more, w.day));
  const E = [...db.events, ...db.kept.cal.filter((c) => !db.events.some((e) => e.cat === c.cat))], S = V.map((v, i) => marketPage(w, v, P[i], F, open, E, fr)), Pr = priced(w, w.y), R = V.map((v, i) => ({ id: v.id, data: { day: w.day, ...worded(() => tell(v, S[i], { P: Pr, w, holdings: db.holdings, past: db.past ?? NOTHING, open, fr, cal: E, syms: symsOf(P[i]) }), { S: S[i], more: [] as Story[] }) } }));
  await db.keep({ ...db.kept, open }); await db.shelf?.put(shelve(w.y, w.day)).catch((e) => console.error('closes', (e as Error).message));
  return { day: w.day, wrote: await db.save('market', R), worded: R.map((r) => r.data.S.filter((s) => s.v).length + r.data.more.length), stories: R.map((r) => r.data.S.length), facts: Object.keys(F).length, fred: Object.keys(fr).length, open: Object.keys(O).length };
}
/** Every quarter of an hour while the market is open. */
export async function now(db: Db) {
  const V = views(db), w = await world(db, V), P = V.map((v) => pickNow(w, v)), [D, sh] = await Promise.all([days([...new Set(P.flat().flatMap((s) => s.syms))], w.day), db.shelf ? db.shelf.get().catch(() => null) : null]), y = withToday(sh, w), Pr = y && priced(w, y);
  const R = V.map((v, i) => { const S = nowPage(w, P[i], D) as Story[]; return { id: v.id, data: { day: w.day, S: Pr ? worded(() => tell(v, S, { P: Pr, w, holdings: db.holdings, past: db.past ?? NOTHING, open: {}, fr: {}, cal: [], syms: symsOf(P[i]) }).S, S) : S } }; });
  return { day: w.day, wrote: await db.save('marketnow', R), worded: R.map((r) => r.data.S.filter((s) => s.v).length), stories: R.map((r) => r.data.S.length) };
}
/** Once a week: what business the new companies are in, and the coming numbers of the next two months. */
export async function week(db: Db, day: string) {
  const bad: string[] = [];
  const T = db.companies.filter((c) => c.kind === 'stock' && !db.kept.ind[c.ticker]).map((c) => c.ticker).slice(0, 400), [I, cal] = await Promise.all([trades(T), db.fredKey ? calendar(db.fredKey, day, plus(day, 60), bad) : Promise.resolve([])]);
  await db.keep({ ...db.kept, ind: { ...db.kept.ind, ...I }, cal: cal.length ? cal.map(({ d, t, cat }) => ({ d, t, cat })) : db.kept.cal });
  return { asked: T.length, found: Object.keys(I).length, cal: cal.length, ...(bad.length ? { bad } : {}) };
}
