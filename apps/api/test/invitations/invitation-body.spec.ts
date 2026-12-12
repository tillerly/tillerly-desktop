import { describe, expect, test } from 'vitest';
import { createInvitationBodySchema } from '../../src/invitations/invitations.validators';

// The body of an invitation, as its schema reads it: the email trimmed and lower-cased, one with a
// domain without a dot taken; a team without its role, a role without its team, no email and a role
// that does not exist refused.
describe('The body of an invitation', () => {
  test('Given an email with spaces and capitals, or with a domain without a dot, when it is read, then it is trimmed and in lower case, and accepted', () => {
    expect(
      createInvitationBodySchema.parse({ email: ' Ada@Example.COM ', organizationRole: 'member' }),
    ).toEqual({ email: 'ada@example.com', organizationRole: 'member' });
    expect(
      createInvitationBodySchema.safeParse({
        email: 'developer@localhost',
        organizationRole: 'admin',
      }).success,
    ).toBe(true);
  });

  test.each([
    ['a team without its role', { teamId: 'team-1' }],
    ['a role without its team', { teamRole: 'member' }],
    ['no email', { email: 'not an email' }],
    ['a role that does not exist', { organizationRole: 'owner' }],
  ])('Given %s, when it is read, then it is refused', (_, change) => {
    expect(
      createInvitationBodySchema.safeParse({
        email: 'ada@example.com',
        organizationRole: 'member',
        ...change,
      }).success,
    ).toBe(false);
  });
});
