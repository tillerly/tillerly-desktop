import { CompletionContext, type Completion } from '@codemirror/autocomplete';
import { markdownLanguage } from '@codemirror/lang-markdown';
import { ensureSyntaxTree, LanguageSupport } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import { promptBlock } from '@/mocks/fixtures/prompts';
import {
  SLASH_FORMATS,
  slashBlockOptionsOf,
  slashBlockSource,
  slashFormatOptions,
  slashFormatSource,
} from './slash';

// The slash menu of the Studio's document (D170), on CodeMirror's own state: the formats offered at
// once with no read, the actor's blocks once read and none when the read fails; no menu inside a
// line or inside code; Heading's marks with the cursor after them, a Code block's cursor between
// its fences, and a block written as paragraphs of its own.

const TESTING = promptBlock('builtin', 'Testing', ['resolver'], '## Testing\n\nRun the tests.');

const views: EditorView[] = [];

// A Markdown editor on the text, its cursor at the end, the whole tree parsed.
const open = (text: string): EditorView => {
  const view = new EditorView({
    state: EditorState.create({
      doc: text,
      selection: { anchor: text.length },
      extensions: [new LanguageSupport(markdownLanguage)],
    }),
    parent: document.body,
  });
  views.push(view);
  ensureSyntaxTree(view.state, view.state.doc.length, 5000);
  return view;
};

// A menu asked for at the cursor, as typing does.
const askedAt = (view: EditorView) =>
  new CompletionContext(view.state, view.state.selection.main.head, false);

const labelsOf = (options: readonly Completion[] | undefined): string[] =>
  (options ?? []).map((option) => option.label);

const optionNamed = (options: readonly Completion[], label: string): Completion => {
  const found = options.find((option) => option.label === label);
  if (found === undefined) {
    throw new Error(`No option ${label}`);
  }
  return found;
};

// An option chosen: its `apply`, given where the word typed after the slash starts.
const choose = (view: EditorView, option: Completion, wordFrom: number): void => {
  if (typeof option.apply !== 'function') {
    throw new Error('The option writes nothing');
  }
  option.apply(view, option, wordFrom, view.state.selection.main.head);
};

afterEach(() => {
  for (const view of views.splice(0)) {
    view.destroy();
  }
});

describe('the slash menu of the document', () => {
  it('Given a / at the start of a line, then what Markdown writes is offered at once, from after the slash, with no read', () => {
    const menu = slashFormatSource(askedAt(open('Lead.\n/te')));

    expect(menu).not.toBeInstanceOf(Promise);
    expect(menu).toMatchObject({ from: 'Lead.\n/'.length });
    expect(SLASH_FORMATS).toHaveLength(5);
    expect(labelsOf(slashFormatOptions())).toEqual([
      'Heading',
      'Bulleted list',
      'Numbered list',
      'Quote',
      'Code block',
    ]);
  });

  it('Given a / at the start of a line, then the actor’s blocks are offered once read; a read that fails offers none', async () => {
    const view = open('Lead.\n/te');

    const read = await slashBlockSource(() => Promise.resolve([TESTING]))(askedAt(view));
    const failed = await slashBlockSource(() => Promise.reject(new Error('unreachable')))(
      askedAt(view),
    );

    expect(read?.from).toBe('Lead.\n/'.length);
    expect(labelsOf(read?.options)).toEqual(['Testing']);
    expect(failed?.options).toEqual([]);
  });

  it('Given a / inside a line, no /, or a / inside a block of code, then no menu opens: a path is no command', async () => {
    const never = () => Promise.reject(new Error('The blocks must not be read'));

    for (const text of ['Read src/app', 'Lead.', '```\n/usr']) {
      const context = askedAt(open(text));
      expect(slashFormatSource(context)).toBeNull();
      expect(await slashBlockSource(never)(context)).toBeNull();
    }
  });

  it('Given Heading chosen, then the typed /word becomes its marks, the cursor after them, and nothing else changes', () => {
    const view = open('Lead.\n/he');

    choose(view, optionNamed(slashFormatOptions(), 'Heading'), 'Lead.\n/'.length);

    expect(view.state.sliceDoc()).toBe('Lead.\n## ');
    expect(view.state.selection.main.head).toBe('Lead.\n## '.length);
  });

  it('Given Code block chosen, then the fences are written and the cursor is on the empty line between them', () => {
    const view = open('Lead.\n/co');

    choose(view, optionNamed(slashFormatOptions(), 'Code block'), 'Lead.\n/'.length);

    expect(view.state.sliceDoc()).toBe('Lead.\n```\n\n```');
    expect(view.state.selection.main.head).toBe('Lead.\n```\n'.length);
  });

  it('Given a block chosen, then the typed /word becomes the block’s text as paragraphs of its own', () => {
    const view = open('Lead.\n/te');

    choose(view, optionNamed(slashBlockOptionsOf([TESTING]), 'Testing'), 'Lead.\n/'.length);

    expect(view.state.sliceDoc()).toBe('Lead.\n\n## Testing\n\nRun the tests.\n');
  });
});
