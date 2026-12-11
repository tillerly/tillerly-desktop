import { describe, expect, test } from 'vitest';
import {
  ADDRESS,
  areaOf,
  contextOf,
  DATE,
  findingsOf,
  isAdmittedAddress,
  isRead,
  kindOf,
  listOf,
  PLAN_FILE,
  PLAN_ID,
  planIdsOf,
  PRIVATE_WORD,
  privateHashesOf,
  sha256Of,
  summaryOf,
  THE_DEVELOPER,
  type PublicTextFinding,
  type PublicTextRule,
} from '../../../../scripts/public-text.mjs';

// The public text's check (scripts/public-text.mjs, D187): what the public repository's documents,
// skills, comments and test titles may not say. Every pattern is tried on each form of what it looks
// for, and on the forms it must leave.

// A plan of invented IDs: two of a series, one struck through, one bold with a letter, a decision
// record and the glossary's T1.
const PLAN = [
  '| # | Question | Answer |',
  '| --- | --- | --- |',
  '| ZQ1 | One | Yes |',
  '| ZQ12 | Two | No |',
  '| ~~ZR3~~ | Three | Struck |',
  '| **ZS4b** | Four | Bold |',
  '| D9 | A decision | Kept |',
  '| T1 | The first ticket | Kept |',
  'ZU7 is cited here, never defined.',
].join('\n');
const PRIVATE = ['acmesecret', 'acme/vault'];
const CONTEXT = contextOf(planIdsOf([PLAN]), PRIVATE.map(sha256Of));
const NO_PLANS = contextOf([], []);

const DOCUMENT = 'documents/node.md';
const SOURCE = 'apps/api/src/thing.ts';
const SPEC = 'apps/api/test/thing.spec.ts';

// The rule and the excerpt of each finding, in order.
const found = (path: string, text: string, context = CONTEXT): [PublicTextRule, string][] =>
  findingsOf(path, text, context).map((finding) => [finding.rule, finding.excerpt]);

// An address the rule must find, joined only when the test runs: written whole, it would be found in
// this file by the check itself, and stop the copy.
const mailbox = (local: string, domain: string): string => [local, domain].join('@');
const SOMEONE = mailbox('someone', 'mailbox.org');
const ADA = mailbox('ada', 'mailbox.org');

const rulesFound = (path: string, text: string): PublicTextRule[] =>
  findingsOf(path, text, CONTEXT).map((finding) => finding.rule);

describe('The IDs the plans define', () => {
  test('Given a plan, then its IDs are the first cells of its rows, struck through or bold, and neither a decision record nor T1 nor an ID it only cites', () => {
    expect(planIdsOf([PLAN])).toEqual(['ZQ1', 'ZQ12', 'ZR3', 'ZS4b']);
  });

  test('Given no plans, then no ID they define is looked for', () => {
    expect(found(DOCUMENT, 'ZQ1 and ZQ12', NO_PLANS)).toEqual([]);
  });

  test('Given a step of a plan, numbered, with a letter, a range or plural, then it is found with or without the plans; a step with no number is not', () => {
    expect(
      found(
        DOCUMENT,
        'Since step 7.3b, Step 11, steps 12 and step 8f-2; each step of the flow.',
        NO_PLANS,
      ),
    ).toEqual([
      [PLAN_ID, 'step 7.3b'],
      [PLAN_ID, 'Step 11'],
      [PLAN_ID, 'steps 12'],
      [PLAN_ID, 'step 8f-2'],
    ]);
  });
});

