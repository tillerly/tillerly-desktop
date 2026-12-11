import { type DynamicModule, Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { RunnerCommonModule } from '../common/runner-common.module';
import type { RunnerStartOptions } from '../config/config.interface';
import { RunnerConfigModule } from '../config/config.module';
import { ConnectionModule } from '../connection/connection.module';
import { ControlModule } from '../control/control.module';

// The Runner process: what runs a job on this machine, and its connection to the API. No database:
// nothing here imports Prisma. Two listeners: on 127.0.0.1, the MCP server of its tools, for its
// sessions (TicketToolsServer); on a Unix socket of its data directory, its state, for its Runner app
// (ControlServer, D157). Its domains are modules of their own — control-plane, connection, sessions,
// harnesses, projects, ticket-tools, worktrees —, which the connection imports, and control above
// them: this module only wires the process, its configuration and its global helpers.
@Module({
  imports: [RunnerCommonModule, ScheduleModule.forRoot(), ConnectionModule, ControlModule],
})
export class RunnerModule {
  // The Runner as it was started: the control plane it asks to be paired with, its machine's name.
  static startedWith(options: RunnerStartOptions): DynamicModule {
    return {
      module: RunnerModule,
      imports: [RunnerConfigModule.startedWith(options)],
    };
  }
}
