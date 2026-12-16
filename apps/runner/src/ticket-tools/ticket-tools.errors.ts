import { RejectedError } from '../common/domain-error';

// A tool of the Runner was asked for a ticket its session was not started with (D86): its job carries
// the open tickets of its slot and the one it is started for. One it started tracking meanwhile has its
// repository in its next session.
export class TicketNotOfSession extends RejectedError {
  readonly code = 'TICKET_NOT_OF_SESSION';

  constructor(key: string, keys: readonly string[]) {
    super(
      `${key} is not a ticket of this session (${keys.join(', ') || 'none'}): its repository opens in its next session`,
    );
  }
}

// The ticket's branch has no commit in its repository: nothing to push.
export class TicketBranchHasNoCommit extends RejectedError {
  readonly code = 'TICKET_BRANCH_HAS_NO_COMMIT';

  constructor(key: string, branch: string) {
    super(`${branch} has no commit in the repository of ${key}: open it, commit, then push`);
  }
}

// The code host refused the ticket's branch: git's first line says why. A branch it moved meanwhile
// is refused too, never forced: the session brings its commits in, then pushes again.
export class BranchNotPushed extends RejectedError {
  readonly code = 'BRANCH_NOT_PUSHED';

  constructor(branch: string, reason: string) {
    super(
      `${branch} was not pushed: ${reason}. If the code host has commits your worktree lacks, call sync_worktree, run git fetch origin and merge them, then push again`,
    );
  }
}

// The Runner's MCP server is asked its address before it listens: never once the Runner has started.
export class ToolsServerNotStarted extends RejectedError {
  readonly code = 'TOOLS_SERVER_NOT_STARTED';

  constructor() {
    super("The machine's tools are not listening yet");
  }
}
