import type { ProgramKind } from './policies.types';

// A member's Policy (D153), as the API and the Runner must agree on it: the shape of what a job may
// carry, and the code's fixed limits, which both check — the API when a rule is added, the Runner again
// on every job, whatever the job says.

// A word of a command a rule or a command secret names: what a shell reads as itself — no operator,
// quote, variable, glob, redirection nor `~` —, so that a command is its words, never a line.
const COMMAND_WORD = '[A-Za-z0-9._/@:+=,%-]+';

// The words a command may have at most, its program included.
export const POLICY_COMMAND_WORDS_MAX = 8;

// A command of a rule or of a command secret: its words, one space apart.
export const POLICY_COMMAND = new RegExp(
  `^${COMMAND_WORD}(?: ${COMMAND_WORD}){0,${POLICY_COMMAND_WORDS_MAX - 1}}$`,
);

// The rule of POLICY_COMMAND in words, as a refusal says it.
export const POLICY_COMMAND_RULE = `up to ${POLICY_COMMAND_WORDS_MAX} words one space apart, each of letters, digits and ._/@:+=,%- (no quote, variable, glob, redirection nor ~)`;

// The longest command a rule or a command secret holds.
export const POLICY_COMMAND_MAX_CHARS = 200;

// The programs that never run outside the sandbox, whatever a rule says (D153): git — its own programs
// `git-<command>` too, `*` ending a name that is a prefix — and the code hosts' CLIs, whose push and
// merge are the Runner's alone (D86); a shell or an interpreter, which would run anything; what
// installs or runs a package or another program — a wrapper that starts the program after it
// included —, a test runner or a build, which runs the repository's code; an editor or a pager, which
// opens a shell; what relays or opens a connection; what reads the person's credentials — a keychain,
// a key, a password store —, which would hand a secret to whatever asked. And never the repository's
// own code, which the session writes: a program named by a relative path (REPOSITORY_PROGRAM), nor one
// in a folder a session or another program writes (WRITABLE_PROGRAM). Compared by the program's name, each side's
// `programOf`: a path's last part, in lower case, its version dropped (`/usr/bin/Python3.12` is
// `python`). A
// deterrent of the code, not a guarantee: a program not named here runs as the member allowed it, and a
// Runner keeps no list of its own of what its member allowed (D153 amends D6). By kind, so that a page
// says them in a few words (D155).
export const NEVER_OUTSIDE_THE_SANDBOX_BY_KIND: Readonly<Record<ProgramKind, readonly string[]>> = {
  git_and_shells: [
    'git',
    'git-*',
    'gh',
    'glab',
    'hub',
    'busybox',
    'toybox',
    'sh',
    'bash',
    'zsh',
    'fish',
    'dash',
    'ksh',
    'csh',
    'tcsh',
    'pwsh',
    'powershell',
    'nu',
    'xonsh',
    'elvish',
    'mksh',
    'yash',
    'oksh',
    'osh',
    'ysh',
  ],
  interpreters: [
    'python',
    'pypy',
    'node',
    'nodejs',
    'deno',
    'bun',
    'bunx',
    'perl',
    'ruby',
    'php',
    'lua',
    'luajit',
    'tclsh',
    'wish',
    'java',
    'jshell',
    'kotlin',
    'scala',
    'groovy',
    'julia',
    'r',
    'rscript',
    'swift',
    'elixir',
    'erl',
    'escript',
    'osascript',
    'expect',
    'irb',
    'pry',
    'jruby',
    'ipython',
    'bpython',
    'ptpython',
    'jupyter',
    'tsx',
    'ts-node',
    'ts-node-esm',
    'esno',
    'racket',
    'guile',
    'sbcl',
    'clojure',
    'clj',
    'ghci',
    'runghc',
    'ocaml',
    'utop',
    'raku',
  ],
  program_runners: [
    'eval',
    'exec',
    'source',
    'env',
    'sudo',
    'su',
    'doas',
    'pkexec',
    'xargs',
    'nohup',
    'nice',
    'time',
    'timeout',
    'watch',
    'command',
    'builtin',
    'open',
    'launchctl',
    'crontab',
    'at',
    'script',
    'tmux',
    'screen',
    'chroot',
    'gdb',
    'lldb',
    'find',
    'awk',
    'sed',
    'tar',
    'zip',
    'caffeinate',
    'arch',
    'stdbuf',
    'setsid',
    'flock',
    'parallel',
    'strace',
    'ltrace',
    'dtrace',
    'dtruss',
    'unshare',
    'nsenter',
    'sandbox-exec',
    'shortcuts',
    'firejail',
    'bwrap',
    'systemd-run',
    'runuser',
    'entr',
    'nodemon',
    'watchexec',
  ],
  editors: [
    'vi',
    'vim',
    'nvim',
    'view',
    'vimdiff',
    'ex',
    'emacs',
    'ed',
    'nano',
    'pico',
    'micro',
    'joe',
    'mg',
    'kak',
    'hx',
    'less',
    'more',
    'most',
    'man',
  ],
  packages: [
    'make',
    'npm',
    'npx',
    'pnpm',
    'yarn',
    'pip',
    'pipx',
    'uv',
    'uvx',
    'poetry',
    'pdm',
    'hatch',
    'conda',
    'gem',
    'bundle',
    'rake',
    'composer',
    'cargo',
    'go',
    'gradle',
    'gradlew',
    'mvn',
    'mvnw',
    'dotnet',
    'mix',
    'brew',
    'nix',
    'docker',
    'podman',
    'corepack',
    'pytest',
    'py.test',
    'tox',
    'nox',
    'jest',
    'vitest',
    'mocha',
    'ava',
    'playwright',
    'cypress',
    'karma',
    'rspec',
    'phpunit',
    'turbo',
    'nx',
    'lerna',
    'bazel',
    'bazelisk',
    'just',
    'task',
    'ninja',
    'cmake',
    'meson',
    'scons',
    'sbt',
    'lein',
    'dune',
    'opam',
    'cabal',
    'stack',
  ],
  network: [
    'ssh',
    'scp',
    'sftp',
    'rsync',
    'curl',
    'wget',
    'nc',
    'ncat',
    'socat',
    'telnet',
    'openssl',
    'ftp',
    'lftp',
    'tftp',
    'rsh',
    'rlogin',
    'mosh',
    'nmap',
    'aria2c',
  ],
  credentials: [
    'security',
    'ssh-keygen',
    'ssh-add',
    'ssh-agent',
    'gpg',
    'gpg-agent',
    'pass',
    'op',
    'bw',
    'secret-tool',
    'kwallet-query',
    'keyring',
  ],
};

