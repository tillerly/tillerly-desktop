import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, test } from 'vitest';
import { openedTextOf } from '../test/editor-texts';
import { blockExtensionsOf, placeholdersEffectOf, readOnlyExtensionsOf } from './editor-extensions';
import type { PlaceholderSpec } from './placeholder-marks';

// The engine of a Markdown editor of placeholders, with no word of a prompt (D178): a text opened
// comes back byte for byte, a text read cannot be typed in, and a block's placeholders follow what
// the application says while the editor is open.

const PATTERN = String.raw`\{\{\s*([a-zA-Z][a-zA-Z0-9]*)\s*\}\}`;

const specOf = (known: readonly string[]): PlaceholderSpec => ({
  pattern: PATTERN,
  names: known,
  isKnown: (name) => known.includes(name),
  titleOf: (name) => name,
  meaningOf: () => null,
});

const views: EditorView[] = [];

afterEach(() => {
  views.splice(0).forEach((view) => view.destroy());
});

const mount = (state: EditorState): EditorView => {
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  return view;
};

describe('openedTextOf', () => {
  test('Given a text with Windows line breaks, trailing spaces and no final newline, when an editor opens on it, then it gives back the same bytes', () => {
    const text = '# Title  \r\n\r\nLine with {{repoName}}\t\r\nlast';

    expect(openedTextOf(text, specOf(['repoName']))).toBe(text);
  });
});

describe('readOnlyExtensionsOf', () => {
  test('Given a text only read, then the editor refuses to be typed in', () => {
    const state = EditorState.create({
      doc: 'Read me.',
      extensions: readOnlyExtensionsOf('Read me.', specOf([])),
    });

    expect(state.readOnly).toBe(true);
  });
});

describe('placeholdersEffectOf', () => {
  test('Given a block whose placeholder is unknown, when the application says it is known, then the editor marks it known, its text untouched', () => {
    const changes: string[] = [];
    const view = mount(
      EditorState.create({
        doc: 'Check {{planTitle}}.',
        extensions: blockExtensionsOf('Check {{planTitle}}.', specOf([]), (text) =>
          changes.push(text),
        ),
      }),
    );
    const mark = () => view.dom.querySelector('.cm-placeholder');
    expect(mark()?.classList.contains('cm-placeholder-unknown')).toBe(true);

    view.dispatch({ effects: placeholdersEffectOf(specOf(['planTitle'])) });

    expect(mark()?.classList.contains('cm-placeholder-unknown')).toBe(false);
    expect(view.state.sliceDoc()).toBe('Check {{planTitle}}.');
    expect(changes).toEqual([]);
  });

  test('Given a block typed in, then each change is handed to its owner, with its own line breaks', () => {
    const changes: string[] = [];
    const view = mount(
      EditorState.create({
        doc: 'A\r\nB',
        extensions: blockExtensionsOf('A\r\nB', specOf([]), (text) => changes.push(text)),
      }),
    );

    view.dispatch({ changes: { from: view.state.doc.length, insert: '!' } });

    expect(changes).toEqual(['A\r\nB!']);
  });
});
