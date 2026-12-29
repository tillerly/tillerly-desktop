import { describe, expect, test } from 'vitest';
import { Checkout } from '../../src/projects/checkout.port';
import type { CloneCheckout } from '../../src/projects/clone-checkout/clone-checkout.adapter';
import type { FolderCheckout } from '../../src/projects/folder-checkout/folder-checkout.adapter';
import type { WorkingArea } from '../../src/projects/projects.interface';
import type { CheckoutRequest } from '../../src/protocol/projects/projects.types';
import { SourceCheckout } from '../../src/projects/source-checkout/source-checkout.adapter';

// SourceCheckout, driven with two checkouts that record what they are asked: by where the member's
// projects come from (D48, D83), only their folder's checkout or only the Runner's clones finds the
// session's area, and both are told it ended.

// A checkout that says it was asked, and what it let go of.
class Told extends Checkout {
  readonly resolved: CheckoutRequest[] = [];
  readonly released: WorkingArea[] = [];

  constructor(private readonly cwd: string) {
    super();
  }

  resolve(request: CheckoutRequest): Promise<WorkingArea> {
    this.resolved.push(request);
    return Promise.resolve({
      cwd: this.cwd,
      addDirs: [],
      ensureDirs: [],
      writable: [],
      repoPath: this.cwd,
      paths: {},
      clones: [this.cwd],
      localSecrets: [],
      notices: [],
      tickets: [],
      otherSlotsTickets: [],
    });
  }

  release(area: WorkingArea): void {
    this.released.push(area);
  }
}

const triage = (source: CheckoutRequest['source']): CheckoutRequest => ({
  source,
  kind: 'repository',
  project: {
    id: 'project-1',
    name: 'checkout',
    remoteUrl: 'git@bitbucket.org:acme/checkout.git',
    cloneUrl: 'git@bitbucket.org:acme/checkout.git',
    baseBranch: 'develop',
    sshKeyPath: null,
  },
});

describe('SourceCheckout: the Runner’s checkout, by where its member’s projects come from (D48, D83)', () => {
  test.each([
    ['their folder', 'folder', '/repos/checkout'],
    ['their code host', 'code_host', '/data-clones/bitbucket.org/acme/checkout'],
  ] as const)(
    'Given a member whose projects come from %s, when a session is checked out, then that checkout alone finds it, and both are told it ended',
    async (_, source, cwd) => {
      const folder = new Told('/repos/checkout');
      const clones = new Told('/data-clones/bitbucket.org/acme/checkout');
      const checkout = new SourceCheckout(
        folder as unknown as FolderCheckout,
        clones as unknown as CloneCheckout,
      );

      const area = await checkout.resolve(triage(source), new AbortController().signal);
      checkout.release(area);

      expect(area.cwd).toBe(cwd);
      expect([...folder.resolved, ...clones.resolved]).toEqual([triage(source)]);
      expect([folder.released, clones.released]).toEqual([[area], [area]]);
    },
  );
});
