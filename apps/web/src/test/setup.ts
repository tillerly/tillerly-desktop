import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import '@/lib/i18n/i18n';
import { server } from '@/mocks/server';
import { routeOfBefore } from './routes-of-before';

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
        ? new URL(routeOfBefore(input), window.location.origin)
        : input,
      init,
    );
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => server.close());
