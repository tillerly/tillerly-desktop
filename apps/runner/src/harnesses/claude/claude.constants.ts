import type {
  FileAccess,
  GitAccessKind,
  ShellAccess,
} from '../../protocol/harnesses/harnesses.types';
import type { ClaudeFileDenialForm, ClaudeRules, ClaudeServerStatusRule } from './claude.interface';
import type { FileDenialAccess, FileDenialScope } from '../harnesses.types';
import { DAY_MS, FILE_ABSENT_CODES, MINUTE_MS } from '../../common/common.constants';
import { CLAUDE_API_KEY_ENV } from '../../protocol/harnesses/claude/claude.constants';

// Set when the service itself is started from a Claude Code session.
export const CLAUDE_SESSION_ENV = ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SSE_PORT'];

// The variables of the Runner's a session is given by their prefix (D176): Claude Code's own and
// its endpoint's — less CLAUDE_SESSION_ENV, the Runner's own session's.
export const CLAUDE_PASSED_ENV_PREFIXES: readonly string[] = ['ANTHROPIC_', 'CLAUDE_CODE_'];

// Where Claude Code keeps its per-folder state, read for one key before every session: 2.1.280
// reads `.config.json` in its configuration folder (`CLAUDE_CONFIG_DIR`, else `~/.claude`) when an
// older install left one, else `.claude.json` — `.claude-custom-oauth.json` when
// `CLAUDE_CODE_CUSTOM_OAUTH_URL` is set — in `CLAUDE_CONFIG_DIR`, else in the home (as its binary
// reads them; an approval in `$CLAUDE_CONFIG_DIR/.claude.json` is honoured). The Runner reads every
// one of these names in each of those folders, whichever the session's environment picks: more than
// Claude Code reads, never less.
export const CLAUDE_CONFIG_FILES: readonly string[] = [
  '.config.json',
  '.claude.json',
  '.claude-custom-oauth.json',
];
export const CLAUDE_HOME_CONFIG_FOLDER = '.claude';
export const CLAUDE_CONFIG_DIR_ENV = 'CLAUDE_CONFIG_DIR';

// The failure of reading that file that means no file: nothing approved. Any other refuses.
export const CLAUDE_CONFIG_ABSENT_CODES: readonly string[] = FILE_ABSENT_CODES;

// Claude Code's own login, in the home, which no session reads (D176).
export const CLAUDE_HOME_NO_READ: readonly string[] = ['.claude/.credentials.json'];

// What a command secret never sets (D153): Claude Code reads its settings, its sandbox and its model's
// endpoint from variables of these prefixes (`CLAUDE_CONFIG_DIR`, `ANTHROPIC_BASE_URL`).
export const CLAUDE_RESERVED_ENV_PREFIXES: readonly string[] = ['CLAUDE', 'ANTHROPIC_'];
// What a command of the account login runs without (its usage, its servers, who is logged in): the API
// key, so that the account's plan is read, and the variables a Claude Code session sets.
export const CLAUDE_ACCOUNT_ENV_REMOVED: readonly string[] = CLAUDE_SESSION_ENV.concat([
  CLAUDE_API_KEY_ENV,
]);

export const CLAUDE_CHECK_TIMEOUT_MS = 20_000;

// The version of Claude Code the Runner's sandbox and permissions were tried on (D176): below it, a
// check warns, and the session still starts.
export const CLAUDE_TRIED_VERSION = '2.1.280';

// The servers Claude Code loads by itself into every session (its user's, and the claude.ai
// connectors of its account) are read with `claude mcp list`, which checks the health of each: once
// a day per binary and account, not once a run. A connector added on claude.ai meanwhile is met by
// the session that loads it, which starts again with it hidden (ClaudeServerListService).
export const CLAUDE_SERVER_LIST_TTL_MS = DAY_MS;
export const CLAUDE_SERVER_LIST_TIMEOUT_MS = MINUTE_MS;
// A list that could not be read (a timeout, a failing CLI) is none for this long: the sessions that
// start meanwhile do not each wait for the timeout again.
export const CLAUDE_SERVER_LIST_RETRY_MS = 10 * MINUTE_MS;
// The account of a CLI whose `auth status` could not be read: its list is kept apart from any login's.
export const CLAUDE_UNKNOWN_ACCOUNT = 'unknown';

