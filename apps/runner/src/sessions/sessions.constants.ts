import type { FileDenialAccess } from '../harnesses/harnesses.types';
import type { LogKind } from '../protocol/runs/runs.types';
import type { SandboxNames } from './sessions.types';
import type { LinkAllowance } from './sessions.interface';
import { join } from 'node:path';
import { FILE_ABSENT_CODES } from '../common/common.constants';
import { CHECKOUT_RUNNER_COMMAND } from '../config/config.constants';
import type { RunnerEdition } from '../config/config.types';

// How many times a session whose harness loaded MCP servers nothing hid starts again, with them
// hidden, before it fails (LocalRunner).
export const UNKNOWN_SERVERS_RESTARTS = 1;

// The folders of the home a confined session's commands never read nor write: its SSH keys.
export const HOME_SECRET_DIRS: readonly string[] = ['.ssh'];

// The files of the home a git login keeps its credentials in, which no sandboxed command reads (D87):
// git's own store, the netrc every HTTP client reads, the CLIs of the code hosts. The keychain of
// macOS answers inside the sandbox all the same: the code host's hosts are denied for it.
export const HOME_CREDENTIAL_FILES: readonly string[] = [
  '.git-credentials',
  '.config/git/credentials',
  '.netrc',
  '.config/gh',
  '.config/glab-cli',
  '.config/hub',
];

// The folders of the home that hold credentials, which no session reads, neither by its tools nor by
// its commands (D176): the clouds' and the clusters' logins, the registries' tokens, the
// signing keys, a password manager's, the keychains and the browsers' cookies and profiles — on macOS
// and on Linux —, beside the harness's own login (HarnessAdapterShape.homeNoRead). The machine's
// settings add to them; the control plane neither adds nor removes one.
export const HOME_NO_READ: readonly string[] = [
  '.aws',
  '.kube',
  '.npmrc',
  '.docker',
  '.config/gcloud',
  '.gnupg',
  '.pypirc',
  '.azure',
  '.terraform.d',
  '.config/op',
  'Library/Keychains',
  'Library/Cookies',
  'Library/Application Support/Google/Chrome',
  '.config/google-chrome',
  'Library/Application Support/Firefox',
  '.mozilla',
  'Library/Safari',
  'Library/Application Support/Arc',
  'Library/Application Support/BraveSoftware',
  '.config/BraveSoftware',
];

// The caches a confined session's commands write in the home (D176): the true cache folders of the
// tools, never a tool's home — a tool's home holds what runs later outside any sandbox (its global
// programs, npx's packages, the sources cargo and go build from, Maven's plugins, Gradle's wrappers
// and init scripts). On macOS, a confined session running each tool's init, install, build and test
// passes with these for npm, yarn 1 and go's build cache; cargo, go's modules, pnpm's store and
// Maven need a folder of code, which the machine's settings add (`tillerly-runner config cache
// add`, the gotchas of documents/harness.md). `.cache/<tool>` is each tool's place on Linux, not
// tried there. The machine's settings add to them; the control plane never does.
export const SESSION_CACHES: readonly string[] = [
  '.npm/_cacache',
  'Library/Caches/Yarn',
  '.cache/yarn',
  'Library/Caches/go-build',
  '.cache/go-build',
  '.pnpm-store',
  '.gradle/caches',
  '.cargo/registry/cache',
  '.cargo/registry/index',
  'go/pkg/mod/cache',
];

// The tools' folders of code a confined session never writes unless its machine adds them:
// cargo's crates' sources and git dependencies, go's modules and its checksum database, Maven's
// repository, what npx runs. A refusal on one is hinted in the session's log (CacheHintsUtils).
export const CODE_CACHES: readonly string[] = [
  '.cargo/registry/src',
  '.cargo/git',
  'go/pkg/mod',
  'go/pkg/sumdb',
  '.m2/repository',
  '.npm/_npx',
];

// How a tool says the sandbox refused it a file: Seatbelt's EPERM, in
// a tool's words, a Rust tool's `os error 1`, bubblewrap's read-only mount.
export const SANDBOX_REFUSAL =
  /operation not permitted|\bEPERM\b|os error 1\b|read-only file system/i;

// The lines of a session's log a refusal of the sandbox is read in: a failed tool's output.
export const HINTED_LOG_KINDS: readonly LogKind[] = ['tool_error'];

// The command that adds a cache on this machine, named in a session's hint.
export const CACHE_ADD_COMMAND = `${CHECKOUT_RUNNER_COMMAND} config cache add`;

// Where a cache is allowed beside the session's page, by the Runner's edition: an installed one is on
// no PATH; one of a checkout may have no Tillerly Desktop.
export const CACHE_ALLOWED_ELSEWHERE: Readonly<Record<RunnerEdition, (folder: string) => string>> =
  {
    application: () => '',
    development: (folder) => `, or run ${CACHE_ADD_COMMAND} ${folder}`,
  };

