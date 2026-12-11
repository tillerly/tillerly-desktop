import type { RemoteShape } from '../../../common/common.interface';
import { OWNER_AND_NAME_PATH } from '../../../connectors/code-hosts/code-hosts.constants';
import type { CatalogueConnector } from '../../../connectors/connectors.interface';
import type { PullRequestState } from '../../../connectors/code-hosts/code-hosts.types';
import type { BitbucketPullRequestState } from './bitbucket.types';

export const BITBUCKET_CONNECTOR_KEY = 'bitbucket';
// What a resolver's prompt calls the code host its repository is on.
export const BITBUCKET_NAME = 'Bitbucket';

// Bitbucket Pipelines' configuration, at the root of a repository.
export const BITBUCKET_CI_CONFIG_FILES: readonly string[] = ['bitbucket-pipelines.yml'];
export const BITBUCKET_DEFAULT_API_URL = 'https://api.bitbucket.org/2.0';
// The site of Bitbucket Cloud, where a pull request is read.
export const BITBUCKET_SITE_URL = 'https://bitbucket.org';
// Where a repository is cloned from over SSH: git@bitbucket.org:<workspace>/<repository>.git.
export const BITBUCKET_SSH_REMOTE = 'git@bitbucket.org';

// The hosts of Bitbucket's git and of its API: a confined session never reaches them (D87).
export const BITBUCKET_HOSTS: readonly string[] = ['bitbucket.org', '*.bitbucket.org'];
export const BITBUCKET_MAX_PAGES = 10;
// The status that refuses the credential for every repository: a read of several ends at it.
export const BITBUCKET_UNAUTHORIZED = 401;

// What Bitbucket answers for a branch, a repository or a pull request it does not have.
export const BITBUCKET_NOT_FOUND = 404;
export const BITBUCKET_REFUSAL_FALLBACK =
  'the token lacks a read scope for pull requests or repositories';

// A Bitbucket Cloud remote (D164): its host, `ssh.` and `altssh.bitbucket.org` read as it, and a
// repository by its workspace and its name.
export const BITBUCKET_REMOTE: RemoteShape = { host: 'bitbucket.org', path: OWNER_AND_NAME_PATH };

// Every state a pull request can be in: Bitbucket lists only the open ones unless asked.
export const BITBUCKET_ANY_STATE = 'state=OPEN&state=MERGED&state=DECLINED&state=SUPERSEDED';
// Bitbucket's states of a pull request in the domain's words: declined and superseded are closed.
export const BITBUCKET_PULL_REQUEST_STATES: Record<BitbucketPullRequestState, PullRequestState> = {
  OPEN: 'open',
  MERGED: 'merged',
  DECLINED: 'closed',
  SUPERSEDED: 'closed',
};

// What separates a comment's creation time from its id in its cursor (BitbucketCursorUtils).
export const BITBUCKET_CURSOR_SEPARATOR = '|';

// The pull requests of a branch read at once, newest first.
export const BITBUCKET_BRANCH_PAGE = 10;
// What a quoted value of a query escapes.
export const BITBUCKET_QUERY_ESCAPED = /["\\]/g;

// Bitbucket, read by this service with a stored credential: the projects' code host.
export const BITBUCKET_CONNECTOR: CatalogueConnector = {
  defaults: {
    key: BITBUCKET_CONNECTOR_KEY,
    name: BITBUCKET_NAME,
    description:
      'The resolvers read their pull requests and the review comments, through this service, read-only. Create an API token with the read scopes for pull requests and repositories only.',
    kind: 'api',
    authMode: 'credential',
    authScheme: 'basic',
    url: BITBUCKET_DEFAULT_API_URL,
    harnessServerName: null,
    tracker: null,
    minimumTools: null,
  },
  guidance: {
    credentialHelp: 'bitbucket',
    harnessHelp: null,
    apiUrlExample: null,
    ticketsKey: null,
  },
  group: 'code_host',
  agentMcp: null,
};
