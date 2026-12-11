import type { ComponentType } from 'react';
import type { AppView } from '@runner/runner-app/runner-app.interface';
import type { AppScreen } from '@runner/runner-app/runner-app.types';
import { ConfirmScreen } from '@/confirmations/ConfirmScreen';
import { PairingScreen } from '@/pairing/PairingScreen';
import { SettingsScreen } from '@/settings/SettingsScreen';

// What the window shows by the view's screen (SCREEN_OF): the pairing, Settings of this machine, or a
// job waiting for its machine's confirmation, over either (D160).
export const SCREENS: Readonly<Record<AppScreen, ComponentType<{ view: AppView }>>> = {
  pairing: PairingScreen,
  settings: SettingsScreen,
  confirm: ConfirmScreen,
};
