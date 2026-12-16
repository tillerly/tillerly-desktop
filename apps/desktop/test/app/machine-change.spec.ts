import { describe, expect, test } from 'vitest';
import type { MachineChange } from '../../src/bridge/bridge.types';
import type { FolderChangeKind } from '../../src/app/machine/machine.types';
import { MachineChangeUtils } from '../../src/app/machine/utils/machine-change.utils';

// A change of the person's machine as its steps (D206): the words of the Runner's `config` command for
// each kind, a variable's two writes in their order, and the path named whole — what the dialog shows is
// what is written.

const HOME = '/Users/bea';
const changes = new MachineChangeUtils();
const planOf = (change: MachineChange) => changes.planOf(change, HOME);
const config = (words: readonly string[]) => [{ kind: 'config', words }];

describe('a change of the machine', () => {
  test.each<[FolderChangeKind, readonly string[]]>([
    ['add_cache', ['cache', 'add']],
    ['remove_cache', ['cache', 'remove']],
    ['add_no_read', ['no-read', 'add']],
    ['remove_no_read', ['no-read', 'remove']],
    ['allow_link', ['link-allow', 'add']],
    ['disallow_link', ['link-allow', 'remove']],
  ])('Given %s, then it is one command of the settings, its folder the subject', (kind, words) => {
    expect(planOf({ kind, path: '/opt/acme' })).toEqual({
      kind,
      subject: '/opt/acme',
      steps: config(words.concat('/opt/acme')),
    });
  });

  test.each([
    ['~/.cargo', '/Users/bea/.cargo'],
    ['~/.cache/../.ssh', '/Users/bea/.ssh'],
    ['/opt/acme/../../etc', '/etc'],
    ['/opt//acme/./cache/', '/opt/acme/cache'],
  ])('Given the path %s, then the dialog names %s, and the same is written', (path, whole) => {
    const { subject, steps } = planOf({ kind: 'add_cache', path });

    expect(subject).toBe(whole);
    expect(steps).toEqual(config(['cache', 'add', whole]));
  });

  test('Given the CLI’s path set or unset, then it is the harness’s word, its path whole', () => {
    expect(planOf({ kind: 'set_harness_path', harness: 'claude', path: '~/bin/claude' })).toEqual({
      kind: 'set_harness_path',
      subject: '/Users/bea/bin/claude',
      steps: config(['claude-path', '/Users/bea/bin/claude']),
    });
    expect(planOf({ kind: 'unset_harness_path', harness: 'claude' })).toEqual({
      kind: 'unset_harness_path',
      subject: 'claude',
      steps: config(['claude-path', '--unset']),
    });
  });

  test('Given a variable, then its name is written in the settings before its value in the service, which the subject never says; removed, the other way round', () => {
    const set = planOf({ kind: 'set_variable', name: 'NPM_TOKEN', value: 'not-shown' });
    const removed = planOf({ kind: 'remove_variable', name: 'NPM_TOKEN' });

    expect(set.subject).toBe('NPM_TOKEN');
    expect(set.steps).toEqual([
      { kind: 'config', words: ['variable', 'add', 'NPM_TOKEN'] },
      {
        kind: 'service',
        request: { command: 'env', set: [{ name: 'NPM_TOKEN', value: 'not-shown' }], unset: [] },
      },
    ]);
    expect(removed.steps).toEqual([
      { kind: 'service', request: { command: 'env', set: [], unset: ['NPM_TOKEN'] } },
      { kind: 'config', words: ['variable', 'remove', 'NPM_TOKEN'] },
    ]);
  });
});
