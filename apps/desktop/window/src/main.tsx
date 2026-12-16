// The entry of a Machine confirmation's window: the interface's theme and the window's words, then `App`
// rendered into its root inside the interface's theme, which sets `.dark` from the system's theme as
// the dashboard's does.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Themed } from '@tillerly/ui/templates/Themed';
import '@tillerly/ui/global.css';
import './lib/i18n';
import { App } from './app/App';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <Themed>
      <App />
    </Themed>
  </StrictMode>,
);
