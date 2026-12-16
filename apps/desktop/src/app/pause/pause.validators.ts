import { myRunnerViewSchema } from '@tillerly/contracts/runners/runners.validators';

// What the tray reads of the person's machine (D204), from the API's own view of it: whether their
// sessions are paused.
export const pausedSchema = myRunnerViewSchema.pick({ paused: true });
