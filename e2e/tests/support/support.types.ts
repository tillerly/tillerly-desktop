// A code host of the stack, by the key of its connector: the fake vendors have the three.
export type CodeHostKey = 'bitbucket' | 'github' | 'gitlab';

// A Step of the Builder's flow, the state of one and a Builder ticket's status, as the API's enums
// name them.
export type BuilderStepName =
  'plan' | 'publish' | 'resolve' | 'pull_request' | 'ci' | 'qa' | 'merge';

export type BuilderStepStateName =
  'pending' | 'running' | 'waiting' | 'needs_you' | 'done' | 'skipped' | 'failed' | 'closed';

export type BuilderTicketStatusName = 'active' | 'done' | 'declined';

// The kinds of line of a session's log a test writes.
export type SeededLogKind = 'system' | 'text' | 'tool' | 'tool_error' | 'result';

// Who asks a human action a test writes: an agent, as the API's enum names it.
export type HumanActionAuthorName = 'resolver' | 'triage';

// The agents whose sessions a test seeds with a cost (Outcomes' spend by agent).
export type SeededAgent = 'resolver' | 'planner';

// The agents a member writes Custom prompts of, as /api/prompts names them: all four.
export type PromptAgent = 'triage' | 'resolver' | 'planner' | 'publisher';

// Where a block of the library comes from, as /api/prompt-blocks names it.
export type PromptBlockOrigin = 'builtin' | 'custom';

// The parts of a Default prompt, as a revision names them.
export type PromptPartName = 'core' | 'instructions';

// The kinds of prompt a session ran, as its view names them.
export type SessionPromptKind = 'default' | 'version' | 'firstVersion';

// Whose a tenant is (D174), as the database names it.
export type TenantKind = 'personal' | 'organization';

// A member's role in an organization; a person's own tenant gives none.
export type OrganizationRole = 'admin' | 'member';

// What failed in a start of this machine's API, as start-failure.json names it.
export type StartFailureKindName = 'migration' | 'postgres' | 'api';

// The local PostgreSQL's two roles: the migrations', the API's.
export type LocalDatabaseRole = 'tillerly' | 'tillerly_api';

// The system's theme Electron gives its windows (nativeTheme.themeSource), set by a test.
export type SystemTheme = 'dark' | 'light';
