import type { HarnessPermissionPrompt, PermissionVerdict } from '../harnesses/harnesses.interface';
import type { PermissionAnswer, PermissionKind } from '../protocol/policies/policies.types';

// What a session asks its member for (D154): a command outside the sandbox, a tool of an MCP server, a
// destination its proxy refuses — by the harness's words, as its log and its member read them. `exact`
// is the call whole (a command, a tool's arguments uncut and unredacted): it never leaves the Runner,
// and keys what is the member's answer to that call only — the request asks pending and an answer once.
export interface PermissionAsk {
  kind: PermissionKind;
  target: string;
  detail: string | null;
  exact: string;
}

// A session whose Permission requests this Runner asks and answers, from when its harness is about to
// start until it ends (LocalRunner): its run, its tickets' keys and its timeout, for the Machine
// confirmation of a command allowed (D160); what stops it; where a line of its log is told; what keeps
// its command secrets' values out of what leaves the Runner (D153); how its harness reads and answers a
// permission prompt; and whether it asks at all — a session granted ask_permission, its control plane
// taking Permission requests.
export interface PermissionSession {
  runId: string;
  tickets: string[];
  timeoutMs: number;
  stopping: AbortSignal;
  tell: (message: string) => void;
  redact: (text: string) => string;
  prompt: HarnessPermissionPrompt;
  asks: boolean;
}

// How long one ask waits for its member: until the signal aborts — the harness's call closed, the
// proxy's hold over —, then the verdict `unanswered` says.
export interface PermissionWait {
  signal: AbortSignal;
  unanswered: string;
}

// An ask waiting for its member's answer, settled once: answered — the answer and the call it was
// given on, which decides it when it is that call or covers every call, else it is decided again —, or
// stopped with a verdict (its session stopped or ended).
export interface PermissionWaiter {
  exact: string;
  answered: (answer: PermissionAnswer, answeredCall: string) => void;
  stopped: (verdict: PermissionVerdict) => void;
}

// A Permission request asked of the member and not answered yet: its id, what it asks (redacted, and
// its call whole), and the asks waiting for it. One by kind and target, as the API keeps them
// (permission_requests_one_pending): the same call asked again, or the same tool with other
// arguments, waits on it — none once the proxy's hold is over (its answer then applies to the next
// attempt of its call).
export interface PendingPermission {
  id: string;
  ask: PermissionAsk;
  waiters: Set<PermissionWaiter>;
}

// The Permission requests of one session: its answers kept for the rest of it, by kind and target, and
// what waits for its member.
export interface PermissionRun {
  session: PermissionSession;
  remembered: Map<string, PermissionAnswer>;
  pending: Map<string, PendingPermission>;
}

// A fixed limit of what runs outside the sandbox: when it holds for a command, and its words.
export interface OutsideCommandRule {
  holds: (command: string) => boolean;
  refusal: (command: string) => string;
}
