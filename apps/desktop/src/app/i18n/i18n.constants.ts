import type { ConfirmationReason } from '@tillerly/runner/protocol/control/control.types';
import { app } from './en/app';

// The Runner app's words (D157): one namespace, English first — another language would be a folder
// beside en/ whose bundle satisfies its shape.
export const APP_NAMESPACE = 'app';
export const APP_LANGUAGE = 'en';
export const APP_RESOURCES = { en: { app } };

// The opening sentence of a Machine confirmation's window (D160), by why its lines are asked: a line of
// the member's Policy, or a command a Permission request allowed — said as such, never as the Policy's.
export const CONFIRMATION_INTRO = {
  policy: 'window.confirm.intro.policy',
  permission_request: 'window.confirm.intro.permission_request',
} as const satisfies Readonly<Record<ConfirmationReason, string>>;
