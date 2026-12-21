import { describe, expect, test } from 'vitest';
import { CREDENTIAL_SECRET_MAX_CHARS } from '@tillerly/contracts/credentials/credentials.constants';
import {
  credentialBody,
  parseCredentialForm,
  parseExpiryChange,
  type CredentialFormValues,
  earliestExpiryDay,
} from './form';

// The bodies a credential's forms send, accepted by the contract first: a credential by its scheme,
// and its expiry changed alone — a value the contract refuses is never sent, nor a throw.

// A credential form filled in, each field as given.
const filledWith = ({
  label = 'Bitbucket token',
  username = 'you@acme.com',
  secret = 'ATATT3xFfGF0kq9',
  applicationKey = 'dd-app-7c1e',
  expiresAt = '2027-03-31',
}: Partial<CredentialFormValues> = {}): CredentialFormValues => ({
  label,
  username,
  secret,
  applicationKey,
  expiresAt,
});

// A secret one character longer than the contract holds.
const TOO_LONG = 'x'.repeat(CREDENTIAL_SECRET_MAX_CHARS + 1);

const filled = filledWith();

describe('credentialBody', () => {
  test('Given a Basic credential, when its body is built, then it sends the account email as username and the token', () => {
    expect(credentialBody('basic', filled)).toEqual({
      label: 'Bitbucket token',
      username: 'you@acme.com',
      token: 'ATATT3xFfGF0kq9',
      expiresAt: '2027-03-31',
    });
  });

  test('Given a bearer token, when its body is built, then no username is sent, not even an empty one', () => {
    expect(credentialBody('bearer', filled)).toEqual({
      label: 'Bitbucket token',
      token: 'ATATT3xFfGF0kq9',
      expiresAt: '2027-03-31',
    });
  });

  test('Given a key pair, when the body is built, then the secret is the API key with its application key, and no token', () => {
    expect(credentialBody('key_pair', filled)).toEqual({
      label: 'Bitbucket token',
      apiKey: 'ATATT3xFfGF0kq9',
      applicationKey: 'dd-app-7c1e',
      expiresAt: '2027-03-31',
    });
  });

  test('Given no expiry day, when the body is built, then the expiry is null: no date set', () => {
    expect(credentialBody('bearer', filledWith({ expiresAt: '' })).expiresAt).toBeNull();
  });
});

describe('parseCredentialForm', () => {
  test('Given a label of spaces, when the form is parsed, then the contract refuses the label and nothing is sent', () => {
    expect(parseCredentialForm('basic', filledWith({ label: '   ' }))).toEqual({
      ok: false,
      invalid: new Set(['label']),
    });
  });

  test('Given a label longer than the contract allows, when parsed, then the label is refused', () => {
    expect(parseCredentialForm('bearer', filledWith({ label: 'x'.repeat(101) }))).toEqual({
      ok: false,
      invalid: new Set(['label']),
    });
  });

  test.each([
    {
      what: 'a username that is no email',
      scheme: 'basic' as const,
      values: filledWith({ username: '<svg onload=alert(1)>@x' }),
      field: 'username',
    },
    {
      what: 'a token too long',
      scheme: 'bearer' as const,
      values: filledWith({ secret: TOO_LONG }),
      field: 'token',
    },
    {
      what: 'an API key too long',
      scheme: 'key_pair' as const,
      values: filledWith({ secret: TOO_LONG }),
      field: 'apiKey',
    },
    {
      what: 'an application key too long',
      scheme: 'key_pair' as const,
      values: filledWith({ applicationKey: TOO_LONG }),
      field: 'applicationKey',
    },
  ])(
    'Given $what, when the form is parsed, then the contract refuses $field and nothing is sent',
    ({ scheme, values, field }) => {
      expect(parseCredentialForm(scheme, values)).toEqual({ ok: false, invalid: new Set([field]) });
    },
  );

  test('Given a token as long as the contract holds, when parsed, then it is sent', () => {
    const longest = 'x'.repeat(CREDENTIAL_SECRET_MAX_CHARS);

    expect(parseCredentialForm('bearer', filledWith({ secret: longest }))).toMatchObject({
      ok: true,
      body: { token: longest },
    });
  });

  test('Given a filled form, when parsed, then the body is the trimmed one the API stores', () => {
    expect(parseCredentialForm('bearer', filledWith({ label: '  Anthropic API key ' }))).toEqual({
      ok: true,
      body: { label: 'Anthropic API key', token: 'ATATT3xFfGF0kq9', expiresAt: '2027-03-31' },
    });
  });
});

describe('parseExpiryChange', () => {
  test('Given an emptied expiry, when the change is parsed, then it removes the date', () => {
    expect(parseExpiryChange('')).toEqual({ ok: true, body: { expiresAt: null } });
  });
});

describe('earliestExpiryDay: the first day a date input offers for an expiry', () => {
  test('Given a moment, when its day is asked, then it is the person’s own day, written as a date input reads it', () => {
    expect(earliestExpiryDay(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(earliestExpiryDay(new Date(2026, 11, 18, 0, 1))).toBe('2026-12-18');
  });
});
