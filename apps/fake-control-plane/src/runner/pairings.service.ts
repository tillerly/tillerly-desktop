import { randomInt } from 'node:crypto';
import {
  PAIRING_CODE_ALPHABET,
  PAIRING_CODE_GROUP,
  PAIRING_CODE_IGNORED,
  PAIRING_CODE_LENGTH,
  PAIRING_CODE_LOOKALIKES,
  PAIRING_CODE_PARAM,
  PAIRING_CODE_REFUSED,
  PAIRING_CODE_SEPARATOR,
  RUNNER_CONNECTING_MS,
  RUNNER_SETTINGS_PATH,
} from '@tillerly/contracts/runners/runners.constants';
import type {
  MyRunnerView,
  PairingRequestView,
  RunnerPresence,
} from '@tillerly/contracts/runners/runners.types';
import type {
  PairingClaimAnswer,
  PairingRequestAnswer,
} from '@tillerly/runner/protocol/runners/runners.types';
import type { TokensUtils } from '../common/utils/tokens.utils';
import { STATUS } from '../http/http.constants';
import { FakeRefusal } from '../http/http.errors';
import { FAKE_DASHBOARD_URL } from '../people/people.constants';
import type { RunsService } from '../runs/runs.service';
import type { AcmeWorld } from '../world/acme-world';
import type { PairedRunnersStore } from './paired-runners.store';
import { PRESENCES, RUNNER_CODES, RUNNER_MESSAGES } from './runner.constants';
import type { FakePairing, PairingApproval, PairedRunner } from './runner.interface';
import type { RunnerStreamsService } from './runner-streams.service';

// A person's pairing (D75): the Runner asks with its machine's name and prints a
// code; the person approves it (the dashboard's Settings › Runner, or Tillerly Desktop by itself);
// the Runner claims its token once. One Runner per person: while another machine of theirs is
// paired, an approval is refused 409 RUNNER_ON_ANOTHER_MACHINE unless it says `replace`, which
// revokes the first, its stream closed.
export class PairingsService {
  constructor(
    private readonly world: AcmeWorld,
    private readonly store: PairedRunnersStore,
    private readonly streams: RunnerStreamsService,
    private readonly runs: RunsService,
    private readonly tokens: TokensUtils,
  ) {}

  // POST /api/runner/pairings.
  request(name: string): PairingRequestAnswer {
    const code = Array.from(
      { length: PAIRING_CODE_LENGTH },
      () => PAIRING_CODE_ALPHABET[randomInt(PAIRING_CODE_ALPHABET.length)],
    ).join('');
    const pairing: FakePairing = {
      code,
      secret: this.tokens.issue(),
      name,
      askedAt: this.world.now(),
      approvedBy: null,
      token: null,
    };
    this.store.addPairing(pairing);
    const shown = `${code.slice(0, PAIRING_CODE_GROUP)}${PAIRING_CODE_SEPARATOR}${code.slice(PAIRING_CODE_GROUP)}`;
    const approveUrl = new URL(RUNNER_SETTINGS_PATH, FAKE_DASHBOARD_URL);
    approveUrl.searchParams.set(PAIRING_CODE_PARAM, shown);
    return { code: shown, secret: pairing.secret, approveUrl: approveUrl.toString() };
  }

  // POST /api/runner/pairings/claim: not yet, or its token and whose Runner it now is.
  claim(secret: string): PairingClaimAnswer {
    const pairing = this.store.pairingBySecret(secret);
    if (pairing === undefined) {
      throw new FakeRefusal(
        STATUS.unauthenticated,
        RUNNER_CODES.pairingExpired,
        RUNNER_MESSAGES.pairingExpired,
      );
    }
    if (pairing.approvedBy === null || pairing.token === null) return { status: 'pending' };
    this.store.forgetPairing(secret);
    // Its person named twice, as the API names them (D137): `personName`, and `memberName` for a
    // Runner of an earlier version.
    const name = this.world.nameOf(pairing.approvedBy);
    return { status: 'paired', token: pairing.token, memberName: name, personName: name };
  }

