import type { z } from 'zod';
import type {
  desktopStartPhaseSchema,
  desktopStartSchema,
  desktopUpdatePhaseSchema,
  desktopUpdateSchema,
  startFailureKindSchema,
  startFailureSchema,
} from './bridge.validators';

// An update of Tillerly Desktop, as the application tells its windows.
export type DesktopUpdatePhase = z.infer<typeof desktopUpdatePhaseSchema>;
export type DesktopUpdate = z.infer<typeof desktopUpdateSchema>;

// This machine's API, as the application tells the dashboard's start gate, and what failed in
// its start.
export type DesktopStartPhase = z.infer<typeof desktopStartPhaseSchema>;
export type DesktopStart = z.infer<typeof desktopStartSchema>;
export type StartFailureKind = z.infer<typeof startFailureKindSchema>;
export type StartFailure = z.infer<typeof startFailureSchema>;
