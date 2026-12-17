import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { ErrorUtils } from '../../src/common/utils/error.utils';
import { OptionalUtils } from '../../src/common/utils/optional.utils';
import { ApiRefused, RunnerNotPairedHere } from '../../src/control-plane/control-plane.errors';
import type { Notification } from '@tillerly/contracts/notifications/notifications.types';
import { AppMutesService } from '../../src/app/app-mutes.service';
import { AppNotificationsService } from '../../src/app/app-notifications.service';
import { NotificationMutesNotRead } from '../../src/app/runner-app.errors';
import { notificationMuteSchema } from '../../src/app/runner-app.validators';
import { DashboardLinksUtils } from '../../src/app/utils/dashboard-links.utils';
import { AppWordsUtils } from '../../src/app/utils/app-words.utils';
import { NotificationMutesUtils } from '../../src/app/utils/notification-mutes.utils';
import { DesktopInMemory, MutesStoreInMemory, StreamInMemory } from './app-fakes';

// What waits for the member, shown by their machine (D158): each notification the control plane
// sends — it sends none of a kind the member muted (D161) —, in the bundle's words, its click opening
// its page in the dashboard's window (D180); the summary of what waits when the stream opens.
// The mutes are the control plane's, read at the start and at each opening of the stream, changed from
// the window (AppMutesService).
const LINK = 'http://127.0.0.1:5173/work/ha-1';
const WORK = 'http://127.0.0.1:5173/work';
// The pages a click opens in the dashboard's window (D180): the links' paths.
const PAGE = '/work/ha-1';
const WORK_PAGE = '/work';

let dataDir: string;
let stream: StreamInMemory;
let desktop: DesktopInMemory;
let store: MutesStoreInMemory;
let mutes: AppMutesService;
let service: AppNotificationsService;

const told = (
  kind: Notification['kind'],
  ticketKey: string | null,
  title: string | null,
  count: number | null = null,
): Notification => ({ kind, ticketKey, title, link: LINK, count, tenant: null });

// Until the reads under way answered.
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), 'tl-app-notifications-'));
  stream = new StreamInMemory();
  desktop = new DesktopInMemory();
  store = new MutesStoreInMemory();
  mutes = new AppMutesService(
    store,
    stream,
    new NotificationMutesUtils(new OptionalUtils()),
    new ErrorUtils(),
  );
  service = new AppNotificationsService(
    stream,
    new AppWordsUtils(new OptionalUtils()),
    new DashboardLinksUtils(new OptionalUtils()),
    desktop,
  );
  service.onApplicationBootstrap();
});

afterEach(async () => {
  service.onApplicationShutdown();
  mutes.onApplicationShutdown();
  await rm(dataDir, { recursive: true, force: true });
});

describe('AppNotificationsService', () => {
  test('Given a human action told for a ticket, then the machine shows "<key> needs you" with the item’s words, its click opening its page', () => {
    stream.told.next(told('human_action', 'ACME-143', 'Which currency for the totals?'));

    expect(desktop.notified).toEqual([
      { title: 'ACME-143 needs you', body: 'Which currency for the totals?', path: PAGE },
    ]);
  });

  test('Given a build failed told with no title, then the body is the kind’s own words', () => {
    stream.told.next(told('build_failed', 'ACME-7', null));

    expect(desktop.notified).toEqual([
      { title: 'ACME-7: the build failed', body: 'Open its ticket to fix the build.', path: PAGE },
    ]);
  });

  test('Given a session that failed told — the member turned it on: the control plane sends no kind muted (D161) —, then the machine shows it; it filters nothing itself', () => {
    stream.told.next(told('session_failed', null, null));

    expect(desktop.notified).toEqual([
      { title: 'A session failed', body: 'Open it to see why.', path: PAGE },
    ]);
  });

  test('Given the summary of what waits (D161), then it says how many, in one or many, and opens Work', () => {
    stream.told.next({
      kind: 'waiting',
      ticketKey: null,
      title: null,
      link: WORK,
      count: 3,
      tenant: null,
    });
    stream.told.next({
      kind: 'waiting',
      ticketKey: null,
      title: null,
      link: WORK,
      count: 1,
      tenant: null,
    });

    expect(desktop.notified).toEqual([
      { title: '3 things wait for you', body: 'Open Work to see them.', path: WORK_PAGE },
      { title: '1 thing waits for you', body: 'Open Work to see them.', path: WORK_PAGE },
    ]);
  });

  test('Given a session asking for permission, then the machine shows it with what it asks, its click opening the dashboard; with nothing named, the words say to open Tillerly', () => {
    stream.told.next(told('permission_request', 'ACME-143', 'gcloud auth print-access-token'));
    stream.told.next(told('permission_request', null, null));

    expect(desktop.notified).toEqual([
      {
        title: 'ACME-143: a session asks for permission',
        body: 'gcloud auth print-access-token',
        path: PAGE,
      },
      { title: 'A session asks for permission', body: 'Open Tillerly to answer it.', path: PAGE },
    ]);
  });
});