// A name of NEVER_OUTSIDE_THE_SANDBOX ending so is a prefix: `git-*` is every `git-<command>`.
export const PROGRAM_PREFIX_MARK = '*';

// The first word of a command that names a program by a relative path (`./run.sh`, `bin/test`,
// `../x`): the repository's own code, which a session writes, never run outside the sandbox. An
// absolute path is compared by its last part: one into the session's worktree is not told apart here.
export const REPOSITORY_PROGRAM = /^[^/][^ ]*\//;

// The first word of a command that names a program by an absolute path into a folder a session or any
// program of the machine writes — the temporary folders, the homes —: what is there may be what a
// session wrote, never run outside the sandbox. A program the person installed is named by its name, as
// PATH finds it. Compared with the path as the file system reads it: normalized first (`//`, `./` and
// `..` resolved, each package with its own `path.posix.normalize`), in any case (macOS's ignores it),
// macOS's firmlink of the data volume (`/System/Volumes/Data/Users/…`) the same folder.
export const WRITABLE_PROGRAM =
  /^\/(?:system\/volumes\/data\/)?(?:private\/)?(?:tmp|var\/tmp|var\/folders|dev\/shm|users|home|root)(?:\/|$)/i;

// A first word that is no program: a variable set before it (`A=1 git push`, which a shell reads as
// the program after it), or `.` (`. run.sh`, a shell's `source`), whose name reads empty once its
// version is dropped. A command outside the sandbox begins with the program it runs.
export const NOT_A_PROGRAM = /^(?:[A-Za-z_]\w*=|\.+(?: |$))/;

// Every program of NEVER_OUTSIDE_THE_SANDBOX_BY_KIND, in one list: what a rule's command, and a command a
// session asks to run outside the sandbox, are compared with.
export const NEVER_OUTSIDE_THE_SANDBOX: readonly string[] = Object.values(
  NEVER_OUTSIDE_THE_SANDBOX_BY_KIND,
).flat();

// The kinds a command secret's command may be of all the same: the Runner runs it before the session,
// as its member wrote it, its value redacted from the log — reading a credential is what it is for
// (`op read`, `security find-generic-password -w`). An agent's command never reads one.
export const SECRET_COMMAND_KINDS: readonly ProgramKind[] = ['credentials'];

// The programs a command secret's command never runs: every kind's but SECRET_COMMAND_KINDS.
export const NEVER_RUN_BY_A_SECRET: readonly string[] = Object.entries(
  NEVER_OUTSIDE_THE_SANDBOX_BY_KIND,
)
  .filter(([kind]) => !SECRET_COMMAND_KINDS.some((allowed) => allowed === kind))
  .flatMap(([, programs]) => programs);

