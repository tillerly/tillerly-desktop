import { useSyncExternalStore } from 'react';
import type { AppView } from '@runner/runner-app/runner-app.interface';
import { viewStore } from './view-store';

// The Runner app's view, null until the main process gave the first one.
export const useView = (): AppView | null =>
  useSyncExternalStore(viewStore.subscribe, viewStore.snapshot);
