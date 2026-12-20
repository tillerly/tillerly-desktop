import { Module } from '@nestjs/common';
import { HttpControlPlane } from './http/http-control-plane.adapter';
import { ControlPlane } from './control-plane.port';
import { RunnerJournalService } from './outbox/runner-journal.service';
import { RunnerOutboxService } from './outbox/runner-outbox.service';
import { RunnerPairingService } from './pairing/runner-pairing.service';
import { PairingBrowserUtils } from './utils/pairing-browser.utils';
import { PairingStartUtils } from './utils/pairing-start.utils';
import { RunnerCredentialsUtils } from './utils/runner-credentials.utils';
import { SseParserUtils } from './utils/sse-parser.utils';
import { ControlPlaneBodyUtils } from './utils/control-plane-body.utils';

// The Runner's link to its control plane: the port every part of it talks to the API through, bound
// here to its one adapter (HTTP and Server-Sent Events); the credentials its pairing gave it, the
// pairing itself (D75) with the browser it opens on its link and the refusal of a start against
// another control plane, and the outbox of its runs' reports with its journal.
@Module({
  providers: [
    { provide: ControlPlane, useClass: HttpControlPlane },
    SseParserUtils,
    ControlPlaneBodyUtils,
    RunnerCredentialsUtils,
    PairingStartUtils,
    PairingBrowserUtils,
    RunnerPairingService,
    RunnerOutboxService,
    RunnerJournalService,
  ],
  exports: [
    ControlPlane,
    RunnerCredentialsUtils,
    RunnerPairingService,
    RunnerOutboxService,
    RunnerJournalService,
  ],
})
export class ControlPlaneModule {}
