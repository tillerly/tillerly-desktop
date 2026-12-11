import type { AppView } from '@runner/runner-app/runner-app.interface';

// The view the main process pushes: the window holds the last one, and asks for it once at its
// start. Nothing here decides: the main process built it.
let current: AppView | null = null;
const listeners = new Set<() => void>();

const receive = (view: AppView): void => {
  current = view;
  listeners.forEach((listener) => listener());
};

window.runnerApp.onView(receive);
void window.runnerApp.view().then(receive);

export const viewStore = {
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  snapshot: (): AppView | null => current,
};
