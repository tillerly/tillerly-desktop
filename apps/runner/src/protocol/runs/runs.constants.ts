// The name the workflow MCP server has in a run, and in the permissions of the actors.
export const WORKFLOW_SERVER = 'workflow';

// The MCP server the Runner serves to a session, by the name it has in the run (D24, D86), and its
// tools: what opens, syncs, pushes and removes a ticket's repository.
export const RUNNER_SERVER = 'runner';
export const RUNNER_TOOLS = {
  open: 'open_worktree',
  sync: 'sync_worktree',
  push: 'push_branch',
  remove: 'remove_worktree',
  // Asked by the harness itself, as its permission prompt tool (D154): every agent is given it.
  ask: 'ask_permission',
} as const;

// Why a run ended without its harness deciding it.
export const RUN_ENDINGS = {
  cancelled: 'Cancelled from the dashboard',
  interrupted: 'The service stopped while the run was in progress',
  runnerStopped: 'The machine stopped while the run was in progress',
  // Its member revoked their Runner, or paired another one.
  runnerRevoked: 'The machine was revoked while the run was in progress',
} as const;
