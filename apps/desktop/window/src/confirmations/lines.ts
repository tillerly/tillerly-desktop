import type { ConfirmationLine } from '@tillerly/runner/protocol/control/control.types';

// A line this machine confirms (D160): a command run outside the sandbox, or a command secret's
// command and the variable it fills.
export type LineKind = 'command' | 'secret';

export const lineKindOf = (line: ConfirmationLine): LineKind =>
  line.variable === null ? 'command' : 'secret';

// What names each kind, in the window and in Settings of this machine.
export const LINE_KIND_LABEL = {
  command: 'window.confirm.command',
  secret: 'window.confirm.secret',
} as const satisfies Readonly<Record<LineKind, string>>;

// The keys of a job's tickets, as one line; none for a triage or a plan.
export const ticketsOf = (tickets: readonly string[]): string => tickets.join(', ');
