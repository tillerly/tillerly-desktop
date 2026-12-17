import { REMOTE_URL_MAX_CHARS } from '@tillerly/runner/protocol/projects/projects.constants';
import { describe, expect, test } from 'vitest';
import { RepositoryUrlUtils } from '../../src/common/utils/repository-url.utils';
import { BITBUCKET_REMOTE } from '../../src/providers/atlassian/code-host/bitbucket.constants';
import { GITHUB_REMOTE } from '../../src/providers/github/github.constants';
import { GITLAB_REMOTE } from '../../src/providers/gitlab/gitlab.constants';

// A git remote read once, in the core (D164): its host and its path, a code host's
// repository by the host it declares and its path's shape, and two remotes compared.
const urls = new RepositoryUrlUtils();

// Far over what a remote's reading takes, far under the seconds a run of slashes read again from each
// of its slashes took.
const READ_AT_ONCE_MS = 500;

describe('RepositoryUrlUtils.partsOf: a remote’s host and path', () => {
  test.each([
    ['git@github.com:Acme/Shop.git', 'github.com', 'Acme/Shop'],
    ['https://dev@GitHub.com/Acme/Shop', 'github.com', 'Acme/Shop'],
    ['ssh://git@bitbucket.org/acme/shop.git/', 'bitbucket.org', 'acme/shop'],
    ['https://gitlab.com:443/acme/platform/shop.git', 'gitlab.com', 'acme/platform/shop'],
    ['  git@gitlab.com:acme/shop.git  ', 'gitlab.com', 'acme/shop'],
    ['github.com:acme/shop.git', 'github.com', 'acme/shop'],
    ['git@ssh.github.com:acme/shop.git', 'github.com', 'acme/shop'],
    ['ssh://git@altssh.bitbucket.org:443/acme/shop.git', 'bitbucket.org', 'acme/shop'],
    ['ssh://git@altssh.gitlab.com:443/acme/platform/shop.git', 'gitlab.com', 'acme/platform/shop'],
    ['git@ssh.example:acme/shop.git', 'ssh.example', 'acme/shop'],
  ])(
    'Given the remote %s, when it is read, then its host is %s — lowercased, an SSH endpoint read as its host — and its path %s, its case kept',
    (remote, host, path) => {
      expect(urls.partsOf(remote)).toEqual({ host, path });
    },
  );

  test.each(['/Users/dev/repos/shop', '../shop', ''])(
    'Given %j, a folder used as a remote, when it is read, then it names no host',
    (remote) => {
      expect(urls.partsOf(remote)).toBeNull();
    },
  );

  test('Given a host followed by slashes alone, when it is read, then it names no repository', () => {
    expect(urls.partsOf('git@github.com://')).toBeNull();
  });

  test.each([
    ['a URL', 'https://github.com/'],
    ['the SSH form', 'git@github.com:'],
  ])(
    'Given %s as long as a Runner may list one, all slashes but its last letters, when it is read, then it is read at once: a clone’s remote never holds the service',
    (_form, host) => {
      const remote = `${host}${'/'.repeat(REMOTE_URL_MAX_CHARS - host.length - 2)} x`;
      const startedAt = performance.now();

      expect(urls.pathOn(remote, GITHUB_REMOTE)).toBeNull();
      expect(performance.now() - startedAt).toBeLessThan(READ_AT_ONCE_MS);
    },
  );
});

describe('RepositoryUrlUtils.pathOn: a code host’s repository by the host it declares', () => {
  test.each([
    ['git@github.com:acme/shop.git', GITHUB_REMOTE, 'acme/shop'],
    ['git@ssh.github.com:acme/shop.git', GITHUB_REMOTE, 'acme/shop'],
    ['https://someone@bitbucket.org/acme/my-service.git', BITBUCKET_REMOTE, 'acme/my-service'],
    ['ssh://git@altssh.bitbucket.org:443/acme/my-service', BITBUCKET_REMOTE, 'acme/my-service'],
    [
      'git@gitlab.com:acme/platform/payments/shop.git',
      GITLAB_REMOTE,
      'acme/platform/payments/shop',
    ],
    ['https://gitlab.com/acme/github.com/x/shop.git', GITLAB_REMOTE, 'acme/github.com/x/shop'],
  ])('Given the remote %s, when its repository is asked, then it is %s', (remote, shape, path) => {
    expect(urls.pathOn(remote, shape)).toBe(path);
  });

  test.each([
    [
      'a group named github.com on gitlab.com',
      'https://gitlab.com/acme/github.com/x/shop.git',
      GITHUB_REMOTE,
    ],
    [
      'a group named bitbucket.org on gitlab.com',
      'git@gitlab.com:acme/bitbucket.org/x/shop.git',
      BITBUCKET_REMOTE,
    ],
    [
      'a host whose name ends as bitbucket.org',
      'https://notbitbucket.org/acme/shop.git',
      BITBUCKET_REMOTE,
    ],
    [
      'a host whose name begins as gitlab.com',
      'https://gitlab.com.evil.example/acme/shop.git',
      GITLAB_REMOTE,
    ],
    ['a subdomain no endpoint of github.com', 'git@ssh.notgithub.com:acme/shop.git', GITHUB_REMOTE],
    ['another code host', 'git@bitbucket.org:acme/shop.git', GITHUB_REMOTE],
    ['a path of three segments on github.com', 'https://github.com/acme/shop/tree', GITHUB_REMOTE],
    ['a group alone on gitlab.com', 'https://gitlab.com/acme', GITLAB_REMOTE],
  ])('Given %s, when its repository is asked, then there is none', (_case, remote, shape) => {
    expect(urls.pathOn(remote, shape)).toBeNull();
  });
});

