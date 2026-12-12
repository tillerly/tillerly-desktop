import { Body, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { AdrDraftBody, DomainTermBody, TicketDraftBody } from './drafts/drafts.types';
import {
  adrDraftBodySchema,
  domainTermBodySchema,
  ticketDraftBodySchema,
} from './drafts/drafts.validators';
import { PlanDraftsService } from './drafts/plan-drafts.service';
import { PlanConversationService } from './plan-conversation.service';
import { PlanEpicsService } from './plan-epics.service';
import { PlanImplementationService } from './implementation/plan-implementation.service';
import { PlanPublishingService } from './publishing/plan-publishing.service';
import type { PublishPlanBody } from './publishing/publishing.types';
import { publishPlanBodySchema } from './publishing/publishing.validators';
import { PlansService } from './plans.service';
import type {
  CreatePlanBody,
  ListPlansQuery,
  MessageBody,
  PlanEpicsQuery,
  UpdatePlanBody,
  PlanAdrView,
  PlanDetailView,
  PlanDomainTermView,
  PlanEpicsView,
  PlanSummaryView,
  PlanTicketView,
} from './plans.types';
import {
  createPlanBodySchema,
  listPlansQuerySchema,
  messageBodySchema,
  planEpicsQuerySchema,
  updatePlanBodySchema,
} from './plans.validators';
import type { CurrentMember } from '../members/members.interface';
import type { Page } from '../common/common.types';

// Every `/api/plans` route, each body through `ZodValidationPipe` with its schema (the drafts'
// bodies from `drafts/drafts.validators.ts`), each delegated to the service of its family.
@TenantController('plans')
export class PlansController {
  constructor(
    private readonly plans: PlansService,
    private readonly conversation: PlanConversationService,
    private readonly drafts: PlanDraftsService,
    private readonly publishing: PlanPublishingService,
    private readonly implementation: PlanImplementationService,
    private readonly epicSearch: PlanEpicsService,
  ) {}

  @Get()
  list(
    @Query(new ZodValidationPipe(listPlansQuerySchema)) query: ListPlansQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<Page<PlanSummaryView>> {
    return this.plans.list(member, query);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createPlanBodySchema)) body: CreatePlanBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanDetailView> {
    return this.plans.create(body, member);
  }

  // Declared before ':id', which would take "epics" for a plan's id.
  @Get('epics')
  epics(
    @Query(new ZodValidationPipe(planEpicsQuerySchema)) query: PlanEpicsQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanEpicsView> {
    return this.epicSearch.epics(query, member);
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<PlanDetailView> {
    return this.plans.get(member, id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updatePlanBodySchema)) body: UpdatePlanBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanDetailView> {
    return this.plans.update(member, id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  delete(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.plans.delete(member, id);
  }

  @Post(':id/messages')
  sendMessage(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(messageBodySchema)) body: MessageBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanDetailView> {
    return this.conversation.sendMessage(member, id, body);
  }

  @Post(':id/tickets')
  addTicket(
    @Param('id') planId: string,
    @Body(new ZodValidationPipe(ticketDraftBodySchema)) body: TicketDraftBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanTicketView> {
    return this.drafts.saveTicket(member, { planId, input: body });
  }

  @Patch(':id/tickets/:ticketId')
  updateTicket(
    @Param('id') planId: string,
    @Param('ticketId') id: string,
    @Body(new ZodValidationPipe(ticketDraftBodySchema)) body: TicketDraftBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanTicketView> {
    return this.drafts.saveTicket(member, { planId, id, input: body });
  }

  @Delete(':id/tickets/:ticketId')
  @HttpCode(204)
  deleteTicket(
    @Param('id') planId: string,
    @Param('ticketId') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<void> {
    return this.drafts.deleteTicket(member, { planId, id });
  }

  @Post(':id/tickets/:ticketId/implement')
  @HttpCode(204)
  implementTicket(
    @Param('id') planId: string,
    @Param('ticketId') ticketId: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<void> {
    return this.implementation.startTicket(member, { planId, ticketId });
  }

  @Post(':id/adrs')
  addAdr(
    @Param('id') planId: string,
    @Body(new ZodValidationPipe(adrDraftBodySchema)) body: AdrDraftBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanAdrView> {
    return this.drafts.saveAdr(member, { planId, input: body });
  }

  @Patch(':id/adrs/:adrId')
  updateAdr(
    @Param('id') planId: string,
    @Param('adrId') id: string,
    @Body(new ZodValidationPipe(adrDraftBodySchema)) body: AdrDraftBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanAdrView> {
    return this.drafts.saveAdr(member, { planId, id, input: body });
  }

  @Delete(':id/adrs/:adrId')
  @HttpCode(204)
  deleteAdr(
    @Param('id') planId: string,
    @Param('adrId') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<void> {
    return this.drafts.deleteAdr(member, { planId, id });
  }

  @Post(':id/domain-terms')
  addDomainTerm(
    @Param('id') planId: string,
    @Body(new ZodValidationPipe(domainTermBodySchema)) body: DomainTermBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanDomainTermView> {
    return this.drafts.saveDomainTerm(member, { planId, input: body });
  }

  @Patch(':id/domain-terms/:termId')
  updateDomainTerm(
    @Param('id') planId: string,
    @Param('termId') id: string,
    @Body(new ZodValidationPipe(domainTermBodySchema)) body: DomainTermBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<PlanDomainTermView> {
    return this.drafts.saveDomainTerm(member, { planId, id, input: body });
  }

  @Delete(':id/domain-terms/:termId')
  @HttpCode(204)
  deleteDomainTerm(
    @Param('id') planId: string,
    @Param('termId') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<void> {
    return this.drafts.deleteDomainTerm(member, { planId, id });
  }

  @Post(':id/publish')
  @HttpCode(204)
  publish(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(publishPlanBodySchema)) body: PublishPlanBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<void> {
    return this.publishing.start(member, id, body);
  }

  @Post(':id/implement')
  @HttpCode(204)
  implement(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.implementation.request(member, id);
  }
}
