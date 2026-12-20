import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { AppConfirmationsService } from '../../src/app/app-confirmations.service';
import { AppViewUtils } from '../../src/app/utils/app-view.utils';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import { DesktopInMemory, SocketInMemory } from './app-fakes';
import { ASKED, factsOf, IDENTITY, SECOND_ASKED, statusOf } from './app-fixtures';

// The Machine confirmations in the Runner app (D160): a job waiting for its machine's
// answer opens a window of its own, closed after the last; the answer and a line removed go to the
// Runner on its control socket.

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
  test('Given the Runner online, when a job asks for its machine’s confirmation, then the window opens by itself, once for that job, closed once it is answered, and again for the next', () => {
    socket.status.next(statusOf('online'));
    socket.status.next(statusOf('online', [], null, [ASKED]));
    socket.status.next(statusOf('online', [['ACME-143']], null, [ASKED]));
    const closed = desktop.windowsClosed;
    socket.status.next(statusOf('online'));
    expect(desktop.windowsClosed).toBe(closed + 1);
    socket.status.next(statusOf('online', [], null, [SECOND_ASKED]));

    expect(desktop.windows).toEqual(['Confirm on this machine', 'Confirm on this machine']);
  });

  test('Given a job asking whose window the person closed, when the Runner says the same job again, then it does not open by itself; asked from the tray or the page, it opens again, and with no job waiting nothing opens (D220)', () => {
    socket.status.next(statusOf('online', [], null, [ASKED]));
    expect(desktop.windows).toHaveLength(1);
    // The person closes the window: the Runner goes on saying the same job, its sessions changing.
    socket.status.next(statusOf('online', [['ACME-150']], null, [ASKED]));
    socket.status.next(statusOf('online', [], null, [ASKED]));
    expect(desktop.windows).toHaveLength(1);

    service.reopen();
    expect(desktop.windows).toEqual(['Confirm on this machine', 'Confirm on this machine']);

    socket.status.next(statusOf('online'));
    service.reopen();
    expect(desktop.windows).toHaveLength(2);
  });

  test('Given the member’s answer, when the Runner takes it, then it is written on the socket; when the session ended meanwhile, it is refused', async () => {
    await service.answer({ id: 'asked-1', confirmed: true });
    expect(socket.answers).toEqual([{ id: 'asked-1', confirmed: true }]);

    socket.takes = false;
    await expect(service.answer({ id: 'asked-1', confirmed: false })).rejects.toThrow(
      'What runs the sessions did not take its answer',
    );
  });

  test('Given a confirmed command, when it is removed, then the Runner is asked on its socket', async () => {
    await service.forget('line-1');

    expect(socket.forgotten).toEqual(['line-1']);
  });
});

describe('the Runner app’s view of the confirmations (D160)', () => {
  const views = new AppViewUtils(new AppWordsUtils(new OptionalUtils()), new OptionalUtils());

  test('Given a job waiting for its machine’s confirmation, when the view is built, then it is the one asked, and the lines confirmed are listed', () => {
    const view = views.viewOf(
      factsOf({ status: statusOf('online', [], null, [ASKED], [CONFIRMED]) }),
      IDENTITY,
    );

    expect(view.asking).toStrictEqual(ASKED);
    expect(view.confirmed).toStrictEqual([CONFIRMED]);
  });

  test('Given no job waiting, or no Runner on the socket, when the view is built, then none is asked, and nothing is listed with no Runner', () => {
    expect(views.viewOf(factsOf(), IDENTITY)).toMatchObject({
      asking: null,
      confirmed: [],
    });
    expect(views.viewOf(factsOf({ status: null }), IDENTITY)).toMatchObject({
      asking: null,
      confirmed: [],
    });
  });
});