// What a program's name drops before it is compared (NEVER_OUTSIDE_THE_SANDBOX): its version, the
// digits and dots it ends with (`python3.12`, `perl5.34`, `pip3`), read from the first of them: the
// command is an agent's, as long as it writes it.
export const PROGRAM_VERSION = /(?<![\d.])[\d.]+$/;

// A variable of a command secret: upper-case letters, digits and `_`.
export const SECRET_VARIABLE = /^[A-Z][A-Z0-9_]{1,63}$/;
export const SECRET_VARIABLE_RULE =
  'upper-case letters, digits and _, starting with a letter: 2 to 64 characters';

// The variables a command secret never sets: what changes how a shell or a program starts, the
// certificates a program trusts, the proxy of the sandbox, and the names of the Runner's own. A
// harness's own prefixes are the protocol's beside it (`CLAUDE_RESERVED_ENV_PREFIXES`), the API refusing
// every harness's and the Runner the job's (D225). Each name whole:
const RESERVED_NAMES: readonly string[] = [
  'PATH',
  'HOME',
  'SHELL',
  'USER',
  'LOGNAME',
  'TMPDIR',
  'PWD',
  'IFS',
  'ENV',
  'BASH_ENV',
  'PROMPT_COMMAND',
  'NODE_OPTIONS',
  'NODE_PATH',
  'PYTHONPATH',
  'PYTHONSTARTUP',
  'PERL5OPT',
  'PERL5LIB',
  'RUBYOPT',
  'RUBYLIB',
  'ZDOTDIR',
  'JAVA_TOOL_OPTIONS',
  '_JAVA_OPTIONS',
  'JDK_JAVA_OPTIONS',
  // the certificates a program trusts: one of the person's own would let a session's traffic be read
  'SSL_CERT_FILE',
  'SSL_CERT_DIR',
  'NODE_EXTRA_CA_CERTS',
  'REQUESTS_CA_BUNDLE',
  'CURL_CA_BUNDLE',
];
// every variable these name before a `_` (the dynamic linker's, git's, SSH's, the Runner's, npm's):
const RESERVED_PREFIXES: readonly string[] = ['LD', 'DYLD', 'GIT', 'SSH', 'TILLERLY', 'NPM_CONFIG'];
// and the proxies: `<scheme>_PROXY`.
const RESERVED_PROXIES: readonly string[] = ['HTTP', 'HTTPS', 'ALL', 'NO'];
export const RESERVED_VARIABLE = new RegExp(
  `^(?:${RESERVED_NAMES.join('|')}|(?:${RESERVED_PREFIXES.join('|')})_[A-Z0-9_]*|(?:${RESERVED_PROXIES.join('|')})_PROXY)$`,
);

// A host of a destination rule: a name in lower case or an IPv4 address, `*.` first for every name
// below it. A label of a name: letters and digits at its ends, hyphens between.
const HOST_LABEL = '[a-z0-9](?:[a-z0-9-]*[a-z0-9])?';
const HOST_NAME = String.raw`(?:\*\.)?${HOST_LABEL}(?:\.${HOST_LABEL})*`;
const HOST_IPV4 = String.raw`\d{1,3}(?:\.\d{1,3}){3}`;
export const POLICY_HOST = new RegExp(`^(?:${HOST_NAME}|${HOST_IPV4})$`);
export const POLICY_HOST_RULE =
  'a host name in lower case, *. first for every name below it, or an IPv4 address';

// The longest host a destination rule names: a DNS name's limit.
export const POLICY_HOST_MAX = 253;

export const PORT_MIN = 1;
export const PORT_MAX = 65_535;

// What a job carries of a member's Policy at most.
export const JOB_COMMANDS_MAX = 50;
export const JOB_DESTINATIONS_MAX = 50;
export const JOB_COMMAND_SECRETS_MAX = 20;

// The capability of a Runner that applies a member's Policy (D137, D153): a job carrying commands,
// destinations or command secrets needs it, and a Runner older than it is refused that job.
export const MEMBER_POLICY_CAPABILITY = 'member_policy';

// The capability of a Runner that asks its member for what their Policy does not allow (D154):
// a Runner without it asks nothing — its harness refuses as before — and is sent no answer.
export const PERMISSION_REQUESTS_CAPABILITY = 'permission_requests';

// The longest target a Permission request names: a command (POLICY_COMMAND_MAX_CHARS), a harness's
// tool, a destination as host:port.
export const PERMISSION_TARGET_MAX = 300;

// The longest detail a Permission request carries: a tool's arguments as the harness gave them, cut.
export const PERMISSION_DETAIL_MAX = 2_000;
