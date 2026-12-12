import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import {
  useCheckHarness,
  useDeleteHarnessKey,
  useRefreshHarnessUsage,
  useSaveHarnessKey,
  useSelectHarness,
  useUpdateHarness,
  useUpdateModel,
} from './queries';

// What each write of the Harness page makes the dashboard read again, through `invalidatedBy`: a
// harness selected the agents and the connectors; a configuration the agents and the overview; a
// check or a refresh the harness only; the API key the harness and the overview; a model the
// agents.
describe('the writes of the harness', () => {
  test('Given a harness selected, when the API took it, then the agents and the connectors checked through it are read again', async () => {
    expect(await invalidatedBy(useSelectHarness, 'claude')).toEqual([
      'actors',
      'overview',
      'connectors',
      'harness',
    ]);
  });

  test('Given a harness configured, when the API took it, then the agents and the overview are read again', async () => {
    expect(
      await invalidatedBy(useUpdateHarness, { id: 'claude', body: { authMode: 'account' } }),
    ).toEqual(['actors', 'overview', 'harness']);
  });

  test.each([
    ['a harness checked', () => invalidatedBy(useCheckHarness, 'claude')],
    ['its usage refreshed', () => invalidatedBy(useRefreshHarnessUsage, 'claude')],
  ])(
    'Given %s, when the API took the ask (202), then only the harness is read again: the Runner answers on its own',
    async (_write, run) => {
      expect(await run()).toEqual(['harness']);
    },
  );

  test.each([
    [
      'an API key saved',
      () =>
        invalidatedBy(useSaveHarnessKey, {
          id: 'claude',
          body: { label: 'Work key', token: 'secret' },
        }),
    ],
    ['an API key removed', () => invalidatedBy(useDeleteHarnessKey, 'credential-1')],
  ])(
    'Given %s, when the API took it, then the harness and the alerts of the overview are read again, not the agents',
    async (_write, run) => {
      expect(await run()).toEqual(['overview', 'harness']);
    },
  );

  test.each([
    [
      'a model changed',
      () => invalidatedBy(useUpdateModel, { id: 'model-1', body: { enabled: false } }),
    ],
  ])(
    'Given %s, when the API took it, then the agents, which name their model, are read again',
    async (_write, run) => {
      expect(await run()).toEqual(['actors', 'harness']);
    },
  );
});
