import { Body, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import { BuilderService } from './builder.service';
import type {
  BuilderTicketsQuery,
  StartBuilderTicketBody,
  BuilderTicketDetailView,
  BuilderTicketView,
} from './builder.types';
import { builderTicketsQuerySchema, startBuilderTicketBodySchema } from './builder.validators';
import type { CurrentMember } from '../members/members.interface';

// The HTTP edge of the Builder tickets: the list, one ticket's page, Start, QA Done and Cancel,
// each for the signed-in member.
@TenantController('builder-tickets')
export class BuilderController {
  constructor(private readonly builder: BuilderService) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(builderTicketsQuerySchema)) query: BuilderTicketsQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<BuilderTicketView[]> {
    return this.builder.list(member, query);
  }

  @Get(':id')
  get(
    @Param('id') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<BuilderTicketDetailView> {
    return this.builder.get(member, id);
  }

  @Post()
  start(
    @Body(new ZodValidationPipe(startBuilderTicketBodySchema)) body: StartBuilderTicketBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<BuilderTicketDetailView> {
    return this.builder.start(body, member);
  }

  @Post(':id/qa-done')
  qaDone(
    @Param('id') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<BuilderTicketDetailView> {
    return this.builder.qaDone(member, id);
  }

  @Delete(':id')
  @HttpCode(204)
  cancel(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.builder.cancel(member, id);
  }
}