// The file of a repository's own MCP servers, which a session never loads (ClaudeProjectServersUtils).
export const CLAUDE_PROJECT_MCP_FILE = '.mcp.json';

// A server in `claude mcp list`: "<name>: <url or command> - <status>".
export const CLAUDE_SERVER_LINE = /^(.+?): \S.* - (.+)$/;

// What the status of a server in `claude mcp list` says, the first that matches (read on 2.1.295:
// "✔ Connected", "! Needs authentication", "✗ Failed to connect"); any other is a failure, and so is
// a server "not connected" or "disconnected", which the last rule would otherwise read as connected.
export const CLAUDE_SERVER_STATUSES: readonly ClaudeServerStatusRule[] = [
  { pattern: /needs authentication/i, status: 'needs_login' },
  { pattern: /failed|not connected|disconnected/i, status: 'failed' },
  { pattern: /\bconnected\b/i, status: 'connected' },
];
export const CLAUDE_USAGE_TIMEOUT_MS = 30_000;

// The folders Claude Code's installers write `claude` to, looked in after PATH (D176): never an
// editor's extension.
export const EXTRA_PATH_DIRS = [
  '.local/bin',
  '.claude/local',
  '/opt/homebrew/bin',
  '/usr/local/bin',
];

// What a line of the CLI's output that is not JSON reads as: a log line of its own (a CLI error), where
// JSON of no event Claude Code prints is dropped.
export const NOT_JSON = Symbol('NOT_JSON');

// How much of a tool call the log line shows, and how much its detail keeps, the marker of a cut
// included (TextUtils.cut).
export const SHORT_LENGTH = 200;
export const DETAIL_LENGTH = 4_000;

// The arguments that name what a tool acts on, the ticket first: Jira's key, the workflow's, GitHub's
// issue number, then GitHub's workflow run, whose logs a Fix the build session reads.
export const TOOL_TARGET_KEYS = ['issueIdOrKey', 'ticketKey', 'issue_number', 'run_id'];
export const TOOL_SUBJECT_KEYS = [
  'command',
  'jql',
  'summary',
  'title',
  'term',
  'commentBody',
  'query',
  'file_path',
  'pattern',
  'description',
  'message',
  'pullRequestId',
  'item',
];

export const TODO_MARKS: ReadonlyMap<string, string> = new Map([
  ['completed', '✓'],
  ['in_progress', '▶'],
]);

// A space that ends no line: a `\s` that `.` also reads.
const USAGE_SPACE_IN_LINE = String.raw`(?:(?=.)\s)`;
// When a window resets: its words, the first to the last, on one line — the spaces around them are not
// its —, or, when only spaces follow `resets`, the last of them that ends no line (after the first).
// Written so, no two repetitions in a row read the same characters, and a line is read in linear time.
const USAGE_RESETS = String.raw`(\S+(?:${USAGE_SPACE_IN_LINE}+\S+)*|${USAGE_SPACE_IN_LINE})`;
// "Current session: 7% used · resets Oct 1 at 1:20pm (Europe/Rome)": the window, its percent, its
// reset (USAGE_RESETS).
export const USAGE_WINDOW_LINE = new RegExp(
  String.raw`^\s*(Current [^:]+):\s*(\d+(?:\.\d+)?)%\s+used(?:\s*·\s*resets\s+${USAGE_RESETS})?\s*$`,
);

// The hosts Claude Code's own sandbox lets a confined session's commands out to: every one, since they
// all go through the Runner's proxy, which closes the network (D202).
export const OPEN_NETWORK: readonly string[] = ['*'];

// What no agent uses, whatever its policy: the web and notebooks.
export const CLAUDE_NEVER: readonly string[] = ['NotebookEdit', 'WebFetch', 'WebSearch'];

