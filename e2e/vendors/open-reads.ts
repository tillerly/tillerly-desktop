import { createHash } from 'node:crypto';
import type { FakeOpenRead } from './vendors.interface';

// How long a credential's print is: enough to tell two members' apart, nothing to sign in with.
const PRINT_LENGTH = 12;

// The reads of the open pull requests the fake code hosts answered, in their order: what a spec reads
// to prove that the pull request watch reads each owner's once a tick (D192). A read of a branch's
// pull requests, or of one by its number, is none of them. A read keeps a print of its credential,
// never the credential: no secret leaves its use, a fake's included.
export class OpenReads {
  private reads: FakeOpenRead[] = [];

  reset(): void {
    this.reads = [];
  }

  record(codeHost: string, repos: readonly string[], authorization: string | undefined): void {
    this.reads = this.reads.concat({
      codeHost,
      repos: Array.from(repos),
      credential: createHash('sha256')
        .update(authorization ?? '')
        .digest('hex')
        .slice(0, PRINT_LENGTH),
      at: Date.now(),
    });
  }

  list(): FakeOpenRead[] {
    return this.reads;
  }
}
