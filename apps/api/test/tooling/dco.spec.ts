import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import {
  commitsOf,
  dcoReportOf,
  FIELD,
  RECORD,
  refusalOf,
  signOffsOf,
  type Commit,
} from '../../../../scripts/dco.mjs';

// The check of the Developer Certificate of Origin (scripts/dco.mjs, scripts/check-dco.mjs,
// .github/workflows/dco.yml): every commit of a pull request signed off by its author.

const CHECK = resolve(__dirname, '../../../../scripts/check-dco.mjs');

const ADA_NAME = 'Ada Lovelace';
const ADA_EMAIL = 'ada@acme.example';
const ADA_SIGN_OFF = `Signed-off-by: ${ADA_NAME} <${ADA_EMAIL}>`;
const SUBJECT = 'Add the plans list';

// A commit of Ada's with the message given.
const adasCommit = (message: string): Commit => ({
  hash: 'a1b2c3d4e5f6a7b8c9d0',
  name: ADA_NAME,
  email: ADA_EMAIL,
  message,
});

const messageWith = (trailer: string): string => `${SUBJECT}\n\nWhy it is added.\n\n${trailer}\n`;

describe('A commit signed off by its author', () => {
  test('Given the sign-off git commit -s writes, when the commit is read, then it passes', () => {
    expect(refusalOf(adasCommit(messageWith(ADA_SIGN_OFF)))).toBeNull();
  });

  test('Given the address in another case, when the commit is read, then it passes', () => {
    const trailer = `Signed-off-by: ${ADA_NAME} <Ada@ACME.example>`;

    expect(refusalOf(adasCommit(messageWith(trailer)))).toBeNull();
  });

  test('Given a co-author signing off beside the author, when the commit is read, then it passes', () => {
    const trailers = `Signed-off-by: Bea Rossi <bea@acme.example>\n${ADA_SIGN_OFF}`;

    expect(refusalOf(adasCommit(messageWith(trailers)))).toBeNull();
  });

  test('Given no sign-off, when the commit is read, then it is refused with the line it needs', () => {
    expect(refusalOf(adasCommit(messageWith('')))).toBe(
      `no Signed-off-by line; it needs "${ADA_SIGN_OFF}"`,
    );
  });

  test('Given a sign-off of someone else, or of the author under another name or address, when the commit is read, then it is refused', () => {
    const others = [
      'Signed-off-by: Bea Rossi <bea@acme.example>',
      `Signed-off-by: Ada <${ADA_EMAIL}>`,
      `Signed-off-by: ${ADA_NAME} <ada@elsewhere.example>`,
    ];

    for (const trailer of others) {
      expect(refusalOf(adasCommit(messageWith(trailer)))).toBe(
        `signed off by someone other than its author, ${ADA_NAME} <${ADA_EMAIL}>`,
      );
    }
  });

  test('Given a sign-off quoted inside a line, when the commit is read, then it is no sign-off', () => {
    const quoted = `The README says to add "${ADA_SIGN_OFF}".`;

    expect(signOffsOf(messageWith(quoted))).toEqual([]);
  });
});

describe('The report of a pull request', () => {
  test('Given every commit signed off, when the report is made, then there is none', () => {
    expect(dcoReportOf([adasCommit(messageWith(ADA_SIGN_OFF))], 'origin/main')).toBeNull();
  });

  test('Given one commit of two unsigned, when the report is made, then it names that commit and how to sign the branch', () => {
    const unsigned = adasCommit(messageWith(''));
    const report = dcoReportOf([adasCommit(messageWith(ADA_SIGN_OFF)), unsigned], 'origin/main');

    expect(report).toContain('1 of 2 commits are not signed off by their author');
    expect(report).toContain(`a1b2c3d4e5f6 ${SUBJECT}`);
    expect(report).toContain('git rebase --signoff origin/main');
    expect(report).toContain('git push --force-with-lease');
    expect(report).toContain('git commit -s');
  });

  test("Given git log's output, when it is read, then each commit is its hash, author and message", () => {
    const log = ['h1', ADA_NAME, ADA_EMAIL, messageWith(ADA_SIGN_OFF)]
      .join(FIELD)
      .concat(RECORD, '\n', ['h2', 'Bea Rossi', 'bea@acme.example', SUBJECT].join(FIELD), RECORD);

    expect(commitsOf(log)).toEqual([
      { hash: 'h1', name: ADA_NAME, email: ADA_EMAIL, message: messageWith(ADA_SIGN_OFF) },
      { hash: 'h2', name: 'Bea Rossi', email: 'bea@acme.example', message: SUBJECT },
    ]);
  });
});

