import type { DesktopStart } from '@tillerly/runner/protocol/desktop/bridge/bridge.types';
import type { ComponentType, ReactNode } from 'react';
import { screenOf, type StartScreen } from '../start';
import { useDesktopStart } from '../use-start';
import { SignInRefusedScreen } from './SignInRefusedScreen';
import { StartFailedScreen } from './StartFailedScreen';
import { StartingScreen } from './StartingScreen';

// Each screen that stands in place of the dashboard while this machine's API is not ready.
const SCREENS: Readonly<Record<NonNullable<StartScreen>, ComponentType<{ start: DesktopStart }>>> =
  {
    starting: StartingScreen,
    waitingKeychain: StartingScreen,
    failed: StartFailedScreen,
    signInRefused: SignInRefusedScreen,
  };

// The dashboard, or, while this machine's API starts or once its start failed, the
// screen that says so in its place — on every page. In a browser it is always ready.
export const StartGate = ({ children }: { children: ReactNode }) => {
  const start = useDesktopStart();
  const screen = screenOf(start);
  if (screen === null) {
    return children;
  }
  const Screen = SCREENS[screen];
  return <Screen start={start} />;
};
