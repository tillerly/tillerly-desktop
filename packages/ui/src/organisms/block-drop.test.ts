import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { blockDropExtension } from './block-drop';
import { BLOCK_DRAG_TYPE, startBlockDrag } from './block-insertion';
import { editableOf } from './editor-extensions';

// A block dragged from a list and dropped on the editor, with no word of a prompt (D178): it goes
// where it is dropped, as paragraphs of its own, and never into a text that cannot be typed in.

const BLOCK = '### Checking';

const views: EditorView[] = [];

afterEach(() => {
  views.splice(0).forEach((view) => view.destroy());
  vi.restoreAllMocks();
});

const editorOn = (doc: string, editable = true): EditorView => {
  const view = new EditorView({
    state: EditorState.create({ doc, extensions: [blockDropExtension, editableOf(editable)] }),
    parent: document.body,
  });
  views.push(view);
  return view;
};

// What a drag carries, as the browser's DataTransfer does — which jsdom lacks, as it lacks DragEvent.
class TestTransfer {
  effectAllowed = 'none';
  private readonly data = new Map<string, string>();
  setData(type: string, text: string): void {
    this.data.set(type, text);
  }
  getData(type: string): string {
    return this.data.get(type) ?? '';
  }
}

// The one cast: the test's transfer stands for the browser's.
const transferOf = (transfer: TestTransfer): DataTransfer => transfer as unknown as DataTransfer;

// The block dragged (startBlockDrag), dropped at a position of the text: jsdom lays nothing out, so
// where the pointer is in the text is said directly.
const drop = (view: EditorView, position: number): Event => {
  vi.spyOn(view, 'posAtCoords').mockReturnValue(position);
  const transfer = new TestTransfer();
  startBlockDrag(transferOf(transfer), BLOCK);
  const event = new Event('drop', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'dataTransfer', { value: transfer });
  view.contentDOM.dispatchEvent(event);
  return event;
};

describe('blockDropExtension', () => {
  test('Given a block dropped between two lines, then it goes there as paragraphs of its own', () => {
    const view = editorOn('One.\nTwo.');

    const event = drop(view, 5);

    expect(event.defaultPrevented).toBe(true);
    expect(view.state.sliceDoc()).toBe(`One.\n\n${BLOCK}\n\nTwo.`);
  });

  test('Given a text that cannot be typed in, when a block is dropped, then nothing is written', () => {
    const view = editorOn('Read me.', false);

    drop(view, 0);

    expect(view.state.sliceDoc()).toBe('Read me.');
  });
});

describe('startBlockDrag', () => {
  test('Given a block dragged, then its text travels under the editor’s type and as plain text', () => {
    const transfer = new TestTransfer();

    startBlockDrag(transferOf(transfer), BLOCK);

    expect(transfer.getData(BLOCK_DRAG_TYPE)).toBe(BLOCK);
    expect(transfer.effectAllowed).toBe('copy');
  });
});
