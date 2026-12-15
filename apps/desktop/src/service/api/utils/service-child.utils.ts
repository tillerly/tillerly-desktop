import { Injectable } from '@nestjs/common';
import { spawn } from 'node:child_process';
import { PauseUtils } from '../../../common/utils/pause.utils';
import { STOP_GRACE_MS, WAIT_POLL_MS } from '../api-service.constants';
import type {
  ChildEnd,
  ChildWaitFacts,
  ChildWaitRule,
  ServiceChild,
  ServiceChildSpec,
} from '../api-service.interface';
import type { ChildWait } from '../api-service.types';

// The children of the API's service: PostgreSQL and the API, each started with the environment
// built for it, its output written to the service's log (launchd's file, systemd's journal) and kept
// for the first line of a failure; waited for until it is ready, ends or takes too long; stopped by a
// signal, then killed if it outlives the grace.
@Injectable()
export class ServiceChildUtils {
  // A child ready is ready though it ended since; one that ended is not waited for longer.
  private readonly waits: readonly ChildWaitRule[] = [
    { holds: (facts) => facts.ready, wait: 'ready' },
    { holds: (facts) => facts.ended, wait: 'ended' },
    { holds: (facts) => facts.late, wait: 'timeout' },
  ];

  constructor(private readonly pause: PauseUtils) {}

  start(spec: ServiceChildSpec): ServiceChild {
    const child = spawn(spec.file, spec.args, { env: spec.env, stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks: Buffer[] = [];
    const keep = (chunk: Buffer): void => {
      chunks.push(chunk);
      process.stderr.write(chunk);
    };
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    const ended = new Promise<ChildEnd>((resolve) => {
      child.once('error', () => resolve({ code: null }));
      child.once('exit', (code) => resolve({ code }));
    });
    return { process: child, ended, output: () => Buffer.concat(chunks).toString('utf8') };
  }

  // Until ready says so, the child ends, or the time is out.
  async until(
    child: ServiceChild,
    ready: () => Promise<boolean>,
    timeoutMs: number,
  ): Promise<ChildWait> {
    const seen = { ended: false };
    void child.ended.then(() => {
      seen.ended = true;
    });
    const deadline = Date.now() + timeoutMs;
    const look = async (): Promise<ChildWait | null> =>
      this.waitOf({ ready: await ready(), ended: seen.ended, late: Date.now() > deadline });
    let wait = await look();
    while (wait === null) {
      await this.pause.for(WAIT_POLL_MS);
      wait = await look();
    }
    return wait;
  }

  // The first of ready, ended and late that holds; none, the wait goes on.
  waitOf(facts: ChildWaitFacts): ChildWait | null {
    return this.waits.find((rule) => rule.holds(facts))?.wait ?? null;
  }

  // A signal, the end awaited; still there after the grace, killed.
  async stop(child: ServiceChild, signal: NodeJS.Signals): Promise<void> {
    child.process.kill(signal);
    const ended = await Promise.race([
      child.ended.then(() => true),
      this.pause.for(STOP_GRACE_MS).then(() => false),
    ]);
    if (!ended) {
      child.process.kill('SIGKILL');
      await child.ended;
    }
  }
}
