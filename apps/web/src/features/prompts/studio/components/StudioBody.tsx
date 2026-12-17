import type { ReactNode } from 'react';
import { cn } from '@tillerly/ui/lib/utils';
import type { OutlineSection } from '@tillerly/ui/organisms/section-outline';
import { editorTextOf } from '@tillerly/ui/organisms/editor-text';
import { SectionOutline } from '@tillerly/ui/organisms/SectionOutline';
import { MODE_LAYOUT, outlineWordsOf, shownClassOf, type StudioMode } from '../studio';
import type { StudioCommands } from '../use-studio';
import { StudioPreview } from './StudioPreview';
import type { ActorPromptsView } from '@tillerly/contracts/custom-prompts/custom-prompts.types';

interface StudioBodyProps {
  mode: StudioMode;
  text: string;
  part: ActorPromptsView;
  readOnly: boolean;
  commands: StudioCommands;
  // The text's editor: mounted once, shown or hidden by the mode.
  editor: ReactNode;
  // A section's row focused in Blocks: where Insert of the Block Library puts a block.
  onChoose: (section: OutlineSection, index: number) => void;
}

// Blocks: the outline of the text, its moves sent to the editor, one undo step each. It is read at the
// editor's positions, which are not the text's when its line breaks are Windows ones.
const Outline = ({
  shown,
  text,
  readOnly,
  commands,
  onChoose,
}: Omit<StudioBodyProps, 'mode' | 'part' | 'editor'> & { shown: boolean }) => {
  if (!shown) {
    return null;
  }
  return (
    <div className="min-h-0 overflow-y-auto p-4">
      <SectionOutline
        text={editorTextOf(text)}
        readOnly={readOnly}
        words={outlineWordsOf()}
        onEdit={commands.applyOutline}
        onOpen={commands.openAt}
        onChoose={onChoose}
      />
    </div>
  );
};

// One text in the mode chosen of the Studio's five (D170): Edit, the document drawn as it is typed;
// Markdown; Preview; the two side by side; or Blocks, the text as its sections. The editor stays
// mounted in every mode, so that switching changes no byte of the text.
//
// One text in the mode chosen (07-PROMPTS.md, The modes): Blocks, Markdown, Preview, or Markdown and
// Preview side by side. The editor is never unmounted: switching changes no byte of the text, and its
// history lives across the modes.
export const StudioBody = ({
  mode,
  text,
  part,
  readOnly,
  commands,
  editor,
  onChoose,
}: StudioBodyProps) => {
  const layout = MODE_LAYOUT[mode];
  return (
    <div className={cn('grid min-h-0 flex-1 grid-rows-1', layout.columns)}>
      <Outline
        shown={layout.outline}
        text={text}
        readOnly={readOnly}
        commands={commands}
        onChoose={onChoose}
      />
      <div className={shownClassOf(layout.editor)}>{editor}</div>
      <StudioPreview
        shown={layout.preview}
        text={text}
        part={part}
        onEdit={() => commands.openAt(0)}
      />
    </div>
  );
};
