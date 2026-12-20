import { describe, expect, test } from 'vitest';
import { meView } from '@/mocks/fixtures/members';
import { settingsGroupLabelOf } from './labels';

// What heads Settings' groups, in the sidebar and in its menu (D218): You, then the organization by
// its name.
describe('settingsGroupLabelOf', () => {
  test('Given a member of Acme, when Settings’ groups are headed, then the member’s own are You and the organization’s are Acme', () => {
    expect(settingsGroupLabelOf('you', meView())).toBe('You');
    expect(settingsGroupLabelOf('organization', meView())).toBe('Acme');
  });
});
