import type { StreamEvent } from './runner.interface';

// What the dashboard's routes ask of a person's Runner now (D172): an event on its stream — a check of
// its harnesses, a usage read, a scan, its worktrees listed or one deleted, a Permission request
// answered. False when no Runner of theirs is connected: nothing is sent, nothing is kept.
export abstract class RunnerEvents {
  abstract push(userId: string, event: StreamEvent): boolean;
}
