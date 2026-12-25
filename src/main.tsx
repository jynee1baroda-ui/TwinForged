import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { PlayerProvider } from './context/PlayerContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <PlayerProvider>
      <App />
    </PlayerProvider>
  </ErrorBoundary>
);