// What no agent runs, whatever its policy (D176): macOS's keychain answers from inside the
// sandbox — Claude Code's sandbox lets every command reach it —, and `security` reads it, as git's
// credential helpers and the code hosts' CLIs read the member's login (D87). A denial by a command's
// name is an obstacle, not a wall: the public README says the sandbox does not isolate the keychain,
// and the code hosts stay closed to a session by name, address and server name (D133).
export const CLAUDE_COMMANDS_NEVER: readonly string[] = [
  'Bash(security)',
  'Bash(security *)',
  'Bash(*/security)',
  'Bash(*/security *)',
  'Bash(git credential *)',
  'Bash(git credential-*)',
  'Bash(git-credential-*)',
  'Bash(*/git-credential-*)',
  'Bash(git-credential-* *)',
  'Bash(*/git-credential-* *)',
  'Bash(gh auth *)',
  'Bash(*/gh auth *)',
  'Bash(glab auth *)',
  'Bash(*/glab auth *)',
];

// A rule of a session's files in Claude Code's two forms (D176): its sandbox's path — a path
// holds what is below it, a name is a glob of every folder — and its permission rules, `//` being the
// root of the machine: `Edit(...)` holds every tool that writes a file — Claude Code ignores
// `Write(...)`, silently —, `Read(...)` every tool that reads one, its Grep and Glob too.
const editOrRead: Record<FileDenialAccess, string> = { write: 'Edit', read: 'Read' };
// A third form of the rows a session may not read (as Claude Code 2.1.280 behaves): a CLAUDE.md's
// `@import` is read by Claude Code itself, not by its Read tool, so the `Read(...)` rules do not
// hold it — a clone importing `@.env` puts the secret into the session, and an outside import its
// member approved in Claude Code would too. `claudeMdExcludes`, picomatch globs of absolute paths,
// excludes both.
const memoryExcludesOf: Record<
  FileDenialAccess,
  Record<FileDenialScope, (target: string) => string[]>
> = {
  write: { path: () => [], name: () => [] },
  read: { path: (path) => [path, `${path}/**`], name: (name) => [`**/${name}`, `**/${name}/**`] },
};
const formOf = (access: FileDenialAccess): Record<FileDenialScope, ClaudeFileDenialForm> => ({
  path: {
    sandbox: (path) => path,
    permission: (path) => [`${editOrRead[access]}(/${path})`, `${editOrRead[access]}(/${path}/**)`],
    memoryExcludes: memoryExcludesOf[access].path,
  },
  name: {
    sandbox: (name) => `/**/${name}`,
    permission: (name) => [
      `${editOrRead[access]}(//**/${name})`,
      `${editOrRead[access]}(//**/${name}/**)`,
    ],
    memoryExcludes: memoryExcludesOf[access].name,
  },
});
export const CLAUDE_FILE_DENIAL_FORMS: Record<
  FileDenialAccess,
  Record<FileDenialScope, ClaudeFileDenialForm>
> = { write: formOf('write'), read: formOf('read') };

// The files: every agent reads (Claude Code reads its working folders unasked); a resolver edits with
// no prompt, but never the clones it works from (ClaudePermissionsUtils names each one): its worktrees
// are beside them.
export const CLAUDE_FILE_RULES: Record<FileAccess, ClaudeRules> = {
  read: { deny: ['Edit', 'Write'] },
  edit_worktrees: { defaultMode: 'acceptEdits' },
};

// The words of a git command a rule refuses wherever they stand in it — a rule's `*` also spans
// arguments, so `git -C * log *` matches `git -C repo clean -fdx log .` too.
const gitWords = (words: readonly string[]): string[] =>
  words.flatMap((word) => [`Bash(git ${word}*)`, `Bash(git * ${word} *)`, `Bash(git * ${word})`]);
const gitOptions = (options: readonly string[]): string[] =>
  options.map((option) => `Bash(git *${option}*)`);
