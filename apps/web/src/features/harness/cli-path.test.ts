import { describe, expect, test } from 'vitest';
import { desktopMachine } from '@/mocks/fixtures/machine';
import { cliChangeOf, cliPathOf } from './cli-path';

// The CLI's path, the machine's own setting (D206): the one its settings name for the harness, none when
// they name none or are not read; a path typed sets it, an emptied one has it looked up again.
describe('the path of the CLI on this machine', () => {
  test('Given the settings of the machine, then the path is the harness’s own, or none', () => {
    const settings = {
      harnessPaths: { claude: '/opt/bin/claude' },
      caches: [],
      noRead: [],
      linkAllow: [],
    };

    expect(cliPathOf(desktopMachine({ settings }), 'claude')).toBe('/opt/bin/claude');
    expect(cliPathOf(desktopMachine({ settings }), 'codex')).toBeNull();
    expect(cliPathOf(desktopMachine({ settings: null }), 'claude')).toBeNull();
  });

  test('Given a path typed, then it is set; emptied, the CLI is looked up again', () => {
    expect(cliChangeOf('claude', '/opt/bin/claude')).toEqual({
      kind: 'set_harness_path',
      harness: 'claude',
      path: '/opt/bin/claude',
    });
    expect(cliChangeOf('claude', '')).toEqual({ kind: 'unset_harness_path', harness: 'claude' });
  });
});
