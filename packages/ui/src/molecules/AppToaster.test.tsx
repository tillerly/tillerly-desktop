import { act, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import { describe, expect, test } from 'vitest';
import { AppToaster } from './AppToaster';

// Proves where an application's toasts say themselves: at the top, in the middle — never over the
// footers at the bottom, where the buttons a person presses next are.
describe('AppToaster', () => {
  test('Given a toast, when it is said, then it stands at the top, in the middle', async () => {
    render(<AppToaster />);

    act(() => {
      toast.success('Bitbucket saved');
    });

    const said = await screen.findByText('Bitbucket saved');
    const toaster = said.closest('[data-sonner-toaster]');
    expect(toaster?.getAttribute('data-y-position')).toBe('top');
    expect(toaster?.getAttribute('data-x-position')).toBe('center');
  });
});
