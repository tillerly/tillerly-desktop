import { Injectable } from '@nestjs/common';
import { assertFound, assertNoRefusal } from '../common/assert';
import { RunnerOwnersService } from '../runners/runner-owners.service';
import { RunnerPresenceService } from '../runners/runner-presence.service';
import type { PairedRunnerRef } from '../runners/runners.interface';
import { TenantNotFound } from '../tenants/tenants.errors';
import { RunnerAnswerUtils } from '../runners/utils/runner-answer.utils';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { NO_SCAN } from './projects.constants';
import type { ScanState } from './projects.interface';
import type { RunnerScanBody } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';
import type { FolderScan } from '@tillerly/runner/protocol/projects/projects.types';
import { ProjectsService } from './projects.service';
import { ProjectMapper } from './project.mapper';
import type { ScanFinding, ScanView } from './projects.types';

// The listing of a person's repositories folder, by their Runner on its machine (D85, D179):
// the API reads no folder a person sets. Asked as Check is — written on the Runner's stream with the
// tenant whose page asked it, answered on its own with that tenant —, and what the answer found
// saved as the projects of the person's member in that tenant alone. The last listing of each member is
// kept in the API's memory (no table): Settings › Projects reads whether its answer is awaited and what
// it came to; a restart forgets it, never the projects it saved.
@Injectable()
export class ProjectScansService {
  private readonly scans = new Map<string, ScanState>();
  // The tenant of each person's last scan asked: what a Runner before E, which reports no tenant,
  // answers.
  private readonly askedIn = new Map<string, string>();

  constructor(
    private readonly projects: ProjectsService,
    private readonly presence: RunnerPresenceService,
    private readonly owners: RunnerOwnersService,
    private readonly answers: RunnerAnswerUtils,
    private readonly mapper: ProjectMapper,
  ) {}

  // Scan: refused when the member's projects come from their code host, when they set no
  // folder, and RUNNER_OFFLINE when their Runner is not connected.
  async ask(owner: OwnerRef): Promise<void> {
    assertNoRefusal(await this.projects.scanRefusal(owner));
    const askedAt = await this.presence.ask(owner, 'scan');
    this.askedIn.set(await this.owners.userOf(owner), owner.tenantId);
    const state = this.stateOf(owner);
    this.scans.set(
      this.keyOf(owner),
      this.mapper.toScanState(this.answers.askedNow(state, askedAt), state),
    );
  }

  view(owner: OwnerRef): ScanView {
    const state = this.stateOf(owner);
    return this.mapper.toScanView(state, this.answers.answerOf(state, new Date()));
  }

  // POST /api/runner/scan: what the person's Runner found in their folder, saved as the projects of
  // their member in the tenant that asked it — refused TENANT_NOT_FOUND for a tenant they are no
  // member of —, or why it could not list it; either answers the ask it names, unless a later one is
  // answered already. A listing the API refuses to save is refused to the Runner, which answers again
  // with why.
  async reported(
    { userId }: PairedRunnerRef,
    { scan, askedAt, tenantId }: RunnerScanBody,
  ): Promise<void> {
    const asked = tenantId ?? this.askedIn.get(userId) ?? null;
    const owner = assertFound(
      (await this.owners.ownersOf(userId)).find((one) => one.tenantId === asked) ?? null,
      () => new TenantNotFound(),
    );
    await this.recorded(owner, scan, askedAt);
  }

  private async recorded(owner: OwnerRef, scan: FolderScan, askedAt: Date | null): Promise<void> {
    const finding = await this.findingOf(owner, scan);
    const times = this.answers.answeredNow(this.stateOf(owner), askedAt, new Date());
    this.scans.set(this.keyOf(owner), this.mapper.toScanState(times, finding));
  }

  private async findingOf(owner: OwnerRef, scan: FolderScan): Promise<ScanFinding> {
    switch (scan.outcome) {
      case 'listed':
        return { result: await this.projects.recordScan(owner, scan), failure: null };
      case 'failed':
        return { result: null, failure: scan.message };
      default: {
        const exhaustive: never = scan;
        return exhaustive;
      }
    }
  }

  private stateOf(owner: OwnerRef): ScanState {
    return this.scans.get(this.keyOf(owner)) ?? NO_SCAN;
  }

  private keyOf({ tenantId, memberId }: OwnerRef): string {
    return `${tenantId}:${memberId}`;
  }
}
