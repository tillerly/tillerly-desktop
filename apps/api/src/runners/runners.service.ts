import { Inject, Injectable } from '@nestjs/common';
import { filter, map, merge, Subject, type Observable } from 'rxjs';
import { assertAffected, assertFound, assertNoRefusal } from '../common/assert';
import type { DomainError } from '../common/domain-error';
import { APP_CONFIG } from '../config/app-config';
import type { AppConfig } from '../config/config.interface';
import { MembersService } from '../members/members.service';
import { Transactions } from '../prisma/transactions';
import type { OwnerRef, SignedInUser, TenantRef } from '../tenancy/tenancy.interface';
import { SettingsService } from '../settings/settings.service';
import { UsersService } from '../users/users.service';
import { RunnerMapper } from './runner.mapper';
import { RunnerOwnersService } from './runner-owners.service';
import { RunnerPresenceService } from './runner-presence.service';
import { RunnerRepository } from './runner.repository';
import { PAIRING_CODE_PARAM, RUNNER_SETTINGS_PATH } from './runners.constants';
import {
  NoRunnerPaired,
  PairingCodeRefused,
  PairingExpired,
  RunnerNotPaired,
  RunnerOnAnotherMachine,
  RunnerRevoked,
} from './runners.errors';
import { RunnerProtocolUtils } from './utils/runner-protocol.utils';
import type {
  OpenPairing,
  PairedRunnerRef,
  PairingClaim,
  RunnerRevocation,
  RunnerVersions,
  RunnerWait,
  StartWait,
} from './runners.interface';
import type {
  ClaimPairingBody,
  PairingClaimAnswer,
  PairingRequestAnswer,
  RequestPairingBody,
} from '@tillerly/runner/protocol/runners/runners.types';
import type {
  ApprovalOutcome,
  PairingCodeParams,
  PairingState,
  PairRunnerBody,
  RunnersByMember,
  MyRunnerView,
  PairingRequestView,
} from './runners.types';
import { RunnerSecretsUtils } from './utils/runner-secrets.utils';
import { RunnerWaitUtils } from './utils/runner-wait.utils';
import { PAIRING_IDLE_MS } from '@tillerly/runner/protocol/runners/runners.constants';

// A person's Runner (D54, D75, D175): its pairing — the Runner asks, printing a code, and its
// person approves the code on the dashboard or from Tillerly Desktop —, the token it then claims, its
// revocation, and why a member's sessions wait for it. One Runner per person, serving every tenant of
// theirs: a second machine's approval is refused RUNNER_ON_ANOTHER_MACHINE unless it asks to replace
// the first. A new pairing or a revocation is announced (revocations), by person: the API's side
// of the link closes that person's stream and ends the runs it held.
@Injectable()
export class RunnersService {
  // Each write that may revoke the person's Runner, with how many it revoked: a first pairing revokes
  // none, and is no revocation.
  private readonly revoked = new Subject<RunnerRevocation>();
  private readonly pauses = new Subject<string>();
  readonly revocations: Observable<string> = this.revoked.pipe(
    filter(({ count }) => count > 0),
    map(({ userId }) => userId),
  );
  // Every pairing, every revocation and every pause or its end, by person: why their sessions wait
  // changed (D150, D204).
  readonly changes: Observable<string> = merge(
    this.revoked.pipe(map(({ userId }) => userId)),
    this.pauses,
  );

