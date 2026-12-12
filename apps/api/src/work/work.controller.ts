import { Body, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { HumanActionsService } from './human-actions/human-actions.service';
import { TicketsService } from './tickets/tickets.service';
import type { HumanActionsQuery, HumanActionView } from './human-actions/human-actions.types';
import type { TicketsQuery, UserTicketPatchBody, TicketView } from './work.types';
import { humanActionsQuerySchema } from './human-actions/human-actions.validators';
import { ticketsQuerySchema, userTicketPatchBodySchema } from './work.validators';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import type { Page } from '../common/common.types';

// The member's tickets and human actions, under their tenant: `tickets` listed, read, corrected and
// no longer tracked; `human-actions` listed, done and reopened. A ticket's resume and a stopped
// session's answers are the follow-up's routes.
@TenantController('')
export class WorkController {
  constructor(
    private readonly tickets: TicketsService,
    private readonly humanActions: HumanActionsService,
  ) {}

  @Get('tickets')
  listTickets(
    @Query(new ZodValidationPipe(ticketsQuerySchema)) query: TicketsQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<Page<TicketView>> {
    return this.tickets.list(member, { ...query, open: query.open === 'true' });
  }

  @Get('tickets/:id')
  getTicket(
    @Param('id') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<TicketView> {
    return this.tickets.get(member, id);
  }

  @Patch('tickets/:id')
  updateTicket(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(userTicketPatchBodySchema)) body: UserTicketPatchBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<TicketView> {
    return this.tickets.updateByUser(member, id, body);
  }

  @Delete('tickets/:id')
  @HttpCode(204)
  deleteTicket(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.tickets.delete(member, id);
  }

  // The open items unless the done ones are asked for.
  @Get('human-actions')
  listHumanActions(
    @Query(new ZodValidationPipe(humanActionsQuerySchema)) query: HumanActionsQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<Page<HumanActionView>> {
    const { done, ...filter } = query;
    return this.humanActions.list(member, { ...filter, done: done === 'true' });
  }

  @Post('human-actions/:id/done')
  markDone(
    @Param('id') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<HumanActionView> {
    return this.humanActions.setDone(member, id, true);
  }

  @Post('human-actions/:id/reopen')
  reopen(
    @Param('id') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<HumanActionView> {
    return this.humanActions.setDone(member, id, false);
  }
}
