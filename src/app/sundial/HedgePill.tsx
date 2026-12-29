// What the hedge is called in each state, and the look its sheet and its note share.
import type { HedgeD } from './CardData';

export const HI = `.hi button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.hi button:focus-visible{outline:2px solid #E4E5E8;outline-offset:2px;border-radius:14px}.hi-w{max-width:1440px;margin:0 auto;padding:0 48px;box-sizing:border-box}.hi-m{color:#8B8E95}
.hi-seg{display:flex;gap:3px;height:6px}.hi-seg span{flex:1;border-radius:3px}
@keyframes hiDrop{from{transform:translate(-50%,-90px)}to{transform:translate(-50%,0)}}.hi-dr{animation:hiDrop .55s cubic-bezier(.2,1.1,.3,1) .5s both}
.hi-ch{touch-action:none;cursor:ew-resize}@media (prefers-reduced-motion:reduce){.hi-dr{animation:none}}`;
export const HT: Record<HedgeD['z'], string> = { on: 'Hedge on', drift: 'Hedge has drifted', start: 'Put the hedge on', close: 'Close the hedge' };
