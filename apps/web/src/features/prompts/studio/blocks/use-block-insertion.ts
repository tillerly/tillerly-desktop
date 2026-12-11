import type { PromptBlockView } from '@tillerly/contracts/custom-prompts/prompt-blocks/prompt-blocks.types';
import { useState } from 'react';
import type { OutlineSection } from '@tillerly/ui/organisms/section-outline';
import type { StudioState } from '../use-studio';
import type { ChosenSection } from '@tillerly/ui/organisms/block-insertion';
import { insertableOf, insertedLineOf, insertPlaceOf } from './blocks';

// What the Block Library does to the draft: whether a block can go in now, the section chosen in
// Blocks, and a block inserted where the mode says.
export interface BlockInsertion {
  insertable: boolean;
  choose: (section: OutlineSection, index: number) => void;
  insert: (block: PromptBlockView) => void;
  // What a screen reader was last told: the block inserted and the line the cursor is on.
  announced: string;
}

// Insert puts a block at the cursor in Markdown and Split (and Preview, where the cursor stays where
// it was), after the section last chosen in Blocks — the end of the text when none is (07-PROMPTS.md).
export const useBlockInsertion = (studio: StudioState): BlockInsertion => {
  const [chosen, setChosen] = useState<ChosenSection | null>(null);
  const [announced, setAnnounced] = useState('');
  return {
    insertable: insertableOf(studio.view, studio.editable, studio.autosave.state),
    choose: (section, index) => setChosen({ index, title: section.title }),
    insert: (block) => {
      const line = studio.commands.insertBlock(block.text, insertPlaceOf(studio.mode, chosen));
      setAnnounced(insertedLineOf(block.name, line));
    },
    announced,
  };
};
