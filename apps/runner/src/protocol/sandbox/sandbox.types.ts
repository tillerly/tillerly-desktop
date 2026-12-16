import type { z } from 'zod';
import type {
  destinationRefusalSchema,
  destinationSchema,
  refusedFolderSchema,
  sandboxModeSchema,
  sandboxReportSchema,
} from './sandbox.validators';

export type SandboxMode = z.infer<typeof sandboxModeSchema>;

export type DestinationRefusal = z.infer<typeof destinationRefusalSchema>;

export type Destination = z.infer<typeof destinationSchema>;

export type RefusedFolder = z.infer<typeof refusedFolderSchema>;

export type SandboxReport = z.infer<typeof sandboxReportSchema>;
