import type { ActorType } from '@tillerly/contracts/actors/actors.types';
import type { EditorView } from '@codemirror/view';
import { useEffect, useRef, useState } from 'react';
import { CodeEditor } from '@tillerly/ui/organisms/CodeEditor';
import { blockExtensionsOf, placeholdersEffectOf } from '@tillerly/ui/organisms/editor-extensions';
import { blockPlaceholdersOf, placeholderSpecOf } from './placeholders';

interface BlockTextEditorProps {
  // The text it opens on, read once, when it mounts (CodeEditor).
  initialText: string;
  // The actors checked in the block's form: its placeholders follow them, any of them.
  actors: readonly ActorType[];
  // What the text is, for a screen reader.
  label: string;
  // Each change of the text. Read once, as the editor's extensions are: a state's setter.
  onText: (text: string) => void;
}

// A built-in block's text in the control panel's form, in the editor of the interface's package
// (D178): Markdown, its placeholders marked and offered after `{{` for the actors checked, as the
// dashboard's Prompt Studio does for a member's block.
//
// A block's text in the Studio's editor (07-PROMPTS.md, New block; §3): Markdown, about 12 lines, its
// placeholders marked and offered after `{{` for the actors checked. Only the marks and the completion
// change with the actors, never the text.
export const BlockTextEditor = ({ initialText, actors, label, onText }: BlockTextEditorProps) => {
  const view = useRef<EditorView | null>(null);
  const [extensions] = useState(() =>
    blockExtensionsOf(initialText, placeholderSpecOf(blockPlaceholdersOf(actors)), onText),
  );
  // CodeMirror is outside React: the actors checked reach its compartment by an effect.
  useEffect(() => {
    view.current?.dispatch({
      effects: placeholdersEffectOf(placeholderSpecOf(blockPlaceholdersOf(actors))),
    });
  }, [actors]);
  return (
    <CodeEditor
      initialText={initialText}
      extensions={extensions}
      label={label}
      onView={(mounted) => {
        view.current = mounted;
      }}
      className="h-72 rounded-md border focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50"
    />
  );
};
