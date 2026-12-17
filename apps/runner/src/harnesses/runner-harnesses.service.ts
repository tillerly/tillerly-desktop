import { Inject, Injectable, Logger } from '@nestjs/common';
import { assertFound } from '../common/assert';
import { ErrorUtils } from '../common/utils/error.utils';
import { RUNNER_CONFIG } from '../config/config.constants';
import type { RunnerConfig } from '../config/config.interface';
import { HarnessAdapters } from './harness-adapters';
import { HarnessBinaries } from './harness-binaries.port';
import { LOGIN_HAS_PLAN } from '../protocol/harnesses/harnesses.constants';
import { HarnessBinaryNotFound, HarnessesForgotten, HarnessUsageNotTold } from './harnesses.errors';
import type { HarnessReport, HarnessUsageReport } from '../protocol/harnesses/harnesses.types';
import type { HarnessRequest } from '../protocol/runners/runners.types';
import { ControlPlane } from '../control-plane/control-plane.port';
import type { HarnessCheckRun } from './harnesses.interface';
import type { ConfiguredHarness } from './harnesses.types';
import { CoalesceUtils } from '../common/utils/coalesce.utils';
import { HarnessReportBoundsUtils } from './utils/harness-report-bounds.utils';

// What this Runner tells the control plane of the harnesses on its machine (D57, D73): for
// each one its member has, where its CLI is, whether it starts and is logged in with the login its
// member set (with an API key, the API judges the key), and the MCP servers it authorizes;
// and the plan usage of each account it can read. A check runs `claude mcp list`, which asks
// every server (about 10 s): a hello sends the last report — only the first hello of a process waits
// for one — and a new check follows every hello. One check and one reading at a time: one asked
// meanwhile runs after it, with what changed since. Each answer carries the last ask of the API it
// had heard when it started, which the dashboard waits on.
@Injectable()
export class RunnerHarnessesService {
  private readonly logger = new Logger('Runner');
  // The last report, for a hello: none before the first check, nor after the Runner was revoked.
  private last: HarnessReport[] | null = null;
  // The last ask of each kind heard on the stream, by the API's clock.
  private asks: Record<HarnessRequest, Date | null> = { check: null, usage: null };
  // Aborted by a revocation: what was read for the member before is neither kept nor sent.
  private member = new AbortController();
  private readonly check: () => Promise<HarnessCheckRun>;
  private readonly read: () => Promise<void>;

  constructor(
    private readonly api: ControlPlane,
    private readonly registry: HarnessAdapters,
    private readonly binaries: HarnessBinaries,
    private readonly errors: ErrorUtils,
    private readonly bounds: HarnessReportBoundsUtils,
    coalesce: CoalesceUtils,
    @Inject(RUNNER_CONFIG) private readonly config: RunnerConfig,
  ) {
    this.check = coalesce.coalesced(() => this.checkAll());
    this.read = coalesce.coalesced(() => this.readAll());
  }

  // What a hello carries: the last report, or a first one now.
  async latest(): Promise<HarnessReport[]> {
    return this.last ?? (await this.check()).reports;
  }

  // What the API asked on the stream, and when: the next answer follows it.
  heard(request: HarnessRequest, askedAt: Date): void {
    this.asks = { ...this.asks, [request]: askedAt };
  }

  // Revoked: nothing checked for the member it was paired to is told the next one, a check or a
  // reading under way included.
  forget(): void {
    this.member.abort(new HarnessesForgotten());
    this.member = new AbortController();
    this.last = null;
    this.asks = { check: null, usage: null };
  }

  // A check now, sent (a check event, after a hello, every RUNNER_REPORT_EVERY_MS). A failure is
  // logged: the next one sends it again.
  async sendReport(): Promise<void> {
    const member = this.member.signal;
    try {
      const { reports, askedAt } = await this.check();
      member.throwIfAborted();
      await this.api.harnesses({ harnesses: reports, askedAt });
    } catch (error) {
      this.logger.warn(`Could not report the harnesses: ${this.errors.messageOf(error)}`);
    }
  }