  // GET /api/runners/pairings/:code: which Runner asks with a code.
  pairingOf(code: string): PairingRequestView {
    const pairing = this.openPairingOf(code);
    return { name: pairing.name, askedAt: pairing.askedAt };
  }

  // PUT /api/runners/mine: the person pairs the Runner that printed the code.
  approve(approval: PairingApproval): MyRunnerView {
    const pairing = this.openPairingOf(approval.code);
    this.assertNoOtherMachine(approval);
    const runner: PairedRunner = {
      token: this.tokens.issue(),
      userId: approval.userId,
      name: pairing.name,
      pairedAt: this.world.now(),
      lastSeenAt: null,
      version: null,
    };
    this.streams.end(approval.userId);
    this.store.pair(runner);
    this.store.approve(pairing.code, approval.userId, runner.token);
    return this.mineOf(approval.userId, approval.controlPlaneUrl);
  }

  // DELETE /api/runners/mine: the person's Runner revoked, its stream closed.
  revoke(userId: string): void {
    if (this.store.ofUser(userId) === undefined) {
      throw new FakeRefusal(STATUS.notFound, RUNNER_CODES.noRunner, RUNNER_MESSAGES.noRunner);
    }
    this.store.revokeOf(userId);
    this.streams.end(userId);
  }

  // GET /api/runners/mine: the person's Runner, if one is paired, and the control plane's URL its
  // command names (--url).
  mineOf(userId: string, controlPlaneUrl: string): MyRunnerView {
    const runner = this.store.ofUser(userId);
    return {
      runner:
        runner === undefined
          ? null
          : {
              name: runner.name,
              online: this.streams.isOpen(userId),
              state: this.presenceOf(runner, this.streams.isOpen(userId)),
              lastSeenAt: runner.lastSeenAt,
              pairedAt: runner.pairedAt,
              runningSessions: this.runningOf(userId),
              version: runner.version,
              outdated: false,
            },
      controlPlaneUrl,
    };
  }

  // Another machine of the person's is paired and the approval does not replace it.
  private assertNoOtherMachine(approval: PairingApproval): void {
    const other = this.store.ofUser(approval.userId);
    if (other === undefined || approval.replace) return;
    const runningSessions = this.runningOf(approval.userId);
    throw new FakeRefusal(
      STATUS.conflict,
      RUNNER_CODES.onAnotherMachine,
      RUNNER_MESSAGES.onAnotherMachine(other.name, runningSessions),
      null,
      [
        { name: 'machine', value: other.name },
        { name: 'lastSeenAt', value: other.lastSeenAt },
        { name: 'runningSessions', value: runningSessions },
      ],
    );
  }

  // The Runner's state as the API derives it: online; connecting while never seen and within
  // RUNNER_CONNECTING_MS of its pairing; else offline.
  private presenceOf(runner: PairedRunner, online: boolean): RunnerPresence {
    const connecting =
      runner.lastSeenAt === null &&
      Date.parse(this.world.now()) - Date.parse(runner.pairedAt) < RUNNER_CONNECTING_MS;
    return PRESENCES[`${online}:${connecting}`];
  }

  private runningOf(userId: string): number {
    return this.world
      .tenantsOf(userId)
      .flatMap((tenant) => this.runs.all(tenant.id))
      .filter((run) => run.ownerUserId === userId && run.detail.status === 'running').length;
  }

  // The open pairing a code as typed finds, its separator, spaces, case and lookalikes read as the
  // API reads them; else PAIRING_CODE_REFUSED, whatever the reason.
  private openPairingOf(typed: string): FakePairing {
    const code = Array.from(typed.replace(PAIRING_CODE_IGNORED, '').toUpperCase())
      .map((character) => PAIRING_CODE_LOOKALIKES[character] ?? character)
      .join('');
    const pairing = this.store.pairingByCode(code);
    if (pairing === undefined) {
      throw new FakeRefusal(STATUS.notFound, PAIRING_CODE_REFUSED, RUNNER_MESSAGES.codeRefused);
    }
    return pairing;
  }
}
