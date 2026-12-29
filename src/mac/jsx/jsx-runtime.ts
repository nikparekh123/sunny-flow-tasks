// What the Mac's build uses in place of React's own: the same, with the Mac's text sizes (look.ts).
import { Fragment, jsx as one, jsxs as many } from 'react/jsx-runtime';
import { look } from './look';
type P = Record<string, unknown>;
export { Fragment };
/** A picture's own title is a little word under the mouse too: its label says the same. */
const no = (t: any) => t === 'title';
export const jsx = (t: any, p: P, k?: string) => no(t) ? one(Fragment, {}, k) : one(t, typeof t === 'string' ? look(t, p) : p, k), jsxs = (t: any, p: P, k?: string) => many(t, typeof t === 'string' ? look(t, p) : p, k);
