import { describe, expect, test } from 'vitest';
import type { StatusFacts } from '../../src/control/control.interface';
import { runnerStatusSchema } from '../../src/protocol/control/control.validators';
import { ControlAccessUtils } from '../../src/control/utils/control-access.utils';
import { ControlStatusUtils } from '../../src/control/utils/control-status.utils';
import type { RunningSession } from '../../src/ticket-tools/ticket-tools.interface';
import type { TicketPlace } from '../../src/projects/projects.interface';

// What the control socket says and refuses (D157): the status made of what the Runner's parts
// say, the event of GET /watch, and the rules of a request.

const statuses = new ControlStatusUtils();
const access = new ControlAccessUtils();

const sessionOf = (runId: string, keys: string[]): RunningSession => ({
  runId,
  tenant: null,
  tickets: keys.map((key) => ({ key }) as TicketPlace),
  slotDir: null,
  stopping: new AbortController().signal,
});

const factsOf = (
  connection: StatusFacts['connection'],
  asked: StatusFacts['asked'],
  sessions: RunningSession[],
  controlPlane: string | null,
): StatusFacts => ({
  connection,
  asked,
  sessions,
  controlPlane,
  name: 'bea-macbook',
  version: '0.4.0',
  pid: 4242,
  asking: [],
  confirmed: [],
});

describe('The status (ControlStatusUtils)', () => {
  test('Given a Runner online running two sessions, when its status is made, then it says them by their tickets — none for a triage — and the control plane of its credentials', () => {
    const status = statuses.statusOf(
      factsOf(
        'online',
        null,
        [sessionOf('run-1', ['ACME-143', 'ACME-150']), sessionOf('run-2', [])],
        'https://tillerly.acme.example',
      ),
    );

    expect(status).toEqual({
      connection: 'online',
      controlPlane: 'https://tillerly.acme.example',
      name: 'bea-macbook',
      version: '0.4.0',
      pid: 4242,
      sessions: [
        { runId: 'run-1', tickets: ['ACME-143', 'ACME-150'], tenant: null },
        { runId: 'run-2', tickets: [], tenant: null },
      ],
      pairing: null,
      asking: [],
      confirmed: [],
    });
    expect(runnerStatusSchema.parse(status)).toEqual(status);
  });

  test('Given a Runner revoked that asks to be paired again, when its status is made, then it is not paired, with the control plane it asks and its code', () => {
    const status = statuses.statusOf(
      factsOf(
        'revoked',
        {
          controlPlane: 'https://tillerly.acme.example',
          code: 'K7QXM2PA',
          approveUrl: 'https://tillerly.acme.example/settings/runner?code=K7QXM2PA',
        },
        [],
        null,
      ),
    );

    expect(status).toMatchObject({
      connection: 'not_paired',
      controlPlane: 'https://tillerly.acme.example',
      pairing: {
        code: 'K7QXM2PA',
        approveUrl: 'https://tillerly.acme.example/settings/runner?code=K7QXM2PA',
      },
    });
  });

  test('Given a status, when it is watched, then it is one server-sent event named status, its data the JSON of the status', () => {
    const status = statuses.statusOf(factsOf('offline', null, [], null));

    expect(statuses.eventOf(status)).toBe(`event: status\ndata: ${JSON.stringify(status)}\n\n`);
  });
});

describe('What the control socket refuses (ControlAccessUtils)', () => {
  test.each([
    ['GET', '/status', null],
    ['GET', '/watch', null],
    ['POST', '/status', 405],
    ['DELETE', '/watch', 405],
    ['GET', '/stop', 404],
    ['GET', '/status?x=1', 404],
  ])('Given %s %s, when it arrives, then it is refused with %s', (method, path, status) => {
    expect(access.refusalOf({ method, path })?.status ?? null).toBe(status);
  });
});
