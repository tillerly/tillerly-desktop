import type { CompletionContext, CompletionResult } from '@codemirror/autocomplete';
import type { Extension } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  MatchDecorator,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view';

// The placeholders of a text in a Markdown editor (07-PROMPTS.md, Markdown): each `{{name}}` marked
// where it is written — with its renderer's own pattern, inside code too, since the renderer fills it
// there —, an unknown one apart; offered after `{{`. Marked, never written: the text is its owner's.
// The package knows no placeholder: which exist, which are known and what each means are the
// application's, given as a PlaceholderSpec (D178).
export interface PlaceholderSpec {
  // The pattern a placeholder is written with, its name the first group (a RegExp's source).
  pattern: string;
  // The names offered after `{{`, in their order.
  names: readonly string[];
  // Whether a name is filled for the text's owner.
  isKnown: (name: string) => boolean;
  // A placeholder's hover: its meaning, or why it is not filled.
  titleOf: (name: string) => string;
  // What a name is filled with, the completion's detail; none when the application has no words.
  meaningOf: (name: string) => string | null;
}

const markOf = (spec: PlaceholderSpec, name: string): Decoration =>
  Decoration.mark({
    class: spec.isKnown(name) ? 'cm-placeholder' : 'cm-placeholder cm-placeholder-unknown',
    attributes: { 'data-placeholder': name, title: spec.titleOf(name) },
  });

// The marks, redrawn for the lines that change (MatchDecorator, "to be used in a view plugin").
const placeholderMarks = (spec: PlaceholderSpec): Extension => {
  const matcher = new MatchDecorator({
    regexp: new RegExp(spec.pattern, 'g'),
    decoration: (match) => markOf(spec, match[1]),
  });
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = matcher.createDeco(view);
      }
      update(update: ViewUpdate) {
        this.decorations = matcher.updateDeco(update, this.decorations);
      }
    },
    { decorations: (plugin) => plugin.decorations },
  );
};

// The type of a placeholder's completion: what draws its label as code.
export const PLACEHOLDER_COMPLETION = 'placeholder';

// How the completion writes a placeholder: `{{`, a name of letters and digits, `}}` — the shape every
// application's `PlaceholderSpec.pattern` reads too, which its own test holds.
const OPEN = '{{';
const CLOSE = '}}';
const NAME_CHARS = '[a-zA-Z0-9]';
const TYPED_AFTER_OPEN = new RegExp(String.raw`\{\{\s*${NAME_CHARS}*$`);
const TYPED_NAME = new RegExp(`${NAME_CHARS}*$`);
const NAME_GOES_ON = new RegExp(`^${NAME_CHARS}*$`);

// After `{{`, the names, each with its meaning, applied as `name}}`; shown as `{{name}}` in mono
// (PLACEHOLDER_COMPLETION, editor-extensions.ts).
export const placeholderSource =
  (spec: PlaceholderSpec) =>
  (context: CompletionContext): CompletionResult | null => {
    const before = context.matchBefore(TYPED_AFTER_OPEN);
    if (before === null) {
      return null;
    }
    return {
      from: before.from + before.text.search(TYPED_NAME),
      options: spec.names.map((name) => ({
        label: name,
        displayLabel: `${OPEN}${name}${CLOSE}`,
        type: PLACEHOLDER_COMPLETION,
        detail: spec.meaningOf(name) ?? undefined,
        apply: `${name}${CLOSE}`,
      })),
      validFor: NAME_GOES_ON,
    };
  };

// A known placeholder on success-tint with a success-soft border; an unknown one with a dashed
// destructive underline (07-PROMPTS.md, Markdown), in the theme's variables, light and dark.
const PLACEHOLDER_LOOK = EditorView.baseTheme({
  '.cm-placeholder': {
    backgroundColor: 'var(--success-tint)',
    border: '1px solid var(--success-soft)',
    borderRadius: '3px',
  },
  '.cm-placeholder-unknown': {
    backgroundColor: 'transparent',
    border: 'none',
    textDecoration: 'underline dashed var(--destructive-mark)',
    textUnderlineOffset: '3px',
  },
});

export const placeholderExtension = (spec: PlaceholderSpec): Extension => [
  PLACEHOLDER_LOOK,
  placeholderMarks(spec),
];
