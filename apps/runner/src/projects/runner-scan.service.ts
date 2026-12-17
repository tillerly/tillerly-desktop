import { Injectable, Logger } from '@nestjs/common';
import { ErrorUtils } from '../common/utils/error.utils';
import { TextUtils } from '../common/utils/text.utils';
import { SCAN_FAILURE_MAX_CHARS } from '../protocol/projects/projects.constants';
import type { FolderScan } from '../protocol/projects/projects.types';
import { RepositoryScannerUtils } from './utils/repository-scanner.utils';
import { ControlPlane } from '../control-plane/control-plane.port';
import { CoalesceUtils } from '../common/utils/coalesce.utils';
import { ScanForgotten } from './projects.errors';
import type { HeardAsk } from '../connection/connection.interface';

// The listing of its person's repositories folder, on this machine (D85, D179): asked on the
// stream when a tenant's page presses Scan, the folder is read where the person set it, and what it
// holds sent to the control plane with that tenant, which saves it as their projects there. The folder and the folders of the
// member's projects are read from the control plane each time; a folder it cannot list is said, in
// its words. One listing at a time: one asked meanwhile runs after it. Each answer carries the last
// ask of the API it had heard when it started, which the dashboard waits on. A listing the API
// refuses — too large, of a folder the member left, or theirs from their code host now — is answered
// again with the refusal: the member reads why, never that the Runner was silent.
@Injectable()
export class RunnerScanService {
  private readonly logger = new Logger('Runner');
  // The last ask heard on the stream, by the API's clock, and the tenant that asked it.
  private asked: HeardAsk | null = null;
  // Aborted by a revocation: the folder of the person before is not sent.
  private person = new AbortController();
  private readonly scan: () => Promise<void>;

  constructor(
    private readonly api: ControlPlane,
    private readonly scanner: RepositoryScannerUtils,
    private readonly errors: ErrorUtils,
    private readonly text: TextUtils,
    coalesce: CoalesceUtils,
  ) {
    this.scan = coalesce.coalesced(() => this.scanAndSend());
  }

  heard(ask: HeardAsk): void {
    this.asked = ask;
  }

  // Revoked: no ask of the person it was paired to is answered for the next one, one under way
  // included.
  forget(): void {
    this.person.abort(new ScanForgotten());
    this.person = new AbortController();
    this.asked = null;
  }

  // A listing now, sent. A failure to send even the refusal is logged: the API is not reached, and the
  // dashboard says the Runner did not answer.
  async send(): Promise<void> {
    await this.scan().catch((error: unknown) => {
      this.logger.warn(`Could not report the repositories folder: ${this.errors.messageOf(error)}`);
    });
  }

  private async scanAndSend(): Promise<void> {
    const askedAt = this.asked?.askedAt ?? null;
    const tenantId = this.asked?.tenantId ?? null;
    const person = this.person.signal;
    const scan = await this.listing().catch((error: unknown) => this.failureOf(error));
    person.throwIfAborted();
    await this.api.scan({ askedAt, tenantId, scan }).catch((error: unknown) => {
      person.throwIfAborted();
      return this.api.scan({ askedAt, tenantId, scan: this.failureOf(error) });
    });
  }

  // The folder and the folders of the member's projects, read from the control plane, then listed.
  private async listing(): Promise<FolderScan> {
    const { repositoriesFolder, projectPaths } = await this.api.configuration();
    return this.scanner.listed(repositoriesFolder, projectPaths);
  }

  private failureOf(error: unknown): FolderScan {
    return {
      outcome: 'failed',
      message: this.text.cut(this.errors.messageOf(error), SCAN_FAILURE_MAX_CHARS),
    };
  }
}
