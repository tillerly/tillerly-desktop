import { Logger } from '@nestjs/common';
import { describe, expect, test } from 'vitest';
import { TenantPeriodicJob } from '../../src/tenancy/tenant-periodic-job';
import type { TenantRef } from '../../src/tenancy/tenancy.interface';

// A background loop run once per organization with work for it (TenantPeriodicJob, D192): each
// organization runs once, in order, with the tick's clock; one that fails is logged
// `<loop>: <tenantId>: <cause>` and the next still runs; a tick that fails before any is logged
// `<loop>: <cause>`.

// A logger that keeps its lines.
class KeptLogger extends Logger {
  readonly lines: string[] = [];

  override error(message: string): void {
    this.lines.push(message);
  }
}

// A loop over the organizations it is given, failing in those it is told to.
class LoopOver extends TenantPeriodicJob {
  protected readonly loopName = 'a-loop';
  readonly logger = new KeptLogger();
  readonly ran: string[] = [];
  readonly clocks: Date[] = [];

  constructor(
    private readonly organizations: () => Promise<readonly TenantRef[]>,
    private readonly failing: ReadonlyMap<string, string>,
  ) {
    super();
  }

  tick(): Promise<void> {
    return this.runTick();
  }

  protected async tenantsWithWork(now: Date): Promise<readonly TenantRef[]> {
    this.clocks.push(now);
    return this.organizations();
  }

  protected async runIn({ tenantId }: TenantRef, now: Date): Promise<void> {
    this.ran.push(tenantId);
    this.clocks.push(now);
    const failure = this.failing.get(tenantId);
    await (failure === undefined ? Promise.resolve() : Promise.reject(new Error(failure)));
  }

  protected causeOf(error: unknown): string {
    return (error as Error).message;
  }
}

const tenants =
  (...ids: string[]) =>
  () =>
    Promise.resolve(ids.map((tenantId) => ({ tenantId })));

describe('TenantPeriodicJob: a loop once per organization with work for it', () => {
  test('Given three organizations and the second failing, when the loop ticks, then each runs once, in order, on one clock, and only the second is logged with its id', async () => {
    // given
    const loop = new LoopOver(tenants('a', 'b', 'c'), new Map([['b', 'boom']]));

    // when
    await loop.tick();

    // then
    expect(loop.ran).toEqual(['a', 'b', 'c']);
    expect(new Set(loop.clocks).size).toBe(1);
    expect(loop.logger.lines).toEqual(['a-loop: b: boom']);
  });

  test('Given the organizations with work unreadable, when the loop ticks, then the tick is logged with the loop name alone and nothing runs', async () => {
    // given
    const loop = new LoopOver(() => Promise.reject(new Error('the database is gone')), new Map());

    // when
    await loop.tick();

    // then
    expect(loop.ran).toEqual([]);
    expect(loop.logger.lines).toEqual(['a-loop: the database is gone']);
  });
});
