import { Injectable } from '@nestjs/common';
import { CODE_PLACEHOLDER, MAILS } from '../mailer.constants';
import type { Mail } from '../mailer.interface';
import type { MailKind } from '../mailer.types';

// The service's emails written for their address: a registration's or a password reset's, with its
// code in place, or one that names no code ("you already have an account").
//
// The mails of MAILS, written for their address.
@Injectable()
export class MailsUtils {
  // A mail with a code in place of CODE_PLACEHOLDER: a registration's, a reset's.
  withCode(kind: MailKind, to: string, code: string): Mail {
    return {
      to,
      subject: MAILS[kind].subject,
      text: MAILS[kind].text.replace(CODE_PLACEHOLDER, code),
    };
  }

  // A mail that names no code: "you already have an account".
  withoutCode(kind: MailKind, to: string): Mail {
    return { to, subject: MAILS[kind].subject, text: MAILS[kind].text };
  }
}
