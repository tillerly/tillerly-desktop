import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import type { Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { LIVE_CLASS } from './markdown-live';

// The look of the CodeMirror editor in the theme's tokens, light and dark: the editor, its
// completions drawn as the dashboard's menus, the document drawn while it is edited, and the
// highlighting of Markdown.
//
// On a completion whose label is code — a name written as it is typed —: drawn in mono.
export const CODE_COMPLETION_CLASS = 'cm-completion-code';

// The completions drawn as the dashboard's menus (DropdownMenu): the sans face, an option's label
// above its detail, a group's name quiet above its options, no icon; as wide as their longest line, up
// to a reading width. CodeMirror's own look is a monospace list of 10em, its details in italics.
const COMPLETION_WIDTH = '24rem';
const COMPLETION_HEIGHT = '20rem';

const COMPLETION_LOOK = EditorView.theme({
  '.cm-tooltip.cm-tooltip-autocomplete': { padding: '4px', borderRadius: 'var(--radius-lg)' },
  '.cm-tooltip.cm-tooltip-autocomplete > ul': {
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--text-sm)',
    maxWidth: COMPLETION_WIDTH,
    maxHeight: COMPLETION_HEIGHT,
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    padding: '4px 8px',
    borderRadius: 'var(--radius-sm)',
    lineHeight: '1.4',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > completion-section': {
    padding: '6px 8px 2px',
    borderBottom: 'none',
    fontSize: 'var(--text-xs)',
    fontWeight: '500',
    color: 'var(--text-3)',
    opacity: '1',
  },
  '.cm-completionDetail': {
    marginLeft: '0',
    fontStyle: 'normal',
    fontSize: 'var(--text-xs)',
    color: 'var(--text-3)',
    whiteSpace: 'normal',
  },
  '.cm-completionMatchedText': { textDecoration: 'none', fontWeight: '600' },
  [`.${CODE_COMPLETION_CLASS} .cm-completionLabel`]: {
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-xs)',
  },
});

// The editor drawn with the theme's variables (ui/global.css), never with values: the same rules read
// the light and the dark tokens, so the editor follows the theme as every page does
// (design/dashboard/07-PROMPTS.md, Markdown: headings weight 600, code mono on muted, the active line
// on secondary).
const EDITOR_LOOK = EditorView.theme({
  '&': {
    height: '100%',
    color: 'var(--foreground)',
    backgroundColor: 'var(--background)',
    fontSize: 'var(--text-sm)',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.6' },
  '.cm-content': { caretColor: 'var(--foreground)', padding: '12px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--foreground)' },
  '.cm-gutters': {
    backgroundColor: 'var(--background)',
    color: 'var(--text-3)',
    borderRight: '1px solid var(--border)',
  },
  '.cm-activeLine': { backgroundColor: 'var(--secondary)' },
  '.cm-activeLineGutter': { backgroundColor: 'var(--secondary)', color: 'var(--foreground)' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'var(--selected)',
  },
  '.cm-selectionMatch': { backgroundColor: 'var(--accent)' },
  '.cm-panels': {
    backgroundColor: 'var(--card)',
    color: 'var(--foreground)',
    borderColor: 'var(--border)',
  },
  '.cm-panels.cm-panels-top': { borderBottom: '1px solid var(--border)' },
  '.cm-textfield': {
    backgroundColor: 'var(--background)',
    border: '1px solid var(--input)',
    borderRadius: 'var(--radius-sm)',
  },
  '.cm-button': {
    backgroundImage: 'none',
    backgroundColor: 'var(--secondary)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-sm)',
  },
  '.cm-tooltip': {
    backgroundColor: 'var(--popover)',
    color: 'var(--popover-foreground)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-md)',
  },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    backgroundColor: 'var(--accent)',
    color: 'var(--accent-foreground)',
  },
  '.cm-foldPlaceholder': {
    backgroundColor: 'var(--muted)',
    color: 'var(--text-3)',
    border: 'none',
  },
});

