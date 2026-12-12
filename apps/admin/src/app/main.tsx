// The control panel's entry: its words, the theme, its providers and its router, in the root.
//
// Its i18n and the package's theme imported first, then Providers and Router rendered into the
// page's root.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/lib/i18n/i18n';
import '@tillerly/ui/global.css';
import { Providers } from './Providers';
import { Router } from './Router';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <Providers>
        <Router />
      </Providers>
    </StrictMode>,
  );
}
