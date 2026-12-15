import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { connect } from 'node:net';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Connect, type Plugin } from 'vite';
import { CONTROL_PANEL_PATH, CONTROL_PANEL_ROOT } from './src/lib/pages/control-panel';

const apiPort = Number(process.env.TILLERLY_PORT ?? 4100);
// The API accepts the dashboard's calls from this port only (resolveDashboardDevPort in
// apps/api/src/config/environment.ts reads the same variable): 5173, or the end-to-end tests' own
// (D131).
const dashboardPort = Number(process.env.TILLERLY_DASHBOARD_PORT ?? 5173);
// The control panel's own Vite (apps/admin/vite.config.ts reads the same variable): 5174, or the
// end-to-end tests' own. The dashboard forwards /admin to it, so that the panel opens at this origin
// (D178): its calls of /api are this origin's, which the API's local access policy and the
// sign-in's cookie already know.
const adminPort = Number(process.env.TILLERLY_ADMIN_PORT ?? 5174);

// Beyond this the API is down, not starting: the call goes on and the proxy says why.
const API_WAIT_MS = 30_000;
const API_POLL_MS = 200;

const apiListens = (): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = connect({ host: '127.0.0.1', port: apiPort });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });

// npm run dev starts Vite and the API together, and the API restarts at every change: the calls of
// the dashboard wait for it to listen, instead of failing in the proxy. The middlewares of a plugin
// run before the proxy.
const waitForApi = (): Plugin => ({
  name: 'wait-for-api',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use(async (req, _res, next) => {
      if (req.url?.startsWith('/api')) {
        const deadline = Date.now() + API_WAIT_MS;
        while (!(await apiListens()) && Date.now() < deadline) {
          await new Promise((resolve) => setTimeout(resolve, API_POLL_MS));
        }
      }
      next();
    });
  },
});

// The control panel, under /admin and only there (never /administration): its WebSocket too, which
// carries the panel's own reloads in development.
const ADMIN_PREFIX = `^${CONTROL_PANEL_ROOT}(/|$)`;

// The panel's root without its slash — the address its router writes for the organizations, and the
// one a person types —, which the panel's Vite, served at /admin/, does not answer: sent on to it.
const adminSlash: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url === CONTROL_PANEL_ROOT || req.url?.startsWith(`${CONTROL_PANEL_ROOT}?`)) {
    res.statusCode = 302;
    res.setHeader('Location', req.url.replace(CONTROL_PANEL_ROOT, CONTROL_PANEL_PATH));
    res.end();
    return;
  }
  next();
};

// Before the proxy, in development and in the end-to-end tests' preview alike.
const adminRoot = (): Plugin => ({
  name: 'admin-root',
  configureServer(server) {
    server.middlewares.use(adminSlash);
  },
  configurePreviewServer(server) {
    server.middlewares.use(adminSlash);
  },
});

// The browser's Host kept, for the API and the panel: Vite's shorthand (a bare target) sets
// changeOrigin, and the API would read the dashboard's calls as the server's own, which its local
// access policy answers apart, and refuse a sign-in that must come from a browser.
const proxy = {
  '/api': { target: `http://127.0.0.1:${apiPort}`, changeOrigin: false },
  [ADMIN_PREFIX]: { target: `http://127.0.0.1:${adminPort}`, changeOrigin: false, ws: true },
};

// The dashboard runs on Vite and calls the API through this proxy: the API never serves it (D106).
export default defineConfig({
  plugins: [react(), tailwindcss(), waitForApi(), adminRoot()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // The API's contracts (D177): types are erased, the one value a feature imports is a request
      // schema (or a bound) to validate a form before sending it. Read from the API's sources, in the
      // one monorepo that releases the API and the dashboard together (D200).
      '@tillerly/contracts': fileURLToPath(new URL('../api/src', import.meta.url)),
      // The Runner's protocol (D96): what an API contract file imports of it, and the few types and
      // bounds of it the dashboard shows, read from its sources — its build is CommonJS, which a
      // browser cannot link.
      '@tillerly/runner/protocol': fileURLToPath(
        new URL('../runner/src/protocol', import.meta.url),
      ),
      // Tillerly Desktop's bridge (D200): what its main process tells the dashboard's window of its
      // update and its start, read from the desktop's sources.
      '@tillerly/desktop/bridge': fileURLToPath(new URL('../desktop/src/bridge', import.meta.url)),
      // The interface's package (D178), read from its sources: the atoms, molecules, organisms and
      // templates, their words and the theme.
      '@tillerly/ui': fileURLToPath(new URL('../../packages/ui/src', import.meta.url)),
    },
  },
  server: {
    // On another port than the API's dashboardPort every write would be refused.
    port: dashboardPort,
    strictPort: true,
    proxy,
    // The HMR's WebSocket named by its server, not by the page's host: Tillerly Desktop's window in
    // development loads these pages from tillerly-app://dashboard/ (D180), whose host is no
    // server; a browser on this port opens the same socket.
    hmr: { host: 'localhost', clientPort: dashboardPort },
  },
  // The end-to-end tests serve the dashboard built (vite preview), on their own port and API (D131).
  preview: {
    port: dashboardPort,
    strictPort: true,
    proxy,
  },
});
