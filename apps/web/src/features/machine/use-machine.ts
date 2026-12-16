import { useMutation } from '@tanstack/react-query';
import type { DesktopMachine } from '@tillerly/desktop/bridge/bridge.types';
import { useEffect, useState } from 'react';
import {
  changeMachine,
  clientOf,
  type DashboardClient,
  followMachine,
} from '@/lib/desktop/desktop';

// The person's machine as Tillerly Desktop tells it (D206): undefined while the application has not told
// it yet, null in a browser, which has none.
export type MachineRead = DesktopMachine | null | undefined;

const FIRST_READ: Readonly<Record<DashboardClient, MachineRead>> = {
  desktop: undefined,
  browser: null,
};

// Followed while the component is shown: the machine now, then at each change.
export const useMachine = (): MachineRead => {
  const [machine, setMachine] = useState<MachineRead>(() => FIRST_READ[clientOf()]);
  useEffect(() => followMachine(setMachine), []);
  return machine;
};

// A change of the machine, asked of the application: whether it was done — not confirmed in its dialog, or
// refused, it was not. The machine told again shows what changed; nothing of the API does.
export const useChangeMachine = () => useMutation({ mutationFn: changeMachine });
