// The dashboard's entry: the providers and the router rendered in #root.
//
// The words of i18next and the theme are loaded first, so the first render has them; nothing renders
// when #root does not exist.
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
