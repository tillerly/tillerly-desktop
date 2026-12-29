import type { CheckoutKind } from './projects.types';

// Why a Runner could not list its member's folder, in its words, is cut to this length.
export const SCAN_FAILURE_MAX_CHARS = 500;

// What a listing of a member's folder by their Runner may hold: a folder of more
// repositories is not listed, and the Runner says so; the folders of the member's projects it looks
// at are as many at most. A path is as long as the longest Linux takes, a remote as a browser's URL.
export const MAX_LISTED_REPOSITORIES = 2_000;
export const LISTED_NAME_MAX_CHARS = 255;
export const LISTED_PATH_MAX_CHARS = 4_096;
export const REMOTE_URL_MAX_CHARS = 2_048;

// A remote's credentials, which never leave the member's machine: the whole user part of
// an HTTP(S) URL — a token is often written there as the user —, and the password of any other
// scheme's URL, whose user (ssh://git@) its clone needs. The user part ends at the last `@` before the
// path. A clone's remote is read as the clone configures it (`git config --get remote.origin.url`,
// RepositoryScannerUtils), credentials written into it included.
export const REMOTE_HTTP_USER = /^(https?:\/\/)[^/?#]*@/i;
export const REMOTE_PASSWORD = /^([a-z][a-z0-9+.-]*:\/\/[^/?#:@]*):[^/?#]*@/i;

// The placeholders of a prompt that name a path only the Runner knows, by the kind of working area.
// The run planner leaves them in the job's prompt and the Runner fills them from the working area its
// checkout resolved: the one list both sides read (CheckoutPlaceholdersUtils). The repositories of a
// plan are named by their position in the request: repositoryPath1, repositoryPath2, …
export const CHECKOUT_PLACEHOLDERS = {
  repository: ['repoPath'],
  worktrees: ['repoPath', 'worktreesDir'],
  plan: [],
} as const satisfies Record<CheckoutKind, readonly string[]>;

export const PLAN_REPOSITORY_PLACEHOLDER = 'repositoryPath';

// A URL the Runner clones a project from (D83): SSH or HTTPS, a host of labels that start and end
// with a letter or a digit (never `.` or `..`), then segments that start with neither a dot nor a
// dash — no option git would read, no way out of the clones folder — ending in .git. What a job
// carries is parsed by it before git sees it.
const CLONE_HOST = '[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*';
const CLONE_SEGMENT = '[a-z0-9_][a-z0-9._-]*';
export const CLONE_URL = new RegExp(
  `^(?:git@${CLONE_HOST}:|ssh://git@${CLONE_HOST}(?::\\d+)?/|https://${CLONE_HOST}/)${CLONE_SEGMENT}(?:/${CLONE_SEGMENT})+\\.git$`,
  'i',
);
export const CLONE_URL_RULE =
  'a clone URL ending in .git, starting with https://, ssh://git@ or git@';

// A base branch a job names, the one a clone's working tree follows: any name git takes for a branch
// (git check-ref-format) — no leading `-` or `/`, no `..`, `@{`, `//`, control character, space or
// `~^:?*[\`, no part starting with `.` or ending in `.lock`, no trailing `/` or `.`. The Runner names
// it by its full ref, so it is never read as an option.
export const BASE_BRANCH_NAME =
  /^(?!-)(?!\/)(?!.*\.\.)(?!.*@\{)(?!.*\/\/)(?!.*(?:^|\/)\.)(?!.*\.lock(?:\/|$))(?!.*[/.]$)[^\x00-\x20\x7f~^:?*[\\]+$/u;
export const BASE_BRANCH_RULE = 'a name git takes for a branch, such as main';

// The path of the SSH key a project's code host account names on its member's machine: absolute
// (`/…`) or under the home folder (`~/…`), of letters, digits and `._/~-` only — no space, no quote,
// nothing a shell reads —, so that the Runner may put it in git's SSH command. The API validates the
// account's field with the same rule, and the job's schema reads it again.
export const SSH_KEY_PATH = /^(\/|~\/)[A-Za-z0-9._\/~-]+$/;
export const SSH_KEY_PATH_RULE =
  'a path starting with / or ~/, of letters, digits, dots, slashes, tildes, dashes and underscores';
export const SSH_KEY_PATH_MAX = 255;
