import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { ConfirmButton } from './ConfirmButton';

// A question asked before something hard to undo: dismissed or answered, the focus comes back to the
// button that asked it — BusyButton takes the trigger's ref (D230).

describe('ConfirmButton', () => {
  test.each([
    ['dismissed', 'Keep it'],
    ['answered', 'Remove'],
  ])(
    'Given its question %s, then the focus is back on the button that asked it',
    async (_how, answer) => {
      const user = userEvent.setup();
      render(
        <ConfirmButton
          title="Remove the key?"
          confirmLabel="Remove"
          dismissLabel="Keep it"
          onConfirm={vi.fn()}
        >
          Remove key
        </ConfirmButton>,
      );
      const trigger = screen.getByRole('button', { name: 'Remove key' });

      await user.click(trigger);
      await user.click(await screen.findByRole('button', { name: answer }));

      expect(document.activeElement).toBe(trigger);
    },
  );
});
