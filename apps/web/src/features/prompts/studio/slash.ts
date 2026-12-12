import type { PromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import type { Completion, CompletionContext, CompletionSource } from '@codemirror/autocomplete';
import { syntaxTree } from '@codemirror/language';
import type { EditorState } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';
import { i18n } from '@/lib/i18n/i18n';
import type { PromptsKey } from '../library';
import { blockInsertionOf } from '@tillerly/ui/organisms/block-insertion';

// The slash menu of the document (D170): `/` typed at the start of a line offers what Markdown
// writes for a heading, a list, a quote or code, then the blocks of the prompt's actor — inserted as
// the Block Library inserts them, a copy in paragraphs of its own. Two sources, so that what Markdown
// writes never waits for the blocks to be read. Like every completion it only proposes: the text is
// written when the member chooses.

// A `/` at the start of a line and the word typed after it.
const SLASH = /^\/[^\s/]*$/;

// The word alone, once the menu is open: what narrows it.
const SLASH_WORD = /^[^\s/]*$/;

// Inside code a `/` is a path or a comment, never a command.
const CODE: ReadonlySet<string> = new Set(['FencedCode', 'CodeBlock', 'CodeText', 'InlineCode']);

const isInCode = (state: EditorState, at: number): boolean => {
  for (let node = syntaxTree(state).resolveInner(at, -1); ;) {
    if (CODE.has(node.name)) {
      return true;
    }
    if (node.parent === null) {
      return false;
    }
    node = node.parent;
  }
};

// Where the word after the slash starts, when the menu opens here; null when it does not.
const slashWordAt = (context: CompletionContext): number | null => {
  const typed = context.matchBefore(SLASH);
  return typed === null || isInCode(context.state, typed.from) ? null : typed.from + 1;
};

// The typed `/word` replaced: the range starts one before the word, at the slash.
const slashStartOf = (wordFrom: number): number => wordFrom - 1;

// What Markdown writes for each format, and how far into it the cursor is left: at its end, or — a
// block of code — on the empty line between its fences.
interface SlashFormatText {
  text: string;
  cursor: number;
}

const FENCE = '```';

// The slash menu of the Studio's document (D170): the Markdown formats `/` offers at the start of a
// line, then the blocks of the prompt's actor — two completion sources, the formats never waiting
// for the blocks to be read.
export const SLASH_FORMATS = ['heading', 'bulleted', 'numbered', 'quote', 'code'] as const;
type SlashFormat = (typeof SLASH_FORMATS)[number];

const atItsEnd = (text: string): SlashFormatText => ({ text, cursor: text.length });

const SLASH_FORMAT_TEXT: Record<SlashFormat, SlashFormatText> = {
  heading: atItsEnd('## '),
  bulleted: atItsEnd('- '),
  numbered: atItsEnd('1. '),
  quote: atItsEnd('> '),
  code: { text: `${FENCE}\n\n${FENCE}`, cursor: FENCE.length + 1 },
};

const SLASH_FORMAT_WORD: Record<SlashFormat, PromptsKey> = {
  heading: 'studio.slash.heading',
  bulleted: 'studio.slash.bulleted',
  numbered: 'studio.slash.numbered',
  quote: 'studio.slash.quote',
  code: 'studio.slash.code',
};

// The menu's two groups, in this order.
const FORMAT_RANK = 0;
const BLOCK_RANK = 1;

const formatOptionOf = (format: SlashFormat): Completion => ({
  label: i18n.t(`prompts:${SLASH_FORMAT_WORD[format]}`),
  type: 'keyword',
  section: { name: i18n.t('prompts:studio.slash.formats'), rank: FORMAT_RANK },
  apply: (view: EditorView, _completion: Completion, from: number, to: number) => {
    const start = slashStartOf(from);
    const { text, cursor } = SLASH_FORMAT_TEXT[format];
    view.dispatch({
      changes: { from: start, to, insert: text },
      selection: { anchor: start + cursor },
      userEvent: 'input.complete',
    });
  },
});

const blockOptionOf = (block: PromptBlockView): Completion => ({
  label: block.name,
  detail: block.description ?? undefined,
  type: 'text',
  section: { name: i18n.t('prompts:studio.slash.blocks'), rank: BLOCK_RANK },
  apply: (view: EditorView, _completion: Completion, from: number, to: number) => {
    const typed = view.state.update({ selection: { anchor: slashStartOf(from), head: to } }).state;
    view.dispatch(blockInsertionOf(typed, block.text, { kind: 'selection' }));
  },
});

export const slashFormatOptions = (): Completion[] => SLASH_FORMATS.map(formatOptionOf);

export const slashBlockOptionsOf = (blocks: readonly PromptBlockView[]): Completion[] =>
  blocks.map(blockOptionOf);

// What Markdown writes: offered at once, with no read.
export const slashFormatSource: CompletionSource = (context) => {
  const from = slashWordAt(context);
  return from === null ? null : { from, options: slashFormatOptions(), validFor: SLASH_WORD };
};

// The actor's blocks, read when the menu opens: a read that fails offers none, and leaves the formats.
export const slashBlockSource =
  (readBlocks: () => Promise<readonly PromptBlockView[]>): CompletionSource =>
  async (context) => {
    const from = slashWordAt(context);
    if (from === null) {
      return null;
    }
    const blocks = await readBlocks().catch(() => []);
    return { from, options: slashBlockOptionsOf(blocks), validFor: SLASH_WORD };
  };
