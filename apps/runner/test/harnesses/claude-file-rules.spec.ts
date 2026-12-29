import { CaselessGlobUtils } from '../../src/sessions/utils/caseless-glob.utils';
import { matchesGlob } from 'node:path';
import { describe, expect, test } from 'vitest';
import { PathContainmentUtils } from '../../src/common/utils/path-containment.utils';
import { ClaudeFileRulesUtils } from '../../src/harnesses/claude/utils/claude-file-rules.utils';
import type { FileDenial } from '../../src/harnesses/harnesses.interface';
import type { FileDenialAccess } from '../../src/harnesses/harnesses.types';
import type { SandboxPlace } from '../../src/sessions/sessions.interface';
import { RunSandboxUtils } from '../../src/sessions/utils/run-sandbox.utils';

// `ClaudeFileRulesUtils` (D176): every rule of a session's table of files written in each of
// Claude Code's forms — the sandbox's, the permissions' Edit and Read, the memory's
// `claudeMdExcludes` — denying the same files, in order; the names never read denied alike, blind
// to case (D113); no permission naming Write, which Claude Code ignores.
const fileRules = new ClaudeFileRulesUtils();

// Every rule a resolver's session is given on a machine with a ticket, the machine's own additions
// and the files named by their paths: the whole table, as RunSandboxUtils builds it (D176).
const place: SandboxPlace = {
  home: '/home/dev',
  dataDir: '/home/dev/.tillerly',
  writable: ['/repos/checkout.tickets/slot-1'],
  tmpDir: '/tmp/tillerly-run-1',
  machineCaches: [],
  machineNoRead: ['/home/dev/.vault-token'],
  sessionBus: ['/run/user/1000/bus', '/run/user/1000/keyring'],
  harnessNoRead: ['.claude/.credentials.json'],
  clones: ['/repos/checkout'],
  localSecrets: ['/repos/checkout/.env.local'],
  applicationPaths: ['/Applications/Tillerly.app'],
  tickets: [
    {
      key: 'PAY-1',
      branch: 'fix/PAY-1',
      clone: '/repos/checkout',
      baseBranch: 'develop',
      sshKeyPath: null,
      worktree: '/repos/checkout.tickets/slot-1/PAY-1',
      gitData: '/repos/checkout.tickets/slot-1/.git-data/PAY-1',
      partial: '/repos/checkout.tickets/slot-1/.partial/PAY-1',
    },
  ],
  otherSlotsTickets: ['/repos/checkout.tickets/slot-2'],
  otherWorktrees: ['/repos/cart.tickets'],
  unreachableHosts: [],
  proxyPort: 51_234,
  outsideCommands: [],
  namedFiles: { noRead: ['/home/dev/shop/.env'], noWrite: ['/home/dev/shop/.git'] },
};
const TABLE = new RunSandboxUtils(new PathContainmentUtils(), new CaselessGlobUtils()).denialsOf(
  { shell: 'confined', git: { access: 'own_branches' } },
  place,
);

// The tool a permission names for each access: Edit holds every tool that writes (Write(...) is
// ignored by Claude Code), Read every tool that reads.
const TOOL: Record<FileDenialAccess, string> = { write: 'Edit', read: 'Read' };

// What a permission rule matches, as a glob of the machine: `//` is its root.
const globOf = (rule: string, tool: string): string => rule.slice(`${tool}(/`.length, -1);

// A file a rule names, and one below it: a path's own file and what it holds, a name in a folder.
const samplesOf = ({ scope, target }: FileDenial): string[] =>
  scope === 'path'
    ? [target, `${target}/inside`]
    : [`/repos/shop/${target}`, `/repos/shop/${target}/inside`];

const sandboxHolds = (form: string, sample: string): boolean =>
  matchesGlob(sample, form) || matchesGlob(sample, `${form}/**`);

