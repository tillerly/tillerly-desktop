import type { ServerResponse } from 'node:http';
import type { RunnerEventType } from '@tillerly/runner/protocol/runs/remote-runner/remote-runner.types';

// A Runner asking to be paired (D75): the code it prints, the secret it asks with, the name it gave
// itself and when; once a person approved the code, whose it is and the token it is given once.
export interface FakePairing {
  code: string;
  secret: string;
  name: string;
  askedAt: string;
  approvedBy: string | null;
  token: string | null;
}

// A paired Runner: a person's, by the token it calls with; its machine's name, when it was
// paired and last seen, what its last hello said.
export interface PairedRunner {
  token: string;
  userId: string;
  name: string;
  pairedAt: string;
  lastSeenAt: string | null;
  version: string | null;
}

// A Runner's open stream of events: whose, and where its events are written.
export interface OpenStream {
  userId: string;
  response: ServerResponse;
  greeted: boolean;
}

// A person's approval of a code (PUT /api/runners/mine): whether it replaces the Runner of another
// machine of theirs, and the control plane's URL its view names.
export interface PairingApproval {
  userId: string;
  code: string;
  replace: boolean;
  controlPlaneUrl: string;
}

// One event of a stream, by its SSE name, and its JSON data.
export interface StreamEvent {
  type: RunnerEventType;
  data: object;
}

// What waits for a person in one tenant of theirs when their Runner app opens its stream (D161):
// the API sends one summary per tenant with something waiting.
export interface ExampleWaiting {
  tenantId: string;
  count: number;
}
