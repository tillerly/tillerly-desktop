import { describe, expect, test } from 'vitest';
import { FAILURE_ASKS_ITS_MEMBER, FIX_PAGES } from '../../src/work/stops/stops.constants';

// What a failed resolver's session does by its kind (D159, D182): whether it asks its member, and the
// page of Settings that fixes it.
//
// Only a cancel and an interruption ask nobody; each kind's page of Settings, `servers_missing`'s
// Connectors.
describe('the stops tables by failure kind (D159, D182)', () => {
  test('Given a session stopped because servers it was given did not load, when its kind is read, then it asks its member and is fixed on Settings › Connectors, where a credential is stored (D182)', () => {
    expect(FAILURE_ASKS_ITS_MEMBER.servers_missing).toBe(true);
    expect(FIX_PAGES.servers_missing).toBe('connectors');
  });

  test('Given every kind, when the tables are read, then only a cancel and an interruption ask nobody, and each fix page is a page of Settings or none', () => {
    const silent = Object.entries(FAILURE_ASKS_ITS_MEMBER)
      .filter(([, asks]) => !asks)
      .map(([kind]) => kind);

    expect(silent).toEqual(['cancelled', 'interrupted']);
    expect(FIX_PAGES).toEqual({
      cancelled: null,
      interrupted: null,
      timeout: null,
      unknown_servers: 'harness',
      servers_missing: 'connectors',
      harness_missing: 'harness',
      no_result: 'harness',
      job_refused: 'runner',
      other: null,
    });
  });
});