describe('An ID of a plan', () => {
  test('Given a document citing IDs alone, possessive, in a range, with a letter, then each is found', () => {
    expect(found(DOCUMENT, 'ZQ1, ZQ12’s answer, ZQ1–ZQ12, ZQ1c and ZR3.')).toEqual([
      [PLAN_ID, 'ZQ1'],
      [PLAN_ID, 'ZQ12'],
      [PLAN_ID, 'ZQ1'],
      [PLAN_ID, 'ZQ12'],
      [PLAN_ID, 'ZQ1c'],
      [PLAN_ID, 'ZR3'],
    ]);
  });

  test('Given an ID inside a longer word or number, a decision record or T1, then nothing is found', () => {
    expect(found(DOCUMENT, 'XZQ1, ZQ123, ZQ1-b, ZQ1cd, D9 and T1 of a plan')).toEqual([]);
  });
});

describe('The author named by role', () => {
  test('Given the phrase capitalised, possessive, wrapped in Markdown, in a line comment and in a block comment, then each is found', () => {
    const markdown = 'The developer said so; the developer’s rule; asked of the\ndeveloper.';
    const lines = '// asked of the\n// developer, once\nconst a = 1;';
    const block = '/**\n * asked of the\n * developer\n */';

    expect(rulesFound(DOCUMENT, markdown)).toEqual([THE_DEVELOPER, THE_DEVELOPER, THE_DEVELOPER]);
    expect(rulesFound(SOURCE, lines)).toEqual([THE_DEVELOPER]);
    expect(rulesFound(SOURCE, block)).toEqual([THE_DEVELOPER]);
  });

  test('Given another person by that name, the Developer Certificate of Origin, or the phrase in a string of code, then nothing is found', () => {
    expect(found(DOCUMENT, 'a developer, the developers')).toEqual([]);
    expect(
      found(DOCUMENT, 'The Developer Certificate of Origin; the developer\ncertificate'),
    ).toEqual([]);
    expect(found(SOURCE, '// signed under the Developer\n// Certificate of Origin')).toEqual([]);
    expect(found(SOURCE, "const who = 'the developer';")).toEqual([]);
  });
});

describe('A file of the plans', () => {
  test('Given a plan named by its path, by a link with an anchor, and relative to documents/, then each is found', () => {
    const text =
      'See documents/plans/tasks.md, [the plan](../../../documents/plans/online.md#step) and (plans/work.md).';

    expect(found(DOCUMENT, text)).toEqual([
      [PLAN_FILE, 'plans/tasks.md'],
      [PLAN_FILE, 'plans/online.md'],
      [PLAN_FILE, 'plans/work.md'],
    ]);
  });

  test('Given the plans’ folder alone, or a module named plans, then nothing is found', () => {
    expect(found(DOCUMENT, 'the plans, in documents/plans/, out of the repository')).toEqual([]);
    expect(found(SOURCE, '// apps/api/src/plans/plans.module.ts and plans.md')).toEqual([]);
  });
});

describe('A date', () => {
  test('Given a date in a document, in a decision row and in a comment, then each is found', () => {
    expect(found(DOCUMENT, 'Built on 2026-11-02.\n| D9 *(decided 2026-11-11)* |')).toEqual([
      [DATE, '2026-11-02'],
      [DATE, '2026-11-11'],
    ]);
    expect(found(SOURCE, '// tried 2026-10-19, then fixed')).toEqual([[DATE, '2026-10-19']]);
  });

  test('Given a date written as a value, in backticks or quotes, or in a string of code, then nothing is found', () => {
    expect(found(DOCUMENT, 'a day, `2026-10-05`, or "2026-10-05", or \'2026-10-05\'')).toEqual([]);
    expect(found(SOURCE, "const day = '2026-10-05';")).toEqual([]);
  });
});

