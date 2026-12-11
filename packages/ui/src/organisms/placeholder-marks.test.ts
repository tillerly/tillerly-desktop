import { CompletionContext } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, test } from 'vitest';
import { placeholderExtension, placeholderSource, type PlaceholderSpec } from './placeholder-marks';

// The placeholders of a text, marked and offered by what the application says of them (D178): the
// package decides how a known and an unknown one look, never which are which.
const SPEC: PlaceholderSpec = {
  pattern: String.raw`\{\{\s*([a-zA-Z][a-zA-Z0-9]*)\s*\}\}`,
  names: ['repoName', 'baseBranch'],
  isKnown: (name) => name === 'repoName' || name === 'baseBranch',
  titleOf: (name) => `title of ${name}`,
  meaningOf: (name) => (name === 'repoName' ? 'the repository' : null),
};

const views: EditorView[] = [];

afterEach(() => {
  views.splice(0).forEach((view) => view.destroy());
});

const viewOf = (doc: string): EditorView => {
  const view = new EditorView({
    state: EditorState.create({ doc, extensions: placeholderExtension(SPEC) }),
    parent: document.body,
  });
  views.push(view);
  return view;
};

describe('placeholderExtension', () => {
  test('Given a known and an unknown name, when the text is drawn, then each is marked with its title, the unknown apart', () => {
    const view = viewOf('Clone {{repoName}} for {{planTitle}}.');
    const marks = Array.from(view.dom.querySelectorAll<HTMLElement>('.cm-placeholder'));

    expect(marks.map((mark) => mark.dataset.placeholder)).toEqual(['repoName', 'planTitle']);
    expect(marks.map((mark) => mark.classList.contains('cm-placeholder-unknown'))).toEqual([
      false,
      true,
    ]);
    expect(marks[0]?.title).toBe('title of repoName');
  });
});

describe('placeholderSource', () => {
  test('Given `{{` typed, when completions are asked, then the names are offered, each with its meaning, applied with its closing braces', () => {
    const state = EditorState.create({ doc: 'Use {{re' });
    const result = placeholderSource(SPEC)(new CompletionContext(state, state.doc.length, false));

    expect(result?.from).toBe(6);
    expect(result?.options.map((option) => [option.label, option.detail, option.apply])).toEqual([
      ['repoName', 'the repository', 'repoName}}'],
      ['baseBranch', undefined, 'baseBranch}}'],
    ]);
  });

  test('Given no `{{` before the cursor, when completions are asked, then none', () => {
    const state = EditorState.create({ doc: 'Plain text' });

    expect(placeholderSource(SPEC)(new CompletionContext(state, 5, false))).toBeNull();
  });
});
