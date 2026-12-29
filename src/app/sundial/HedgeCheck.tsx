// The hedge button beside Sundial's tabs: "Hedge on", and the hedge check while it runs. One button, not two (Nik, 29 Dec 2026).
import { usePage } from '../lib/data';
import type { Acct } from '../lib/state';
import type { Pack } from './CalcModel';
import type { HedgeD } from './CardData';
import { One } from './FcCheck';
import { HT } from './HedgePill';

export default function HedgeCheck({ acct, z, play, onSheet, onForecast }: { acct: Acct; z: HedgeD['z']; play: boolean; onSheet: () => void; onForecast: () => void }) {
  const { data } = usePage<Pack>(acct, 'forecast');
  return <One c={data?.check} name={HT[z]} on={z === 'on'} play={play} onSheet={onSheet} onForecast={onForecast} />;
}
