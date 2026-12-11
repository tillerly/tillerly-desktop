import { act } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// A window a test can resize: wide or narrow, the media lists telling their listeners when it changes,
// as a browser's do.
export interface TestWindow {
  resize: (wide: boolean) => void;
}

// The cases of a describe in a window that starts wide — every query of a minimum width matches (a
// pane beside another, not a sheet over it), the rest do not, as setup.ts answers them —, and that a
// case may make narrow. jsdom's window is narrow without it. The spy is made before each case and
// removed after it: one made once per describe is the same spy as another describe's (vitest answers
// the spy already on a method), and the first describe's restore would take it from the second.
export const aWindowThatResizes = (): TestWindow => {
  const listeners = new Set<EventListener>();
  let wide = true;
  let restore = () => {};
  beforeEach(() => {
    wide = true;
    const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          get matches() {
            return wide && query.includes('min-width');
          },
          media: query,
          onchange: null,
          addEventListener: (_type: string, listener: EventListener) => listeners.add(listener),
          removeEventListener: (_type: string, listener: EventListener) =>
            listeners.delete(listener),
          addListener: () => {},
          removeListener: () => {},
          dispatchEvent: () => false,
        }) as MediaQueryList,
    );
    restore = () => matchMedia.mockRestore();
  });
  afterEach(() => {
    restore();
    listeners.clear();
  });
  return {
    resize: (next) => {
      wide = next;
      act(() => {
        listeners.forEach((listener) => listener(new Event('change')));
      });
    },
  };
};

// A wide window for the cases of a describe, never resized.
export const inAWideWindow = (): void => {
  aWindowThatResizes();
};