  constructor(
    private readonly runners: RunnerRepository,
    private readonly mapper: RunnerMapper,
    private readonly presence: RunnerPresenceService,
    private readonly owners: RunnerOwnersService,
    private readonly secrets: RunnerSecretsUtils,
    private readonly waits: RunnerWaitUtils,
    private readonly protocol: RunnerProtocolUtils,
    private readonly members: MembersService,
    private readonly users: UsersService,
    private readonly settings: SettingsService,
    private readonly transactions: Transactions,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  // What a Runner asking about its pairing is answered, by where the pairing is.
  private readonly claims: Record<
    PairingState,
    (claim: PairingClaim) => Promise<PairingClaimAnswer>
  > = {
    pending: () => Promise.resolve({ status: 'pending' }),
    approved: (claim) => this.issueToken(claim),
  };

  // Joins the open transaction: the person's Runner revoked when the approval replaces it, none
  // revoked else — the index then refuses the approval while one is paired.
  private readonly replacements: Record<
    `${boolean}`,
    (userId: string, at: Date) => Promise<number>
  > = {
    true: (userId, at) => this.runners.revokePaired(userId, at),
    false: () => Promise.resolve(0),
  };

  // What an approval came to, refused as the person must hear it: another machine of theirs paired is
  // named, with when it was last seen and its sessions running.
  private readonly approvals: Record<
    ApprovalOutcome,
    (userId: string) => Promise<DomainError | null>
  > = {
    approved: () => Promise.resolve(null),
    another_paired: (userId) => this.anotherMachineOf(userId),
  };

  // Settings › This machine, the same in every tenant of the person.
  async mine({ userId }: SignedInUser): Promise<MyRunnerView> {
    const [runner, running, paused] = await Promise.all([
      this.runners.findPaired(userId),
      this.runners.countRunning(userId),
      this.settings.isPaused(userId),
    ]);
    const connected = this.presence.isConnected(userId);
    return {
      runner:
        runner &&
        this.mapper.toView(runner, {
          online: connected,
          state: this.waits.presenceOf(this.waits.stateOf({ runner, connected, now: new Date() })),
          runningSessions: running,
          outdated: this.protocol.isOutdated(runner),
        }),
      paused,
      controlPlaneUrl: this.config.controlPlaneUrl,
    };
  }

  // The Runners of the tenant's members' people, each said connected or not (Settings › Teams).
  async ofMembers(tenant: TenantRef): Promise<RunnersByMember> {
    const runners = await this.runners.pairedOfMembers(tenant);
    return new Map(
      runners.map(({ memberId, runner }) => [
        memberId,
        this.mapper.toMemberView(runner, this.presence.isConnected(runner.userId)),
      ]),
    );
  }

  // A Runner's hello (D117, D137): its versions and its capabilities written, whatever comes of
  // it, then a channel older than the API accepts refused RUNNER_TOO_OLD — before anything of the hello
  // is taken.
  async greet(runner: PairedRunnerRef, versions: RunnerVersions): Promise<void> {
    await this.runners.recordVersions(runner.runnerId, versions);
    assertNoRefusal(this.protocol.refusalOf(versions.protocolVersion));
  }

  // GET /api/runners/pairings/:code: which Runner asks with this code, before the person pairs it
  // (D77). A code no Runner asks with now is refused as Pair with this code refuses it.
  async pairingOf({ code }: PairingCodeParams): Promise<PairingRequestView> {
    return this.mapper.toPairingRequestView(await this.openPairingOf(code, new Date()));
  }

  // POST /api/runner/pairings: a Runner asks to be paired. It prints the code and the dashboard's
  // link, and keeps the secret to ask with; the pairing stays valid while it asks.
  async requestPairing({ name }: RequestPairingBody): Promise<PairingRequestAnswer> {
    const { code, characters } = this.secrets.newCode();
    const secret = this.secrets.newSecret();
    const at = new Date();
    await this.runners.requestPairing({
      name,
      codeHash: this.secrets.hashOf(characters, this.config.tokenKey),
      secretHash: this.secrets.hashOf(secret, this.config.tokenKey),
      at,
      expiresAt: this.renewedFrom(at),
    });
    const approveUrl = new URL(RUNNER_SETTINGS_PATH, this.config.dashboardUrl);
    approveUrl.searchParams.set(PAIRING_CODE_PARAM, code);
    return { code, secret, approveUrl: approveUrl.toString() };
  }

  // PUT /api/runners/mine: the person pairs the Runner that printed this code, and it becomes theirs.
  // With `replace`, the Runner of their other machine is revoked in the same transaction (D6);
  // without it, a Runner of theirs still paired refuses the approval RUNNER_ON_ANOTHER_MACHINE — held by
  // runners_one_paired_per_user, so that two approvals at once make one Runner. Its token waits for
  // the Runner to claim it.
  async pair({ userId }: SignedInUser, { code, replace }: PairRunnerBody): Promise<MyRunnerView> {
    const at = new Date();
    const pairing = await this.openPairingOf(code, at);
    const { outcome, count } = await this.transactions.run(async () => {
      const revoked = await this.replacements[`${replace}`](userId, at);
      return {
        outcome: await this.runners.approvePairing({ pairing, userId, at }),
        count: revoked,
      };
    });
    assertNoRefusal(await this.approvals[outcome](userId));
    this.revoked.next({ userId, count });
    return this.mine({ userId });
  }

  // POST /api/runner/pairings/claim: the Runner asking whether its person approved it, which keeps
  // its pairing valid; once approved, it is given its token, once.
  async claimPairing({ secret }: ClaimPairingBody): Promise<PairingClaimAnswer> {
    const at = new Date();
    const claim = assertFound(
      await this.runners.renewPairing({
        secretHash: this.secrets.hashOf(secret, this.config.tokenKey),
        at,
        expiresAt: this.renewedFrom(at),
      }),
      () => new PairingExpired(),
    );
    return this.claims[claim.state](claim);
  }

  // The person's sessions paused, or no longer (D204): why each of theirs waits is read again at once.
  async savePause(userId: string, pausedAt: Date | null): Promise<void> {
    await this.settings.savePause(userId, pausedAt);
    this.pauses.next(userId);
  }

  // Revoke: the Runner's next request is refused RUNNER_REVOKED, and its sessions stop.
  async revoke({ userId }: SignedInUser): Promise<void> {
    const count = await this.runners.revokePaired(userId, new Date());
    assertAffected(count, () => new NoRunnerPaired());
    this.revoked.next({ userId, count });
  }

  // The Runner a request's token names: refused when no Runner has it, or when it was revoked.
  async authenticate(token: string): Promise<PairedRunnerRef> {
    const found = assertFound(
      await this.runners.findByTokenHash(this.secrets.hashOf(token, this.config.tokenKey)),
      () => new RunnerNotPaired(),
    );
    assertNoRefusal(found.revokedAt === null ? null : new RunnerRevoked());
    return found.runner;
  }

  // The token of an approved pairing, written while its Runner has none and is not revoked: a
  // Runner revoked before it claimed it asks for a new pairing. Its person named, as `personName` and,
  // for a Runner older than D175, `memberName` (D137).
  private async issueToken({ runner }: PairingClaim): Promise<PairingClaimAnswer> {
    const paired = assertFound(runner, () => new PairingExpired());
    const token = this.secrets.newSecret();
    await this.transactions.run(async () => {
      assertAffected(
        await this.runners.issueToken({
          runnerId: paired.runnerId,
          tokenHash: this.secrets.hashOf(token, this.config.tokenKey),
        }),
        () => new PairingExpired(),
      );
    });
    const name = (await this.users.profileOf(paired.userId))?.name ?? '';
    return { status: 'paired', token, memberName: name, personName: name };
  }

  private renewedFrom(at: Date): Date {
    return new Date(at.getTime() + PAIRING_IDLE_MS);
  }

  // The other machine of the person's that refused the approval: its name, when it was last seen
  // and the sessions running on it.
  private async anotherMachineOf(userId: string): Promise<DomainError> {
    const [runner, running] = await Promise.all([
      this.runners.findPaired(userId),
      this.runners.countRunning(userId),
    ]);
    return new RunnerOnAnotherMachine({
      machine: runner?.name ?? '',
      lastSeenAt: runner?.lastSeenAt ?? null,
      runningSessions: running,
    });
  }

  // Why a session of the member waits for their person's Runner — paused by them, or not connected —,
  // or null when it can be handed to it.
  async waitOf(owner: OwnerRef): Promise<RunnerWait | null> {
    const userId = await this.owners.userOf(owner);
    const [runner, paused, [named]] = await Promise.all([
      this.runners.findPaired(userId),
      this.settings.isPaused(userId),
      this.members.named(owner, [{ ownerId: owner.memberId }]),
    ]);
    return this.waits.waitOf({
      paused,
      state: this.waits.stateOf({
        runner,
        connected: this.presence.isConnected(userId),
        now: new Date(),
      }),
      memberName: named?.owner.name ?? '',
      machine: runner?.name ?? '',
    });
  }

  // How long, after the API started, it waits for a member's Runner to report the runs it left
  // running: what is left of the tolerance since the Runner was last seen, never less than the grace
  // a Runner retrying every few seconds needs to see the API back.
  async waitAtStart(owner: OwnerRef, { graceMs, toleranceMs }: StartWait): Promise<number> {
    const lastSeen = await this.runners.lastSeenOf(await this.owners.userOf(owner));
    return Math.max(graceMs, (lastSeen?.getTime() ?? 0) + toleranceMs - Date.now());
  }

  // The open pairing a code as typed finds: mistyped, approved already or expired are one refusal.
  private async openPairingOf(code: string, at: Date): Promise<OpenPairing> {
    const characters = assertFound(this.secrets.readCode(code), () => new PairingCodeRefused());
    return assertFound(
      await this.runners.findOpenPairing(this.secrets.hashOf(characters, this.config.tokenKey), at),
      () => new PairingCodeRefused(),
    );
  }
}
