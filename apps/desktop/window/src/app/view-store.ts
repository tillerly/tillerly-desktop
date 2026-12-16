import type { ConfirmationView } from '@desktop/app/runner-app.interface';

// The view the main process pushes: the window holds the last one, and asks for it once at its
// start. Nothing here decides: the main process built it.
let current: ConfirmationView | null = null;
const listeners = new Set<() => void>();

const receive = (view: ConfirmationView): void => {
  current = view;
  listeners.forEach((listener) => listener());
};

window.runnerApp.onView(receive);
void window.runnerApp.view().then(receive);

// The window's store of the view the main process pushed last, which React subscribes to.
export const viewStore = {
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  snapshot: (): ConfirmationView | null => current,
};
