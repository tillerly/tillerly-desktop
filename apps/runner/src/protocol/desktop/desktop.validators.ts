import { z } from 'zod';
import {
  DESKTOP_CLIENT,
  DESKTOP_START_PHASES,
  START_FAILURE_KINDS,
  DESKTOP_UPDATE_PHASES,
  DESKTOP_UPDATE_REQUIRED,
  DEVICE_NAME_MAX,
} from './desktop.constants';

// `Tillerly-Client: desktop/<version>` (D175): the request comes from Tillerly Desktop's main
// process.
export const desktopClientSchema = z.string().regex(DESKTOP_CLIENT);

// `Tillerly-Device-Name`: the machine a desktop sign-in begins on, shown with it.
export const deviceNameSchema = z.string().trim().min(1).max(DEVICE_NAME_MAX);

// The 426 of a Tillerly Desktop under the minimum: the refusal's code and words, the version
// the request named and the one it must reach, which the update screen names.
export const updateRequiredAnswerSchema = z.object({
  code: z.literal(DESKTOP_UPDATE_REQUIRED),
  message: z.string(),
  version: z.string(),
  minimum: z.string(),
});

// An update of Tillerly Desktop as the application tells the dashboard's banner and This machine:
// its phase, the version it is of (none when none is newer), and the share downloaded.
export const desktopUpdatePhaseSchema = z.enum(DESKTOP_UPDATE_PHASES);
export const desktopUpdateSchema = z.object({
  phase: desktopUpdatePhaseSchema,
  version: z.string().nullable(),
  percent: z.number().min(0).max(100).nullable(),
});

// What failed in a start of this machine's API, as the API's service writes it into
// <the application's folder>/api/start-failure.json: its kind, the first line of why, and the copy
// kept before the migration — null when none was taken.
export const startFailureKindSchema = z.enum(START_FAILURE_KINDS);
export const startFailureSchema = z.object({
  kind: startFailureKindSchema,
  firstLine: z.string(),
  backup: z.string().nullable(),
});

// This machine's API as the application tells the dashboard's window: where its start is, what
// failed when it failed, the first line of why the local sign-in was refused when it was, and the
// application's version, which Copy the details names.
export const desktopStartPhaseSchema = z.enum(DESKTOP_START_PHASES);
export const desktopStartSchema = z.object({
  phase: desktopStartPhaseSchema,
  failure: startFailureSchema.nullable(),
  refusal: z.string().nullable(),
  version: z.string(),
});
