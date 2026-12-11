import type { ReportedRun } from '../protocol/runs/runs.interface';
import type { OutboxEnding, OutboxMessage, PostOutcome, RunReport } from './control-plane.types';

// A pairing the Runner asks for (D157): of which control plane, and its code and the link that
// approves it once the control plane gave them — null while it has not answered.
export interface PairingAsked {
  controlPlane: string;
  code: string | null;
  approveUrl: string | null;
}

// An event the control plane pushed: its name and its data (JSON), as its transport delivered it — on
// HTTP, an event of the stream, its data lines joined.
export interface ControlPlaneEvent {
  type: string;
  data: string;
}

// The complete events of what the stream sent so far, and the start of the next one.
export interface ParsedSse {
  events: ControlPlaneEvent[];
  rest: string;
}

// A message of a run waiting to be sent.
export interface OutboxItem {
  runId: string;
  message: OutboxMessage;
}

// What one report sends: the first items of the queue, all of one run.
export interface OutboxBatch {
  runId: string;
  report: RunReport;
  body: object;
  // How many items of the queue it sends.
  size: number;
  // Whether it carries the run's result.
  final: boolean;
}

// What the Runner keeps across its restarts: the runs it holds and the reports not taken yet.
export interface RunnerJournal {
  held: ReportedRun[];
  items: OutboxItem[];
}

// A run the outbox is done with.
export interface OutboxSettlement {
  runId: string;
  ending: OutboxEnding;
}

// A rule of what the HTTP status of an answer means.
export interface PostAnswer {
  holds: (status: number) => boolean;
  outcome: PostOutcome;
}

// A session's call to the workflow MCP server, as the Runner relays it (D94): its run token, its body
// as the session sent it, the headers of its transport it keeps (RELAYED_HEADERS), and what aborts it.
export interface RelayedCall {
  runToken: string;
  body: string;
  headers: Record<string, string>;
  signal: AbortSignal;
}

// What the control plane answered it, handed back to the session as it came.
export interface RelayAnswer {
  status: number;
  contentType: string | null;
  body: string;
}

// What decides whether the Runner opens the browser on its pairing's link (D77, BROWSER_OPENS_WHEN):
// how it was started, where it runs, and the link the control plane gave it.
export interface BrowserFacts {
  // Not started with --no-browser.
  browser: boolean;
  // Its output is a terminal: a person reads it, no service runs it (D78).
  interactive: boolean;
  platform: NodeJS.Platform;
  // On Linux, a desktop to open it on (DISPLAY or WAYLAND_DISPLAY): none over SSH.
  display: boolean;
  link: string;
}
