import type { CredentialInputBody } from '@tillerly/contracts/credentials/credentials.types';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { CredentialForm } from './CredentialForm';

// Proves `CredentialForm` as the Harness page uses it: the API key sent as a token under the
// caller's words, with its expiry, and the button pending while a save is in flight.
describe('CredentialForm', () => {
  test("Given the harness's API key form, when the key is saved, then it is sent as a token under the caller's words, with its expiry", async () => {
    // given
    const user = userEvent.setup();
    const sent: CredentialInputBody[] = [];
    render(
      <CredentialForm
        scheme="bearer"
        secretLabel="API key"
        defaultLabel="Anthropic API key"
        busy={false}
        error={null}
        forgetError={() => undefined}
        onSubmit={(body) => sent.push(body)}
      />,
    );

    // when
    await user.type(screen.getByLabelText('API key'), 'sk-ant-api03-7Hq2');
    await user.type(screen.getByLabelText('Expires on'), '2027-01-31');
    await user.click(screen.getByRole('button', { name: 'Save and test' }));

    // then
    expect(sent).toEqual([
      { label: 'Anthropic API key', token: 'sk-ant-api03-7Hq2', expiresAt: '2027-01-31' },
    ]);
    // The expiry's hint is what a screen reader reads after its label.
    const expiry = screen.getByLabelText('Expires on');
    expect(
      document.getElementById(expiry.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toBe('The dashboard warns you 14 days before, and the agents stop when it expires.');
    expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
  });

  test('Given a save in flight, when the form shows, then its button says it is testing, keeps the focus, and a press of it sends nothing again (D230)', async () => {
    const user = userEvent.setup();
    const sent: CredentialInputBody[] = [];
    render(
      <CredentialForm
        scheme="bearer"
        secretLabel="API key"
        defaultLabel="Anthropic API key"
        busy
        error={null}
        forgetError={() => undefined}
        onSubmit={(body) => sent.push(body)}
      />,
    );
    // A body the form would send, were it not busy.
    await user.type(screen.getByLabelText('API key'), 'sk-ant-api03-7Hq2');

    const button = screen.getByRole('button', { name: /Saving and testing…/ }) as HTMLButtonElement;
    await user.click(button);

    expect(button.disabled).toBe(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(document.activeElement).toBe(button);
    expect(sent).toEqual([]);
  });

  test('Given the save refused, when a field is edited, then the refusal is forgotten', async () => {
    const user = userEvent.setup();
    const forgotten: string[] = [];
    render(
      <CredentialForm
        scheme="bearer"
        secretLabel="API key"
        defaultLabel="Anthropic API key"
        busy={false}
        error={new Error('Anthropic refused the API key (401)')}
        forgetError={() => forgotten.push('refusal')}
        onSubmit={() => undefined}
      />,
    );
    expect(screen.getByText('Anthropic refused the API key (401)')).toBeTruthy();

    await user.type(screen.getByLabelText('API key'), 's');

    expect(forgotten).toEqual(['refusal']);
  });
});
