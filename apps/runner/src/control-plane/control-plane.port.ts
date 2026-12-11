import type {
  RunnerConfiguration,
  RunnerHarnessesBody,
  RunnerHelloBody,
  RunnerScanBody,
  RunnerUsageBody,
} from '../protocol/runs/remote-runner/remote-runner.types';
import type {
  ClaimPairingBody,
  PairingClaimAnswer,
  PairingRequestAnswer,
  RequestPairingBody,
} from '../protocol/runners/runners.types';
import type { RunnerWorktreesBody } from '../protocol/worktrees/worktrees.types';
import type { ControlPlaneEvent, RelayAnswer, RelayedCall } from './control-plane.interface';
import type { PostOutcome, RunReport } from './control-plane.types';

// The Runner's edge to its control plane, the port every part of it talks to the API through: the
// pairing, the events the API pushes, the hello, the reports of its harnesses, its folder and its
// worktrees, the configuration of its member, the reports of its runs, and its sessions' calls to the
// workflow MCP server it relays (D94). HttpControlPlane is the one adapter (HTTP and Server-Sent
// Events, under /api/runner, and /mcp); another transport is another adapter,
// bound in ControlPlaneModule, and nothing that injects this changes. What the Runner sends is never
// logged: a job carries credentials and the run token.
export abstract class ControlPlane {
  // Where the Runner connects, for its logs: the control plane it paired with, if it did.
  abstract where(): string;

  // Asks to be paired: the code to print, the link of the dashboard, the secret to ask with.
  abstract requestPairing(url: string, body: RequestPairingBody): Promise<PairingRequestAnswer>;

  // Whether its member approved it yet; once they did, its token, given once.
  abstract claimPairing(url: string, body: ClaimPairingBody): Promise<PairingClaimAnswer>;

  // The events the API pushes, open until either side closes it: each delivery is the events it
  // completed — none for a keep-alive, a sign of life all the same. Throws when the API cannot be
  // reached or refuses (another Runner of the member is connected; not paired; revoked).
  abstract events(signal: AbortSignal): Promise<AsyncIterable<ControlPlaneEvent[]>>;

  abstract hello(body: RunnerHelloBody): Promise<void>;

  // What it found of the harnesses on its machine.
  abstract harnesses(body: RunnerHarnessesBody): Promise<void>;

  // What it read of the plan usage of a harness's account.
  abstract usage(body: RunnerUsageBody): Promise<void>;

  // What it found in its member's repositories folder.
  abstract scan(body: RunnerScanBody): Promise<void>;

  // Its worktrees as it listed them now, and the ask it answers.
  abstract worktrees(body: RunnerWorktreesBody): Promise<void>;

  // The settings of its member the Runner reads from the control plane (D56).
  abstract configuration(): Promise<RunnerConfiguration>;

  // A report of a run: never throws, the outbox decides from the outcome.
  abstract report(runId: string, report: RunReport, body: object): Promise<PostOutcome>;

  // A session's call to the workflow MCP server, with this Runner's token beside the run's (D94):
  // whatever the control plane answers. Throws when it cannot be reached.
  abstract relay(call: RelayedCall): Promise<RelayAnswer>;
}
