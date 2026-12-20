import type { z } from 'zod';
import type { alertActionSchema, alertSchema, alertLevelSchema } from './overview.validators';
import type { RunnerWait } from '../runners/runners.interface';
import type { WaitingReason } from '../runs/views/views.interface';
import type { WaitingAlertReason } from './overview.interface';

export type Alert = z.infer<typeof alertSchema>;

export type AlertLevel = z.infer<typeof alertLevelSchema>;

export type AlertAction = z.infer<typeof alertActionSchema>;

// What a waiting session says in the alert now, by its code, and the page that fixes it
// (WaitingReasonsUtils).
export type ReasonNow = (waiting: WaitingReason, live: RunnerWait | null) => WaitingAlertReason[];
