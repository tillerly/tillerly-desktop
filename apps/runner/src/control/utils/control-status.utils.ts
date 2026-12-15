import { Injectable } from '@nestjs/common';
import type { PairingAsked } from '../../control-plane/control-plane.interface';
import type { RunningSession } from '../../ticket-tools/ticket-tools.interface';
import { CONTROL_EVENT } from '../../protocol/control/control.constants';
import type { StatusFacts } from '../control.interface';
import type {
  RunnerConnection,
  RunnerPairingStatus,
  RunnerSessionStatus,
  RunnerStatus,
} from '../../protocol/control/control.types';

// The status the control socket answers (D157), from what the Runner's parts say, and the event
// of GET /watch that carries it. A pairing asked for is said not paired, whatever the connection was:
// it asks because it has no credentials.
@Injectable()
export class ControlStatusUtils {
  statusOf(facts: StatusFacts): RunnerStatus {
    return {
      connection: this.connectionOf(facts),
      controlPlane: facts.controlPlane ?? facts.asked?.controlPlane ?? null,
      name: facts.name,
      version: facts.version,
      pid: facts.pid,
      sessions: facts.sessions.map((session) => this.sessionOf(session)),
      pairing: this.pairingOf(facts.asked),
      asking: facts.asking,
      confirmed: facts.confirmed,
    };
  }

  eventOf(status: RunnerStatus): string {
    return `event: ${CONTROL_EVENT}\ndata: ${JSON.stringify(status)}\n\n`;
  }

  private connectionOf(facts: StatusFacts): RunnerConnection {
    return facts.asked === null ? facts.connection : 'not_paired';
  }

  private sessionOf(session: RunningSession): RunnerSessionStatus {
    return {
      runId: session.runId,
      tickets: session.tickets.map((ticket) => ticket.key),
      tenant: session.tenant,
    };
  }

  private pairingOf(asked: PairingAsked | null): RunnerPairingStatus | null {
    return asked && { code: asked.code, approveUrl: asked.approveUrl };
  }
}
