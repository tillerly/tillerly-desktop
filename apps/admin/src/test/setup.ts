// The setup of the control panel's tests: its words, the zone, what jsdom lacks, the API by MSW.
//
// What jsdom lacks is a colour scheme, ResizeObserver and the ranges' measures; a request MSW has
// no handler for is an error, and the handlers are reset after each test.
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import '@/lib/i18n/i18n';
import { server } from '@/mocks/server';

// Whether an instant has crossed into the next day depends on the zone asking: pinned here.
process.env.TZ = 'Europe/Rome';

// The toasts (sonner) read the colour scheme, which jsdom does not have: no scheme matches.
window.matchMedia = (query: string) =>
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

// A checkbox and a scroll area measure themselves: jsdom has no ResizeObserver, so nothing is ever
// measured.
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// The block's editor (CodeMirror) measures the text's ranges to place the cursor: jsdom lays
// nothing out, and has neither measure: every range is empty.
const rangeMeasures: Partial<Pick<Range, 'getClientRects' | 'getBoundingClientRect'>> =
  Range.prototype;
rangeMeasures.getClientRects ??= () => document.createElement('div').getClientRects();
rangeMeasures.getBoundingClientRect ??= () => new DOMRect();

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
