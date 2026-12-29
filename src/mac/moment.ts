// What the pages take from the web's frame (src/app/Shell.tsx), without the frame: the part of the day.
import { useEffect, useState } from 'react';
import { clock, left, moment, ny, type Moment } from '@/app/lib/days';
export function useMoment(): { m: Moment; at: string } {
  const [v, setV] = useState(() => { const q = ny(); return { m: moment(q), at: clock(q) }; });
  useEffect(() => {
    const f = () => { const q = ny(), n = { m: moment(q), at: left(q) || clock(q) }; setV((o) => (o.m === n.m && o.at === n.at ? o : n)); }, id = setInterval(f, 5_000);
    return () => clearInterval(id);
  }, []);
  return v;
}
