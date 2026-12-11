import { Module } from '@nestjs/common';
import { ToolResultUtils } from '../common/utils/tool-result.utils';
import { ControlPlaneModule } from '../control-plane/control-plane.module';
import { PermissionsModule } from '../permissions/permissions.module';
import { ProjectsModule } from '../projects/projects.module';
import { RunningSessionsService } from './running-sessions.service';
import { TicketToolsServer } from './ticket-tools.server';
import { TicketToolsService } from './ticket-tools.service';
import { ToolsAccessUtils } from './utils/tools-access.utils';

// The Runner's server: its tools, what a resolver's session opens, syncs, pushes and removes its
// tickets' repositories with (D24, D86), the relay of every session's calls to the workflow MCP server
// (D94), ask_permission, the permission prompt tool of every session's harness (D154), and the
// sessions it answers, by their run token — LocalRunner holds each while it runs, the worktrees'
// listing reads their slots' folders.
@Module({
  imports: [ProjectsModule, ControlPlaneModule, PermissionsModule],
  providers: [
    RunningSessionsService,
    TicketToolsServer,
    TicketToolsService,
    ToolsAccessUtils,
    ToolResultUtils,
  ],
  exports: [RunningSessionsService, TicketToolsServer],
})
export class TicketToolsModule {}
