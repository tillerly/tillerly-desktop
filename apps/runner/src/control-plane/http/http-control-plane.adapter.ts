import { Injectable } from '@nestjs/common';
import { assertFound } from '../../common/assert';
import type {
  RunnerConfiguration,
  RunnerHarnessesBody,
  RunnerHelloBody,
  RunnerScanBody,
  RunnerUsageBody,
} from '../../protocol/runs/remote-runner/remote-runner.types';
import { runnerConfigurationSchema } from '../../protocol/runs/remote-runner/remote-runner.validators';
import type {
  ClaimPairingBody,
  PairingClaimAnswer,
  PairingRequestAnswer,
  RequestPairingBody,
} from '../../protocol/runners/runners.types';
import {
  pairingClaimAnswerSchema,
  pairingRequestAnswerSchema,
} from '../../protocol/runners/runners.validators';
import { POST_ANSWERS, RUNNER_REQUEST_TIMEOUT_MS } from '../control-plane.constants';
import type { RunnerWorktreesBody } from '../../protocol/worktrees/worktrees.types';
import { ApiRefused, RunnerNotPairedHere } from '../control-plane.errors';
import type { ControlPlaneEvent, RelayAnswer, RelayedCall } from '../control-plane.interface';
import { ControlPlane } from '../control-plane.port';
import type { PostOutcome, RunReport } from '../control-plane.types';
import type { RunnerCredentials } from '../../protocol/control/control.types';
import { SseParserUtils } from '../utils/sse-parser.utils';
import { ControlPlaneBodyUtils } from '../utils/control-plane-body.utils';
import { RunnerCredentialsUtils } from '../utils/runner-credentials.utils';
import {
  API_PREFIX,
  MCP_PATH,
  RUN_TOKEN_HEADER,
  RUNNER_PATH,
  RUNNER_ROUTES,
  RUN_REPORTS,
} from '../../protocol/runs/remote-runner/remote-runner.constants';
import { BearerUtils } from '../../common/utils/bearer.utils';

// The ControlPlane over HTTP: <url>/api/runner, and <url>/mcp for the calls it relays (D94), every
// request with the token its pairing gave it, both read from its credentials before each request, every body JSON, the events a Server-Sent
// Events stream (SseParserUtils); before it is paired, the two requests of its pairing, to the control
// plane it was started with (D75). What the API answers is parsed here; what the Runner sends is never
// logged (a job carries credentials and the run token), and holds no null character, which the API
// refuses (ControlPlaneBodyUtils).
@Injectable()
export class HttpControlPlane extends ControlPlane {
  constructor(
    private readonly credentials: RunnerCredentialsUtils,
    private readonly bearer: BearerUtils,
    private readonly sse: SseParserUtils,
    private readonly bodies: ControlPlaneBodyUtils,
  ) {
    super();
  }

  // Where the Runner connects, for its logs: the control plane it paired with, if it did.
  where(): string {
    return this.credentials.read()?.url ?? 'the control plane';
  }

  // Asks to be paired: the code to print, the link of the dashboard, the secret to ask with.
  async requestPairing(url: string, body: RequestPairingBody): Promise<PairingRequestAnswer> {
    return pairingRequestAnswerSchema.parse(await this.pairing(url, [], body));
  }

  // Whether its member approved it yet; once they did, its token, given once.
  async claimPairing(url: string, body: ClaimPairingBody): Promise<PairingClaimAnswer> {
    return pairingClaimAnswerSchema.parse(await this.pairing(url, [RUNNER_ROUTES.claim], body));
  }

  // The stream of the API's events, open until either side closes it. Throws when the API cannot be
  // reached or refuses (another Runner of the member is connected; not paired; revoked).
  async events(signal: AbortSignal): Promise<AsyncIterable<ControlPlaneEvent[]>> {
    const paired = this.paired();
    const response = await fetch(`${this.baseOf(paired)}/${RUNNER_ROUTES.events}`, {
      headers: { Authorization: this.authorizationOf(paired), Accept: 'text/event-stream' },
      signal,
    });
    await this.assertOk(response);
    // Its reader is taken now, not at the first read, which waits for the hello and its check of the
    // harnesses: fetch cancels the body of a Response collected while its stream is not locked, and
    // the stream would close under the Runner before its hello.
    return this.eventsOf(
      assertFound(
        response.body,
        () => new ApiRefused(response.status, null, 'no stream'),
      ).getReader(),
    );
  }

  async hello(body: RunnerHelloBody): Promise<void> {
    await this.assertOk(await this.send(RUNNER_ROUTES.hello, body));
  }

  // What it found of the harnesses on its machine.
  async harnesses(body: RunnerHarnessesBody): Promise<void> {
    await this.assertOk(await this.send(RUNNER_ROUTES.harnesses, body));
  }

  // What it read of the plan usage of a harness's account.
  async usage(body: RunnerUsageBody): Promise<void> {
    await this.assertOk(await this.send(RUNNER_ROUTES.usage, body));
  }

