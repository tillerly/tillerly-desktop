import { describe, expect, test } from 'vitest';
import { SWAP_CONTROL_ATTRIBUTE, swapFocusTargetOf } from './swap-focus';

// Where the focus goes once a control swapped itself: the first shown control of what replaced it;
// back, the control marked to swap, else the first shown control (D230).

const boxOf = (html: string): HTMLElement => {
  const box = document.createElement('div');
  box.innerHTML = html;
  return box;
};

describe('swapFocusTargetOf', () => {
  test('Given what replaced the control, then the focus goes to its first control shown, past a hidden and a disabled one', () => {
    const box = boxOf(
      '<input aria-hidden="true" name="a"><input disabled name="b"><input name="title"><button>Cancel</button>',
    );

    expect(swapFocusTargetOf(box, true)?.getAttribute('name')).toBe('title');
  });

  test('Given the control back, then the focus goes to the one marked to swap, not the first button', () => {
    const box = boxOf(`<button>Copy</button><button ${SWAP_CONTROL_ATTRIBUTE}>Edit</button>`);

    expect(swapFocusTargetOf(box, false)?.textContent).toBe('Edit');
  });

  test('Given the control back with none marked, then the focus goes to its first control shown', () => {
    expect(swapFocusTargetOf(boxOf('<button>Copy</button>'), false)?.textContent).toBe('Copy');
  });

  test('Given nothing to hold the focus, then none', () => {
    expect(swapFocusTargetOf(boxOf('<p>Nothing</p>'), true)).toBeNull();
  });
});
