import { Injectable } from '@nestjs/common';
import { assertAffectedOr, assertFound, assertNoRefusal } from '../common/assert';
import type { CurrentMember } from '../members/members.interface';
import { Transactions } from '../prisma/transactions';
import { SettingsService } from '../settings/settings.service';
import type { ResolverSlotsChange } from '../settings/settings.interface';
import type { OwnerRef, TenantRef } from '../tenancy/tenancy.interface';
import { ActorMapper } from './actor.mapper';
import { ActorRepository } from './actor.repository';
import { ACTOR_ORDER, ACTOR_PROFILES } from './actor-definitions.constants';
import { ActorNotFound, ResolversBusy } from './actors.errors';
import type { ActorRecord } from './actors.interface';
import type {
  SlotsChangeKind,
  UpdateActorConfigurationBody,
  UpdateResolverSlotsBody,
  ActorView,
} from './actors.types';
import { ActorRulesUtils } from './utils/actor-rules.utils';

// The agents, the code's. An organization says how many resolvers a member may run, through an
// admin of it (D41, D72: the route is @OrganizationAdmin()); each member says how many of them run on
// their Runner (D58).
@Injectable()
export class ActorsService {
  // How a member's change of their resolvers is written. A lowering is refused while a resolver it
  // turns off has a session of theirs queued or running; the tickets it held wait for it to be raised
  // again (D58, no takeover). A change that does not lower them is written as it is.
  private readonly change: Record<
    SlotsChangeKind,
    (owner: OwnerRef, change: ResolverSlotsChange) => Promise<void>
  > = {
    lowered: async (owner, change) => {
      await assertAffectedOr(
        await this.settings.lowerResolverSlots(owner, change),
        async () => new ResolversBusy(await this.actors.busySlotsTurnedOff(owner, change)),
      );
    },
    kept: (owner, { to }) => this.settings.saveResolverSlots(owner, to),
  };

  constructor(
    private readonly actors: ActorRepository,
    private readonly mapper: ActorMapper,
    private readonly settings: SettingsService,
    private readonly transactions: Transactions,
    private readonly rules: ActorRulesUtils,
  ) {}

  async list(member: CurrentMember): Promise<ActorView[]> {
    const [actors, own] = await Promise.all([
      this.actors.list(member),
      this.settings.resolverSlotsOf(member),
    ]);
    return [...actors]
      .sort((a, b) => ACTOR_ORDER.indexOf(a.type) - ACTOR_ORDER.indexOf(b.type))
      .map((actor) => this.toView(actor, own));
  }

  // The organization's maximum (D72): lowering it brings the members above it down in the same
  // transaction, never refused; the tickets of their resolvers turned off wait.
  async updateConfiguration(
    member: CurrentMember,
    id: string,
    input: UpdateActorConfigurationBody,
  ): Promise<ActorView> {
    const actor = await this.getOrThrow(member, id);
    assertNoRefusal(
      this.rules.instancesRefusal({
        actorType: actor.type,
        actorName: actor.name,
        instances: input.instances,
      }),
    );
    await this.transactions.run(async () => {
      await this.actors.changeInstances(member, actor.id, input.instances);
      await this.settings.capResolverSlots(member, input.instances);
    });
    return this.viewOf(member, id);
  }

  // The member's own resolvers (D58): at most the organization's maximum.
  async updateSlots(
    member: CurrentMember,
    id: string,
    { slots }: UpdateResolverSlotsBody,
  ): Promise<ActorView> {
    const actor = await this.getOrThrow(member, id);
    assertNoRefusal(
      this.rules.slotsRefusal({
        actorType: actor.type,
        actorName: actor.name,
        slots,
        maximum: this.rules.instancesOf(actor),
      }),
    );
    const from = this.rules.slotsOf(actor, await this.settings.resolverSlotsOf(member));
    await this.change[this.rules.changeOf(from, slots)](member, {
      actorId: actor.id,
      from,
      to: slots,
    });
    return this.viewOf(member, id);
  }

  // Creates the actors on first start, and keeps their name and description the code's.
  async ensureDefaults(): Promise<void> {
    for (const type of ACTOR_ORDER) {
      await this.actors.ensure(type, ACTOR_PROFILES[type]);
    }
  }

  private async getOrThrow(tenant: TenantRef, id: string): Promise<ActorRecord> {
    return assertFound(await this.actors.findById(tenant, id), () => new ActorNotFound(id));
  }

  private async viewOf(member: CurrentMember, id: string): Promise<ActorView> {
    const [actor, own] = await Promise.all([
      this.getOrThrow(member, id),
      this.settings.resolverSlotsOf(member),
    ]);
    return this.toView(actor, own);
  }

  // Who may change the maximum is the dashboard's to read from GET /api/me (D52): an
  // organization admin; the route still refuses anyone else.
  private toView(actor: ActorRecord, own: number | null): ActorView {
    return this.mapper.toView(actor, this.rules.instancesOf(actor), this.rules.slotsOf(actor, own));
  }
}
