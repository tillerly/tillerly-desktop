import { describe, expect, test } from 'vitest';
import { steps } from '@/mocks/fixtures/builder';
import { STEP_NODE_WIDTH, stepEdgesOf, stepNodesOf } from './flow-layout';

// Proves the layout of a Builder ticket's flow: the seven Steps as boxes in a row, the current one
// marked, each arrow to the next, and the pull request's loop back to the resolver, which moves
// when the resolver works again.
describe('stepNodesOf', () => {
  test('Given the seven Steps, when laid out, then they are boxes in a row in the order of the flow, fixed, the current one marked', () => {
    // when
    const nodes = stepNodesOf(steps(), 'resolve');

    // then
    expect(nodes.map((node) => node.id)).toEqual([
      'plan',
      'publish',
      'resolve',
      'pull_request',
      'ci',
      'qa',
      'merge',
    ]);
    expect(nodes.every((node) => node.position.y === 0 && node.draggable === false)).toBe(true);
    expect(nodes[1]?.position.x).toBeGreaterThan(STEP_NODE_WIDTH);
    expect(nodes.filter((node) => node.data.current).map((node) => node.id)).toEqual(['resolve']);
  });
});

describe('stepEdgesOf', () => {
  test('Given the Steps, when their arrows are drawn, then each leads to the next, and the pull request loops back to the resolver', () => {
    const edges = stepEdgesOf(steps());

    expect(edges.map((edge) => `${edge.source}>${edge.target}`)).toEqual([
      'plan>publish',
      'publish>resolve',
      'resolve>pull_request',
      'pull_request>ci',
      'ci>qa',
      'qa>merge',
      'pull_request>resolve',
    ]);
  });

  test('Given the resolver working on the ticket again, when the arrows are drawn, then the loop moves', () => {
    const again = steps({ resolve: 'running' }).map((view) =>
      view.step === 'resolve' ? { ...view, attempt: 2 } : view,
    );

    expect(stepEdgesOf(again).at(-1)?.animated).toBe(true);
    expect(stepEdgesOf(steps({ resolve: 'running' })).at(-1)?.animated).toBe(false);
  });
});