describe('What is read of code', () => {
  test('Given an ID in a string, a line comment, a block comment and a JSX comment, then only the comments are read', () => {
    const tsx = "const a = 'ZQ1';\n// ZQ12\n/* ZR3 */\nconst b = <div>{/* ZS4b */}ZQ1</div>;";

    expect(found('apps/web/src/A.tsx', tsx)).toEqual([
      [PLAN_ID, 'ZQ12'],
      [PLAN_ID, 'ZR3'],
      [PLAN_ID, 'ZS4b'],
    ]);
  });

  test('Given a test file, then the titles of describe, test and it are read, chained or through each, and no other argument', () => {
    const spec = [
      "describe('ZQ1 rows', () => {",
      '  test(`ZQ12 answers`, () => {',
      "    expect('ZR3').toBe('ZR3');",
      '  });',
      "  it.each([1])('ZS4b each', () => {});",
      "  describe.each([1])('ZQ1c %s', () => {});",
      "  test.describe('ZR3 in a group', () => {});",
      '});',
    ].join('\n');

    expect(found(SPEC, spec)).toEqual([
      [PLAN_ID, 'ZQ1'],
      [PLAN_ID, 'ZQ12'],
      [PLAN_ID, 'ZS4b'],
      [PLAN_ID, 'ZQ1c'],
      [PLAN_ID, 'ZR3'],
    ]);
  });

  test('Given JSX text with an apostrophe or a URL, and a template’s text after a substitution, then none is read as code, and a comment after them still is', () => {
    expect(found('apps/web/src/A.tsx', "const a = <p>Don't</p>; // ZQ1\n")).toEqual([
      [PLAN_ID, 'ZQ1'],
    ]);
    expect(found('apps/web/src/A.tsx', 'const a = <a>see http://x 2026-01-01 ZQ1</a>;')).toEqual(
      [],
    );
    expect(found(SOURCE, 'const u = `${base}//ZQ1 2026-01-01`;')).toEqual([]);
  });

  test('Given a JSDoc block holding a link and a tag, then it is read once, whole', () => {
    const jsDoc = '/**\n * ZQ1, see {@link http://x/ZQ12}\n * @param a ZR3\n */\nfunction f(a) {}';

    expect(found(SOURCE, jsDoc)).toEqual([
      [PLAN_ID, 'ZQ1'],
      [PLAN_ID, 'ZQ12'],
      [PLAN_ID, 'ZR3'],
    ]);
  });

  test('Given a call named test in a file that is not a test, then its argument is not read', () => {
    expect(found(SOURCE, "test('ZQ1');")).toEqual([]);
  });

  test('Given the comments of YAML, a shell script, an ignore file, the Prisma schema, CSS and HTML, then each is read, and the text beside them is not', () => {
    expect(found('.github/workflows/ci.yml', 'name: ZQ1 # ZQ12\nurl: a#ZR3\n# ZS4b')).toEqual([
      [PLAN_ID, 'ZQ12'],
      [PLAN_ID, 'ZS4b'],
    ]);
    expect(found('scripts/run.sh', 'echo ZQ1 # ZQ12')).toEqual([[PLAN_ID, 'ZQ12']]);
    expect(found('.gitignore', '# ZQ1\nZQ12/')).toEqual([[PLAN_ID, 'ZQ1']]);
    expect(found('apps/api/prisma/schema.prisma', 'model ZQ1 {\n  id Int // ZQ12\n}')).toEqual([
      [PLAN_ID, 'ZQ12'],
    ]);
    expect(found('apps/web/src/app.css', '.ZQ1 { color: red; } /* ZQ12 */')).toEqual([
      [PLAN_ID, 'ZQ12'],
    ]);
    expect(found('design/screen.html', '<p>ZQ1</p><!-- ZQ12 -->')).toEqual([[PLAN_ID, 'ZQ12']]);
  });

  test('Given the Markdown of a package — a prompt, a fixture — or a JSON file, then only its private words are read', () => {
    expect(kindOf('apps/api/prompts/resolver/core.md')).toBe('data');
    expect(found('apps/api/prompts/resolver/core.md', 'ZQ1 of the developer, 2026-11-02')).toEqual(
      [],
    );
    expect(found('apps/api/test/fixture.json', '{"a": "ZQ1", "b": "acmesecret"}')).toEqual([
      [PRIVATE_WORD, 'a private word'],
    ]);
  });

  test('Given the settings of the sessions and the graph, then they are documents, read whole', () => {
    expect(kindOf('.claude/settings.json')).toBe('document');
    expect(kindOf('documents/graph.json')).toBe('document');
    expect(kindOf('CLAUDE.md')).toBe('document');
  });
});

