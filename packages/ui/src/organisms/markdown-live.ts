import { syntaxTree } from '@codemirror/language';
import type { EditorState, Extension, Range } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view';
import type { SyntaxNodeRef } from '@lezer/common';

// A Markdown text drawn as a document while it is edited (D170: "live preview"): a heading at its
// size, emphasis and code as they read, a bullet for a list's mark, a quote with its rule, a link by
// its text — and the marks of Markdown shown only on the lines being edited. Decorations only:
// nothing here writes the text, which stays the source byte for byte (D168). The look is the editor's
// theme's, under `LIVE_CLASS` (code-editor-theme.ts).
//
// On the editor while the document is drawn: what the theme's live rules hang on.
export const LIVE_CLASS = 'cm-live';

// The class of a heading's line, by its node: a setext heading is its level's.
const HEADING_LINE: Partial<Record<string, string>> = {
  ATXHeading1: 'cm-live-h1',
  ATXHeading2: 'cm-live-h2',
  ATXHeading3: 'cm-live-h3',
  ATXHeading4: 'cm-live-h4',
  ATXHeading5: 'cm-live-h4',
  ATXHeading6: 'cm-live-h4',
  SetextHeading1: 'cm-live-h1',
  SetextHeading2: 'cm-live-h2',
};

const CODE_LINE = Decoration.line({ class: 'cm-live-code' });
const QUOTE_LINE = Decoration.line({ class: 'cm-live-quote' });

// The marks hidden off the lines being edited, each with the node it must sit in: a heading's leading
// #, the * and _ of emphasis, the ` of code in a line, the ~~ of a strikethrough. A fence's ``` and a
// setext heading's underline stay: they are lines of their own.
const HIDDEN_IN: Partial<Record<string, ReadonlySet<string>>> = {
  HeaderMark: new Set([
    'ATXHeading1',
    'ATXHeading2',
    'ATXHeading3',
    'ATXHeading4',
    'ATXHeading5',
    'ATXHeading6',
  ]),
  EmphasisMark: new Set(['Emphasis', 'StrongEmphasis']),
  CodeMark: new Set(['InlineCode']),
  StrikethroughMark: new Set(['Strikethrough']),
};

// The marks hidden wherever they are: a quote's >, on each of its lines (the first sits in the quote,
// the next in its paragraph).
const HIDDEN_ANYWHERE: ReadonlySet<string> = new Set(['QuoteMark']);

// The marks hidden with the space after them: a heading's leading #, a quote's >.
const HIDDEN_WITH_SPACE: ReadonlySet<string> = new Set(['HeaderMark', 'QuoteMark']);

const HIDDEN = Decoration.replace({});

// A bullet list's mark (-, * or +), drawn as a bullet off the lines being edited.
class BulletWidget extends WidgetType {
  eq(): boolean {
    return true;
  }

  toDOM(): HTMLElement {
    const bullet = document.createElement('span');
    bullet.className = 'cm-live-bullet';
    bullet.textContent = '•';
    return bullet;
  }
}

const BULLET = Decoration.replace({ widget: new BulletWidget() });

// A range of the text: what is drawn, the viewport.
interface Drawn {
  from: number;
  to: number;
}

// What a node is drawn against: the state, the viewport, the lines being edited.
interface Scene {
  state: EditorState;
  drawn: Drawn;
  edited: ReadonlySet<number>;
}

// What a node adds to what is drawn.
type Drawer = (scene: Scene, node: SyntaxNodeRef) => Range<Decoration>[];

// The lines the selection touches: their marks are shown, since they are what is being typed.
const editedLinesOf = (state: EditorState): ReadonlySet<number> => {
  const lines = new Set<number>();
  for (const range of state.selection.ranges) {
    const last = state.doc.lineAt(range.to).number;
    for (let line = state.doc.lineAt(range.from).number; line <= last; line += 1) {
      lines.add(line);
    }
  }
  return lines;
};

const isEdited = (scene: Scene, at: number): boolean =>
  scene.edited.has(scene.state.doc.lineAt(at).number);

const isOneLine = (scene: Scene, node: SyntaxNodeRef): boolean =>
  scene.state.doc.lineAt(node.from).number === scene.state.doc.lineAt(node.to).number;

// The lines of a block that are drawn, each with the block's line: a block of a hundred thousand
// characters is decorated over the viewport, never whole.
const blockLinesOf =
  (decoration: Decoration): Drawer =>
  (scene, node) => {
    const { state, drawn } = scene;
    const lines: Range<Decoration>[] = [];
    const last = state.doc.lineAt(Math.min(node.to, drawn.to)).number;
    for (
      let line = state.doc.lineAt(Math.max(node.from, drawn.from)).number;
      line <= last;
      line += 1
    ) {
      lines.push(decoration.range(state.doc.line(line).from));
    }
    return lines;
  };

