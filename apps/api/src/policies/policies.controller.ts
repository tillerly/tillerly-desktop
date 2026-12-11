import { Body, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { PoliciesService } from './policies.service';
import type {
  AddCommandSecretBody,
  AddPolicyRuleBody,
  PolicyRefusalsQuery,
  PolicyRuleView,
  CommandSecretView,
  ConnectorToolsView,
  PolicyRefusalsView,
  PolicyView,
} from './policies.types';
import {
  addCommandSecretBodySchema,
  addPolicyRuleBodySchema,
  commandSecretIdParamSchema,
  policyConnectorIdParamSchema,
  policyRefusalsQuerySchema,
  policyRuleIdParamSchema,
} from './policies.validators';
import { PolicyRefusalsService } from './policy-refusals.service';

// /api/policies (D153): the member's own Policy — their rules and command secrets —, read and changed
// by them alone; a connector's tools read live, and what an agent's sessions were refused (D155).
@TenantController('policies')
export class PoliciesController {
  constructor(
    private readonly policies: PoliciesService,
    private readonly refusals: PolicyRefusalsService,
  ) {}

  @Get()
  view(@CurrentMemberOf() member: CurrentMember): Promise<PolicyView> {
    return this.policies.view(member);
  }

  @Get('connectors/:id/tools')
  connectorTools(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id', new ZodValidationPipe(policyConnectorIdParamSchema)) id: string,
  ): Promise<ConnectorToolsView> {
    return this.policies.connectorTools(member, id);
  }

  @Get('refusals')
  refusalsOf(
    @CurrentMemberOf() member: CurrentMember,
    @Query(new ZodValidationPipe(policyRefusalsQuerySchema)) query: PolicyRefusalsQuery,
  ): Promise<PolicyRefusalsView> {
    return this.refusals.of(member, query.agent);
  }

  @Post('rules')
  addRule(
    @CurrentMemberOf() member: CurrentMember,
    @Body(new ZodValidationPipe(addPolicyRuleBodySchema)) body: AddPolicyRuleBody,
  ): Promise<PolicyRuleView> {
    return this.policies.addRule(member, body);
  }

  @Delete('rules/:id')
  @HttpCode(204)
  removeRule(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id', new ZodValidationPipe(policyRuleIdParamSchema)) id: string,
  ): Promise<void> {
    return this.policies.removeRule(member, id);
  }

  @Post('command-secrets')
  addCommandSecret(
    @CurrentMemberOf() member: CurrentMember,
    @Body(new ZodValidationPipe(addCommandSecretBodySchema)) body: AddCommandSecretBody,
  ): Promise<CommandSecretView> {
    return this.policies.addCommandSecret(member, body);
  }

  @Delete('command-secrets/:id')
  @HttpCode(204)
  removeCommandSecret(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id', new ZodValidationPipe(commandSecretIdParamSchema)) id: string,
  ): Promise<void> {
    return this.policies.removeCommandSecret(member, id);
  }
}
