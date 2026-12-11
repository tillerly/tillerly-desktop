import { describe, expect, test } from 'vitest';
import type { MachineConfirmationsService } from '../../src/confirmations/machine-confirmations.service';
import { RUNNER_CAPABILITIES } from '../../src/connection/connection.constants';
import type { HeldRunsService } from '../../src/connection/held-runs.service';
import { RunnerEventsService } from '../../src/connection/runner-events.service';
import type { JobReadingUtils } from '../../src/connection/utils/job-reading.utils';
import type { HarnessPermissionPrompt } from '../../src/harnesses/harnesses.interface';
import type { RunnerHarnessesService } from '../../src/harnesses/runner-harnesses.service';
import type { RunnerScanService } from '../../src/projects/runner-scan.service';
import type { LocalRunner } from '../../src/sessions/local-runner.service';
import type { RunnerWorktreesService } from '../../src/worktrees/runner-worktrees.service';
import { permissionSessionOf, permissionsOver, until } from '../permissions/permission-fixtures';

// The member's answer to a Permission request, as the stream pushes it (D154): handed to the
// session waiting for it, applied once — sent again at every hello for the runs still held —, and a
// Runner that says in its hello it takes them.
const eventsOver = () => {
  const permissions = permissionsOver({} as MachineConfirmationsService);
  const told: string[] = [];
  permissions.requests.open(
    permissionSessionOf({} as HarnessPermissionPrompt, told, new AbortController().signal),
  );
  const events = new RunnerEventsService(
    {} as HeldRunsService,
    {} as LocalRunner,
    {} as RunnerHarnessesService,
    {} as RunnerScanService,
    {} as RunnerWorktreesService,
    {} as JobReadingUtils,
    permissions.requests,
  );
  return { permissions, events, told };
};

describe('RunnerEventsService: permission-answered (D154)', () => {
  test('Given a session waiting for its member, when the answer arrives on the stream, then it is allowed; the same answer sent again at a hello changes nothing', async () => {
    const { permissions, events, told } = eventsOver();
    const waiting = permissions.requests.destination(
      'run-1',
      'localhost:5432',
      new AbortController().signal,
    );
    await until(() => permissions.asked().length === 1);
    const data = JSON.stringify({
      runId: 'run-1',
      requestId: permissions.asked()[0]?.id,
      answer: 'once',
    });

    events.onEvent({ type: 'permission-answered', data });
    events.onEvent({ type: 'permission-answered', data });

    expect(await waiting).toEqual({ allowed: true, message: '' });
    expect(told).toEqual([
      'The session asks its member to reach: localhost:5432',
      'Its member allowed once: reach localhost:5432',
    ]);
  });

  test('Given an answer the Runner cannot read, when it arrives, then it is ignored, never thrown', () => {
    const { events } = eventsOver();

    expect(() =>
      events.onEvent({ type: 'permission-answered', data: '{"runId":"run-1","answer":"maybe"}' }),
    ).not.toThrow();
  });

  test('Given its hello, when it says what it takes, then it names the Permission requests', () => {
    expect(RUNNER_CAPABILITIES).toContain('permission_requests');
  });
});
