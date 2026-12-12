import { describe, expect, test } from 'vitest';
import { viewOf, type KindViews } from './kind-views';

// `viewOf`: a value is shown by the view its table holds for its kind.

type Shape = { kind: 'circle'; radius: number } | { kind: 'square'; side: number };

const Circle = ({ node }: { node: { radius: number } }) => `circle ${node.radius}`;
const Square = ({ node }: { node: { side: number } }) => `square ${node.side}`;

const VIEWS: KindViews<Shape> = { circle: Circle, square: Square };

describe('viewOf', () => {
  test('Given a table of views, when a value is shown, then the view of its kind is picked', () => {
    expect(viewOf(VIEWS, { kind: 'square', side: 2 })).toBe(Square);
    expect(viewOf(VIEWS, { kind: 'circle', radius: 1 })).toBe(Circle);
  });
});
