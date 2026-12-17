import { Injectable } from '@nestjs/common';
import { assertNoRefusal } from '../../common/assert';
import type { DomainError } from '../../common/domain-error';
import { API_READY_MS, START_SAID } from './api-service.constants';
import { ApiStartFailed } from './api-service.errors';
import type { ChildEnd, ServiceChild, ServiceChildSpec } from './api-service.interface';
import type { ChildWait } from './api-service.types';
import { ApiProcess } from './api-process.port';
import { ApiPortUtils } from './utils/api-port.utils';
import { ApiStartRulesUtils } from './utils/api-start-rules.utils';
import { ServiceChildUtils } from './utils/service-child.utils';

// The API run by its service: its bundle as the service's child, ready once its port takes a
// connection — Nest listens only once every module started —, stopped by SIGTERM.
@Injectable()
export class ProcessApi extends ApiProcess {
  private running: ServiceChild | null = null;
  // The stop under way, which everyone who asks one waits for: the API's ends before PostgreSQL's starts.
  private stopping: Promise<void> | null = null;

  private readonly refusals: Readonly<
    Record<ChildWait, (child: ServiceChild) => DomainError | null>
  > = {
    ready: () => null,
    ended: (child) =>
      new ApiStartFailed(
        'api',
        this.rules.firstLineOf(child.output()) || START_SAID.apiEnded(null),
      ),
    timeout: () => new ApiStartFailed('api', START_SAID.apiSlow),
  };

  constructor(
    private readonly children: ServiceChildUtils,
    private readonly ports: ApiPortUtils,
    private readonly rules: ApiStartRulesUtils,
  ) {
    super();
  }

  async start(spec: ServiceChildSpec, port: number): Promise<void> {
    const child = this.children.start(spec);
    this.running = child;
    const wait = await this.children.until(child, () => this.ports.answers(port), API_READY_MS);
    assertNoRefusal(this.refusals[wait](child));
  }

  ended(): Promise<ChildEnd> {
    return this.running?.ended ?? new Promise<ChildEnd>(() => undefined);
  }

  stop(): Promise<void> {
    this.stopping ??= this.stopRunning().finally(() => {
      this.stopping = null;
    });
    return this.stopping;
  }

  private async stopRunning(): Promise<void> {
    const running = this.running;
    this.running = null;
    await (running === null ? Promise.resolve() : this.children.stop(running, 'SIGTERM'));
  }
}
