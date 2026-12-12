import { markdownLanguage } from '@codemirror/lang-markdown';
import { ensureSyntaxTree, LanguageSupport } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it } from 'vitest';
import { LIVE_CLASS, liveDecorationsOf, markdownLive } from './markdown-live';

// A Markdown text drawn as a document while it is edited (D170), in a real CodeMirror view: the
// marks hidden off the cursor's line and shown on it; headings at their level's class, a fenced
// block's lines as code; bullets, quotes and links drawn, each reading as its source under the
// cursor; the document the text byte for byte, and the editor carrying the class its look hangs on.

const TEXT = [
  '# Title',
  '',
  'Some **bold**, some `code` and a ~~strike~~.',
  '',
  '## Closed ##',
  '',
  '```',
  '# not a heading',
  '```',
].join('\n');

// A bullet list with a nested one, an ordered list, a quote of two lines, a link with an address and
// the text's own [WT] notation, which has none.
const BLOCKS = [
  '- one',
  '  - two',
  '1. three',
  '',
  '> a quote',
  '> more',
  '',
  'See [the docs](https://x.y "Docs") and [WT].',
].join('\n');

const views: EditorView[] = [];

// An editor on the text, its cursor on a line, the whole tree parsed.
const open = (text: string, cursorLine: number): EditorView => {
  const state = EditorState.create({
    doc: text,
    extensions: [new LanguageSupport(markdownLanguage), markdownLive],
  });
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  ensureSyntaxTree(view.state, view.state.doc.length, 5000);
  view.dispatch({ selection: { anchor: view.state.doc.line(cursorLine).from } });
  return view;
};

interface Drawn {
  from: number;
  to: number;
  line: string | null;
  bullet: boolean;
}

const drawnOf = (view: EditorView): Drawn[] => {
  const found: Drawn[] = [];
  const cursor = liveDecorationsOf(view).iter();
  while (cursor.value !== null) {
    const attributes: unknown = cursor.value.spec.class;
    found.push({
      from: cursor.from,
      to: cursor.to,
      line: typeof attributes === 'string' ? attributes : null,
      bullet: cursor.value.spec.widget !== undefined,
    });
    cursor.next();
  }
  return found;
};

const hiddenOf = (view: EditorView): string[] =>
  drawnOf(view)
    .filter((drawn) => drawn.line === null)
    .map((drawn) => view.state.sliceDoc(drawn.from, drawn.to));

// How many marks are drawn as a bullet.
const bulletsOf = (view: EditorView): number =>
  drawnOf(view).filter((drawn) => drawn.bullet).length;

const linesOf = (view: EditorView): string[] =>
  drawnOf(view)
    .filter((drawn) => drawn.line !== null)
    .map((drawn) => `${view.state.doc.lineAt(drawn.from).number}:${drawn.line}`);

afterEach(() => {
  for (const view of views.splice(0)) {
    view.destroy();
  }
});

describe('a Markdown text drawn as a document', () => {
  it('Given the cursor on a plain line, then every mark off it is hidden: a heading’s # with its space, the * of bold, the ` of code, the ~~ of a strike — never a closing run of #, nor a fence', () => {
    const view = open(TEXT, 2);

    expect(hiddenOf(view)).toEqual(['# ', '**', '**', '`', '`', '~~', '~~', '## ']);
  });

  it('Given the cursor on a line, then that line’s marks are shown, since it is the one being typed', () => {
    expect(hiddenOf(open(TEXT, 1))).not.toContain('# ');
    expect(hiddenOf(open(TEXT, 3))).toEqual(['# ', '## ']);
  });

  it('Given headings and a fenced block, then each heading’s line has its level’s class and each line of the block is code — a # inside it is no heading', () => {
    expect(linesOf(open(TEXT, 2))).toEqual([
      '1:cm-live-h1',
      '5:cm-live-h2',
      '7:cm-live-code',
      '8:cm-live-code',
      '9:cm-live-code',
    ]);
  });

  it('Given lists, a quote and links, with the cursor on a blank line, then a bullet list’s marks are bullets, a quote’s > is hidden with its space, and a link with an address is its text — an ordered list’s numbers and a [WT] with no address read as written', () => {
    const view = open(BLOCKS, 4);

    expect(hiddenOf(view)).toEqual(['-', '-', '> ', '> ', '[', '](https://x.y "Docs")']);
    expect(bulletsOf(view)).toBe(2);
    expect(linesOf(view)).toEqual(['5:cm-live-quote', '6:cm-live-quote']);
  });

  it('Given the cursor on a list’s, a quote’s or a link’s line, then that line reads as its source', () => {
    expect(hiddenOf(open(BLOCKS, 1))).toEqual(['-', '> ', '> ', '[', '](https://x.y "Docs")']);
    expect(hiddenOf(open(BLOCKS, 5))).toEqual(['-', '-', '> ', '[', '](https://x.y "Docs")']);
    expect(hiddenOf(open(BLOCKS, 8))).toEqual(['-', '-', '> ', '> ']);
  });

  it('Given the text drawn, then the document is the text, byte for byte, and the editor carries the class its look hangs on', () => {
    const view = open(TEXT, 2);

    expect(view.state.sliceDoc()).toBe(TEXT);
    expect(view.dom.classList.contains(LIVE_CLASS)).toBe(true);
  });
});
