import type { LayoutStorage } from 'react-resizable-panels';

// Where the sizes of resizable panes are kept (D143): the browser's localStorage, a preference of
// the view and never data. A browser that refuses it (a private window, blocked site data) keeps
// nothing, and the panes open at their default sizes.
export const layoutStorage: LayoutStorage = {
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Not kept: the next visit opens at the default sizes.
    }
  },
};
