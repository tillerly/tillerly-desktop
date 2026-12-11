import type { MAILS } from './mailer.constants';

// The kinds of mail the service sends.
export type MailKind = keyof typeof MAILS;
