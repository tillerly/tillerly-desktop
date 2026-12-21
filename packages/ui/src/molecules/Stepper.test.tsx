import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { Stepper } from './Stepper';

// A stepper whose change is written: its buttons say they are busy and keep the focus, a press then
// does nothing, and once written an Enter steps again (D230).

const Limit = ({ busy, onChange }: { busy: boolean; onChange: (next: number) => void }) => {
  const [value] = useState(2);
  return (
    <Stepper
      value={value}
      min={1}
      max={5}
      onChange={onChange}
      label="Limit"
      decreaseLabel="Lower the limit"
      increaseLabel="Raise the limit"
      busy={busy}
    />
  );
};

describe('Stepper while its change is written', () => {
  test('Given a change being written, when Raise is pressed, then nothing steps and the focus stays on it', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Limit busy onChange={onChange} />);
    const raise = screen.getByRole('button', { name: 'Raise the limit' });
    raise.focus();

    await user.keyboard('{Enter}');

    expect(onChange).not.toHaveBeenCalled();
    expect(raise.getAttribute('aria-busy')).toBe('true');
    expect(document.activeElement).toBe(raise);
  });

  test('Given the change written, when Enter is pressed again on the focused button, then it steps', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<Limit busy onChange={onChange} />);
    const raise = screen.getByRole('button', { name: 'Raise the limit' });
    raise.focus();

    rerender(<Limit busy={false} onChange={onChange} />);
    await user.keyboard('{Enter}');

    expect(document.activeElement).toBe(raise);
    expect(onChange).toHaveBeenCalledWith(3);
  });

  test.each([
    {
      value: 1,
      at: 'its least',
      disabledButton: 'Lower the limit',
      enabledButton: 'Raise the limit',
    },
    {
      value: 5,
      at: 'its most',
      disabledButton: 'Raise the limit',
      enabledButton: 'Lower the limit',
    },
  ])(
    'Given the value at $at while its change is written, then $disabledButton is disabled and $enabledButton is not',
    ({ value, disabledButton, enabledButton }) => {
      render(
        <Stepper
          value={value}
          min={1}
          max={5}
          onChange={vi.fn()}
          label="Limit"
          decreaseLabel="Lower the limit"
          increaseLabel="Raise the limit"
          busy
        />,
      );

      expect(screen.getByRole('button', { name: disabledButton }).hasAttribute('disabled')).toBe(
        true,
      );
      expect(screen.getByRole('button', { name: enabledButton }).hasAttribute('disabled')).toBe(
        false,
      );
    },
  );
});