// The command, on a repository of its own: a base, then a branch of commits.
const ROOT = realpathSync(mkdtempSync(join(tmpdir(), 'tillerly-dco-')));
const REPOSITORY = join(ROOT, 'repository');

const gitAs = (name: string, email: string, args: string[]): void => {
  execFileSync(
    'git',
    [
      '-C',
      REPOSITORY,
      '-c',
      `user.name=${name}`,
      '-c',
      `user.email=${email}`,
      '-c',
      'commit.gpgsign=false',
    ].concat(args),
    { stdio: 'ignore' },
  );
};

const commitAsAda = (file: string, extra: string[]): void => {
  writeFileSync(join(REPOSITORY, file), file);
  gitAs(ADA_NAME, ADA_EMAIL, ['add', file]);
  gitAs(ADA_NAME, ADA_EMAIL, ['commit', '--quiet', '-m', `Add ${file}`].concat(extra));
};

// The command run as dco.yml runs it, its exit status and what it printed.
const checked = (base: string, head: string): { status: number | null; output: string } => {
  const run = spawnSync('node', [CHECK, base, head], { cwd: REPOSITORY, encoding: 'utf8' });
  return { status: run.status, output: run.stdout.concat(run.stderr) };
};

describe('The check of a branch, run as the workflow runs it', () => {
  beforeAll(() => {
    execFileSync('git', ['init', '--quiet', '--initial-branch=main', REPOSITORY]);
    commitAsAda('base.txt', []);
    gitAs(ADA_NAME, ADA_EMAIL, ['checkout', '--quiet', '-b', 'signed']);
    commitAsAda('signed.txt', ['--signoff']);
    gitAs(ADA_NAME, ADA_EMAIL, ['checkout', '--quiet', '-b', 'merged', 'main']);
    commitAsAda('other.txt', ['--signoff']);
    // A merge commit with no sign-off: git log is asked for none.
    gitAs(ADA_NAME, ADA_EMAIL, [
      'merge',
      '--quiet',
      '--no-ff',
      '--no-signoff',
      '-m',
      'Merge',
      'signed',
    ]);
    gitAs(ADA_NAME, ADA_EMAIL, ['checkout', '--quiet', '-b', 'unsigned', 'signed']);
    commitAsAda('unsigned.txt', []);
  });

  afterAll(() => {
    rmSync(ROOT, { recursive: true, force: true });
  });

  test('Given a branch whose commits are signed off by their author, when it is checked, then it passes', () => {
    const run = checked('main', 'signed');

    expect(run.status).toBe(0);
    expect(run.output).toContain('1 commits, each signed off by its author.');
  });

  test('Given a branch with a merge commit unsigned, when it is checked, then the merge is not read', () => {
    expect(checked('main', 'merged').status).toBe(0);
  });

  test('Given a branch with an unsigned commit, when it is checked, then it fails naming the commit', () => {
    const run = checked('main', 'unsigned');

    expect(run.status).toBe(1);
    expect(run.output).toContain('1 of 2 commits are not signed off by their author');
    expect(run.output).toContain('Add unsigned.txt');
  });

  test('Given no base and head, when it is run, then it says how to run it', () => {
    const run = spawnSync('node', [CHECK], { encoding: 'utf8' });

    expect(run.status).toBe(1);
    expect(run.stderr).toContain('Usage: node scripts/check-dco.mjs <base> <head>');
  });
});
