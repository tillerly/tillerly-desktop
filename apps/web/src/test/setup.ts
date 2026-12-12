// The setup of every test file of the dashboard: jsdom's gaps, its words, its API.
//
// What jsdom lacks, and the zone, as the package stands them in for every test (D191); the English
// bundle of i18next, the MSW server refusing a request no handler answers, `fetch` of a path resolved
// against the window, and the tenant of the tests shown before each case (D174).
import '@tillerly/ui/test/jsdom-gaps';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import '@/lib/i18n/i18n';
import { showTenant } from '@/lib/http/tenant';
import { TENANT_OF_THE_TESTS } from '@/mocks/handlers';
import { server } from '@/mocks/server';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  // The dashboard calls fetch with a path, which the browser resolves against the page; Node's
  // fetch does not, so the tests resolve it the way the browser would.
  const intercepted = globalThis.fetch;
  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) =>
    intercepted(
      typeof input === 'string' && input.startsWith('/')
        ? new URL(input, window.location.origin)
        : input,
      init,
    );
});

// Every request of the work is served under a tenant (D174): a test acts in the tenant of the tests,
// as the frame of a tenant's pages shows it before they render (app/shell/AppShell.tsx).
beforeEach(() => showTenant(TENANT_OF_THE_TESTS));

afterEach(() => {
  cleanup();
  showTenant(null);
  server.resetHandlers();
});

afterAll(() => server.close());
