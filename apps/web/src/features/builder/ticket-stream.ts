import type {
  BuilderStep,
  BuilderStepView,
  BuilderTicketView,
} from '@tillerly/contracts/builder/builder.types';
import { BUILDER_FLOW } from '@tillerly/contracts/builder/builder.constants';
import type { LogKind } from '@tillerly/runner/protocol/runs/runs.types';
import {
  CircleCheckIcon,
  ChevronRightIcon,
  MessageSquareTextIcon,
  XIcon,
  type LucideIcon,
} from 'lucide-react';
import { actingStepOf } from './ticket-groups';
import type { RunLogView } from '@tillerly/contracts/runs/views/views.types';

// What the stream of a Builder ticket's page shows: the attempt of one Step, chosen on the
// rail and kept in the URL, so that a reload or a link keeps it.

export const STEP_PARAM = 'step';

const stepIn = (param: string | null): BuilderStep | null =>
  BUILDER_FLOW.find((step) => step === param) ?? null;

// The last Step a session worked on: the one whose log says what happened most recently.
const lastSessionStepOf = ({ steps }: Pick<BuilderTicketView, 'steps'>): BuilderStepView | null =>
  steps.findLast((view) => view.detail.runId !== undefined) ?? null;

// The Step whose attempt the stream shows: the one in the URL; else the last a session worked on;
// else the one that waits for the member, or the first of the flow.
export const streamStepOf = (
  ticket: Pick<BuilderTicketView, 'steps' | 'currentStep'>,
  param: string | null,
): BuilderStepView | null => {
  const chosen = stepIn(param);
  return (
    ticket.steps.find((view) => view.step === chosen) ??
    lastSessionStepOf(ticket) ??
    actingStepOf(ticket) ??
    ticket.steps.at(0) ??
    null
  );
};

// The URL with another Step chosen, its other parameters (the list's status) kept.
export const withStep = (params: URLSearchParams, step: BuilderStep): URLSearchParams => {
  const next = new URLSearchParams(params);
  next.set(STEP_PARAM, step);
  return next;
};

// How a kind of line of a session's log reads in the stream: whether it is shown at all — what the
// harness says of itself and the retries of its API are the run's page's —, its mark, and its weight
// and colour. A failure is the only red line (D139).
interface StreamKind {
  shown: boolean;
  icon: LucideIcon;
  className: string;
}

export const STREAM_KIND: Record<LogKind, StreamKind> = {
  system: { shown: false, icon: ChevronRightIcon, className: '' },
  retry: { shown: false, icon: ChevronRightIcon, className: '' },
  text: { shown: true, icon: MessageSquareTextIcon, className: 'text-foreground' },
  tool: { shown: true, icon: ChevronRightIcon, className: 'text-text-2' },
  tool_error: { shown: true, icon: XIcon, className: 'font-semibold text-destructive' },
  stderr: { shown: true, icon: XIcon, className: 'text-destructive' },
  result: { shown: true, icon: CircleCheckIcon, className: 'font-semibold text-foreground' },
};

export interface StreamLine {
  seq: number;
  at: string;
  kind: LogKind;
  // The first line of the message: the stream is read down, the run's page reads a line whole.
  text: string;
}

const firstLineOf = (message: string): string => message.split('\n', 1)[0] ?? '';

// A session's log, condensed to what it did: one row per message, tool call, failure and result.
export const streamLinesOf = (lines: readonly RunLogView[]): StreamLine[] =>
  lines
    .filter((line) => STREAM_KIND[line.kind].shown)
    .map((line) => ({
      seq: line.seq,
      at: line.at,
      kind: line.kind,
      text: firstLineOf(line.message),
    }));

// How close to its end a scrolled stream still counts as at its end: a row's height.
const AT_END_PX = 24;

// Whether the member is reading the end of the stream, which then follows new lines; scrolled up
// to read back, it stays where they are.
export const isAtEnd = ({
  scrollTop,
  scrollHeight,
  clientHeight,
}: Pick<HTMLElement, 'scrollTop' | 'scrollHeight' | 'clientHeight'>): boolean =>
  scrollHeight - scrollTop - clientHeight <= AT_END_PX;
