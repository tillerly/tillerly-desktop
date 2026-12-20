import { EditorSelection, EditorState, type ChangeSpec } from '@codemirror/state';
import { describe, expect, test } from 'vitest';
import { promptBlock } from '@/mocks/fixtures/prompts';
import { blockInsertionOf, type InsertPlace } from '@tillerly/ui/organisms/block-insertion';
import { blockGroupsOf, insertableOf, insertPlaceOf } from './blocks';

// The Block Library's rules: where a block goes in the draft and what it adds there, which
// groups the panel shows, and when a block can go in at all.
//
// A block at the cursor mid-line, in place of a selection, where it is dropped, after the section
// chosen in Outline (its sub-sections included), at the end with none chosen or one renamed, each
// with a blank line around it and the cursor after it; a CRLF text's line breaks; one undo step,
// made as a paste; the groups for All, Built-in and Yours, for an actor and for every one; when a
// block can go in.

const TESTING = '### Checking your changes\n\n- Run the checks.';

const PROMPT = ['Lead.', '', '## Scope', 'Scope text.', '', '## Output', 'Output text.', ''].join(
  '\n',
);

// The editor's state on a text, its selection where given; CRLF texts joined as CodeMirror is told.
const stateOf = (text: string, anchor = 0, head = anchor, lineBreak = '\n'): EditorState =>
  EditorState.create({
    doc: text,
    selection: EditorSelection.single(anchor, head),
    extensions: lineBreak === '\n' ? [] : EditorState.lineSeparator.of(lineBreak),
  });

// What the editor holds once the insertion is applied, and where its cursor is.
const inserted = (state: EditorState, place: InsertPlace) => {
  const spec = blockInsertionOf(state, TESTING, place);
  const after = state.update({
    changes: spec.changes as ChangeSpec,
    selection: spec.selection,
  }).state;
  return { text: after.sliceDoc(), cursor: after.selection.main.head };
};

// Where a block goes by the Studio's mode; what an insertion writes wherever it goes is the
// package's (block-insertion.test.ts of @tillerly/ui).
describe('a block put into the draft, by mode', () => {
  test('Given the cursor mid-line in Markdown, when a block is inserted, then its text goes there whole, a blank line before and after it, and the cursor after it', () => {
    const state = stateOf('Run it now.', 4);

    const { text, cursor } = inserted(state, insertPlaceOf('markdown', null));

    expect(text).toBe(`Run \n\n${TESTING}\n\nit now.`);
    expect(cursor).toBe(`Run \n\n${TESTING}`.length);
  });

  test('Given a section chosen in Blocks, when a block is inserted, then it goes after the whole section, as a section of its own before the next', () => {
    const place = insertPlaceOf('outline', { index: 0, title: 'Scope' });

    const { text } = inserted(stateOf(PROMPT), place);

    expect(text).toBe(`Lead.\n\n## Scope\nScope text.\n\n${TESTING}\n\n## Output\nOutput text.\n`);
  });

  test('Given no section chosen in Blocks, or one since renamed, when a block is inserted, then it goes at the end of the text', () => {
    const atTheEnd = `${PROMPT}\n${TESTING}\n`;

    expect(inserted(stateOf(PROMPT), insertPlaceOf('outline', null)).text).toBe(atTheEnd);
    expect(
      inserted(stateOf(PROMPT), insertPlaceOf('outline', { index: 0, title: 'Renamed' })).text,
    ).toBe(atTheEnd);
  });
});

describe('the panel’s groups', () => {
  const blocks = [
    promptBlock('builtin', 'Role & objective', ['triage', 'resolver', 'planner', 'publisher'], 'R'),
    promptBlock('builtin', 'Testing', ['resolver'], TESTING),
    promptBlock('custom', 'My checks', ['resolver'], 'M'),
  ];
  const titlesAndNames = (groups: ReturnType<typeof blockGroupsOf>) =>
    groups.map((group) => [group.title, group.blocks.map((block) => block.name)]);

  test('Given the Resolver’s blocks, when All is chosen, then they are grouped, the Resolver’s own first: for the Resolver, for every agent, Yours', () => {
    expect(titlesAndNames(blockGroupsOf(blocks, 'resolver', 'all'))).toEqual([
      ['For the Resolver', ['Testing']],
      ['For every agent', ['Role & objective']],
      ['Yours', ['My checks']],
    ]);
  });

  test('Given Built-in or Yours, then only those groups show; every actor’s blocks name no actor', () => {
    expect(titlesAndNames(blockGroupsOf(blocks, null, 'builtin'))).toEqual([
      ['For every agent', ['Role & objective']],
      ['For some agents', ['Testing']],
    ]);
    expect(titlesAndNames(blockGroupsOf(blocks, 'resolver', 'custom'))).toEqual([
      ['Yours', ['My checks']],
    ]);
    expect(blockGroupsOf(blocks.slice(0, 2), 'resolver', 'custom')).toEqual([]);
  });
});

describe('when a block can go in', () => {
  test('Given the draft shown and typed in, then yes; a text read, an archived prompt or a conflict, no', () => {
    expect(insertableOf('draft', true, 'saved')).toBe(true);
    expect(insertableOf('draft', true, 'unsaved')).toBe(true);
    expect(insertableOf('reading', true, 'saved')).toBe(false);
    expect(insertableOf('compare', true, 'saved')).toBe(false);
    expect(insertableOf('draft', false, 'saved')).toBe(false);
    expect(insertableOf('draft', true, 'conflict')).toBe(false);
  });
});