// The run's own temporary folder, <TMPDIR>/tillerly-run-<runId>: its TMPDIR, made private before
// its harness and removed with its other files; `/tmp/claude-<uid>`, which Claude Code's sandbox
// always lets every session of the user write, stays shared. The prefix is the runs' alone: the
// sweep takes a folder of the temporary folder for a run's only by it and an id after it, never
// another tool's `tillerly-…` (the copy's staging, a test's folder), which it once removed mid-use.
export const RUN_TMP_PREFIX = 'tillerly-run-';

// What guards a clone given beside a session's working folder for its guidance: only what it
// may not read. It is never written all the same — its denials of writing stay in the session's rules.
export const CLONE_ADD_DIR_GUARDS: readonly FileDenialAccess[] = ['read'];

// Every host, as a sandbox's network names them: what a session whose commands only read git's
// history never reaches (D88).
export const ALL_HOSTS: readonly string[] = ['*'];

// What a confined session's commands never write in the home: the configuration every git reads —
// the Runner's, which fetches and pushes for the session (D86), and the member's own —, which would
// otherwise run what a command wrote into it. Nor do they write the clones the session works from
// (SandboxPlace.clones).
export const HOME_GIT_CONFIG: readonly string[] = ['.gitconfig', '.config/git'];

// The names no confined command creates nor writes, in any folder: a git outside the sandbox — the
// Runner's, the member's own in a terminal or an editor — follows a `.git` file or folder to its
// configuration, which would otherwise run what a command wrote into it.
export const NO_WRITE_NAMES: readonly string[] = ['.git'];

// The names no session reads, in any folder, neither by its tools nor by its commands (D113): a `.env`
// holds a service's secrets — the Tillerly service's own apps/api/.env holds its database's
// password, and a session reaches 127.0.0.1 —, whichever checkout it is in, and so do its variants
// (`.env.local`, `.env.production`, …) and direnv's `.envrc`. All but `.env.example`, which holds none
// and which a change adding a variable edits: Claude Code's deny rules win over its allow rules, so the
// exception is in the patterns themselves. Past each prefix of `example`, a character class of every
// printable character but `/`, `[`, `\` and `]` and the next letter of `example`, in either case —
// each range within one kind of character (digits and signs, lower case, upper case): macOS's sandbox
// reads a range across the cases (`F-d`) otherwise than the tools' rules do, and would
// refuse `.env.example` to the commands. A negated class (`[!x]`,
// `[^x]`) is read by neither. Written blind to case when a session's rows are made. A clone's
// other ignored files are hidden by their paths (WorkingArea.localSecrets).
export const NO_READ_NAMES: readonly string[] = [
  '.env',
  '.envrc',
  '.env.[0-@!-.^_`{-~a-df-zA-DF-Z]*',
  '.env.e',
  '.env.e[0-@!-.^_`{-~a-wy-zA-WY-Z]*',
  '.env.ex',
  '.env.ex[0-@!-.^_`{-~b-zB-Z]*',
  '.env.exa',
  '.env.exa[0-@!-.^_`{-~a-ln-zA-LN-Z]*',
  '.env.exam',
  '.env.exam[0-@!-.^_`{-~a-oq-zA-OQ-Z]*',
  '.env.examp',
  '.env.examp[0-@!-.^_`{-~a-km-zA-KM-Z]*',
  '.env.exampl',
  '.env.exampl[0-@!-.^_`{-~a-df-zA-DF-Z]*',
  '.env.example?*',
];

// The variables of the Runner's a session is given, by name and by prefix (D176): what a
// toolchain needs to find itself, the user, the language, the terminal, the clock, the proxies and the
// certificates — an allowlist, never the Runner's environment less a few names. Beside them, the run's
// own TMPDIR, its harness's prefixes, its harness's own variables, its command secrets (D160) and the
// names the machine's settings add; never one the control plane names.
export const SESSION_ENV_NAMES: readonly string[] = [
  'PATH',
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'LANG',
  'TERM',
  'TZ',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'NO_PROXY',
  'ALL_PROXY',
  'http_proxy',
  'https_proxy',
  'no_proxy',
  'all_proxy',
  'SSL_CERT_FILE',
  'NODE_EXTRA_CA_CERTS',
  'NVM_DIR',
];
export const SESSION_ENV_PREFIXES: readonly string[] = ['LC_', 'XDG_'];

// What every session's git is given, whatever its harness (D87): no credential helper — the list of
// helpers reset by an empty `credential.helper`, which git reads after every file of its own — and no
// prompt for a login, so that the git a session runs is never handed the member's login. An obstacle,
// not a wall: a command may set its own environment, and macOS's keychain answers in the sandbox; the
// code hosts stay closed to a session by name, address and server name (D133).
export const SESSION_GIT_ENV: Readonly<Record<string, string>> = {
  GIT_CONFIG_COUNT: '1',
  GIT_CONFIG_KEY_0: 'credential.helper',
  GIT_CONFIG_VALUE_0: '',
  GIT_TERMINAL_PROMPT: '0',
};

// The variables no session receives, whatever its harness (D113): the Tillerly service's
// secrets, which a member who exports them in the shell they start the Runner from would otherwise hand
// every session's commands — the database's password, and the key the service's tokens are made with.
export const SERVICE_SECRET_ENV: readonly string[] = [
  'TILLERLY_TOKEN_KEY',
  'TILLERLY_DATABASE_PASSWORD',
  'DATABASE_URL',
];

