import { describe, expect, test } from 'vitest';
import { MemberMapper } from '../../src/members/member.mapper';

// A member by name: its id and its user's name, nothing of its role — a person's own tenant has
// none, and Outcomes reads its members so.
describe('MemberMapper, a member by name', () => {
  const mapper = new MemberMapper();
  const row = { id: 'member-1', user: { name: 'Ada' } };

  test('Given a member row, when it is read by name, then it is its id and its user’s name', () => {
    expect(mapper.toOwnerView(row)).toEqual({ id: 'member-1', name: 'Ada' });
  });

  test('Given member rows, when they are read as owners, then each is by its id', () => {
    expect(Array.from(mapper.toOwnerViews([row]).entries())).toEqual([
      ['member-1', { id: 'member-1', name: 'Ada' }],
    ]);
  });
});
