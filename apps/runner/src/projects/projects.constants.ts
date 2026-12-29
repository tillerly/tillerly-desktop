// The branches a repository's base branch is looked for among, in this order, when its remote does
// not name its default branch (origin/HEAD): the branch of integration first.
export const BASE_BRANCH_CANDIDATES: readonly string[] = ['develop', 'main', 'master'];

export const GIT_REMOTE_TIMEOUT_MS = 5_000;

// A host's SSH endpoint at the start of a remote's identity (host/path): `ssh.` or `altssh.` before a
// domain of two labels or more, the host it serves being what follows — git@ssh.github.com:acme/app is
// github.com's repository, as the API reads a remote (D164). `ssh.example` has no other label, and is
// a host of its own. Read only to compare two remotes (GitRemoteUtils.sameRemote): a clone's folder
// and the hosts a session may reach keep the host as written.
export const SSH_ENDPOINT = /^(?:alt)?ssh\.(?=[^./]+\.[^/]+(?:\/|$))/;

// The variables of git's environment that name another repository, configuration or work tree than
// the one it is run in: the Runner's own are never handed to the git a listing runs (`GIT_DIR`, a
// hook or an IDE task exports, would make every folder one repository).
export const GIT_ENVIRONMENT_PREFIX = 'GIT_';

// Of those variables, the ones that point git at another repository, index, object store or history than
// the folder it is run in (`git rev-parse --local-env-vars`, less its configuration's, and its namespace): dropped even from
// a git that reaches the code host with the machine's login, whose others — an SSH command, an askpass, a
// configuration of the environment that carries a credential — it needs.
export const GIT_REPOSITORY_VARIABLES: readonly string[] = [
  'GIT_ALTERNATE_OBJECT_DIRECTORIES',
  'GIT_COMMON_DIR',
  'GIT_DIR',
  'GIT_GRAFT_FILE',
  'GIT_IMPLICIT_WORK_TREE',
  'GIT_INDEX_FILE',
  'GIT_NAMESPACE',
  'GIT_NO_REPLACE_OBJECTS',
  'GIT_OBJECT_DIRECTORY',
  'GIT_PREFIX',
  'GIT_REPLACE_REF_BASE',
  'GIT_SHALLOW_FILE',
  'GIT_WORK_TREE',
];

// Why git failed when it said nothing on its standard error (GitUtils.reasonOf).
export const GIT_FAILED = 'git failed';

// The settings of every git command the Runner runs (GitUtils), on its own clones and the member's: no
// repository by an `ext::` command or a local path, none of the clone's hooks nor its fsmonitor, no
// submodule, no maintenance started in the middle of a session. LFS is as the machine's git has it.
export const MANAGED_GIT_CONFIG: readonly string[] = [
  'protocol.ext.allow=never',
  'protocol.file.allow=never',
  'core.hooksPath=/dev/null',
  'core.fsmonitor=false',
  'submodule.recurse=false',
  'gc.auto=0',
  'maintenance.auto=false',
];

// The folder something is made in before it is moved to its place, beside where it goes, its name
// starting with a dot: in <clonesDir>, a clone (no host of CLONE_URL starts with a dot); in a slot's
// folder, a ticket's repository, its git data and its worktree, and its configuration before it is put
// in place — the session's sandbox denies it whole (D86), so that nothing the Runner's git reads there
// is the session's.
export const PARTIAL_FOLDER = '.partial';

// How long the Runner waits for git to clone a repository, and to fetch it, before a session.
export const CLONE_TIMEOUT_MS = 600_000;
export const FETCH_TIMEOUT_MS = 120_000;

// The folder of a resolver's tickets' repositories, beside its repository: <repository>.tickets
// (D86). The worktrees of the layout before, git worktrees of the clone in <repository>.auto-resolver,
// stay where they are.
export const TICKETS_SUFFIX = '.tickets';
export const AUTO_RESOLVER_SUFFIX = '.auto-resolver';

