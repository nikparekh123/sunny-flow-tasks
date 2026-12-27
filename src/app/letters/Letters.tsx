// The two letters, The Morning and The Weekend, shown the way a mail program shows them (design package of 27 Dec 2026,
// file 09). Each one is the real email, in a frame of its own that cannot run anything. Nothing is sent from here.
// Yours and Client: an owner sees both copies; a login with one book sees only its own.
import { useLayoutEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { usePage } from '../lib/data';
import { useApp, type Acct } from '../lib/state';
import { useCss } from '../ui/style';
import sun from './sun-paper.png?inline';

const CSS = `body:has(.nl){background:#0C0D0E}
.nl{min-height:100vh;width:max-content;box-sizing:border-box;padding:40px 48px 80px;background:#0C0D0E;color:#E4E5E8;font-family:'Inter',system-ui,sans-serif;-webkit-font-smoothing:auto}
.nl button{all:unset;cursor:pointer;box-sizing:border-box;padding:9px 18px;border-radius:999px;font-size:14px;line-height:20px;font-weight:500;color:#AEB1B8}.nl button[aria-pressed=true]{background:#E4E5E8;color:#101113}.nl button:focus-visible{outline:2px solid #E4E5E8;outline-offset:2px}
.nl-t{display:flex;align-items:center;gap:28px;min-height:44px;margin-bottom:32px}.nl-t h1{margin:0;font-size:24px;line-height:30px;font-weight:600;letter-spacing:-.02em}.nl-w{display:flex;padding:3px;border-radius:999px;background:#1A1B1E}
.nl-r{display:flex;gap:40px;align-items:flex-start}.nl-r[aria-hidden=true]{position:absolute;visibility:hidden;height:0;overflow:hidden}
.nl-f{flex:none;width:640px;border-radius:16px;overflow:hidden;background:#fff}.nl-h{padding:20px 24px 16px;color:#202124;font-family:Arial,sans-serif;font-size:20px;line-height:26px}.nl-h p{display:flex;justify-content:space-between;margin:8px 0 0;font-size:13px;line-height:18px;color:#5F6368}.nl-h b{color:#202124}
.nl-f iframe{display:block;width:100%;border:0;background:#EFEBE2}.nl-e{height:900px;padding:28px 20px;box-sizing:border-box;background:#EFEBE2}.nl-e i{display:block;height:100%;border-radius:20px;background:#FBF9F4}.nl-h u{display:block;border-radius:4px;background:#ECEDEF}
@media (max-width:760px){.nl{width:auto;padding:24px 16px 48px}.nl-t{justify-content:space-between}.nl-r{flex-direction:column}.nl-f{width:100%}}`;

interface Mail { id: string; kind: string; at: string; subject: string; html: string }
const SITE = 'https://sunnyfi.co', tall = new Map<string, number>();   // each letter's own height, so a second look never jumps
/** The email as it will be sent, with its picture from here and its links to this site, each in a tab of its own. */
const shown = (h: string) => h.split(`${SITE}/email/sun-paper.png`).join(sun).split(`href="${SITE}"`).join(`href="${location.origin}"`).replace('<head>', '<head><base target="_blank">');

function Letter({ m, who }: { m: Mail; who: string }) {
  const ref = useRef<HTMLIFrameElement>(null), k = `${who}/${m.id}`, [h, setH] = useState(tall.get(k) ?? (m.kind === 'code' ? 560 : 2600));
  const fit = () => { const n = Math.ceil(ref.current?.contentDocument?.body?.getBoundingClientRect().height ?? 0); if (n > 100) { tall.set(k, n); setH(n); } };
  // a phone turned on its side gives the letter another width, so another height
  useLayoutEffect(() => { const f = ref.current; if (!f) return; const o = new ResizeObserver(fit); o.observe(f); return () => o.disconnect(); }, []);
  return (
    <article className="nl-f" aria-label={m.subject}>
      <div className="nl-h">{m.subject}<p><span><b>Sunny</b> to me</span><span>{m.at}</span></p></div>
      <iframe ref={ref} title={m.subject} sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcDoc={shown(m.html)} onLoad={fit} style={{ height: h }} />
    </article>
  );
}
const Shape = () => <div className="nl-f"><div className="nl-h"><u style={{ width: 380, maxWidth: '80%', height: 26 }} /><u style={{ width: 90, height: 18, marginTop: 8 }} /></div><div className="nl-e"><i /></div></div>;

export default function Letters() {
  useCss('letters', CSS);
  const { acct, accts } = useApp(), { id } = useParams(), owner = accts.includes('S'), both = owner && accts.includes('N');
  // the owner's copy follows the account picked on Home; Nicolay's account is the client's copy
  const mine: Acct = !owner ? 'N' : acct === 'N' ? (accts.includes('T') ? 'T' : 'S') : acct, [client, setClient] = useState(false);
  const a = usePage<{ list: Mail[] }>(mine, 'letters'), b = usePage<{ list: Mail[] }>('N', both ? 'letters' : null);
  const row = (p: { data: { list: Mail[] } | null; missing: boolean }, who: string, on: boolean) => {
    const all = p.data?.list ?? [], one = all.filter((m) => m.id === id), list = one.length ? one : all;
    return <div className="nl-r" key={who} aria-hidden={on ? undefined : true}>{list.length ? list.map((m) => <Letter key={m.id} m={m} who={who} />) : p.missing ? <p style={{ margin: 0, fontSize: 15, lineHeight: '22px', color: '#8B8E95' }}>No letters yet.</p> : (id ? [0] : [0, 1, 2]).map((i) => <Shape key={i} />)}</div>;
  };
  return (
    <main className="nl">
      <div className="nl-t"><h1>Newsletters</h1>
        {both && <div className="nl-w" role="group" aria-label="Whose copy"><button type="button" aria-pressed={!client} onClick={() => setClient(false)}>Yours</button><button type="button" aria-pressed={client} onClick={() => setClient(true)}>Client</button></div>}
      </div>
      {row(a, mine, !client)}{both && row(b, 'N.', client)}
    </main>
  );
}
