// What jsdom lacks, stood in for every test of the package and of both applications (D191), imported
// first by each setup: the zone pinned, no colour scheme, no ResizeObserver, nothing to scroll into
// view, and a Range with no measures. Each is written only when jsdom has none, so a test that stubs
// one keeps its own.

// The DOM's types say these are always there, which is what jsdom does not hold to: whether one has
// a value is asked of the object, at run time, never of its type (Vitest's jsdom may hold the key
// with nothing in it).
const standIn = <T extends object, K extends keyof T>(target: T, key: K, value: T[K]): void => {
  const current: unknown = Reflect.get(target, key);
  if (current === undefined) {
    target[key] = value;
  }
};

// Whether an instant has crossed into the next day depends on the zone asking: pinned here.
process.env.TZ = 'Europe/Rome';

// The toasts (sonner) read the colour scheme, which jsdom does not have: no scheme matches.
standIn(
  window,
  'matchMedia',
  (query: string) =>
    ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList,
);

// A checkbox, a scroll area, a list of cmdk and the Builder's canvas measure themselves: jsdom has
// no ResizeObserver, so nothing is ever measured.
standIn(
  globalThis,
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

// A list of cmdk scrolls its selected item into view: jsdom lays nothing out, so there is nothing to
// scroll.
standIn(Element.prototype, 'scrollIntoView', () => {});

// The editor (CodeMirror) measures the text's ranges to place the cursor: jsdom lays nothing out,
// and has neither measure: every range is empty.
const rangeMeasures: Partial<Pick<Range, 'getClientRects' | 'getBoundingClientRect'>> =
  Range.prototype;
rangeMeasures.getClientRects ??= () => document.createElement('div').getClientRects();
rangeMeasures.getBoundingClientRect ??= () => new DOMRect();
