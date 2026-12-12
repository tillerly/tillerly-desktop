import { Body, Get, HttpCode, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { ProjectScansService } from './project-scans.service';
import { ProjectsService } from './projects.service';
import type {
  BranchesQuery,
  ImportableQuery,
  ImportBody,
  ProjectsSourceBody,
  UpdateProjectBody,
  BranchesView,
  ImportablePage,
  ImportResult,
  ProjectView,
  ScanView,
} from './projects.types';
import {
  branchesQuerySchema,
  importableQuerySchema,
  importBodySchema,
  projectsSourceBodySchema,
  updateProjectBodySchema,
} from './projects.validators';
import type { WorkspaceSettings } from '../settings/settings.types';

// The HTTP edge of the Projects page, in the tenant the URL names: the member's projects, the
// listing of their folder by their Runner, the import from a code host, where their projects come
// from, a project's branches on its code host, and a change of a project — enabled, base branch,
// connectors by role, triage, Follow comments. Every route is the member's (D48); no logic.
@TenantController('projects')
export class ProjectsController {
  constructor(
    private readonly projects: ProjectsService,
    private readonly scans: ProjectScansService,
  ) {}

  @Get()
  list(@CurrentMemberOf() member: CurrentMember): Promise<ProjectView[]> {
    return this.projects.list(member);
  }

  // The last listing of the member's folder: whether their Runner's answer is awaited, and what it came
  // to.
  @Get('scan')
  scanView(@CurrentMemberOf() member: CurrentMember): ScanView {
    return this.scans.view(member);
  }

  // The member's Runner is asked to list their folder (D85): its answer arrives on its own,
  // and the page reads the listing again until it is not awaited.
  @Post('scan')
  @HttpCode(202)
  scan(@CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.scans.ask(member);
  }

  @Get('import')
  importable(
    @Query(new ZodValidationPipe(importableQuerySchema)) query: ImportableQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ImportablePage> {
    return this.projects.importable(member, query);
  }

  @Post('import')
  import(
    @Body(new ZodValidationPipe(importBodySchema)) body: ImportBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ImportResult> {
    return this.projects.import(member, body);
  }

  @Put('source')
  setSource(
    @Body(new ZodValidationPipe(projectsSourceBodySchema)) body: ProjectsSourceBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<WorkspaceSettings> {
    return this.projects.setSource(member, body);
  }

  // The branches of the project's repository on the code host, by name: what its base branch is
  // chosen from (D120).
  @Get(':id/branches')
  branches(
    @Param('id') id: string,
    @Query(new ZodValidationPipe(branchesQuerySchema)) query: BranchesQuery,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<BranchesView> {
    return this.projects.branches(member, id, query);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateProjectBodySchema)) body: UpdateProjectBody,
    @CurrentMemberOf() member: CurrentMember,
  ): Promise<ProjectView> {
    return this.projects.update(member, id, body);
  }
}
