import { Body, Get, Patch } from '@nestjs/common';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { SettingsService } from './settings.service';
import type { UpdateWorkspaceBody, WorkspaceSettings } from './settings.types';
import { updateWorkspaceBodySchema } from './settings.validators';

// The member's own settings (D45): their repositories folder, where their projects come from. At
// /api/settings, their member's in their organization, while a version reads it, and at
// /api/tenants/:tenantId/workspace, their member's in the tenant the URL names.
@TenantController('settings', 'workspace')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get(@CurrentMemberOf() member: CurrentMember): Promise<WorkspaceSettings> {
    return this.settings.getWorkspace(member);
  }

  @Patch()
  update(
    @Body(new ZodValidationPipe(updateWorkspaceBodySchema)) body: UpdateWorkspaceBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<WorkspaceSettings> {
    return this.settings.updateWorkspace(member, body);
  }
}
