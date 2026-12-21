import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { NativeSelectOption } from '@tillerly/ui/atoms/native-select';
import { BusyButton } from './BusyButton';
import { BusySelect } from './BusySelect';
import { BusySwitch } from './BusySwitch';
import { Segmented } from './Segmented';

// A switch, a select and a Segmented whose change is written: each says it is busy, stays focusable
// (never disabled), and a change asked meanwhile is ignored; idle, it is made (D230).

describe('controls whose change is written', () => {
  test.each([true, false])(
    'Given a switch busy: %s, when it is pressed, then it changes only idle, and keeps the focus',
    (busy) => {
      const onCheckedChange = vi.fn();
      render(
        <BusySwitch
          aria-label="Enabled"
          checked={false}
          busy={busy}
          onCheckedChange={onCheckedChange}
        />,
      );
      const control = screen.getByRole('switch', { name: 'Enabled' });
      control.focus();

      fireEvent.click(control);

      expect(onCheckedChange.mock.calls.length).toBe(busy ? 0 : 1);
      expect(control.hasAttribute('disabled')).toBe(false);
      expect(control.getAttribute('aria-busy')).toBe(busy ? 'true' : null);
      expect(document.activeElement).toBe(control);
    },
  );

  test.each([true, false])(
    'Given a select busy: %s, when an option is chosen, then it changes only idle, and is never disabled',
    (busy) => {
      const onChange = vi.fn();
      render(
        <BusySelect aria-label="Role" value="member" busy={busy} onChange={onChange}>
          <NativeSelectOption value="member">Member</NativeSelectOption>
          <NativeSelectOption value="admin">Admin</NativeSelectOption>
        </BusySelect>,
      );
      const select = screen.getByRole('combobox', { name: 'Role' });

      fireEvent.change(select, { target: { value: 'admin' } });

      expect(onChange.mock.calls.length).toBe(busy ? 0 : 1);
      expect(select.hasAttribute('disabled')).toBe(false);
      expect(select.getAttribute('aria-busy')).toBe(busy ? 'true' : null);
    },
  );

  test.each([true, false])(
    'Given a Segmented busy: %s, when another option is pressed, then it changes only idle',
    (busy) => {
      const onChange = vi.fn();
      render(
        <Segmented
          label="Source"
          options={[
            { value: 'folder', label: 'Your folder' },
            { value: 'code_host', label: 'Your code host' },
          ]}
          value="folder"
          busy={busy}
          onChange={onChange}
        />,
      );

      fireEvent.click(screen.getByRole('radio', { name: 'Your code host' }));

      expect(onChange.mock.calls.length).toBe(busy ? 0 : 1);
      expect(screen.getByRole('radio', { name: 'Your code host' }).hasAttribute('disabled')).toBe(
        false,
      );
    },
  );

  test.each([
    { size: 'default', label: 'a label', content: 1 },
    { size: 'icon-sm', label: 'an icon alone', content: 0 },
  ] as const)(
    'Given a busy button of $label, then its content beside the spinner is $content',
    ({ size, content }) => {
      render(
        <BusyButton size={size} aria-label="Remove" busy>
          <span data-testid="content">✕</span>
        </BusyButton>,
      );

      expect(screen.getByRole('status')).toBeTruthy();
      expect(screen.queryAllByTestId('content')).toHaveLength(content);
    },
  );
});
