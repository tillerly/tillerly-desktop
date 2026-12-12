// The entry of This machine's window: its styles and words, then `App` rendered into its root.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './ui/global.css';
import './lib/i18n';
import { App } from './app/App';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
