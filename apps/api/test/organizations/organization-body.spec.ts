import { describe, expect, test } from 'vitest';
import { createOrganizationBodySchema } from '../../src/organizations/organizations.validators';

describe('createOrganizationBodySchema (D114)', () => {
  test('Given a name with spaces around it, when it is read, then it is trimmed', () => {
    expect(createOrganizationBodySchema.parse({ name: '  Acme  ' })).toEqual({ name: 'Acme' });
  });

  test.each([
    ['no name', {}],
    ['an empty one', { name: '' }],
    ['spaces only', { name: '   ' }],
    ['one of 101 characters', { name: 'a'.repeat(101) }],
  ])('Given %s, when it is read, then it is refused', (_case, body) => {
    expect(createOrganizationBodySchema.safeParse(body).success).toBe(false);
  });

  test('Given a name of 100 characters, when it is read, then it is taken', () => {
    expect(createOrganizationBodySchema.safeParse({ name: 'a'.repeat(100) }).success).toBe(true);
  });
});
