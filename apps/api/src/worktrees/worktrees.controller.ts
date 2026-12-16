import { Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { TenantController } from '../tenants/tenant-controller.decorator';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CurrentMemberOf } from '../members/current-member.decorator';
import type { CurrentMember } from '../members/members.interface';
import { WorktreesService } from './worktrees.service';
import { worktreeIdSchema } from '@tillerly/runner/protocol/worktrees/worktrees.validators';
import type { WorktreesView } from './worktrees.types';

// Settings › Worktrees, the worktrees of the member's Runner (D84): read; listed again and
// one deleted by the Runner, each answered on its own — the page reads the listing again until the
// answer is not awaited.
@TenantController('worktrees')
export class WorktreesController {
  constructor(private readonly worktrees: WorktreesService) {}

  @Get()
  view(@CurrentMemberOf() member: CurrentMember): Promise<WorktreesView> {
    return this.worktrees.view(member);
  }

  @Post('refresh')
  @HttpCode(202)
  refresh(@CurrentMemberOf() member: CurrentMember): Promise<void> {
    return this.worktrees.refresh(member);
  }

  @Delete(':id')
  @HttpCode(202)
  remove(
    @CurrentMemberOf() member: CurrentMember,
    @Param('id', new ZodValidationPipe(worktreeIdSchema)) id: string,
  ): Promise<void> {
    return this.worktrees.remove(member, id);
  }
}
