import type { z } from 'zod';
import type {
  desktopMachinePhaseSchema,
  desktopMachineSchema,
  desktopMachineSettingsSchema,
  desktopMutesSchema,
  desktopStartPhaseSchema,
  desktopStartSchema,
  desktopUpdatePhaseSchema,
  desktopUpdateSchema,
  machineActionSchema,
  machineChangeSchema,
  machineConfirmedSchema,
  machineFailureSchema,
  machineMuteSchema,
  machinePairingSchema,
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

// The person's machine as the application tells Settings › This machine (D206), what the page may ask of
// it, and each change of its settings.
export type DesktopMachinePhase = z.infer<typeof desktopMachinePhaseSchema>;
export type DesktopMachine = z.infer<typeof desktopMachineSchema>;
export type DesktopMachineSettings = z.infer<typeof desktopMachineSettingsSchema>;
export type MachineFailure = z.infer<typeof machineFailureSchema>;
export type MachineAction = z.infer<typeof machineActionSchema>;
export type MachinePairing = z.infer<typeof machinePairingSchema>;
export type MachineConfirmed = z.infer<typeof machineConfirmedSchema>;
export type DesktopMutes = z.infer<typeof desktopMutesSchema>;
export type MachineChange = z.infer<typeof machineChangeSchema>;
export type MachineMute = z.infer<typeof machineMuteSchema>;
