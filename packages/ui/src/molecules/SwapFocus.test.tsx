import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, test } from 'vitest';
import { SwapButton } from './SwapButton';
import { SwapFocus } from './SwapFocus';

// A control that swaps itself for a form (D230): Edit moves the focus to the form's first field, and
// Cancel back to Edit; the first render moves it nowhere.

const Editable = ({ editing: start = false }: { editing?: boolean }) => {
  const [editing, setEditing] = useState(start);
  return (
    <>
      <button type="button">Before</button>
      <SwapFocus
        swapped={editing}
        control={
          <div>
            <button type="button">Copy</button>
            <SwapButton onClick={() => setEditing(true)}>Edit</SwapButton>
          </div>
        }
        replacement={
          <form>
            <input aria-label="Title" />
            <button type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </form>
        }
      />
    </>
  );
};

describe('SwapFocus', () => {
  test('Given a control, when it swaps itself for its form, then the focus is on the form’s first field', () => {
    render(<Editable />);

    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Title' }));
  });

  test('Given the form, when it returns to the control, then the focus is on the control that swaps it, not the first button', () => {
    render(<Editable />);
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit' }));
  });

  test('Given the focus elsewhere, when the control renders already swapped, then the focus stays where it was', () => {
    const elsewhere = document.createElement('button');
    document.body.append(elsewhere);
    elsewhere.focus();

    render(<Editable editing />);

    expect(document.activeElement).toBe(elsewhere);
    elsewhere.remove();
  });
});
