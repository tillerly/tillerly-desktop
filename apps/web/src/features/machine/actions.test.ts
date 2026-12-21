import { describe, expect, test } from 'vitest';
import { changeTargetOf, rowWriteOf } from './actions';
import type { MachineChange } from '@tillerly/desktop/bridge/bridge.types';

// One change of the machine at a time (D230): what the change under way names, and what each row's
// write is while it runs — its own busy, keeping the focus; the others disabled.

describe('the change under way', () => {
  test.each<{ change: string; pending: MachineChange | undefined; target: string | null }>([
    {
      change: 'a folder added',
      pending: { kind: 'add_cache', path: '/opt/acme/cache' },
      target: '/opt/acme/cache',
    },
    {
      change: 'a variable removed',
      pending: { kind: 'remove_variable', name: 'ACME_HOME' },
      target: 'ACME_HOME',
    },
    {
      change: 'a link allowed from its folder',
      pending: { kind: 'allow_link_folder', link: '/opt/acme/link' },
      target: null,
    },
    { change: 'none', pending: undefined, target: null },
  ])('Given $change, then it names $target', ({ pending, target }) => {
    expect(changeTargetOf(pending)).toBe(target);
  });
});

describe("a row's write", () => {
  test.each([
    {
      runs: 'nothing',
      locked: false,
      pendingTarget: null,
      write: { busy: false, disabled: false },
    },
    {
      runs: 'its own change',
      locked: true,
      pendingTarget: 'ACME_HOME',
      write: { busy: true, disabled: false },
    },
    {
      runs: "another row's change",
      locked: true,
      pendingTarget: 'OTHER_HOME',
      write: { busy: false, disabled: true },
    },
    {
      runs: 'a change naming no row',
      locked: true,
      pendingTarget: null,
      write: { busy: false, disabled: true },
    },
  ])('Given $runs running, then it is $write', ({ locked, pendingTarget, write }) => {
    expect(rowWriteOf(locked, pendingTarget, 'ACME_HOME')).toEqual(write);
  });
});
