import type { PullRequest } from '../connectors/code-hosts/code-hosts.interface';
import type { ProjectActorType } from '../actors/actors.types';
import type { ConnectorRole } from '../connectors/integrations/integrations.types';
import type { ConnectionWrite, ScanState } from './projects.interface';

// The roles of a project, in the order they are written: a connector set before the triage reads
// it, a connector removed after.
export const CONNECTOR_ROLES: readonly ConnectorRole[] = ['tickets', 'documentation', 'logs'];

// The actor of a project's triage, and the one whose configuration holds its Follow comments.
export const TRIAGE_ACTOR: ProjectActorType = 'triage';

// The actors a project has a configuration of: the triage is scheduled by each member instead
// (triage_schedules, D39).
export const CONFIGURED_ACTOR_TYPES: readonly ProjectActorType[] = ['resolver'];
export const FOLLOW_COMMENTS_ACTOR: ProjectActorType = 'resolver';

// Nothing asked, nothing answered: a member's listing before the first one, or since the API started.
export const NO_SCAN: ScanState = {
  askedAt: null,
  answeredAskAt: null,
  answeredAt: null,
  result: null,
  failure: null,
};

// What a write stores in the fields of the other roles: nothing.
export const NO_ROLE_FIELDS = {
  projectKey: null,
  label: null,
  adrLocation: null,
  domainLocation: null,
} as const satisfies Omit<ConnectionWrite, 'role' | 'connectorId'>;

// The repositories one import takes at most: each is read from the code host.
export const MAX_IMPORT = 20;

// The longest base branch a member may choose (D120): what git takes is longer than any in use.
export const BRANCH_NAME_MAX = 255;
// The longest search of a project's branches.
export const BRANCH_QUERY_MAX = 100;

// The longest search of the repositories to import.
export const IMPORT_QUERY_MAX = 100;

// The longest key of a code host's connector an import names.
export const CODE_HOST_KEY_MAX = 64;
// The longest cursor of a page of the code host that a search sends back: opaque, its adapter's.
export const PAGE_CURSOR_MAX = 200;

// The open pull requests of a repository when they cannot be read: its branches named with none (D136).
export const NO_OPEN_PULL_REQUESTS: readonly PullRequest[] = [];
