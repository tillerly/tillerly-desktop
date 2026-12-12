// The setup of every test file of the dashboard: its words, its time zone, jsdom's gaps, its API.
//
// The English bundle of i18next, the time zone pinned to `Europe/Rome`, what jsdom lacks stubbed —
// `matchMedia`, `ResizeObserver`, `scrollIntoView` and a `Range`'s measures —, the MSW server
// refusing a request no handler answers, `fetch` of a path resolved against the window, and the
// tenant of the tests shown before each case (D174).
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import '@/lib/i18n/i18n';
import { showTenant } from '@/lib/http/tenant';
import { TENANT_OF_THE_TESTS } from '@/mocks/handlers';
import { server } from '@/mocks/server';

// Whether an instant has crossed into the next day depends on the zone asking: pinned here.
process.env.TZ = 'Europe/Rome';

// The toasts (sonner) read the colour scheme, which jsdom does not have: no scheme matches.
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as MediaQueryList;

// A checkbox, a scroll area, a list of cmdk and the Builder's canvas measure themselves: jsdom has
// no ResizeObserver, so nothing is ever measured.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// A list of cmdk scrolls its selected item into view: jsdom lays nothing out, so there is nothing to
// scroll.
Element.prototype.scrollIntoView ??= () => {};

// The Prompt Studio's editor (CodeMirror) measures the text's ranges to place the cursor: jsdom lays
// nothing out, and has neither measure: every range is empty.
const rangeMeasures: Partial<Pick<Range, 'getClientRects' | 'getBoundingClientRect'>> =
  Range.prototype;
rangeMeasures.getClientRects ??= () => document.createElement('div').getClientRects();
rangeMeasures.getBoundingClientRect ??= () => new DOMRect();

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
