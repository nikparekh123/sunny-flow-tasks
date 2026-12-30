// The login (design package of 27 Dec 2026, file 08): the email, then he approves it on his phone, where the same two digit
// number shows. Until a computer can hold a backup (Touch ID, Later.tsx), the emailed code of the phone's login stays behind
// a small link: 6 digits, 10 minutes, 5 tries, 30 seconds before it can be sent again.
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { warm } from '../lib/data';
import { start } from '../lib/days';
import { signOut, useSession } from '../lib/session';
import { every, get } from '../lib/state';
import { useCss } from '../ui/style';
import { checkCode, sendCode } from './code';
import { Approve } from './Later';
import { askPhone, phoneSaid, type Asked } from './phone';
import { OpenLogo, shine, useDark } from '../ui/Logo';

// the logo's colors, gold by day and white and blue at night, only on what matters: the button, the number, the field he is in, the dot that waits
const CSS = `.lg{--g:${shine(false)};--l:#FFC421}.lg.nt{--g:${shine(true)};--l:#A9B9FF}
.lg *{box-sizing:border-box}.lg button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent}.lg button:focus-visible{outline:2px solid #E4E5E8;outline-offset:3px;border-radius:8px}
.lg{position:relative;display:flex;flex-direction:column;height:100vh;height:100dvh;min-height:520px;overflow-y:auto;background:#101113;color:#E4E5E8;font-family:'Inter',system-ui,-apple-system,sans-serif;-webkit-font-smoothing:antialiased}
.lg-t{flex:none;width:100%;max-width:1440px;height:80px;margin:0 auto;padding:0 48px;display:flex;align-items:center;justify-content:space-between}.lg .lg-bk{display:flex;align-items:center;height:44px;font-size:15px;line-height:20px;color:#AEB1B8;transition:color .2s}.lg .lg-bk:hover{color:#E4E5E8}
.lg-c{width:calc(100% - 32px);max-width:440px;margin:max(12px,calc(50vh - 344px)) auto auto;padding:40px;border-radius:20px;background:#1A1B1E}.lg-c h1{margin:0;font-size:24px;line-height:30px;font-weight:600;letter-spacing:-.02em}.lg-c h1+p{margin:8px 0 0;font-size:15px;line-height:22px;color:#AEB1B8;text-wrap:balance}
.lg-l{display:block;margin-top:20px;font-size:14px;line-height:20px;font-weight:500;color:#AEB1B8}.lg-i{display:flex;align-items:center;height:52px;margin-top:8px;border-radius:12px;background:#222327;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);transition:box-shadow .15s}.lg-i:focus-within{box-shadow:inset 0 0 0 1.5px var(--l)}.lg-i input{all:unset;box-sizing:border-box;font-family:inherit;font-variant-numeric:tabular-nums}.lg-i input{flex:1;min-width:0;height:52px;padding:0 16px;font-size:16px;color:#E4E5E8}.lg-i input::placeholder{color:#74777E}.lg-i input:-webkit-autofill{-webkit-text-fill-color:#E4E5E8;-webkit-box-shadow:inset 0 0 0 99px #222327;border-radius:12px}.lg .lg-i input:focus-visible,.lg .lg-d input:focus-visible{outline:none!important}
.lg .lg-g{display:flex;align-items:center;justify-content:center;width:100%;height:52px;margin-top:28px;border-radius:12px;background:var(--g);color:#101113;font-size:16px;font-weight:600;transition:opacity .2s}.lg-no b{font-weight:600;background:var(--g);-webkit-background-clip:text;background-clip:text;color:transparent}.lg .lg-g:hover{opacity:.9}.lg .lg-g:focus-visible{border-radius:12px}
.lg-e{min-height:28px;margin-top:8px;padding-bottom:8px;font-size:14px;line-height:20px;color:#D0868A}.lg-no{margin-top:28px;height:120px;border-radius:16px;background:#222327;display:flex;align-items:center;justify-content:center;font-size:56px;line-height:64px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}.lg-w{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:20px;font-size:14px;line-height:20px;color:#AEB1B8}.lg-w span{width:7px;height:7px;border-radius:50%;background:var(--l);animation:lgP 1.8s ease-in-out infinite}@keyframes lgP{0%,100%{opacity:.25}50%{opacity:1}}@media (prefers-reduced-motion:reduce){.lg-w span{animation:none}}
.lg-r{display:flex;justify-content:space-between;gap:8px 20px;flex-wrap:wrap;margin-top:12px}.lg .lg-k{padding:8px 0;font-size:14px;line-height:20px;color:#AEB1B8;transition:color .2s}.lg .lg-k:hover{color:#E4E5E8}
.lg-n{margin:24px 0 0;padding-top:20px;border-top:1px solid rgba(255,255,255,.08);font-size:13px;line-height:20px;color:#8B8E95;text-wrap:balance}.lg-f{flex:none;width:100%;max-width:1440px;margin:0 auto;padding:20px 48px 24px;font-size:12px;line-height:16px;color:#8B8E95}
.lg-d{position:relative;display:grid;grid-template-columns:repeat(6,1fr);gap:8px;margin-top:28px}.lg-d span{display:flex;align-items:center;justify-content:center;height:58px;border-radius:14px;background:#222327;box-shadow:inset 0 0 0 1px rgba(255,255,255,.1);font-size:24px;font-weight:600;font-variant-numeric:tabular-nums;transition:box-shadow .15s}.lg-d:focus-within .on{box-shadow:inset 0 0 0 1.5px var(--l)}.lg-d input{all:unset;position:absolute;inset:0;width:100%;height:100%;font-size:20px;opacity:0;cursor:text}
@media (max-width:760px){.lg-t,.lg-f{padding-left:24px;padding-right:24px}.lg-c{padding:28px 24px;margin:12px auto auto}}`;