// The text drawn as a document (markdown-live.ts, D170): the sans face at a reading size in a centred
// column of 45rem, the headings at their sizes, code in mono on muted, no line picked out. The rules
// hang on the class the live extension puts on the editor, so that Markdown's source keeps the look
// above.
const LIVE = `&.${LIVE_CLASS}`;

// The document's own measures, which the dashboard's scale (ui/global.css: 11 to 20 px, a tool's)
// does not have: its reading column, and a title's size and tracking.
const READING_COLUMN = '45rem';
const TITLE_SIZE = '1.75rem';
const TITLE_TRACKING = '-0.02em';

const DOCUMENT_LOOK = EditorView.theme({
  [`${LIVE} .cm-scroller`]: { fontFamily: 'var(--font-sans)', lineHeight: '1.65' },
  [`${LIVE} .cm-content`]: {
    maxWidth: READING_COLUMN,
    margin: '0 auto',
    padding: '2rem 1.5rem 6rem',
    fontSize: 'var(--text-lg)',
    color: 'var(--text-2)',
  },
  [`${LIVE} .cm-activeLine`]: { backgroundColor: 'transparent' },
  [`${LIVE} .cm-live-h1, ${LIVE} .cm-live-h2, ${LIVE} .cm-live-h3, ${LIVE} .cm-live-h4`]: {
    color: 'var(--foreground)',
    fontWeight: '600',
  },
  [`${LIVE} .cm-live-h1`]: {
    fontSize: TITLE_SIZE,
    lineHeight: '1.25',
    letterSpacing: TITLE_TRACKING,
    paddingTop: '1.5rem',
    paddingBottom: '0.25rem',
  },
  [`${LIVE} .cm-live-h2`]: {
    fontSize: 'var(--text-2xl)',
    lineHeight: '1.3',
    letterSpacing: '-0.01em',
    paddingTop: '1.25rem',
    paddingBottom: '0.125rem',
  },
  [`${LIVE} .cm-live-h3`]: { fontSize: 'var(--text-xl)', lineHeight: '1.35', paddingTop: '1rem' },
  [`${LIVE} .cm-live-h4`]: { paddingTop: '0.5rem' },
  // A quote with its rule on the left, in the second text colour; a list's bullet in the third.
  [`${LIVE} .cm-live-quote`]: {
    borderLeft: '3px solid var(--border)',
    paddingLeft: '1rem',
    color: 'var(--text-2)',
  },
  [`${LIVE} .cm-live-bullet`]: { color: 'var(--text-3)' },
  [`${LIVE} .cm-live-code`]: {
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--text-sm)',
    backgroundColor: 'var(--muted)',
  },
});

// Markdown's marks, in the tokens: a heading weight 600, code on muted, a link underlined, the marks
// themselves (#, *, `) in the third text colour.
const MARKDOWN_HIGHLIGHT = HighlightStyle.define([
  { tag: tags.heading, fontWeight: '600' },
  { tag: tags.strong, fontWeight: '600' },
  { tag: tags.emphasis, fontStyle: 'italic' },
  { tag: tags.strikethrough, textDecoration: 'line-through' },
  {
    tag: tags.monospace,
    fontFamily: 'var(--font-mono)',
    backgroundColor: 'var(--muted)',
    borderRadius: '3px',
  },
  { tag: tags.link, textDecoration: 'underline' },
  { tag: tags.url, color: 'var(--text-2)' },
  { tag: tags.quote, color: 'var(--text-2)' },
  { tag: [tags.processingInstruction, tags.meta, tags.contentSeparator], color: 'var(--text-3)' },
  { tag: [tags.angleBracket, tags.tagName, tags.comment], color: 'var(--text-2)' },
]);

export const CODE_EDITOR_THEME: Extension = [
  EDITOR_LOOK,
  COMPLETION_LOOK,
  DOCUMENT_LOOK,
  syntaxHighlighting(MARKDOWN_HIGHLIGHT),
];
