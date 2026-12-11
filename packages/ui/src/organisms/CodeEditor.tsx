import { EditorState, type Extension } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { useEffect, useRef } from 'react';
import { cn } from '@tillerly/ui/lib/utils';
import { CODE_EDITOR_THEME } from './code-editor-theme';

interface CodeEditorProps {
  // The text it opens on: read once, when it mounts. From then on the editor's state holds the text —
  // never fed back from a prop, so that nothing rewrites what was typed — and whoever needs it reads
  // it from the view (`state.sliceDoc()`), or from an update listener among the extensions.
  initialText: string;
  // Everything the editor does beyond showing a text in the theme: history, key bindings, a language,
  // its marks, read-only… Read once too: change them through compartments on the view.
  extensions: readonly Extension[];
  // What the text is, for a screen reader.
  label: string;
  // Its view once mounted, null once gone: for the commands outside it (undo, an insertion…).
  onView: (view: EditorView | null) => void;
  className?: string;
}

// A text in CodeMirror 6, mounted on a div (design/dashboard/07-PROMPTS.md, Components): the theme's
// tokens, light and dark; the rest is the extensions it is given.
export const CodeEditor = ({
  initialText,
  extensions,
  label,
  onView,
  className,
}: CodeEditorProps) => {
  const parent = useRef<HTMLDivElement>(null);
  // What it mounts with, kept from its first render: the editor is created once.
  const start = useRef({ initialText, extensions, label, onView });
  useEffect(() => {
    const { current } = start;
    const view = new EditorView({
      state: EditorState.create({
        doc: current.initialText,
        extensions: [
          CODE_EDITOR_THEME,
          EditorView.contentAttributes.of({ 'aria-label': current.label }),
        ].concat(current.extensions),
      }),
      parent: parent.current ?? undefined,
    });
    current.onView(view);
    return () => {
      current.onView(null);
      view.destroy();
    };
  }, []);
  return <div ref={parent} className={cn('h-full min-h-0 overflow-hidden', className)} />;
};