const N = 6, WAIT = 30;
const SAY = {
  wrong: 'That code isn’t right. Try again.',
  network: 'We can’t reach Sunny. Check your internet and try again.',
  many: 'Too many tries. Wait a few minutes and try again.',
  unknown: 'Something went wrong on our side. Try again in a few minutes.',
};
export default function Login() {
  useCss('lg', CSS);
  const nav = useNavigate(), who = useSession(), no = useSearchParams()[0].get('denied') === '1';
  const [step, setStep] = useState<'email' | 'phone' | 'code' | 'in'>('email'), [ask, setAsk] = useState<Asked | null>(null), [over, setOver] = useState(false), [psay, setPsay] = useState('');
  const [email, setEmail] = useState(''), [code, setCode] = useState(''), [er, setEr] = useState(''), [busy, setBusy] = useState(false), [late, setLate] = useState(false), [left, setLeft] = useState(0);
  const em = useRef<HTMLInputElement>(null), cd = useRef<HTMLInputElement>(null), wrong = useRef(0), asked = useRef(0), mine = useRef(false), soon = useRef(0), live = useRef(true), seen = useRef(who);
  seen.current = who;
  useEffect(() => { live.current = true; const t = setTimeout(() => setLate(true), 1500); return () => { live.current = false; clearTimeout(t); clearTimeout(soon.current); }; }, []);

  // already signed in: straight to Home. Signed in here just now: "You're logged in" stays 2 seconds, so the logo can open all the way, while Home loads behind it
  useEffect(() => { if (who === 'in' && !mine.current) nav(start(), { replace: true }); }, [who, nav]);
  useEffect(() => {
    if (step !== 'in') return;
    void import('../Shell').catch(() => {}); void import('../home/Home').catch(() => {});
    const t = setTimeout(() => { if (seen.current !== 'denied') nav(start(), { replace: true }); }, 2000);
    return () => clearTimeout(t);
  }, [step, nav]);
  useEffect(() => { if (step === 'in' && who === 'in') warm(every(get()), 'home'); }, [step, who]);
  const card = who === 'denied' || (no && late && who === 'loading') ? 'denied' : who === 'loading' && !late && step === 'email' ? '' : who === 'in' && !mine.current ? '' : step;
  useEffect(() => {
    const e = card === 'email' ? em : card === 'code' ? cd : null, t = setTimeout(() => e?.current?.focus({ preventScroll: true }), 80);
    return () => clearTimeout(t);
  }, [card]);

  useEffect(() => {
    if (!left) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  // the code screen shows at once; only a code that could not be sent brings him back
  const send = async () => {
    const n = ++asked.current;
    setLeft(WAIT);
    const a = await sendCode(email.trim());
    if (!live.current || n !== asked.current || a === 'ok') return;
    setLeft(0); toEmail(a === 'wrong' ? SAY.unknown : SAY[a]);
  };
  const again = () => { if (left || busy) return; clearTimeout(soon.current); wrong.current = 0; setCode(''); setEr(''); void send(); cd.current?.focus({ preventScroll: true }); };
  const toCode = () => { wrong.current = 0; setAsk(null); setCode(''); setEr(''); setStep('code'); void send(); };
  // the phone is asked: the server's number shows here and there
  const toPhone = async (e?: FormEvent) => {
    e?.preventDefault(); if (busy) return;
    if (!/^\S+@\S+\.\S{2,}$/.test(email.trim())) { setEr('Enter your email address.'); em.current?.focus(); return; }
    const n = ++asked.current; setBusy(true); setEr(''); setPsay('');
    const a = await askPhone(email.trim()); if (!live.current || n !== asked.current) return; setBusy(false);
    if (typeof a === 'string') { if (step === 'phone') setPsay(SAY[a === 'many' || a === 'network' ? a : 'unknown']); else setEr(SAY[a === 'many' || a === 'network' ? a : 'unknown']); return; }
    setOver(false); setAsk(a); setStep('phone');
  };
  // every two seconds it asks whether he approved, for as long as the request lasts
  useEffect(() => {
    if (step !== 'phone' || !ask || over) return; let on = true, t: ReturnType<typeof setTimeout>;
    const look = async () => {
      mine.current = true; const a = await phoneSaid(ask.id); if (!on) { return; }
      if (a === 'ok') { try { sessionStorage.removeItem('sunny.story'); } catch { /* nothing kept */ } setAsk(null); setStep('in'); return; }
      mine.current = false; if (a === 'unknown') { setPsay(SAY.unknown); setOver(true); return; }
      if (Date.now() > ask.until + 4000) { setOver(true); return; } t = setTimeout(look, 2000);
    };
    t = setTimeout(look, 2000); return () => { on = false; clearTimeout(t); };
  }, [step, ask, over]);
  const toEmail = useCallback((say = '') => { clearTimeout(soon.current); asked.current++; setBusy(false); setAsk(null); setCode(''); setEr(say); setStep('email'); }, []);
  const check = async (v: string) => {
    clearTimeout(soon.current);
    if (busy) return;
    cd.current?.focus({ preventScroll: true });
    if (v.length < N) { setEr(`Enter all ${N} digits.`); return; }
    setBusy(true); setEr(''); mine.current = true;
    const a = await checkCode(email.trim(), v);
    if (!live.current) return;
    setBusy(false);
    if (a === 'ok') { try { sessionStorage.removeItem('sunny.story'); } catch { /* nothing kept */ } setCode(''); setStep('in'); return; }
    mine.current = false; cd.current?.focus({ preventScroll: true });   // he may have pressed the button
    if (a !== 'wrong') { setEr(SAY[a]); return; }              // not the code's fault: it stays, to try again
    if (++wrong.current >= 5) { toEmail('Too many wrong codes. Please start again.'); return; }
    setCode(''); setEr(SAY.wrong);
  };
  const onCode = (t: string) => {
    if (busy) return;
    const v = t.replace(/\D/g, '').slice(0, N);
    clearTimeout(soon.current); setCode(v); setEr('');
    if (v.length === N && v !== code) soon.current = window.setTimeout(() => { void check(v); }, 320);
  };
  const leave = async () => {
    if (busy) return;
    setBusy(true); setEr('');
    await signOut().catch(() => {});
    const still = (await supabase.auth.getSession().catch(() => null))?.data.session;
    if (!live.current) return;
    setBusy(false); mine.current = false;
    if (still) { setEr(SAY.network); return; }
    toEmail(); nav('/login', { replace: true });
  };

  // the logo opens a little more with every step and with every digit, and it is all open when he is in
  const dark = useDark(), open = card === 'phone' ? 0.3 : card === 'code' ? 0.3 + 0.035 * code.length : card === 'in' ? 1 : 0.14;
  const CARD: Record<string, () => ReactNode> = {
    email: () => (
      <form onSubmit={(e) => { void toPhone(e); }} noValidate>
        <h1>Client login</h1>
        <p>Enter your email, then approve it on your phone.</p>
        <label style={{ marginTop: 28 }} className="lg-l">Email
          <span className="lg-i">
            <input ref={em} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} placeholder="name@example.com" value={email} onChange={(e) => { setEmail(e.target.value); setEr(''); }} aria-invalid={!!er} aria-describedby="lg-e" />
          </span>
        </label>
        <div role="status" id="lg-e" className="lg-e">{er}</div>
        <button type="submit" style={{ marginTop: 12 }} className="lg-g">Continue</button>
      </form>
    ),
    phone: () => (ask ? <Approve id={ask.id} no={ask.no} over={over} say={psay} again={() => { void toPhone(); }} code={toCode} /> : null),
    code: () => (
      <form onSubmit={(e) => { e.preventDefault(); void check(code); }} noValidate>
        <h1>Enter your code</h1>
        <p>If this email is a client’s, a {N} digit code is on its way. It works for 10 minutes.</p>
        <div className="lg-d">
          {Array.from({ length: N }, (_, i) => <span key={i} aria-hidden="true" className={i === Math.min(N - 1, code.length) ? 'on' : undefined}>{code[i] ?? ''}</span>)}
          <input ref={cd} type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code" autoCorrect="off" spellCheck={false} aria-label={`${N} digit code`} aria-invalid={!!er} aria-describedby="lg-e" readOnly={busy} value={code}
            onChange={(e) => onCode(e.target.value)}
            onSelect={(e) => { const t = e.currentTarget, n = t.value.length; if (t.selectionStart === t.selectionEnd && t.selectionEnd !== n) t.setSelectionRange(n, n); }} />
        </div>
        <div role="status" id="lg-e" className="lg-e">{busy ? <div className="lg-w" style={{ justifyContent: 'flex-start', marginTop: 0 }}><span aria-hidden="true" />Checking your code</div> : er}</div>
        <div style={{ marginTop: 4 }} className="lg-r">
          <button type="button" onClick={again} className="lg-k">{left ? `Send again in 0:${String(left).padStart(2, '0')}` : 'Send again'}</button>
          <button type="button" onClick={() => { if (!busy) toEmail(); }} className="lg-k">Use another email</button>
        </div>
        <p className="lg-n">Never share your code. Nobody at Sunny will ask you for it.</p>
      </form>
    ),
    in: () => (
      <div role="status">
        <h1>You’re logged in</h1>
        <p>Opening your account.</p>
      </div>
    ),
    denied: () => (
      <div>
        <h1>No account yet</h1>
        <p>This login isn’t linked to an account. Contact Sunny and we’ll look into it.</p>
        <button type="button" onClick={() => { void leave(); }} className="lg-g">Sign out</button>
        {er && <div role="status" className="lg-e" style={{ paddingBottom: 0 }}>{er}</div>}
      </div>
    ),
  };
  return (
    <div className={dark ? 'lg nt' : 'lg'}>
      <header className="lg-t">
        <span style={{ fontSize: 20, lineHeight: '26px', fontWeight: 600, letterSpacing: '-.02em' }}>Sunny</span>
        <button type="button" onClick={() => nav('/')} className="lg-bk">Back to site</button>
      </header>
      {card ? <main className="lg-c"><OpenLogo size={64} open={open} style={{ marginBottom: 32 }} />{CARD[card]()}</main> : <main style={{ flex: 1 }} />}
      <footer className="lg-f">© 2026 Sunny</footer>
    </div>
  );
}