  // The plan usage of each harness logged in with a login that has a plan, read and sent (a usage
  // event, after a hello, every RUNNER_REPORT_EVERY_MS). A failure is logged, each harness's apart.
  async sendUsage(): Promise<void> {
    await this.read().catch((error: unknown) => {
      this.logger.warn(`Could not read the plan usage: ${this.errors.messageOf(error)}`);
    });
  }

  // The harnesses its member has that this Runner can run, each with the path and the login they set.
  private async checkAll(): Promise<HarnessCheckRun> {
    const askedAt = this.asks.check;
    const member = this.member.signal;
    const reports = await Promise.all(
      (await this.configured()).map((harness) => this.checkOne(harness)),
    );
    member.throwIfAborted();
    this.last = reports;
    return { reports, askedAt };
  }

  private async readAll(): Promise<void> {
    const askedAt = this.asks.usage;
    const member = this.member.signal;
    const readable = (await this.configured()).filter(
      (harness) =>
        LOGIN_HAS_PLAN[harness.authMode] && this.registry.get(harness.key).readUsage !== undefined,
    );
    for (const harness of readable) {
      await this.sendReading(harness, askedAt, member);
    }
  }

  private async configured(): Promise<ConfiguredHarness[]> {
    const { harnesses } = await this.api.configuration();
    return harnesses.filter((harness) => this.registry.has(harness.key));
  }

  // A CLI that is not found, or a check that fails, is what the report says: the servers are then not
  // listed (null), and the API keeps the ones reported before. Each is cut to what the API accepts.
  private async checkOne(harness: ConfiguredHarness): Promise<HarnessReport> {
    const checkedAt = new Date().toISOString();
    const report = await this.checked(harness, checkedAt).catch(
      (error: unknown): HarnessReport => ({
        key: harness.key,
        binaryPath: null,
        version: null,
        ok: false,
        message: this.errors.messageOf(error),
        servers: null,
        checkedAt,
      }),
    );
    return this.bounds.report(report);
  }

  private async checked(harness: ConfiguredHarness, checkedAt: string): Promise<HarnessReport> {
    const adapter = this.registry.get(harness.key);
    const binaryPath = assertFound(
      await this.binaries.find(harness.key),
      () => new HarnessBinaryNotFound(harness.key),
    );
    const [check, servers] = await Promise.all([
      adapter.check({ binaryPath, authMode: harness.authMode }),
      adapter.listServers(binaryPath).catch((error: unknown) => {
        this.logger.warn(
          `Could not list the MCP servers of ${harness.key}: ${this.errors.messageOf(error)}`,
        );
        return null;
      }),
    ]);
    return {
      key: harness.key,
      binaryPath,
      version: check.version ?? null,
      ok: check.ok,
      message: check.message,
      servers,
      checkedAt,
    };
  }

  // One harness's reading: what it read, or why it could not.
  private async sendReading(
    harness: ConfiguredHarness,
    askedAt: Date | null,
    member: AbortSignal,
  ): Promise<void> {
    try {
      const reading = this.bounds.reading(await this.readingOf(harness));
      member.throwIfAborted();
      await this.api.usage({ key: harness.key, askedAt, reading });
    } catch (error) {
      this.logger.warn(
        `Could not report the plan usage of ${harness.key}: ${this.errors.messageOf(error)}`,
      );
    }
  }

  private async readingOf(harness: ConfiguredHarness): Promise<HarnessUsageReport['reading']> {
    try {
      const adapter = this.registry.get(harness.key);
      const binaryPath = assertFound(
        await this.binaries.find(harness.key),
        () => new HarnessBinaryNotFound(harness.key),
      );
      // Read in the Runner's data folder: never in a repository.
      const reading = await assertFound(
        adapter.readUsage?.({ binaryPath, cwd: this.config.dataDir }),
        () => new HarnessUsageNotTold(harness.key),
      );
      return { outcome: 'ok', ...reading };
    } catch (error) {
      return { outcome: 'error', message: this.errors.messageOf(error) };
    }
  }
}
