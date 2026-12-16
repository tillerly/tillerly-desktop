import { useSyncExternalStore } from 'react';
import type { ConfirmationView } from '@desktop/app/runner-app.interface';
import { viewStore } from './view-store';

// What the window shows, null until the main process gave the first one.
export const useView = (): ConfirmationView | null =>
  useSyncExternalStore(viewStore.subscribe, viewStore.snapshot);