describe('RepositoryUrlUtils.same', () => {
  test.each([
    ['git@bitbucket.org:acme/checkout.git', 'https://someone@bitbucket.org/acme/checkout.git'],
    ['ssh://git@bitbucket.org/acme/checkout', 'git@bitbucket.org:acme/checkout.git'],
    ['https://github.com/Acme/App/', 'git@github.com:acme/app.git'],
    ['ssh://git@git.example.com:7999/team/app.git', 'https://git.example.com/team/app'],
    ['git@ssh.github.com:acme/app.git', 'https://github.com/acme/app'],
  ])(
    'Given a worktree’s clone on %s and its project’s remote %s, when compared, then they are one repository, on whichever endpoint the clone was made',
    (clone, project) => {
      expect(urls.same(clone, project)).toBe(true);
    },
  );

  test('Given the SSH and the HTTPS remote of one repository, when they are compared, then they are the same', () => {
    expect(
      urls.same('git@bitbucket.org:acme/payments.git', 'https://bitbucket.org/acme/payments'),
    ).toBe(true);
  });

  test('Given a remote with a user and one with an ssh scheme, when they are compared, then they are the same, the path compared ignoring its case', () => {
    expect(
      urls.same(
        'https://dev@bitbucket.org/Acme/payments.git',
        'ssh://git@bitbucket.org/acme/payments.git',
      ),
    ).toBe(true);
  });

  test('Given two repositories of one workspace, when they are compared, then they differ', () => {
    expect(
      urls.same('git@bitbucket.org:acme/payments.git', 'git@bitbucket.org:acme/payouts.git'),
    ).toBe(false);
  });

  test('Given an SSH remote with a port, when it is compared, then the port is not read as the owner', () => {
    expect(urls.same('ssh://git@host:7999/team/repo.git', 'ssh://git@host:7999/team/repo')).toBe(
      true,
    );
    expect(urls.same('ssh://git@host:7999/team/repo.git', 'git@host:7999/repo.git')).toBe(false);
  });

  test('Given a remote on the SSH endpoint of its host, as a CI pipeline declares it, when it is compared with the remote on the host itself, then they are the same', () => {
    expect(
      urls.same('git@ssh.bitbucket.org:acme/payments.git', 'git@bitbucket.org:acme/payments.git'),
    ).toBe(true);
    expect(
      urls.same('git@ssh.bitbucket.org:acme/payments.git', 'https://bitbucket.org/acme/payments'),
    ).toBe(true);
  });

  test('Given a remote on the alternative SSH endpoint of its host, with its port, when it is compared with the HTTPS remote, then they are the same', () => {
    expect(
      urls.same(
        'ssh://git@altssh.bitbucket.org:443/acme/payments.git',
        'https://bitbucket.org/acme/payments.git',
      ),
    ).toBe(true);
    expect(
      urls.same('ssh://git@ssh.github.com:443/acme/payments.git', 'git@github.com:acme/payments'),
    ).toBe(true);
  });

  test('Given one repository name on two hosts, when they are compared, then they differ', () => {
    expect(
      urls.same('git@ssh.bitbucket.org:acme/payments.git', 'git@github.com:acme/payments.git'),
    ).toBe(false);
  });

  test('Given a host whose name begins with ssh and has no other label before its domain, when it is compared, then the label is kept', () => {
    expect(urls.same('git@ssh.example:acme/payments.git', 'git@example:acme/payments.git')).toBe(
      false,
    );
  });

  test('Given two folders used as remotes, when they are compared, then they are compared as written', () => {
    expect(urls.same('/Users/dev/shop', ' /Users/dev/shop ')).toBe(true);
    expect(urls.same('/Users/dev/shop', '/Users/dev/payments')).toBe(false);
  });
});
