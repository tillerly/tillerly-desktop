import { Inject, Injectable } from '@nestjs/common';
import { BlockList, type Server } from 'node:net';
import { assertFound } from '../common/assert';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { ErrorUtils } from '../common/utils/error.utils';
import type { SandboxMode, SandboxReport } from '../protocol/sandbox/sandbox.types';
import { EgressNotOpen, EgressNotStarted } from './egress.errors';
import type { EgressHandle, EgressOpening, EgressSession } from './egress.interface';
import { EgressProxyServer } from './egress-proxy.server';
import { DestinationsUtils } from './utils/destinations.utils';

// The egress of the sessions the Runner runs (D133): a proxy of its own for each confined session,
// opened before its harness starts and closed once it is over, whose port the harness's sandbox lets
// its commands out to; none for a session whose sandbox reaches no host (the planner's) or that
// runs no command. Closing it reports the session's sandbox and its destinations, sent with its result.
@Injectable()
export class EgressService {
  private readonly sessions = new Map<string, EgressSession>();
  // Which sandbox goes through a proxy.
  private readonly servers: Record<
    SandboxMode,
    (session: EgressSession) => Promise<Server | null>
  > = {
    confined: (session) => this.listen(session),
    read_only: () => Promise.resolve(null),
    none: () => Promise.resolve(null),
  };

  constructor(
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
    private readonly proxy: EgressProxyServer,
    private readonly destinations: DestinationsUtils,
    private readonly errors: ErrorUtils,
  ) {}

  // A proxy that cannot listen fails the session before its harness starts.
  async open({
    runId,
    mode,
    unreachableHosts,
    allowedDestinations,
    onRefused,
    asking,
  }: EgressOpening): Promise<EgressHandle> {
    const session: EgressSession = {
      mode,
      server: null,
      sockets: new Set(),
      book: this.destinations.bookOf(),
      unreachableHosts,
      allowedDestinations,
      closedPorts: [this.localApiPort()],
      // Filled by the proxy as it opens.
      unreachableAddresses: new BlockList(),
      onRefused,
      asking,
      told: new Set(),
    };
    session.server = await this.servers[mode](session);
    this.sessions.set(runId, session);
    return { port: this.proxy.portOf(session.server) };
  }

  // Every connection of the session ended, its listener closed, and what it counted reported.
  async close(runId: string): Promise<SandboxReport> {
    const session = assertFound(this.sessions.get(runId), () => new EgressNotOpen(runId));
    this.sessions.delete(runId);
    await this.proxy.close(session);
    return this.destinations.reportOf(session.book, session.mode);
  }

  // The port of this machine's API, which no destination rule opens: a session never reaches
  // the API it reports to.
  private localApiPort(): number {
    return Number(new URL(this.config.localApiUrl).port);
  }

  private async listen(session: EgressSession): Promise<Server> {
    try {
      return await this.proxy.listen(session);
    } catch (error: unknown) {
      throw new EgressNotStarted(this.errors.messageOf(error));
    }
  }
}
