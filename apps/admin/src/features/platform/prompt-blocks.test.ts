import { describe, expect, test } from 'vitest';
import { roleBlock, scopeBlock, testingBlock } from '@/mocks/fixtures/platform';
import { actorsLineOf, moveOf, NO_BLOCK, parseNewBlock, toggledActorsOf } from './prompt-blocks';

// The rules of the built-in blocks' page, without a DOM: a move swaps two positions, none past an
// edge; the actors' line and a toggle keeping the API's order; New block's body trimmed by the
// contract with no position, and every field of an empty one refused.
const BLOCKS = [roleBlock, testingBlock, scopeBlock];

describe('moveOf', () => {
  test('Given a block in the middle, when it moves up or down, then its position and its neighbour’s are swapped', () => {
    expect(moveOf(BLOCKS, 1, 'up')).toEqual({
      moved: { id: 'testing', body: { position: 0 } },
      neighbour: { id: 'role-and-objective', body: { position: 1 } },
    });
    expect(moveOf(BLOCKS, 1, 'down')).toEqual({
      moved: { id: 'testing', body: { position: 2 } },
      neighbour: { id: 'scope', body: { position: 1 } },
    });
  });

  test('Given the first or the last block, when it would move past the edge, then there is no move', () => {
    expect(moveOf(BLOCKS, 0, 'up')).toBeNull();
    expect(moveOf(BLOCKS, 2, 'down')).toBeNull();
    expect(moveOf([], 0, 'down')).toBeNull();
  });
});

describe('actorsLineOf and toggledActorsOf', () => {
  test('Given a block’s actors, when its row says them, then "Every agent" for the four, else their names in the API’s order', () => {
    expect(actorsLineOf(roleBlock.actors)).toBe('Every agent');
    expect(actorsLineOf(['planner', 'triage'])).toBe('Triage, Planner');
  });

  test('Given the actors checked, when one is ticked or unticked, then the others stay, in the API’s order', () => {
    expect(toggledActorsOf(['planner'], 'triage')).toEqual(['triage', 'planner']);
    expect(toggledActorsOf(['triage', 'planner'], 'triage')).toEqual(['planner']);
  });
});

describe('parseNewBlock', () => {
  test('Given New block as typed, when it is sent, then its fields are trimmed by the contract and it has no position', () => {
    expect(
      parseNewBlock('flaky-tests', {
        name: ' Flaky tests ',
        description: 'Run it again.',
        actors: ['resolver', 'resolver'],
        text: 'Again.',
      }),
    ).toEqual({
      ok: true,
      body: {
        id: 'flaky-tests',
        name: 'Flaky tests',
        description: 'Run it again.',
        actors: ['resolver'],
        text: 'Again.',
      },
    });
  });

  test('Given New block left empty, when it is sent, then every field is refused', () => {
    expect(parseNewBlock('Not An Id', NO_BLOCK)).toEqual({
      ok: false,
      invalid: new Set(['id', 'name', 'description', 'actors', 'text']),
    });
  });
});
