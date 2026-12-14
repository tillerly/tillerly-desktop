import { describe, expect, test } from 'vitest';
import { FIX_PAGE_NAMES, FIX_PATHS } from './fix-page';

// Where a session's failure is fixed (D159, D182): each page of Settings, and its name on the button.
describe('FIX_PATHS and FIX_PAGE_NAMES (D182)', () => {
  test('Given each page of Settings a failure is fixed on, when its link is read, then it goes to that page and says its name: MCP servers given that did not load to Settings › Connectors', () => {
    expect(FIX_PATHS).toEqual({
      harness: '/settings/harness',
      runner: '/settings/runner',
      connectors: '/settings/connectors',
    });
    expect(FIX_PAGE_NAMES.connectors).toBe('stop.fix.connectors');
  });
});