// How deep under <clonesDir> the Runner looks for its clones: <host>/<path of the repository>, a
// code host's groups nested in groups included (GitRemoteUtils.identityOf names any depth).
export const CLONES_MAX_DEPTH = 8;

// The folder of <repository>.tickets that holds the tickets of one slot: <repository>.tickets/slot-<n>.
// The sandbox of a slot's session denies the folders of the others whole (D86), so that a session
// never writes what the git of another one runs, nor what it pushes.
export const TICKET_SLOT_FOLDER_PREFIX = 'slot-';
// A slot's folder, and its number: its number at most MAX_SLOT_FOLDER — more than a resolver ever had
// (MAX_RESOLVERS), and a folder of a slot taken away is still listed (WorktreeFoldersUtils.slotOf).
export const SLOT_FOLDER = new RegExp(`^${TICKET_SLOT_FOLDER_PREFIX}([1-9][0-9]*)$`);

// The folder of a slot's folder that holds each ticket's git data, out of any `.git` — which the
// sandbox denies — so that git runs in the sandbox: a ticket's key never starts with a dot.
export const TICKET_GIT_DATA_FOLDER = '.git-data';

export const TICKET_PARTIAL_GIT_DATA = 'git';
export const TICKET_PARTIAL_WORKTREE = 'worktree';
export const TICKET_CONFIG_DRAFT = 'config';

// What of a ticket's git data only the Runner writes, and the session's sandbox denies by its literal
// path (D86): git runs what they say — `commondir` would name another folder to read the configuration
// and the hooks from. A path with a wildcard would let the folder holding them be renamed and
// replaced.
export const TICKET_GIT_PROTECTED: readonly string[] = ['config', 'hooks', 'commondir'];

// How a ticket's repository reads the clone it was made from: its remote is the clone's folder, which
// MANAGED_GIT_CONFIG refuses for every other command, read by git's own upload-pack whatever a
// configuration says; it fetches the clone's remote-tracking branches — what the Runner last fetched
// from the code host —, and has no push URL: a push from the session's sandbox names this, and fails
// saying so (D86).
export const TICKET_FROM_CLONE: readonly string[] = [
  '-c',
  'protocol.file.allow=always',
  '-c',
  'remote.origin.uploadpack=git-upload-pack',
];
export const TICKET_FETCH_REFSPEC = '+refs/remotes/origin/*:refs/remotes/origin/*';
export const TICKET_NO_PUSH_URL = 'push-with-the-push_branch-tool';

// The settings of a clone a ticket's repository beside it keeps: what the filesystem does.
export const TICKET_FILESYSTEM_SETTINGS: readonly string[] = [
  'core.ignorecase',
  'core.precomposeunicode',
];

// How long the Runner waits for git on a ticket's repository — making one checks a whole worktree
// out —, and for the code host to take a ticket's branch.
export const TICKET_GIT_TIMEOUT_MS = 120_000;
export const PUSH_TIMEOUT_MS = 120_000;

// What a ticket's key becomes as the name of its folder: one word of letters, digits, `.`, `_` and
// `-`, any other character `_`, never a leading dot.
export const TICKET_FOLDER_UNSAFE = /[^A-Za-z0-9._-]|^\./g;

// How long the Runner's checkout waits for git to list the files a clone ignores (LocalSecretsUtils).
export const IGNORED_FILES_TIMEOUT_MS = 10_000;

// The SSH command git runs for a project whose code host account names its key (GitUtils.loginOf):
// `ssh -i '<the key>'`, then these options — only that key is offered, never the agent's others —; a
// key's path under the home folder (`~/`) is read from it.
export const SSH_COMMAND = 'ssh';
export const SSH_IDENTITY_OPTIONS: readonly string[] = ['-o', 'IdentitiesOnly=yes'];
export const SSH_HOME_PREFIX = /^~\//;