// An option of one git command only, right after the command or after other arguments, the command
// named after `git` or after its own options (-C <dir>): `-F` is a file to commit's message and
// fixed strings to grep's.
const gitCommandOptions = (commands: readonly string[], options: readonly string[]): string[] =>
  commands.flatMap((command) =>
    [`git ${command}`, `git * ${command}`].flatMap((head) =>
      options.flatMap((option) => [`Bash(${head} ${option}*)`, `Bash(${head} * ${option}*)`]),
    ),
  );

// What git reads of a file it is named, a message, a template, a list of paths or of revisions, the
// contents blame reads, its standard input. The git of a session that reads the history runs in a
// sandbox that reads no secret and writes nothing (D88), so these rules deter: a quoted word gets
// past them, and the sandbox holds. `-F` also closes a cluster of short options (`-aF <file>`,
// `-aF/<path>`); one followed by a name with no path (`-aFname`) is not told apart from a message.
const GIT_READS_A_FILE: readonly string[] = gitOptions([
  '--file=',
  '--file ',
  '--template',
  '--pathspec-from-file',
  '--contents',
  '--ignore-revs-file',
  '--stdin',
  '<',
]).concat(
  gitCommandOptions(['commit', 'tag', 'notes'], ['-F', '-*F ', '-*F/', '-*F.', '-*F~']),
  gitCommandOptions(['commit'], ['-t']),
  gitCommandOptions(['blame'], ['-S']),
);

// What a session that reads git's history never asks it: a command or an option that runs a program or
// writes a file wherever it says (config alias.*, rebase --exec, log --output, grep -O, --upload-pack),
// reads what git ignores (--no-index, --no-exclude-standard: the local secrets) or a file it is named
// (GIT_READS_A_FILE), points git at another repository (--git-dir) or changes its configuration
// (--config-env, -c). Rules on words, a deterrent: its sandbox holds (D88).
const CLAUDE_GIT_NEVER: readonly string[] = GIT_READS_A_FILE.concat(
  gitWords([
    'config',
    'rebase',
    'submodule',
    'bisect',
    'difftool',
    'mergetool',
    'filter-branch',
    'clone',
    'hash-object',
    'format-patch',
    'credential',
    'maintenance',
    'instaweb',
    'send-email',
    'upload-pack',
    'receive-pack',
    'update-ref',
    'symbolic-ref',
  ]),
  gitOptions([
    '--output',
    '--open-files-in-pager',
    '--upload-pack',
    '--receive-pack',
    '--exec',
    '--git-dir',
    '--work-tree',
    '--no-index',
    '--no-exclude-standard',
    '--config-env',
    '--no-verify',
  ]),
  ['Bash(git * -O*)', 'Bash(git -c *)', 'Bash(git * -c *)'],
);

// What git writes in a repository: a session that reads the history never runs it.
const GIT_WRITES: readonly string[] = [
  'add',
  'commit',
  'checkout',
  'switch',
  'restore',
  'reset',
  'stash',
  'clean',
  'pull',
  'push',
  'cherry-pick',
  'revert',
  'am',
  'apply',
  'rm',
  'mv',
  'update-index',
  'read-tree',
  'checkout-index',
  'sparse-checkout',
];

// Git. Its history, through -C, by the read commands its policy names (the API's choice, D137:
// ClaudePermissionsUtils allows each as `git -C * <command> *`), and none of what changes a repository,
// wherever its words stand — a deterrent of words, not every git command that writes — in a sandbox
// that writes nothing and reaches no host (D88): the Runner's fixed limit, whatever the policy names. A session on its own branches needs no rule
// (D86): its git runs in the sandbox, which writes no clone
// and no `.git`, nor its tickets' configuration and hooks, and reaches no code host over SSH; the
// Runner fetches and pushes for it, through the tools of its MCP server, only the session's tickets'
// branches, never forced.
export const CLAUDE_GIT_RULES: Record<GitAccessKind, ClaudeRules> = {
  none: {},
  history: {
    deny: CLAUDE_GIT_NEVER.concat(
      gitWords(
        GIT_WRITES.concat([
          'fetch',
          'merge',
          'branch',
          'tag',
          'worktree',
          'remote',
          'init',
          'gc',
          'prune',
          'repack',
          'pack-refs',
          'reflog',
          'notes',
          'replace',
          'archive',
        ]),
      ),
    ),
  },
  own_branches: {},
};

