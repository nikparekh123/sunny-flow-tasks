// The hedge beside the tabs (design: Hedge Pill): all there is of it while it is fine. A press opens the sheet.
import { useCss } from '../ui/style';
import type { HedgeD } from './CardData';

export const HI = `.hi button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.hi button:focus-visible{outline:2px solid #E4E5E8;outline-offset:2px;border-radius:14px}.hi-w{max-width:1440px;margin:0 auto;padding:0 48px;box-sizing:border-box}.hi-m{color:#8B8E95}
.hi-seg{display:flex;gap:3px;height:6px}.hi-seg span{flex:1;border-radius:3px}
@keyframes hiDrop{from{transform:translate(-50%,-90px)}to{transform:translate(-50%,0)}}.hi-dr{animation:hiDrop .55s cubic-bezier(.2,1.1,.3,1) .5s both}
.hi-ch{touch-action:none;cursor:ew-resize}@media (prefers-reduced-motion:reduce){.hi-dr{animation:none}}`;
export const HT: Record<HedgeD['z'], string> = { on: 'Hedge on', drift: 'Hedge has drifted', start: 'Put the hedge on', close: 'Close the hedge' };
export function HedgePill({ z, onOpen }: { z: HedgeD['z']; onOpen: () => void }) {
  useCss('sundial-hi', HI);
  const v = { t: HT[z], c: z === 'on' ? '#00ECA0' : '#FFF000', go: onOpen };
  return (
      <>
      <div style={{ fontFamily: "'Inter',system-ui,-apple-system,sans-serif", fontVariantNumeric: "tabular-nums", WebkitFontSmoothing: "antialiased", color: "#E4E5E8" }} className="hi">
        <button type="button" aria-haspopup="dialog" onClick={v.go} style={{ display: "flex", alignItems: "center", gap: "9px", height: "40px", padding: "0 16px", borderRadius: "999px", background: "#1A1B1E", boxShadow: "inset 0 0 0 1px rgba(255,255,255,.07)", fontSize: "15px", lineHeight: "20px", fontWeight: "500", whiteSpace: "nowrap" }}>
          <span aria-hidden="true" style={{ width: "8px", height: "8px", borderRadius: "50%", background: v.c }} />{v.t}
        </button>
      </div>
      </>
  );
}
