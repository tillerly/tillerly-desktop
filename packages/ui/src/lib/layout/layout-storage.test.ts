import { afterEach, describe, expect, test, vi } from 'vitest';
import { layoutStorage } from './layout-storage';

// Where the sizes of resizable panes are kept (D143): a layout saved is read back, and a browser
// that refuses its storage throws nothing and reads nothing.

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

describe('layoutStorage', () => {
  test('Given a browser that keeps site data, when a layout is saved, then it is read back', () => {
    layoutStorage.setItem('builder-ticket', '[66,34]');

    expect(layoutStorage.getItem('builder-ticket')).toBe('[66,34]');
  });

  test('Given a browser that refuses its storage, when a layout is saved and read, then nothing throws and nothing is read (D143)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });

    expect(() => layoutStorage.setItem('builder-ticket', '[66,34]')).not.toThrow();
    expect(layoutStorage.getItem('builder-ticket')).toBeNull();
  });
});
