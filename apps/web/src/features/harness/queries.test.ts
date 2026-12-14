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
// harness selected or configured, its API key saved or removed, a model changed — the harness effect
// (D197): the harness, the agents that name it, the connectors checked through it and the alerts; a
// check or a refresh the harness only, the Runner answering on its own.
describe('the writes of the harness', () => {
  test.each([
    ['a harness selected', () => invalidatedBy(useSelectHarness, 'claude')],
    [
      'a harness configured',
      () => invalidatedBy(useUpdateHarness, { id: 'claude', body: { authMode: 'account' } }),
    ],
    [
      'an API key saved',
      () =>
        invalidatedBy(useSaveHarnessKey, {
          id: 'claude',
          body: { label: 'Work key', token: 'secret' },
        }),
    ],
    ['an API key removed', () => invalidatedBy(useDeleteHarnessKey, 'credential-1')],
    [
      'a model changed',
      () => invalidatedBy(useUpdateModel, { id: 'model-1', body: { enabled: false } }),
    ],
  ])(
    'Given %s, when the API took it, then the harness, the agents that name it, the connectors checked through it and the alerts are read again',
    async (_write, run) => {
      expect(await run()).toEqual(['actors', 'overview', 'connectors', 'harness']);
    },
  );

  test.each([
    ['a harness checked', () => invalidatedBy(useCheckHarness, 'claude')],
    ['its usage refreshed', () => invalidatedBy(useRefreshHarnessUsage, 'claude')],
  ])(
    'Given %s, when the API took the ask (202), then only the harness is read again: the Runner answers on its own',
    async (_write, run) => {
      expect(await run()).toEqual(['harness']);
    },
  );
});
