import type { RefusedFolder } from '@tillerly/runner/protocol/sandbox/sandbox.types';
import { describe, expect, test } from 'vitest';
import { askedStop, failedStop } from '@/mocks/fixtures/delivery';
import { desktopMachine } from '@/mocks/fixtures/machine';
import { allowingOf, isFolderAllowed, type Restart, restartOf } from './refused-folders';

// The folders a session was refused (D206): what allows each, whether it is allowed, and what starts again
// by itself once all are — never for a session whose ticket nothing waits on.
const LINK: RefusedFolder = { kind: 'link', path: '/Users/ada/shop/shared' };
const CACHE: RefusedFolder = { kind: 'cache', path: '/Users/ada/.m2/repository' };

interface StopChanges {
  open?: boolean;
  ticketId?: string | null;
}

const stopOf = (changes: StopChanges) => {
  const stop = failedStop('ha-1');
  stop.open = changes.open ?? true;
  stop.ticketId = changes.ticketId === undefined ? 'ticket-1' : changes.ticketId;
  return stop;
};

describe('a refused folder allowed', () => {
  test('Given a link, then the link alone is sent, never a folder; given a tool’s folder, then it is added to those the sessions write', () => {
    expect(allowingOf(LINK)).toEqual({ kind: 'allow_link_folder', link: LINK.path });
    expect(allowingOf(CACHE)).toEqual({ kind: 'add_cache', path: CACHE.path });
  });

  test('Given one allowed from the page, or a folder the machine’s settings hold already, then it is allowed; any other is not', () => {
    const settings = { harnessPaths: {}, caches: [CACHE.path], noRead: [], linkAllow: [] };

    expect(isFolderAllowed(LINK, [LINK.path], desktopMachine())).toBe(true);
    expect(isFolderAllowed(CACHE, [], desktopMachine({ settings }))).toBe(true);
    expect(isFolderAllowed(CACHE, [], desktopMachine())).toBe(false);
    expect(isFolderAllowed(CACHE, [], desktopMachine({ settings: null }))).toBe(false);
  });
});

describe('what starts again once every folder is allowed', () => {
  const PLANNED = { planId: 'plan-1', planTicketId: 'plan-ticket-1' };
  const NONE: Restart = { kind: 'none' };

  test.each<[string, Parameters<typeof restartOf>[0], Restart]>([
    [
      'a ticket its resolver holds',
      { stop: stopOf({}), planId: PLANNED.planId, planTicketId: PLANNED.planTicketId },
      { kind: 'resume', ticketId: 'ticket-1' },
    ],
    [
      'a planned ticket no resolver held yet',
      {
        stop: stopOf({ ticketId: null }),
        planId: PLANNED.planId,
        planTicketId: PLANNED.planTicketId,
      },
      { kind: 'start', planId: 'plan-1', ticketId: 'plan-ticket-1' },
    ],
    [
      'no ticket held, nor planned',
      { stop: stopOf({ ticketId: null }), planId: null, planTicketId: null },
      NONE,
    ],
    [
      'a stop its person is done with',
      { stop: stopOf({ open: false }), planId: null, planTicketId: null },
      NONE,
    ],
    [
      'a session that asked its person',
      { stop: askedStop('ha-1'), planId: null, planTicketId: null },
      NONE,
    ],
    ['a session that went on', { stop: null, planId: 'plan-1', planTicketId: 'pt-1' }, NONE],
  ])('Given %s, then it is told', (_label, run, restart) => {
    expect(restartOf(run)).toEqual(restart);
  });
});
