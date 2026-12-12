import { Body, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CredentialInputBody } from '../credentials/credentials.types';
import { credentialInputBodySchema } from '../credentials/credentials.validators';
import { HarnessUsageService } from './harness-usage.service';
import { HarnessesService } from './harnesses.service';
import type {
  UpdateHarnessConfigurationBody,
  UpdateModelBody,
  HarnessUsageView,
  HarnessView,
} from './harnesses.types';
import {
  updateHarnessConfigurationBodySchema,
  updateModelBodySchema,
} from './harnesses.validators';
import type { CurrentMember } from '../members/members.interface';

// The `/api/harnesses` and `/api/models` endpoints of the member's tenant: the harnesses, the one
// selected, its configuration, Check, the plan usage and its Refresh, the harness API key, and a
// model turned on, off or made the default. No logic: the bodies parsed by the contract's schemas.
@TenantController('')
export class HarnessesController {
  constructor(
    private readonly harnesses: HarnessesService,
    private readonly usage: HarnessUsageService,
  ) {}

  @Get('harnesses')
  list(@CurrentMemberOf() member: CurrentMember): Promise<HarnessView[]> {
    return this.harnesses.list(member);
  }

  @Post('harnesses/:id/select')
  select(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<HarnessView> {
    return this.harnesses.select(id, member);
  }

  @Patch('harnesses/:id/configuration')
  updateConfiguration(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateHarnessConfigurationBodySchema))
    body: UpdateHarnessConfigurationBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<HarnessView> {
    return this.harnesses.updateConfiguration(id, body, member);
  }

  // The member's Runner is asked to check its harnesses: its report arrives on its own,
  // and the page reads the harness again until its checkedAt changes.
  @Post('harnesses/:id/check')
  @HttpCode(202)
  check(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.harnesses.check(id, member);
  }

  // The plan usage of the account of the harness, as /usage tells it.
  @Get('harnesses/:id/usage')
  getUsage(
    @Param('id') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<HarnessUsageView> {
    return this.usage.get(id, member);
  }

  // The member's Runner is asked to read the usage: the page reads it again until its answeredAt
  // changes.
  @Post('harnesses/:id/usage/refresh')
  @HttpCode(202)
  refreshUsage(@Param('id') id: string, @CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.usage.refresh(id, member);
  }

  @Put('harnesses/:id/credential')
  saveApiKey(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(credentialInputBodySchema)) body: CredentialInputBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<HarnessView> {
    return this.harnesses.saveApiKey(id, body, member);
  }

  @Delete('harnesses/:id/credential')
  deleteApiKey(
    @Param('id') id: string,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<HarnessView> {
    return this.harnesses.deleteApiKey(id, member);
  }

  @Patch('models/:id')
  updateModel(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateModelBodySchema)) body: UpdateModelBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<HarnessView> {
    return this.harnesses.updateModel(id, body, member);
  }
}
