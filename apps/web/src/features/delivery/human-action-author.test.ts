import { describe, expect, test } from 'vitest';
import { authorOf } from './human-action-author';

// Who added a human action: a resolver by its slot (resolver 1 when it names none), the triage, and
// the dashboard for an item no actor added, or the planner's and the publisher's.

describe('who added a human action', () => {
  test('Given an item of resolver 3, when its author is asked, then it is that resolver', () => {
    expect(authorOf({ actorType: 'resolver', slot: 3 })).toEqual({ author: 'resolver', slot: 3 });
  });

  test('Given a resolver item that names no slot, when its author is asked, then it is resolver 1', () => {
    expect(authorOf({ actorType: 'resolver', slot: null })).toEqual({
      author: 'resolver',
      slot: 1,
    });
  });

  test('Given an item of the triage, when its author is asked, then it is the triage', () => {
    expect(authorOf({ actorType: 'triage', slot: 1 }).author).toBe('triage');
  });

  test('Given an item no actor added, when its author is asked, then it is the dashboard', () => {
    expect(authorOf({ actorType: null, slot: null }).author).toBe('dashboard');
  });

  test('Given an item of the planner or the publisher, when its author is asked, then it is the dashboard, as before', () => {
    expect(authorOf({ actorType: 'planner', slot: null }).author).toBe('dashboard');
    expect(authorOf({ actorType: 'publisher', slot: null }).author).toBe('dashboard');
  });
});
