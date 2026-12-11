import { Body, Get, Param, Patch, Put } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { OrganizationAdmin } from '../members/organization-admin.decorator';
import { WithoutTeam } from '../members/without-team.decorator';
import { ActorsService } from './actors.service';
import type {
  UpdateActorConfigurationBody,
  UpdateResolverSlotsBody,
  ActorView,
} from './actors.types';
import {
  actorIdParamSchema,
  updateActorConfigurationBodySchema,
  updateResolverSlotsBodySchema,
} from './actors.validators';

// The organization's actors and their configuration: organization settings, which an admin of it
// changes from no team too (D51), as the people.
@TenantController('actors')
@WithoutTeam()
export class ActorsController {
  constructor(private readonly actors: ActorsService) {}

  @Get()
  list(@CurrentMemberOf() member: CurrentMember): Promise<ActorView[]> {
    return this.actors.list(member);
  }

  // The organization's number of resolvers, each member's maximum: an admin of it only (D41, D72).
  @Patch(':id/configuration')
  @OrganizationAdmin()
  updateConfiguration(
    @Param('id', new ZodValidationPipe(actorIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(updateActorConfigurationBodySchema))
    body: UpdateActorConfigurationBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ActorView> {
    return this.actors.updateConfiguration(member, id, body);
  }

  // The member's own resolvers, the tickets their Runner works at once (D58).
  @Put(':id/slots')
  updateSlots(
    @Param('id', new ZodValidationPipe(actorIdParamSchema)) id: string,
    @Body(new ZodValidationPipe(updateResolverSlotsBodySchema)) body: UpdateResolverSlotsBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ActorView> {
    return this.actors.updateSlots(member, id, body);
  }
}
