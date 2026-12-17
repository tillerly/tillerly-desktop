import { describe, expect, test } from 'vitest';
import { CODE_CACHES } from '../../src/sessions/sessions.constants';
import { CacheHintsUtils } from '../../src/sessions/utils/cache-hints.utils';

// CacheHintsUtils: the folder of code a failed tool's output says the sandbox refused (cargo, go,
// go's sumdb, Maven, npx), named once in a session, for the line that adds it to the machine's
// caches; a failure that is no refusal of the sandbox, or the agent's own text, names nothing.

const hints = new CacheHintsUtils();
const home = '/Users/dev';

describe("CacheHintsUtils: the folders of code a tool's failure says the sandbox refused", () => {
  test.each([
    [
      'cargo',
      'failed to create directory `/Users/dev/.cargo/registry/src/x`\n  Operation not permitted (os error 1)',
      '/Users/dev/.cargo/registry/src',
    ],
    [
      'go',
      'mkdir /Users/dev/go/pkg/mod/github.com/rs: operation not permitted',
      '/Users/dev/go/pkg/mod',
    ],
    [
      'go sumdb',
      'open /Users/dev/go/pkg/sumdb/sum.golang.org/latest: operation not permitted',
      '/Users/dev/go/pkg/sumdb',
    ],
    [
      'Maven',
      'java.nio.file.FileSystemException: /Users/dev/.m2/repository/org/x: Operation not permitted',
      '/Users/dev/.m2/repository',
    ],
    [
      'npx',
      'npm error code EPERM\nnpm error path /Users/dev/.npm/_npx/e3e1d5',
      '/Users/dev/.npm/_npx',
    ],
    ['cargo git, bubblewrap', '/home/dev/.cargo/git/db: Read-only file system', null],
  ])('Given %s refused, then its folder is named', (_tool, text, folder) => {
    expect(hints.foldersOf({ kind: 'tool_error', text, home, hinted: [] })).toStrictEqual(
      folder ? [folder] : [],
    );
  });

  test('Given a folder hinted already in the session, then it is not named again', () => {
    expect(
      hints.foldersOf({
        kind: 'tool_error',
        text: 'mkdir /Users/dev/go/pkg/mod/x: operation not permitted',
        home,
        hinted: ['/Users/dev/go/pkg/mod'],
      }),
    ).toStrictEqual([]);
  });

  test("Given a failure that names a folder of code but is no refusal of the sandbox, then nothing is named: a compiler's error in cargo's sources is the code's", () => {
    expect(
      hints.foldersOf({
        kind: 'tool_error',
        text: 'error[E0425]: cannot find value `x` in /Users/dev/.cargo/registry/src/x/lib.rs',
        home,
        hinted: [],
      }),
    ).toStrictEqual([]);
  });

  test("Given the agent's own text naming a refusal, then nothing is named: only a failed tool's output is read", () => {
    expect(
      hints.foldersOf({
        kind: 'text',
        text: 'mkdir /Users/dev/go/pkg/mod/x: operation not permitted',
        home,
        hinted: [],
      }),
    ).toStrictEqual([]);
  });

  test('Given an installed Runner, on no PATH, then the line sends to the session’s page alone and names no command', () => {
    expect(hints.messageOf(`${home}/.m2/repository`, 'application')).toBe(
      `The sandbox refused ${home}/.m2/repository, which holds code run later outside it: to let this machine's sessions write it, allow it on this session's page in Tillerly Desktop`,
    );
  });

  test('Given each folder of code, on a checkout’s Runner, then its line names the command that adds it on this machine', () => {
    expect(
      CODE_CACHES.map((folder) => hints.messageOf(`${home}/${folder}`, 'development')),
    ).toStrictEqual(
      CODE_CACHES.map(
        (folder) =>
          `The sandbox refused ${home}/${folder}, which holds code run later outside it: to let this machine's sessions write it, allow it on this session's page in Tillerly Desktop, or run npm run runner -- config cache add ${home}/${folder}`,
      ),
    );
  });
});
