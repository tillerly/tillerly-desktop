import { getChunks } from '@codemirror/merge';
import type { EditorView } from '@codemirror/view';
import { render } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { changeCountOf, type CompareLayout } from './text-compare';
import { TextCompare } from './TextCompare';

// Two texts compared by TextCompare, read-only and never written: the count of the changes, none
// for the same text whatever its line breaks; in each layout the second text shown as given, its
// chunks drawn, and the view handed back ended on unmount.

const WORDS = { first: 'Version 2', second: 'Draft', unchangedLines: '$ unchanged lines' };

const FIRST = 'Intro.\n\n## Testing\n\nRun the tests.\n';
const SECOND = 'Intro.\n\n## Testing\n\nRun the tests twice.\n\n## Pushing\n\nPush once.\n';
const TEN_LINES = Array.from({ length: 10 }, (_, index) => `Line ${index + 1}.`).join('\n');

// A comparison mounted, and the view its next and previous change run on.
const mounted = (layout: CompareLayout) => {
  const views: (EditorView | null)[] = [];
  const screen = render(
    <TextCompare
      first={FIRST}
      second={SECOND}
      layout={layout}
      extensions={[]}
      words={WORDS}
      onView={(view) => views.push(view)}
    />,
  );
  const view = views.at(-1);
  if (view === undefined || view === null) {
    throw new Error('No view');
  }
  return { screen, view, views };
};

describe('TextCompare: two texts compared, read-only, never written', () => {
  test('Given two texts, then the count is the number of changes, none for the same text whatever its line breaks', () => {
    expect(changeCountOf(FIRST, SECOND)).toBe(1);
    // Two changes far apart are two; changes a line or two apart are drawn as one.
    expect(
      changeCountOf(TEN_LINES, TEN_LINES.replace('Line 2.', 'Line two.').concat('\nLine 11.')),
    ).toBe(2);
    expect(changeCountOf(FIRST, FIRST)).toBe(0);
    expect(changeCountOf('A.\r\nB.', 'A.\nB.')).toBe(0);
  });

  test.each<CompareLayout>(['sideBySide', 'unified'])(
    'Given the %s layout, then the second text is shown as given, read-only, its chunks drawn, and the view handed back is ended on unmount',
    (layout) => {
      const { screen, view, views } = mounted(layout);

      expect(view.state.doc.toString()).toBe(SECOND);
      expect(view.state.readOnly).toBe(true);
      expect(getChunks(view.state)?.chunks.length).toBe(1);
      screen.getByRole('textbox', { name: 'Draft' });

      screen.unmount();
      expect(views.at(-1)).toBeNull();
    },
  );
});