describe('A private word', () => {
  test('Given a private word in any case, in a string of code, and a private pair inside a longer path, then each is found and none is shown', () => {
    const text = "const a = 'AcmeSecret';\nconst b = 'x/acme/vault/y';";

    expect(found(SOURCE, text)).toEqual([
      [PRIVATE_WORD, 'a private word'],
      [PRIVATE_WORD, 'a private word'],
    ]);
    expect(listOf(findingsOf(SOURCE, text, CONTEXT))).not.toMatch(/acme/i);
  });

  test('Given the words of a private pair apart, or a private word inside a longer one, then nothing is found', () => {
    expect(found(DOCUMENT, 'acme and vault, vault/acme, acmesecrets')).toEqual([]);
  });
});

describe('An address', () => {
  test('Given an address someone could receive mail at, in a document, a comment, a string of code or a fixture, then each is found and shown', () => {
    const lovelace = mailbox('Ada.Lovelace+x', 'Mail.Example-Corp.com');
    const bea = mailbox('bea', 'globex.com');

    expect(found(DOCUMENT, `Write to ${SOMEONE}.`)).toEqual([[ADDRESS, SOMEONE]]);
    expect(found(SOURCE, `const to = '${lovelace}';`)).toEqual([[ADDRESS, lovelace]]);
    expect(found('apps/api/test/fixture.json', `{"email": "${bea}"}`)).toEqual([[ADDRESS, bea]]);
  });

  test('Given the conduct address, the lock’s npm author, the design’s placeholder, an example or acme domain, a clone URL’s user on a code host, an SSH remote and an image at a scale, then each is admitted', () => {
    [
      'writeme.tillerly@proton.me',
      'I@izs.me',
      'name@company.com',
      'ada@example.com',
      'ada@Example.org',
      'bea@acme.dev',
      'bea@platform.acme.example',
      'cy@retail.acme.example',
      'dee@host.test',
      'eve@local.invalid',
      'flo@machine.localhost',
      'token@bitbucket.org',
      'dev@GitHub.com',
      'x@ssh.bitbucket.org',
      'y@gitlab.com',
      'git@ssh.host.org',
      'Template@2x.png',
    ].forEach((address) => expect(isAdmittedAddress(address), address).toBe(true));
  });

  test('Given a domain that only resembles an admitted one, another address of an admitted mailbox, or a mailbox under a code host, then it is not admitted', () => {
    [
      ['ada', 'notexample.com'],
      ['ada', 'acme-platform.com'],
      ['ada', 'github.com.evil.org'],
      ['someone', 'proton.me'],
      ['i', 'izs.me.org'],
      ['name', 'company.co'],
      ['gitbot', 'host.org'],
      ['12345+someone', 'users.noreply.github.com'],
      ['someone', 'mail.gitlab.com'],
    ]
      .map(([local, domain]) => mailbox(local, domain))
      .forEach((address) => expect(isAdmittedAddress(address), address).toBe(false));
  });

  test('Given an npm scope, a version after a package and a decorator, then no address is found', () => {
    expect(found(DOCUMENT, '`@tillerly/ui`, prisma@7.0.1, zod@4, @Injectable()')).toEqual([]);
  });
});

describe('The private words’ file', () => {
  test('Given a list of SHA-256s, then it is read; anything else, an empty list included, stops the reader, which would let every private word through', () => {
    const hash = sha256Of('acmesecret');

    expect(privateHashesOf(JSON.stringify([hash]))).toEqual([hash]);
    expect(() => privateHashesOf(JSON.stringify(['acmesecret']))).toThrow('SHA-256');
    expect(() => privateHashesOf(JSON.stringify({ words: [hash] }))).toThrow('SHA-256');
    expect(() => privateHashesOf('[]')).toThrow('not empty');
  });
});

