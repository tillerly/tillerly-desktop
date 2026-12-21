import { describe, expect, test } from 'vitest';
import type { CodeHost } from '../../src/connectors/code-hosts/code-host.port';
import {
  CodeHostAdapterMissing,
  NoCodeHostCredential,
} from '../../src/connectors/code-hosts/code-hosts.errors';
import { OWNER_AND_NAME_PATH } from '../../src/connectors/code-hosts/code-hosts.constants';
import { CodeHostsService } from '../../src/connectors/code-hosts/code-hosts.service';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';

// The code hosts (CodeHostsService) over two of them: each found by its connector's key, the one an
// import reads, the hosts a confined session never reaches (D87), a git remote located on its own
// code host whatever the plug-ins' order, and the pages and the clone URL each builds (D83).

// A code host that declares the remotes of one host, a repository by its owner and its name, and the
// files its own CI is configured in: none for a code host with no CI.
const hostOf = (owner: string, ciConfigFiles: readonly string[] = []): CodeHost =>
  ({
    connectorKey: owner,
    ciConfigFiles,
    name: `The ${owner} host`,
    remote: { host: `${owner}.example`, path: OWNER_AND_NAME_PATH },
    pullRequestUrl: ({ repo, id }: { repo: string; id: number }) =>
      `https://${owner}/${repo}/pr/${id}`,
    pullRequestCreateUrl: (slug: string, sourceBranch: string) =>
      `https://${owner}/${slug}/new?source=${sourceBranch}`,
    sshCloneUrlOf: (slug: string) => `git@${owner}:${slug}.git`,
    hosts: [owner, `*.${owner}`],
  }) as unknown as CodeHost;

// The first's own CI is configured in one file; the second has no CI of its own.
const first = hostOf('first', ['first-ci.yml']);
const second = hostOf('second');
const codeHosts = new CodeHostsService([first, second], new RepositoryUrlUtils());

