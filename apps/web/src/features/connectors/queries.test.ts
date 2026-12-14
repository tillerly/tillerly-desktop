import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import {
  useCheckConnector,
  useCreateConnector,
  useDeleteConnector,
  useDeleteCredential,
  useSaveConnectorForm,
  useUpdateConnector,
} from './queries';

// Proves, through `invalidatedBy`, what each write of a connector or a credential, and the
// detail's save, makes the dashboard read again: the connectors, the agents, the projects, the
// overview and the Builder's ticket lists.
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
      'a credential stored and its expiry set from the detail',
      () =>
        invalidatedBy(useSaveConnectorForm, {
          id: 'sentry',
          saves: {
            connector: null,
            credential: { label: 'Work token', token: 'secret' },
            expiry: { expiresAt: null },
          },
        }),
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
        'scan',
      ]);
    },
  );
});
