import { describe, expect, test } from 'vitest';
import { GitRemoteUtils } from '../../src/projects/utils/git-remote.utils';

// `GitRemoteUtils`: two remotes of one repository in any form — SSH, `ssh://`, HTTPS with a user or
// a port, with or without `.git`, on a host's SSH endpoint — are the same, another repository, host
// or a null clone are not; a folder used as a remote matches itself only; a remote on an SSH
// endpoint keeps it in its host and its identity.
const remotes = new GitRemoteUtils();

describe('GitRemoteUtils.sameRemote', () => {
  test.each([
    ['git@bitbucket.org:acme/checkout.git', 'https://someone@bitbucket.org/acme/checkout.git'],
    ['ssh://git@bitbucket.org/acme/checkout', 'git@bitbucket.org:acme/checkout.git'],
    ['https://github.com/Acme/App/', 'git@github.com:acme/app.git'],
    ['ssh://git@git.example.com:7999/team/app.git', 'https://git.example.com/team/app'],
    ['ssh://git@ssh.github.com:443/acme/app.git', 'git@github.com:acme/app.git'],
    ['git@altssh.bitbucket.org:acme/checkout.git', 'https://bitbucket.org/acme/checkout'],
    ['git@ssh.git.example.co.uk:team/app.git', 'https://git.example.co.uk/team/app'],
  ])('Given %s and %s, when compared, then they are one repository', (clone, project) => {
    expect(remotes.sameRemote(clone, project)).toBe(true);
  });

  test.each([
    ['git@bitbucket.org:acme/checkout.git', 'git@bitbucket.org:acme/checkout-v2.git'],
    ['git@bitbucket.org:acme/checkout.git', 'git@github.com:acme/checkout.git'],
    [null, 'git@bitbucket.org:acme/checkout.git'],
    ['git@ssh.example:acme/app.v2.git', 'git@example:acme/app.v2.git'],
    ['git@ssh.github.com:acme/app.git', 'git@gitlab.com:acme/app.git'],
  ])('Given %s and %s, when compared, then they are not', (clone, project) => {
    expect(remotes.sameRemote(clone, project)).toBe(false);
  });

  test('Given a folder used as a remote, when compared, then it matches itself only', () => {
    expect(remotes.sameRemote('/srv/git/app.git', '/srv/git/app.git')).toBe(true);
    expect(remotes.sameRemote('/srv/git/app.git', '/srv/git/other.git')).toBe(false);
  });
});

describe('GitRemoteUtils.hostOf and identityOf', () => {
  test('Given a remote on an SSH endpoint, when read, then its host and its folder keep the endpoint', () => {
    expect(remotes.hostOf('ssh://git@ssh.github.com:443/acme/app.git')).toBe('ssh.github.com');
    expect(remotes.identityOf('git@ssh.github.com:acme/app.git')).toBe('ssh.github.com/acme/app');
  });
});