// Bash itself, when neither the shell nor git gives the agent a command: denied outright. A confined
// shell needs no rule: its sandbox approves and confines every command.
export const CLAUDE_SHELL_RULES: Record<ShellAccess, Record<GitAccessKind, ClaudeRules>> = {
  none: { none: { deny: ['Bash'] }, history: {}, own_branches: {} },
  confined: { none: {}, history: {}, own_branches: {} },
};

// How long Claude Code waits for an MCP call that answers nothing yet before it gives up (ms; 5 minutes
// when unset): the Runner's ask_permission waits for a member, up to the session's timeout (D154),
// so a session sets it to its timeout. Its server's entry of the MCP configuration says the same
// (`timeout`, ClaudeMcpServer).
export const CLAUDE_MCP_IDLE_TIMEOUT_ENV = 'CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT';

// The flag naming the MCP tool Claude Code asks for what no rule and no mode decided (D154).
export const CLAUDE_PERMISSION_PROMPT_FLAG = '--permission-prompt-tool';

// A session's guidance (D176, as Claude Code 2.1.280 behaves): no source of settings but the
// Runner's `--settings` — a repository's hooks, `env`, `apiKeyHelper`, permissions, sandbox lists
// and MCP servers never load —, its clones given by `--add-dir` with Claude Code told to read their
// `CLAUDE.md`, and their skills from a copy in the run's folder, given by `--plugin-dir`: a folder
// holding only `skills/<name>/SKILL.md`, no manifest, no hooks, no `.mcp.json` — a repository's
// `.claude` given as a plugin starts its MCP servers outside the sandbox. The skills load as
// `guidance:<name>`, the plugin named after its folder.
export const CLAUDE_SETTING_SOURCES_ARGS: readonly string[] = ['--setting-sources', ''];

// The statuses of a server in a session's `init` (its `mcp_servers`) that say it is there (D182): a
// claude.ai connector is "pending" at init while it connects, and its tools come; "needs-auth",
// "failed" or any other word says the agent will have none of its tools.
export const CLAUDE_INIT_PRESENT_STATUSES: ReadonlySet<string> = new Set(['connected', 'pending']);
// The status a given server is told with when its session's init does not list it at all: what
// `--setting-sources ''` does to a server added with `claude mcp add` (D182).
export const CLAUDE_SERVER_NOT_LOADED = 'not loaded';
// What a member does about a server given that did not load (D182): a session of Claude Code loads its
// MCP configuration and the claude.ai connectors of its account, never a server of `claude mcp add`.
export const CLAUDE_MISSING_SERVERS_HELP =
  'Store a credential for its connector on the Connectors page, authorize it as a claude.ai connector on claude.ai, or check that its server answers';
export const CLAUDE_PLUGIN_DIR_FLAG = '--plugin-dir';
export const CLAUDE_ADDED_DIRS_MEMORY_ENV = 'CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD';
export const CLAUDE_GUIDANCE_DIR = 'guidance';

// Where a repository keeps its skills, and the one file of each the copy takes: the file Claude Code
// itself reads. Anything else of a skill stays in the clone — the copy is in the data directory, which
// no session reads (a skill's `reference.md` beside it is refused).
export const CLAUDE_REPOSITORY_SKILLS: readonly string[] = ['.claude', 'skills'];
export const CLAUDE_SKILLS_DIR = 'skills';
export const CLAUDE_SKILL_FILE = 'SKILL.md';

// The tools a permission prompt can be about, by Claude Code's names: its shell, and an MCP server's
// tool (mcp__<server>__<tool>): a server's name runs to the first `__` after its first character, so
// that the name is read once, in linear time.
export const CLAUDE_BASH_TOOL = 'Bash';
export const CLAUDE_MCP_TOOL = /^mcp__.(?:(?!__).)*__.+$/;
