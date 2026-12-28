import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/global.css';
import './styles/hybrid.css';
import './styles/feed-motion.css';
import './styles/messages.css';
import './styles/qr.css';
import './styles/calls.css';
import './styles/upgrades.css';
import './styles/threads-redesign.css';
import './styles/rebuild.css';
import './styles/final-polish.css';
import './styles/reels.css';
import './styles/nav-icons.css';
import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
