import type { CheckoutProject, SessionTicket } from '../protocol/projects/projects.interface';

// Where a run works on the machine of its Runner, as its checkout resolved it: absolute paths there.
export interface WorkingArea {
  cwd: string;
  // The folders the harness may also read and write (--add-dir).
  addDirs: string[];
  // The folders to create before the harness starts.
  ensureDirs: string[];
  // The folders its session writes, beside its run's TMPDIR and the caches (D176): its slot's
  // tickets for a resolver, its folder for a plan; none for a session in its repository.
  writable: string[];
  // The repository whose .nvmrc picks the Node version of the agent's commands; null for a plan.
  repoPath: string | null;
  // The paths a prompt names, by placeholder (CHECKOUT_PLACEHOLDERS): the Runner fills them in.
  paths: Record<string, string>;
  // The clones its session reads — the member's, or the Runner's own: never changed by its session, by
  // a tool, a command or git.
  clones: string[];
  // The local secrets of those clones (LocalSecretsUtils): no tool of its agent reads them.
  localSecrets: string[];
  // What the checkout tells the session's log before its harness starts: a fetch that failed, the
  // session working on the last one.
  notices: string[];
  // The repository of each ticket of a resolver's session, opened by the Runner's tools (D86); none
  // for another session.
  tickets: TicketPlace[];
  // The folders of the tickets of its project's other slots, which its session never writes (D86);
  // none for a session that is not a resolver's.
  otherSlotsTickets: string[];
}

// Where a ticket's repository is (D86): the clone it borrows the objects of, its worktree, its git
// data, and where it is made, and its configuration written, before they are moved in place — a
// folder its session's sandbox denies.
export interface TicketRepositoryAt {
  clone: string;
  worktree: string;
  gitData: string;
  partial: string;
}

export interface TicketPlace extends SessionTicket, TicketRepositoryAt {
  // The branch a new ticket's branch starts from: the project's, else the remote's default one.
  baseBranch: string | null;
  // The SSH key of the project's code host account its fetch and its push run with; null: the
  // machine's git login (GitUtils.loginOf).
  sshKeyPath: string | null;
}

// A ticket of a resolver's session, and where its project's clone and its slot's folder are.
export interface TicketPlaceInput {
  ticket: SessionTicket;
  project: CheckoutProject;
  clone: string;
  slotDir: string;
}

// A working area as a kind of checkout lays it out, and the clones its session reads, whose local
// secrets it then hides.
export interface LaidOutArea {
  area: Omit<WorkingArea, 'clones' | 'localSecrets' | 'notices'>;
  clones: string[];
}

// Where a clone of the Runner's own goes, and the folder it is made in before it is moved there.
export interface ClonePlace {
  path: string;
  partial: string;
}

// How the Runner runs one git command (GitUtils.run): how long it may take, what stops it before, the
// settings it runs with — MANAGED_GIT_CONFIG unless said —, and its environment — the Runner's own
// without GIT_* unless said (GitUtils.withLogin: what the machine's git login needs).
export interface GitRun {
  timeoutMs: number;
  signal?: AbortSignal;
  settings?: readonly string[];
  env?: NodeJS.ProcessEnv;
}

// How the Runner runs a git command of its own clones (ManagedCloneUtils): how long it may take, what
// stops it, and the SSH key of the project's account it reaches the code host with — null: the
// machine's git login.
export interface CloneGitRun {
  timeoutMs: number;
  signal: AbortSignal;
  sshKeyPath: string | null;
}

// What stops a git command of a ticket's repository, how long it may take — TICKET_GIT_TIMEOUT_MS
// unless said —, and the environment it runs with when not GitUtils' read-only one.
export interface TicketGitRun {
  signal: AbortSignal;
  timeoutMs?: number;
  env?: NodeJS.ProcessEnv;
}

// Where a ticket's git data and the folder it is made in are, in a folder of tickets' repositories
// (WorktreeFoldersUtils.ticketRepositoryOf): beside the worktree, each in a folder of its own.
export interface TicketRepositoryFolders {
  gitData: string;
  partial: string;
}

// A clone of the Runner's own made ready for a session: where it is, and what its fetch left to say.
export interface ReadyClone {
  path: string;
  notices: string[];
}

// How the folders of clones are read (ServedClonesUtils): passing over a folder or a `.git` it cannot
// read, for the listing of the worktrees, or refusing on it, for a session's denials (a security
// check never fails open in silence).
export interface FolderReading {
  // The folders directly in a folder.
  foldersIn(path: string): Promise<string[]>;
  // Whether a folder is a clone.
  isClone(path: string): Promise<boolean>;
}
