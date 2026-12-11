import { Injectable } from '@nestjs/common';
import { assertAffected, assertFound, assertNoRefusal } from '../common/assert';
import { BuilderService } from '../builder/builder.service';
import { CredentialsService } from '../credentials/credentials.service';
import { LastOrganizationAdmin, MemberNotFound } from '../members/members.errors';
import type { CurrentMember } from '../members/members.interface';
import { MembersService } from '../members/members.service';
import type { MemberRecord } from '../members/members.types';
import { PasswordLinksService } from '../password-links/password-links.service';
import { Transactions } from '../prisma/transactions';
import { SignInsService } from '../sign-ins/sign-ins.service';
import { TriageScheduleQueriesService } from '../triage-schedules/triage-schedule-queries.service';
import { RunQueriesService } from '../runs/views/run-queries.service';
import { TeamsService } from '../teams/teams.service';
import type { OwnerRef } from '../tenancy/tenancy.interface';
import { HumanActionsService } from '../work/human-actions/human-actions.service';
import { TicketQueriesService } from '../work/tickets/ticket-queries.service';
import { MemberAlreadyDeactivated } from './deactivation.errors';
import { DeactivationMapper } from './deactivation.mapper';
import { DeactivationRulesUtils } from './utils/deactivation-rules.utils';
import type { DeactivationView, LiveWorkView } from './deactivation.types';

// Deactivation (D74): an organization admin deactivates another member once nothing live
// is theirs — no active Builder ticket, no plan being implemented, no session queued or
// running, no ticket of their resolvers open, no item waiting for them. In one transaction,
// each module writing its own rows: the member deactivated, their triage schedules off, out of their
// teams, their credentials deleted, their sign-ins ended and their open password link deleted.
// Their person's Runner is not revoked (D175): it is the person's, serving their other
// tenant too; the deactivated membership's work just stops reaching it — no job, no notification, no
// project path of it. Their projects, connectors and history stay, with their name; an invitation of
// their email brings them back.
@Injectable()
export class DeactivationService {
  constructor(
    private readonly transactions: Transactions,
    private readonly members: MembersService,
    private readonly builder: BuilderService,
    private readonly runs: RunQueriesService,
    private readonly tickets: TicketQueriesService,
    private readonly humanActions: HumanActionsService,
    private readonly teams: TeamsService,
    private readonly triageSchedules: TriageScheduleQueriesService,
    private readonly credentials: CredentialsService,
    private readonly signIns: SignInsService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly rules: DeactivationRulesUtils,
    private readonly mapper: DeactivationMapper,
  ) {}

  // What its dialog reads when it opens: the member, and their live work — the rule the write
  // applies.
  async liveWork(admin: CurrentMember, memberId: string): Promise<DeactivationView> {
    const member = await this.allowed(admin, memberId);
    const liveWork = await this.liveWorkOf(this.ownerOf(admin, memberId));
    const refusal = this.rules.liveWorkRefusalOf({ name: member.name, liveWork });
    return this.mapper.toView(member, liveWork, refusal !== null);
  }

  // The live work is read again in the transaction: what came since the dialog opened refuses it.
  async deactivate(admin: CurrentMember, memberId: string): Promise<void> {
    const member = await this.allowed(admin, memberId);
    const { userId } = assertFound(
      await this.members.accountOf(admin, memberId),
      () => new MemberNotFound(memberId),
    );
    const owner = this.ownerOf(admin, memberId);
    const at = new Date();
    await this.transactions.run(async () => {
      assertNoRefusal(
        this.rules.liveWorkRefusalOf({ name: member.name, liveWork: await this.liveWorkOf(owner) }),
      );
      const written = assertFound(
        await this.members.deactivate(admin, memberId, at),
        () => new LastOrganizationAdmin(),
      );
      assertAffected(written, () => new MemberAlreadyDeactivated(member.name));
      await this.triageSchedules.turnOffTriagesOf(owner);
      await this.teams.removeFromAll(owner, at);
      await this.credentials.deleteAllOf(owner);
      await this.signIns.endAllOf(userId);
      await this.passwordLinks.revokeOf(userId);
    });
  }

  private async allowed(admin: CurrentMember, memberId: string): Promise<MemberRecord> {
    const member = assertFound(
      await this.members.recordOf(admin, memberId),
      () => new MemberNotFound(memberId),
    );
    assertNoRefusal(this.rules.refusalOf({ viewer: admin, member }));
    return member;
  }

  // One read after the other: in the transaction, its one connection serves them in turn.
  private async liveWorkOf(owner: OwnerRef): Promise<LiveWorkView> {
    const builderTickets = await this.builder.activeOf(owner);
    const sessions = await this.runs.activeOf(owner);
    const openTickets = await this.tickets.countOpen(owner);
    const openHumanActions = await this.humanActions.countOpen(owner);
    return this.mapper.toLiveWork({ builderTickets, sessions, openTickets, openHumanActions });
  }

  private ownerOf({ tenantId }: CurrentMember, memberId: string): OwnerRef {
    return { tenantId, memberId };
  }
}
