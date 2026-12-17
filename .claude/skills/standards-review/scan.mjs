#!/usr/bin/env node
/**
 * The mechanical half of the standards review: the shapes a regular expression can find, in the files
 * of one change. Every hit is a CANDIDATE, never a verdict — the reviewer reads the line in its file
 * and keeps it only when it breaks the rule it names (SKILL.md, "Verify every candidate").
 *
 *   node .claude/skills/standards-review/scan.mjs <file|dir>...   the files of the change
 *   node .claude/skills/standards-review/scan.mjs                 git's changed and untracked files
 *                                                                 (refused before the first commit)
 *   --all-lines   every line of a tracked file, not only the lines changed since HEAD
 *
 * Exit code 0 always: it finds, it does not gate. `npm run verify` is the gate.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, normalize, relative } from 'node:path';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const allLines = args.includes('--all-lines');
const targets = args.filter((arg) => !arg.startsWith('--'));

/* ------------------------------------------------------------ the files */

const git = (gitArgs) =>
  execFileSync('git', gitArgs, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const hasHead = (() => {
  try {
    git(['rev-parse', '--verify', '--quiet', 'HEAD']);
    return true;
  } catch {
    return false;
  }
})();

const SKIPPED_DIRS = new Set(['node_modules', 'dist', 'generated', 'coverage', '.git']);
const walk = (path) =>
  statSync(path).isDirectory()
    ? readdirSync(path)
        .filter((name) => !SKIPPED_DIRS.has(name))
        .flatMap((name) => walk(join(path, name)))
    : [path];

const filesOf = () => {
  if (targets.length > 0) {
    return targets.filter((target) => existsSync(target)).flatMap(walk);
  }
  if (!hasHead) {
    console.error(
      'No commit yet: git cannot tell what changed. Pass the files of the change: scan.mjs <file|dir>...',
    );
    process.exit(2);
  }
  const tracked = git(['diff', '--name-only', 'HEAD']);
  const untracked = git(['ls-files', '--others', '--exclude-standard']);
  return [...tracked.split('\n'), ...untracked.split('\n')].filter(
    (path) => path && existsSync(path) && statSync(path).isFile(),
  );
};

const files = [...new Set(filesOf().map((file) => relative(ROOT, file)))].filter((file) =>
  /\.(ts|tsx|mts|mjs|sql)$/.test(file),
);

// The lines of a tracked file changed since HEAD; null: every line counts (untracked, or --all-lines).
const changedLinesOf = (file) => {
  if (allLines || !hasHead) return null;
  try {
    git(['ls-files', '--error-unmatch', file]);
  } catch {
    return null;
  }
  const lines = new Set();
  for (const [, start, count] of git(['diff', '-U0', 'HEAD', '--', file]).matchAll(
    /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/gm,
  )) {
    const first = Number(start);
    for (let line = first; line < first + Number(count ?? 1); line++) lines.add(line);
  }
  return lines;
};

const isTrackedAndChanged = (file) => {
  if (!hasHead) return false;
  try {
    git(['ls-files', '--error-unmatch', file]);
    return git(['diff', '--name-only', 'HEAD', '--', file]) !== '';
  } catch {
    return false;
  }
};

/* ------------------------------------------------------------ the areas */

const isTest = (file) => /(^|\/)test\/|\.(test|spec)\.tsx?$/.test(file);
const AREAS = {
  api: (file) => file.startsWith('apps/api/src/') && !isTest(file),
  runner: (file) =>
    file.startsWith('apps/runner/src/') && !file.startsWith('apps/runner/src/protocol/') && !isTest(file),
  protocol: (file) => file.startsWith('apps/runner/src/protocol/'),
  // The dashboard, the control panel and the interface's package they install (D178): one standard.
  web: (file) =>
    ['apps/web/src/', 'apps/admin/src/', 'packages/ui/src/'].some((root) => file.startsWith(root)) &&
    !file.startsWith('packages/ui/src/atoms/') &&
    !isTest(file),
  backend: (file) => AREAS.api(file) || AREAS.runner(file),
  code: (file) => /\.(ts|tsx)$/.test(file) && !isTest(file) && !file.endsWith('.d.ts'),
  // Every line of code of the repository, its tests and e2e/ included, the vendored primitives not.
  source: (file) =>
    /\.(ts|tsx|mjs)$/.test(file) && !file.endsWith('.d.ts') && !file.startsWith('packages/ui/src/atoms/'),
  test: (file) => isTest(file),
  any: () => true,
};

/* ------------------------------------------------------------ the rules */

// blocker: a review rejects the change for it (CLAUDE.md, the skills' first rules, a secret, a test
// switched off). must-fix: a standard broken. check: often allowed — read it against the rule.
const PALETTE =
  'red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone';

const RULES = [
  // Typing (nestjs-backend "The typing rule", react-frontend "Stack facts").
  {
    id: 'ts-any',
    code: true,
    severity: 'blocker',
    area: 'code',
    test: /(:\s*any\b|\bas any\b|<any>|\bany\[\])/,
    message: '`any` is banned outright',
  },
  {
    id: 'ts-unknown',
    code: true,
    severity: 'check',
    area: 'code',
    test: /(:\s*unknown\b|\bas unknown\b|<unknown>)/,
    unless: /catch\s*\(|transform\(value: unknown|catch\(exception: unknown|JSON\.parse|\.json\(\)/,
    message: '`unknown` only where the language or a framework dictates it, narrowed at once by a named schema',
  },
  {
    id: 'ts-never-param',
    code: true,
    severity: 'must-fix',
    area: 'code',
    test: /\(\s*\w+\s*:\s*never\b/,
    message: '`never` as a parameter: every function satisfies it — generic over the key instead',
  },

  // The backend's shape (nestjs-backend "The no-if rule", "Module shape", "Dependency injection").
  {
    id: 'be-branch',
    code: true,
    severity: 'check',
    area: 'backend',
    path: /\.(service|mapper)\.ts$|\/prisma\/prisma-[\w-]+\.repository\.ts$/,
    test: /^\s*(if\s*\(|}\s*else\b|else\s*\{)|\bswitch\s*\(/,
    message:
      'branching in a service, repository or mapper: only a guard (through common/assert, or an early return with nothing to do, D208), a rule table or an edge adapter',
  },
  // No spread, anywhere (nestjs-backend and react-frontend "The no-spread rule"): a function's rest
  // parameter, in its signature, is the one `...` allowed.
  {
    id: 'no-spread',
    code: true,
    severity: 'must-fix',
    area: 'source',
    test: /\.\.\.\s*[\w$([{]|\bObject\.assign\(/,
    // A rest parameter; a GraphQL inline fragment (`... on User`) inside a template on several lines.
    unless:
      /(^|[(,]\s*)\.\.\.\w+\s*:\s*[\w<>[\]\s|]+\)\s*(=>|:|\{)|^\s*\.\.\.\w+\s*:\s*[\w<>[\]\s|]+,?$|\.\.\.\s+on\s+[A-Z]/,
    message:
      'a spread, a destructuring rest or Object.assign: every field written by the method that owns the shape',
  },
  {
    id: 'be-declaration-kind',
    severity: 'must-fix',
    area: 'backend',
    path: /\.ts$/,
    unlessPath: /\.(interface|types|d)\.ts$/,
    test: /^(export\s+)?(interface|type)\s+\w+/,
    message: 'every `interface` in *.interface.ts, every `type` in *.types.ts',
  },
  {
    id: 'be-schema-kind',
    severity: 'must-fix',
    area: 'backend',
    unlessPath: /\.validators\.ts$/,
    test: /\bz\.(object|enum|string|number|boolean|array|union|discriminatedUnion|literal|record|tuple)\(/,
    message: 'every zod schema in *.validators.ts',
  },
  {
    id: 'be-util-shape',
    severity: 'must-fix',
    area: 'backend',
    path: /\/utils\/[\w-]+\.utils\.ts$/,
    test: /^export\s+(const|function|async function)\s/,
    message: 'a helper is an @Injectable() <Name>Utils class, received through the constructor',
  },
  {
    id: 'be-http-exception',
    severity: 'must-fix',
    area: 'backend',
    unlessPath: /\/common\/filters\//,
    test: /new\s+(HttpException|BadRequestException|NotFoundException|ConflictException|ForbiddenException|UnauthorizedException|InternalServerErrorException|UnprocessableEntityException)\(/,
    message: 'domain code throws a DomainError with a stable code; nothing else constructs an HttpException',
  },
  {
    id: 'be-prisma-outside',
    severity: 'must-fix',
    area: 'api',
    unlessPath: /\/prisma\/|\.mapper\.ts$/,
    test: /\bPrismaService\b|from\s+['"][^'"]*generated\/prisma|from\s+['"]@prisma\//,
    message: 'Prisma lives in the module\'s prisma/ (and the mapper\'s select): never in a service, controller or util',
  },
  {
    id: 'be-forward-ref',
    severity: 'must-fix',
    area: 'backend',
    test: /\bforwardRef\(/,
    message: 'forwardRef means the module boundary is wrong: fix the boundary',
  },
  {
    id: 'be-inject-string',
    severity: 'must-fix',
    area: 'backend',
    test: /@Inject\(\s*['"`]/,
    message: 'inject an abstract class or an exported Symbol, never a string',
  },
  {
    id: 'be-process-env',
    severity: 'check',
    area: 'backend',
    unlessPath: /\/config\//,
    test: /\bprocess\.env\b/,
    message: 'process.env is read in config/ only (APP_CONFIG); a child\'s environment is built, not inherited',
  },
  {
    id: 'be-env-inherited',
    severity: 'blocker',
    area: 'backend',
    test: /\.\.\.\s*process\.env\b/,
    message: '{ ...process.env } hands a child everything the process was started with',
  },
  {
    id: 'be-shell',
    severity: 'blocker',
    area: 'backend',
    test: /\bshell:\s*true\b|import\s*\{[^}]*\bexec(Sync)?\b[^}]*\}\s*from\s*['"](node:)?child_process/,
    message: 'never a shell: execFile/spawn with an argument array (ProcessUtils)',
  },
  {
    id: 'be-eager-refusal',
    code: true,
    severity: 'must-fix',
    area: 'backend',
    test: /\bassert(Found|Affected)\([^;]*,\s*new\s/,
    message:
      'a refusal built before it is needed: give it as a function, `() => new X()` (common/assert.ts, D122)',
  },
  {
    id: 'be-statement-fan-out',
    code: true,
    severity: 'check',
    area: 'backend',
    path: /\.(service|repository)\.ts$/,
    test: /Promise\.all\(\s*[\w.]+\.(map|flatMap)\(/,
    message:
      'a Promise.all over a list: a statement per row grows with the rows and takes a connection each — one statement for the list (nestjs-backend, "A list is read in a few statements", D122)',
  },
  {
    id: 'be-console',
    severity: 'must-fix',
    area: 'backend',
    test: /\bconsole\.(log|info|warn|error|debug)\(/,
    message: 'a Nest Logger with the loop\'s or the class\'s name, never console',
  },
  {
    id: 'be-interval-literal',
    severity: 'must-fix',
    area: 'backend',
    test: /@Interval\(\s*\d/,
    message: 'an interval is a named constant of its module',
  },
  {
    id: 'be-control-plane-concrete',
    severity: 'must-fix',
    area: 'runner',
    unlessPath: /\/control-plane\/(http\/|control-plane\.module\.ts)/,
    test: /\bHttpControlPlane\b/,
    message: 'every part of the Runner reaches the API through the ControlPlane port, never HttpControlPlane',
  },
  {
    id: 'be-secret-in-log',
    severity: 'check',
    area: 'backend',
    test: /(logger|this\.log\w*)\.\w+\(.*\b(token|secret|password|apiKey|credential|authorization)\b/i,
    message: 'no secret leaves its use: not in a log, a view, a prompt, a run log or an error message',
  },

  // The protocol is contract only (D96).
  {
    id: 'protocol-code',
    severity: 'blocker',
    area: 'protocol',
    test: /^export\s+(abstract\s+)?(class|function|async function)\s|@Injectable|from\s+['"]@nestjs\/|^export\s+const\s+\w+\s*=\s*(async\s*)?\(/,
    message: 'the protocol holds zod, types, interfaces and constants: no class, no function, no Nest',
  },

  // The dashboard (react-frontend "The three laws", "Traps", "The contract").
  {
    id: 'web-fetch',
    severity: 'blocker',
    area: 'web',
    unlessPath: /\/lib\/http\//,
    test: /(^|[^.\w])fetch\(/,
    message: 'one fetch, in lib/http',
  },
  {
    id: 'web-contract-runtime',
    severity: 'blocker',
    area: 'web',
    test: /from\s+['"]@tillerly\/contracts\/[^'"]*\.(service|controller|repository|module|mapper|utils|adapter|client|plugin)['"]/,
    message: 'the web imports the API\'s contract files only, never a class file',
  },
  {
    id: 'web-contract-value-import',
    severity: 'must-fix',
    area: 'web',
    test: /^import\s+\{[^}]*\}\s+from\s+['"](@tillerly\/contracts\/|@tillerly\/runner\/protocol\/)[^'"]*\.(interface|types)['"]/,
    message: 'a type from the contract is `import type`, or the API\'s schemas enter the bundle',
  },
  {
    id: 'web-text',
    severity: 'must-fix',
    area: 'web',
    path: /\.tsx$/,
    // A value shaped like a key of the bundle ('actions.resume', 'runs:status') is handed to t().
    test: />\s*[A-Za-z][^<>{}]*[a-z]{2,}[^<>{}]*<|\b(aria-label|placeholder|title|alt|label|description)=["'](?![\w-]+([.:][\w-]+)+["'])[^"']*[A-Za-z]{2,}/,
    message: 'no user-visible string in a component: t(\'<ns>:<key>\'), English bundle first',
  },
  {
    id: 'web-palette',
    severity: 'must-fix',
    area: 'web',
    test: new RegExp(`\\b(text|bg|border|ring|fill|stroke|from|to|via|outline|decoration)-(${PALETTE})-\\d{2,3}\\b`),
    message: 'a semantic token of ui/global.css, never a palette colour',
  },
  {
    id: 'web-raw-value',
    severity: 'must-fix',
    area: 'web',
    path: /\.tsx$/,
    test: /#[0-9a-fA-F]{3,8}\b|\b[\w:-]+-\[\d+(px|rem|em|%)\]/,
    message: 'style through the theme: no hex, no arbitrary value',
  },
  {
    id: 'web-nested-ternary',
    code: true,
    severity: 'check',
    area: 'web',
    path: /\.tsx$/,
    // Two ternaries on a line, or a line of a ternary Prettier split holding another (?. and ?? are
    // removed from the code before testing, see scanFile).
    test: /\s\?\s.*\s\?\s|^\s*[?:]\s.*\s\?\s/,
    message: 'no nested ternary: a lookup table, an early return or a component',
  },
  {
    id: 'web-and-markup',
    code: true,
    severity: 'check',
    area: 'web',
    path: /\.tsx$/,
    test: /&&\s*(\(\s*$|<)/,
    message: '`&&` guarding markup: allowed for one small inline element, not for a block',
  },
  {
    id: 'web-query-key',
    severity: 'must-fix',
    area: 'web',
    unlessPath: /\/lib\/query\/keys\//,
    test: /queryKey:\s*\[/,
    message: 'every query key from the feature\'s key object (lib/query/keys/<feature>.ts), derived from its `all`',
  },
  {
    id: 'web-invalidate-all',
    severity: 'must-fix',
    area: 'web',
    test: /invalidateQueries\(\s*\)|invalidateQueries\(\s*\{\s*queryKey:\s*\[\s*\]/,
    message: 'invalidate the prefixes the write can change, never the whole cache',
  },
  {
    id: 'web-data-default',
    severity: 'must-fix',
    area: 'web',
    test: /\.data\s*\?\?\s*(\[\]|\{\}|''|""|0\b)/,
    message: 'pending, failed and empty made one silent nothing: Async, or name which one it is',
  },
  {
    id: 'web-server-state-copied',
    severity: 'must-fix',
    area: 'web',
    test: /useState\([^)]*\.data\b/,
    message: 'server state lives in TanStack Query, never copied into useState',
  },
  {
    id: 'web-effect',
    severity: 'check',
    area: 'web',
    test: /\buseEffect\(/,
    message: 'useEffect only to synchronise with something outside React — never to fetch, poll or derive',
  },
  {
    id: 'web-error-decided',
    code: true,
    severity: 'must-fix',
    area: 'web',
    path: /\.tsx$/,
    test: /instanceof Error|try\s*\{/,
    message: 'a component does not decide what an error is: ErrorNotice, fed by ApiError',
  },
  {
    id: 'web-legacy-react',
    severity: 'must-fix',
    area: 'web',
    test: /\bforwardRef\b|React\.FC\b|\bpropTypes\b|\bdefaultProps\b/,
    message: 'React 19: ref is a prop; no forwardRef, React.FC, propTypes or defaultProps',
  },
  {
    id: 'web-vendor',
    severity: 'check',
    area: 'web',
    test: /\b(jira|bitbucket|buildkite|github|gitlab|claude|codex|anthropic|openai)\b/i,
    message: 'the dashboard knows no vendor or harness: the view\'s guidance, from the API\'s catalogue',
  },
  {
    id: 'web-shape-restated',
    severity: 'check',
    area: 'web',
    unlessPath: /\.tsx$/,
    test: /^(export\s+)?(interface|type)\s+\w+(View|Body|Query|Answer|Record|Request|Response)\b/,
    message: 'an API shape is imported from its contract, never declared in the web',
  },

  // Tests.
  {
    id: 'test-switched-off',
    severity: 'blocker',
    area: 'test',
    test: /\b(it|test|describe)\.(only|skip|todo)\(|\b(fit|xit|xdescribe|fdescribe)\(/,
    message: 'a test switched off or focused',
  },
  {
    id: 'test-own-query-client',
    severity: 'must-fix',
    area: 'test',
    test: /new\s+QueryClient\(/,
    message: 'createQueryClient(), with one default overridden: the policy under test lives on the real one',
  },

  // Migrations (CLAUDE.md, references/database.md).
  {
    id: 'migration-drops-data',
    severity: 'check',
    area: 'any',
    path: /apps\/api\/prisma\/migrations\/.*\.sql$/,
    test: /\bDROP (TABLE|COLUMN|TYPE|INDEX|CONSTRAINT|TRIGGER|FUNCTION)\b|ALTER COLUMN .*\bTYPE\b|ALTER TYPE\b|CREATE TYPE "\w+_new"|\bTRUNCATE\b|\bDELETE FROM\b/i,
    message: 'a table or a column dropped or retyped, an enum redefined, rows deleted, or an index, a constraint, a trigger or a function dropped: read it — no row lost, every hand-written rule kept (persistence.md), tried on a copy of the database first',
  },
];

/* ------------------------------------------------------- module imports */

const INFRASTRUCTURE = new Set(['generated', 'prisma', 'common', 'config']);

// Which module of the API a path belongs to: its first folder under src/.
const apiModuleOf = (path) => path.match(/^apps\/api\/src\/([^/]+)\//)?.[1] ?? null;

const crossModuleImports = (file, lines, counts) => {
  if (!AREAS.api(file)) return [];
  const own = apiModuleOf(file);
  return lines.flatMap((text, index) => {
    const spec = text.match(/from\s+['"](\.[^'"]+)['"]/)?.[1];
    if (!spec || !counts(index + 1)) return [];
    const target = normalize(join(dirname(file), spec));
    const other = apiModuleOf(`${target}/`);
    // The generated client and the prisma/ infrastructure module are everyone's (be-prisma-outside
    // says where they may be used); another domain's repository or prisma/ is not.
    const internal =
      !INFRASTRUCTURE.has(other ?? '') && /\.repository$|\/prisma\//.test(target);
    return other && other !== own && internal
      ? [
          {
            line: index + 1,
            text,
            id: 'be-cross-module',
            severity: 'check',
            message: `${own}/ reaches ${other}/'s repository or prisma/: only where a node records why (the domain events' writer in a transaction), else its exported service`,
          },
        ]
      : [];
  });
};

/* ------------------------------------------------------------- the scan */

const scanFile = (file) => {
  const hits = [];
  if (file.startsWith('packages/ui/src/atoms/')) {
    hits.push({
      line: 0,
      text: '',
      id: 'web-atom-edited',
      severity: 'blocker',
      message: 'a vendored shadcn primitive changed: regenerated by the CLI, or reverted',
    });
  }
  if (/apps\/api\/prisma\/migrations\//.test(file) && isTrackedAndChanged(file)) {
    hits.push({
      line: 0,
      text: '',
      id: 'migration-edited',
      severity: 'blocker',
      message: 'a committed migration was edited: write a new one',
    });
  }
  const changed = changedLinesOf(file);
  const counts = (line) => changed === null || changed.has(line);
  const lines = readFileSync(file, 'utf8').split('\n');
  const rules = RULES.filter(
    (rule) =>
      AREAS[rule.area](file) &&
      (!rule.path || rule.path.test(file)) &&
      (!rule.unlessPath || !rule.unlessPath.test(file)),
  );
  lines.forEach((text, index) => {
    if (!counts(index + 1) || /^\s*(\/\/|\*|\/\*)/.test(text)) return;
    // Code with its strings blanked, for the rules about code: `any` in a sentence is no type.
    const code = text
      .replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, "''")
      .replace(/\?\?|\?\./g, '');
    for (const rule of rules) {
      const subject = rule.code ? code : text;
      if (rule.test.test(subject) && !(rule.unless && rule.unless.test(text))) {
        hits.push({ line: index + 1, text, id: rule.id, severity: rule.severity, message: rule.message });
      }
    }
  });
  return [...hits, ...crossModuleImports(file, lines, counts)];
};

const ORDER = { blocker: 0, 'must-fix': 1, check: 2 };
const results = files
  .map((file) => ({ file, hits: scanFile(file) }))
  .filter(({ hits }) => hits.length > 0);

const totals = { blocker: 0, 'must-fix': 0, check: 0 };
for (const { file, hits } of results) {
  console.log(`\n${file}`);
  for (const hit of hits.sort((a, b) => ORDER[a.severity] - ORDER[b.severity] || a.line - b.line)) {
    totals[hit.severity]++;
    console.log(`  ${file}:${hit.line}  ${hit.severity}  ${hit.id}  ${hit.message}`);
    if (hit.text) console.log(`      > ${hit.text.trim().slice(0, 160)}`);
  }
}
const scope = allLines || !hasHead ? 'every line' : 'the lines changed since HEAD, every line of a new file';
console.log(
  `\n${files.length} file(s) scanned (${scope}): ${totals.blocker} blocker, ${totals['must-fix']} must-fix, ${totals.check} check — candidates, each to be verified.`,
);
