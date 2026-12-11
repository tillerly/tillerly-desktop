import { Module } from '@nestjs/common';
import { ControlPlaneModule } from '../control-plane/control-plane.module';
import { ProjectsModule } from '../projects/projects.module';
import { TicketToolsModule } from '../ticket-tools/ticket-tools.module';
import { AutoResolverWorktreeStrategy } from './auto-resolver-worktree.strategy';
import { RunnerWorktreesService } from './runner-worktrees.service';
import { TicketWorktreeStrategy } from './ticket-worktree.strategy';
import { WorktreeListingService } from './worktree-listing.service';
import { WorktreeGitUtils } from './utils/worktree-git.utils';
import { WorktreePlacesUtils } from './utils/worktree-places.utils';

// The Runner's worktrees, listed and deleted when its member asks (D84): one strategy per
// layout beside a clone, the slots' folders a session runs in read from the running sessions.
@Module({
  imports: [ControlPlaneModule, ProjectsModule, TicketToolsModule],
  providers: [
    RunnerWorktreesService,
    WorktreeListingService,
    TicketWorktreeStrategy,
    AutoResolverWorktreeStrategy,
    WorktreeGitUtils,
    WorktreePlacesUtils,
  ],
  exports: [RunnerWorktreesService],
})
export class WorktreesModule {}
