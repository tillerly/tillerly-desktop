import { EditorView } from '@codemirror/view';
import { BLOCK_DRAG_TYPE, blockInsertionOf } from './block-insertion';

// A block dragged from a list (startBlockDrag) and dropped on the editor (the platform's drag
// events, no library): put where it is dropped as paragraphs of its own, as Insert would — one undo
// step —, and nothing in a text that cannot be typed in. Anything else dropped is CodeMirror's own:
// a text, or a file's text (accepted as text, as a paste would be).
export const blockDropExtension = EditorView.domEventHandlers({
  drop: (event, view) => {
    const text = event.dataTransfer?.getData(BLOCK_DRAG_TYPE) ?? '';
    if (text === '') {
      return false;
    }
    event.preventDefault();
    const position = view.posAtCoords({ x: event.clientX, y: event.clientY });
    if (position !== null && !view.state.readOnly) {
      view.dispatch(blockInsertionOf(view.state, text, { kind: 'at', position }));
    }
    return true;
  },
});