describe('The findings of a file', () => {
  test('Given findings on several lines, then each has its line, in the order of the text', () => {
    const text = 'one\ntwo ZQ1\n\n// asked of the\n// developer, 2026-11-02';

    expect(findingsOf(DOCUMENT, text, CONTEXT)).toEqual([
      { path: DOCUMENT, line: 2, rule: PLAN_ID, excerpt: 'ZQ1' },
      { path: DOCUMENT, line: 4, rule: THE_DEVELOPER, excerpt: 'the // developer' },
      { path: DOCUMENT, line: 5, rule: DATE, excerpt: '2026-11-02' },
    ]);
  });
});

describe('What is read', () => {
  test('Given the plans, the two private skills, and the hosted deployment, then none is read; the rest is, a migration for its words and addresses only', () => {
    expect(isRead('documents/plans/tasks.md')).toBe(false);
    expect(isRead('.claude/skills/animated-brand/SKILL.md')).toBe(false);
    expect(isRead('.claude/skills/product-thinking/SKILL.md')).toBe(false);
    expect(isRead('.gitlab-ci.yml')).toBe(false);
    expect(isRead('documents/plans-and-more.md')).toBe(true);
    expect(isRead('apps/api/prisma/migrations/0001_init/migration.sql')).toBe(true);
    expect(kindOf('apps/api/prisma/migrations/0001_init/migration.sql')).toBe('data');
    expect(
      found(
        'apps/api/prisma/migrations/0001_init/migration.sql',
        `-- ZQ1 of the developer, 2026-11-02\n-- acmesecret, ${ADA}`,
      ),
    ).toEqual([
      [PRIVATE_WORD, 'a private word'],
      [ADDRESS, ADA],
    ]);
    expect(isRead('.claude/skills/retro/SKILL.md')).toBe(true);
    expect(isRead('apps/api/prisma/schema.prisma')).toBe(true);
  });
});

describe('The report', () => {
  const findings: PublicTextFinding[] = [
    { path: 'apps/api/src/a.ts', line: 1, rule: PLAN_ID, excerpt: 'ZQ1' },
    { path: 'apps/api/test/b.ts', line: 2, rule: DATE, excerpt: '2026-11-02' },
    {
      path: '.claude/skills/retro/SKILL.md',
      line: 3,
      rule: THE_DEVELOPER,
      excerpt: 'the developer',
    },
    { path: 'CONTEXT.md', line: 4, rule: PLAN_FILE, excerpt: 'plans/tasks.md' },
  ];

  test('Given files of a package, a skill, a folder and the root, then each is counted in its area', () => {
    expect(findings.map((finding) => areaOf(finding.path))).toEqual([
      'apps/api',
      'apps/api',
      '.claude/skills/retro',
      '(root)',
    ]);
    expect(areaOf('documents/runner.md')).toBe('documents');
  });

  test('Given findings, then the summary counts them by area and rule, with the total', () => {
    const summary = summaryOf(findings).split('\n');

    expect(summary[0]).toBe('4 findings in 4 files.');
    expect(summary.find((line) => line.startsWith('apps/api'))?.split(/\s+/)).toEqual([
      'apps/api',
      '1',
      '0',
      '0',
      '1',
      '0',
      '0',
    ]);
    expect(summary.at(-1)?.split(/\s+/)).toEqual(['total', '1', '1', '1', '1', '0', '0']);
  });

  test('Given findings, then the list gives each on its line: where, the rule, the excerpt', () => {
    expect(listOf(findings).split('\n')[0]).toBe('apps/api/src/a.ts:1  plan-id  ZQ1');
  });
});
