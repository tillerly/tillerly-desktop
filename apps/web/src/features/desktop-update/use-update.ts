import { useQueryClient } from '@tanstack/react-query';
import type { DesktopUpdate } from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { followUpdate, NO_DESKTOP_UPDATE } from '@/lib/desktop/desktop';
import type { UpdateRequiredError } from '@/lib/http/client';
import { updateRequiredOf } from './update';

// The update as the application tells it, followed while the component is shown: the state
// now, then each change. In a browser, none.
export const useDesktopUpdate = (): DesktopUpdate => {
  const [update, setUpdate] = useState<DesktopUpdate>(NO_DESKTOP_UPDATE);
  useEffect(() => followUpdate(setUpdate), []);
  return update;
};

// A 426 of any read or write: read from the errors TanStack Query already holds, so that no
// store mirrors them; the same error, so the same answer, until another one comes.
export const useUpdateRequired = (): UpdateRequiredError | null => {
  const client = useQueryClient();
  const subscribe = useCallback(
    (changed: () => void) => {
      const queries = client.getQueryCache().subscribe(changed);
      const mutations = client.getMutationCache().subscribe(changed);
      return () => {
        queries();
        mutations();
      };
    },
    [client],
  );
  const read = useCallback(
    () =>
      updateRequiredOf(
        client
          .getQueryCache()
          .getAll()
          .map((query) => query.state.error)
          .concat(
            client
              .getMutationCache()
              .getAll()
              .map((mutation) => mutation.state.error),
          ),
      ),
    [client],
  );
  return useSyncExternalStore(subscribe, read);
};
