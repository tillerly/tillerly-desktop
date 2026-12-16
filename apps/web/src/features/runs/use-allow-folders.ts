import { useState } from 'react';
import type { RunDetailView } from '@tillerly/contracts/runs/views/views.types';
import type { RefusedFolder } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useChangeMachine } from '@/features/machine';
import { useRestartStopped } from './queries';
import { allowingOf, isFolderAllowed } from './refused-folders';

// A refusal of the API is the mutation's error, said under the folders by ErrorNotice.
const SAID_UNDER_THE_FOLDERS = () => undefined;

// A session's refused folders, allowed one at a time, each confirmed in the application's dialog; once none
// is left, what the session stopped starts again by itself. The promise is followed, not the component: the
// person may leave the page while the dialog is open.
export const useAllowFolders = (run: RunDetailView, machine: DesktopMachine) => {
  const [allowed, setAllowed] = useState<readonly string[]>([]);
  const change = useChangeMachine();
  const restart = useRestartStopped();
  const isAllowed = (folder: RefusedFolder) => isFolderAllowed(folder, allowed, machine);

  const follow = async (folder: RefusedFolder): Promise<void> => {
    if (!(await change.mutateAsync(allowingOf(folder)))) {
      return;
    }
    const now = allowed.concat(folder.path);
    setAllowed(now);
    if (run.refusedFolders.every((refused) => isFolderAllowed(refused, now, machine))) {
      await restart.mutateAsync(run.id);
    }
  };
  return {
    allow: (folder: RefusedFolder) => void follow(folder).catch(SAID_UNDER_THE_FOLDERS),
    isAllowed,
    isAsked: change.isPending || machine.busy,
    notDone: change.data === false,
    restarted: restart.data === true,
    refusal: restart.error,
  };
};
