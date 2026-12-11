import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import {
  useCheckConnector,
  useCreateConnector,
  useDeleteConnector,
  useDeleteCredential,
  useSaveCredential,
  useUpdateConnector,
  useUpdateCredential,
} from './queries';

describe('the writes of the connectors', () => {
  test.each([
    [
      'a connector added',
      () =>
        invalidatedBy(useCreateConnector, {
          key: 'sentry',
          name: 'Sentry',
          description: '',
          url: 'https://mcp.sentry.dev/mcp',
          authScheme: 'bearer',
        }),
    ],
    [
      'a connector changed',
      () => invalidatedBy(useUpdateConnector, { id: 'sentry', body: { name: 'Sentry EU' } }),
    ],
    ['a connector removed', () => invalidatedBy(useDeleteConnector, 'sentry')],
    ['a connector checked', () => invalidatedBy(useCheckConnector, 'sentry')],
    [
      'a credential saved',
      () =>
        invalidatedBy(useSaveCredential, {
          id: 'sentry',
          body: { label: 'Work token', token: 'secret' },
        }),
    ],
    [
      'a credential changed',
      () => invalidatedBy(useUpdateCredential, { id: 'credential-1', body: { expiresAt: null } }),
    ],
    ['a credential removed', () => invalidatedBy(useDeleteCredential, 'credential-1')],
  ])(
    'Given %s, when the API took it, then the connectors, the projects that chose them, the alerts and the tickets read with them are read again',
    async (_write, run) => {
      expect(await run()).toEqual([
        'actors',
        'projectTickets',
        'overview',
        'workspace',
        'connectors',
      ]);
    },
  );
});
