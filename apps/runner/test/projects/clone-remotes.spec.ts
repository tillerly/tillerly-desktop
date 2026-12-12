import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CloneRemotesUtils } from '../../src/projects/utils/clone-remotes.utils';
import { GitRemoteUtils } from '../../src/projects/utils/git-remote.utils';
import { gitUtils } from '../common/runner-utils';

// `CloneRemotesUtils.hostsOf`, the hosts of the clones a session works from (D176), read off real
// clones: each host of every form of remote said once, in lower case, without its user, its
// password nor its port; a clone whose remote is a folder, and a folder that is no clone, have
// none.
const remotes = new CloneRemotesUtils(gitUtils(), new GitRemoteUtils());
let base: string;

beforeEach(async () => {
  base = await mkdtemp(join(tmpdir(), 'clone-remotes-'));
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(base, { recursive: true, force: true });
});

// A clone with these remotes, as git keeps them.
const cloneWith = (name: string, urls: Record<string, string>): string => {
  const clone = join(base, name);
  execFileSync('git', ['init', '--quiet', clone]);
  Object.entries(urls).forEach(([remote, url]) => {
    execFileSync('git', ['-C', clone, 'remote', 'add', remote, url]);
  });
  return clone;
};

describe('CloneRemotesUtils.hostsOf: the hosts of the clones a session works from (D176)', () => {
  test('Given clones of every form of remote, then each host is said once, in lower case, without its user, its password nor its port', async () => {
    const checkout = cloneWith('checkout', {
      origin: 'git@Git.Acme.example:payments/checkout.git',
      mirror: 'https://deploy:secret@gitlab.acme.example:8443/payments/checkout',
    });
    const cart = cloneWith('cart', { origin: 'ssh://git@git.acme.example/payments/cart.git' });

    // In git's order of the remotes' names; each once.
    expect((await remotes.hostsOf([checkout, cart])).sort()).toStrictEqual([
      'git.acme.example',
      'gitlab.acme.example',
    ]);
  });

  test("Given the person's git configuration rewriting a clone's host (insteadOf), then the host is the one git connects to — never the one the clone configures, which its repository is found by", async () => {
    const home = join(base, 'home');
    await mkdir(home);
    await writeFile(
      join(home, '.gitconfig'),
      '[url "git@ssh.git.acme.example:"]\n\tinsteadOf = git@git.acme.example:\n',
    );
    vi.stubEnv('HOME', home);
    const checkout = cloneWith('checkout', {
      origin: 'git@git.acme.example:payments/checkout.git',
    });

    expect(await remotes.hostsOf([checkout])).toStrictEqual(['ssh.git.acme.example']);
  });

  test('Given a clone whose remote is a folder, and a folder that is no clone, then neither has a host', async () => {
    const local = cloneWith('local', { origin: join(base, 'elsewhere') });

    expect(await remotes.hostsOf([local, join(base, 'not-a-clone')])).toStrictEqual([]);
  });
});
