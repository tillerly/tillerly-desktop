import { z } from 'zod';
import {
  DESTINATION_HOST_MAX,
  FOLDER_PATH_MAX,
  REFUSED_FOLDERS_MAX,
  RUN_DESTINATIONS_MAX,
  SANDBOX_COUNT_MAX,
} from './sandbox.constants';

// The sandbox a session's commands ran in (D133): none (no command), one that writes nothing and
// reaches no host (git's history, D88), or a confined shell's, its network through its Runner's proxy.
export const sandboxModeSchema = z.enum(['none', 'read_only', 'confined']);

// Why the Runner's proxy refused a destination: a host a confined session never reaches by name (a
// code host's, the control plane's), an address of the loopback or a link-local one, or a host that is
// neither a registry every session reaches nor a destination of the member's Policy (D202).
export const destinationRefusalSchema = z.enum([
  'unreachable_host',
  'loopback',
  'link_local',
  'not_allowed',
]);

// A host and a port a confined session's commands asked the proxy for: never what was sent.
export const destinationSchema = z.object({
  host: z.string().min(1).max(DESTINATION_HOST_MAX),
  port: z.number().int().min(1).max(65_535),
  connections: z.number().int().min(1).max(SANDBOX_COUNT_MAX),
  firstAt: z.iso.datetime(),
  lastAt: z.iso.datetime(),
  refused: destinationRefusalSchema.nullable(),
});

// A folder a session was refused that its person may allow (D206): a link of its working folders to a
// folder outside them, by the link's own path — where it leads stays on the machine (D176) —, or a tool's
// folder of code its sandbox did not let it write.
export const refusedFolderKindSchema = z.enum(['link', 'cache']);
export const refusedFolderSchema = z.object({
  kind: refusedFolderKindSchema,
  path: z.string().min(1).max(FOLDER_PATH_MAX).startsWith('/'),
});

// Those of a run, by addition to its result: none from a Runner older than them, nor when they do not read
// — a result is never lost for them.
export const refusedFoldersSchema = z
  .array(refusedFolderSchema)
  .max(REFUSED_FOLDERS_MAX)
  .default([])
  .catch([]);

// What a session's sandbox was and where its commands went, sent with its result: the destinations
// first refused then by connections, at most RUN_DESTINATIONS_MAX, the others counted.
export const sandboxReportSchema = z.object({
  mode: sandboxModeSchema,
  destinations: z.array(destinationSchema).max(RUN_DESTINATIONS_MAX),
  otherDestinations: z.number().int().min(0).max(SANDBOX_COUNT_MAX),
});
