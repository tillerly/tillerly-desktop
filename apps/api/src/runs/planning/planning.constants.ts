import { ACTOR_ORDER, RUNNER_ACCESS } from '../../actors/actor-definitions.constants';
import type { ActorType, RunnerAccess } from '../../actors/actors.types';
import type { ConnectorRole } from '../../connectors/integrations/integrations.types';
import type {
  FileAccess,
  GitAccessKind,
  ShellAccess,
} from '@tillerly/runner/protocol/harnesses/harnesses.types';
import type { Blocked, ServerGrant, SessionTools } from './planning.interface';
import type { RunnerWaitState } from '../../runners/runners.types';
import type { RunBlockedCode } from '../runs.types';
import { RUNNER_SERVER, RUNNER_TOOLS } from '@tillerly/runner/protocol/runs/runs.constants';

// The branch a resolver's prompt names before it has one: the agent writes its branch there, in the
// page that opens its pull request too ({{pullRequestCreateUrl}}).
export const PROMPT_BRANCH = '[BRANCH]';

// The files of the CIs no plug-in brings, which a resolver's prompt lists after the adapters' among
// where a repository's checks are ({{ciConfigFiles}}): never empty, so that the prompt always
// has its example. A plug-in that brings one of these CIs takes its file from here: the boundaries
// scan refuses the domain's naming a provider.
export const COMMON_CI_CONFIG_FILES: readonly string[] = ['Jenkinsfile'];

// The blocked reason of a run whose member is in no team (D51): they work only from one.
export const OWNER_IN_NO_TEAM =
  'Its member is in no team: an admin of the organization adds them to one';

// The blocked reason of a run whose owner's harness has no default model. A ready harness has one
// (HarnessReadinessUtils): the row only narrows its type.
export const NO_DEFAULT_MODEL = 'No default model: choose one on the Harness page';

// What each access to the Runner's own MCP server grants (an actor's definition names its access):
// every session asks its member through it for what its Policy does not allow (ask_permission, D154).
const GRANTS_OF_RUNNER_ACCESS: Record<RunnerAccess, readonly ServerGrant[]> = {
  none: [{ server: RUNNER_SERVER, tools: [RUNNER_TOOLS.ask] }],
  every_tool: [{ server: RUNNER_SERVER, tools: Object.values(RUNNER_TOOLS) }],
};

// Who is granted the Runner's tools: a resolver alone works on its tickets' repositories; every
// agent asks its member (ask_permission).
export const RUNNER_GRANTS = Object.fromEntries(
  ACTOR_ORDER.map((type) => [type, GRANTS_OF_RUNNER_ACCESS[RUNNER_ACCESS[type]]]),
) as Record<ActorType, readonly ServerGrant[]>;

// What a resolver session needs beyond its actor's connectors and policy, for a ticket that needs
// nothing more: every one but a fix of the build (TicketSelectionUtils.extrasFor).
export const NO_EXTRAS: SessionTools = { connectorKeys: [], grants: [] };

// What a prompt says of a role its session does not reach: no connector, or one it is not given.
export const NO_GUIDE: Record<ConnectorRole, string> = {
  tickets: 'No ticket tracker is connected: do not look for tickets, and say so in your report.',
  documentation: 'No documentation is connected: rely on the code and on what you are told.',
  logs: 'No logs are connected: say so in your report, and stop.',
};

// What a repository's line of the planner's prompt says of a page its Documentation does not name.
export const NO_DOCUMENTATION_PAGE = 'none';

// What a policy asks of a harness, as a refusal names it: "the Resolver edits only its worktrees".
export const POLICY_WORDS: {
  files: Record<FileAccess, string>;
  shell: Record<ShellAccess, string>;
  git: Record<GitAccessKind, string>;
} = {
  files: { read: 'only reads its files', edit_worktrees: 'edits only its worktrees' },
  shell: { none: 'runs no command', confined: 'runs its commands in a sandbox' },
  git: {
    none: 'runs no git command',
    history: 'only reads the git history',
    own_branches: "pushes only its tickets' branches",
  },
};

// The roles of its project a session cannot start without, as the member reads them.
export const CONNECTOR_ROLE_NAMES = {
  tickets: 'Tickets',
  documentation: 'Documentation',
  logs: 'Logs',
} as const;

// A run whose project is gone has nothing left to do.
export const NO_PROJECT: Blocked = {
  ok: false,
  reason: 'The run has no project',
  code: 'other',
  cancel: true,
};

// The code of a wait for the owner's Runner, by where the Runner is (D150), or for their pause to end
// (D204).
export const RUNNER_WAIT_CODES: Record<RunnerWaitState, RunBlockedCode> = {
  paused: 'paused',
  offline: 'runner_offline',
  connecting: 'runner_connecting',
  not_paired: 'runner_not_paired',
};
