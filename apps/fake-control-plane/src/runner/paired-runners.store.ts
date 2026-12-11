import type { FakePairing, PairedRunner } from './runner.interface';

// The pairings asked and the Runners paired, in memory: one Runner per person at most, by the
// token it calls with; the tokens of the Runners revoked or replaced, which are refused RUNNER_REVOKED.
// A reset forgets them all, and a Runner then asks to be paired again.
export class PairedRunnersStore {
  private pairings: FakePairing[] = [];
  private runners: PairedRunner[] = [];
  private revoked = new Set<string>();

  addPairing(pairing: FakePairing): void {
    this.pairings = this.pairings.concat(pairing);
  }

  pairingByCode(code: string): FakePairing | undefined {
    return this.pairings.find((pairing) => pairing.code === code && pairing.approvedBy === null);
  }

  pairingBySecret(secret: string): FakePairing | undefined {
    return this.pairings.find((pairing) => pairing.secret === secret);
  }

  // A pairing approved: whose it now is, and the token its Runner claims once.
  approve(code: string, userId: string, token: string): void {
    this.pairings = this.pairings.map((pairing) =>
      pairing.code === code
        ? {
            code: pairing.code,
            secret: pairing.secret,
            name: pairing.name,
            askedAt: pairing.askedAt,
            approvedBy: userId,
            token,
          }
        : pairing,
    );
  }

  // A pairing claimed: it is gone, its token given once.
  forgetPairing(secret: string): void {
    this.pairings = this.pairings.filter((pairing) => pairing.secret !== secret);
  }

  byToken(token: string): PairedRunner | undefined {
    return this.runners.find((runner) => runner.token === token);
  }

  isRevoked(token: string): boolean {
    return this.revoked.has(token);
  }

  ofUser(userId: string): PairedRunner | undefined {
    return this.runners.find((runner) => runner.userId === userId);
  }

  // A Runner paired for a person: their Runner before, if any, is revoked (replace).
  pair(runner: PairedRunner): void {
    this.revokeOf(runner.userId);
    this.runners = this.runners.concat(runner);
  }

  revokeOf(userId: string): void {
    const before = this.ofUser(userId);
    if (before !== undefined) this.revoked.add(before.token);
    this.runners = this.runners.filter((kept) => kept.userId !== userId);
  }

  // Its hello: when it was last seen, and the version of its package.
  seen(token: string, at: string, version: string | null): void {
    this.runners = this.runners.map((runner) =>
      runner.token === token
        ? {
            token: runner.token,
            userId: runner.userId,
            name: runner.name,
            pairedAt: runner.pairedAt,
            lastSeenAt: at,
            version: version ?? runner.version,
          }
        : runner,
    );
  }

  reset(): void {
    this.pairings = [];
    this.runners = [];
    this.revoked = new Set();
  }
}