  // What it found in its member's repositories folder.
  async scan(body: RunnerScanBody): Promise<void> {
    await this.assertOk(await this.send(RUNNER_ROUTES.scan, body));
  }

  // Its worktrees as it listed them now, and the ask it answers.
  async worktrees(body: RunnerWorktreesBody): Promise<void> {
    await this.assertOk(await this.send(RUNNER_ROUTES.worktrees, body));
  }

  // The settings of its member the Runner reads from the control plane (D56).
  async configuration(): Promise<RunnerConfiguration> {
    const paired = this.paired();
    const response = await fetch(`${this.baseOf(paired)}/${RUNNER_ROUTES.configuration}`, {
      headers: { Authorization: this.authorizationOf(paired) },
      signal: AbortSignal.timeout(RUNNER_REQUEST_TIMEOUT_MS),
    });
    await this.assertOk(response);
    const body: unknown = await response.json();
    return runnerConfigurationSchema.parse(body);
  }

  // A report of a run: never throws, the outbox decides from the outcome.
  async report(runId: string, report: RunReport, body: object): Promise<PostOutcome> {
    const path = `${RUNNER_ROUTES.runs}/${encodeURIComponent(runId)}/${RUN_REPORTS[report]}`;
    try {
      const { status } = await this.send(path, body);
      return POST_ANSWERS.find((answer) => answer.holds(status))?.outcome ?? 'failed';
    } catch {
      return 'failed';
    }
  }

  // A session's call to the workflow MCP server, with this Runner's token and the run's (D94): its
  // answer as it came, whatever its status — the session's MCP client reads it. Its body is the
  // session's own, sent as it came: a null character in it is the API's to refuse, as for any caller.
  async relay({ runToken, body, headers, signal }: RelayedCall): Promise<RelayAnswer> {
    const paired = this.paired();
    const response = await fetch(`${paired.url}/${MCP_PATH}`, {
      method: 'POST',
      // The session's headers, a dictionary, then the Runner's, which win.
      headers: Object.fromEntries(
        Object.entries(headers).concat([
          ['Authorization', this.authorizationOf(paired)],
          [RUN_TOKEN_HEADER, runToken],
          ['Content-Type', 'application/json'],
        ]),
      ),
      body,
      signal,
    });
    return {
      status: response.status,
      contentType: response.headers.get('content-type'),
      body: await response.text(),
    };
  }

  // The events of the stream, chunk by chunk, as the parser completes them: a chunk may end anywhere —
  // the rest is kept for the next one — and a character split between two chunks waits for the second.
  private async *eventsOf(
    reader: ReadableStreamDefaultReader<Uint8Array>,
  ): AsyncGenerator<ControlPlaneEvent[]> {
    const decoder = new TextDecoder();
    let rest = '';
    for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
      const parsed = this.sse.parse(`${rest}${decoder.decode(chunk.value, { stream: true })}`);
      rest = parsed.rest;
      yield parsed.events;
    }
  }

  private send(path: string, body: object): Promise<Response> {
    const paired = this.paired();
    return fetch(`${this.baseOf(paired)}/${path}`, {
      method: 'POST',
      headers: { Authorization: this.authorizationOf(paired), 'Content-Type': 'application/json' },
      body: this.bodies.sentOf(body),
      signal: AbortSignal.timeout(RUNNER_REQUEST_TIMEOUT_MS),
    });
  }

  // A request of the pairing, which needs no credentials: its answer, untyped until parsed.
  private async pairing(url: string, path: readonly string[], body: object): Promise<unknown> {
    const route = [API_PREFIX, RUNNER_PATH, RUNNER_ROUTES.pairings].concat(path).join('/');
    const response = await fetch(`${url}/${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: this.bodies.sentOf(body),
      signal: AbortSignal.timeout(RUNNER_REQUEST_TIMEOUT_MS),
    });
    await this.assertOk(response);
    return response.json();
  }

  private paired(): RunnerCredentials {
    return assertFound(
      this.credentials.read(),
      () => new RunnerNotPairedHere(this.credentials.path),
    );
  }

  private baseOf({ url }: RunnerCredentials): string {
    return `${url}/${API_PREFIX}/${RUNNER_PATH}`;
  }

  // The value of the Authorization header of a request: the Runner's token.
  private authorizationOf({ token }: RunnerCredentials): string {
    return this.bearer.headerOf(token);
  }

  // A refusal says its code and message; its body is read only to say so, and one that is no refusal
  // of the API's (a proxy's page) says none.
  private async assertOk(response: Response): Promise<void> {
    if (response.ok) {
      return;
    }
    const refusal = this.bodies.refusalOf(await response.text());
    throw new ApiRefused(
      response.status,
      refusal?.code ?? null,
      refusal === null ? 'no reason given' : `${refusal.code} ${refusal.message}`,
    );
  }
}
