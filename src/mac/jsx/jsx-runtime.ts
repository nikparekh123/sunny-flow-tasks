// What the Mac's build uses in place of React's own: the same, with the Mac's text sizes (look.ts).
import { Fragment, jsx as one, jsxs as many } from 'react/jsx-runtime';
import { look } from './look';
type P = Record<string, unknown>;
export { Fragment };
export const jsx = (t: any, p: P, k?: string) => one(t, typeof t === 'string' ? look(t, p) : p, k), jsxs = (t: any, p: P, k?: string) => many(t, typeof t === 'string' ? look(t, p) : p, k);
