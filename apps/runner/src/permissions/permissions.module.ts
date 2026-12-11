import { Module } from '@nestjs/common';
import { ConfirmationsModule } from '../confirmations/confirmations.module';
import { ControlPlaneModule } from '../control-plane/control-plane.module';
import { PermissionRequestsService } from './permission-requests.service';
import { SessionPermissionsService } from './session-permissions.service';
import { OutsideCommandsUtils } from './utils/outside-commands.utils';
import { PermissionAsksUtils } from './utils/permission-asks.utils';

// The Permission requests (D154): what a session asks its member beyond its job — through its harness's
// permission prompt tool (TicketToolsModule serves it) or its proxy (EgressModule, given a callback by
// LocalRunner) —, posted through the outbox and answered on the stream (ConnectionModule hands it the
// answers), a command allowed then confirmed on this machine (ConfirmationsModule, D160). It holds the
// code's fixed limits of what runs outside the sandbox, which a job's Policy meets too
// (SessionsModule).
@Module({
  imports: [ControlPlaneModule, ConfirmationsModule],
  providers: [
    PermissionRequestsService,
    SessionPermissionsService,
    OutsideCommandsUtils,
    PermissionAsksUtils,
  ],
  exports: [PermissionRequestsService, SessionPermissionsService, OutsideCommandsUtils],
})
export class PermissionsModule {}