describe('AppMutesService (D161)', () => {
  test('Given the control plane answering, when the app starts, then the view holds the member’s mutes; read again each time the stream opens', async () => {
    mutes.onApplicationBootstrap();
    await settled();
    expect(mutes.mutes.value).toEqual({ muted: ['session_failed'], problem: null });

    store.kept = { muted: ['build_failed'] };
    stream.opens.next();
    await settled();

    expect(store.reads).toBe(2);
    expect(mutes.mutes.value).toEqual({ muted: ['build_failed'], problem: null });
  });

  test('Given a machine not paired, then the mutes are not read and the view says to pair it; the control plane out of reach, that it tries again', async () => {
    store.failure = new RunnerNotPairedHere('/home/ada/.tillerly/runner/credentials.json');
    mutes.onApplicationBootstrap();
    await settled();
    expect(mutes.mutes.value).toEqual({ muted: null, problem: 'not_paired' });

    store.failure = new ApiRefused(503, null, 'no mutes');
    stream.opens.next();
    await settled();
    expect(mutes.mutes.value).toEqual({ muted: null, problem: 'unreachable' });

    store.failure = null;
    stream.opens.next();
    await settled();
    expect(mutes.mutes.value).toEqual({ muted: ['session_failed'], problem: null });
  });

  test('Given the mutes read, when a box is changed, then the whole list is written to the control plane, and the view holds what it kept', async () => {
    mutes.onApplicationBootstrap();
    await settled();

    await mutes.mute({ kind: 'session_failed', muted: false });
    await mutes.mute({ kind: 'pull_request_opened', muted: true });

    expect(store.kept).toEqual({ muted: ['pull_request_opened'] });
    expect(mutes.mutes.value).toEqual({ muted: ['pull_request_opened'], problem: null });
  });

  test('Given two boxes changed one right after the other, when the first is still being saved, then the second is written over what the first left: neither is lost', async () => {
    mutes.onApplicationBootstrap();
    await settled();

    await Promise.all([
      mutes.mute({ kind: 'build_failed', muted: true }),
      mutes.mute({ kind: 'pull_request_opened', muted: true }),
    ]);

    const both = ['session_failed', 'build_failed', 'pull_request_opened'];
    expect(new Set(store.kept.muted)).toEqual(new Set(both));
    expect(mutes.mutes.value).toEqual({ muted: store.kept.muted, problem: null });
  });

  test('Given a change asked before the mutes were read, when the read fails, then the change is refused, and the next one is taken once they are', async () => {
    store.failure = new ApiRefused(503, null, 'no mutes');
    mutes.onApplicationBootstrap();
    await expect(mutes.mute({ kind: 'build_failed', muted: true })).rejects.toThrow(
      NotificationMutesNotRead,
    );

    store.failure = null;
    stream.opens.next();
    await mutes.mute({ kind: 'build_failed', muted: true });
    expect(store.kept.muted).toContain('build_failed');
  });

  test('Given the control plane refusing a change, then the mutes stay as they were and the view says it was not saved', async () => {
    mutes.onApplicationBootstrap();
    await settled();
    store.failure = new ApiRefused(503, null, 'no mutes');

    await mutes.mute({ kind: 'build_failed', muted: true });

    expect(mutes.mutes.value).toEqual({ muted: ['session_failed'], problem: 'not_saved' });
  });

  test('Given the mutes not read yet, when a box is changed, then it is refused: the window offers none then', async () => {
    store.failure = new ApiRefused(503, null, 'no mutes');
    mutes.onApplicationBootstrap();
    await settled();

    await expect(mutes.mute({ kind: 'build_failed', muted: true })).rejects.toBeInstanceOf(
      NotificationMutesNotRead,
    );
  });

  test('Given the window asking to mute a Permission request or the summary, when its message is read, then it is refused: no member mutes them', () => {
    expect(
      notificationMuteSchema.safeParse({ kind: 'permission_request', muted: true }).success,
    ).toBe(false);
    expect(notificationMuteSchema.safeParse({ kind: 'waiting', muted: true }).success).toBe(false);
    expect(notificationMuteSchema.safeParse({ kind: 'build_failed', muted: true }).success).toBe(
      true,
    );
  });
});
