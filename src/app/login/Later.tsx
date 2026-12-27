// Finished screens that wait for the phone app (design package of 27 Dec 2026, file 08): approve on the phone, Touch ID,
// and the backup offered once after the first approval. Nothing on the site opens them yet. When the phone can approve,
// Login.tsx shows <Approve> after the email in place of the code. The number comes from the server, new each time.
import { useEffect, useState } from 'react';

const Finger = () => (
  <div className="lg-no">
    <svg aria-hidden="true" width="56" height="56" viewBox="0 0 24 24" style={{ display: 'block', fill: 'none', stroke: '#E4E5E8', strokeWidth: 1.3, strokeLinecap: 'round' }}>
      <path d="M12 10.500a1.800 1.800 0 0 1 1.800 1.800c0 3.200-.5 5.700-1.500 8.200M9 20c.9-2.200 1.300-4.700 1.300-7.500M8.200 9.600A4.800 4.800 0 0 1 16.800 12.300c0 2.400-.2 4.500-.7 6.500M7.200 12.300c0 2.300-.4 4.200-1.200 6M5.200 8.200A7.800 7.800 0 0 1 19.800 12.300c0 1.500-.1 2.900-.3 4.200M4.200 12.300c0 1.200-.1 2.200-.4 3.200M7 4.800a9.500 9.500 0 0 1 10 0" />
    </svg>
  </div>
);
/** `touch` only on a computer that has it on. A new request (a new `no`) starts the 30 seconds again. */
export function Approve({ no, again, touch }: { no: string; again: () => void; touch?: () => void }) {
  const [left, setLeft] = useState(30);
  useEffect(() => {
    setLeft(30);
    const id = setInterval(() => setLeft((s) => { if (s <= 1) clearInterval(id); return Math.max(0, s - 1); }), 1000);
    return () => clearInterval(id);
  }, [no]);
  return (
    <div>
      <h1>Approve on your phone</h1>
      <p>Open Sunny on your phone. It shows the same number.</p>
      <div aria-label={`The number is ${no}`} className="lg-no">{no}</div>
      <div role="status" className="lg-w"><span aria-hidden="true" />Waiting for your phone</div>
      <div className="lg-r">
        <button type="button" onClick={() => { if (!left) again(); }} className="lg-k">{left ? `Send again in 0:${String(left).padStart(2, '0')}` : 'Send again'}</button>
        {touch && <button type="button" onClick={touch} className="lg-k">Use Touch ID instead</button>}
      </div>
    </div>
  );
}
export function TouchId({ byPhone }: { byPhone: () => void }) {
  const [hp, setHp] = useState(false);
  return (
    <div>
      <h1>Use Touch ID</h1>
      <p>Put your finger on the sensor of this computer.</p>
      <Finger />
      <div role="status" className="lg-w"><span aria-hidden="true" />Waiting for Touch ID</div>
      <div className="lg-r">
        <button type="button" onClick={byPhone} className="lg-k">Use my phone instead</button>
        <button type="button" onClick={() => setHp(!hp)} aria-expanded={hp} className="lg-k">I can’t use either</button>
      </div>
      {hp && <p role="status" className="lg-n">Contact Sunny. We check that it’s you, then let you back in.</p>}
    </div>
  );
}
export function AddBackup({ turnOn, notNow }: { turnOn: () => void; notNow: () => void }) {
  return (
    <div>
      <h1>Add a backup</h1>
      <p>Use Touch ID on this computer if your phone is ever lost or dead.</p>
      <Finger />
      <button type="button" onClick={turnOn} className="lg-g">Turn on Touch ID</button>
      <button type="button" onClick={notNow} style={{ display: 'block', width: '100%', marginTop: 8, textAlign: 'center' }} className="lg-k">Not now</button>
    </div>
  );
}
