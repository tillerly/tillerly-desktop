import { describe, expect, test, vi } from 'vitest';
import { whileIdle } from './while-idle';

// A change asked of a control while its write runs is ignored; idle, it is made (D230).

describe('whileIdle', () => {
  test.each([
    { state: 'busy', busy: true, made: [] },
    { state: 'idle', busy: false, made: [['noun']] },
  ])(
    'Given a control $state, when a change is asked, then the changes made are $made',
    ({ busy, made }) => {
      const change = vi.fn<(value: string) => void>();

      whileIdle(busy, change)('noun');

      expect(change.mock.calls).toEqual(made);
    },
  );
});
