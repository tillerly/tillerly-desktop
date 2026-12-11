import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { PANEL_BASENAME } from './src/lib/pages/paths';

// The control panel's own port (D178): 5174 under npm run dev, the end-to-end tests' own beside
// their dashboard's. The dashboard's Vite forwards /admin here (apps/web/vite.config.ts reads the
// same variable), so that the panel opens at the dashboard's origin: its calls of /api are the
// dashboard's, which the API's local access policy and the sign-in's cookie already know.
const adminPort = Number(process.env.TILLERLY_ADMIN_PORT ?? 5174);

// Where the panel is served, at the dashboard's origin: online, by the proxy at
// TILLERLY_PUBLIC_URL/admin; on a machine under npm run dev and in the end-to-end stack, by the
// dashboard's Vite forwarding it here. Its assets, its router and its links all start with it.
const ADMIN_BASE = `${PANEL_BASENAME}/`;

// Where it listens: the machine alone, as the API does (D114).
const ADMIN_HOST = '127.0.0.1';

// The super admin's application (D178): its pages, its HTTP module, its words, built from the
// interface's package. The API never serves it (D106).
export default defineConfig({
  base: ADMIN_BASE,
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // The API's contract files, as the dashboard names them (D177): types erased, a request
      // schema or a bound the one value a form imports.
      '@tillerly/contracts': fileURLToPath(new URL('../api/src', import.meta.url)),
      // The Runner's protocol, which a contract file imports.
      '@tillerly/runner/protocol': fileURLToPath(
        new URL('../runner/src/protocol', import.meta.url),
      ),
      // The interface's package, read from its sources.
      '@tillerly/ui': fileURLToPath(new URL('../../packages/ui/src', import.meta.url)),
    },
  },
  // On 127.0.0.1, where the dashboard's Vite forwards /admin: `localhost` may be IPv6 alone.
  server: {
    host: ADMIN_HOST,
    port: adminPort,
    strictPort: true,
  },
  // The end-to-end tests serve the panel built (vite preview), on their own port, behind their
  // dashboard's preview.
  preview: {
    host: ADMIN_HOST,
    port: adminPort,
    strictPort: true,
  },
});
