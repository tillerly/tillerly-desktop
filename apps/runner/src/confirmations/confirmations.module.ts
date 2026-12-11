import { Module } from '@nestjs/common';
import { ControlPlaneModule } from '../control-plane/control-plane.module';
import { MachineConfirmationsService } from './machine-confirmations.service';
import { MachineKeyService } from './machine-key.service';
import { ConfirmationLinesUtils } from './utils/confirmation-lines.utils';

// The Machine confirmations (D160): what this machine lets its member's Policy run outside the
// sandbox, asked before a job's harness starts (SessionsModule) and answered on the control socket
// (ControlModule), both above it. It reads the pairing its confirmations belong to.
@Module({
  imports: [ControlPlaneModule],
  providers: [MachineConfirmationsService, ConfirmationLinesUtils, MachineKeyService],
  exports: [MachineConfirmationsService],
})
export class ConfirmationsModule {}