const headingLineOf = (scene: Scene, node: SyntaxNodeRef): Range<Decoration>[] => [
  Decoration.line({ class: HEADING_LINE[node.name] }).range(scene.state.doc.lineAt(node.from).from),
];

// A bullet list's mark, a bullet; an ordered list's number reads as it is.
const bulletOf = (scene: Scene, node: SyntaxNodeRef): Range<Decoration>[] =>
  node.node.parent?.parent?.name === 'BulletList' && !isEdited(scene, node.from)
    ? [BULLET.range(node.from, node.to)]
    : [];

// A link written with its address — [text](url "title") — drawn by its text: the brackets, the
// address and the title hidden. One with no address, [WT], is the text's own notation and reads as
// written; so does a link across lines, which a view's decoration cannot hide.
const linkOf = (scene: Scene, node: SyntaxNodeRef): Range<Decoration>[] => {
  const marks = node.node.getChildren('LinkMark');
  const hasAddress = node.node.getChild('URL') !== null && marks.length >= 2;
  if (!hasAddress || !isOneLine(scene, node) || isEdited(scene, node.from)) {
    return [];
  }
  return [HIDDEN.range(marks[0].from, marks[0].to), HIDDEN.range(marks[1].from, node.to)];
};

// The nodes drawn whole — a heading's line, a block's lines, a list's mark, a link —, by their name.
const DRAWN_BY_NODE: Partial<Record<string, Drawer>> = {
  FencedCode: blockLinesOf(CODE_LINE),
  CodeBlock: blockLinesOf(CODE_LINE),
  Blockquote: blockLinesOf(QUOTE_LINE),
  ListMark: bulletOf,
  Link: linkOf,
};

const drawerOf = (name: string): Drawer | undefined =>
  HEADING_LINE[name] === undefined ? DRAWN_BY_NODE[name] : headingLineOf;

// A heading's leading # and a quote's > are hidden with the space after them; a closing run of # is
// left as written.
const hiddenEndOf = (state: EditorState, node: SyntaxNodeRef): number =>
  HIDDEN_WITH_SPACE.has(node.name) && state.sliceDoc(node.to, node.to + 1) === ' '
    ? node.to + 1
    : node.to;

const isHiddenMark = (node: SyntaxNodeRef): boolean =>
  HIDDEN_ANYWHERE.has(node.name) ||
  (HIDDEN_IN[node.name]?.has(node.node.parent?.name ?? '') ?? false);

// A closing run of # ends its heading: only the mark that starts the heading is hidden.
const startsItsParent = (node: SyntaxNodeRef): boolean =>
  node.name !== 'HeaderMark' || node.from === node.node.parent?.from;

const markOf = (scene: Scene, node: SyntaxNodeRef): Range<Decoration>[] =>
  isHiddenMark(node) && startsItsParent(node) && !isEdited(scene, node.from)
    ? [HIDDEN.range(node.from, hiddenEndOf(scene.state, node))]
    : [];

// What one node of the tree adds.
const decorationsOf = (scene: Scene, node: SyntaxNodeRef): Range<Decoration>[] =>
  (drawerOf(node.name) ?? markOf)(scene, node);

// The decorations of what is drawn: the tree is read over the viewport alone, once — its visible
// ranges are parts of it, and a node that crosses two of them would be decorated twice.
export const liveDecorationsOf = (view: EditorView): DecorationSet => {
  const scene: Scene = {
    state: view.state,
    drawn: view.viewport,
    edited: editedLinesOf(view.state),
  };
  const found: Range<Decoration>[] = [];
  syntaxTree(view.state).iterate({
    from: view.viewport.from,
    to: view.viewport.to,
    enter: (node) => {
      for (const decoration of decorationsOf(scene, node)) {
        found.push(decoration);
      }
    },
  });
  return Decoration.set(found, true);
};

const changesWhatIsDrawn = (update: ViewUpdate): boolean =>
  update.docChanged ||
  update.viewportChanged ||
  update.selectionSet ||
  syntaxTree(update.startState) !== syntaxTree(update.state);

const livePlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = liveDecorationsOf(view);
    }

    update(update: ViewUpdate) {
      if (changesWhatIsDrawn(update)) {
        this.decorations = liveDecorationsOf(update.view);
      }
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

// The document drawn: the plug-in, and the class the theme's rules of a document hang on.
export const markdownLive: Extension = [
  livePlugin,
  EditorView.editorAttributes.of({ class: LIVE_CLASS }),
];
