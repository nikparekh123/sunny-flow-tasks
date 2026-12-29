// next.sunnyfi.co: the new Sunny (design package of 27 Dec 2026). The marketing page, the login, then the site itself.
import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './app/app.css';

const Marketing = lazy(() => import('./app/marketing/Marketing'));
const Login = lazy(() => import('./app/login/Login'));
const Gate = lazy(() => import('./app/Gate'));
const Shell = lazy(() => import('./app/Shell'));
const Home = lazy(() => import('./app/home/Home'));
const RightNow = lazy(() => import('./app/now/RightNow'));
const Sundial = lazy(() => import('./app/sundial/Sundial'));
const Performance = lazy(() => import('./app/performance/Performance'));
const Research = lazy(() => import('./app/research/Research'));
const Company = lazy(() => import('./app/research/Company'));
const Letters = lazy(() => import('./app/letters/Letters'));
const Messages = lazy(() => import('./app/activity/Messages'));

const Blank = () => <div style={{ minHeight: '100vh', background: '#101113' }} />;
export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Suspense fallback={<Blank />}>
        <Routes>
          <Route path="/" element={<Marketing />} />
          <Route path="/login" element={<Login />} />
          <Route element={<Gate><Shell /></Gate>}>
            <Route path="/now" element={<RightNow />} />
            <Route path="/home" element={<Home />} />
            <Route path="/sundial" element={<Sundial />} />
            <Route path="/sundial/:tab" element={<Sundial />} />
            <Route path="/performance" element={<Performance />} />
            <Route path="/research" element={<Research />} />
            <Route path="/research/:t" element={<Company />} />
          </Route>
          <Route path="/letters" element={<Gate><Letters /></Gate>} />
          <Route path="/letters/:id" element={<Gate><Letters /></Gate>} />
          <Route path="/messages" element={<Gate><Messages /></Gate>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