describe('CodeHostsService', () => {
  test('Given two code hosts, when each is asked by the key of its connector, then it is that one', () => {
    expect(codeHosts.of('first')).toBe(first);
    expect(codeHosts.of('second')).toBe(second);
  });

  test('Given a project’s code host, when a view names it, then it is its key and its catalogue name; none for a key no plug-in brings, or no code host', () => {
    expect(codeHosts.refOf('second')).toEqual({ key: 'second', name: 'The second host' });
    expect(codeHosts.refOf('elsewhere')).toBeNull();
    expect(codeHosts.refOf(null)).toBeNull();
  });

  test.each([
    ['a key no plug-in brings', 'elsewhere'],
    ['no key', null],
  ])('Given %s, when its code host is asked, then it is refused', (_case, codeHost) => {
    expect(() => codeHosts.of(codeHost)).toThrow(CodeHostAdapterMissing);
  });

  test('Given two code hosts, when the one an import reads is asked, then it is the one named, else the first the member has a credential on; a key of none is refused, and naming none with a credential on none, by a refusal that names no code host', () => {
    const onSecond = codeHosts.importChoices([
      { key: 'second', state: 'working' },
      { key: 'elsewhere', state: 'working' },
    ]);
    expect(onSecond).toEqual([{ key: 'second', name: 'The second host', state: 'working' }]);
    expect(codeHosts.forImport('first', onSecond)).toBe(first);
    expect(codeHosts.forImport(undefined, onSecond)).toBe(second);
    expect(() => codeHosts.forImport('elsewhere', onSecond)).toThrow(CodeHostAdapterMissing);
    expect(() => codeHosts.forImport(undefined, [])).toThrow(NoCodeHostCredential);
    expect(() => codeHosts.forImport(undefined, [])).toThrow(
      'No code host has a credential: add one to a code host on the Connectors page',
    );
    expect(() =>
      new CodeHostsService([], new RepositoryUrlUtils()).forImport(undefined, []),
    ).toThrow(NoCodeHostCredential);
  });

  test('Given two code hosts and credentials on both, when the choices of an import are asked, then they are both, in the order of the plug-ins, each with its state', () => {
    expect(
      codeHosts.importChoices([
        { key: 'second', state: 'untested' },
        { key: 'first', state: 'failing' },
      ]),
    ).toEqual([
      { key: 'first', name: 'The first host', state: 'failing' },
      { key: 'second', name: 'The second host', state: 'untested' },
    ]);
  });

  test.each([
    ['the first failing, the second never tested', 'failing', 'untested', 'second'],
    ['the first failing, the second working', 'failing', 'working', 'second'],
    ['the first never tested, the second working', 'untested', 'working', 'first'],
    ['both failing', 'failing', 'failing', 'first'],
  ] as const)(
    'Given %s, when an import names no code host, then it opens on the %s… one: the first whose last test passed or never ran, else the first (D229)',
    (_case, firstState, secondState, opened) => {
      const choices = codeHosts.importChoices([
        { key: 'first', state: firstState },
        { key: 'second', state: secondState },
      ]);

      expect(codeHosts.forImport(undefined, choices).connectorKey).toBe(opened);
    },
  );

  test("Given two code hosts, when the hosts a confined session never reaches are asked, then they are every code host's (D87)", () => {
    expect(codeHosts.unreachableHosts()).toEqual(['first', '*.first', 'second', '*.second']);
  });

  test('Given a remote of the second code host, when it is located, then the second names its code host and its repository, the path’s case kept', () => {
    expect(codeHosts.locate('git@second.example:Acme/App.git')).toEqual({
      codeHost: 'second',
      codeHostRepo: 'Acme/App',
    });
  });

  test('Given a remote on the SSH endpoint of the first code host, when it is located, then the first names it', () => {
    expect(codeHosts.locate('ssh://git@altssh.first.example:443/acme/app.git')).toEqual({
      codeHost: 'first',
      codeHostRepo: 'acme/app',
    });
  });

  test('Given a remote of the second code host whose path names the first’s host, when it is located, then it is the second’s, whatever the order of the plug-ins', () => {
    const repository = 'https://second.example/first.example/app';
    expect(codeHosts.locate(repository)).toEqual({
      codeHost: 'second',
      codeHostRepo: 'first.example/app',
    });
    expect(
      new CodeHostsService([second, first], new RepositoryUrlUtils()).locate(repository),
    ).toEqual({
      codeHost: 'second',
      codeHostRepo: 'first.example/app',
    });
  });

  test.each([
    ['a remote of a host no code host knows', 'git@elsewhere.example:acme/app.git'],
    ['a host that ends as the first’s', 'git@notfirst.example:acme/app.git'],
    ['a path that is not the code host’s shape', 'git@first.example:acme/app/more.git'],
    ['a folder used as a remote', '/Users/dev/app'],
    ['no remote', null],
  ])('Given %s, when it is located, then it is on no code host', (_case, remoteUrl) => {
    expect(codeHosts.locate(remoteUrl)).toEqual({ codeHost: null, codeHostRepo: null });
  });

  test('Given a pull request on the second code host, when its page is asked, then the second builds it, not the first', () => {
    expect(codeHosts.pullRequestUrlOf({ codeHost: 'second', repo: 'second/app', id: 7 })).toBe(
      'https://second/second/app/pr/7',
    );
  });

  test.each([
    ['no code host', { codeHost: null, repo: 'first/app', id: 7 }],
    ['a code host no plug-in brings', { codeHost: 'elsewhere', repo: 'first/app', id: 7 }],
    ['no repository', { codeHost: 'first', repo: null, id: 7 }],
    ['no pull request', { codeHost: 'first', repo: 'first/app', id: null }],
  ])('Given %s, when the page of its pull request is asked, then there is none', (_case, facts) => {
    expect(codeHosts.pullRequestUrlOf(facts)).toBeNull();
  });

  test('Given a project on the second code host, when the URL the Runner clones it from is asked, then the second gives it; with no repository or no code host, there is none (D83)', () => {
    expect(codeHosts.sshCloneUrlOf({ codeHost: 'second', codeHostRepo: 'acme/app' })).toBe(
      'git@second:acme/app.git',
    );
    expect(codeHosts.sshCloneUrlOf({ codeHost: 'second', codeHostRepo: null })).toBeNull();
    expect(codeHosts.sshCloneUrlOf({ codeHost: null, codeHostRepo: null })).toBeNull();
  });

  test("Given a project on the first code host, when the page that opens a pull request and the host's name are asked, then the first gives them; on no code host, there is none", () => {
    expect(
      codeHosts.pullRequestCreateUrlOf({ codeHost: 'first', codeHostRepo: 'acme/app' }, 'fix/x'),
    ).toBe('https://first/acme/app/new?source=fix/x');
    expect(
      codeHosts.pullRequestCreateUrlOf({ codeHost: null, codeHostRepo: null }, 'fix/x'),
    ).toBeNull();
    expect(codeHosts.nameOf('first')).toBe('The first host');
    expect(codeHosts.nameOf(null)).toBe('');
  });

  test.each([
    ['the first, whose CI is its own', 'first', ['first-ci.yml']],
    ['the second, with no CI of its own', 'second', []],
    ['no code host', null, []],
  ])(
    'Given a project on %s, when the files of its code host’s CI are asked, then they are its alone',
    (_case, codeHost, files) => {
      expect(codeHosts.ciConfigFilesOf(codeHost)).toEqual(files);
    },
  );
});
