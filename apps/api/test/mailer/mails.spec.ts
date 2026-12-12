import { describe, expect, test } from 'vitest';
import { MAILS } from '../../src/mailer/mailer.constants';
import { MailsUtils } from '../../src/mailer/utils/mails.utils';

// `MailsUtils`: a registration's code written for its address, the code in its text and no link;
// the mail to an email that has an account naming no code.
const mails = new MailsUtils();

describe('MailsUtils', () => {
  test('Given a registration’s code, when its mail is written, then it goes to the address, the code in its text and no link', () => {
    const mail = mails.withCode('registrationCode', 'ada@acme.example', '012345');

    expect(mail.to).toBe('ada@acme.example');
    expect(mail.subject).toBe(MAILS.registrationCode.subject);
    expect(mail.text).toContain('Your code is 012345.');
    expect(mail.text).toContain('15 minutes');
    expect(mail.text).not.toMatch(/https?:/);
  });

  test('Given an email that has an account, when its mail is written, then it names no code', () => {
    expect(mails.withoutCode('accountExists', 'ada@acme.example')).toEqual({
      to: 'ada@acme.example',
      subject: 'You already have a Tillerly account',
      text: MAILS.accountExists.text,
    });
    expect(MAILS.accountExists.text).not.toMatch(/\d{6}|\{code\}/);
  });
});
