import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import type { ConfirmationAsked } from '../../src/confirmations/confirmations.types';
import { AppConfirmationsService } from '../../src/runner-app/app-confirmations.service';
import { AppViewUtils } from '../../src/runner-app/utils/app-view.utils';
import { AppWordsUtils } from '../../src/runner-app/utils/app-words.utils';
import { DesktopInMemory, SocketInMemory } from './app-fakes';
import { factsOf, IDENTITY, statusOf } from './app-fixtures';

// The Machine confirmations in the Runner app (D160): a job waiting for its machine's
// answer opens the window by itself, shown over any screen; the answer and a line removed go to the
// Runner on its control socket.

const ASKED: ConfirmationAsked = {
  id: 'asked-1',
  runId: 'run-7',
  tickets: ['ACME-143'],
  lines: [{ variable: 'GCP_TOKEN', command: 'gcloud auth print-access-token' }],
  askedAt: '2026-11-21T10:00:00.000Z',
};
const CONFIRMED = {
  id: 'line-1',
  variable: null,
  command: 'kubectl get pods',
  confirmedAt: '2026-11-20T10:00:00.000Z',
};

let socket: SocketInMemory;
let desktop: DesktopInMemory;
let service: AppConfirmationsService;

beforeEach(() => {
  socket = new SocketInMemory();
  desktop = new DesktopInMemory();
  service = new AppConfirmationsService(socket, desktop, new AppWordsUtils(new OptionalUtils()));
  service.onApplicationBootstrap();
});

afterEach(() => service.onApplicationShutdown());

describe('AppConfirmationsService (D160)', () => {
  test('Given the Runner online, when a job asks for its machine’s confirmation, then the window opens by itself, once for that job, and again for the next', () => {
    socket.status.next(statusOf('online'));
    socket.status.next(statusOf('online', [], null, [ASKED]));
    socket.status.next(statusOf('online', [['ACME-143']], null, [ASKED]));
    socket.status.next(statusOf('online'));
    socket.status.next(
      statusOf('online', [], null, [
        { id: 'asked-2', runId: 'run-8', tickets: [], lines: ASKED.lines, askedAt: ASKED.askedAt },
      ]),
    );

    expect(desktop.windows).toEqual(['Confirm on this machine', 'Confirm on this machine']);
  });

  test('Given the member’s answer, when the Runner takes it, then it is written on the socket; when the session ended meanwhile, it is refused', async () => {
    await service.answer({ id: 'asked-1', confirmed: true });
    expect(socket.answers).toEqual([{ id: 'asked-1', confirmed: true }]);

    socket.takes = false;
    await expect(service.answer({ id: 'asked-1', confirmed: false })).rejects.toThrow(
      'The Runner did not take its answer',
    );
  });

  test('Given a line of Confirmed on this machine, when it is removed, then the Runner is asked on its socket', async () => {
    await service.forget('line-1');

    expect(socket.forgotten).toEqual(['line-1']);
  });
});

describe('the Runner app’s view of the confirmations (D160)', () => {
  const views = new AppViewUtils(new AppWordsUtils(new OptionalUtils()), new OptionalUtils());

  test('Given a job waiting for its machine’s confirmation, when the view is built, then the window shows it over Settings of this machine, and the lines confirmed are listed', () => {
    const view = views.viewOf(
      factsOf({ status: statusOf('online', [], null, [ASKED], [CONFIRMED]) }),
      IDENTITY,
    );

    expect(view.screen).toBe('confirm');
    expect(view.asking).toStrictEqual(ASKED);
    expect(view.confirmed).toStrictEqual([CONFIRMED]);
  });

  test('Given no job waiting, or no Runner on the socket, when the view is built, then the window shows its screen as before, and nothing is listed with no Runner', () => {
    expect(views.viewOf(factsOf(), IDENTITY)).toMatchObject({
      screen: 'settings',
      asking: null,
      confirmed: [],
    });
    expect(views.viewOf(factsOf({ status: null }), IDENTITY)).toMatchObject({
      asking: null,
      confirmed: [],
    });
  });
});
