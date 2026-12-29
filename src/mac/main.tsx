import './bridge';
import { createRoot } from 'react-dom/client';
import '@/app/app.css';
import './mac.css';
import './tiles';
import './dots';
import MacShell from './MacShell';
createRoot(document.getElementById('root')!).render(<MacShell />);
