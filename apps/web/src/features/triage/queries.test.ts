import { describe, expect, test } from 'vitest';
import { invalidatedBy } from '@/test/invalidation';
import { useRemoveTriage, useRunTriage } from './queries';

// What each write of the Triage page makes the dashboard read again, through `invalidatedBy`: New
// triage queues a session on a project — the triages, the project's "Now", the sessions, the slots
// and the alerts —; a triage deleted, the triages and the sessions (its session's log is gone).
describe('the writes of the triage', () => {
  test('Given a triage started, when the API took it, then the triages, the projects, the sessions, the slots and the alerts are read again', async () => {
    expect(await invalidatedBy(useRunTriage, 'project-checkout')).toEqual([
      'actors',
      'runs',
      'projectTickets',
      'overview',
      'workspace',
      'triage',
      'scan',
    ]);
  });

  test('Given a triage deleted, when the API took it, then the triages and the sessions are read again', async () => {
    expect(await invalidatedBy(useRemoveTriage, 'triage-1')).toEqual([
      'actors',
      'runs',
      'overview',
      'triage',
    ]);
  });
});
