import type { DesktopStart } from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import { useEffect, useState } from 'react';
import { clientOf, followStart } from '@/lib/desktop/desktop';
import { FIRST_START } from './start';

// This machine's API's start as the application tells it, followed while the component is
// shown: the state now, then each change. In a browser, ready.
export const useDesktopStart = (): DesktopStart => {
  const [start, setStart] = useState<DesktopStart>(() => FIRST_START[clientOf()]);
  useEffect(() => followStart(setStart), []);
  return start;
};
