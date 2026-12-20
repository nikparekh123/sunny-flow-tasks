// sunnyfi.co: the Sunny web (handoff 2026-11-08-web). Every older page (Dashboard, Income, Portfolio, the old
// Positions, Payoff, Ask, Health) was removed on 9 Nov 2026 (Nik); their code is in git history.
import { lazy, Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { RequireAuth } from './web/components/RequireAuth';
import { page } from './web/pages/load';
// The colour tokens and the market-hours theme (light 9:30 to the close, dark otherwise), set before the first paint.
import './web/theme.css';
import './web/lib/theme';

const Login = lazy(() => import('./web/pages/Login'));
const WebLayout = lazy(() => import('./web/WebLayout'));
const Home = lazy(page.Home);
const Sundial = lazy(page.Sundial);
// The Sundial tab: one header and switch over Today, Forecast, Planner and Positions (handoff 2026-12-20 §1)
const SundialShell = lazy(page.SundialShell);
const ForecastView = lazy(() => page.SundialShell().then((m) => ({ default: m.ForecastView })));
const PlannerView = lazy(() => page.SundialShell().then((m) => ({ default: m.PlannerView })));
const PositionsView = lazy(() => page.SundialShell().then((m) => ({ default: m.PositionsView })));
const Ticker = lazy(page.Ticker);
const Research = lazy(page.Research);

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: false, retry: 1 } },
});

const Blank = () => <div style={{ minHeight: '100vh', background: 'var(--page)' }} />;

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      {/* Every move between pages is a transition: the page on screen stays until the next one can draw, never the
          blank screen (smooth switching, 9 Nov 2026). */}
      <BrowserRouter future={{ v7_startTransition: true }}>
        <Suspense fallback={<Blank />}>
          <Routes>
            <Route path="/" element={<Login />} />
            <Route element={<RequireAuth><WebLayout /></RequireAuth>}>
              <Route path="/home" element={<Home />} />
              <Route element={<SundialShell />}>
                <Route path="/sundial" element={<Sundial />} />
                <Route path="/sundial/forecast" element={<ForecastView />} />
                <Route path="/sundial/planner" element={<PlannerView />} />
                <Route path="/positions" element={<PositionsView />} />
                <Route path="/positions/:t" element={<PositionsView />} />
              </Route>
              <Route path="/income" element={<Navigate to="/sundial" replace />} />
              <Route path="/overview" element={<Navigate to="/home" replace />} />
              <Route path="/t/:ticker" element={<Ticker />} />
              <Route path="/research" element={<Research />} />
              <Route path="/research/:idea" element={<Research />} />
              <Route path="/research/:idea/:pg" element={<Research />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <SpeedInsights />
    </QueryClientProvider>
  );
}