// How each platform's sandbox reads NO_READ_NAMES and NO_WRITE_NAMES (SandboxNames): only macOS's was
// seen reading the globs; every other platform has its files and folders of those names named by their
// paths, found when a session starts.
export const SANDBOX_NAMES: Record<NodeJS.Platform, SandboxNames> = {
  darwin: 'globs',
  linux: 'paths',
  aix: 'paths',
  android: 'paths',
  cygwin: 'paths',
  freebsd: 'paths',
  haiku: 'paths',
  netbsd: 'paths',
  openbsd: 'paths',
  sunos: 'paths',
  win32: 'paths',
};

// How deep a session's start walks a folder (BoundedWalkUtils): below the home and the service's API
// for the files and folders of NO_READ_NAMES and NO_WRITE_NAMES, when they are named by their paths —
// a checkout's `.env` and `.git` are a few folders down —, and below its working folders for the links
// into what it may not read. An entry eight folders down is
// found; one deeper is not.
export const WALK_DEPTH = 8;

// The folders the walk of the home never looks in, by name: what a package manager, a toolchain or
// git keeps, where no service keeps its `.env` — a `.git` itself is named, never looked in. It skips
// the data directory too, by its path: no session reads any of its files already. Never the list of
// the working folders (WORKING_FOLDER_SKIPPED): there an agent names the folders, and a `.cache/` or a
// `Library/` it made would hide a link.
export const WALK_SKIPPED: readonly string[] = [
  'node_modules',
  '.git',
  '.cache',
  '.npm',
  '.nvm',
  '.cargo',
  '.rustup',
  '.m2',
  '.gradle',
  '.local',
  'snap',
  '.Trash',
  'Library',
];

// The folders the walk of a session's working folders never looks in, by name: what a package
// manager installs and git's own data, which its session never writes. Every other folder of a
// clone, a worktree or a plan's folder is looked in, whatever its name.
export const WORKING_FOLDER_SKIPPED: readonly string[] = ['node_modules', '.git'];

// The failures of a folder's listing a walk passes over: a folder that vanished meanwhile.
// Any other — a folder it may not list (`chmod 111`) — is reported to the walk's caller, never hidden:
// the check of the working folders refuses the session on it, the walk of the home passes it over.
export const WALK_VANISHED_CODES: readonly string[] = FILE_ABSENT_CODES;

// The failures of resolving a link that mean it lands nowhere (WorkingFolderLinksUtils): dangling, a
// component of its target no folder, or a loop — it reaches nothing, and is passed over. Any other —
// a target it may not read — refuses the session (the silent-catch rule).
export const LINK_NOWHERE_CODES: readonly string[] = FILE_ABSENT_CODES.concat(['ENOTDIR', 'ELOOP']);

// The links of the working folders to a folder outside them a session may hold, each by its names and
// where it must land: a build tool's own, made by every build. A
// link of that name landing elsewhere is refused as any other; anything else, the machine's
// settings allow (`tillerly-runner config link-allow add <folder>`).
// - Bazel's `bazel-bin`, `bazel-out`, `bazel-testlogs` and `bazel-<workspace>`, into its output user
//   root, `<outputRoot>/_bazel_<user>`: `~/.cache/bazel` on Linux, `~/Library/Caches/bazel` on macOS
//   from Bazel 9, `/private/var/tmp` before (bazel.build/remote/output-directories);
//   one moved by `--output_user_root` or `XDG_CACHE_HOME` is the machine's to allow;
// - nix's `result` and `result-<output>`, into its store.
export const LINK_ALLOWANCES: readonly LinkAllowance[] = [
  {
    names: ['bazel-*'],
    rootsOf: ({ home, user }) => [
      join(home, '.cache', 'bazel', `_bazel_${user}`),
      join(home, 'Library', 'Caches', 'bazel', `_bazel_${user}`),
      `/private/var/tmp/_bazel_${user}`,
    ],
  },
  { names: ['result', 'result-*'], rootsOf: () => ['/nix/store'] },
];

// The names a folder of the machine's settings allows a link of: any.
export const ANY_LINK_NAME: readonly string[] = ['*'];

// How long a command secret's command may run before the session (D153): a sign-in that waits
// for a person is stopped, and the session does not start.
export const COMMAND_SECRET_TIMEOUT_MS = 60_000;

// The shortest value of a command secret the log hides (RedactionUtils): a shorter one would hide
// ordinary words, and is no token.
export const REDACTED_MIN_CHARS = 6;

// The user's runtime folders' root on Linux (/run/user/<uid>), and what of the user's session in it a
// confined session never reads (SessionBusUtils): the D-Bus session bus's socket, through which the
// Secret Service hands an unlocked keychain's items to any process of the user, and gnome-keyring's
// folder, its control socket.
export const RUNTIME_DIR_ROOT = '/run/user';
export const SESSION_BUS_NAMES: readonly string[] = ['bus', 'keyring'];
