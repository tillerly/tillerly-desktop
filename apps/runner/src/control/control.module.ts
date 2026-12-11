import { Module } from '@nestjs/common';
import { ConfirmationsModule } from '../confirmations/confirmations.module';
import { ConnectionModule } from '../connection/connection.module';
import { ControlPlaneModule } from '../control-plane/control-plane.module';
import { TicketToolsModule } from '../ticket-tools/ticket-tools.module';
import { ControlServer } from './control.server';
import { RunnerStatusService } from './runner-status.service';
import { ControlAccessUtils } from './utils/control-access.utils';
import { ControlSocketUtils } from './utils/control-socket.utils';
import { ControlStatusUtils } from './utils/control-status.utils';

// What the Runner tells its machine (D157): its state on a Unix socket, for its Runner app. Above
// the parts it reads — the connection, the pairing, the sessions running —, none of which imports it.
@Module({
  imports: [ConfirmationsModule, ConnectionModule, ControlPlaneModule, TicketToolsModule],
  providers: [
    RunnerStatusService,
    ControlServer,
    ControlStatusUtils,
    ControlAccessUtils,
    ControlSocketUtils,
  ],
})
export class ControlModule {}
