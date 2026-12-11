import type { ConnectionState } from '../connection/connection.types';
import type { PairingAsked } from '../control-plane/control-plane.interface';
import type { ConfirmationAsked, ConfirmedLine } from '../confirmations/confirmations.types';
import type { RunningSession } from '../ticket-tools/ticket-tools.interface';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { ControlRouteKey } from './control.types';

// What a status is made of (ControlStatusUtils): the connection, the pairing asked for, the sessions
// running, the control plane its credentials name (null with none), and who the Runner is.
export interface StatusFacts {
  connection: ConnectionState;
  asked: PairingAsked | null;
  sessions: RunningSession[];
  controlPlane: string | null;
  name: string;
  version: string;
  pid: number;
  // The jobs waiting for their machine's confirmation, and the lines it confirmed (D160).
  asking: ConfirmationAsked[];
  confirmed: ConfirmedLine[];
}

// A request of the control socket, as its rules read it.
export interface ControlRequest {
  method: string | undefined;
  path: string;
}

// One route of the control socket: its method and its path, a forget's id its first group.
export interface ControlRoute {
  key: ControlRouteKey;
  method: string;
  path: RegExp;
}

// A request the socket serves: its route, and the id its path names (a forget's), else null.
export interface ControlRouteMatch {
  key: ControlRouteKey;
  id: string | null;
}

// A request the socket serves, as its route's handler takes it.
export interface ControlCall {
  req: IncomingMessage;
  res: ServerResponse;
  id: string | null;
}

// What the control socket answers a request it refuses.
export interface ControlRefusal {
  status: number;
  message: string;
}

// One rule of the control socket: when a request does not meet it, its refusal.
export interface ControlRule {
  holds: (request: ControlRequest) => boolean;
  refusal: ControlRefusal;
}
