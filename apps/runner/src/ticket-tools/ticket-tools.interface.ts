import type { IncomingMessage, ServerResponse } from 'node:http';
import type { TicketPlace } from '../projects/projects.interface';

// A session this Runner runs now, as the tools of its MCP server see it (D86): its run, the
// repositories of its tickets, and what stops their git when the session is cancelled or the Runner
// stops.
export interface RunningSession {
  runId: string;
  // Whose work it is, by its tenant's name (D175): shown by the app; null from an older API.
  tenant: string | null;
  tickets: TicketPlace[];
  // The folder of its slot's tickets' repositories, which its sandbox writes; none for a session of
  // no slot's folder (a triage, a plan).
  slotDir: string | null;
  stopping: AbortSignal;
}

// What open_worktree answers: the ticket's worktree, its branch, what it was made from — null when it
// was there —, and why the clone's fetch failed, if it did.
export interface OpenedWorktree {
  worktree: string;
  branch: string;
  madeFrom: string | null;
  fetchFailed: string | null;
}

// A branch of the code host, as the clone last fetched it: null when it has none, or no commit.
interface FetchedBranch {
  name: string | null;
  commit: string | null;
}

// What sync_worktree answers: where the base branch and the ticket's branch are on the code host.
export interface SyncedWorktree {
  baseBranch: FetchedBranch;
  branch: FetchedBranch;
  fetchFailed: string | null;
}

// What push_branch answers: the branch the code host now has, at that commit.
export interface PushedBranch {
  branch: string;
  commit: string;
}

// What remove_worktree answers: the worktree deleted, with the ticket's git data.
export interface RemovedWorktree {
  removed: string;
}

// What the Runner's MCP server reads of a request before any of it is handled.
export interface ToolsRequestFacts {
  method: string | undefined;
  path: string;
  host: string | undefined;
  contentType: string | undefined;
  // Sec-Fetch-Site: a browser says it, an agent's MCP client does not.
  fetchSite: string | undefined;
  // The port the server listens on.
  port: number;
  // Whether the token is of a session this Runner runs now.
  known: boolean;
}

// How the Runner's MCP server refuses a request, in JSON-RPC's error.
export interface ToolsRefusal {
  status: number;
  code: string;
  message: string;
}

export interface ToolsAccessRule {
  holds: (request: ToolsRequestFacts) => boolean;
  refusal: ToolsRefusal;
}

// A session's call the Runner's server let through: its request and response, its session, the run
// token it came with, and its body as read.
export interface ServedCall {
  req: IncomingMessage;
  res: ServerResponse;
  session: RunningSession;
  runToken: string;
  body: string;
}