describe('ClaudeFileRulesUtils: every rule written in both of Claude Code’s forms (D176)', () => {
  test('Given the table, then its sandbox form denies writing and reading by the same rows, in order', () => {
    const { denyWrite, denyRead } = fileRules.sandboxOf(TABLE);

    expect(denyWrite).toHaveLength(TABLE.filter(({ access }) => access === 'write').length);
    expect(denyRead).toHaveLength(TABLE.filter(({ access }) => access === 'read').length);
  });

  test.each(TABLE.map((denial) => [`${denial.access} ${denial.target}`, denial] as const))(
    'Given the rule %s, then its sandbox form and its permission form deny the same files, by Edit for a write and Read for a read',
    (_rule, denial) => {
      const tool = TOOL[denial.access];
      const sandbox = fileRules.sandboxOf([denial]);
      const [form] = denial.access === 'write' ? sandbox.denyWrite : sandbox.denyRead;
      const rules = fileRules.permissionsOf([denial]);

      expect(rules.every((rule) => rule.startsWith(`${tool}(//`))).toBe(true);
      // The permission's globs are the sandbox's path and all it holds.
      expect(rules.map((rule) => globOf(rule, tool))).toStrictEqual([form, `${form}/**`]);
      // And they hold the same files, for the rules that name no pattern of their own.
      samplesOf(denial)
        .filter(() => !/[[*?]/.test(denial.target))
        .forEach((sample) => {
          expect(sandboxHolds(form, sample)).toBe(true);
          expect(rules.some((rule) => matchesGlob(sample, globOf(rule, tool)))).toBe(true);
        });
    },
  );

  test.each(TABLE.map((denial) => [`${denial.access} ${denial.target}`, denial] as const))(
    "Given the rule %s, then its memory form (claudeMdExcludes) excludes the files its permission form denies reading, and nothing for a write: a CLAUDE.md's import is read past the Read rules",
    (_rule, denial) => {
      const excludes = fileRules.memoryExcludesOf([denial]);
      const reads = fileRules.permissionsOf([denial]).map((rule) => globOf(rule, 'Read'));

      expect(excludes).toHaveLength(denial.access === 'read' ? 2 : 0);
      samplesOf(denial)
        .filter(() => denial.access === 'read' && !/[[*?]/.test(denial.target))
        .forEach((sample) => {
          expect(excludes.some((glob) => matchesGlob(sample, glob))).toBe(true);
          expect(reads.some((glob) => matchesGlob(sample, glob))).toBe(true);
        });
    },
  );

  test('Given the table, then its memory form names every row it may not read, in order', () => {
    expect(fileRules.memoryExcludesOf(TABLE)).toStrictEqual(
      TABLE.filter(({ access }) => access === 'read').flatMap(({ scope, target }) =>
        scope === 'path' ? [target, `${target}/**`] : [`**/${target}`, `**/${target}/**`],
      ),
    );
  });

  test.each([
    '/repos/shop/.env',
    '/repos/shop/.ENV',
    '/repos/shop/.Env.Local',
    '/repos/shop/.ENVRC',
  ])(
    'Given %s, then the three forms of the names never read deny it alike, blind to case',
    (sample) => {
      const names = TABLE.filter(({ access, scope }) => access === 'read' && scope === 'name');
      const { denyRead } = fileRules.sandboxOf(names);
      const reads = fileRules.permissionsOf(names).map((rule) => globOf(rule, 'Read'));
      const excludes = fileRules.memoryExcludesOf(names);

      expect(
        [denyRead, reads, excludes].map((forms) => forms.some((glob) => matchesGlob(sample, glob))),
      ).toStrictEqual([true, true, true]);
    },
  );

  test.each([
    ['/repos/shop/.env.example', false],
    ['/repos/shop/.ENV.EXAMPLE', false],
    ['/repos/shop/.env.local', true],
    ['/repos/shop/.env.production', true],
  ])(
    'Given %s, then the sandbox, the Read rules and the memory exclusions agree that it is denied: %s (D113)',
    (sample, denied) => {
      const names = TABLE.filter(({ access, scope }) => access === 'read' && scope === 'name');
      const forms = [
        fileRules.sandboxOf(names).denyRead,
        fileRules.permissionsOf(names).map((rule) => globOf(rule, 'Read')),
        fileRules.memoryExcludesOf(names),
      ];

      expect(forms.map((globs) => globs.some((glob) => matchesGlob(sample, glob)))).toStrictEqual([
        denied,
        denied,
        denied,
      ]);
    },
  );

  test('Given a write denied, then no permission names Write, which Claude Code ignores', () => {
    expect(fileRules.permissionsOf(TABLE).filter((rule) => rule.startsWith('Write('))).toEqual([]);
  });
});
