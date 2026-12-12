// The setup of the control panel's tests: what jsdom lacks, its words, the API by MSW.
//
// What jsdom lacks, and the zone, as the package stands them in for every test (D191); a request MSW
// has no handler for is an error, and the handlers are reset after each test.
import '@tillerly/ui/test/jsdom-gaps';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import '@/lib/i18n/i18n';
import { server } from '@/mocks/server';

beforeAll(() => {
  server.listen({ onUnhandledFrame: 'error' });
  // The panel calls fetch with a path, which the browser resolves against the page; Node's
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

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => server.close());
