// The small circle beside Sundial's tabs.
import { usePage } from '../lib/data';
import type { Acct } from '../lib/state';
import type { Pack } from './CalcModel';
import { Knob } from './FcCheck';

export default function HedgeCheck({ acct, onOpen }: { acct: Acct; onOpen?: () => void }) {
  const { data } = usePage<Pack>(acct, 'forecast');
  // the first time on a device the circle's place is kept
  return data?.check ? <Knob c={data.check} onOpen={onOpen} /> : <div style={{ height: 32 }} />;
}
