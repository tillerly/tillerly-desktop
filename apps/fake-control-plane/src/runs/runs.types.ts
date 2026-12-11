import type { RunnerResultBody } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';

// A page of a list, as pageSchemaOf answers one: its items, and the cursor of the next — null on the
// last.
export type PageOf<Item> = { items: Item[]; next: string | null };

// How a harness ran to the end, as its Runner reports it: its outcome event, or none.
export type ReportedResult = Extract<RunnerResultBody, { ended: 'finished' }>['result'];
