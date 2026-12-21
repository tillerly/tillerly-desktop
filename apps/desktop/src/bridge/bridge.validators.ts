import { z } from 'zod';
import {
  CONTROL_CHARACTERS,
  DATA_DIR_VARIABLE,
  DESKTOP_MACHINE_PHASES,
  DESKTOP_START_PHASES,
  DESKTOP_UPDATE_PHASES,
  MACHINE_ACTIONS,
  MACHINE_FAILURES,
  MACHINE_PATH_MAX,
  MUTES_PROBLEMS,
  PAIRING_NOTICES,
  RECORDED_VARIABLES,
  SIGN_IN_KEEPINGS,
  START_FAILURE_KINDS,
  UNSEEN_CHARACTERS,
  WHOLE_HOME_PATH,
  UNSETTABLE_VARIABLES,
  VARIABLE_VALUE_MAX,
} from './bridge.constants';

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

// The person's machine as the application tells Settings › This machine (D206), facts the page puts into
// its own words: where it is and why it failed; what it is named and its version; what the page may ask
// of it; its pairing, with another's control plane only; the variables of its sessions and what it
// confirmed, by name, never a value; the person's mutes; and its settings, null until read.
export const desktopMachinePhaseSchema = z.enum(DESKTOP_MACHINE_PHASES);
export const machineFailureSchema = z.object({
  kind: z.enum(MACHINE_FAILURES),
  reason: z.string().nullable(),
});
export const machineActionSchema = z.enum(MACHINE_ACTIONS);
export const machinePairingSchema = z.object({
  notice: z.enum(PAIRING_NOTICES).nullable(),
  code: z.string().nullable(),
  otherMachine: z.string().nullable(),
  reason: z.string().nullable(),
});
export const machineConfirmedSchema = z.object({
  id: z.string(),
  // The variable a command secret fills; none for a command.
  variable: z.string().nullable(),
  command: z.string(),
  confirmedAt: z.string(),
});
export const desktopMutesSchema = z.object({
  muted: z.array(z.string()).nullable(),
  problem: z.enum(MUTES_PROBLEMS).nullable(),
});
// The logs of what runs the sessions: the command that reads them where they are no file — systemd's
// journal —, none where the system opens them; and what the system said when it could not open them the
// last time they were asked, none since they opened.
export const machineLogsSchema = z.object({
  command: z.string().nullable(),
  notOpened: z.string().nullable(),
});
export const desktopMachineSettingsSchema = z.object({
  harnessPaths: z.record(z.string(), z.string()),
  caches: z.array(z.string()),
  noRead: z.array(z.string()),
  linkAllow: z.array(z.string()),
});
export const desktopMachineSchema = z.object({
  // Whether the control plane is this machine's own API: nothing of a pairing is then shown (D205).
  here: z.boolean(),
  phase: desktopMachinePhaseSchema,
  why: machineFailureSchema.nullable(),
  name: z.string(),
  version: z.string(),
  // How many sessions it runs now, as it tells them itself.
  sessions: z.number().int().min(0),
  // A command of the application under way: no other is asked until it ends.
  busy: z.boolean(),
  actions: z.array(machineActionSchema),
  pairing: machinePairingSchema,
  // The last command that failed: what it said, and the one to try in a terminal, if any.
  failure: z.object({ said: z.string(), command: z.string().nullable() }).nullable(),
  installed: z.boolean(),
  variables: z.array(z.string()),
  confirmed: z.array(machineConfirmedSchema),
  // Whether what it had confirmed is asked again: set up again since (D160).
  asksAgain: z.boolean(),
  // How many jobs wait for this machine's confirmation (D160): the page opens its window again while one
  // does (D220).
  confirmationsWaiting: z.number().int().min(0),
  logs: machineLogsSchema,
  mutes: desktopMutesSchema,
  settings: desktopMachineSettingsSchema.nullable(),
  keeping: z.enum(SIGN_IN_KEEPINGS),
});

// A path as typed that is not the home nor the root whole (`~`, `~/`, `/`), which no list of the sandbox
// takes (D227): its own schema, so that the page says why.
export const notWholeHomePathSchema = z
  .string()
  .trim()
  .refine((path) => !WHOLE_HOME_PATH.test(path));

// A path of the machine as the person types it: absolute, or under their home (`~/…`), each character
// one the dialog that confirms it shows.
export const machinePathSchema = z
  .string()
  .trim()
  .max(MACHINE_PATH_MAX)
  .regex(/^(~\/|\/)./)
  .refine((path) => !UNSEEN_CHARACTERS.test(path));

// A variable's name, and one the page may set: none the service records itself, nor one that changes how
// the commands that receive it run — two reasons, each its own schema, so that the page says which.
export const variableNameSchema = z.string().regex(/^[A-Za-z_]\w*$/);
export const unrecordedNameSchema = variableNameSchema.refine(
  (name) => !RECORDED_VARIABLES.concat(DATA_DIR_VARIABLE).includes(name),
);
export const startNeutralNameSchema = variableNameSchema.refine(
  (name) => !UNSETTABLE_VARIABLES.test(name),
);
export const settableNameSchema = z.intersection(unrecordedNameSchema, startNeutralNameSchema);

// A value typed for a variable: whole, with no line break nor another control character a service's
// file cannot hold.
export const settableValueSchema = z
  .string()
  .min(1)
  .max(VARIABLE_VALUE_MAX)
  .refine((value) => !CONTROL_CHARACTERS.test(value));

// One change of the machine the page asks (D206), read in the main process before anything is done with
// it: the page is untrusted, and what opens the sandbox wider is confirmed outside it.
export const machineChangeSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('add_cache'), path: machinePathSchema }),
  z.object({ kind: z.literal('remove_cache'), path: machinePathSchema }),
  z.object({ kind: z.literal('add_no_read'), path: machinePathSchema }),
  z.object({ kind: z.literal('remove_no_read'), path: machinePathSchema }),
  z.object({ kind: z.literal('allow_link'), path: machinePathSchema }),
  z.object({ kind: z.literal('disallow_link'), path: machinePathSchema }),
  // The folder a link leads to, from the page of the session that link was refused: the page has the link
  // alone, where it leads is read on this machine.
  z.object({ kind: z.literal('allow_link_folder'), link: machinePathSchema }),
  z.object({
    kind: z.literal('set_harness_path'),
    harness: z.string().regex(/^[a-z0-9-]+$/),
    path: machinePathSchema,
  }),
  z.object({ kind: z.literal('unset_harness_path'), harness: z.string().regex(/^[a-z0-9-]+$/) }),
  z.object({
    kind: z.literal('set_variable'),
    name: settableNameSchema,
    value: settableValueSchema,
  }),
  z.object({ kind: z.literal('remove_variable'), name: settableNameSchema }),
]);

// A kind of notification muted, or shown again: which may be is the API's contract, read in the main
// process.
export const machineMuteSchema = z.object({ kind: z.string(), muted: z.boolean() });
