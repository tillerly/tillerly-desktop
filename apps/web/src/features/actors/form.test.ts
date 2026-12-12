import { describe, expect, test } from 'vitest';
import { instancesBody, resolverLoweringOf, slotsBody } from './form';

// The resolvers' rules, without a DOM: a number chosen is the body the contract takes; a lowering
// names the resolvers it turns off, the same number or more asks nothing.
describe('the resolvers', () => {
  test('Given a number chosen, when it is sent, then it is the body the contract takes', () => {
    expect(instancesBody(3)).toEqual({ instances: 3 });
    expect(slotsBody(2)).toEqual({ slots: 2 });
  });

  test('Given fewer resolvers than now, when the number is chosen, then the lowering names the ones turned off; the same or more asks nothing', () => {
    expect(resolverLoweringOf(4, 2)).toEqual({ count: 2, first: 3, last: 4, stopped: 2 });
    expect(resolverLoweringOf(2, 2)).toBeNull();
    expect(resolverLoweringOf(2, 3)).toBeNull();
  });
});
