// Lets a signed-in client in. In its own file so the marketing page does not download the sign-in library.
import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useSession } from './lib/session';

const Blank = () => <div style={{ minHeight: '100vh', background: '#101113' }} />;
export default function Gate({ children }: { children: ReactNode }) {
  const who = useSession();
  if (who === 'loading') return <Blank />;
  if (who === 'out') return <Navigate to="/login" replace />;
  if (who === 'denied') return <Navigate to="/login?denied=1" replace />;
  return <>{children}</>;
}
